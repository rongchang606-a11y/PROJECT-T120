import assert from 'node:assert/strict'
import { launch } from '../../../../scripts/chromium.mjs'

const origin=process.env.T120_PUBLIC??'https://project-t120-combat-candidate.rongchang606.chatgpt.site/'
const browser=await launch()
const viewport={width:858,height:396}
const routes=[
  ['', '物流枢纽 · 穿仓'],
  ['?p0=A','物流枢纽 · 近景'],
  ['?p0=B','联运站 · 双庭'],
  ['?p0=C','物流枢纽 · 穿仓']
]
try{
  const reports=[]
  for(const [query,map] of routes){
    const context=await browser.newContext({isMobile:true,hasTouch:true,viewport})
    const page=await context.newPage()
    const faults=[]
    page.on('pageerror',error=>faults.push(String(error)))
    const entry=new URL(query,origin)
    const response=await page.goto(entry.href)
    assert.ok(response.ok()&&new URL(page.url()).origin===entry.origin)
    assert.equal(await page.locator('#menu-map-name').textContent(),map)
    await page.locator('#deploy').tap()
    await page.locator('#setup-form button[type=submit]').tap()
    await page.locator('#touch-fire').waitFor({state:'visible'})
    assert.equal(await page.evaluate(()=>typeof window.t120),'undefined')
    assert.deepEqual(faults,[])
    reports.push({path:entry.pathname+entry.search,map,http:response.status(),touchControls:true,debug:false})
    await context.close()
  }

  const context=await browser.newContext()
  const page=await context.newPage()
  const review=new URL('review/',origin)
  const response=await page.goto(review.href)
  assert.ok(response.ok()&&new URL(page.url()).origin===review.origin)
  assert.match(await page.locator('h1').textContent(),/移动端战斗联合审查/)
  const assets=await page.locator('main [href], main [src], [poster]').evaluateAll(nodes=>
    [...new Set(nodes.flatMap(n=>['href','src','poster'].map(a=>n.getAttribute(a))).filter(a=>a&&!a.includes(':')))])
  const statuses=await page.evaluate(async links=>{
    const results=[]
    for(let start=0;start<links.length;start+=6){
      const batch=links.slice(start,start+6)
      const group=await Promise.all(batch.map(async link=>[link,(await fetch(link,{method:'HEAD'})).status]))
      results.push(...group)
    }
    return results
  },assets)
  for(const [asset,status] of statuses)assert.ok(status>=200&&status<300,asset+' '+status)
  const playable=await page.locator('video').first().evaluate(movie=>new Promise(resolve=>{
    if(movie.readyState>=1){resolve({duration:movie.duration,width:movie.videoWidth});return}
    movie.onloadedmetadata=()=>resolve({duration:movie.duration,width:movie.videoWidth})
    movie.onerror=()=>resolve({duration:0,width:0})
    setTimeout(()=>resolve({duration:0,width:0}),10000)
  }))
  assert.ok(playable.duration>2&&playable.width>=858)
  console.log(JSON.stringify({origin,chromium:browser.version(),reports,
    review:{path:review.pathname,http:response.status(),linksChecked:assets.length,comparison:playable}},null,2))
}finally{
  await browser.close()
}
