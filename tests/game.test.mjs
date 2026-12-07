import test from 'node:test'
import assert from 'node:assert/strict'
import { Game,STEP } from '../src/game.js'
import { config,ttk } from '../src/config.js'
import { depot,range } from '../src/map.js'
import { angle,camera,clearLine,dist,free,slide,visibilityPolygon,visible } from '../src/geometry.js'
import { path,pathLength } from '../src/nav.js'
import { canInteract,dropBomb,roundResult,updateBomb } from '../src/objective.js'
import { observe,soundBearing,tracks } from '../src/intel.js'
import { botAction } from '../src/ai.js'

const near=(a,b,delta=1e-5)=>assert.ok(Math.abs(a-b)<=delta,JSON.stringify({actual:a,expected:b,delta}))
const aim=(x,y,a=0)=>({x,y,angle:a})
const map=(walls=[])=>({w:60,h:40,walls})
const box=(x,y,w,h)=>({x,y,w,h})
const hold=(g,a,seconds)=>{
  const actions=[]
  actions[a.id]={interact:true}
  for(let i=0;i<Math.round(seconds/STEP);i++){g.time+=STEP;updateBomb(g,actions,STEP)}
}
function setupPlant(g){
  g.startCombat()
  const a=g.actors[g.bomb.carrier]
  Object.assign(a,g.map.sites.A.pin)
  hold(g,a,g.config.limits.plant)
  assert.equal(g.bomb.state,'planted')
  return a
}

test('cone includes 60° boundary and respects angular wrap and camera bounds',()=>{
  const arena=map()
  const p=aim(20,20,Math.PI-.05)
  const at=(delta,r=7)=>aim(p.x+Math.cos(p.angle+delta)*r,p.y+Math.sin(p.angle+delta)*r)
  assert.equal(visible(p,at(Math.PI/3),arena,120),true)
  assert.equal(visible(p,at(-Math.PI/3),arena,120),true)
  assert.equal(visible(p,at(Math.PI/3+.002),arena,120),false)
  assert.equal(visible(p,at(Math.PI),arena,120),false)
  const view=camera(p,arena)
  assert.equal(visible(p,aim(view.x,p.y),arena,120,view),true)
  assert.equal(visible(p,aim(view.x-.01,p.y),arena,120,view),false)
  for(let i=-360;i<=360;i++){
    p.angle=i*Math.PI/180
    assert.equal(visible(p,at(0,3),arena,120),true)
    assert.equal(visible(p,at(Math.PI,3),arena,120),false)
  }
})
test('corners, multiple occluders, and continuous movement switch visibility correctly',()=>{
  const p=aim(6,8,0)
  const arena=map([box(10,7,2,2),box(16,8,2,5)])
  assert.equal(visible(p,aim(20,8),arena,120),false)
  assert.equal(visible(p,aim(20,5),arena,120),false)
  assert.equal(visible(p,aim(20,1),arena,120),true)
  assert.equal(visible(p,aim(21,14),arena,120),false)
  const polygon=visibilityPolygon(p,arena,120,camera(p,arena))
  assert.ok(polygon.some(q=>Math.abs(q.x-10)<1e-8))
  assert.ok(polygon.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)))
  assert.equal(visible(aim(6,6),aim(20,5),arena,120),true)
})
test('wall sweeps prevent tunneling and diagonal input preserves speed',()=>{
  const obstacle=box(10,5,1,10)
  const p=aim(8,10)
  slide(p,8,2,.3,map([obstacle]))
  assert.ok(p.x<=9.7)
  assert.ok(p.y>10)
  assert.ok(free(p,.3,map([obstacle])))
  const a=new Game({map:range,seed:120})
  const b=new Game({map:range,seed:120})
  const origin={...a.player}
  for(let i=0;i<38;i++){a.step({x:1});b.step({x:1,y:-1})}
  near(dist(a.player,origin),dist(b.player,origin))
})
test('hitscan blind shot still hits, wall stops shot, and teammates block without taking damage',()=>{
  const settings=config()
  settings.spreadScale=0
  const g=new Game({map:range,settings})
  const target=g.actors[1]
  Object.assign(target,{x:24,y:13})
  const shooter=g.player
  g.step({angle:0,fire:true})
  assert.equal(target.hp,100)
  assert.equal(g.events.at(-1).rays[0].wall,true)
  Object.assign(shooter,{x:10,y:13})
  Object.assign(target,{x:12,y:13})
  shooter.ammo[0].next=0
  // Exercise a blind shot directly: the ballistic solver receives aim and has no visibility input.
  g.step({angle:Math.PI,shotAngle:0,fire:true})
  assert.equal(target.hp,79)
  shooter.ammo[0].next=0
  const friend=g.actors[2]
  Object.assign(friend,{x:11,y:13,side:'CT'})
  g.step({angle:0,fire:true})
  assert.equal(friend.hp,100)
  assert.equal(target.hp,79)
})
test('actual rifle damage, rate, and kill timing match each preset',()=>{
  for (const key of ['A','B','C']) {
    const settings=config(key)
    settings.spreadScale=0
    const g=new Game({map:range,settings})
    const target=g.actors[1]
    Object.assign(target,{x:12,y:13})
    for(let i=0;target.alive&&i<140;i++)g.step({angle:0,fire:true})
    const shots=g.events.filter(e=>e.type==='shot')
    assert.equal(target.alive,false)
    assert.equal(shots.length,Math.ceil(100/settings.guns.rifle.damage))
    near(shots.at(-1).t-shots[0].t,ttk(settings.guns.rifle),STEP+.00001)
  }
})
test('reload can be canceled by switching and only transfers available rounds',()=>{
  const g=new Game({map:range})
  const primary=g.player.ammo[0]
  primary.mag=3
  primary.reserve=9
  g.step({reload:true})
  assert.ok(primary.reloadAt>0)
  g.step({slot:1})
  assert.equal(primary.reloadAt,0)
  assert.equal(primary.mag,3)
  g.step({slot:0,reload:true})
  for(let i=0;i<145;i++)g.step()
  assert.equal(primary.mag,12)
  assert.equal(primary.reserve,0)
})
test('dropped bomb pickup, plant cancellation, death and no through-wall interaction',()=>{
  const g=new Game({side:'T'})
  g.startCombat()
  const carrier=g.actors[g.bomb.carrier]
  const player=g.player
  dropBomb(g,carrier)
  assert.equal(g.bomb.state,'dropped')
  assert.equal(canInteract(g.map,g.bomb,player),null)
  Object.assign(player,g.bomb.position)
  hold(g,player,STEP)
  assert.equal(g.bomb.carrier,player.id)
  Object.assign(player,g.map.sites.A.pin)
  hold(g,player,1)
  assert.equal(g.bomb.state,'planting')
  updateBomb(g,[],STEP)
  assert.equal(g.bomb.state,'carried')
  assert.equal(g.bomb.progress,0)
  hold(g,player,1)
  g.kill(player,g.actors[5],'rifle')
  assert.equal(g.bomb.state,'dropped')
  assert.equal(g.bomb.progress,0)
  g.bomb.state='planted'
  g.bomb.position=aim(11,8)
  assert.equal(canInteract(map([box(10.05,6,.72,3)]),g.bomb,{...aim(10,8),side:'CT',alive:true}),null)
})
test('plant cutoff and independent fuse enforce round priority',()=>{
  const g=new Game({side:'T'})
  g.startCombat()
  const actor=g.actors[g.bomb.carrier]
  Object.assign(actor,g.map.sites.A.pin)
  g.time=g.roundDeadline-2.97
  hold(g,actor,3)
  assert.equal(g.bomb.state,'planting')
  assert.deepEqual(roundResult(g),['CT','time'])
  g.spawnRound()
  setupPlant(g)
  g.roundDeadline=g.time-.3
  for(const a of g.actors.filter(a=>a.side==='T'))a.alive=false
  assert.equal(roundResult(g),null)
  g.time=g.bomb.deadline
  assert.deepEqual(roundResult(g),['T','exploded'])
})
test('defuse completion at fuse boundary wins and operator handoff resets progress',()=>{
  const g=new Game()
  setupPlant(g)
  const a=g.actors[0]
  const b=g.actors[1]
  Object.assign(a,g.bomb.position);Object.assign(b,g.bomb.position)
  hold(g,a,2)
  assert.equal(g.bomb.state,'defusing')
  a.alive=false
  hold(g,b,STEP)
  assert.equal(g.bomb.operator,b.id)
  near(g.bomb.progress,STEP)
  g.bomb.deadline=g.time+5-STEP
  hold(g,b,5-STEP)
  assert.equal(g.bomb.state,'defused')
  assert.deepEqual(roundResult(g),['CT','defused'])
})
test('team intel uses independent expiring snapshots, and round sharing resets',()=>{
  const g=new Game({map:range})
  const p=g.player
  const a=g.actors[1]
  Object.assign(a,{x:11,y:13})
  assert.ok(observe(g,p).some(x=>x.id===1))
  const old=tracks(g,'CT').find(x=>x.id===1)
  a.x=23
  a.y=17
  p.angle=Math.PI
  assert.equal(observe(g,p).some(x=>x.id===1),false)
  assert.equal(old.x,11)
  assert.equal(old.y,13)
  assert.equal(tracks(g,'T').length,0)
  assert.equal(Object.hasOwn(soundBearing(g,p,{type:'shot',side:'T',x:15,y:13,t:0}) ?? {},'x'),false)
  g.time+=g.config.limits.intel+.01
  assert.equal(tracks(g,'CT').length,0)
  g.spawnRound()
  assert.equal(tracks(g,'CT').length,0)
})
test('moving an unseen opponent behind a roof does not change AI decision',()=>{
  const a=new Game({bots:true,seed:19})
  const b=new Game({bots:true,seed:19})
  a.startCombat()
  b.startCombat()
  const p=aim(32,12,Math.PI/2)
  Object.assign(a.player,p)
  Object.assign(b.player,p)
  for(const g of [a,b])for(const x of g.actors.slice(5))Object.assign(x,{x:32,y:29})
  Object.assign(b.actors[5],{x:32,y:31})
  assert.equal(clearLine(p,a.actors[5],depot.walls),false)
  assert.equal(clearLine(p,b.actors[5],depot.walls),false)
  assert.deepEqual(botAction(a,a.player,STEP),botAction(b,b.player,STEP))
  assert.equal(a.player.bot.target,null)
  assert.equal(b.player.bot.target,null)
})
test('AI observes before reaction delay and loses fire when sight disappears',()=>{
  const g=new Game({bots:true})
  g.startCombat()
  const a=g.player
  const b=g.actors[5]
  Object.assign(a,aim(33,13,0))
  Object.assign(b,aim(40,13,Math.PI))
  assert.equal(botAction(g,a,STEP).fire,undefined)
  assert.equal(a.bot.target?.id,b.id)
  assert.ok(a.bot.reactAt>g.time+.2)
  g.time=a.bot.reactAt+.1
  assert.equal(botAction(g,a,STEP).fire,true)
  Object.assign(b,{x:39,y:27.5})
  g.time+=.2
  assert.equal(Boolean(botAction(g,a,STEP).fire),false)
})
test('spawn, defenses, routes and multiple gates are collision-safe and connected',()=>{
  for (const side of ['CT','T'])for(const a of depot.spawn[side])assert.ok(free(a,.3,depot))
  for (const start of depot.spawn.T)for (const site of Object.values(depot.sites)) {
    for(const gate of site.gates)assert.ok(pathLength(depot,start,gate)<65)
  }
  for (const [i,p] of depot.defense.entries())assert.ok(pathLength(depot,depot.spawn.CT[i],p.at)<40)
  for (const routes of Object.values(depot.routes))for(const route of routes){
    let start=depot.spawn.T[0]
    for(const goal of route){
      assert.ok(path(depot,start,goal).length)
      assert.ok(free(goal,.3,depot))
      start=goal
    }
  }
  for(const a of depot.spawn.CT)for(const b of depot.spawn.T)assert.equal(clearLine(a,b,depot.walls),false)
})
test('after four rounds sides exchange, scores persist, and five wins closes match',()=>{
  const g=new Game({bots:true,side:'CT',seed:120})
  const roles=[]
  let i=0
  let phase=''
  while (g.phase!=='match'&&i<60000) {
    if(g.phase==='prep'&&phase!=='prep')roles.push(g.player.side)
    phase=g.phase
    g.step()
    i++
  }
  assert.equal(g.phase,'match')
  assert.deepEqual(roles.slice(0,5),['CT','CT','CT','CT','T'])
  assert.equal(Math.max(...g.scores),5)
  assert.equal(g.scores[0]+g.scores[1],g.history.length)
  assert.ok(g.history.some(r=>r.plant))
})
test('valid player commands influence roles while opposing team receives no command',()=>{
  const g=new Game({side:'CT'})
  g.startCombat()
  assert.ok(g.issue('B'))
  const team=g.actors[1]
  const rival=g.actors[8]
  botAction(g,team,STEP)
  botAction(g,rival,STEP)
  assert.equal(team.bot.mode,'指令支援')
  assert.notEqual(rival.bot.mode,'指令支援')
  assert.equal(g.issue('unknown'),false)
})
