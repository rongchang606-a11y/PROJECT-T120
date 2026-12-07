import { TouchControls } from '../src/touch.js'

export const MODES=['M0','M1','M3-A','M3-B']
export const DIRECTION_DEFAULTS=Object.freeze({radius:47,dead:.15,fire:.77,direct:.28,hold:.18})

export function rightStick(dx,dy,wasFiring,mode,options=DIRECTION_DEFAULTS){
  const steps=Math.hypot(dx,dy)/options.radius
  const direct=mode==='M3-A'
  const entry=Math.max(options.dead+.07,direct?options.direct:options.fire)
  const exit=Math.max(options.dead,entry-.09)
  const firing=steps>=(wasFiring?exit:entry)
  return {firing,aiming:direct?firing:steps>options.dead,angle:Math.atan2(dy,dx),extent:Math.min(1,steps)}
}

export function chooseHeading(mode,current,movement,right,heldUntil,now){
  if(right?.aiming)return right.angle
  if((mode==='M3-A'||mode==='M3-B')&&!right?.used&&now>=heldUntil&&movement.moveScale>0){
    return Math.atan2(movement.y,movement.x)
  }
  return current
}

export class StudyTouch extends TouchControls {
  constructor(root,blocked,onInput){
    super(root,blocked)
    this.onInput=onInput
    this.mode='M0'
    this.direction={...DIRECTION_DEFAULTS}
    this.clock=0
    this.root.dataset.mode=this.mode
    this.updateStyle()
  }
  resetAction(){
    super.resetAction()
    this.right=null
    this.holdUntil=0
  }
  updateStyle(){
    super.updateStyle()
    if(this.direction)this.layer.style.setProperty('--aim-size',this.direction.radius*2+'px')
  }
  configure(mode,options){
    this.clear()
    this.mode=mode
    this.root.dataset.mode=mode
    Object.assign(this.direction,options)
    this.updateStyle()
  }
  down(e){
    const button=e.target.closest('[data-touch]')
    if(this.mode!=='M0'){
      if(!button)return
      if(button.dataset.touch==='aim'){
        if(e.pointerType!=='touch'||!this.active||this.blocked()||this.has('aim'))return
        const r=button.getBoundingClientRect()
        const p={role:'aim',element:button,cx:r.x+r.width/2,cy:r.y+r.height/2}
        e.preventDefault()
        this.pointers.set(e.pointerId,p)
        button.setPointerCapture(e.pointerId)
        this.right={used:false,firing:false,aiming:false,x:0,y:0}
        this.onInput('down','aim')
        this.paint()
        return
      }
    }
    super.down(e)
    const p=this.pointers.get(e.pointerId)
    if(p)this.onInput('down',p.role)
  }
  move(e){
    const p=this.pointers.get(e.pointerId)
    if(p?.role==='aim'){
      const dx=e.clientX-p.cx,dy=e.clientY-p.cy
      const next=rightStick(dx,dy,this.right.firing,this.mode,this.direction)
      this.right={...next,used:this.right.used||next.aiming,
        x:Math.cos(next.angle)*next.extent*this.direction.radius*.67,
        y:Math.sin(next.angle)*next.extent*this.direction.radius*.67}
      this.onInput('move','aim')
      this.paint()
      return
    }
    super.move(e)
    if(p)this.onInput('move',p.role)
  }
  end(e,cancelled){
    const p=this.pointers.get(e.pointerId)
    if(!p)return
    if(p.role==='aim'&&!cancelled){
      if(this.right.used)this.holdUntil=this.clock+this.direction.hold
      this.right=null
    }
    super.end(e,cancelled)
    this.onInput(cancelled?'cancel':'up',p.role)
    this.paint()
  }
  paint(){
    super.paint()
    this.layer.style.setProperty('--aim-x',(this.right?.x??0)+'px')
    this.layer.style.setProperty('--aim-y',(this.right?.y??0)+'px')
    this.layer.dataset.aim=this.right?.firing?'fire':this.right?.aiming?'observe':'neutral'
  }
  read(actor,active,context,clock){
    this.clock=clock
    const action=super.read(actor,active,context)
    if(!active||this.blocked()||this.mode==='M0')return action
    action.angle=chooseHeading(this.mode,actor.angle,this.moveAction,this.right,this.holdUntil,clock)
    action.fire=!!this.right?.firing
    return action
  }
}
