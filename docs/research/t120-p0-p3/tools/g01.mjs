import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch } from '../../../../scripts/chromium.mjs'
import { Hands } from '../../r05/p04/p00/browser-tools.mjs'
import { SPACES } from '../../../../src/spaces.js'

const candidate=process.env.T120_CANDIDATE??'http://127.0.0.1:3021/'
const baseline=process.env.T120_REFERENCE??'http://127.0.0.1:3017/'
const root=process.env.T120_EVIDENCE??'docs/research/t120-p0-p3'
const browser=await launch()
const viewport={width:858,height:396}
const groups=[]
const errors=[]
const tap=(p,s)=>p.locator(s).tap()
const s=p=>p.evaluate(()=>window.t120.state())
const wait=(p,f,a)=>p.waitForFunction(f,a,{timeout:14000})
const stateName=(p,n)=>wait(p,v=>window.t120.state()?.phase===v,n)
async function mobilePage(){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2})
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(String(e)))
  return {context,page,hands:new Hands(page,await context.newCDPSession(page))}
}
async function start(page,url,side,gun='rifle'){
  await page.goto(new URL('?qa=1',url).href)
  await tap(page,'#deploy')
  await tap(page,'#side-select [data-side='+side+']')
  await tap(page,'#weapon-select [data-gun='+gun+']')
  await tap(page,'#setup-form button[type=submit]')
  await stateName(page,'live')
}
async function hold(h,id,selector){await h.press(id,selector)}
async function layoutTest(page){
  const out=[]
  for(const [width,height] of [[704,396],[858,396],[880,396],[640,288]]){
    await page.setViewportSize({width,height})
    await wait(page,([w,h])=>{
      const c=document.querySelector('#field'),s=window.t120.state()
      return c.clientWidth===w&&c.clientHeight===h&&Math.abs(s.view.w/s.view.h-w/h)<.005
    },[width,height])
    const meta=await page.evaluate(()=>{
      const c=document.querySelector('#field'),v=window.t120.state().view
      return {canvas:[c.clientWidth,c.clientHeight,c.width,c.height],view:v,dpr:devicePixelRatio}
    })
    out.push(meta)
  }
  await page.setViewportSize(viewport)
  return out
}

async function scopeAndDevice(){
  const {context,page,hands}=await mobilePage()
  try{
    await start(page,candidate,'CT','sniper')
    assert.equal((await s(page)).map,'C')
    assert.equal((await s(page)).tactics,'lanes')
    const layouts=await layoutTest(page)
    // Reset comparable camera anchors in open north hall; only candidate rendering decides visibility.
    const setPose=()=>page.evaluate(()=>{
      const q=window.t120.state()
      Object.assign(q.player,{x:30,y:14,angle:0})
      for(const [id,x,y] of [[5,54,14],[6,25,14],[7,31,21.5]])Object.assign(q.actors[id],{x,y})
      for(const a of q.actors)Object.assign(a.bot,{nextSense:Infinity,hasSight:false,target:null})
    })
    await setPose()
    await wait(page,()=>!window.t120.state().drawnActors.includes(5))
    const standard=(await s(page)).view
    await page.screenshot({path:resolve(root,'media/p3-scope-off.png')})
    await hold(hands,1,'#touch-focus');await hands.release(1)
    await wait(page,()=>window.t120.state().scope>6.0)
    await setPose()
    await wait(page,()=>window.t120.state().drawnActors.includes(5))
    const observed=await s(page)
    assert.ok(observed.view.x-standard.x>5.8)
    assert.equal(observed.drawnActors.includes(6),false)
    assert.equal(observed.drawnActors.includes(7),false)
    await page.screenshot({path:resolve(root,'media/p3-scope-on.png')})
    await hold(hands,1,'#touch-stick')
    await hands.aim(1,0)
    await wait(page,()=>window.t120.state().scope<.35&&window.t120.state().player.move>2)
    await hands.cancel()
    groups.push({name:'scope and layouts',standard,observed:observed.view,visibleActors:observed.drawnActors,layouts})

    const bench=async side=>{
      const pin=SPACES.C.sites.A.pin
      await start(page,candidate,side)
      await page.evaluate(({side,pin})=>{
        const s=window.t120.state()
        for(const a of s.actors)if(a.id!==0&&a.id!==5){a.alive=false;a.hp=0;a.deadAt=-100}
        const e=s.actors[5]
        Object.assign(e,{x:60,y:6,angle:0})
        e.bot.nextSense=Infinity
        Object.assign(s.player,{...pin,angle:0})
        Object.assign(s.bomb,{carrier:null,operator:null,position:{x:pin.x+.4,y:pin.y},progress:0,site:'A'},
          side==='T'?{state:'dropped',deadline:null}:{state:'planted',deadline:s.time+35})
      },{side,pin})
      await page.locator('#touch-interact').waitFor()
      if(side==='T'){
        await hold(hands,1,'#touch-interact');await hands.release(1)
        await wait(page,()=>window.t120.state().bomb.carrier===0)
      }
      await hold(hands,1,'#touch-interact')
      await wait(page,()=>window.t120.state().bomb.progress>.3)
      await hands.release(1)
      await wait(page,()=>window.t120.state().bomb.progress===0)
      await hold(hands,1,'#touch-interact')
      const desired=side==='T'?'planted':'defused'
      await wait(page,desired=>window.t120.state().bomb.state===desired,desired)
      await hands.release(1)
      const r=await s(page)
      return {side,state:r.bomb.state,scores:r.scores,phase:r.phase,clock:await page.locator('#clock-label').textContent()}
    }
    groups.push({name:'controlled human objective',screens:'C actual touch',t:await bench('T'),ct:await bench('CT')})
  }finally{await context.close()}
}

async function perf(url,id){
  const {context,page}=await mobilePage()
  try{
    await start(page,url,'CT')
    const result=await page.evaluate(async()=>{
      const samples=[]
      let previous
      for(let i=0;i<=180;i++){
        const at=await new Promise(requestAnimationFrame)
        if(i)samples.push(at-previous)
        previous=at
      }
      const sorted=samples.toSorted((a,b)=>a-b)
      const view=window.t120.state().view
      return {avgHz:1000*samples.length/samples.reduce((a,b)=>a+b,0),p95Ms:sorted[170],maxMs:sorted.at(-1),
        dropped33Ms:samples.filter(n=>n>33.4).length,view,samples}
    })
    return {id,...result}
  }finally{await context.close()}
}

try{
  await scopeAndDevice()
  assert.deepEqual(errors,[])
  const frames=[await perf(baseline,'baseline'),await perf(candidate,'candidate')]
  await writeFile(resolve(root,'data/g01-browser.json'),JSON.stringify({chromium:browser.version(),
    viewport,groups,frames,errors},null,2)+'\n')
  console.log(groups.map(x=>x.name),frames.map(({id,avgHz,p95Ms,dropped33Ms})=>({id,avgHz,p95Ms,dropped33Ms})))
}finally{
  await browser.close()
}
