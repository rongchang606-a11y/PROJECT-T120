import { clamp, direction, wrap } from '../src/geometry.js'

export const CAMERA_DEFAULTS=Object.freeze({lead:1.5,delay:.28,response:.24})
export const CAMERA_MODES=['K0','K1','K2']

export class StudyCamera {
  reset() {
    this.heading=null
    this.stable=0
    this.dx=0
    this.dy=0
  }
  constructor(){this.reset()}
  advance(mode,heading,dt,options=CAMERA_DEFAULTS) {
    if(mode!=='K2')return
    if(this.heading===null||Math.abs(wrap(heading-this.heading))>Math.PI/15){
      this.heading=heading
      this.stable=0
    }else this.stable+=dt
    const wanted=direction(heading)
    const lead=this.stable>=options.delay?options.lead:0
    const response=1-Math.exp(-dt/options.response)
    this.dx+=(wanted.x*lead-this.dx)*response
    this.dy+=(wanted.y*lead-this.dy)*response
  }
  view(mode,actor,map,width,height){
    const h=22.5
    const w=h*width/height
    const heading=direction(actor.angle)
    const dx=mode==='K0'?heading.x*3:mode==='K2'?this.dx:0
    const dy=mode==='K0'?heading.y*3:mode==='K2'?this.dy:0
    const insetX=Math.min(w/2,map.w/2),insetY=Math.min(h/2,map.h/2)
    const x=clamp(actor.x+dx,insetX,map.w-insetX)-w/2
    const y=clamp(actor.y+dy,insetY,map.h-insetY)-h/2
    return {x,y,w,h}
  }
}

export function viewReach(actor,box,heading) {
  const {x,y}=direction(heading)
  const horizontal=x>1e-9?(box.x+box.w-actor.x)/x:x<-1e-9?(box.x-actor.x)/x:Infinity
  const vertical=y>1e-9?(box.y+box.h-actor.y)/y:y<-1e-9?(box.y-actor.y)/y:Infinity
  return Math.min(horizontal,vertical)
}
