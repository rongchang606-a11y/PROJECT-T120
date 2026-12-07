import './style.css'
import './touch.css'
import { Game,STEP,CALLS } from './game.js'
import { config,PRESETS,WEAPONS,ttk } from './config.js'
import { camera, dist, visible } from './geometry.js'
import { range } from './map.js'
import { SPACES,SPACE_LABELS } from './spaces.js'
import { canInteract, planted } from './objective.js'
import { gunOf } from './combat.js'
import { Renderer } from './render.js'
import { Sound } from './audio.js'
import { KeyboardMouse } from './input.js'
import { TOUCH_DEFAULTS } from './touch.js'
import { CombatTouch, MOBILE_FIRE_DEFAULTS } from './combat-touch.js'
import { bindMobileViewport } from './mobile-viewport.js'
import { SniperView, objectiveLabel, TACTIC_PROFILES } from './tactical-play.js'

const $ = id=>document.getElementById(id)
const menu=$('menu')
const play=$('play')
const stage=$('stage')
const field=$('field')
const renderer=new Renderer(field,$('radar'),$('brief-map'))
const query=new URLSearchParams(location.search)
const p0=query.has('p0')
const enhanced=!p0&&query.get('feedback')!=='base'
const tacticOption=query.get('tactics')
const tactical=!p0&&tacticOption!=='base'
const defaultTactics='alternating'
const tacticProfile=Object.hasOwn(TACTIC_PROFILES,tacticOption)?tacticOption:defaultTactics
const scope=new SniperView()
const sound=new Sound({enhanced})
const input=new KeyboardMouse(field,()=>Boolean(document.querySelector('dialog[open]'))||!$('commands').hidden||!$('scoreboard').hidden)
const touchMode=matchMedia('(pointer:coarse)').matches
const portrait=matchMedia('(orientation:portrait)')
const touch=touchMode?new CombatTouch(play,input.blocked):null
document.body.classList.toggle('touch-mode',touchMode)
const debug={omni:false,paths:false,states:false}
const reasons={defused:'装置已拆除',exploded:'装置已引爆',elimination_planted:'CT 全员阵亡 / 装置已安装',elimination:'敌方全员阵亡',time:'进攻时间耗尽'}
const bombNames={unplanted:'装置待命',carried:'装置携带中',dropped:'装置掉落',planting:'安装中',planted:'装置已安装',defusing:'拆除中',defused:'已拆除',exploded:'已引爆'}
let settings=config('B')
document.body.classList.toggle('research-p0',p0)
const requestedSpace=query.get(p0?'p0':'space')
const defaultSpace='C'
let activeSpace=Object.hasOwn(SPACES,requestedSpace)?requestedSpace:defaultSpace
let selection={side:'CT',weapon:'rifle',seed:120}
let game=null
let focusIndex=0
let frame=performance.now()
let accumulator=0
let briefingDirty=true
let speed=1
let qaStats={frames:0,long:0,max:0,steps:0}
let lastHud=0
let nextHud=0
let debugCopy=null
let debugWeapon='rifle'

function set(id,value){const node=$(id);if(node.textContent!==String(value))node.textContent=value}
function toggle(id,show){$(id).hidden=!show}
function dialog(id){
  input.clear()
  touch?.clear()
  if(id==='debug'){openDebug();return}
  $(id).showModal()
}
function selectPreset(key) {
  settings=config(key)
  set('menu-preset',key+' / '+PRESETS[key].label)
  syncSelection()
}
function syncSelection() {
  for(const button of document.querySelectorAll('[data-side]')) {
    const selected=button.dataset.side===selection.side
    button.classList.toggle('selected',selected)
    button.setAttribute('aria-pressed',selected)
  }
  for(const button of document.querySelectorAll('[data-gun]')) {
    const selected=button.dataset.gun===(game?.map.id==='range'?game.weapon:selection.weapon)
    button.classList.toggle('selected',selected)
    button.setAttribute('aria-pressed',selected)
  }
  for(const button of document.querySelectorAll('[data-preset]')) {
    const selected=button.dataset.preset===(button.closest('#debug')&&debugCopy?debugCopy.preset:settings.preset)
    button.classList.toggle('selected',selected)
    button.setAttribute('aria-pressed',selected)
  }
}
function weaponsHtml(compact=false) {
  return Object.entries(WEAPONS).filter(([id])=>id!=='pistol').map(([id,w])=>'<button type="button" data-gun="'+id+'">'+(compact?w.name:'<b>'+w.model+'</b><span>'+w.name+'</span>')+'</button>').join('')
}
function presetsHtml() {
  return Object.entries(PRESETS).map(([key,p])=>'<button type="button" data-preset="'+key+'"><b>'+key+' / '+p.label+'</b><span>'+p.speed.toFixed(1)+' m/s · '+ttk(config(key).guns.rifle).toFixed(2)+' s</span></button>').join('')
}
for(const id of ['weapon-select','lab-weapons','prep-weapons'])$(id).innerHTML=weaponsHtml(id==='prep-weapons')
for(const id of ['setup-presets','debug-presets'])$(id).innerHTML=presetsHtml()
$('command-list').innerHTML=Object.entries(CALLS).map(([key,name],i)=>'<button type="button" data-call="'+key+'"><kbd>'+[1,2,3,4,5,6][i]+'</kbd>'+name+'</button>').join('')
syncSelection()
const spaceSelect=$('space-select')
for(const [id,text] of Object.entries(SPACE_LABELS))spaceSelect.add(new Option(text,id))
spaceSelect.value=activeSpace
function changeMap(){
  const map=SPACES[activeSpace]
  set('hero-map-name',' / '+map.name)
  set('menu-map-name',map.name)
  set('menu-map-size',Number(map.w.toFixed(2))+' × '+Number(map.h.toFixed(2))+' M')
  set('setup-map-name',map.name+' / 5V5')
  document.title='PROJECT T120 · '+map.name
  briefingDirty=true
}
spaceSelect.onchange=()=>{activeSpace=spaceSelect.value;changeMap()}
changeMap()

function start(map=SPACES[activeSpace],{bots=false,preserveDebug=false}={}){
  for(const d of document.querySelectorAll('dialog[open]'))d.close()
  if(!preserveDebug)Object.assign(debug,{omni:false,paths:false,states:false})
  game=new Game({map,settings:structuredClone(settings),side:map.id==='range'?'CT':selection.side,weapon:selection.weapon,seed:selection.seed,bots,researchTactics:tactical&&map.space==='C'?tacticProfile:false})
  scope.reset()
  focusIndex=0
  renderer.view=null
  renderer.intel=[]
  input.clear()
  touch?.clear()
  accumulator=0
  nextHud=0
  play.hidden=false
  menu.hidden=true
  document.body.classList.add('playing')
  $('goto-menu').classList.remove('active')
  $('goto-range').classList.toggle('active',map.id==='range')
  $('range-weapons-btn').hidden=map.id!=='range'
  $('touch-range').hidden=map.id!=='range'
  $('order-btn').disabled=map.id==='range'
  toggle('commands',false)
  toggle('scoreboard',false)
  set('stage-name',map.name)
  set('mode-label',map.id==='range'?'独立射击实验':'5v5 双点爆破')
  sound.unlock()
  syncSelection()
  refreshHud(game.player)
}
function goMenu() {
  if(game&&['prep','live'].includes(game.phase)&&!$('pause').open&&document.querySelector('dialog[open]'))return
  for(const d of document.querySelectorAll('dialog[open]'))d.close()
  game=null
  input.clear()
  touch?.clear()
  play.hidden=true
  menu.hidden=false
  document.body.classList.remove('playing')
  $('goto-menu').classList.add('active')
  $('goto-range').classList.remove('active')
  briefingDirty=true
  syncSelection()
}
function observer() {
  if(game.player.alive)return game.player
  const team=game.actors.filter(a=>a.alive&&a.side===game.player.side)
  if (team.length) return team[((focusIndex%team.length)+team.length)%team.length]
  return game.player
}
function formatClock(seconds) {
  const whole=Math.max(0,Math.ceil(seconds-1e-7))
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')
}
function openOrders() {
  if(!game || game.map.id==='range'|| !game.player.alive || !['prep','live'].includes(game.phase)) return
  const next=$('commands').hidden
  input.clear()
  toggle('commands',next)
}
function issue(key){
  if(game?.issue(key)){
    input.clear()
    toggle('commands',false)
    nextHud=0
  }
}
function hudHtml(id,html) {
  const el=$(id)
  if(el.dataset.drawn===html)return
  el.innerHTML=html
  el.dataset.drawn=html
}
function refreshHud(a) {
  const b=game.bomb
  const rangeMode=game.map.id==='range'
  const now=game.time
  const lit=planted(b)
  const round=String(game.round).padStart(2,'0')
  const pre=game.phase==='prep'
  const fin=game.phase==='match'
  const result=game.phase==='result'
  toggle('score',!rangeMode)
  set('score-ct',game.scores[game.teamFor('CT')])
  set('score-t',game.scores[game.teamFor('T')])
  set('round-num','回合 '+round)
  set('clock',formatClock(pre?game.phaseEnd-now:lit?b.deadline-now:game.roundDeadline-now))
  set('clock-label',(tactical&&objectiveLabel(game,a))||(pre?'准备阶段':lit?b.site+' 点 · 已安装':result?'回合结算':'回合剩余'))
  $('clock').parentElement.classList.toggle('urgent',lit)
  for(const side of ['CT','T']){
    hudHtml('alive-'+side.toLowerCase(),game.actors.filter(p=>p.side===side).map(p=>'<i class="'+(p.alive?'':'lost')+'"></i>').join(''))
  }
  const p=game.player
  set('objective-state',rangeMode?'固定靶 / 复位':lit?b.site+' 点 · '+bombNames[b.state]:b.carrier===p.id?'你携带装置':bombNames[b.state]??'装置待命')
  set('player-tag',p.alive?a.side+' / '+(a.side==='CT'?'防守方':'进攻方'):a===p?'等待下一回合':'观战 / '+a.name)
  $('player-tag').parentElement.style.borderLeftColor=a.side==='CT'?'var(--ct)':'var(--t)'
  set('health-value',Math.ceil(a.hp))
  $('health-bar').style.width=a.hp+'%'
  $('health-bar').style.background=a.side==='CT'?'var(--ct)':'var(--t)'
  const [gun,ammo,activeGun]=gunOf(game,a)
  if(touch)set('touch-focus',tactical&&p.alive&&activeGun==='sniper'?(scope.amount>1?'观察中':'狙击观察'):'精瞄')
  set('gun-name',gun.model+' / '+gun.name)
  set('ammo-now',ammo.mag)
  set('ammo-stock','/ '+ammo.reserve)
  $('slot1').classList.toggle('on',a.slot===0)
  $('slot2').classList.toggle('on',a.slot===1)
  const kills=game.events.filter(e=>e.type==='kill'&&now-e.t<4.4).slice(-4).reverse()
  hudHtml('killfeed',kills.map(e=>'<div>'+game.actors[e.actor].name+' <b>'+WEAPONS[e.weapon].model+'</b> '+game.actors[e.target].name+'</div>').join(''))
  toggle('ready',pre)
  if(pre) {
    const swap=game.round===game.config.limits.swap+1
    set('phase-kicker','ROUND '+round+' / '+(swap?'SIDE SWITCH':'PREP'))
    set('phase-title',swap?'攻防交换':'回合准备')
    set('phase-detail',p.side+' · '+(p.side==='CT'?'防守 A、B 两个爆破点':'与小队夺取爆破点')+'  /  '+Math.ceil(game.phaseEnd-now)+' 秒')
  }
  toggle('result-panel',result||fin)
  toggle('match-actions',fin)
  if(result||fin) {
    set('result-kicker',fin?'MATCH / 完赛':'ROUND '+round+' / 结算')
    set('result-title',fin?game.scores[0]>game.scores[1]?'行动胜利':'行动结束':game.result.winner+' 方获胜')
    set('result-detail',fin?'我方 '+game.scores[0]+'  —  '+game.scores[1]+' 对手':reasons[game.result.reason]+(game.round===game.config.limits.swap?' · 即将交换攻防':''))
  }
  const action=canInteract(game.map,b,p)
  let desc=''
  if(game.phase==='live'){
    if(!p.alive) desc=a===p?'等待下一回合':'观战 · '+a.name+(touch?'':'  <kbd>←</kbd> <kbd>→</kbd>')
    else if(b.operator===p.id) {
      const limit=b.state==='planting'?game.config.limits.plant:game.config.limits.defuse
      desc=(b.state==='planting'?'正在安装':'正在拆除')+' <progress value="'+b.progress+'" max="'+limit+'"></progress>'
    } else if(action) desc=tactical&&action==='defuse'&&b.deadline-now<game.config.limits.defuse?'剩余时间不足以拆除':(touch?'':'<kbd>E</kbd> ')+{plant:'按住安装',defuse:'按住拆除',pickup:'拾取装置'}[action]
    else if(ammo.reloadAt) desc='正在换弹 <progress value="'+(gun.reload-ammo.reloadAt+now)+'" max="'+gun.reload+'"></progress>'
    else if(!ammo.mag&&ammo.reserve)desc=touch?'换弹':'<kbd>R</kbd> 换弹'
  }
  toggle('mid-info',!!desc)
  hudHtml('mid-info',desc)
  const hint=sound.hint
  const heard=!!hint&&game.phase==='live'&&now-hint.at<.72
  toggle('direction',heard)
  if(heard) {
    $('direction').style.transform='translate(-50%,-50%) rotate('+(hint.bearing+Math.PI/2)+'rad)'
    $('direction').querySelector('span').textContent=hint.type==='shot'?'枪声':'脚步'
  }
  toggle('command-toast',game.phase==='live'&&game.command&&now-game.command.at<2.5)
  if(game.command) set('command-toast','指令已发送 · '+CALLS[game.command.key])
  if(!$('scoreboard').hidden) {
    const rows=game.actors.map(k=>'<tr class="'+k.side+'"><td>'+k.side+'</td><td>'+k.name+(k.alive?'':' · 阵亡')+'</td><td>'+game.stats[k.id].kills+'</td><td>'+game.stats[k.id].deaths+'</td></tr>').join('')
    hudHtml('board-list','<table><thead><tr><th>阵营</th><th>队员</th><th>击杀</th><th>阵亡</th></tr></thead><tbody>'+rows+'</tbody></table>')
  }
  toggle('stage-debug',debug.states)
  if(debug.states) {
    const plans=game.tactics
    const actors=game.actors.filter(k=>k.side===a.side||debug.omni)
    set('stage-debug',(plans?'CT '+plans.CT.stage+' / T '+plans.T.stage+' '+plans.T.site+'\n':'')+'装置 '+b.state+' '+b.progress.toFixed(2)+'s\n'+actors.map(k=>k.side+' '+k.index+' · '+(k.alive?k.bot.mode:'阵亡')).join('\n'))
  }
}
const tuning=[
  ['speed','移动速度 (m/s)',1,10,.1],['zoom','镜头缩放',.6,1.65,.05],['fov','视野角度',35,200,1],
  ['spreadScale','扩散倍率',.1,3,.05],['movePenalty','移动精度惩罚',0,.5,.001],['aiReaction','AI 反应 (s)',.05,1.5,.025],
  ['aiDifficulty','AI 难度倍率',.4,1.8,.05],['round','回合 (s)',15,180,1],['plant','安装 (s)',.5,10,.25],['defuse','拆除 (s)',.5,10,.25],
  ['fuse','引爆 (s)',5,75,1]
]
function drawTuning(){
  const get=key=>debugCopy.limits[key]??debugCopy[key]
  const gun=debugCopy.guns[debugWeapon]
  const form=tuning.map(([key,label,min,max,step])=>'<label>'+label+' <input aria-label="'+label+'" type="number" data-tune="'+key+'" value="'+get(key)+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>')
  form.push('<label>武器 <select id="debug-weapon">'+Object.entries(WEAPONS).map(([id,w])=>'<option value="'+id+'" '+(id===debugWeapon?'selected':'')+'>'+w.name+'</option>').join('')+'</select></label>')
  form.push('<label>单发伤害 <input type="number" aria-label="单发伤害" data-tune="damage" min="1" max="150" step="1" value="'+gun.damage+'"></label>')
  form.push('<label>射速 (发/s) <input type="number" aria-label="射速" data-tune="rate" min=".3" max="18" step=".05" value="'+gun.rate+'"></label>')
  $('tuning').innerHTML=form.join('')
}
function openDebug() {
  debugCopy=structuredClone(settings)
  for(const id of ['omni','paths','states']) $(id).checked=debug[id]
  $('autoplay').checked=!!game?.bots
  $('seed').value=selection.seed
  drawTuning()
  syncSelection()
  $('debug').showModal()
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  if(button.matches('.close'))button.closest('dialog').close()
  if(button.matches('.return'))goMenu()
  const {side,gun,preset,call}=button.dataset
  if(side){selection.side=side;syncSelection()}
  if(gun){
    selection.weapon=gun
    game?.setWeapon(gun)
    syncSelection()
  }
  if(preset){
    if(button.closest('#debug')){debugCopy=config(preset);drawTuning();syncSelection()}
    else selectPreset(preset)
  }
  if(call)issue(call)
})
$('tuning').addEventListener('change',e=>{
  if(e.target.id==='debug-weapon'){debugWeapon=e.target.value;drawTuning();return}
  const key=e.target.dataset.tune
  if(!key||!e.target.value||!e.target.checkValidity())return
  const value=Number(e.target.value)
  if(key==='damage'||key==='rate') debugCopy.guns[debugWeapon][key]=value
  else if(key in debugCopy.limits) debugCopy.limits[key]=value
  else debugCopy[key]=value
})
$('debug-reset').onclick=()=>{
  if(!$('seed').checkValidity()||[...$('tuning').querySelectorAll('input')].some(el=>!el.checkValidity()))return
  settings=debugCopy
  set('menu-preset',settings.preset+' / '+PRESETS[settings.preset].label)
  selection.seed=Number($('seed').value)||0
  for(const id of ['omni','paths','states'])debug[id]=$(id).checked
  const bots=$('autoplay').checked
  start(game?.map??SPACES[activeSpace],{bots,preserveDebug:true})
}
$('deploy').onclick=()=>dialog('setup')
$('preset-open').onclick=()=>dialog('setup')
$('setup-form').onsubmit=e=>{e.preventDefault();start()}
$('brand').onclick=goMenu
$('goto-menu').onclick=goMenu
$('goto-range').onclick=()=>start(range)
$('range-start').onclick=()=>start(range)
$('range-weapons-btn').onclick=()=>dialog('lab')
$('help-open').onclick=()=>dialog(touch?'touch-settings':'help')
$('help-footer').onclick=()=>dialog(touch?'touch-settings':'help')
$('pause-btn').onclick=()=>dialog('pause')
$('resume').onclick=()=>$('pause').close()
$('restart').onclick=()=>start(game.map,{bots:game.bots})
$('restart-pause').onclick=()=>start(game.map,{bots:game.bots})
$('order-btn').onclick=openOrders
$('debug-open').onclick=()=>dialog('debug')
$('sound-toggle').onclick=()=>{
  sound.enabled=!sound.enabled
  if(sound.enabled)sound.unlock()
  $('sound-toggle').setAttribute('aria-pressed',sound.enabled)
  set('sound-toggle',sound.enabled?'音效 开':'音效 关')
}
if(touch){
  const controls=[
    ['radius','移动摇杆半径 (px)',26,49,1],
    ['moveDeadZone','移动摇杆死区',.04,.30,.02],['moveSensitivity','移动摇杆灵敏度',.6,1.6,.05],
    ['fireSize','射击摇杆直径 (px)',72,106,2],['fireThreshold','射击摇杆启动阈值',.16,.44,.01],
    ['opacity','控件透明度',.45,1,.01],
    ['renderScale','渲染分辨率',.55,1,.05]
  ]
  const options=$('touch-options')
  function drawTouchOptions(){
    options.innerHTML=controls.map(([key,label,min,max,step])=>
      '<label>'+label+'<output>'+touch.options[key]+'</output><input type="range" data-option="'+key+
      '" min="'+min+'" max="'+max+'" step="'+step+'" value="'+touch.options[key]+'"></label>').join('')
  }
  options.addEventListener('input',e=>{
    const key=e.target.dataset.option
    if(!key)return
    touch.options[key]=Number(e.target.value)
    e.target.previousElementSibling.value=e.target.value
    touch.updateStyle()
  })
  $('touch-defaults').onclick=()=>{Object.assign(touch.options,TOUCH_DEFAULTS,MOBILE_FIRE_DEFAULTS);touch.updateStyle();drawTouchOptions()}
  $('touch-settings-open').onclick=()=>dialog('touch-settings')
  $('touch-range').onclick=()=>dialog('lab')
  $('touch-next').onclick=()=>{focusIndex++;nextHud=0}
  portrait.addEventListener('change',()=>touch.clear())
  bindMobileViewport(play,()=>touch.clear(),$('touch-fullscreen'),$('fullscreen-status'))
  drawTouchOptions()
}
for(const element of document.querySelectorAll('dialog'))element.addEventListener('close',()=>{input.clear();syncSelection()})
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return
  if(e.code==='F2'){e.preventDefault();if(!e.repeat)dialog('debug');return}
  if(!game)return
  if(['Escape','Tab','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
  if(e.code==='Escape'&&!e.repeat){
    if(!$('commands').hidden)toggle('commands',false)
    else dialog('pause')
    return
  }
  if(e.code==='KeyQ'&&!e.repeat){openOrders();return}
  if(!$('commands').hidden) {
    const keys=Object.keys(CALLS)
    if(/^Digit[1-6]$/.test(e.code)&&!e.repeat)issue(keys[Number(e.code.at(-1))-1])
    return
  }
  if(e.code==='Tab'){if(!e.repeat){input.clear();toggle('scoreboard',true);nextHud=0}return}
  if(!game.player.alive&&!e.repeat&&(e.code==='ArrowLeft'||e.code==='ArrowRight')) {
    focusIndex+=e.code==='ArrowLeft'?-1:1
    nextHud=0
    return
  }
  if(!e.repeat)input.down(e.code)
})
window.addEventListener('keyup',e=>{
  input.keys.delete(e.code)
  if(e.code==='Tab')toggle('scoreboard',false)
})
window.addEventListener('blur',()=>toggle('scoreboard',false))
new ResizeObserver(()=>{briefingDirty=true}).observe($('brief-map'))

function repaint(t){
  const delta=Math.min(.1,(t-frame)/1000)
  frame=t
  if(game){
    const paused=!!document.querySelector('dialog[open]')||!!touch&&(portrait.matches||document.hidden)
    const mobileZoom=game.config.zoom*(game.map.mobileZoom??1)
    const viewOptions=touch?{aspect:Math.max(1,field.clientWidth)/Math.max(1,field.clientHeight),followHeading:false,zoom:mobileZoom}:undefined
    if(!paused){
      if(delta>.034) qaStats.long++
      qaStats.max=Math.max(qaStats.max,delta)
      qaStats.frames++
      accumulator+=delta*speed
      while(accumulator+1e-9>=STEP){
        const p=game.player
        const active=p.alive&&game.phase==='live'&&!game.bots
        const action=touch?touch.read(p,active,canInteract(game.map,game.bomb,p),STEP):input.read(active)
        if(touch&&tactical){
          const stable=active&&action.focus&&p.loadout[action.slot??p.slot]==='sniper'&&(action.moveScale??0)<.04&&!action.interact
          scope.step(stable,action.angle??p.angle,STEP)
          viewOptions.offsetX=scope.x
          viewOptions.offsetY=scope.y
        }
        game.step(action,STEP,viewOptions)
        if(touch&&active&&(!game.player.alive||game.phase!=='live'))touch.clear()
        accumulator-=STEP
        qaStats.steps++
      }
    } else if(touch)accumulator=0
    const a=observer()
    const playable=game.player.alive&&!input.blocked()&&game.phase==='live'&&!game.bots
    if(touch){
      touch.sync(playable&&!paused,playable&&!paused?canInteract(game.map,game.bomb,game.player):null,
        !paused&&!game.player.alive&&a!==game.player&&game.phase==='live',game.player.slot)
      renderer.resolutionScale=touch.options.renderScale
    }
    const pointer=touch?touch.pointer(game.player,playable&&!paused):{...input.pointer,active:input.pointer.active&&playable}
    if(viewOptions){
      if(a!==game.player||!game.player.alive||game.phase!=='live')scope.reset()
      viewOptions.offsetX=scope.x
      viewOptions.offsetY=scope.y
    }
    const presentation=touch?{view:camera(a,game.map,mobileZoom,viewOptions),shade:'#10191f88',enhanced}:{enhanced}
    renderer.draw(game,a,debug,pointer,presentation)
    if(!paused)sound.process(game,a,enhanced?e=>
      !(e.actor===a.id&&['hit','kill'].includes(e.type)&&e.target!==a.id)||visible(a,e,game.map,game.config.fov,renderer.view):undefined)
    if(t>nextHud||game.time<lastHud){
      refreshHud(a)
      lastHud=game.time
      nextHud=t+75
    }
  } else if(briefingDirty){
    renderer.drawBriefing(SPACES[activeSpace])
    briefingDirty=false
  }
  requestAnimationFrame(repaint)
}
requestAnimationFrame(repaint)

if(['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).get('qa')==='1'){
  window.t120={
    speed:value=>{speed=Math.max(1,Math.min(8,value))},
    stats:()=>({...qaStats}),
    state:()=>game&&({map:game.map.space??game.map.id,enhanced,tactics:game.researchTactics,scope:scope.amount,phase:game.phase,time:game.time,round:game.round,bomb:game.bomb,scores:game.scores,settings:game.config,player:game.player,actors:game.actors,history:game.history,events:game.events,observer:observer().id,touch:touch&&{options:{...touch.options},held:[...touch.pointers.values()].map(p=>p.role)},drawnActors:renderer.drawnActors,debug:{...debug},view:renderer.view,aimSample:game.aimSample})
  }
}
