import assert from 'node:assert/strict'
import test from 'node:test'
import { feedbackSignals } from '../src/feedback.js'
import { Sound } from '../src/audio.js'

test('P2 signals only acknowledge own visible hits and kills, with anonymous own damage',()=>{
  const player={id:0}
  const game={time:10,events:[
    {type:'hit',actor:1,target:0,t:9.85},
    {type:'kill',actor:0,target:3,t:9.9,hidden:true},
    {type:'hit',actor:0,target:2,t:9.94},
    {type:'kill',actor:1,target:3,t:9.99}
  ]}
  const cue=feedbackSignals(game,player,e=>!e.hidden)
  assert.ok(cue.hit>0&&cue.hurt>0)
  assert.equal(cue.kill,null)
  assert.equal(feedbackSignals(game,player,()=>false).hit,null)
  game.time+=.5
  assert.deepEqual(feedbackSignals(game,player,()=>true),{hit:null,kill:null,hurt:null})
})

test('five weapons produce separate envelopes while baseline and optimized events remain identical',()=>{
  const actor={id:0,side:'CT',x:4,y:6,angle:0,alive:true}
  const sounds=[]
  for(const enhanced of [false,true]){
    const s=new Sound({enhanced})
    const calls=[]
    s.burst=(...params)=>calls.push(params)
    const guns=['pistol','smg','rifle','shotgun','sniper']
    const events=guns.map((weapon,i)=>({type:'shot',weapon,n:i+1,t:1,actor:0,...actor}))
    const game={time:1,phase:'live',bomb:{state:'carried'},map:{walls:[]},events}
    s.process(game,actor)
    assert.equal(events.length,5)
    assert.equal(calls.length,enhanced?15:10)
    assert.equal(new Set(calls.filter((_,i)=>i%(enhanced?3:2)===0).map(c=>c[3])).size,5)
    sounds.push(calls)
  }
  assert.notDeepEqual(...sounds)
})
