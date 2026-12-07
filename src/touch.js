import { clamp, offset, direction, wrap } from './geometry.js'

export const TOUCH_DEFAULTS = Object.freeze({
  sensitivity:1, turnDeadZone:2, verticalTurn:0, radius:41, moveDeadZone:.14, moveSensitivity:1,
  fireSize:66, opacity:.78, renderScale:1
})

export function analog(dx,dy,radius,deadZone,sensitivity) {
  const distance=Math.hypot(dx,dy)
  const scale=clamp((distance/radius-deadZone)/(1-deadZone)*sensitivity,0,1)
  if(!scale)return {x:0,y:0,moveScale:0}
  return {x:dx/distance,y:dy/distance,moveScale:scale}
}

export function turnDrag(pointer,x,y,width,options) {
  const dx=x-pointer.x,dy=y-pointer.y
  pointer.x=x
  pointer.y=y
  const travel=dx+dy*options.verticalTurn
  if(!pointer.moving){
    pointer.pending+=travel
    if(Math.abs(pointer.pending)<=options.turnDeadZone)return 0
    pointer.moving=true
    const remainder=pointer.pending-Math.sign(pointer.pending)*options.turnDeadZone
    return remainder/width*4.5*Math.PI*options.sensitivity
  }
  return travel/width*4.5*Math.PI*options.sensitivity
}

const interactions={pickup:'拾取',plant:'安装',defuse:'拆除'}
export class TouchControls {
  constructor(root,blocked) {
    this.root=root
    this.blocked=blocked
    this.options={...TOUCH_DEFAULTS}
    this.layer=root.querySelector('#touch-layer')
    this.interact=root.querySelector('#touch-interact')
    this.next=root.querySelector('#touch-next')
    this.focusButton=root.querySelector('#touch-focus')
    this.slotButton=root.querySelector('#touch-slot')
    this.active=false
    this.context=null
    this.pointers=new Map()
    this.resetAction()
    root.addEventListener('pointerdown',e=>this.down(e))
    root.addEventListener('pointermove',e=>this.move(e))
    root.addEventListener('pointerup',e=>this.end(e,false))
    for(const event of ['pointercancel','lostpointercapture'])root.addEventListener(event,e=>this.end(e,true))
    for(const event of ['blur','pagehide','orientationchange'])window.addEventListener(event,()=>this.clear())
    window.screen.orientation?.addEventListener('change',()=>this.clear())
    document.addEventListener('visibilitychange',()=>this.clear())
    this.updateStyle()
  }
  resetAction() {
    this.moveAction={x:0,y:0,moveScale:0}
    this.turn=0
    this.focus=false
    this.fireTap=false
    this.pickupTap=false
    this.reload=false
    this.slot=false
  }
  updateStyle() {
    const {radius,fireSize,opacity}=this.options
    this.layer.style.setProperty('--stick-size',2*radius+'px')
    this.layer.style.setProperty('--fire-size',fireSize+'px')
    this.layer.style.setProperty('--touch-opacity',opacity)
  }
  clear() {
    const captured=[...this.pointers]
    this.pointers.clear()
    for(const [id,{element}] of captured)if(element.hasPointerCapture(id))element.releasePointerCapture(id)
    this.resetAction()
    this.paint()
  }
  paint() {
    const stick=this.moveAction
    this.layer.style.setProperty('--stick-x',stick.x*stick.moveScale*this.options.radius+'px')
    this.layer.style.setProperty('--stick-y',stick.y*stick.moveScale*this.options.radius+'px')
    this.focusButton.setAttribute('aria-pressed',String(this.focus))
    this.layer.classList.toggle('firing',this.has('fire'))
    this.interact.classList.toggle('held',this.has('interact'))
  }
  has(role) {return [...this.pointers.values()].some(p=>p.role===role)}
  sync(active,context,spectating,slot) {
    if(this.active&&!active)this.clear()
    this.active=active
    this.layer.hidden=!active
    this.next.hidden=!spectating
    if(this.context!==context){
      this.context=context
      for(const p of this.pointers.values())if(p.role==='interact'&&p.context!==context)p.context=null
      if(context!=='pickup')this.pickupTap=false
      this.interact.textContent=interactions[context]??''
    }
    this.interact.hidden=!context
    this.slotButton.textContent=slot===1?'主武器':'手枪'
  }
  role(e,button) {
    const rect=this.root.getBoundingClientRect()
    return button?.dataset.touch??(!e.target.closest('button')&&e.clientX>=rect.left+rect.width*.5?'look':null)
  }
  down(e) {
    if(e.pointerType!=='touch'||!this.active||this.blocked())return
    const button=e.target.closest('[data-touch]')
    const role=this.role(e,button)
    if(!role||this.has(role))return
    if(role==='interact'&&!this.context)return
    e.preventDefault()
    const element=button??this.root
    const p={element,role,x:e.clientX,y:e.clientY,moving:false,pending:0,context:this.context}
    this.pointers.set(e.pointerId,p)
    element.setPointerCapture(e.pointerId)
    this.press(p,e)
    this.paint()
  }
  press(p,e) {
    const {role,element}=p
    if(role==='stick'){
      const {left,top,width,height}=element.getBoundingClientRect()
      p.cx=left+width/2
      p.cy=top+height/2
      this.dragStick(p,e)
    }
    if(role==='fire')this.fireTap=true
    if(role==='interact'&&this.context==='pickup')this.pickupTap=true
    if(role==='focus')this.focus=!this.focus
    if(role==='reload')this.reload=true
    if(role==='slot')this.slot=true
  }
  dragStick(p,e) {
    const {radius,moveDeadZone,moveSensitivity}=this.options
    this.moveAction=analog(e.clientX-p.cx,e.clientY-p.cy,radius,moveDeadZone,moveSensitivity)
  }
  move(e) {
    const p=this.pointers.get(e.pointerId)
    if(!p)return
    if(p.role==='stick'){this.dragStick(p,e);this.paint()}
    if(p.role==='look'||p.role==='fire'){
      if(p.role==='look'&&this.has('fire')){
        p.x=e.clientX
        p.y=e.clientY
        return
      }
      this.turn+=turnDrag(p,e.clientX,e.clientY,Math.max(1,this.root.clientWidth),this.options)
    }
  }
  end(e,cancelled) {
    const p=this.pointers.get(e.pointerId)
    if(!p)return
    if(cancelled){this.clear();return}
    this.pointers.delete(e.pointerId)
    if(p.element.hasPointerCapture(e.pointerId))p.element.releasePointerCapture(e.pointerId)
    if(p.role==='stick')this.moveAction={x:0,y:0,moveScale:0}
    this.paint()
  }
  read(actor,active,context) {
    if(!active||this.blocked())return {}
    const held=[...this.pointers.values()].some(p=>p.role==='interact'&&p.context===context)
    const action={
      ...this.moveAction,angle:wrap(actor.angle+this.turn),focus:this.focus,fire:this.fireTap||this.has('fire'),
      interact:!!context&&(held||context==='pickup'&&this.pickupTap),slot:this.slot?1-actor.slot:undefined,reload:this.reload
    }
    this.turn=0
    this.fireTap=false
    this.pickupTap=false
    this.slot=false
    this.reload=false
    return action
  }
  pointer(actor,active) {
    return {active,focus:actor.focus,world:offset(actor,direction(actor.angle),4.4)}
  }
}
