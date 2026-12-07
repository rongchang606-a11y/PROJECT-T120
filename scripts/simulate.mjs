import {mkdir,writeFile} from 'node:fs/promises'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {Game} from '../src/game.js'
import {config,ttk} from '../src/config.js'
import {free} from '../src/geometry.js'

await mkdir('evidence',{recursive:true})
const captureTypes=new Set(['plant','defuse','explode','drop','pickup','reroute'])
const suites=[
  ...['A','B','C'].map(key=>({key,base:key,n:12})),
  {key:'control/B',base:'B',n:6},
  {key:'control/speed-A',base:'B',n:6,patch:c=>{c.speed=3.8}},
  {key:'control/rifle-A',base:'B',n:6,patch:c=>{c.guns.rifle.damage=34;c.guns.rifle.rate=7.5}},
  {key:'control/movement-A',base:'B',n:6,patch:c=>{c.movePenalty=.245}},
  {key:'control/ai-A',base:'B',n:6,patch:c=>{c.aiReaction=.2}}
]
const audit=[]
const rounds=[]
const benchmark=[]
const t0=performance.now()
for(const suite of suites){
  for(let i=0;i<suite.n;i++){
    const seed=17120+i
    const side=i%2?'T':'CT'
    const settings=config(suite.base)
    suite.patch?.(settings)
    const game=new Game({side,seed,settings,bots:true})
    const start=performance.now()
    let seen=0
    let steps=0
    let current=1
    let errors=new Set()
    let eventLog=[]
    let appended=0
    const recovery=new Map()
    const append=()=>{
      if(!game.history[appended])return
      const r=game.history[appended++]
      const counts={}
      for (const e of eventLog)counts[e.type]=(counts[e.type]??0)+1
      const blocked=[...recovery.values()].filter(v=>v.count>=3).map(v=>({actor:v.actor,count:v.count,span:v.span}))
      const ctTeam=side===(r.round<=settings.limits.swap?'CT':'T')?0:1
      rounds.push({variant:suite.key,startSide:side,ctTeam,...r,anomalies:[...errors],extendedReroutes:blocked,events:counts})
      for(const e of eventLog.sort((a,b)=>a.t-b.t))audit.push({variant:suite.key,seed,round:r.round,...e})
    }
    while(game.phase!=='match' && steps<64000){
      game.step()
      steps++
      if(current!==game.round){
        append()
        current=game.round
        errors=new Set()
        eventLog=[]
        recovery.clear()
      }
      if(steps%12===0||game.phase==='result'){
        for(let i=game.events.length-1;i>=0;i--){
          const e=game.events[i]
          if(e.n<=seen)break
          if(!captureTypes.has(e.type))continue
          const data={t:+(e.t-game.roundStart).toFixed(3),type:e.type,side:e.side,actor:e.actor??null,site:e.site??null,x:+e.x.toFixed(2),y:+e.y.toFixed(2)}
          eventLog.push(data)
          if(e.type==='reroute'){
            const v=recovery.get(e.actor)
            const close=v&&Math.hypot(v.x-e.x,v.y-e.y)<1.25&&e.t-v.last<5
            if(close){
              v.count++
              v.last=e.t
              v.span=+(e.t-v.first).toFixed(2)
            }else if(!v||v.count<3)recovery.set(e.actor,{actor:e.actor,count:1,span:0,first:e.t,last:e.t,x:e.x,y:e.y})
          }
        }
        seen=game.eventNumber
      }
      if(steps%30===0){
        for(const a of game.actors){
          if(!Number.isFinite(a.x+a.y+a.hp))errors.add('non-finite:'+a.id)
          if(a.alive&&!free(a,.295,game.map))errors.add('collision:'+a.id)
        }
      }
    }
    append()
    assert.equal(game.phase,'match','seed '+seed)
    assert.equal(Math.max(...game.scores),5)
    assert.equal(game.history.length,game.scores[0]+game.scores[1])
    benchmark.push({variant:suite.key,seed,startSide:side,steps,ms:+(performance.now()-start).toFixed(1),rounds:appended})
  }
}
const summarize=list=>{
  const contacts=list.map(r=>r.contact).filter(Number.isFinite).sort((a,b)=>a-b)
  const mean=(items)=>items.length?+(items.reduce((a,b)=>a+b,0)/items.length).toFixed(2):null
  return {
    rounds:list.length, CT:list.filter(r=>r.winner==='CT').length,T:list.filter(r=>r.winner==='T').length,
    meanSeconds:mean(list.map(r=>r.duration)),plants:list.filter(r=>r.plant).length,
    defuse:list.filter(r=>r.reason==='defused').length,explosions:list.filter(r=>r.reason==='exploded').length,
    firstContact:[contacts[0],mean(contacts),contacts.at(-1)],contact6to12:contacts.filter(x=>x>=6&&x<=12).length,
    reasons:Object.fromEntries([...new Set(list.map(r=>r.reason))].map(r=>[r,list.filter(x=>x.reason===r).length])),
    reroutes:list.reduce((a,b)=>a+b.stalls,0),
    roundsWithExtendedReroutes:list.filter(r=>r.extendedReroutes.length).length,
    anomalies:list.flatMap(r=>r.anomalies).length,
  }
}
const primary=rounds.filter(r=>!r.variant.includes('/'))
const summary={
  primary:summarize(primary),
  variants:Object.fromEntries(suites.map(({key})=>[key,summarize(rounds.filter(r=>r.variant===key))])),
  ttk:Object.fromEntries(['A','B','C'].map(key=>[key,ttk(config(key).guns.rifle)])),
  bench:{steps:benchmark.reduce((n,r)=>n+r.steps,0),elapsedMs:+(performance.now()-t0).toFixed(1),perMatch:benchmark}
}
const ndjson=rows=>rows.map(row=>JSON.stringify(row)).join('\n')+'\n'
await Promise.all([
  writeFile('evidence/simulation-rounds.ndjson',ndjson(rounds)),
  writeFile('evidence/simulation-events.ndjson',ndjson(audit)),
  writeFile('evidence/simulation-summary.json',JSON.stringify(summary,null,2)+'\n')
])
assert.ok(primary.length>=200)
assert.ok(summary.primary.anomalies===0)
console.log(JSON.stringify({primary:summary.primary,variants:summary.variants,timing:summary.bench.elapsedMs},null,2))
