import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { directory,get,phase,start,launchBrowser,makeContext,waitSim } from './browser-tools.mjs'

const browser=await launchBrowser()
const notes=[]
const samples=[]
async function recorded(name,run){
  const {browserContext,page,hands}=await makeContext(browser,{record:true})
  const faults=[]
  page.on('pageerror',e=>faults.push(String(e)))
  let evidence
  try {
    await start(page,'CT')
    await phase(page,'live')
    evidence=await run(page,hands)
    assert.deepEqual(faults,[])
    await page.waitForTimeout(480)
  }finally{
    const video=page.video()
    await browserContext.close()
    if(evidence){
      const source=await video.path()
      const dest=join(directory,'video',name+'.mp4')
      const transcode=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',source,'-c:v','libx264',
        '-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',dest],{stdio:'inherit'})
      assert.equal(transcode.status,0)
      notes.push({file:name+'.mp4',preset:'B',seed:120,controlled:true,speed:1,evidence,faults})
    }
  }
}
function actorTrace(state,id=5){
  const p=state.player
  const enemy=state.actors[id]
  return {time:state.time,position:[p.x,p.y],facing:p.angle,enemy:[enemy.x,enemy.y],enemyDrawn:state.drawnActors.includes(id),move:p.move}
}
try{
  await recorded('01-traversal',async(page,hands)=>{
    await page.evaluate(()=>{
      const s=window.t120.state()
      Object.assign(s.player,{x:39.05,y:42.65,angle:0})
      Object.assign(s.actors[5],{x:46.65,y:47.775,angle:-Math.PI/2})
      for(const a of s.actors)Object.assign(a.bot,{nextSense:Infinity,hasSight:false,target:null})
    })
    await waitSim(page,.45)
    const hidden=actorTrace(await get(page))
    assert.equal(hidden.enemyDrawn,false)
    await hands.press(1,'#touch-stick')
    await hands.aim(1,Math.PI/2)
    await waitSim(page,1.03)
    await hands.aim(1,0)
    await waitSim(page,.42)
    await hands.release(1)
    await waitSim(page,.48)
    const revealed=actorTrace(await get(page))
    assert.equal(revealed.enemyDrawn,true)
    await hands.press(1,'#touch-stick')
    await hands.aim(1,Math.PI)
    await waitSim(page,.62)
    await hands.release(1)
    await waitSim(page,.48)
    const turnedAway=actorTrace(await get(page))
    assert.equal(turnedAway.enemyDrawn,false)
    return {hidden,revealed,turnedAway}
  })

  await recorded('02-moving-contact',async(page,hands)=>{
    await page.evaluate(()=>{
      const s=window.t120.state(),r=s.actors[5]
      Object.assign(s.player,{x:31.3,y:12.1,angle:Math.PI/2})
      Object.assign(r,{x:41.7,y:12.1,angle:Math.PI})
      for(const a of s.actors)Object.assign(a.bot,{nextSense:Infinity,hasSight:false,target:null})
      Object.assign(r.bot,{target:{id:0,x:31.3,y:12.1,at:s.time},hasSight:true,reactAt:s.time+1.8})
    })
    await waitSim(page,.32)
    const approach=actorTrace(await get(page))
    await hands.press(1,'#touch-stick')
    await hands.aim(1,0,30)
    await waitSim(page,.44)
    const seen=actorTrace(await get(page))
    assert.equal(seen.enemyDrawn,true)
    await hands.press(2,'#touch-fire')
    await hands.aim(1,Math.PI,29)
    for(let i=0;i<8;i++){
      const s=await get(page)
      if(!s.player.alive||!s.actors[5].alive)break
      const dx=s.actors[5].x-s.player.x,dy=s.actors[5].y-s.player.y
      if(s.drawnActors.includes(5)||i===0)await hands.aim(2,Math.atan2(dy,dx))
      await waitSim(page,.126)
      const moved=await get(page)
      samples.push({time:moved.time,x:moved.player.x,y:moved.player.y,move:moved.player.move,heading:moved.player.angle})
    }
    await hands.release(2)
    await hands.release(1)
    const finish=await get(page)
    const relevant=finish.events.filter(e=>['shot','hit','kill'].includes(e.type)&&[0,5].includes(e.actor))
    assert.ok(relevant.some(e=>e.actor===0&&e.type==='shot'))
    assert.ok(samples.some(s=>s.move>1))
    await waitSim(page,.55)
    return {approach,seen,steps:samples,ownShots:relevant.filter(e=>e.type==='shot'&&e.actor===0).length,
      enemyShots:relevant.filter(e=>e.type==='shot'&&e.actor===5).length,
      events:relevant.map(({actor,target,t,type})=>({actor,target,t,type}))}
  })
  await writeFile(join(directory,'data/demos.json'),JSON.stringify({chromium:browser.version(),notes},null,2)+'\n')
  console.log(notes.map(n=>n.file))
}finally{await browser.close()}
