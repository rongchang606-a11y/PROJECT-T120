import './style.css'
import { Renderer } from '../src/render.js'
import { Sound } from '../src/audio.js'
import { STEP } from '../src/game.js'
import { angle, dist, visible, wrap } from '../src/geometry.js'
import { StudyCamera, CAMERA_DEFAULTS } from './camera.js'
import { DIRECTION_DEFAULTS, StudyTouch } from './controls.js'
import { createScenario, SCENARIOS } from './scenarios.js'

const $=id=>document.getElementById(id)
const root=$('study')
const field=$('field')
const dialog=$('options')
const portrait=matchMedia('(orientation:portrait)')
const coarse=matchMedia('(pointer:coarse)')
const renderer=new Renderer(field,$('radar'))
const rig=new StudyCamera()
const sound=new Sound()
const cameraOptions={...CAMERA_DEFAULTS}
const directionOptions={...DIRECTION_DEFAULTS}
const motionOptions={sensitivity:1,turnDeadZone:2,moveRadius:41,moveDeadZone:.14}
const modeHelp={
  M0:'左摇杆移动。右侧空白处横拖转向，按住射击键开火；拖动射击键可同时转向。',
  M1:'左摇杆只移动。右摇杆内圈可观察，推至外圈开火；回到内圈即停火。',
  'M3-A':'移动时朝向跟随左摇杆。右摇杆超过有效区直接朝拨动方向开火，两只手可独立操作。',
  'M3-B':'移动时朝向跟随左摇杆。右摇杆内圈接管观察，外圈开火；松手交还行走朝向。'
}
const keys=new Set()
const desktop={active:false,x:0,y:0,fire:false}
let lab, telemetry, last=performance.now(), carry=0, reload=false, noticeTimer=0
const qa=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa')
const set=(id,value)=>{if($(id).textContent!==String(value))$(id).textContent=value}
const paused=()=>dialog.open||portrait.matches||document.hidden
const touch=new StudyTouch(root,paused,(type,role)=>{
  if(type==='down'){sound.unlock();keys.clear();desktop.fire=false;desktop.active=false}
  if(qa&&telemetry.inputs.length<900)telemetry.inputs.push({type,role,wallMs:performance.now(),sim:lab.game.time})
})

function reset(){
  touch.clear()
  keys.clear()
  desktop.active=false
  desktop.fire=false
  reload=false
  carry=0
  lab=createScenario($('scenario').value)
  rig.reset()
  telemetry={inputs:[],ticks:[],firstSeen:{},shots:[],lastEvent:0}
  set('scene-label',SCENARIOS[$('scenario').value].label.replace(/^\d+ /,''))
  set('scene-hint',SCENARIOS[$('scenario').value].hint)
  set('variant',$('mode').value+' / '+$('camera').value)
}
function configure(){
  const mode=$('mode').value
  Object.assign(touch.options,{
    sensitivity:motionOptions.sensitivity,turnDeadZone:motionOptions.turnDeadZone,
    radius:motionOptions.moveRadius,moveDeadZone:motionOptions.moveDeadZone
  })
  touch.configure(mode,directionOptions)
  root.style.setProperty('--trigger-ring',100*Math.max(directionOptions.dead+.07,
    mode==='M3-A'?directionOptions.direct:directionOptions.fire)+'%')
  set('mode-help',modeHelp[mode])
  for(const node of dialog.querySelectorAll('[data-group]')){
    const groups={
      m0:mode==='M0',direction:mode!=='M0',stages:mode==='M1'||mode==='M3-B',
      direct:mode==='M3-A',walk:mode.startsWith('M3'),k2:$('camera').value==='K2'
    }
    node.hidden=!groups[node.dataset.group]
  }
  reset()
}
for(const [key,scene] of Object.entries(SCENARIOS))$('scenario').add(new Option(scene.label,key))
for(const id of ['mode','camera','scenario'])$(id).addEventListener('change',configure)
$('hold').addEventListener('change',e=>{directionOptions.hold=+e.target.value;configure()})
for(const control of dialog.querySelectorAll('[data-option]')){
  const key=control.dataset.option
  const config=key in motionOptions?motionOptions:key in directionOptions?directionOptions:cameraOptions
  const output=control.nextElementSibling
  control.value=config[key]
  output.value=control.value
  control.addEventListener('input',()=>{
    config[key]=+control.value
    output.value=control.value
    const entry=touch.mode==='M3-A'?directionOptions.direct:directionOptions.fire
    if(['dead','fire','direct'].includes(key)&&entry<directionOptions.dead+.07){
      output.value=control.value+'（受死区约束）'
    }
  })
  control.addEventListener('change',configure)
}
function openOptions(){
  touch.clear()
  keys.clear()
  desktop.fire=false
  sound.unlock()
  dialog.showModal()
}
$('configure').onclick=openOptions
$('portrait-settings').onclick=openOptions
$('reset').onclick=reset
$('reload').onclick=()=>{sound.unlock();reload=true}

function showNotice(message){
  set('notice',message)
  $('notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{$('notice').hidden=true},4500)
}
function fullElement(){return document.fullscreenElement??document.webkitFullscreenElement}
function syncFull(){
  set('fullscreen',fullElement()?'退出全屏':'全屏')
  $('fullscreen').setAttribute('aria-pressed',String(!!fullElement()))
  updateViewport()
}
$('fullscreen').onclick=async()=>{
  sound.unlock()
  const element=document.documentElement
  try{
    if(fullElement())await (document.exitFullscreen??document.webkitExitFullscreen).call(document)
    else {
      const request=element.requestFullscreen??element.webkitRequestFullscreen
      if(!request){showNotice('此浏览器不支持全屏。实验场已铺满可用视口。');return}
      await request.call(element)
    }
  }catch{
    showNotice('浏览器未允许全屏。实验场继续使用当前可用视口。')
  }
}
let layoutPending=false
function updateViewport(){
  if(layoutPending)return
  layoutPending=true
  requestAnimationFrame(()=>{
    const v=window.visualViewport
    const useVisual=!!v&&Math.abs(v.scale-1)<.02
    const width=Math.floor(useVisual?v.width:window.innerWidth)
    const height=Math.floor(useVisual?v.height:window.innerHeight)
    if(root.clientWidth!==width||root.clientHeight!==height)touch.clear()
    root.style.setProperty('--viewport-width',width+'px')
    root.style.setProperty('--viewport-height',height+'px')
    layoutPending=false
  })
}
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,syncFull)
for(const event of ['fullscreenerror','webkitfullscreenerror'])document.addEventListener(event,()=>{
  showNotice('浏览器未允许全屏。实验场继续使用当前可用视口。')
  syncFull()
})
for(const event of ['resize','orientationchange'])window.addEventListener(event,updateViewport)
window.visualViewport?.addEventListener('resize',updateViewport)
portrait.addEventListener('change',()=>{touch.clear();keys.clear();desktop.fire=false;updateViewport()})
function clearDesktop(){keys.clear();desktop.fire=false;desktop.active=false;reload=false}
window.addEventListener('blur',clearDesktop)
document.addEventListener('visibilitychange',clearDesktop)

window.addEventListener('keydown',e=>{
  if(paused()||coarse.matches||!['KeyW','KeyA','KeyS','KeyD','KeyR'].includes(e.code))return
  if(e.code==='KeyR')reload=true
  else keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function mouse(e){
  if(e.pointerType!=='mouse'||coarse.matches||paused())return
  const bounds=field.getBoundingClientRect()
  desktop.x=(e.clientX-bounds.x)/bounds.width
  desktop.y=(e.clientY-bounds.y)/bounds.height
  desktop.active=true
}
field.addEventListener('pointermove',mouse)
field.addEventListener('pointerdown',e=>{
  mouse(e)
  if(e.pointerType==='mouse'&&!coarse.matches&&!paused()&&e.button===0){
    sound.unlock()
    desktop.fire=true
  }
})
field.addEventListener('pointerleave',()=>{desktop.active=false;desktop.fire=false})
window.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')desktop.fire=false})
root.addEventListener('contextmenu',e=>e.preventDefault())
dialog.addEventListener('close',()=>{touch.clear();keys.clear();desktop.fire=false;reload=false})

function viewFor(game){
  return rig.view($('camera').value,game.player,game.map,Math.max(1,field.clientWidth),Math.max(1,field.clientHeight))
}
function collect(game,action,view){
  const p=game.player
  const seen=game.actors.slice(1).filter(a=>a.alive&&visible(p,a,game.map,game.config.fov,view))
  for(const enemy of seen)telemetry.firstSeen[enemy.id]??=game.time
  if(telemetry.ticks.length<3600)telemetry.ticks.push({t:game.time,wallMs:performance.now(),heading:p.angle,
    move:p.move,firing:!!action.fire,x:p.x,y:p.y,seen:seen.map(a=>a.id),view})
  for(const event of game.events){
    if(event.n<=telemetry.lastEvent)continue
    if(event.type==='shot'){
      const target=game.actors.find(a=>a.id===1)
      const bearing=target&&angle(event,target)
      const offset=target&&Math.abs(wrap(bearing-event.aim))
      const ray=event.rays[0]
      const rayBearing=Math.atan2(ray.ey-event.y,ray.ex-event.x)
      telemetry.shots.push({event,sim:game.time,wallMs:performance.now(),visible:seen.map(a=>a.id),targetError:offset,
        rayError:target&&Math.abs(wrap(bearing-rayBearing)),targetDistance:target&&dist(event,target)})
    }
    if(event.type==='hit'&&event.actor===0){
      const shot=telemetry.shots.at(-1)
      if(shot)(shot.hit??=[]).push({id:event.target,damage:event.damage})
    }
    telemetry.lastEvent=event.n
  }
}

function animate(now){
  const dt=Math.min(.09,(now-last)/1000)
  last=now
  const game=lab.game
  const p=game.player
  const live=!paused()
  touch.sync(live,null,false,0)
  if(live){
    carry+=dt
    while(carry+1e-8>=STEP){
      const action=touch.read(p,true,null,game.time)
      if(!coarse.matches&&(desktop.active||keys.size)){
        action.x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
        action.y=Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
        action.moveScale=1
        if(desktop.active){
          const view=viewFor(game)
          action.angle=angle(p,{x:view.x+desktop.x*view.w,y:view.y+desktop.y*view.h})
          action.fire=desktop.fire
        }
      }
      if(reload){action.reload=true;reload=false}
      lab.step(action,STEP)
      rig.advance($('camera').value,p.angle,STEP,cameraOptions)
      if(qa)collect(game,action,viewFor(game))
      carry-=STEP
    }
    const ammo=p.ammo[0]
    set('ammo',ammo.mag)
    set('reserve','/ '+ammo.reserve)
    set('reload-label',ammo.reloadAt?'换弹中':'换弹')
    set('aim-label',touch.right?.firing?'开火':touch.right?.aiming?'观察':'瞄准')
    set('aim-state',touch.mode==='M0'?'':touch.right?.firing?'开火':touch.right?.aiming?'观察':'')
  }else carry=0
  const view=viewFor(game)
  if(!portrait.matches){
    renderer.draw(game,p,{},touch.pointer(p,live),{view,shade:'#10191f73',radar:false})
    if(live)sound.process(game,p,event=>event.type!=='kill'||visible(p,event,game.map,game.config.fov,view))
  }
  requestAnimationFrame(animate)
}
configure()
syncFull()
requestAnimationFrame(animate)
if(qa)window.study={
  state:()=>({time:lab.game.time,mode:touch.mode,camera:$('camera').value,scenario:$('scenario').value,
    held:[...touch.pointers.values()].map(p=>p.role),player:lab.game.player,
    actors:lab.game.actors,opts:{motionOptions,directionOptions,cameraOptions},view:renderer.view,
    drawnActors:renderer.drawnActors,telemetry,fullscreen:!!fullElement()}),
  reset
}
