import { angle, dist } from './geometry.js'

export class KeyboardMouse {
  constructor(canvas,blocked) {
    this.canvas=canvas
    this.blocked=blocked
    this.keys=new Set()
    this.pointer={x:.5,y:.5,active:false,focus:false}
    this.buttons=0
    this.firePressed=false
    this.slot=undefined
    this.reload=false
    canvas.addEventListener('pointermove',e=>this.update(e))
    canvas.addEventListener('mousedown',e=>{
      if(this.blocked())return
      this.update(e)
      this.buttons=e.buttons
      if(e.button===0)this.firePressed=true
      e.preventDefault()
    })
    canvas.addEventListener('pointerleave',()=>{
      this.pointer.active=false
      this.buttons=0
    })
    window.addEventListener('mouseup',e=>{this.buttons&=e.buttons})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    window.addEventListener('blur',()=>this.clear())
  }
  update(e){
    if(e.pointerType==='touch')return
    const r=this.canvas.getBoundingClientRect()
    this.pointer.x=(e.clientX-r.left)/r.width
    this.pointer.y=(e.clientY-r.top)/r.height
    this.pointer.active=true
  }
  down(code) {
    if (this.blocked()) return
    this.keys.add(code)
    if(code==='Digit1'||code==='Digit2') this.slot=code==='Digit1'?0:1
    if(code==='KeyR') this.reload=true
  }
  clear() {
    this.buttons=0
    this.firePressed=false
    this.keys.clear()
    this.slot=undefined
    this.reload=false
    this.pointer.focus=false
  }
  read(actor,view,active) {
    if(!active||this.blocked())return {}
    const has=key=>Number(this.keys.has(key))
    const pointer=this.pointer
    const p=view?{x:view.x+pointer.x*view.w,y:view.y+pointer.y*view.h}:actor
    const turn=pointer.active&&dist(actor,p)>.16?angle(actor,p):actor.angle
    const result={
      x:has('KeyD')-has('KeyA'),y:has('KeyS')-has('KeyW'),angle:turn,quiet:has('ShiftLeft')||has('ShiftRight'),
      focus:!!(this.buttons&2),fire:this.firePressed||!!(this.buttons&1),interact:!!has('KeyE'),slot:this.slot,reload:this.reload
    }
    this.slot=undefined
    this.reload=false
    this.firePressed=false
    this.pointer.focus=result.focus
    return result
  }
}
