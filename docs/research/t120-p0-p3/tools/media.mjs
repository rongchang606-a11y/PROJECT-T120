import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { launch } from '../../../../scripts/chromium.mjs'
import { Hands, waitSim } from '../../r05/p04/p00/browser-tools.mjs'

const candidate=process.env.T120_CANDIDATE??'http://127.0.0.1:3019/'
const reference=process.env.T120_REFERENCE??'http://127.0.0.1:3017/'
const root=resolve(process.env.T120_EVIDENCE??'docs/research/t120-p0-p3')
const options={viewport:{width:858,height:396},deviceScaleFactor:2,isMobile:true,hasTouch:true}
const temp='/tmp/t120-stage-videos'
const browser=await launch()
const stage=process.argv[2]??'p0'
const raw=[]
const tap=(page,locator)=>page.locator(locator).tap()
const ff=args=>assert.equal(spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'}).status,0)
await mkdir(temp,{recursive:true})

async function clip({name,url,map,pose}){
  const context=await browser.newContext({...options,recordVideo:{dir:temp,size:options.viewport}})
  const since=Date.now()
  const page=await context.newPage()
  const hands=new Hands(page,await context.newCDPSession(page))
  const faults=[]
  page.on('pageerror',e=>faults.push(String(e)))
  let capture=null
  try{
    await page.goto(url)
    await tap(page,'#deploy')
    await tap(page,'#setup-form button[type=submit]')
    await page.waitForFunction(()=>window.t120.state()?.phase==='live')
    await page.evaluate(([x,y,targetX])=>{
      const s=window.t120.state()
      const enemy=s.actors[5],p=s.player
      Object.assign(p,{x,y,angle:Math.PI/2})
      Object.assign(enemy,{x:targetX,y,angle:Math.PI,hp:75})
      for(const a of s.actors)Object.assign(a.bot,{nextSense:Infinity,hasSight:false,target:null})
      Object.assign(enemy.bot,{hasSight:true,reactAt:Infinity,target:{id:p.id,x,y,at:s.time}})
    },pose)
    const setupSec=(Date.now()-since)/1000
    await waitSim(page,.22)
    await hands.press(1,'#touch-stick');await hands.aim(1,0,32)
    await waitSim(page,.44)
    const visibleAt=await page.evaluate(()=>window.t120.state().drawnActors.includes(5))
    assert.equal(visibleAt,true)
    await page.screenshot({path:resolve(root,'media/'+name+'.png')})
    await hands.press(2,'#touch-fire')
    await hands.aim(1,Math.PI,28)
    await hands.aim(2,0)
    const armed=await page.evaluate(()=>window.t120.state().time)
    await page.waitForFunction(()=>window.t120.state().events.some(e=>e.type==='shot'&&e.actor===0),null,{timeout:4000})
    await page.evaluate(()=>{
      const s=window.t120.state()
      s.actors[5].bot.reactAt=s.time+.15
    })
    await waitSim(page,1.04)
    await hands.release(2)
    await hands.release(1)
    const state=await page.evaluate(()=>{
      const s=window.t120.state()
      return {time:s.time,view:s.view,player:s.player.alive,enhanced:s.enhanced??false,tactics:s.tactics??false,
        events:s.events.filter(e=>['shot','hit','kill'].includes(e.type)).map(({type,t,actor,target,weapon})=>({type,t,actor,target,weapon}))}
    })
    assert.ok(state.events.some(e=>e.actor===0&&e.type==='shot'),name)
    await page.waitForTimeout(520)
    assert.deepEqual(faults,[])
    capture={name,map,pose,setupSec,armed,visibleAt,state}
  }finally{
    const video=page.video()
    await context.close()
    if(capture){
      const input=await video.path()
      const output=resolve(root,'media/'+name+'.mp4')
      ff(['-i',input,'-ss',String(Math.max(0,capture.setupSec-.15)),'-t','3.1','-c:v','libx264',
        '-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',output])
      raw.push(capture)
    }
  }
}
try{
  if(stage==='p0'){
    for(const [name,pose] of [['A',[30,13.1,40]],['B',[24,12.5,34.5]],['C',[30,14,41]]]){
      await clip({name:'p0-'+name,map:name,pose,url:new URL('?qa=1&p0='+name,candidate).href})
    }
  }else{
    await clip({name:'g01-base',map:'公开基准',pose:[30,13.1,40],url:new URL('?qa=1',reference).href})
    await clip({name:'g01-final',map:'C',pose:[30,14,41],url:new URL('?qa=1',candidate).href})
    ff(['-i',resolve(root,'media/g01-base.mp4'),'-i',resolve(root,'media/g01-final.mp4'),'-filter_complex',
      '[0:v]drawtext=text=BASELINE:fontcolor=white:fontsize=18:box=1:boxcolor=0x101517bb:x=13:y=h-38[a];[1:v]drawtext=text=G01-C:fontcolor=white:fontsize=18:box=1:boxcolor=0x101517bb:x=13:y=h-38[b];[a][b]hstack=shortest=1[v]',
      '-map','[v]','-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',resolve(root,'media/g01-comparison.mp4')])
  }
  await writeFile(resolve(root,'data/media-'+stage+'.json'),JSON.stringify({chromium:browser.version(),
    viewport:options.viewport,capture:'1× Chromium mobile touch with a staged contact. MP4 trimmed to active play; no audio.',raw},null,2)+'\n')
  console.log(raw.map(x=>[x.name,x.state.events.length]))
}finally{await browser.close()}
