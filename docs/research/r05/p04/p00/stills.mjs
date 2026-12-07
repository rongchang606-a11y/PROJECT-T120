import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { base, runtimeCommit, stills, aspectCases } from './coordinates.mjs'
import { directory, gameUrl, get, launchBrowser, makeContext, mobile, landscape } from './browser-tools.mjs'

const browser=await launchBrowser()
const moment=new Date('2026-12-07T10:00:00Z')
const traces=[]
async function stepTo(page,tick) {
  for(let i=0;i<90;i++){
    const current=await page.evaluate(()=>Math.round(window.t120.state().time*60))
    if(current===tick)return
    assert.ok(current<tick,{current,tick})
    await page.clock.runFor(8)
  }
  throw Error('Virtual clock did not reach capture tick '+tick)
}
async function setUp(page,omni) {
  await page.clock.install({time:moment})
  await page.clock.pauseAt(new Date(+moment+10000))
  await page.goto(gameUrl)
  await page.evaluate(omni=>{
    document.querySelector('#deploy').click()
    document.querySelector('#side-select [data-side=CT]').click()
    document.querySelector('#setup-form').requestSubmit()
    dispatchEvent(new KeyboardEvent('keydown',{code:'F2',bubbles:true}))
    document.querySelector('#omni').checked=omni
    document.querySelector('#debug-reset').click()
  },omni)
  await page.clock.runFor(3970)
  await stepTo(page,248)
  const now=await get(page)
  assert.equal(now.phase,'live')
  assert.equal(now.settings.preset,'B')
  assert.equal(now.debug.omni,omni)
  assert.equal(now.actors.length,10)
  assert.ok(now.touch)
}
async function take(scene,omni) {
  const {browserContext,page,hands}=await makeContext(browser)
  const faults=[]
  page.on('pageerror',e=>faults.push(String(e)))
  try{
    await setUp(page,omni)
    await page.evaluate(({player,positions,engagements})=>{
      const s=window.t120.state()
      Object.assign(s.player,{x:player.x,y:player.y,angle:player.angle,move:0})
      for(const [id,x,y] of positions)Object.assign(s.actors[id],{x,y})
      for(const a of s.actors){
        a.bot.nextSense=Infinity
        a.bot.hasSight=false
        a.bot.target=null
      }
      for(const [id,targetId] of engagements??[]){
        const a=s.actors[id], b=s.actors[targetId]
        a.angle=Math.atan2(b.y-a.y,b.x-a.x)
        Object.assign(a.bot,{target:{id:b.id,x:b.x,y:b.y,at:s.time},hasSight:true,reactAt:-1})
      }
    },scene)
    if(scene.aim!==undefined){
      await hands.press(1,'#touch-fire')
      await hands.aim(1,scene.aim)
    }
    await stepTo(page,scene.engagements?250:249)
    const image=scene.id+(omni?'-omni':'-normal')+'.png'
    await page.screenshot({path:join(directory,'stills',image)})
    if(scene.engagements)await hands.release(1)
    const result=await page.evaluate(()=>{
      const s=window.t120.state(),f=document.querySelector('#field')
      return {time:s.time,view:s.view,debug:s.debug,drawn:s.drawnActors,observer:s.observer,
        touchVisible:!document.querySelector('#touch-layer').hidden,hud:!document.querySelector('#hud').hidden,
        css:[f.clientWidth,f.clientHeight],backing:[f.width,f.height],
        actors:s.actors.map(({id,side,x,y,angle,hp,alive})=>({id,side,x,y,angle,hp,alive})),
        shots:s.events.filter(e=>e.type==='shot').map(({actor,t,aim,side})=>({actor,t,aim,side})),
        hits:s.events.filter(e=>e.type==='hit').map(({actor,target,t,damage})=>({actor,target,t,damage})),
        ammo:document.querySelector('#ammo-now').textContent,clock:document.querySelector('#clock').textContent}
    })
    assert.deepEqual(faults,[])
    assert.equal(result.observer,0)
    assert.equal(result.touchVisible,true)
    assert.equal(result.hud,true)
    return {image,...result}
  }finally{await browserContext.close()}
}

async function getArt() {
  const {browserContext,page}=await makeContext(browser)
  try{
    await page.goto(gameUrl)
    const art=await page.evaluate(async()=>{
      const {bakedMap}=await import('/src/art.js')
      const {depot}=await import('/src/map.js')
      await document.fonts.ready
      const canvas=bakedMap(depot)
      return {w:canvas.width,h:canvas.height,data:canvas.toDataURL('image/png').split(',')[1]}
    })
    await writeFile(join(directory,'maps/01-art.png'),Buffer.from(art.data,'base64'))
    return {width:art.w,height:art.h}
  }finally{await browserContext.close()}
}

async function calibrate(profile) {
  const {browserContext,page}=await makeContext(browser,{context:{...mobile,viewport:{width:profile.width,height:profile.height}}})
  try{
    await setUp(page,false)
    return await page.evaluate(async profile=>{
      const s=window.t120.state()
      const field=document.querySelector('#field')
      const view=s.view
      const pixelsPerMeter=field.clientWidth/view.w
      const backingPixelsPerMeter=field.width/view.w
      const {pawn}=await import('/src/art.js')
      function footprint(scale,gun,ring) {
        const c=document.createElement('canvas'),side=Math.max(100,Math.ceil(scale*4))
        c.width=c.height=side
        const ctx=c.getContext('2d')
        ctx.setTransform(scale,0,0,scale,side/2,side/2)
        pawn(ctx,{x:0,y:0,side:'CT',hp:100,alive:true,angle:0,slot:0,
          recoil:0,move:0,walk:0,hitAt:-10,ammo:[{}],loadout:[gun]},0,false,ring)
        const pixels=ctx.getImageData(0,0,side,side).data
        let L=side,T=side,R=-1,B=-1
        for(let i=3;i<pixels.length;i+=4){
          if(pixels[i]<128)continue
          const x=((i-3)/4)%side,y=Math.floor((i-3)/4/side)
          L=Math.min(L,x);T=Math.min(T,y);R=Math.max(R,x);B=Math.max(B,y)
        }
        return {w:R-L+1,h:B-T+1,bounds:[L,T,R,B],alphaCutoff:128}
      }
      const sprite={}
      for(const gun of ['pistol','smg','rifle','shotgun','sniper']){
        const backing=footprint(backingPixelsPerMeter,gun,false)
        const withRing=footprint(backingPixelsPerMeter,gun,true)
        const metric=footprint(256,gun,false)
        sprite[gun]={meters:[metric.w/256,metric.h/256],backing,withRing,
          css:[backing.w*field.clientWidth/field.width,backing.h*field.clientHeight/field.height],
          ratio:[backing.w/field.width,backing.h/field.height]}
      }
      return {profile:profile.id,css:[field.clientWidth,field.clientHeight],backing:[field.width,field.height],
        dpr:devicePixelRatio,pixelsPerMeter,backingPixelsPerMeter,view,actor:{x:s.player.x,y:s.player.y,side:s.player.side},
        preset:s.settings.preset,cfg:s.settings,sprite,source:'same pawn() Canvas renderer, stationary facing east, RGBA alpha >= 128'}
    },profile)
  }finally{await browserContext.close()}
}

try{
  const art=await getArt()
  const calibration=[]
  for(const profile of aspectCases)calibration.push(await calibrate(profile))
  await writeFile(join(directory,'data/viewport-runtime.json'),JSON.stringify({base,runtimeCommit,art,calibration},null,2)+'\n')
  for(const scene of stills){
    const normal=await take(scene,false)
    const omni=await take(scene,true)
    assert.deepEqual(normal.view,omni.view,scene.id)
    assert.deepEqual(normal.actors,omni.actors,scene.id)
    assert.deepEqual(normal.shots,omni.shots,scene.id)
    assert.equal(normal.time,omni.time,scene.id)
    if(scene.engagements){
      assert.ok(normal.shots.some(r=>r.actor===0),scene.id)
      assert.ok(normal.shots.some(r=>r.side==='T'),scene.id)
      if(scene.id==='08-crossfire')assert.ok(new Set(normal.shots.map(r=>r.actor)).size>=3,scene.id)
    }
    traces.push({id:scene.id,label:scene.label,fixture:scene,sameViewAndActors:true,normal,omni})
    console.log(scene.id,normal.shots.map(x=>x.actor),normal.view)
  }
  await writeFile(join(directory,'data/stills.json'),JSON.stringify({base,runtimeCommit,chromium:browser.version(),
    viewport:landscape,dpr:2,seed:120,preset:'B',controlled:true,paired:traces},null,2)+'\n')
} finally{await browser.close()}
