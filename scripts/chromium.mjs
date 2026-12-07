import {existsSync} from 'node:fs'
import {chromium} from 'playwright'

export const url=process.env.T120_URL??'http://127.0.0.1:3000/?qa=1'
export const launch=()=>chromium.launch({
  executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  headless:true,args:['--no-sandbox']
})
export const state=page=>page.evaluate(()=>window.t120.state())
export async function waitPhase(page,phase,timeout=15000){
  await page.waitForFunction(p=>window.t120.state()?.phase===p,phase,{timeout})
}
export async function startMatch(page,side='CT',gun='rifle'){
  await page.locator('#deploy').click()
  await page.locator('#side-select [data-side='+side+']').click()
  await page.locator('#weapon-select [data-gun='+gun+']').click()
  await page.locator('#setup-form [type=submit]').click()
}
export async function aimAt(page,x,y){
  const bounds=await page.locator('#field').boundingBox()
  for(let step=0;step<3;step++){
    const view=(await state(page)).view
    await page.mouse.move(bounds.x+(x-view.x)/view.w*bounds.width,bounds.y+(y-view.y)/view.h*bounds.height)
    await page.waitForTimeout(40)
  }
}
export async function autotest(page,seed){
  await page.keyboard.press('F2')
  await page.locator('#seed').fill(String(seed))
  await page.locator('#autoplay').check()
  await page.locator('#debug-reset').click()
}
