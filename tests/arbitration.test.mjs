import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP } from '../src/game.js'
import { config } from '../src/config.js'
import { depot } from '../src/map.js'
import { botAction } from '../src/ai.js'
import { resolveFire, stock } from '../src/combat.js'

const openMap={...depot,walls:[]}
const equip=(game,a,gun)=>{
  a.loadout[0]=gun
  a.ammo[0]=stock(game.config.guns[gun])
}
function setup({side='CT',seed=1,mirror=false,bots=true}={}){
  const settings=config()
  settings.spreadScale=0
  const g=new Game({settings,map:openMap,side,seed,bots,weapon:'sniper'})
  g.startCombat()
  const actors=[g.player,g.actors[5]]
  for(const a of g.actors)a.alive=actors.includes(a)
  actors.forEach((a,i)=>{
    const right=!!i!==mirror
    Object.assign(a,{x:right?33:30,y:32,angle:right?Math.PI:0})
    equip(g,a,'sniper')
  })
  actors.forEach((a,i)=>{
    const target=actors[1-i]
    Object.assign(a.bot,{nextSense:Infinity,hasSight:true,reactAt:-1,target:{id:target.id,x:target.x,y:target.y}})
  })
  return g
}
export function duelMatrix(){
  const rows=[]
  for(const side of ['CT','T'])for(const mirror of [false,true])for(let seed=1;seed<=12;seed++){
    const args={side,mirror,seed}
    const check=setup(args)
    const eligible=[check.player,check.actors[5]].map(a=>Boolean(botAction(check,a,STEP).fire))
    const g=setup(args)
    g.step()
    rows.push({...args,eligible,shots:g.events.filter(e=>e.type==='shot').map(e=>e.actor),
      kills:g.events.filter(e=>e.type==='kill').map(e=>[e.actor,e.target]),scores:g.scores,winner:g.result?.winner})
  }
  return rows
}
test('48 mirrored legal same-step lethal duels fire both shots and score once',()=>{
  for(const row of duelMatrix()){
    assert.deepEqual(row.eligible,[true,true])
    assert.deepEqual(row.shots,[row.mirror?5:0,row.mirror?0:5])
    assert.deepEqual(row.kills.sort((a,b)=>a[0]-b[0]),[[0,5],[5,0]])
    assert.equal(row.winner,'CT')
    assert.deepEqual(row.scores,row.side==='CT'?[1,0]:[0,1])
  }
})
test('aggregated fire awards one kill to the largest contributor regardless of intent order',()=>{
  for(const reverse of [false,true]){
    const g=setup({bots:false})
    const first=g.player, second=g.actors[1], target=g.actors[5]
    Object.assign(second,{alive:true,x:33,y:33,angle:-Math.PI/2})
    equip(g,first,'rifle')
    equip(g,second,'pistol')
    target.hp=39
    const intents=[first,second].map(actor=>({actor,wants:true}))
    resolveFire(g,reverse?intents.reverse():intents)
    assert.deepEqual(g.events.filter(e=>e.type==='hit').map(e=>e.actor),[0,1])
    assert.deepEqual(g.events.filter(e=>e.type==='kill').map(e=>e.actor),[1])
    assert.equal(g.stats[target.id].deaths,1)
  }
})
test('one shotgun shot can damage separate targets with individual pellet sums',()=>{
  const g=setup({bots:false,seed:4})
  g.config.spreadScale=1
  const first=g.player, low=g.actors[5], high=g.actors[6]
  Object.assign(low,{x:33,y:31.68})
  Object.assign(high,{x:33,y:32.32,alive:true})
  equip(g,first,'shotgun')
  resolveFire(g,[{actor:first,wants:true}])
  const hits=g.events.filter(e=>e.type==='hit')
  assert.equal(hits.length,2)
  assert.equal(g.events.find(e=>e.type==='shot').rays.length,8)
  for(const a of [low,high]){
    const pellets=g.events.find(e=>e.type==='shot').rays.filter(r=>r.target===a.id)
    assert.ok(pellets.length>0)
    assert.equal(100-a.hp,pellets.length*g.config.guns.shotgun.damage)
  }
})
test('death cancels plant, drops carrier once, and the round resolves only once',()=>{
  const g=setup({side:'T',bots:false})
  const mark=g.map.sites.A.pin
  Object.assign(g.player,{...mark,angle:0})
  const enemy=g.actors[5]
  Object.assign(enemy,{x:mark.x+3,y:mark.y,angle:Math.PI})
  Object.assign(enemy.bot.target,mark)
  Object.assign(g.bomb,{state:'planting',carrier:0,operator:0,progress:g.config.limits.plant-STEP})
  g.step({interact:true,fire:true})
  assert.equal(g.bomb.state,'dropped')
  assert.equal(g.bomb.operator,null)
  assert.equal(g.result.winner,'CT')
  assert.equal(g.stats[0].deaths,1)
  assert.equal(g.stats[5].kills,1)
  for(const [type,count] of [['drop',1],['plant',0],['result',1],['shot',1]])assert.equal(g.events.filter(e=>e.type===type).length,count)
  g.step()
  assert.deepEqual(g.scores,[0,1])
})
test('death cancels last-step defuse and the existing fuse deadline wins',()=>{
  const g=setup({bots:false})
  Object.assign(g.bomb,{state:'defusing',carrier:null,operator:0,progress:g.config.limits.defuse-STEP,
    position:{x:30,y:32},site:'A',deadline:g.time+STEP})
  g.step({interact:true,fire:true})
  assert.equal(g.bomb.state,'exploded')
  assert.equal(g.result.reason,'exploded')
  assert.equal(g.events.filter(e=>e.type==='defuse').length,0)
  assert.deepEqual(g.scores,[0,1])
})
test('after plant a dead T team does not by itself end the round; double death awards it to T',()=>{
  const double=setup()
  Object.assign(double.bomb,{state:'planted',carrier:null,position:{x:45,y:42},site:'A',deadline:35})
  double.step()
  // Suppress the returning shot and replay the living CT case.
  const clean=setup({bots:false})
  clean.actors[5].ammo[0].next=5
  Object.assign(clean.bomb,{state:'planted',carrier:null,position:{x:45,y:42},site:'A',deadline:35})
  clean.step({fire:true})
  assert.equal(clean.actors[5].alive,false)
  assert.equal(clean.phase,'live')
  assert.equal(double.result.reason,'elimination_planted')
  assert.deepEqual(double.scores,[0,1])
})
