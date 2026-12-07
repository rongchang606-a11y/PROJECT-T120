import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch } from '../../../../../scripts/chromium.mjs'

export const root=process.env.T120_SPACE_URL??'http://127.0.0.1:3016/'
export const gameUrl=new URL('dist/?qa=1',root).href
export const directory=resolve(process.env.T120_SPACE_EVIDENCE??'docs/research/r05/p04/p00')
export const landscape={width:858,height:396}
export const launchBrowser=launch
export const mobile={viewport:landscape,deviceScaleFactor:2,isMobile:true,hasTouch:true}
export const videoOptions={dir:process.env.T120_VIDEO_TMP??'/tmp/t120-p04-video',size:landscape}
export const get=page=>page.evaluate(()=>window.t120.state())
export const phase=(page,name,timeout=15000)=>page.waitForFunction(p=>window.t120.state()?.phase===p,name,{timeout})
export const tap=(page,selector)=>page.locator(selector).tap()
export const waitSim=(page,seconds)=>page.evaluate(async duration=>{
  const until=window.t120.state().time+duration
  while(window.t120.state().time<until-1e-7)await new Promise(requestAnimationFrame)
},seconds)

export async function start(page,side) {
  await page.goto(gameUrl)
  await tap(page,'#deploy')
  await tap(page,'#side-select [data-side='+side+']')
  await tap(page,'#weapon-select [data-gun=rifle]')
  await tap(page,'#setup-form button[type=submit]')
}

export class Hands {
  constructor(page,cdp){this.page=page;this.cdp=cdp;this.points=new Map();this.origins=new Map()}
  async press(id,selector){
    const b=await this.page.locator(selector).boundingBox()
    const point={id,x:b.x+b.width/2,y:b.y+b.height/2}
    this.origins.set(id,point)
    this.points.set(id,point)
    await this.send('touchStart')
  }
  async aim(id,heading,radius=47){
    const p=this.origins.get(id)
    this.points.set(id,{id,x:p.x+Math.cos(heading)*radius,y:p.y+Math.sin(heading)*radius})
    await this.send('touchMove')
  }
  async release(id){
    const p=this.points.get(id)
    if(!p)return
    this.points.delete(id)
    this.origins.delete(id)
    await this.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[p]})
  }
  async cancel(){this.points.clear();this.origins.clear();await this.send('touchCancel')}
  send(type){return this.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[...this.points.values()]})}
}

export async function makeContext(browser,{record=false,context=mobile}={}){
  if(record)await mkdir(videoOptions.dir,{recursive:true})
  const browserContext=await browser.newContext({...context,...(record?{recordVideo:videoOptions}:{})})
  const page=await browserContext.newPage()
  return {browserContext,page,hands:new Hands(page,await browserContext.newCDPSession(page))}
}
