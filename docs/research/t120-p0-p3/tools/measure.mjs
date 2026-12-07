import { writeFile } from 'node:fs/promises'
import { Game, STEP } from '../../../../src/game.js'
import { inside } from '../../../../src/map.js'
import { SPACES } from '../../../../src/spaces.js'
import { camera, clearLine, visible, wallRay, direction, free, dist } from '../../../../src/geometry.js'
import { pathLength } from '../../../../src/nav.js'
import { config, PLAYER_RADIUS } from '../../../../src/config.js'

const mode=process.argv[2]??'p0'
const out=process.argv[3]??'docs/research/t120-p0-p3/data/'+mode+'.json'
const seedSet=mode==='heldout'?[233,251,269,307,349,389,427,461]:[17,42,73,120,122,131,177,227]
const selected=process.env.T120_SELECTED_SPACE??'C'
const finalProfile=process.env.T120_TACTIC_PROFILE??'lanes'
const cohorts=mode==='p0'?Object.entries(SPACES).map(([name,map])=>({name,map,tactics:false})):
  mode==='ablation'?['spacing','cover','support'].map(tactics=>({name:tactics,map:SPACES[selected],tactics})):
  mode==='heldout'?[false,'spacing','alternating','lanes','t-lanes','ct-lanes'].map(tactics=>({name:tactics||'C',map:SPACES[selected],tactics})):
  mode==='route'?['alternating','lanes','t-lanes','ct-lanes'].map(tactics=>({name:tactics,map:SPACES[selected],tactics})):
  [{name:'公开基准',map:SPACES.base,tactics:false},{name:'同地图基线',map:SPACES[selected],tactics:false},
   {name:'P3 候选',map:SPACES[selected],tactics:finalProfile}]
const aspect=858/396
const cfg=config('B')
const fmt=n=>Number(n.toFixed(3))
const quant=(numbers,q)=>{
  const a=numbers.toSorted((a,b)=>a-b)
  if(!a.length)return null
  const i=q*(a.length-1),a0=Math.floor(i)
  return fmt(a[a0]+(a[Math.ceil(i)]-a[a0])*(i-a0))
}
function anchors(map){
  return [
    {...map.spawn.CT[0],angle:Math.PI/2},{...map.spawn.T[0],angle:-Math.PI/2},
    ...['A','B'].map(key=>({...map.sites[key].pin,angle:Math.PI/2})),
    ...map.defense.slice(0,2).map(a=>({...a.at,angle:Math.atan2(a.look.y-a.at.y,a.look.x-a.at.x)})),
    ...['A','B'].map(key=>({...map.routes[key][1].at(-2),angle:-Math.PI/2}))
  ]
}
function spaceSamples(map,zoom){
  return anchors(map).map(a=>{
    const v=camera(a,map,zoom,{aspect,followHeading:false})
    const nX=Math.ceil(v.w/.32),nY=Math.ceil(v.h/.32)
    let blocked=0,roof=0,open=0,sighted=0
    for(let x=0;x<nX;x++)for(let y=0;y<nY;y++){
      const p={x:v.x+(x+.5)*v.w/nX,y:v.y+(y+.5)*v.h/nY}
      const obstacle=map.walls.find(w=>inside(p,w))
      if(obstacle){
        blocked++
        if(obstacle.kind==='roof')roof++
      }else if(free(p,PLAYER_RADIUS,map))open++
      if(visible(a,p,map,cfg.fov,v))sighted++
    }
    const maxRay=Math.hypot(v.w,v.h)
    const rays=Array.from({length:121},(_,i)=>{
      const heading=a.angle+(i-60)*Math.PI/180
      const d=direction(heading)
      const edge=Math.min(Math.abs(d.x)<1e-9?Infinity:((d.x>0?v.x+v.w:v.x)-a.x)/d.x,
        Math.abs(d.y)<1e-9?Infinity:((d.y>0?v.y+v.h:v.y)-a.y)/d.y)
      return wallRay(a,d.x,d.y,Math.min(maxRay,edge),map.walls).d
    })
    const n=nX*nY
    return {a,view:v,cells:n,blockedPct:fmt(blocked/n*100),roofPct:fmt(roof/n*100),walkablePct:fmt(open/n*100),
      visiblePct:fmt(sighted/n*100),maxVisibleM:fmt(Math.max(...rays))}
  })
}
function dataSpace(map){
  const transfer=pathLength(map,map.sites.A.pin,map.sites.B.pin)
  const opposingSpawnsVisible=map.spawn.CT.some(a=>map.spawn.T.some(b=>clearLine(a,b,map.walls)))
  const fields=spaceSamples(map,map.mobileZoom??1)
  return {dimensions:[map.w,map.h],mobileZoom:map.mobileZoom??1,view:fields[0].view,
    viewArea:fmt(fields[0].view.w*fields[0].view.h),pawnCssPx:fmt(396/fields[0].view.h*1.30078125),
    opposingSpawnsVisible,transferM:fmt(transfer),transferS:fmt(transfer/4.5),
    spawnToSites:Object.fromEntries(['CT','T'].map(side=>[side,
      Object.fromEntries(Object.entries(map.sites).map(([id,s])=>[id,map.spawn[side].map(a=>fmt(pathLength(map,a,s.pin)))]))])),
    fields,fixedZoom:spaceSamples(map,1.23)}
}
function match(map,seed,side,researchTactics){
  const game=new Game({seed,side,map,bots:true,researchTactics})
  const native=game.emit.bind(game)
  const rounds=[]
  function newRound(){return {shots:{},hits:{},guns:{},friendOverlapSamples:0,positionSamples:0,firstDamage:null,plantAdvantage:null,clutchSamples:0}}
  let report=newRound()
  game.emit=(type,data)=>{
    native(type,data)
    if(type==='shot'){
      report.shots[data.weapon]=(report.shots[data.weapon]??0)+1
      return
    }
    if(type==='hit'){
      const fire=game.events.findLast(e=>e.type==='shot'&&e.actor===data.actor&&e.t===game.time)
      if(!fire)return
      const gun=report.guns[fire.weapon]??=[]
      gun.push(fmt(dist(fire,data)))
      report.hits[fire.weapon]=(report.hits[fire.weapon]??0)+1
      if(!report.firstDamage)report.firstDamage={sec:fmt(game.time-game.roundStart),meters:gun.at(-1),weapon:fire.weapon}
    }
    if(type==='plant'){
      const alive=who=>game.actors.filter(a=>a.alive&&a.side===who).length
      report.plantAdvantage={t:alive('T'),ct:alive('CT'),time:fmt(game.time-game.roundStart),site:data.site}
    }
    if(type==='result'){
      rounds.push({...data,...report})
      report=newRound()
    }
  }
  const cap=60*1050
  let steps=0
  let illegal=0
  while(game.phase!=='match'&&steps<cap){
    game.step({},STEP)
    if(steps%15===0&&game.phase==='live'){
      const alive=game.actors.filter(a=>a.alive)
      for(const a of alive){if(!free(a,PLAYER_RADIUS-1e-5,map))illegal++}
      let overlap=false
      for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++){
        const a=alive[i],b=alive[j]
        if(a.side===b.side&&dist(a,b)<PLAYER_RADIUS*2)overlap=true
      }
      report.positionSamples++
      if(overlap)report.friendOverlapSamples++
      if(game.bomb.state==='planted'||game.bomb.state==='defusing'){
        if(['CT','T'].some(side=>alive.filter(a=>a.side===side).length===1))report.clutchSamples++
      }
    }
    steps++
  }
  return {seed,side,completed:game.phase==='match',steps,illegal,scores:game.scores,rounds}
}
function summarize(matches){
  const rounds=matches.flatMap(m=>m.rounds)
  const outcomes={}
  for(const r of rounds){outcomes[r.reason]=(outcomes[r.reason]??0)+1}
  const sampleCount=rounds.reduce((s,r)=>s+r.positionSamples,0)
  const weaponDistances={}
  for(const id of Object.keys(cfg.guns)){
    const distances=rounds.flatMap(r=>r.guns[id]??[])
    weaponDistances[id]={n:distances.length,medianM:quant(distances,.5),p90M:quant(distances,.9)}
  }
  return {complete:matches.filter(m=>m.completed).length,matches:matches.length,illegal:matches.reduce((s,m)=>s+m.illegal,0),
    rounds:rounds.length,contactMedianS:quant(rounds.flatMap(r=>r.contact===null?[]:[r.contact]),.5),
    damageDistanceMedianM:quant(rounds.flatMap(r=>r.firstDamage?[r.firstDamage.meters]:[]),.5),
    durationMedianS:quant(rounds.map(r=>r.duration),.5),ctWins:rounds.filter(r=>r.winner==='CT').length,
    plants:rounds.filter(r=>r.plant).length,plantWithBothAlive:rounds.filter(r=>r.plantAdvantage?.ct&&r.plantAdvantage?.t).length,
    retakeSecondsMedian:quant(rounds.filter(r=>r.plantAdvantage).map(r=>r.duration-r.plantAdvantage.time),.5),
    postplantOnePlayerSamples:rounds.reduce((s,r)=>s+r.clutchSamples,0),
    overlapPct:fmt(rounds.reduce((s,r)=>s+r.friendOverlapSamples,0)/sampleCount*100),positionSamples:sampleCount,
    weaponDistances,outcomes}
}
const studies=[]
for(const {name,map,tactics} of cohorts){
  const space=dataSpace(map)
  const matches=[]
  for(const seed of seedSet)for(const side of ['CT','T'])matches.push(match(map,seed,side,tactics))
  const summary=summarize(matches)
  studies.push({name,space,tactics,summary,matches})
  console.log(name,JSON.stringify(summary))
}
await writeFile(out,JSON.stringify({mode,seedSet,modeSide:'each seed CT and T',preset:'B',dt:STEP,node:process.version,studies})+'\n')
