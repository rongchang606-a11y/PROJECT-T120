import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch, state, waitPhase } from '../../../scripts/chromium.mjs'

const local=process.env.T120_URL??'http://127.0.0.1:3015/?qa=1'
const out=resolve(process.env.T120_EVIDENCE??'docs/review/mobile-directional-controls')
const browser=await launch()
const viewport={width:844,height:390}
const ctx=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true})
const page=await ctx.newPage()
const cdp=await ctx.newCDPSession(page)
const touches=new Map()
const faults=[]
const checks=[]
page.on('pageerror',e=>faults.push(String(e)))
const wait=(f,arg)=>page.waitForFunction(f,arg,{timeout:12000})
const s=()=>state(page)
const tap=x=>page.locator(x).tap()
const count=()=>page.evaluate(()=>window.t120.state().events.filter(e=>e.type==='shot'&&e.actor===0).length)
const note=(name,data={})=>{checks.push({name,...data});console.log('pass',name)}
const center=async html=>{
  const b=await page.locator(html).boundingBox()
  assert.ok(b,html)
  return [b.x+b.width/2,b.y+b.height/2]
}
const pointer=(id,x,y)=>({id,x,y})
const emit=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[...touches.values()]})
const down=async(id,x,y)=>{touches.set(id,pointer(id,x,y));await emit('touchStart')}
const move=async(id,x,y)=>{touches.set(id,pointer(id,x,y));await emit('touchMove')}
const up=async id=>{
  const p=touches.get(id)
  touches.delete(id)
  assert.ok(p)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[p]})
}
const cancel=async()=>{touches.clear();await emit('touchCancel')}
const handle=async(id,html)=>down(id,...await center(html))
const nearDir=angle=>wait(a=>{
  const d=window.t120.state().player.angle-a
  return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.037
},angle)
const ticks=async(seconds=.2)=>{
  const t=(await s()).time
  await wait(target=>window.t120.state().time>=target,t+seconds)
}
const resume=()=>tap('#touch-settings .action-row .close')
const menu=async()=>{await tap('#pause-btn');await tap('#pause .return')}
const start=async side=>{
  await tap('#deploy')
  await tap('#side-select [data-side='+side+']')
  await tap('#setup-form button[type=submit]')
  await waitPhase(page,'live')
}
const photo=name=>page.screenshot({path:resolve(out,name+'.png')})
await mkdir(out,{recursive:true})

try{
  await page.goto(local)
  await tap('#range-start')
  await waitPhase(page,'live')
  await wait(()=>!document.querySelector('#touch-layer').hidden)
  const [lx,ly]=await center('#touch-stick')
  const [rx,ry]=await center('#touch-fire')
  // Deflection, not touch location, supplies the world heading and firing intent.
  await down(2,rx+10,ry)
  await ticks(.17)
  assert.equal(await count(),0)
  await up(2)
  await down(1,lx,ly)
  await move(1,lx-21,ly)
  await wait(()=>window.t120.state().player.move>1)
  const partial=(await s()).player.move
  assert.ok(partial<3,partial)
  await nearDir(Math.PI)
  await move(1,lx-41,ly)
  await wait(()=>window.t120.state().player.move>4.4)
  await down(2,rx,ry)
  await move(2,rx+46,ry)
  await wait(()=>window.t120.state().events.some(e=>e.type==='shot'&&e.actor===0))
  let moment=await s()
  const retreatShot=moment.events.find(e=>e.type==='shot')
  assert.ok(Math.abs(retreatShot.aim)<.001&&Math.abs(moment.player.angle)<.03)
  assert.ok(moment.player.move>4.4&&moment.touch.held.includes('stick'))
  await photo('retreat')
  await up(2)
  const stopped=await count()
  await nearDir(Math.PI)
  assert.equal(await count(),stopped)
  await up(1)
  await ticks(.19)
  moment=await s()
  assert.equal(moment.player.move,0)
  const priorView=moment.view
  await down(2,rx,ry)
  await move(2,rx,ry-46)
  await nearDir(-Math.PI/2)
  assert.deepEqual((await s()).view,priorView)
  await up(2)
  await ticks(.18)
  await nearDir(-Math.PI/2)
  note('Neutral contact, proportional speed, backward fire, immediate stop, and heading-independent camera',
    {partialSpeed:partial,retreatShotAim:retreatShot.aim,steadyCamera:priorView})

  await down(1,lx,ly)
  await move(1,lx,ly+41)
  await nearDir(Math.PI/2)
  const prior=await count()
  await down(2,rx,ry)
  await move(2,rx+48,ry)
  await wait(n=>window.t120.state().events.filter(e=>e.type==='shot'&&e.actor===0).length>n,prior)
  assert.ok((await s()).player.move>4.4)
  await cancel()
  await wait(()=>window.t120.state().player.move===0&&window.t120.state().touch.held.length===0)
  const afterCancel=await count()
  await ticks(.15)
  assert.equal(await count(),afterCancel)
  await handle(4,'#touch-slot');await up(4)
  await wait(()=>window.t120.state().player.slot===1)
  await handle(4,'#touch-slot');await up(4)
  await wait(()=>window.t120.state().player.slot===0)
  await handle(4,'#touch-reload');await up(4)
  await wait(()=>window.t120.state().player.ammo[0].reloadAt>0)
  await handle(4,'#touch-focus');await up(4)
  await wait(()=>window.t120.state().player.focus)
  note('Sidestep shooting, pointer cancel, reload, focus and weapon switching')

  await page.evaluate(()=>{
    const s=window.t120.state()
    for(const a of s.actors.slice(2)){a.alive=false;a.hp=0;a.deadAt=-100}
    Object.assign(s.actors[1],{x:24,y:16.8,alive:true,hp:100})
    Object.assign(s.player,{x:18,y:13,angle:0})
  })
  await wait(()=>!window.t120.state().drawnActors.includes(1))
  await photo('target-hidden')
  await page.evaluate(()=>Object.assign(window.t120.state().player,{x:18,y:19}))
  await wait(()=>window.t120.state().drawnActors.includes(1))
  await photo('target-visible')
  await down(2,rx,ry);await move(2,rx-40,ry)
  await nearDir(Math.PI)
  await wait(()=>!window.t120.state().drawnActors.includes(1))
  await up(2)
  note('Visible actors change at the wall and cone; turning leaves the camera centered')

  for(const [width,height] of [[640,360],[844,390],[800,360]]){
    await page.setViewportSize({width,height})
    await wait(([w,h])=>{
      const c=document.querySelector('#field'),v=window.t120.state().view
      return c.clientWidth===w&&c.clientHeight===h&&c.width===w*2&&Math.abs(v.w/v.h-w/h)<.004
    },[width,height])
    const buttons=await page.locator('#touch-layer [data-touch]:not([hidden])').evaluateAll(els=>els.map(el=>{
      const r=el.getBoundingClientRect()
      return {id:el.id,x:r.x,y:r.y,w:r.width,h:r.height}
    }))
    for(const a of buttons){
      assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=width&&a.y+a.h<=height&&a.w>=44&&a.h>=44,a.id)
      for(const b of buttons)if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' overlaps '+b.id)
    }
    note('Landscape fills '+width+' × '+height,{buttons})
  }
  await page.setViewportSize(viewport)
  await tap('#touch-settings-open')
  await tap('#touch-fullscreen')
  await wait(()=>!!document.fullscreenElement)
  await resume()
  await photo('fullscreen')
  await tap('#touch-settings-open')
  await tap('#touch-fullscreen')
  await wait(()=>!document.fullscreenElement)
  await page.evaluate(()=>{
    for(const key of ['requestFullscreen','webkitRequestFullscreen']){
      Object.defineProperty(document.documentElement,key,{configurable:true,value:undefined})
    }
  })
  await tap('#touch-fullscreen')
  await wait(()=>document.querySelector('#fullscreen-status').textContent.includes('未提供'))
  await page.evaluate(()=>{
    delete document.documentElement.requestFullscreen
    delete document.documentElement.webkitRequestFullscreen
  })
  await resume()
  await page.setViewportSize({width:390,height:844})
  await page.locator('#touch-rotate').waitFor()
  const halt=(await s()).time
  await page.waitForTimeout(220)
  assert.equal((await s()).time,halt)
  await page.setViewportSize(viewport)
  await wait(t=>window.t120.state().time>t,halt)
  note('Native fullscreen, missing-API viewport fallback, and portrait pause/resume')

  const fixture=async side=>page.evaluate(side=>{
    const s=window.t120.state()
    for(const a of s.actors)if(a.id!==0&&a.id!==5){a.alive=false;a.hp=0;a.deadAt=-100}
    const rival=s.actors[5]
    Object.assign(rival,{x:63,y:7,angle:0})
    rival.bot.nextSense=Infinity
    Object.assign(s.player,{x:16,y:23,angle:0})
    const item={carrier:null,operator:null,position:{x:16.4,y:23},progress:0,site:'A'}
    Object.assign(s.bomb,item,side==='T'?{state:'dropped',deadline:null}:{state:'planted',deadline:s.time+35})
  },side)
  await menu()
  await start('T')
  assert.equal((await s()).bomb.carrier,1)
  await fixture('T')
  await page.locator('#touch-interact').waitFor()
  await handle(1,'#touch-interact');await up(1)
  await wait(()=>window.t120.state().bomb.carrier===0)
  await handle(1,'#touch-interact')
  await wait(()=>window.t120.state().bomb.progress>.28)
  await up(1)
  await wait(()=>window.t120.state().bomb.progress===0)
  await handle(1,'#touch-interact')
  const [fx,fy]=await center('#touch-fire')
  await down(2,fx,fy);await move(2,fx+40,fy)
  await wait(()=>window.t120.state().bomb.progress>.5)
  assert.equal(await count(),0)
  await up(2)
  await wait(()=>window.t120.state().bomb.state==='planted')
  await up(1)
  assert.ok((await s()).events.some(e=>e.type==='plant'&&e.actor===0))
  await menu()
  await start('CT')
  await fixture('CT')
  await page.locator('#touch-interact').waitFor()
  await handle(1,'#touch-interact')
  await wait(()=>window.t120.state().bomb.progress>.3)
  await up(1)
  await wait(()=>window.t120.state().bomb.progress===0)
  await handle(1,'#touch-interact')
  await waitPhase(page,'result')
  const result=await s()
  assert.equal(result.bomb.state,'defused')
  assert.deepEqual(result.scores,[1,0])
  assert.deepEqual(result.touch.held,[])
  await up(1)
  note('Touch pickup, interrupted and completed plant/defuse, and interaction overrides firing')
  assert.deepEqual(faults,[])
}finally{
  await writeFile(resolve(out,'mobile.json'),JSON.stringify({chromium:browser.version(),viewport,checks,faults},null,2)+'\n')
  await browser.close()
}
