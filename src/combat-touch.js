import { clamp, wrap } from './geometry.js'
import { TouchControls } from './touch.js'

export const MOBILE_FIRE_DEFAULTS=Object.freeze({fireSize:92,fireThreshold:.25})

export function fireStick(dx,dy,radius,threshold,engaged){
  const extent=Math.hypot(dx,dy)/radius
  const active=extent>=(engaged?threshold-.08:threshold)
  return {active,angle:Math.atan2(dy,dx),extent:Math.min(extent,1)}
}

export function mobileFacing(current,move,right,dt){
  // The right stick owns facing only while it requests a shot. Moving stays independent.
  const firing=Boolean(right?.active)
  if(!firing&&!move.moveScale)return {angle:current,fire:false}
  const target=firing?right.angle:Math.atan2(move.y,move.x)
  const error=wrap(target-current)
  if(firing){
    const limit=44*dt
    const aligned=Math.abs(error)<=limit
    return {angle:aligned?target:wrap(current+Math.sign(error)*limit),fire:aligned}
  }
  // Ease only the handoff to walking, while staying on the shortest arc through ±π.
  const turn=clamp(error*(1-Math.exp(-dt/.072)),-17*dt,17*dt)
  return {angle:Math.abs(error)<.012?target:wrap(current+turn),fire:false}
}

export class CombatTouch extends TouchControls {
  constructor(root,blocked) {
    super(root,blocked)
    Object.assign(this.options,MOBILE_FIRE_DEFAULTS)
    this.updateStyle()
  }
  resetAction(){
    super.resetAction()
    this.right=null
  }
  role(_event,button){
    return button?.dataset.touch
  }
  press(p,event){
    if(p.role==='fire'){
      // Use the contact point as neutral. Landing off-center can never fire by itself.
      this.right={active:false,angle:0,extent:0}
    }else super.press(p,event)
  }
  move(event){
    const p=this.pointers.get(event.pointerId)
    if(p?.role!=='fire'){super.move(event);return}
    const {fireSize,fireThreshold}=this.options
    this.right=fireStick(event.clientX-p.x,event.clientY-p.y,fireSize/2,fireThreshold,this.right.active)
    this.paint()
  }
  end(event,cancelled){
    if(this.pointers.get(event.pointerId)?.role==='fire')this.right=null
    super.end(event,cancelled)
  }
  paint(){
    super.paint()
    const stick=this.right
    const offset=(stick?.extent??0)*this.options.fireSize*.31
    this.layer.style.setProperty('--fire-x',Math.cos(stick?.angle??0)*offset+'px')
    this.layer.style.setProperty('--fire-y',Math.sin(stick?.angle??0)*offset+'px')
    this.layer.classList.toggle('firing',Boolean(stick?.active))
  }
  read(actor,active,context,dt){
    const action=super.read(actor,active,context)
    if(!active||this.blocked())return action
    // No latent shots are queued. The current deflection must survive until this step.
    Object.assign(action,mobileFacing(actor.angle,action,action.interact?null:this.right,dt))
    return action
  }
}
