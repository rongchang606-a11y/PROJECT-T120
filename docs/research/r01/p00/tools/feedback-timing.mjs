import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile,writeFile } from 'node:fs/promises'
import { aimAt,launch,url,waitPhase } from '../../../../../scripts/chromium.mjs'

const release=JSON.parse(await readFile(new URL('../../../../../evidence/deployment.json',import.meta.url)))
for(const [asset,expected] of Object.entries(release.verified.sha256)){
  const response=await fetch(new URL(asset,url))
  assert.equal(response.status,200,asset)
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'),expected,asset)
}

const browser=await launch()
const viewport={width:1280,height:800}
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  const trials=[]
  const faults=[]
  page.on('pageerror',e=>faults.push(e.message))
  await page.goto(url)
  for(let i=0;i<12;i++){
    if(i)await page.locator('#brand').click()
    await page.locator('#range-start').click()
    await waitPhase(page,'live')
    await page.locator('#range-weapons-btn').click()
    await page.locator('#lab-weapons [data-gun=sniper]').click()
    await page.locator('#lab .close').click()
    await page.waitForFunction(()=>!document.getElementById('killfeed').textContent.includes('SR-100'))
    await aimAt(page,27,8)
    await page.mouse.down({button:'right'})
    await page.waitForTimeout(72+i%6*11)
    await page.evaluate(()=>{
      window.__feedbackProbe=null
      const field=document.getElementById('field')
      const listener=e=>{
        if(e.button!==0)return
        field.removeEventListener('mousedown',listener,true)
        const start=performance.now()
        const before=window.t120.state()
        const last=before.events.at(-1)?.n??0
        const target=before.actors[1]
        const distance=Math.hypot(before.player.x-target.x,before.player.y-target.y)
        const feed=document.getElementById('killfeed')
        let feedAt
        let observedAt
        let events
        const watcher=new MutationObserver(()=>{
          if(feedAt===undefined&&feed.textContent.includes('SR-100')){
            feedAt=performance.now()-start
            watcher.disconnect()
          }
        })
        watcher.observe(feed,{childList:true,subtree:true,characterData:true})
        const poll=()=>{
          if(observedAt===undefined){
            const state=window.t120.state()
            const selected=state.events.filter(e=>e.n>last&&e.actor===0&&['shot','hit','kill'].includes(e.type))
            if(selected.some(e=>e.type==='kill')){
              observedAt=performance.now()-start
              events=selected.map(e=>({type:e.type,t:e.t,n:e.n}))
            }
          }
          if((feedAt!==undefined&&observedAt!==undefined)||performance.now()-start>650){
            watcher.disconnect()
            window.__feedbackProbe={distance,domEventToEventObservationMs:observedAt,
              domEventToFeedMutationMs:feedAt,events,feed:feed.textContent}
          }else requestAnimationFrame(poll)
        }
        requestAnimationFrame(poll)
      }
      field.addEventListener('mousedown',listener,true)
    })
    await page.mouse.down({button:'left'})
    await page.waitForFunction(()=>window.__feedbackProbe!==null,{},{timeout:2000})
    const row=await page.evaluate(()=>window.__feedbackProbe)
    assert.deepEqual(row.events.map(e=>e.type),['shot','hit','kill'])
    assert.ok(row.events.every(e=>e.t===row.events[0].t))
    assert.ok(Number.isFinite(row.domEventToFeedMutationMs))
    trials.push(row)
    await page.mouse.up({button:'left'})
    await page.mouse.up({button:'right'})
  }
  assert.deepEqual(faults,[])
  await writeFile(new URL('../data/feedback-timing.json',import.meta.url),JSON.stringify({
    chromium:browser.version(),viewport,preset:'B',seed:120,build:release.verified.sha256,
    condition:'Same visible stationary range target; right button held; one SR-100 click in each fresh round. DOM callback and HUD mutation are not screen pixels.',
    trials
  },null,2)+'\n')
}finally{
  await browser.close()
}
