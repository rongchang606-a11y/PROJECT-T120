import test from 'node:test'
import assert from 'node:assert/strict'
import { analog, turnDrag, TOUCH_DEFAULTS as settings } from '../src/touch.js'
import { Game } from '../src/game.js'
import { dist } from '../src/geometry.js'
import { range } from '../src/map.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, JSON.stringify({a,b}))
test('radial analog returns zero in dead zone, then proportional and capped amplitude',()=>{
  assert.deepEqual(analog(3,4,40,.15,1),{x:0,y:0,moveScale:0})
  const half=analog(13.8,18.4,40,.15,1)
  near(Math.hypot(half.x,half.y),1)
  near(half.moveScale,.5)
  near(analog(0,40,40,.15,1).moveScale,1)
  near(analog(-100,0,40,.15,1).x,-1)
})
test('same drag mapping handles micro corrections, large turns and configurable vertical input',()=>{
  const p={x:280,y:100,moving:false,pending:0}
  const width=800
  near(turnDrag(p,281,190,width,settings),0)
  near(turnDrag(p,282,60,width,settings),0)
  const heading=turnDrag(p,282+width/4.5,60,width,settings)
  near(heading,Math.PI)
  near(turnDrag(p,282,60,width,settings),-Math.PI)
  const q={x:200,y:100,moving:false,pending:0}
  near(turnDrag(q,200,110,width,{...settings,verticalTurn:.3}),4.5*Math.PI/width)
})
test('analog share scales core movement and leaves keyboard speed and heading intact',()=>{
  const g=new Game({map:range})
  const start={...g.player}
  for(let i=0;i<30;i++)g.step({x:1,y:1,moveScale:.5,angle:2})
  near(dist(start,g.player),4.5*.5*.5)
  near(g.player.angle,2)
  const next={...g.player}
  g.step(analog(0,0,40,.14,1))
  near(dist(next,g.player),0)
  for(let i=0;i<30;i++)g.step({x:1,y:1})
  near(dist(next,g.player),4.5*.5)
})

test('human and AI competing for the same device use one core operator',()=>{
  for(const side of ['T','CT']){
    const g=new Game({side})
    g.startCombat()
    const pin=g.map.sites.A.pin
    const [p,ally]=g.actors
    Object.assign(p,pin)
    Object.assign(ally,{x:pin.x+.65,y:pin.y})
    ally.bot.nextSense=Infinity
    Object.assign(g.bomb,{
      state:side==='T'?'dropped':'planted',carrier:null,site:'A',position:{x:pin.x+.35,y:pin.y},
      operator:null,deadline:side==='CT'?35:null
    })
    g.step({interact:true})
    if(side==='T'){
      assert.equal(ally.bot.mode,'拾取装置')
      assert.equal(g.bomb.carrier,p.id)
      assert.equal(g.events.filter(e=>e.type==='pickup').length,1)
    }else{
      assert.equal(ally.bot.mode,'拆除装置')
      assert.equal(g.bomb.operator,p.id)
      assert.ok(g.bomb.progress>0)
    }
  }
})
