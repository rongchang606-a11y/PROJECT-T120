import test from 'node:test'
import assert from 'node:assert/strict'
import { StudyCamera, viewReach } from '../study/camera.js'
import { rightStick, chooseHeading } from '../study/controls.js'
import { createScenario, SCENARIOS, ARENA, SEED } from '../study/scenarios.js'
import { visible, wrap } from '../src/geometry.js'
import { STEP } from '../src/game.js'

const near=(actual,expected,error=1e-8)=>assert.ok(Math.abs(actual-expected)<error,JSON.stringify({actual,expected}))
test('direct mapping is continuous through 360° with distinct neutral and fire zones',()=>{
  const opts={radius:40,dead:.15,fire:.77,direct:.28}
  for(let degree=-180;degree<=180;degree++){
    const angle=degree*Math.PI/180
    const x=Math.cos(angle),y=Math.sin(angle)
    assert.equal(rightStick(x*4,y*4,false,'M3-B',opts).aiming,false)
    assert.equal(rightStick(x*15,y*15,false,'M1',opts).firing,false)
    assert.equal(rightStick(x*15,y*15,false,'M1',opts).aiming,true)
    assert.equal(rightStick(x*15,y*15,false,'M3-A',opts).firing,true)
    const far=rightStick(x*40,y*40,false,'M3-B',opts)
    near(wrap(far.angle-angle),0)
    assert.equal(far.firing,true)
  }
})
test('hysteresis keeps firing across the entry threshold and stops below the exit threshold',()=>{
  const options={radius:100,dead:.15,fire:.77,direct:.28}
  for(const mode of ['M1','M3-B']){
    assert.equal(rightStick(74,0,false,mode,options).firing,false)
    assert.equal(rightStick(78,0,false,mode,options).firing,true)
    assert.equal(rightStick(74,0,true,mode,options).firing,true)
    const inner=rightStick(66,0,true,mode,options)
    assert.equal(inner.firing,false)
    assert.equal(inner.aiming,true)
  }
  assert.equal(rightStick(21,0,true,'M3-A',options).firing,true)
  assert.equal(rightStick(18,0,true,'M3-A',options).firing,false)
})
test('walking/aim authority and both release variants leave two hands independent',()=>{
  const back={x:-1,y:0,moveScale:.68}
  const stopped={x:0,y:0,moveScale:0}
  for(const mode of ['M3-A','M3-B']){
    near(chooseHeading(mode,0,back,null,0,1),Math.PI)
    near(chooseHeading(mode,1,back,{aiming:true,angle:.4},0,1),.4)
    near(chooseHeading(mode,.4,back,{aiming:false,used:true},0,1),.4)
    near(chooseHeading(mode,.4,back,null,1.18,1.17),.4)
    near(chooseHeading(mode,.4,back,null,1.18,1.18),Math.PI)
    near(chooseHeading(mode,.4,stopped,null,1.18,2),.4)
  }
  near(chooseHeading('M1',.4,back,null,0,2),.4)
})
test('native viewport expands width without distortion and K0 preserves 16:9 offset and clamp',()=>{
  const rig=new StudyCamera()
  for(const [width,height] of [[640,360],[844,390],[800,360]]){
    const player={x:38,y:23,angle:0}
    const original=rig.view('K0',player,ARENA,width,height)
    const fixed=rig.view('K1',player,ARENA,width,height)
    near(original.w/original.h,width/height)
    near(original.x-fixed.x,3)
    near(viewReach(player,fixed,0),fixed.w/2)
    near(viewReach(player,fixed,Math.PI/2),11.25)
    near(rig.view('K0',{x:1,y:1,angle:Math.PI},ARENA,width,height).x,0)
    near(rig.view('K0',{x:1,y:1,angle:Math.PI},ARENA,width,height).y,0)
  }
})
test('K1 never moves with heading and K2 delays a bounded soft shift after turning',()=>{
  const rig=new StudyCamera()
  const actor={x:38,y:23,angle:0}
  const fixed=rig.view('K1',actor,ARENA,844,390)
  const original=rig.view('K2',actor,ARENA,844,390)
  for(let i=0;i<11;i++)rig.advance('K2',0,STEP)
  assert.deepEqual(rig.view('K2',actor,ARENA,844,390),original)
  for(let i=0;i<90;i++)rig.advance('K2',0,STEP)
  const east=rig.view('K2',actor,ARENA,844,390)
  assert.ok(east.x-original.x>1.4&&east.x-original.x<1.51)
  actor.angle=Math.PI
  rig.advance('K2',actor.angle,STEP)
  const first=rig.view('K2',actor,ARENA,844,390)
  assert.ok(east.x-first.x<.12)
  assert.deepEqual(rig.view('K1',actor,ARENA,844,390),fixed)
  for(let i=0;i<82;i++)rig.advance('K2',actor.angle,STEP)
  assert.ok(rig.view('K2',actor,ARENA,844,390).x-original.x < -1.4)
})
test('one deterministic arena and seed for all fixtures, with real occlusion and simulation collision',()=>{
  assert.equal(Object.keys(SCENARIOS).length,9)
  const rig=new StudyCamera()
  const corner=createScenario('corner')
  corner.step({},STEP)
  const {game}=corner
  const target=game.actors[1]
  const see=()=>visible(game.player,target,game.map,game.config.fov,rig.view('K1',game.player,game.map,844,390))
  assert.equal(see(),false)
  for(let i=0;i<55;i++)corner.step({y:1,angle:0},STEP)
  assert.equal(see(),true)
  assert.equal(game.seed,SEED)
  assert.equal(game.config.fov,120)
  const first=createScenario('moving'), second=createScenario('moving')
  for(let i=0;i<122;i++){first.step({},STEP);second.step({},STEP)}
  near(first.game.actors[1].y,second.game.actors[1].y)
  assert.equal(first.game.map.walls,second.game.map.walls)
  assert.ok(first.game.actors[1].y>SCENARIOS.moving.targets[0].from.y)
  const sectors=createScenario('sectors')
  sectors.step({},STEP)
  assert.equal(sectors.game.actors.length,2)
  for(let i=0;i<120;i++)sectors.step({},STEP)
  assert.equal(sectors.game.actors.length,4)
  assert.deepEqual(sectors.game.actors.map(a=>a.id),[0,1,2,3])
})
