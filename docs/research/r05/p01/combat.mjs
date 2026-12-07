import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch, state, startMatch, waitPhase } from '../../../../scripts/chromium.mjs'

const url=process.env.T120_URL??'http://127.0.0.1:3010/?qa=1'
const out=resolve(process.env.T120_EVIDENCE??'docs/research/r05/p01/evidence')
await mkdir(out,{recursive:true})
const browser=await launch()
const view={width:1080,height:680}
const summary={}
try{
  for(const scenario of ['aim','duel']){
    const context=await browser.newContext({viewport:view,recordVideo:{dir:'/tmp/t120-combat-captures',size:view}})
    const page=await context.newPage()
    try{
      await page.goto(url)
      if(scenario==='aim'){
        await page.locator('#range-start').click()
        const f=await page.locator('#field').boundingBox()
        const points=[[.65,.4],[.34,.80],[.88,.48],[.18,.31]]
        await page.evaluate(()=>{
          window.capturedAims=new Map()
          const events=window.t120.state().events
          const push=events.push
          events.push=function(event){
            if(event.type==='shot'&&event.actor===0){
              window.capturedAims.set(event.n,structuredClone(window.t120.state().aimSample))
            }
            return push.call(this,event)
          }
        })
        const samples=[]
        for(const [u,v] of points){
          const prior=(await state(page)).events.at(-1).n
          await page.mouse.click(f.x+u*f.width,f.y+v*f.height)
          await page.waitForFunction(n=>window.t120.state().events.some(e=>e.n>n&&e.type==='shot'),prior)
          const s=await state(page)
          const ray=s.events.find(e=>e.n>prior&&e.type==='shot')
          const shotSample=await page.evaluate(n=>window.capturedAims.get(n),ray.n)
          const {point,angle,view,t}=shotSample
          const error=Math.abs(Math.atan2(Math.sin(angle-ray.aim),Math.cos(angle-ray.aim)))
          assert.equal(t,ray.t)
          assert.ok(error<1e-9)
          samples.push({u,v,point,view,ray,error,lastDrawnSample:s.aimSample})
          await page.waitForTimeout(300)
        }
        await page.screenshot({path:resolve(out,'pc-aim.png')})
        summary.aim=samples
      }else{
        await startMatch(page,'CT','sniper')
        await page.keyboard.press('F2')
        await page.locator('#autoplay').check()
        await page.locator('#debug-reset').click()
        await waitPhase(page,'prep')
        await page.evaluate(()=>{
          const s=window.t120.state()
          s.settings.spreadScale=0
          const A=s.player,B=s.actors[5]
          for(const a of s.actors)if(a!==A&&a!==B){a.alive=false;a.hp=0}
          Object.assign(A,{x:30,y:32,angle:0})
          Object.assign(B,{x:33,y:32,angle:Math.PI})
          B.loadout[0]='sniper'
          B.ammo[0].mag=s.settings.guns.sniper.mag
          for(const [a,target] of [[A,B],[B,A]]){
            Object.assign(a.bot,{nextSense:Infinity,hasSight:true,reactAt:-1,target:{id:target.id,x:target.x,y:target.y}})
          }
        })
        await waitPhase(page,'result')
        const s=await state(page)
        summary.duel=s.events.filter(e=>['shot','kill','result'].includes(e.type))
        const shots=summary.duel.filter(e=>e.type==='shot')
        const kills=summary.duel.filter(e=>e.type==='kill')
        assert.equal(shots.length,2)
        assert.equal(kills.length,2)
        assert.equal(shots[0].t,shots[1].t)
        assert.deepEqual(s.scores,[1,0])
        await page.screenshot({path:resolve(out,'pc-same-step-duel.png')})
      }
      await page.waitForTimeout(500)
    } finally {
      const video=page.video()
      await context.close()
      if(video)await video.saveAs(resolve(out,'pc-'+scenario+'.webm'))
    }
  }
  await writeFile(resolve(out,'combat-browser.json'),JSON.stringify(summary,null,2)+'\n')
} finally {
  await browser.close()
}
