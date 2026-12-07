import assert from 'node:assert/strict'
import {mkdir,rm,writeFile} from 'node:fs/promises'
import {launch,url,startMatch,waitPhase,state,aimAt,autotest} from './chromium.mjs'

const browser=await launch()
const notes=[]
const dir='evidence/.video-tmp'
await mkdir(dir,{recursive:true})
async function record(file,run){
  const ctx=await browser.newContext({
    viewport:{width:1280,height:800},deviceScaleFactor:1,
    recordVideo:{dir,size:{width:1280,height:800}}
  })
  const p=await ctx.newPage()
  const video=p.video()
  const errors=[]
  p.on('pageerror',error=>errors.push(String(error)))
  try{
    await p.goto(url)
    const details=await run(p)
    assert.deepEqual(errors,[])
    notes.push({file,viewport:[1280,800],...details})
  } finally {
    await ctx.close()
    await video.saveAs('evidence/'+file)
    await video.delete()
  }
}
try{
  for(const [side,seed] of [['T',131],['CT',122]]){
    await record('round-'+side+'.webm',async p=>{
      await startMatch(p,side)
      await autotest(p,seed)
      await p.evaluate(()=>window.t120.speed(2))
      await waitPhase(p,'live')
      await waitPhase(p,'result',50000)
      const s=await state(p)
      assert.equal(s.history.length,1)
      assert.ok(s.history[0].plant)
      if(side==='CT')assert.equal(s.history[0].reason,'defused')
      await p.screenshot({path:'evidence/round-'+side+'-result.png'})
      await p.waitForTimeout(1050)
      return {side,seed,speed:2,mode:'浏览器自动对局',round:s.history[0]}
    })
  }
  await record('range-and-command.webm',async p=>{
    await p.locator('#range-start').click()
    await waitPhase(p,'live')
    await aimAt(p,30,13)
    await p.waitForTimeout(1100)
    await p.mouse.down()
    await p.waitForTimeout(445)
    await p.mouse.up()
    await p.waitForTimeout(600)
    await aimAt(p,27,8)
    await p.waitForTimeout(1200)
    await aimAt(p,14,5)
    await p.waitForTimeout(900)
    await aimAt(p,27,8)
    const shots={}
    for (const id of ['smg','shotgun','sniper','rifle']){
      await p.locator('#range-weapons-btn').click()
      await p.locator('#lab-weapons [data-gun='+id+']').click()
      await p.waitForTimeout(245)
      await p.locator('#lab .close').click()
      await aimAt(p,27,8)
      await p.mouse.down({button:'right'})
      await p.mouse.down({button:'left'})
      await p.waitForTimeout(id==='sniper'?450:1080)
      await p.mouse.up({button:'left'})
      await p.mouse.up({button:'right'})
      const s=await state(p)
      shots[id]=s.events.filter(e=>e.type==='shot'&&e.weapon===id).length
      await p.waitForTimeout(350)
    }
    for(const key of ['A','B','C']){
      await p.keyboard.press('F2')
      await p.locator('#debug-presets [data-preset='+key+']').click()
      await p.waitForTimeout(900)
      await p.locator('#debug-reset').click()
      await waitPhase(p,'live')
      assert.equal((await state(p)).settings.preset,key)
      await p.keyboard.down('KeyD')
      await p.waitForTimeout(750)
      await p.keyboard.up('KeyD')
    }
    await p.locator('#brand').click()
    await startMatch(p,'T','rifle')
    await waitPhase(p,'live')
    await p.keyboard.press('KeyQ')
    await p.waitForTimeout(1550)
    await p.locator('[data-call=A]').click()
    await p.waitForTimeout(2600)
    const s=await state(p)
    assert.ok(s.events.some(e=>e.type==='command'&&e.key==='A'))
    assert.ok(Object.values(shots).every(Boolean))
    return {speed:1,mode:'浏览器键鼠脚本',shots,command:'A',presets:['A','B','C']}
  })
  await writeFile('evidence/recordings.json',JSON.stringify(notes,null,2)+'\n')
} finally{
  await browser.close()
  await rm(dir,{recursive:true,force:true})
}
