import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { depot } from '../../../../../src/map.js'
import { path } from '../../../../../src/nav.js'
import { angle, dist } from '../../../../../src/geometry.js'
import { directory,get,phase,start,launchBrowser,makeContext } from './browser-tools.mjs'

const browser=await launchBrowser()
const {browserContext,page,hands}=await makeContext(browser,{record:true})
const faults=[]
page.on('pageerror',e=>faults.push(String(e)))
const transcript=[]
let metadata
try{
  await start(page,'T')
  await phase(page,'live')
  const begin=await get(page)
  assert.equal(begin.actors.length,10)
  assert.equal(begin.settings.preset,'B')
  const checkpoints=[...depot.routes.B[0],depot.sites.B.pin]
  let trail=[]
  let previousMode=''
  const endAt=Date.now()+150000
  while(Date.now()<endAt){
    const s=await page.evaluate(()=>{
      const m=window.t120.state(),p=m.player
      return {time:m.time,phase:m.phase,p:{x:p.x,y:p.y,alive:p.alive,side:p.side},
        targets:m.actors.filter(a=>a.alive&&a.side!==p.side&&m.drawnActors.includes(a.id)).map(a=>({x:a.x,y:a.y,id:a.id})),
        bomb:m.bomb.state}
    })
    if(s.phase!=='live')break
    if(s.p.alive){
      if(!trail.length&&checkpoints.length)trail=path(depot,s.p,checkpoints.shift())
      if(trail.length&&dist(s.p,trail[0])<.85)trail.shift()
      if(trail.length){
        if(!hands.points.has(1))await hands.press(1,'#touch-stick')
        await hands.aim(1,angle(s.p,trail[0]))
      }else await hands.release(1)
      const target=s.targets.sort((a,b)=>dist(s.p,a)-dist(s.p,b))[0]
      if(target){
        if(!hands.points.has(2))await hands.press(2,'#touch-fire')
        await hands.aim(2,angle(s.p,target))
      }else await hands.release(2)
    }else if(hands.points.size)await hands.cancel()
    const mode=!s.p.alive?'spectate':s.targets.length?'fight':trail.length?'advance':'hold'
    if(mode!==previousMode){transcript.push({time:s.time,mode,x:s.p.x,y:s.p.y,bomb:s.bomb});previousMode=mode}
    await page.waitForTimeout(105)
  }
  if(hands.points.size)await hands.cancel()
  const finish=await get(page)
  assert.equal(finish.phase,'result')
  assert.equal(finish.history.length,1)
  assert.deepEqual(faults,[])
  await page.waitForTimeout(950)
  metadata={chromium:browser.version(),seed:120,preset:begin.settings.preset,side:'T',
    speed:1,startedAt:begin.time,finishedAt:finish.time,round:finish.history[0],
    ownShots:finish.events.filter(e=>e.type==='shot'&&e.actor===0).length,
    initialActors:begin.actors.length,scriptedTouch:transcript,faults}
  console.log(metadata.round)
}finally{
  const capture=page.video()
  await browserContext.close()
  if(metadata&&capture){
    const source=await capture.path()
    const args=['-hide_banner','-loglevel','error','-y','-i',source,'-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',join(directory,'video/03-full-round.mp4')]
    const transcode=spawnSync('ffmpeg',args,{stdio:'inherit'})
    assert.equal(transcode.status,0)
    await writeFile(join(directory,'data/round.json'),JSON.stringify(metadata,null,2)+'\n')
  }
  await browser.close()
}
