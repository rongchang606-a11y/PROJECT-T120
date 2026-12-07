import { writeFile } from 'node:fs/promises'
import { launch } from '../../../../scripts/chromium.mjs'

const url=(process.env.T120_STUDY_URL??'http://127.0.0.1:3012/').split('?')[0]
const out=process.argv[2]??'docs/research/r05/p02/evidence/performance.json'
const browser=await launch()
const viewport={width:844,height:390}
const context=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true})
const page=await context.newPage()
const pairs=[['M0','K1'],['M1','K1'],['M3-A','K1'],['M3-B','K1'],['M1','K0'],['M1','K2']]
const rows=[]
try{
  await page.goto(url)
  for(const [mode,camera] of pairs){
    await page.locator('#configure').tap()
    await page.locator('#mode').selectOption(mode)
    await page.locator('#camera').selectOption(camera)
    await page.locator('#scenario').selectOption('moving')
    await page.locator('#options button[type=submit]').tap()
    const sample=await page.evaluate(async()=>{
      let before=await new Promise(requestAnimationFrame)
      const deltas=[]
      for(let i=0;i<180;i++){
        const t=await new Promise(requestAnimationFrame)
        deltas.push(+(t-before).toFixed(3))
        before=t
      }
      const f=document.querySelector('#field')
      const sorted=deltas.toSorted((a,b)=>a-b)
      return {deltas,fps:180000/deltas.reduce((a,b)=>a+b),
        p95:sorted[Math.ceil(deltas.length*.95)-1],max:sorted.at(-1),
        longOver34ms:deltas.filter(v=>v>34).length,dpr:devicePixelRatio,backing:[f.width,f.height]}
    })
    rows.push({mode,camera,...sample})
    const {deltas,...summary}=sample
    console.log(mode,camera,summary)
  }
  await writeFile(out,JSON.stringify({chromium:browser.version(),viewport,recording:false,seed:120,
    scenario:'moving',stimulus:'No touch during sample. Target traverses its fixed route.',rows},null,2)+'\n')
}finally{
  await browser.close()
}
