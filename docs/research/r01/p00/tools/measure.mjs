import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { Game, STEP } from '../../../../../src/game.js'
import { botAction } from '../../../../../src/ai.js'
import { config, ttk } from '../../../../../src/config.js'
import { stock } from '../../../../../src/combat.js'
import { angle, camera, direction, free, visible } from '../../../../../src/geometry.js'
import { depot, point } from '../../../../../src/map.js'

const output = new URL('../data/', import.meta.url)
const weapons = Object.keys(config().guns)
const seeds = Array.from({ length: 40 }, (_, i) => 17120 + i)
const round = (v, digits = 4) => Number(v.toFixed(digits))
const delta = (a, b) => round((a - b) * 1000, 3)
const percentile = (items, p) => {
  const sorted = items.slice().sort((a, b) => a - b)
  return sorted.length ? round(sorted[Math.round((sorted.length - 1) * p)], 3) : null
}
const distribution = items => ({
  n: items.length, min: percentile(items, 0), p10: percentile(items, .1),
  median: percentile(items, .5), p90: percentile(items, .9), max: percentile(items, 1)
})
const steps = (limit, f) => {
  for (let i = 0; i < limit; i++) if (f(i)) return
}
const isolated = (x, y) => ({
  id: 'range', w: 96, h: 64, walls: [], sites: {},
  spawn: { CT: [point(28, 30)], T: [point(x, y)] }
})
const write = (name, value) => writeFile(new URL(name, output), JSON.stringify(value, null, 2)+'\n')

function cadence(weapon) {
  const g = new Game({ weapon, map: isolated(70, 57) })
  const slot = weapon === 'pistol' ? 1 : 0
  const mag = g.config.guns[weapon].mag
  steps(900, () => { g.step({ slot, angle: 0, fire: true }); return !g.player.ammo[slot].mag })
  const times = g.events.filter(e => e.type === 'shot').map(e => e.t)
  assert.equal(times.length, mag)
  const gaps = times.slice(1).map((t, i) => delta(t, times[i]))
  return {
    weapon, nominalMs: round(1000 / g.config.guns[weapon].rate, 3),
    measuredMeanMs: round(delta(times.at(-1), times[0]) / gaps.length, 3),
    gaps: distribution(gaps), shotTimesMs: times.map(t=>delta(t,0))
  }
}

function attempt(weapon, moving, seed) {
  const g = new Game({ weapon, seed, map: isolated(36, 30) })
  const slot = weapon === 'pistol' ? 1 : 0
  const target = g.actors[1]
  const aimNext = () => angle({ x: g.player.x, y: g.player.y + (moving ? g.config.speed * STEP : 0) }, target)
  steps(480, () => {
    g.step({ slot, y: moving ? 1 : 0, angle: aimNext(), fire: true })
    return !target.alive || !g.player.ammo[slot].mag
  })
  const first = g.events.find(e => e.type === 'shot')
  const shotList = g.events.filter(e => e.type === 'shot')
  const hit = g.events.find(e => e.type === 'hit')
  const kill = g.events.find(e => e.type === 'kill')
  assert.ok(first)
  return {
    weapon, moving, seed,
    firstDistanceM: round(Math.hypot(target.x - first.x, target.y - first.y)),
    firstPelletsHit: first.rays.filter(r=>r.hit).length,
    firstDamage: hit?.t === first.t ? round(hit.damage) : 0,
    shots: shotList.length, hitEvents: g.events.filter(e=>e.type==='hit').length,
    ttkMs: kill ? delta(kill.t,first.t) : null,
    firstHitToKillMs: kill ? delta(kill.t,hit.t) : null,
    healthLeft: round(target.hp),
    firstEventTypes: g.events.filter(e=>e.t===first.t&&['shot','hit','kill'].includes(e.type)).map(e=>e.type)
  }
}

function observerSamples() {
  const clear = { ...depot, walls: [] }
  const field = { ...clear, w: 150, h: 150 }
  const sites = [
    ['开阔试验中心',field,point(75,75)],
    ['CT 起点',depot,depot.spawn.CT[0]],
    ['T 起点',depot,depot.spawn.T[0]],
    ['A 点标记',depot,depot.sites.A.pin],
    ['B 点标记',depot,depot.sites.B.pin]
  ]
  const result=[]
  for (const [site,map,p] of sites) {
    assert.ok(free(p,.3,map),site)
    for (const heading of [0,30,45,90,135,180,210,225,270,315]) {
      const a = { ...p, angle: heading * Math.PI / 180 }
      const view = camera(a,map)
      const d = direction(a.angle)
      const scan = walls => {
        for (let i = 1; i <= 1200; i++) {
          const r=i*.05
          if (!visible(a,{x:a.x+r*d.x,y:a.y+r*d.y},{ ...map,walls },120,view)) return round((i-1)*.05,2)
        }
        throw new Error('Unbounded ray')
      }
      result.push({site,position:p,heading,view,clearM:scan([]),visibleM:scan(map.walls)})
    }
  }
  return result
}

function createDuel({ earlySide, earlyLeft, seed }) {
  const settings=config()
  settings.spreadScale=0
  const g = new Game({ side:earlySide, bots:true, seed, settings, map:{ ...depot,walls:[] } })
  g.startCombat()
  const early=g.actors[0]
  const late=g.actors[5]
  for(const a of g.actors) a.alive=a===early||a===late
  const [left,right]=earlyLeft?[early,late]:[late,early]
  Object.assign(left,{x:30,y:32,angle:0})
  Object.assign(right,{x:33,y:32,angle:Math.PI})
  for(const [unit,enemy] of [[left,right],[right,left]]) {
    unit.loadout[0]='sniper'
    unit.ammo[0]=stock(settings.guns.sniper)
    Object.assign(unit.bot,{
      nextSense:Infinity,hasSight:true,
      target:{id:enemy.id,x:enemy.x,y:enemy.y,at:0},reactAt:-1
    })
  }
  return {g,early,late,left,right}
}

function measureDuel(spec) {
  const preflight=createDuel(spec)
  const intentions=[preflight.early,preflight.late].map(a=>botAction(preflight.g,a,STEP).fire===true)
  assert.deepEqual(intentions,[true,true])
  const {g,early,left,right}=createDuel(spec)
  g.step()
  const shots=g.events.filter(e=>e.type==='shot')
  const hit=g.events.find(e=>e.type==='hit')
  const kill=g.events.find(e=>e.type==='kill')
  assert.equal(shots.length,1)
  assert.equal(kill?.actor,early.id)
  assert.equal(kill.t,shots[0].t)
  return {
    ...spec,left:{id:left.id,side:left.side},right:{id:right.id,side:right.side},
    bothReady:intentions.every(Boolean),shotIds:shots.map(e=>e.actor),
    damage:hit?.damage,winner:g.result?.winner,killer:kill?.actor,target:kill?.target
  }
}

function botEngagements() {
  const hits=[]
  const matches=[]
  for (const [i,seed] of seeds.slice(0,8).entries()) {
    const g=new Game({ seed, side:i%2?'T':'CT', bots:true, preset:'B' })
    let last=0
    steps(64000,()=>{
      g.step()
      for(let j=g.events.length-1;j>=0;j--) {
        const e=g.events[j]
        if(e.n<=last) break
        if(e.type!=='hit') continue
        const a=g.actors[e.actor]
        hits.push({
          seed,round:g.round,event:e.n,t:round(e.t),side:e.side,actor:e.actor,target:e.target,
          weapon:a.loadout[a.slot],distanceM:round(Math.hypot(e.x-a.x,e.y-a.y)),damage:round(e.damage)
        })
      }
      last=g.eventNumber
      return g.phase==='match'
    })
    assert.equal(g.phase,'match')
    matches.push({seed,rounds:g.history.length})
  }
  return {matches,hits}
}
const rate=weapons.map(cadence)
const scatter=weapons.flatMap(weapon=>[false,true].flatMap(moving=>seeds.map(seed=>attempt(weapon,moving,seed))))
const observation=observerSamples()
const duels=['CT','T'].flatMap(earlySide=>[true,false].flatMap(earlyLeft=>seeds.slice(0,12).map(seed=>measureDuel({earlySide,earlyLeft,seed}))))
const engagements=botEngagements()
const results={
  kit:{
    preset:'B',ticksPerSecond:1/STEP,
    shotCollisionRadiusM:.31,bodyMapCollisionRadiusM:.30,
    weaponLimits:Object.fromEntries(weapons.map(key=>[key,config().guns[key]]))
  },
  rate,
  weapons:weapons.map(weapon=>({
    weapon, allPelletsNominalTtkMs:round(ttk(config().guns[weapon])*1000,3),
    cases:[false,true].map(moving=>{
      const rows=scatter.filter(r=>r.weapon===weapon&&r.moving===moving)
      return {
        moving, n:rows.length, firstShotWithDamage:rows.filter(r=>r.firstDamage>0).length,
        firstShotMeanDamage:round(rows.reduce((n,r)=>n+r.firstDamage,0)/rows.length,2),
        kills:rows.filter(r=>r.ttkMs!==null).length,
        ttkMs:distribution(rows.filter(r=>r.ttkMs!==null).map(r=>r.ttkMs))
      }
    })
  })),
  duels:{n:duels.length,firedEarlierSlot:duels.filter(r=>r.killer===0).length},
  observation:Object.fromEntries([...new Set(observation.map(r=>r.site))].map(site=>{
    const rows=observation.filter(r=>r.site===site)
    return [site,{clear:distribution(rows.map(r=>r.clearM)),visible:distribution(rows.map(r=>r.visibleM))}]
  })),
  engagement:{matches:engagements.matches,all:distribution(engagements.hits.map(r=>r.distanceM)),
    byWeapon:Object.fromEntries(weapons.map(weapon=>[weapon,distribution(engagements.hits.filter(r=>r.weapon===weapon).map(r=>r.distanceM))]))}
}
await Promise.all([
  write('simulation-summary.json',results),
  write('weapon-attempts.json',scatter),
  write('view-rays.json',observation),
  write('same-tick-duels.json',duels),
  writeFile(new URL('bot-damaging-events.ndjson',output),engagements.hits.map(r=>JSON.stringify(r)).join('\n')+'\n')
])
console.log(JSON.stringify({duels:results.duels,engagement:results.engagement,observation:results.observation,weapons:results.weapons},null,2))
