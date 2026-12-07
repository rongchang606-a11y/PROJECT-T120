import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { aimAt, launch, state, url, waitPhase } from '../../../../../scripts/chromium.mjs'

const data = new URL('../data/', import.meta.url)
const media = new URL('../media/', import.meta.url)
const release = JSON.parse(await readFile(new URL('../../../../../evidence/deployment.json', import.meta.url)))
const build={}
for(const [asset,expected] of Object.entries(release.verified.sha256)){
  const response=await fetch(new URL(asset,url))
  assert.equal(response.status,200)
  const sha=createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex')
  assert.equal(sha,expected,asset)
  build[asset]=sha
}
const browser=await launch()
const viewport={width:1280,height:800}
const save=(page,file)=>page.screenshot({path:new URL(file,media).pathname})
const trace=async (page,kind,code=null)=>{
  await page.evaluate(({kind,code})=>{
    window.__r01Result=null
    const type={move:'keydown',aim:'pointermove',shot:'mousedown'}[kind]
    const handler=e=>{
      if((kind==='move'&&e.code!==code)||(kind==='shot'&&e.button!==0))return
      window.removeEventListener(type,handler,true)
      const start=performance.now()
      const before=window.t120.state()
      const playerBefore={x:before.player.x,y:before.player.y,angle:before.player.angle}
      const viewBefore={...before.view}
      const eventNumber=before.events.at(-1)?.n??0
      const rect=document.getElementById('field').getBoundingClientRect()
      const inspect=()=>{
        const s=window.t120.state()
        const shot=s.events.find(e=>e.n>eventNumber&&e.type==='shot'&&e.actor===0)
        const shift=Math.hypot(s.player.x-playerBefore.x,s.player.y-playerBefore.y)
        const turn=Math.atan2(Math.sin(s.player.angle-playerBefore.angle),Math.cos(s.player.angle-playerBefore.angle))
        const changed={move:shift>.001,aim:Math.abs(turn)>.002,shot:!!shot}[kind]
        const elapsed=performance.now()-start
        if(!changed && elapsed<800){requestAnimationFrame(inspect);return}
        const x=s.view.x+(e.clientX-rect.left)*s.view.w/rect.width
        const y=s.view.y+(e.clientY-rect.top)*s.view.h/rect.height
        const expect=Math.atan2(y-s.player.y,x-s.player.x)
        const error=Math.atan2(Math.sin(s.player.angle-expect),Math.cos(s.player.angle-expect))
        window.__r01Result={
          kind, code, elapsedMs:elapsed, changed, simDeltaMs:(s.time-before.time)*1000,
          moveM:shift, turnDeg:turn*180/Math.PI,
          aimErrorDeg:kind==='aim'?error*180/Math.PI:null,
          cameraShiftM:Math.hypot(s.view.x-viewBefore.x,s.view.y-viewBefore.y),
          shotEvents:shot?s.events.filter(e=>e.t===shot.t&&e.n>=shot.n).map(e=>e.type):[]
        }
      }
      requestAnimationFrame(inspect)
    }
    window.addEventListener(type,handler,true)
  },{kind,code})
}
const result=async page=>{
  await page.waitForFunction(()=>window.__r01Result!==null,undefined,{timeout:3000})
  const r=await page.evaluate(()=>window.__r01Result)
  assert.ok(r.changed, JSON.stringify(r))
  return r
}
const enter=async page=>{
  await page.goto(url)
  await page.locator('#range-start').click()
  await waitPhase(page,'live')
}
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await enter(page)
  const samples=[]
  const b=await page.locator('#field').boundingBox()
  for(let i=0;i<12;i++){
    const code=i%2?'KeyA':'KeyD'
    await trace(page,'move',code)
    await page.keyboard.down(code)
    samples.push(await result(page))
    await page.keyboard.up(code)
    await page.waitForTimeout(33+i%5*7)
  }
  const settledAim=[]
  for(let i=0;i<12;i++){
    const x=b.x+b.width*.58
    const y=b.y+b.height*(i%2?.68:.23)
    await trace(page,'aim')
    await page.mouse.move(x,y)
    samples.push(await result(page))
    await page.waitForTimeout(82)
    const s=await state(page)
    const aimX=s.view.x+(x-b.x)*s.view.w/b.width
    const aimY=s.view.y+(y-b.y)*s.view.h/b.height
    const a=Math.atan2(aimY-s.player.y,aimX-s.player.x)
    const rad=Math.atan2(Math.sin(s.player.angle-a),Math.cos(s.player.angle-a))
    settledAim.push(Math.abs(rad)*180/Math.PI)
  }
  await aimAt(page,34,13)
  for(let i=0;i<12;i++){
    await trace(page,'shot')
    await page.mouse.click((await page.locator('#field').boundingBox()).x+b.width*.84,b.y+b.height*.52)
    samples.push(await result(page))
    await page.waitForTimeout(160+i%5*8)
  }
  assert.deepEqual(errors,[])
  await page.close()

  const temp=new URL('.browser-video/', media)
  await mkdir(temp,{recursive:true})
  const c=await browser.newContext({viewport, deviceScaleFactor:1,recordVideo:{dir:temp.pathname,size:viewport}})
  const p=await c.newPage()
  const video=p.video()
  const marks={}
  const start=performance.now()
  const mark=key=>marks[key]=Number(((performance.now()-start)/1000).toFixed(2))
  try{
    await enter(p)
    await aimAt(p,27,8)
    mark('aim')
    await save(p,'01-aim.png')
    await p.waitForTimeout(800)
    mark('stationaryRifle')
    await p.mouse.down()
    await p.waitForTimeout(780)
    await p.mouse.up()
    await p.waitForTimeout(455)
    mark('movingRifle')
    await p.keyboard.down('KeyW')
    await p.mouse.down()
    await p.waitForTimeout(720)
    await save(p,'02-moving-shot.png')
    await p.mouse.up()
    await p.keyboard.up('KeyW')
    await p.waitForTimeout(800)
    mark('obstructed')
    await p.keyboard.down('KeyS')
    await p.waitForFunction(()=>window.t120.state().player.y>=12.9)
    await p.keyboard.up('KeyS')
    await aimAt(p,34,13)
    assert.equal((await state(p)).drawnActors.includes(2),false)
    await save(p,'03-obstructed.png')
    await p.waitForTimeout(1050)
    await p.keyboard.down('KeyW')
    await p.waitForFunction(()=>window.t120.state().player.y<=7.7)
    await p.keyboard.up('KeyW')
    await aimAt(p,34,13)
    await p.waitForFunction(()=>window.t120.state().drawnActors.includes(2))
    mark('peek')
    await save(p,'04-peek.png')
    await p.waitForTimeout(1050)
    mark('sniper')
    await p.locator('#range-weapons-btn').click()
    await p.locator('#lab-weapons [data-gun=sniper]').click()
    await p.locator('#lab .close').click()
    await aimAt(p,34,13)
    await p.mouse.down({button:'right'})
    await p.waitForTimeout(970)
    await save(p,'05-sniper-focus.png')
    await p.mouse.down({button:'left'})
    await p.waitForTimeout(250)
    await p.mouse.up({button:'left'})
    await p.mouse.up({button:'right'})
    const s=await state(p)
    assert.ok(s.events.some(e=>e.type==='shot'&&e.weapon==='sniper'))
    assert.ok(s.events.some(e=>e.type==='kill'&&e.weapon==='sniper'))
    marks.killSimTick=s.events.filter(e=>e.type==='kill').at(-1).t
    await save(p,'06-sniper-kill.png')
    await p.waitForTimeout(1150)
  } finally{
    await c.close()
  }
  await video.saveAs(new URL('combat-observation.webm',media).pathname)
  await video.delete()
  await writeFile(new URL('browser-samples.json',data),JSON.stringify({
    chromium:browser.version(),viewport,node:process.version,platform:process.platform,
    seed:120,preset:'B',build,samples,settledAim,recording:marks,
    clock:'DOM event to first post-game-rAF observation; no display scanout or physical device timing'
  },null,2)+'\n')
}finally{
  await browser.close()
}
