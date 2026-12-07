import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Game,STEP } from '../../../../src/game.js'
import { angle,camera,wrap } from '../../../../src/geometry.js'

const root=process.argv[2]
if(!root)throw new Error('Supply a v0.1-baseline export directory')
const {Game:Frozen}=await import(pathToFileURL(resolve(root,'src/game.js')))
const mapAt=({actor,target,walls=[]})=>({
  id:'range',w:72,h:64,walls,sites:{},
  spawn:{CT:[actor],T:[target]}
})
const chance=([x,y])=>({x,y})
const samples=[
  {name:'静止',actor:[35,30],target:[43,30],heading:0,cursor:[.67,.5]},
  {name:'横移与临界命中',actor:[20,2],target:[29,1.73],heading:0,world:[29,2],motion:{y:1}},
  {name:'90 度急转同击发',actor:[35,30],target:[38,19],heading:0,cursor:[.5,.15]},
  {name:'180 度急转同击发',actor:[35,30],target:[23,30],heading:0,cursor:[.1,.5]},
  {name:'地图下缘夹持',actor:[38,61],target:[44,58],heading:Math.PI/2,cursor:[.72,.85]},
  {name:'墙角与遮挡',actor:[20,22],target:[27,22],heading:-.8,cursor:[.78,.57],walls:[{x:24,y:20,w:2,h:4}]}
]
function run(Engine,scenario,ticks,candidate){
  const game=new Engine({weapon:'sniper',map:mapAt({
    actor:chance(scenario.actor),target:chance(scenario.target),walls:scenario.walls
  }),seed:120})
  game.config.spreadScale=0
  game.player.angle=scenario.heading
  const frame=camera(game.player,game.map)
  const [x,y]=scenario.world?[
    (scenario.world[0]-frame.x)/frame.w,(scenario.world[1]-frame.y)/frame.h
  ]:scenario.cursor
  const pointer={x,y}
  for(let i=0;i<ticks;i++){
    const input={...scenario.motion,fire:i===ticks-1}
    if(candidate)input.aimPointer=pointer
    else input.angle=angle(game.player,{x:frame.x+x*frame.w,y:frame.y+y*frame.h})
    game.step(input,STEP)
  }
  const view=game.aimSample?.view??camera(game.player,game.map)
  const point=game.aimSample?.point??{x:view.x+x*view.w,y:view.y+y*view.h}
  const shot=game.events.find(e=>e.type==='shot')
  const cursorAngle=angle(game.player,point)
  return {
    input:pointer,cameraBefore:frame,presentation:view,point,origin:{x:shot.x,y:shot.y},
    simTime:shot.t,heading:game.player.angle,shotDirection:shot.aim,ray:shot.rays[0],
    shotCursorDeltaDeg:Math.abs(wrap(shot.aim-cursorAngle))*180/Math.PI,
    hit:game.events.some(e=>e.type==='hit')
  }
}
const rows=samples.flatMap(scenario=>[1,2,6].map(ticks=>({
  scenario:scenario.name,ticks,baseline:run(Frozen,scenario,ticks,false),candidate:run(Game,scenario,ticks,true)
})))
assert.ok(rows.some(r=>r.baseline.shotCursorDeltaDeg>1))
assert.ok(rows.every(r=>r.candidate.shotCursorDeltaDeg<1e-8))
const graze=rows.find(r=>r.scenario==='横移与临界命中'&&r.ticks===1)
assert.equal(graze.baseline.hit,false)
assert.equal(graze.candidate.hit,true)
for(const row of rows.filter(r=>r.scenario==='墙角与遮挡'))assert.equal(row.candidate.hit,false)
const summary={
  node:process.version,step:STEP,seed:120,spreadScale:0,
  baseline:'v0.1-baseline',rows:rows.length,
  baselineMaxDeg:Math.max(...rows.map(r=>r.baseline.shotCursorDeltaDeg)),
  candidateMaxDeg:Math.max(...rows.map(r=>r.candidate.shotCursorDeltaDeg)),graze
}
await writeFile(new URL('measurements.json',import.meta.url),JSON.stringify({summary,rows},null,2)+'\n')
console.log(JSON.stringify({...summary,graze:[graze.baseline.hit,graze.candidate.hit]}))
