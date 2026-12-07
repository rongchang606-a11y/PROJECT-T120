import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch } from '../../../../scripts/chromium.mjs'
import { Hands } from '../../r05/p04/p00/browser-tools.mjs'
import { SPACES } from '../../../../src/spaces.js'

const url=process.env.T120_CANDIDATE??'http://127.0.0.1:3018/'
const out=process.env.T120_EVIDENCE??'docs/research/t120-p0-p3'
const targets=[[640,288],[704,396],[858,396],[880,396]]
const browser=await launch()
const clips=[]
const beforeOnly=process.argv[2]==='before'
const tap=(p,s)=>p.locator(s).tap()
const live=p=>p.waitForFunction(()=>window.t120.state()?.phase==='live')
async function gamePage(params){
  const context=await browser.newContext({viewport:{width:640,height:288},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(new URL(params,url).href)
  await tap(page,'#deploy')
  await tap(page,'#setup-form button[type=submit]')
  await live(page)
  const hands=new Hands(page,await context.newCDPSession(page))
  return {context,page,errors,hands}
}
async function takeLayout(page,wide){
  await tap(page,'#touch-settings-open')
  await page.locator('[data-option=fireSize]').evaluate(el=>{
    el.value=106
    el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await tap(page,'#touch-settings .action-row .close')
  const result=[]
  for(const [w,h] of wide){
    await page.setViewportSize({width:w,height:h})
    await page.waitForFunction(([w,h])=>{
      const f=document.querySelector('#field'),v=window.t120.state().view
      return f.clientWidth===w&&f.clientHeight===h&&Math.abs(v.w/v.h-w/h)<.003
    },[w,h])
    await page.evaluate(()=>{
      const s=window.t120.state()
      for(let i=1;i<=4;i++)s.events.push({n:6000+i,type:'kill',t:s.time,actor:i,target:5+i,side:'CT',weapon:'sniper'})
    })
    await page.waitForFunction(()=>document.querySelector('#killfeed').childElementCount===4)
    const cell=await page.evaluate(()=>{
      const s=window.t120.state()
      const rectangle=el=>{
        const r=el.getBoundingClientRect()
        return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}
      }
      const controls=[...document.querySelectorAll('#touch-layer button:not([hidden])')].map(el=>({id:el.id,...rectangle(el)}))
      const rows=[...document.querySelectorAll('#killfeed div')].map(el=>rectangle(el)).filter(r=>r.w&&r.h)
      const intersects=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t
      return {view:s.view,controls,killRows:rows,feedCollisions:controls.flatMap(a=>rows.map((b,i)=>intersects(a,b)?[a.id,i]:null).filter(Boolean)),
        overlap:controls.flatMap((a,i)=>controls.slice(i+1).map(b=>intersects(a,b)?[a.id,b.id]:null).filter(Boolean))}
    })
    assert.equal(cell.overlap.length,0)
    for(const r of cell.controls)assert.ok(r.w>=44&&r.h>=44&&r.l>=0&&r.r<=w&&r.t>=0&&r.b<=h,r.id)
    result.push({w,h,...cell})
  }
  return result
}
try{
  for(const [label,params] of [['p0','?qa=1&p0=C'],...(!beforeOnly?[['p1+','?qa=1&space=C&feedback=base&tactics=base']]:[])]){
    const {context,page,errors,hands}=await gamePage(params)
    try{
      const layouts=await takeLayout(page,label==='p0'?targets.slice(0,1):targets)
      if(label==='p0'){
        assert.ok(layouts[0].feedCollisions.length>0)
        await page.screenshot({path:resolve(out,'media/p1-before.png')})
        clips.push({label,layouts})
        continue
      }
      assert.ok(layouts.every(r=>r.feedCollisions.length===0))
      await page.setViewportSize({width:640,height:288})
      await page.waitForFunction(()=>document.querySelector('#field').clientWidth===640)
      await page.screenshot({path:resolve(out,'media/p1-after.png')})

      // The indoor doorway crosses a formerly solid wall. Exercise both hands with the original input adapter.
      const map=SPACES.C
      await page.evaluate(({start,enemy})=>{
        const s=window.t120.state()
        Object.assign(s.player,{...start,angle:0})
        Object.assign(s.actors[5],{...enemy,angle:Math.PI/2})
        for(const a of s.actors)Object.assign(a.bot,{nextSense:Infinity,hasSight:false,target:null})
      },{start:{x:23*.96,y:22.8*.93},enemy:{x:32*.96,y:22.8*.93}})
      await hands.press(1,'#touch-stick')
      await hands.aim(1,0)
      await page.waitForFunction(()=>window.t120.state().player.x>24.1*.96)
      const entry=await page.evaluate(()=>window.t120.state().player.x)
      await hands.press(2,'#touch-fire')
      await hands.aim(1,Math.PI)
      await hands.aim(2,0)
      await page.waitForFunction(x=>{
        const s=window.t120.state()
        return s.player.x<x-.18&&s.player.move>3&&s.events.some(e=>e.type==='shot'&&e.actor===0&&Math.abs(e.aim)<.01)
      },entry)
      await hands.release(2)
      await hands.release(1)
      await page.waitForFunction(()=>!window.t120.state().touch.held.length&&window.t120.state().player.move===0)
      const fired=await page.evaluate(()=>window.t120.state().events.filter(e=>e.type==='shot'&&e.actor===0).length)
      await page.waitForTimeout(220)
      assert.equal(await page.evaluate(()=>window.t120.state().events.filter(e=>e.type==='shot'&&e.actor===0).length),fired)

      await hands.press(1,'#touch-stick');await hands.aim(1,Math.PI/2)
      await page.setViewportSize({width:288,height:640})
      await page.locator('#touch-rotate').waitFor()
      const stopped=await page.evaluate(()=>window.t120.state().time)
      await page.waitForTimeout(150)
      assert.equal(await page.evaluate(()=>window.t120.state().time),stopped)
      await hands.cancel()
      await page.setViewportSize({width:858,height:396})
      await live(page)
      await page.waitForFunction(t=>window.t120.state().time>t&&!window.t120.state().touch.held.length,stopped)
      clips.push({label,layouts,indoorTouch:{entry,shots:fired,rotationRestores:true,noStickyInput:true},errors})
      assert.deepEqual(errors,[])
    }finally{await context.close()}
  }
  await writeFile(resolve(out,'data',beforeOnly?'p1-repro.json':'p1.json'),JSON.stringify({chromium:browser.version(),clips},null,2)+'\n')
  console.log(clips.map(x=>({label:x.label,intersections:x.layouts.map(a=>a.feedCollisions),indoorTouch:x.indoorTouch})))
} finally {await browser.close()}
