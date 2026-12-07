import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch } from '../../../../scripts/chromium.mjs'

const url=process.env.T120_STUDY_URL??'http://127.0.0.1:3012/?qa'
const out=resolve(process.env.T120_STUDY_EVIDENCE??'docs/research/r05/p02/evidence')
await mkdir(out,{recursive:true})
const browser=await launch()
const viewport={width:844,height:390}
const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2,
  recordVideo:{dir:'/tmp/t120-p02-videos',size:viewport}})
const page=await context.newPage()
const cdp=await context.newCDPSession(page)
const fingers=new Map()
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const state=()=>page.evaluate(()=>window.study.state())
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:10000})
const shotCount=()=>page.evaluate(()=>window.study.state().telemetry.shots.length)
const tap=selector=>page.locator(selector).tap()
const snap=name=>page.screenshot({path:resolve(out,name+'.png')})
const faults=[]
page.on('pageerror',e=>faults.push(String(e)))
const result={chromium:browser.version(),viewport,seed:120,layout:[],attacks:[],cameras:[],release:[],checks:[],faults}
const pass=(name)=>{result.checks.push(name);console.log('pass',name)}
const center=async selector=>{
  const box=await page.locator(selector).boundingBox()
  assert.ok(box,selector)
  return {x:box.x+box.width/2,y:box.y+box.height/2}
}
async function down(id,x,y){
  fingers.set(id,{id,x,y})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[...fingers.values()]})
}
async function move(id,x,y){
  fingers.set(id,{id,x,y})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[...fingers.values()]})
}
async function up(id){
  const touch=fingers.get(id)
  fingers.delete(id)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[touch]})
}
async function cancel(){
  fingers.clear()
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
}
async function select(mode,camera,scene,hold){
  await tap('#configure')
  await page.locator('#mode').selectOption(mode)
  await page.locator('#camera').selectOption(camera)
  await page.locator('#scenario').selectOption(scene)
  if(hold!==undefined){
    await page.locator('#options details').evaluate(el=>{el.open=true})
    await page.locator('#hold').selectOption(hold)
  }
  await tap('#options button[type=submit]')
  await wait(({mode,camera,scene})=>{
    const s=window.study.state()
    return s.time>0&&s.mode===mode&&s.camera===camera&&s.scenario===scene
  },{mode,camera,scene})
}
const pauseTicks=async(seconds=.18)=>{
  const now=(await state()).time
  await wait(t=>window.study.state().time>=t,now+seconds)
}
const heading=async value=>wait(a=>{
  const {player}=window.study.state()
  return Math.abs(Math.atan2(Math.sin(player.angle-a),Math.cos(player.angle-a)))<.035
},value)

try{
  await page.goto(url)
  await wait(()=>!!window.study&&window.study.state().view?.w>0)
  assert.equal((await state()).scenario,'free')
  await snap('free-m0-k0')
  for(const [width,height] of [[640,360],[844,390],[800,360],[740,310],[740,385]]){
    await page.setViewportSize({width,height})
    await wait(([w,h])=>{
      const f=document.querySelector('#field')
      const view=window.study.state().view
      return f.clientWidth===w&&f.clientHeight===h&&view&&Math.abs(view.w/view.h-w/h)<.005
    },[width,height])
    const row=await page.evaluate(()=>{
      const f=document.querySelector('#field'),s=window.study.state()
      const controls=[...document.querySelectorAll('header nav button,#move-stick,#fire-button,#reload')].map(el=>{
        const b=el.getBoundingClientRect()
        return {name:el.id,x:b.x,y:b.y,w:b.width,h:b.height}
      })
      return {css:[f.clientWidth,f.clientHeight],pixels:[f.width,f.height],doc:[document.documentElement.scrollWidth,
        document.documentElement.scrollHeight],view:s.view,controls}
    })
    assert.deepEqual(row.css,[width,height])
    assert.deepEqual(row.doc,[width,height])
    assert.ok(Math.abs(row.view.w/row.view.h-width/height)<.005)
    for(const a of row.controls){
      assert.ok(a.w>=44&&a.h>=44&&a.x>=0&&a.y>=0&&a.x+a.w<=width&&a.y+a.h<=height,a.name)
      for(const b of row.controls)if(a!==b){
        assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.name+' overlaps '+b.name)
      }
    }
    result.layout.push(row)
  }
  await page.setViewportSize(viewport)
  await wait(()=>document.querySelector('#field').clientWidth===844)
  // Explicit inset surrogate. Headless Chromium emulation does not supply a physical cutout.
  const inset=await page.evaluate(()=>{
    const root=document.querySelector('#study'),style=root.style
    style.setProperty('--left','34px');style.setProperty('--right','32px');style.setProperty('--bottom','22px')
    const pos=['move-stick','fire-button','fullscreen'].map(id=>{
      const el=document.getElementById(id).getBoundingClientRect()
      return [el.left,el.right,el.bottom]
    })
    style.removeProperty('--left');style.removeProperty('--right');style.removeProperty('--bottom')
    return pos
  })
  assert.ok(inset[0][0]>=34&&inset[1][1]<844-32&&inset[0][2]<390-22&&inset[2][1]<844-32)
  result.insetSurrogate=inset
  const stick=await center('#move-stick')
  await down(1,stick.x,stick.y);await move(1,stick.x+40,stick.y)
  await wait(()=>window.study.state().player.move>4)
  await page.setViewportSize({width:390,height:844})
  await page.locator('#rotate').waitFor()
  const halted=await state()
  await page.waitForTimeout(240)
  assert.equal((await state()).time,halted.time)
  assert.deepEqual((await state()).held,[])
  await cancel()
  await snap('portrait-paused')
  await page.setViewportSize(viewport)
  await wait(time=>window.study.state().time>time,halted.time)
  await tap('#fullscreen')
  await wait(()=>!!document.fullscreenElement)
  result.fullscreen=await page.evaluate(()=>({active:!!document.fullscreenElement,
    root:[document.querySelector('#study').clientWidth,document.querySelector('#study').clientHeight],
    visual:[visualViewport.width,visualViewport.height]}))
  await snap('native-fullscreen')
  await tap('#configure')
  assert.ok(await page.locator('#options').isVisible())
  await tap('#options button[type=submit]')
  await tap('#fullscreen')
  await wait(()=>!document.fullscreenElement)
  await page.evaluate(()=>{
    for(const key of ['requestFullscreen','webkitRequestFullscreen']){
      Object.defineProperty(document.documentElement,key,{configurable:true,value:undefined})
    }
  })
  await tap('#fullscreen')
  await wait(()=>document.querySelector('#notice').textContent.includes('不支持'))
  assert.equal((await state()).fullscreen,false)
  await page.evaluate(()=>{
    delete document.documentElement.requestFullscreen
    delete document.documentElement.webkitRequestFullscreen
  })
  await page.evaluate(()=>{
    Object.defineProperty(document.documentElement,'requestFullscreen',{configurable:true,value:()=>Promise.reject(new Error('QA denied'))})
  })
  await tap('#fullscreen')
  await wait(()=>document.querySelector('#notice').textContent.includes('未允许'))
  await page.evaluate(()=>{delete document.documentElement.requestFullscreen;document.querySelector('#notice').hidden=true})
  pass('Five landscape viewports, inset surrogate, viewport resize, portrait pause, native fullscreen and two fallbacks')

  for(const cam of ['K0','K1','K2'])for(const mode of ['M0','M1','M3-A','M3-B']){
    await select(mode,cam,'free')
    assert.equal(await page.locator('#fire-button').isVisible(),mode==='M0')
    assert.equal(await page.locator('#aim-stick').isVisible(),mode!=='M0')
  }
  await tap('#configure')
  await snap('compare-options')
  await tap('#options button[type=submit]')
  pass('All 12 independent option combinations load without navigation')

  for(const mode of ['M0','M1','M3-A','M3-B']){
    await select(mode,'K1','turn')
    const origin=await state()
    assert.ok(!origin.drawnActors.includes(1))
    if(mode==='M0'){
      const x=470,y=145
      await down(1,x,y)
      await move(1,x+2+844/4.5,y)
      await heading(Math.PI)
      await up(1)
      const fire=await center('#fire-button')
      await down(2,fire.x,fire.y)
      await wait(()=>window.study.state().telemetry.shots.some(s=>s.hit?.length))
      await up(2)
    }else{
      const aim=await center('#aim-stick')
      await down(1,aim.x,aim.y)
      await pauseTicks(.10)
      assert.equal(await shotCount(),0)
      const radius=origin.opts.directionOptions.radius
      await move(1,aim.x-radius*(mode==='M3-A'?.42:.93),aim.y)
      await wait(()=>window.study.state().telemetry.shots.some(s=>s.hit?.length))
      await snap('attack-'+mode.toLowerCase())
      await up(1)
    }
    const s=await state()
    const first=s.telemetry.shots.find(x=>x.hit?.length)
    assert.ok(first.visible.includes(1))
    assert.ok(first.targetError<.036)
    const moveInput=s.telemetry.inputs.find(e=>e.type==='move')
    const turned=s.telemetry.ticks.find(t=>t.wallMs>=moveInput.wallMs&&Math.abs(wrap(t.heading))>.9)
    result.attacks.push({mode,camera:'K1',scenario:'turn',contacts:s.telemetry.inputs.filter(e=>e.type==='down').length,
      observedToHitSimMs:Math.max(0,(first.sim-s.telemetry.firstSeen[1])*1000),
      inputToTurnProxyMs:turned.wallMs-moveInput.wallMs,angularErrorDeg:first.targetError*180/Math.PI,rayErrorDeg:first.rayError*180/Math.PI,
      shots:s.telemetry.shots,inputs:s.telemetry.inputs,firstSeen:s.telemetry.firstSeen,
      premature:s.telemetry.shots.filter(x=>!x.visible.includes(1)).length})
    if(mode==='M0')await snap('attack-m0')
    const count=await shotCount()
    const angleAtRelease=s.player.angle
    await pauseTicks(.21)
    assert.equal(await shotCount(),count)
    assert.equal((await state()).player.angle,angleAtRelease)
  }
  pass('Comparable rear target: four operation modes at K1, actual hit, response proxy and release')

  await select('M0','K1','turn')
  const fire=await center('#fire-button')
  await down(1,fire.x,fire.y)
  await wait(()=>window.study.state().telemetry.shots.length>0)
  await move(1,fire.x-(2+844/4.5),fire.y-18)
  await wait(()=>window.study.state().telemetry.shots.some(s=>s.hit?.length))
  await up(1)
  const drag=(await state()).telemetry
  assert.equal(drag.shots[0].visible.length,0)
  result.m0DragFire={contacts:drag.inputs.filter(e=>e.type==='down').length,
    preVisibleShots:drag.shots.filter(s=>!s.visible.includes(1)).length,shots:drag.shots}

  for(const mode of ['M1','M3-B']){
    await select(mode,'K1','still')
    const right=await center('#aim-stick')
    await down(1,right.x,right.y)
    await move(1,right.x+25,right.y)
    await wait(()=>document.querySelector('#touch-layer').dataset.aim==='observe')
    await pauseTicks(.14)
    assert.equal(await shotCount(),0)
    await move(1,right.x+43,right.y)
    await wait(()=>window.study.state().telemetry.shots.length>0)
    await move(1,right.x+34,right.y)
    await wait(()=>document.querySelector('#touch-layer').dataset.aim==='fire')
    await pauseTicks(.22)
    await move(1,right.x+26,right.y+3)
    await wait(()=>document.querySelector('#touch-layer').dataset.aim==='observe')
    const n=await shotCount()
    await move(1,right.x+34,right.y)
    await pauseTicks(.22)
    assert.equal(await shotCount(),n)
    await up(1)
  }
  pass('Inner/outer hysteresis and M0 drag-fire initial shot quantified')

  for(const mode of ['M3-A','M3-B'])for(const hold of ['0','.18']){
    await select(mode,'K1','retreat',hold)
    const left=await center('#move-stick'),right=await center('#aim-stick')
    await down(1,left.x,left.y)
    await move(1,left.x-42,left.y)
    await heading(Math.PI)
    await down(2,right.x,right.y)
    await move(2,right.x+43,right.y)
    await wait(()=>window.study.state().telemetry.shots.some(s=>s.hit?.length))
    const armed=await state()
    assert.ok(armed.player.move>4)
    assert.ok(Math.abs(armed.player.angle)<.03)
    await snap('retreat-'+mode.toLowerCase()+(hold==='0'?'-immediate':'-hold'))
    await up(2)
    await heading(Math.PI)
    const after=await state()
    const released=after.telemetry.inputs.findLast(e=>e.type==='up'&&e.role==='aim')
    const walking=after.telemetry.ticks.find(t=>t.t>released.sim&&Math.abs(wrap(t.heading-Math.PI))<.04)
    const delay=(walking.t-released.sim)*1000
    assert.ok(hold==='0'?delay<20:delay>=175&&delay<215,delay)
    assert.equal(after.telemetry.shots.filter(shot=>shot.sim>released.sim+1e-7).length,0)
    result.release.push({mode,hold:Number(hold),delaySimMs:delay,shot:armed.telemetry.shots[0],movement:armed.player.move,
      unexpectedHeadingTicks:after.telemetry.ticks.filter(t=>t.t>=armed.time&&t.t<=released.sim&&Math.abs(wrap(t.heading))>.04).length})
    await up(1)
  }

  await select('M3-A','K1','strafe')
  const left=await center('#move-stick'),right=await center('#aim-stick')
  await down(1,left.x,left.y);await move(1,left.x,left.y+41)
  await heading(Math.PI/2)
  await down(2,right.x,right.y)
  await move(2,right.x+43,right.y)
  await wait(()=>window.study.state().telemetry.shots.length>0)
  await snap('strafe-two-thumbs')
  const simultaneous=await state()
  assert.ok(simultaneous.player.move>4)
  assert.ok(Math.abs(simultaneous.telemetry.shots[0].event.aim)<.02)
  await cancel()
  await wait(()=>!window.study.state().held.length&&window.study.state().player.move===0)
  const stopped=await shotCount()
  await pauseTicks(.23)
  assert.equal(await shotCount(),stopped)
  pass('Two-thumb strafe, retreat fire, release timing and cancel recovery')

  for(const camera of ['K0','K1','K2']){
    await select('M1',camera,'turn')
    await pauseTicks(1.12)
    const prior=await state()
    const aim=await center('#aim-stick')
    await down(1,aim.x,aim.y)
    await move(1,aim.x-28,aim.y)
    await heading(Math.PI)
    await pauseTicks(.94)
    const now=await state()
    const input=now.telemetry.inputs.find(e=>e.type==='move')
    const turn=now.telemetry.ticks.find(t=>t.wallMs>=input.wallMs&&Math.abs(wrap(t.heading))>3)
    const after=now.telemetry.ticks.filter(t=>t.t>=turn.t)
    const shift=dist(turn.view,prior.view)
    assert.ok(camera==='K0'?shift>5.85:camera==='K1'?shift<1e-8:shift<.16,shift)
    assert.deepEqual(now.drawnActors,[0,1])
    result.cameras.push({mode:'M1',camera,player:{x:now.player.x,y:now.player.y},prior:prior.view,
      immediate:turn.view,immediateM:shift,after200ms:after.find(t=>t.t>=turn.t+.2)?.view,settled:now.view,
      settledM:dist(now.view,prior.view),shotCount:now.telemetry.shots.length})
    await snap('camera-'+camera.toLowerCase())
    await up(1)
  }
  pass('Independently measured K0/K1/K2 displacement without giving 360° visibility')

  await select('M3-B','K1','corner')
  const before=await state()
  assert.ok(!before.drawnActors.includes(1))
  const stickDown=await center('#move-stick')
  const observe=await center('#aim-stick')
  await down(1,stickDown.x,stickDown.y);await move(1,stickDown.x,stickDown.y+42)
  await down(2,observe.x,observe.y);await move(2,observe.x+27,observe.y)
  await wait(()=>window.study.state().drawnActors.includes(1))
  await snap('corner-visibility')
  await cancel()
  for(const scenario of ['moving','sectors','chain','still']){
    await select('M3-B','K1',scenario)
    const before=await state()
    await pauseTicks(scenario==='sectors'?1.85:.32)
    const after=await state()
    if(scenario==='moving')assert.ok(after.actors[1].y>before.actors[1].y)
    if(scenario==='sectors'||scenario==='chain')assert.equal(after.actors.length,4)
  }
  pass('Wall hides the target until the corner clears; moving, delayed and multi-target fixtures execute')

  result.frameProbe=await page.evaluate(async ()=>{
    const deltas=[]
    let previous=await new Promise(requestAnimationFrame)
    for(let i=0;i<180;i++){
      const now=await new Promise(requestAnimationFrame)
      deltas.push(+(now-previous).toFixed(3))
      previous=now
    }
    const sorted=deltas.toSorted((a,b)=>a-b)
    return {deltas,avgFps:180000/deltas.reduce((a,b)=>a+b,0),p95:sorted[170],longOver34ms:deltas.filter(v=>v>34).length}
  })
  assert.deepEqual(faults,[])
} finally {
  const video=page.video()
  await context.close()
  if(video)await video.saveAs(resolve(out,'study-run.webm'))
  await writeFile(resolve(out,'browser.json'),JSON.stringify(result,null,2)+'\n')
  await browser.close()
}
