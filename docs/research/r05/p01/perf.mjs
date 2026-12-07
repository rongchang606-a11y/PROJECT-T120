import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { launch } from '../../../../scripts/chromium.mjs'

const url=process.env.T120_URL??'http://127.0.0.1:3010/?qa=1'
const output=process.argv[2]??'docs/research/r05/p01/evidence/performance.json'
const browser=await launch()
const viewport={width:844,height:390}
const samples=[]
try {
  for(const scale of [1,.65,.65,1]){
    const context=await browser.newContext({viewport,deviceScaleFactor:2,hasTouch:true,isMobile:true})
    try{
      const page=await context.newPage()
      const cdp=await context.newCDPSession(page)
      await cdp.send('Performance.enable')
      await page.goto(url)
      await page.locator('#deploy').tap()
      await page.locator('#setup-form [type=submit]').tap()
      await page.locator('#touch-settings-open').tap()
      await page.locator('[data-option=renderScale]').evaluate((el,v)=>{
        el.value=v
        el.dispatchEvent(new Event('input',{bubbles:true}))
      },scale)
      await page.locator('#touch-settings .action-row .close').tap()
      await page.evaluate(()=>window.t120.speed(8))
      await page.waitForFunction(()=>window.t120.state().time>=16&&window.t120.state().phase==='live')
      await page.evaluate(()=>window.t120.speed(1))
      const measured=await page.evaluate(async ()=>{
        const times=[]
        while(times.length<=180)times.push(await new Promise(requestAnimationFrame))
        const frameTimesMs=times.slice(1).map((t,i)=>+(t-times[i]).toFixed(3))
        const sorted=frameTimesMs.toSorted((a,b)=>a-b)
        const f=document.querySelector('#field')
        const participant=window.t120.state()
        return {frameTimesMs,css:[f.clientWidth,f.clientHeight],pixels:[f.width,f.height],dpr:devicePixelRatio,
          simulatedTime:participant.time,phase:participant.phase,recordedShots:participant.events.filter(e=>e.type==='shot').length,
          avgFps:+(180000/(times.at(-1)-times[0])).toFixed(2),
          p95Ms:sorted[Math.ceil(sorted.length*.95)-1],longOver34ms:sorted.filter(d=>d>34).length,maxMs:sorted.at(-1)
        }
      })
      const {metrics}=await cdp.send('Performance.getMetrics')
      measured.heapBytes=metrics.find(m=>m.name==='JSHeapUsedSize')?.value??null
      assert.equal(measured.dpr,2)
      assert.ok(Math.abs(measured.pixels[0]-Math.round(measured.css[0]*2*scale))<=1)
      const sample={scale,...measured}
      samples.push(sample)
      const {frameTimesMs,...summary}=sample
      console.log(summary)
    }finally{
      await context.close()
    }
  }
  await writeFile(output,JSON.stringify({chromium:browser.version(),viewport,recording:false,seed:120,side:'CT',samples},null,2)+'\n')
}finally{
  await browser.close()
}
