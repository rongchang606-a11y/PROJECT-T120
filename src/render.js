import { bakedMap, pawn } from './art.js'
import { camera, dist, direction, random, visibilityPolygon, visible } from './geometry.js'
import { depot } from './map.js'
import { planted } from './objective.js'
import { tracks } from './intel.js'
import { PROFILES, feedbackSignals, drawFeedback } from './feedback.js'

function pathShape(g,list) {
  g.beginPath()
  list.forEach((p,index)=>index?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y))
  g.closePath()
}
function size(canvas,resolutionScale=1) {
  const px=Math.min(window.devicePixelRatio||1,2)*resolutionScale
  const w=Math.round(canvas.clientWidth*px)
  const h=Math.round(canvas.clientHeight*px)
  if(w&&h&&(canvas.width!==w||canvas.height!==h)){
    canvas.width=w
    canvas.height=h
  }
  return [canvas.width,canvas.height]
}
function objectiveMarker(g,x,y,time,site){
  const blink=.7+Math.sin(time*8)*.22
  g.save();g.translate(x,y)
  g.strokeStyle='rgba(249,162,87,'+blink+')';g.lineWidth=.07
  g.beginPath();g.arc(0,0,.61+.08*Math.sin(time*4),0,Math.PI*2);g.stroke()
  g.rotate(Math.PI/4);g.fillStyle='#201e1a';g.fillRect(-.26,-.26,.52,.52)
  g.strokeStyle='#f6b472';g.strokeRect(-.26,-.26,.52,.52)
  if(site){g.fillStyle='#f1a85d';g.fillRect(-.1,-.1,.2,.2)}
  g.restore()
}
function eventPaint(g,e,t,sourceAllowed,pointAllowed,bodyAllowed,enhanced){
  const age=t-e.t
  if(e.type!=='shot'||age>.23||!sourceAllowed(e)) return
  const profile=enhanced&&PROFILES[e.weapon]
  const traceLife=profile?.life??.093
  g.save()
  for(const [i,ray] of e.rays.entries()){
    const concealed=ray.hit&&!bodyAllowed(ray.target)
    const ex=concealed?ray.clearX:ray.ex
    const ey=concealed?ray.clearY:ray.ey
    const x=concealed?e.muzzle.x:ray.x
    const y=concealed?e.muzzle.y:ray.y
    if(age<traceLife){
      const line=g.createLinearGradient(x,y,ex+1e-5,ey)
      line.addColorStop(0,'#ffcf8730')
      line.addColorStop(.78,profile?.trace??'#ffe9a4c7')
      line.addColorStop(1,'#fff4cf')
      g.globalAlpha=(1-age/(traceLife+.002))*(profile?(i?.54:.90):(i?.66:1))
      g.strokeStyle=line
      g.lineWidth=i?.023:.048
      g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.stroke()
    }
    if(!concealed&&(ray.wall||ray.hit)&&pointAllowed({x:ray.ex,y:ray.ey})&&age<.17){
      g.globalAlpha=1-age/.17
      g.fillStyle=ray.wall?'#ffc46b':'#f49066'
      g.fillRect(ray.ex-.055,ray.ey-.055,.11,.11)
      const rnd=random(e.n+i)
      for(let k=0;k<5;k++){
        const a=rnd()*Math.PI*2
        const r=rnd()*age*4
        g.fillRect(ray.ex+Math.cos(a)*r,ray.ey+Math.sin(a)*r,.055,.041)
      }
    }
  }
  if(age<.066 && pointAllowed(e.muzzle)){
    const flashSize=profile?.flash??.66
    const flash=g.createRadialGradient(e.muzzle.x,e.muzzle.y,0,e.muzzle.x,e.muzzle.y,flashSize)
    flash.addColorStop(0,'#fffac8');flash.addColorStop(.3,'#ffb75fb8');flash.addColorStop(1,'#ed934100')
    g.globalAlpha=1-age/.067
    g.fillStyle=flash;g.beginPath();g.arc(e.muzzle.x,e.muzzle.y,flashSize,0,Math.PI*2);g.fill()
    g.translate(e.muzzle.x,e.muzzle.y);g.rotate(e.aim)
    g.fillStyle='#fff4b9'
    pathShape(g,[{x:-.15,y:0},{x:.29,y:-.11},{x:.53,y:0},{x:.12,y:.1}]);g.fill()
  }
  g.restore()
}
export class Renderer {
  constructor(field,radar,briefing) {
    this.field=field
    this.radar=radar
    this.briefing=briefing
    this.intelTick=-1
    this.intel=[]
  }
  drawBriefing(map=depot){
    const canvas=this.briefing
    const [w,h]=size(canvas)
    if(w<2||h<2) return
    const g=canvas.getContext('2d')
    g.clearRect(0,0,w,h)
    const texture=bakedMap(map)
    const s=Math.max(h/54,w/101)
    const x=w*.746-map.w*s/2
    const y=h*.51-map.h*s/2
    g.save()
    g.translate(x+map.w*s/2,y+map.h*s/2)
    g.rotate(-.105)
    g.translate(-map.w*s/2,-map.h*s/2)
    g.fillStyle='#070b0d';g.fillRect(-s*.35,-s*.35,(map.w+.7)*s,(map.h+.7)*s)
    g.drawImage(texture,0,0,map.w*s,map.h*s)
    g.strokeStyle='#96aa9c2e';g.lineWidth=1;g.strokeRect(.5,.5,map.w*s-1,map.h*s-1)
    g.scale(s,s)
    const route=[map.spawn.T[1],...map.routes.B[0],map.sites.B.pin]
    g.strokeStyle='#ffb668aa'
    g.lineWidth=.13
    g.setLineDash([.45,.31])
    g.beginPath();route.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();g.setLineDash([])
    for(const p of route){
      g.fillStyle='#edb479';g.beginPath();g.arc(p.x,p.y,.16,0,6.29);g.fill()
    }
    for(const [id,site] of Object.entries(map.sites)){
      const {x,y}=site.pin
      const halo=g.createRadialGradient(x,y,0,x,y,7)
      halo.addColorStop(0,'#f58e4260');halo.addColorStop(1,'#f58e4200')
      g.fillStyle=halo;g.fillRect(x-7,y-7,14,14)
      g.strokeStyle='#ffaf6a';g.lineWidth=.12;g.strokeRect(x-2.05,y-2.05,4.1,4.1)
      g.fillStyle='#171e20';g.fillRect(x-1.45,y-1.45,2.9,2.9)
      g.fillStyle='#ffb46d';g.font='bold 1.68px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(id,x,y+.12)
    }
    g.restore()
    const shade=g.createLinearGradient(w*.21,0,w,0)
    shade.addColorStop(0,'#111719')
    shade.addColorStop(.18,'#111719ed')
    shade.addColorStop(.48,'#11171956')
    shade.addColorStop(1,'#11171912')
    g.fillStyle=shade;g.fillRect(0,0,w,h)
    const vignette=g.createLinearGradient(0,0,0,h)
    vignette.addColorStop(0,'#111719d9')
    vignette.addColorStop(.27,'#11171903')
    vignette.addColorStop(.67,'#11171903')
    vignette.addColorStop(1,'#111719ed')
    g.fillStyle=vignette;g.fillRect(0,0,w,h)
  }
  draw(game,observer,debug={},pointer=null,presentation={}) {
    const [w,h]=size(this.field,this.resolutionScale)
    const g=this.field.getContext('2d')
    const sample=observer===game.player&&observer.alive?game.aimSample:null
    const view=presentation.view??sample?.view??camera(observer,game.map,game.config.zoom)
    this.view=view
    this.drawnActors=[]
    const scale=w/view.w
    const see=p=>debug.omni||observer.alive&&visible(observer,p,game.map,game.config.fov,view)
    const picture=bakedMap(game.map)
    g.setTransform(scale,0,0,h/view.h,-view.x*scale,-view.y*h/view.h)
    g.fillStyle='#172124';g.fillRect(view.x,view.y,view.w,view.h)
    g.drawImage(picture,0,0,game.map.w,game.map.h)
    const fan=debug.omni||!observer.alive?null:visibilityPolygon(observer,game.map,game.config.fov,view)
    if(!debug.omni&&!observer.alive){
      g.fillStyle=presentation.shade??'#10191f9e';g.fillRect(view.x,view.y,view.w,view.h)
    }
    if(fan) {
      g.fillStyle=presentation.shade??'#10191f9e';g.fillRect(view.x,view.y,view.w,view.h)
      g.save();pathShape(g,fan);g.clip();g.drawImage(picture,0,0,game.map.w,game.map.h);g.restore()
      g.strokeStyle='#bacfbc42';g.lineWidth=.028
      for(const i of [1,fan.length-1]){
        g.beginPath();g.moveTo(observer.x,observer.y);g.lineTo(fan[i].x,fan[i].y);g.stroke()
      }
    }
    for(const a of game.actors) {
      const friendly=a.side===observer.side
      if ((!friendly&&!see(a))||(!a.alive&&game.time-a.deadAt>13)) continue
      this.drawnActors.push(a.id)
      pawn(g,a,game.time,friendly,a.id===observer.id)
      if (friendly && a.alive && a.id!==observer.id) {
        g.fillStyle='#d2f3ebb6';g.textAlign='center';g.textBaseline='middle'
        g.font='bold .39px monospace'
        g.fillText(String(a.index+1).padStart(2,'0'),a.x,a.y-.8)
      }
      if(debug.paths&&a.alive&&(friendly||debug.omni||see(a))) {
        g.strokeStyle=a.side==='CT'?'#75ffdb':'#ffb369'
        g.lineWidth=.045;g.beginPath();g.moveTo(a.x,a.y)
        a.bot.path.forEach(p=>g.lineTo(p.x,p.y));g.stroke()
      }
    }
    const b=game.bomb
    if(b.position && (planted(b)||b.state==='dropped') && (observer.side==='T'||see(b.position))) objectiveMarker(g,b.position.x,b.position.y,game.time,b.site)
    g.save()
    if(fan){pathShape(g,fan);g.clip()}
    for(let i=game.events.length-1;i>=0;i--){
      const e=game.events[i]
      if(game.time-e.t>.23)break
      eventPaint(g,e,game.time,event=>event.side===observer.side||see(event),see,id=>{
        const a=game.actors[id]
        return a&&(a.side===observer.side||see(a))
      },presentation.enhanced)
    }
    g.restore()
    const aim=pointer?.world??sample?.point
    if(pointer?.active&&aim) {
      const player=game.player
      const hit=game.events.some(e=>e.type==='hit'&&e.actor===player.id&&game.time-e.t<.12&&see(e))
      g.strokeStyle=hit?'#ffb678':'#eff4e6'
      g.lineWidth=1.25/scale
      const gap=(pointer.focus?.105:.17)+(presentation.enhanced?Math.min(.09,player.recoil*.3):0)
      const length=.17
      g.beginPath()
      for(const v of [[1,0],[-1,0],[0,1],[0,-1]]){
        g.moveTo(aim.x+v[0]*gap,aim.y+v[1]*gap);g.lineTo(aim.x+v[0]*(gap+length),aim.y+v[1]*(gap+length))
      g.stroke();g.fillStyle=g.strokeStyle;g.fillRect(aim.x-.026,aim.y-.026,.052,.052)
      }
    }
    if(presentation.enhanced)drawFeedback(g,feedbackSignals(game,observer,see),pointer?.active?aim:null,scale,w,h)
    if(presentation.radar!==false)this.drawRadar(game,observer,debug)
  }
  drawRadar(game,observer,debug){
    const c=this.radar
    const [w,h]=size(c)
    const g=c.getContext('2d')
    const scale=Math.min(w/game.map.w,h/game.map.h)
    const dx=(w-game.map.w*scale)/2
    const dy=(h-game.map.h*scale)/2
    g.setTransform(1,0,0,1,0,0)
    g.fillStyle='#121a1d';g.fillRect(0,0,w,h)
    g.setTransform(scale,0,0,scale,dx,dy)
    g.fillStyle='#394444';g.fillRect(0,0,game.map.w,game.map.h)
    for(const r of game.map.walls){g.fillStyle='#1e292c';g.fillRect(r.x,r.y,r.w,r.h)}
    for(const [id,site] of Object.entries(game.map.sites)){
      g.fillStyle='#8c6947';g.fillRect(site.x,site.y,site.w,site.h)
      g.font='bold 5px monospace';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff0cc';g.fillText(id,site.x+site.w/2,site.y+site.h/2+.4)
    }
    if(this.intelGame!==game||this.intelSide!==observer.side||game.time>=this.intelTick){
      this.intel=tracks(game,observer.side).map(p=>({...p,x:Math.round(p.x/2)*2,y:Math.round(p.y/2)*2}))
      this.intelTick=game.time+.72
      this.intelGame=game
      this.intelSide=observer.side
    }
    for(const p of this.intel){
      const life=game.time-p.at
      if(life>game.config.limits.intel)continue
      g.save();g.translate(p.x,p.y);g.rotate(Math.PI/4)
      g.globalAlpha=Math.max(.14,.94-life/game.config.limits.intel*.76)
      g.strokeStyle='#ffb873';g.lineWidth=.6;g.strokeRect(-1.25,-1.25,2.5,2.5);g.restore()
    }
    for(const a of game.actors){
      if(!a.alive||(a.side!==observer.side&&!debug.omni))continue
      g.fillStyle=a===observer?'#f8fbf4':a.side==='CT'?'#77dedb':'#f4b671'
      g.beginPath();g.arc(a.x,a.y,a===observer?1.6:1.12,0,Math.PI*2);g.fill()
      if (a===observer){
        const d=direction(a.angle)
        g.strokeStyle='#e9f6f4';g.lineWidth=.63
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.x+d.x*4.3,a.y+d.y*4.3);g.stroke()
      }
    }
    if(planted(game.bomb)){
      const site=game.map.sites[game.bomb.site]
      const p=observer.side==='T'?game.bomb.position:site.pin
      g.strokeStyle='#ffbb83';g.lineWidth=.7;g.beginPath();g.arc(p.x,p.y,3.3+Math.sin(game.time*6)*.45,0,Math.PI*2);g.stroke()
    }
  }
}
