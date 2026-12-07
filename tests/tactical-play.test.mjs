import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, STEP } from '../src/game.js'
import { SPACES } from '../src/spaces.js'
import { SniperView, objectiveLabel, trailSpacing } from '../src/tactical-play.js'
import { camera, visible, free } from '../src/geometry.js'
import { currentContact } from '../src/intel.js'

test('sniper observation is delayed, directional, and releases on turn or movement',()=>{
  const scope=new SniperView()
  for(let i=0;i<7;i++)scope.step(true,0,STEP)
  assert.equal(scope.amount,0)
  for(let i=0;i<80;i++)scope.step(true,0,STEP)
  assert.ok(scope.x>6.4&&scope.x<=6.5)
  scope.step(true,Math.PI,STEP)
  assert.ok(scope.amount<6.1&&scope.x>0)
  for(let i=0;i<90;i++)scope.step(false,Math.PI,STEP)
  assert.ok(scope.amount<.001)
})
test('forward observation respects both 120° and C structural walls',()=>{
  const map=SPACES.C,p={x:30,y:14,angle:0}
  const opts={aspect:858/396,followHeading:false}
  const normal=camera(p,map,map.mobileZoom,opts)
  const extended=camera(p,map,map.mobileZoom,{...opts,offsetX:6.5})
  assert.equal(visible(p,{x:54,y:14},map,120,normal),false)
  assert.equal(visible(p,{x:54,y:14},map,120,extended),true)
  assert.equal(visible(p,{x:25,y:14},map,120,extended),false)
  const corner={x:22.2,y:17,angle:0}
  const view=camera(corner,map,map.mobileZoom,{...opts,offsetX:6.5})
  assert.equal(visible(corner,{x:28,y:17},map,120,view),false)
})
test('current contacts expose snapshots only while in sight; trail spacing needs a local teammate',()=>{
  const game=new Game({map:SPACES.C})
  const [self,friend]=game.actors
  const enemy=game.actors[5]
  Object.assign(self,{x:31,y:14,angle:0,index:2})
  Object.assign(friend,{x:31.8,y:14,index:1})
  Object.assign(enemy,{x:40,y:14,angle:Math.PI})
  const sight=currentContact(game,self,enemy.id)
  assert.ok(sight&&sight.id===enemy.id&&!Object.hasOwn(sight,'ammo'))
  enemy.x=24
  assert.equal(currentContact(game,self,enemy.id),null)
  const moving={x:1,y:0}
  assert.ok(trailSpacing(game,self,moving)<1)
  friend.side='T'
  assert.equal(trailSpacing(game,self,moving),1)
})
test('post-plant cover locations are legal and clutch hint only reports public state',()=>{
  const g=new Game({map:SPACES.C,researchTactics:true})
  for(const bucket of Object.values(g.map.postPlant)){
    assert.equal(bucket.length,5)
    assert.ok(bucket.every(spot=>free(spot,.42,g.map)))
  }
  g.bomb.state='planted'
  g.bomb.site='A'
  assert.equal(objectiveLabel(g,g.player),null)
  for(const a of g.actors.slice(1,5))a.alive=false
  assert.equal(objectiveLabel(g,g.player),'残局 · A 点')
})
