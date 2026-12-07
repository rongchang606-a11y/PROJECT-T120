import assert from 'node:assert/strict'
import test from 'node:test'
import { fireStick, mobileFacing } from '../src/combat-touch.js'
import { camera, visible, wrap } from '../src/geometry.js'
import { Game,STEP } from '../src/game.js'
import { depot,range } from '../src/map.js'

const stop={x:0,y:0,moveScale:0}
const west={x:-1,y:0,moveScale:1}
const east={x:1,y:0,moveScale:1}
const fireEast={active:true,angle:0}
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,JSON.stringify({a,b}))

test('directional fire preserves all bearings and has a separate engage and release threshold',()=>{
  for(let deg=-180;deg<=180;deg++){
    const rad=deg*Math.PI/180
    const sample=fireStick(Math.cos(rad)*43,Math.sin(rad)*43,46,.25,false)
    assert.equal(sample.active,true)
    near(wrap(sample.angle-rad),0)
  }
  assert.equal(fireStick(0,0,46,.25,false).active,false)
  assert.equal(fireStick(10,0,46,.25,false).active,false)
  assert.equal(fireStick(10,0,46,.25,true).active,true)
  assert.equal(fireStick(7,0,46,.25,true).active,false)
})

test('right stick can urgently reverse facing and only fires once the pawn and ray agree',()=>{
  let state={angle:Math.PI,fire:false}
  for(let tick=1;tick<=5;tick++){
    const next=mobileFacing(state.angle,west,fireEast,STEP)
    assert.ok(Math.abs(wrap(next.angle-state.angle))<=44*STEP+1e-8)
    assert.equal(next.fire,tick===5)
    state=next
  }
  near(state.angle,0)
  assert.equal(mobileFacing(state.angle,west,null,STEP).fire,false)
})

test('release eases into walking, stays put at rest, and takes the shortest arc',()=>{
  const first=mobileFacing(0,west,null,STEP)
  assert.ok(first.angle>0&&first.angle<.30)
  assert.equal(first.fire,false)
  let state=first
  for(let i=0;i<29;i++)state=mobileFacing(state.angle,west,null,STEP)
  near(state.angle,Math.PI)
  assert.deepEqual(mobileFacing(.68,stop,null,STEP),{angle:.68,fire:false})
  const seam=mobileFacing(Math.PI-.03,west,{active:true,angle:-Math.PI+.04},STEP)
  assert.equal(seam.fire,true)
  near(wrap(seam.angle-(Math.PI-.03)),.07)
})

test('real simulation fires east while moving west, and faces back only after release',()=>{
  const game=new Game({seed:120,map:range})
  game.player.angle=Math.PI
  const origin=game.player.x
  for(let i=0;i<11;i++){
    const aim=mobileFacing(game.player.angle,west,fireEast,STEP)
    game.step({...west,...aim})
  }
  assert.ok(game.player.x<origin-.78)
  near(game.player.move,4.5)
  const shot=game.events.find(e=>e.type==='shot')
  assert.ok(shot)
  near(shot.aim,0)
  near(game.player.angle,0)
  const count=game.events.filter(e=>e.type==='shot').length
  for(let i=0;i<40;i++)game.step({...west,...mobileFacing(game.player.angle,west,null,STEP)})
  near(game.player.angle,Math.PI)
  assert.equal(game.events.filter(e=>e.type==='shot').length,count)
})

test('full mobile view is proportionate, stable on turn and still uses cone and wall visibility',()=>{
  const player={x:32,y:13,angle:0}
  const wide={aspect:844/390,followHeading:false}
  const face=camera(player,depot,1,wide)
  const live={x:39,y:13}
  assert.equal(visible(player,live,depot,120,face),true)
  player.angle=Math.PI
  assert.deepEqual(camera(player,depot,1,wide),face)
  assert.equal(visible(player,live,depot,120,face),false)
  player.angle=Math.PI/2
  assert.equal(visible(player,{x:42,y:23},depot,120,face),false)
  const rangeView=camera({...player,...east},range,1,wide)
  near(rangeView.w/rangeView.h,wide.aspect)
  assert.ok(rangeView.w<=range.w+1e-8)
})
