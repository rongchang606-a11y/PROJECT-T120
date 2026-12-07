import { clamp, clearLine, wrap } from './geometry.js'

export const TACTIC_PROFILES=Object.freeze({
  spacing:Object.freeze({spacing:true}),
  lanes:Object.freeze({alternate:true}),
  't-lanes':Object.freeze({alternate:true,spacing:'T'}),
  'ct-lanes':Object.freeze({alternate:true,spacing:'CT'}),
  alternating:Object.freeze({spacing:true,alternate:true}),
  cover:Object.freeze({cover:true}),
  support:Object.freeze({spacing:true,cover:true}),
  full:Object.freeze({spacing:true,cover:true,path:true})
})

export function trailSpacing(game,a,move){
  let scale=1
  for(const friend of game.actors){
    if(friend===a||!friend.alive||friend.side!==a.side||friend.index>a.index&&friend.id!==game.bomb.carrier)continue
    const dx=friend.x-a.x,dy=friend.y-a.y
    const gap=Math.hypot(dx,dy)
    if(gap>=1.36||gap<1e-6||(move.x*dx+move.y*dy)/gap<.79||
      !clearLine(a,friend,game.map.walls))continue
    scale=Math.min(scale,clamp((gap-.4)/.85,.44,1))
  }
  return scale
}

export class SniperView {
  constructor(){this.reset()}
  reset(){
    this.angle=null
    this.still=0
    this.x=0
    this.y=0
    this.amount=0
  }
  step(eligible,angle,dt){
    const slow=this.angle===null||Math.abs(wrap(angle-this.angle))<3*dt
    this.angle=angle
    this.still=eligible&&slow?this.still+dt:0
    const want=this.still>=.14?6.5:0
    const ease=1-Math.exp(-dt/.16)
    this.x+=(Math.cos(angle)*want-this.x)*ease
    this.y+=(Math.sin(angle)*want-this.y)*ease
    this.amount=Math.hypot(this.x,this.y)
  }
}

export function objectiveLabel(game,observer){
  const b=game.bomb
  const final=['planted','defusing'].includes(b.state)
  if(!final)return null
  const count=game.actors.filter(a=>a.alive&&a.side===observer.side).length
  if(count===1)return '残局 · '+b.site+' 点'
  return b.state==='defusing'?b.site+' 点 · 正在拆除':null
}
