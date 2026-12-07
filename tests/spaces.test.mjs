import assert from 'node:assert/strict'
import test from 'node:test'
import { SPACES } from '../src/spaces.js'
import { camera, clearLine, free, visible } from '../src/geometry.js'
import { pathLength } from '../src/nav.js'
import { inside } from '../src/map.js'

test('P0 spaces preserve safe 5v5 starts, two sites and traversable AI routes',()=>{
  for(const map of Object.values(SPACES)){
    for(const side of ['CT','T'])assert.equal(map.spawn[side].length,5)
    for(const a of map.spawn.CT)for(const b of map.spawn.T)assert.equal(clearLine(a,b,map.walls),false,map.name)
    for(const [id,site] of Object.entries(map.sites)){
      assert.ok(inside(site.pin,site)&&free(site.pin,.42,map))
      for(const a of [...map.spawn.CT,...map.spawn.T])assert.ok(Number.isFinite(pathLength(map,a,site.pin)),map.name)
      for(const points of map.routes[id]){
        let last=map.spawn.T[0]
        for(const p of [...points,site.pin]){
          assert.ok(free(p,.42,map)&&Number.isFinite(pathLength(map,last,p)),map.name)
          last=p
        }
      }
    }
    for(const post of map.defense)assert.ok(free(post.at,.42,map),map.name)
  }
})
test('C has navigable rooms and retains wall occlusion around the doors',()=>{
  const map=SPACES.C
  const p=(x,y,angle=0)=>({x:x*.96,y:y*.93,angle})
  const a=p(23,22.8),b=p(31.5,22.8)
  const view=camera(a,map,map.mobileZoom,{aspect:2.17,followHeading:false})
  assert.ok(free(b,.42,map))
  assert.ok(visible(a,b,map,120,view))
  assert.equal(visible(p(23,18),p(29,18),map,120,view),false)
  assert.equal(free(b,.42,SPACES.base),false)
})
test('A changes framing with no route or obstacle changes',()=>{
  assert.equal(SPACES.A.walls,SPACES.base.walls)
  assert.equal(SPACES.A.routes,SPACES.base.routes)
  const view=a=>camera(a.spawn.CT[0],a,a.mobileZoom??1,{aspect:858/396,followHeading:false})
  assert.ok(view(SPACES.A).w<view(SPACES.base).w)
})
