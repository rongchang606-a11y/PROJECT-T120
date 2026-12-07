import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch,state,waitPhase } from '../../../../scripts/chromium.mjs'

const url=process.env.T120_URL??'http://127.0.0.1:3010/?qa=1'
const dest=resolve(process.env.T120_EVIDENCE??'docs/research/r05/p01/evidence')
const matches=process.argv.includes('--matches')
const tmp=resolve(process.env.T120_VIDEO_TMP??'/tmp/t120-touch-video',matches?'matches':'controls')
await mkdir(dest,{recursive:true})
const browser=await launch()
const checks=[]
const faults=[]
const note=(name,data={})=>{checks.push({name,...data});console.log('pass',name)}
const mobile={viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true}
const context=await browser.newContext({...mobile,recordVideo:{dir:tmp,size:{width:844,height:390}}})
let page=await context.newPage()
page.on('pageerror',e=>faults.push(String(e)))
const snap=name=>page.screenshot({path:resolve(dest,name+'.png')})
const until=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:10000})
const tap=selector=>page.locator(selector).tap()
const moment=()=>state(page)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const start=async(side,weapon='rifle')=>{
  await tap('#deploy')
  await tap('#side-select [data-side='+side+']')
  await tap('#weapon-select [data-gun='+weapon+']')
  await tap('#setup-form button[type=submit]')
}
const cdp=await context.newCDPSession(page)
const points=new Map()
const send=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[...points.values()]})
const down=async(id,x,y)=>{
  points.set(id,{id,x,y})
  await send('touchStart')
}
const move=async(id,x,y)=>{
  points.set(id,{id,x,y})
  await send('touchMove')
}
const up=async id=>{
  const point=points.get(id)
  points.delete(id)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[point]})
}
const cancel=async()=>{points.clear();await send('touchCancel')}
const middle=async sel=>{
  const b=await page.locator(sel).boundingBox()
  assert.ok(b,sel)
  return [b.x+b.width/2,b.y+b.height/2]
}
const control=async(id,sel)=>down(id,...await middle(sel))
const halt=()=>until(()=>window.t120.state().player.move<.01&&!window.t120.state().touch.held.length)
const raw=[]
try{
  await page.goto(url)
  await until(()=>!!window.t120)
  assert.equal(await page.locator('body').evaluate(b=>b.classList.contains('touch-mode')),true)
  if(matches){
    for(const [side,seed] of [['T',131],['CT',120]]){
      await start(side)
      // Select autoplay in the localhost-only evidence procedure, then use the normal game UI.
      await page.keyboard.press('F2')
      await page.locator('#seed').fill(String(seed))
      await page.locator('#autoplay').check()
      await tap('#debug-reset')
      await page.evaluate(()=>window.t120.speed(8))
      await page.waitForFunction(()=>window.t120.state().round===5&&window.t120.state().phase==='prep',null,{timeout:180000})
      const swap=await moment()
      assert.equal(swap.player.side,side==='T'?'CT':'T')
      assert.equal(swap.scores.reduce((a,b)=>a+b,0),4)
      await snap('match-'+side.toLowerCase()+'-swap')
      await waitPhase(page,'match',180000)
      const result=await moment()
      assert.equal(Math.max(...result.scores),5)
      assert.equal(result.scores.reduce((a,b)=>a+b,0),result.history.length)
      assert.ok(result.history.some(r=>r.plant))
      await snap('match-'+side.toLowerCase()+'-result')
      note('Full '+side+' start match in mobile Chromium', {side,seed,scores:result.scores,rounds:result.history})
      await tap('#restart')
      assert.equal((await moment()).round,1)
      await tap('#pause-btn')
      await tap('#pause .return')
    }
  } else {
    await tap('#range-start')
    await waitPhase(page,'live')
    const before=await moment()
    const [sx,sy]=await middle('#touch-stick')
    await down(1,sx,sy)
    await move(1,sx+21,sy)
    await until(()=>window.t120.state().player.move>1)
    const half=await moment()
    assert.ok(half.player.move<3,half.player.move)
    await move(1,sx+41,sy)
    await until(()=>window.t120.state().player.move>=4.4)
    const full=await moment()
    assert.equal(full.player.angle,before.player.angle)
    await down(2,580,155)
    assert.equal((await moment()).player.angle,full.player.angle)
    const started=await page.evaluate(()=>performance.now())
    await move(2,660,155)
    const lookResponse=await page.evaluate(async heading=>{
      while(Math.abs(window.t120.state().player.angle-heading)<.1)await new Promise(requestAnimationFrame)
      return performance.now()
    },full.player.angle)
    const turned=await moment()
    assert.ok(Math.abs(wrap(turned.player.angle-full.player.angle)-78/844*4.5*Math.PI)<.012)
    assert.ok(turned.player.move>4.4)
    await up(2)
    const [fx,fy]=await middle('#touch-fire')
    await down(3,fx,fy)
    await move(3,fx-145,fy-65)
    await until(()=>window.t120.state().events.filter(e=>e.type==='shot'&&e.actor===0).length>=3)
    const fired=await moment()
    assert.ok(fired.touch.held.includes('fire'))
    assert.ok(Math.abs(wrap(fired.events.filter(e=>e.type==='shot').at(-1).aim-fired.player.angle))<.001)
    await snap('controls-844x390')
    await up(3)
    const count=(await moment()).events.filter(e=>e.type==='shot').length
    await page.waitForTimeout(350)
    assert.equal((await moment()).events.filter(e=>e.type==='shot').length,count)
    assert.equal((await moment()).player.angle,fired.player.angle)
    // Head back into the range lane after approaching its mid-lane obstacle.
    await move(1,sx-41,sy)
    await until(()=>window.t120.state().player.move>4.4)
    // Independent fingers switch, reload and turn without releasing movement.
    await control(2,'#touch-slot');await up(2)
    await until(()=>window.t120.state().player.slot===1)
    assert.ok((await moment()).player.move>4.4)
    await control(2,'#touch-slot');await up(2)
    await until(()=>window.t120.state().player.slot===0)
    await control(2,'#touch-reload');await up(2)
    await until(()=>window.t120.state().player.ammo[0].reloadAt>0)
    await control(2,'#touch-focus');await up(2)
    await until(()=>window.t120.state().player.focus)
    await cancel();await halt()
    note('Independent move, look, drag-fire capture, switch, reload and focus',{
      halfSpeed:half.player.move,fullSpeed:full.player.move,dx:80,turnRad:wrap(turned.player.angle-full.player.angle),
      headingObservedMs:lookResponse-started
    })
    await control(1,'#touch-stick')
    await move(1,sx,sy-43)
    await control(2,'#touch-fire')
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await halt();await cancel()
    await page.locator('#touch-fire').evaluate(el=>{
      el.addEventListener('pointerdown',e=>{el.dataset.qaPointer=e.pointerId},{once:true})
    })
    await control(1,'#touch-fire')
    const [cx,cy]=await middle('#touch-fire')
    await move(1,cx-19,cy)
    await page.locator('#touch-fire').evaluate(el=>el.releasePointerCapture(Number(el.dataset.qaPointer)))
    await move(1,cx-95,cy-37)
    await until(()=>!window.t120.state().touch.held.length)
    await cancel()
    await control(1,'#touch-fire')
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await until(()=>!window.t120.state().touch.held.length)
    await cancel()
    note('Cancellation, explicit capture loss, blur and visibility-change handlers')

    for(const gun of ['rifle','smg','shotgun','sniper','pistol']){
      if(gun!=='pistol'){
        await tap('#touch-range')
        await tap('#lab-weapons [data-gun='+gun+']')
        await tap('#lab .close')
      }else{
        await control(1,'#touch-slot');await up(1)
        await until(()=>window.t120.state().player.slot===1)
      }
      const current=await moment()
      const last=current.events.at(-1).n
      await control(1,'#touch-fire')
      await until(([n,weapon])=>window.t120.state().events.some(e=>e.n>n&&e.type==='shot'&&e.weapon===weapon&&e.actor===0),[last,gun])
      await up(1)
    }
    note('Five weapons fire through actual touch input')

    for(const [width,height] of [[640,360],[844,390],[800,360]]){
      await page.setViewportSize({width,height})
      await until(()=>!document.querySelector('#touch-layer').hidden)
      const layout=await page.evaluate(()=>{
        const bounds=[...document.querySelectorAll('#touch-layer button:not([hidden])')].map(el=>{
          const r=el.getBoundingClientRect()
          return {id:el.id,x:r.left,y:r.top,w:r.width,h:r.height}
        })
        const f=document.querySelector('#field')
        return {bounds,css:[f.clientWidth,f.clientHeight],backing:[f.width,f.height],dpr:devicePixelRatio}
      })
      assert.ok(Math.abs(layout.css[0]/layout.css[1]-16/9)<.015)
      for(const a of layout.bounds){
        assert.ok(a.w>=44&&a.h>=44&&a.x>=0&&a.y>=0&&a.x+a.w<=width&&a.y+a.h<=height)
        for(const b of layout.bounds){
          if(b.id!==a.id)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' overlaps '+b.id)
        }
      }
      await snap('layout-'+width+'x'+height)
      raw.push({width,height,...layout})
    }
    await control(1,'#touch-fire')
    await page.setViewportSize({width:390,height:844})
    await page.locator('#touch-rotate').waitFor()
    const stopped=(await moment()).time
    await page.waitForTimeout(250)
    assert.equal((await moment()).time,stopped)
    assert.deepEqual((await moment()).touch.held,[])
    await cancel()
    await page.setViewportSize(mobile.viewport)
    await until(()=>!document.querySelector('#touch-layer').hidden)
    note('16:9, 19.5:9 and 20:9; rotation pauses and clears touch',{layouts:raw})

    await tap('#pause-btn')
    await tap('#pause .return')
    // QA-only staging: keep one distant enemy live and put player at hall A.
    // The player must complete each action through the real touch UI.
    const fixture=async type=>page.evaluate(action=>{
      const s=window.t120.state()
      for(const a of s.actors)if(a.id!==0&&a.id!==5){a.alive=false;a.hp=0}
      const rival=s.actors[5]
      Object.assign(rival,{x:63,y:7,angle:0})
      rival.bot.nextSense=Infinity
      Object.assign(s.player,{x:16,y:23,angle:0})
      if(action==='plant'){
        Object.assign(s.bomb,{state:'dropped',carrier:null,operator:null,position:{x:16.4,y:23},deadline:null,progress:0})
      }else{
        Object.assign(s.bomb,{state:'planted',carrier:null,operator:null,position:{x:16.4,y:23},deadline:s.time+35,site:'A',progress:0})
      }
    },type)
    await start('T')
    await waitPhase(page,'live')
    let s=await moment()
    assert.equal(s.bomb.carrier,1)
    await fixture('plant')
    await page.locator('#touch-interact').waitFor()
    await control(1,'#touch-interact');await up(1)
    await until(()=>window.t120.state().bomb.carrier===0)
    await control(1,'#touch-interact')
    await until(()=>window.t120.state().bomb.progress>.3)
    await up(1)
    await until(()=>window.t120.state().bomb.progress===0)
    await control(1,'#touch-interact')
    await control(2,'#touch-fire')
    await until(()=>window.t120.state().bomb.progress>.45)
    assert.equal((await moment()).events.filter(e=>e.type==='shot'&&e.actor===0).length,0)
    await up(2)
    await control(2,'#touch-stick')
    const [lx,ly]=await middle('#touch-stick')
    await move(2,lx+38,ly)
    await until(()=>window.t120.state().bomb.progress===0)
    await up(2)
    await up(1)
    await control(1,'#touch-interact')
    const [ix,iy]=await middle('#touch-interact')
    await move(1,ix-100,iy)
    await until(()=>window.t120.state().bomb.progress>.85)
    await snap('t-install')
    await until(()=>window.t120.state().bomb.state==='planted')
    await up(1)
    s=await moment()
    assert.ok(s.events.some(e=>e.type==='plant'&&e.actor===0))
    assert.ok(s.bomb.deadline-s.time>34)
    note('Solo T: standard carrier allocation, pickup, move/release cancellation, drag-held plant and shot suppression')
    await tap('#pause-btn')
    await tap('#pause .return')

    await start('CT')
    await waitPhase(page,'live')
    await fixture('defuse')
    await page.locator('#touch-interact').waitFor()
    await control(1,'#touch-interact')
    await until(()=>window.t120.state().bomb.progress>.42)
    await up(1)
    await until(()=>window.t120.state().bomb.state==='planted'&&window.t120.state().bomb.progress===0)
    await control(1,'#touch-interact')
    await until(()=>window.t120.state().bomb.progress>1.05)
    await snap('ct-defuse')
    await waitPhase(page,'result')
    const result=await moment()
    assert.equal(result.bomb.state,'defused')
    assert.deepEqual(result.scores,[1,0])
    assert.ok(result.events.some(e=>e.type==='defuse'&&e.actor===0))
    await until(()=>!window.t120.state().touch.held.length)
    await up(1)
    note('Solo CT: release interruption, complete five-second defuse, score and clear held input at result')

    await waitPhase(page,'live')
    await control(1,'#touch-fire')
    await page.evaluate(()=>{
      const {player}=window.t120.state()
      player.hp=0
      player.alive=false
    })
    await page.locator('#touch-next').waitFor()
    await until(()=>!window.t120.state().touch.held.length)
    const watched=(await moment()).observer
    await tap('#touch-next')
    await until(i=>window.t120.state().observer!==i,watched)
    await up(1)
    note('Touch state clears on player death and spectator can switch allies')

    // Restart the same seed and side for each live-phase measurement.
    const performanceRows=[]
    for(const scale of [1,.65]){
      await tap('#pause-btn')
      await tap('#pause .return')
      await start('CT')
      await tap('#touch-settings-open')
      const slider=page.locator('[data-option=renderScale]')
      await slider.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},scale)
      await tap('#touch-settings .action-row .close')
      await waitPhase(page,'live')
      const row=await page.evaluate(async ()=>{
        const canvas=document.querySelector('#field')
        const timestamps=[]
        while(timestamps.length<181)timestamps.push(await new Promise(requestAnimationFrame))
        const delta=timestamps.slice(1).map((t,i)=>t-timestamps[i])
        const sorted=delta.toSorted((a,b)=>a-b)
        return {frames:delta.length,avgFps:delta.length*1000/(timestamps.at(-1)-timestamps[0]),
          p95Ms:sorted[Math.ceil(sorted.length*.95)-1],longOver34ms:delta.filter(d=>d>34).length,
          maxMs:sorted.at(-1),frameTimesMs:delta,heapBytes:performance.memory?.usedJSHeapSize??null,
          css:[canvas.clientWidth,canvas.clientHeight],pixels:[canvas.width,canvas.height],dpr:devicePixelRatio,
          phase:window.t120.state().phase}
      })
      performanceRows.push({scale,...row})
      await snap('raster-'+Math.round(scale*100))
    }
    note('Frame and memory proxies in two render resolutions',{performanceRows})
  }
  assert.deepEqual(faults,[])
} catch(error){
  await snap(matches?'failed-matches':'failed-controls').catch(()=>{})
  throw error
} finally{
  const video=page.video()
  await context.close()
  if(video)await video.saveAs(resolve(dest,matches?'full-matches.webm':'touch-and-device.webm'))
  await writeFile(resolve(dest,matches?'matches.json':'mobile.json'),JSON.stringify({
    chromium:browser.version(),viewport:mobile.viewport,elapsedMode:matches?'8× autoplay':'1× interactive/QA fixtures',
    checks,faults
  },null,2)+'\n')
  await browser.close()
}
