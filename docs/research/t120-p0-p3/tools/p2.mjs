import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launch } from '../../../../scripts/chromium.mjs'
import { Hands } from '../../r05/p04/p00/browser-tools.mjs'

const url=process.env.T120_CANDIDATE??'http://127.0.0.1:3018/'
const root=process.env.T120_EVIDENCE??'docs/research/t120-p0-p3'
const browser=await launch()
const viewport={width:858,height:396}
const epoch=new Date('2026-12-07T10:00:00Z')
const samples=[]
const frame=async(page,tick)=>{
  for(let i=0;i<130;i++){
    const now=await page.evaluate(()=>Math.round(window.t120.state().time*60))
    assert.ok(now<=tick)
    if(now===tick)return
    await page.clock.runFor(8)
  }
  throw Error('fixture clock timeout')
}
async function fixed(mode){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2})
  const page=await context.newPage()
  const faults=[]
  page.on('pageerror',e=>faults.push(String(e)))
  try{
    await page.clock.install({time:epoch})
    await page.clock.pauseAt(new Date(+epoch+10000))
    await page.goto(new URL('?qa=1&space=C&tactics=base&feedback='+mode,url).href)
    await page.evaluate(()=>{document.querySelector('#deploy').click();document.querySelector('#setup-form').requestSubmit()})
    await page.clock.runFor(3960)
    await frame(page,248)
    await page.evaluate(()=>{
      const s=window.t120.state()
      const p=s.player,t=s.actors[5]
      Object.assign(p,{x:31,y:12,angle:0})
      Object.assign(t,{x:41,y:12,angle:Math.PI,hp:37})
      for(const a of s.actors)Object.assign(a.bot,{nextSense:Infinity,hasSight:false,target:null})
      Object.assign(t.bot,{hasSight:true,reactAt:-1,target:{id:p.id,x:p.x,y:p.y,at:s.time}})
    })
    const hands=new Hands(page,await context.newCDPSession(page))
    await hands.press(1,'#touch-fire')
    await hands.aim(1,0)
    await frame(page,250)
    await page.screenshot({path:resolve(root,'media/p2-'+mode+'-hit.png')})
    await frame(page,260)
    await page.screenshot({path:resolve(root,'media/p2-'+mode+'-kill.png')})
    const snapshot=await page.evaluate(()=>{
      const s=window.t120.state()
      return {enhanced:s.enhanced,map:s.map,time:s.time,view:s.view,
        events:s.events.filter(e=>['shot','hit','kill'].includes(e.type)),hp:s.player.hp}
    })
    assert.equal(snapshot.enhanced,mode!=='base')
    assert.ok(snapshot.events.some(e=>e.type==='kill'&&e.actor===0&&e.target===5))
    assert.ok(snapshot.events.some(e=>e.type==='hit'&&e.target===0))
    assert.deepEqual(faults,[])
    samples.push({mode,...snapshot})
  }finally{await context.close()}
}
async function audio(){
  const page=await browser.newPage()
  await page.goto(url)
  const results=await page.evaluate(async()=>{
    const { Sound }=await import('/src/audio.js')
    const result=[]
    for(const enhanced of [false,true]){
      const sampleRate=32000,duration=3.25
      const offline=new OfflineAudioContext(2,Math.round(duration*sampleRate),sampleRate)
      const candidate=new Sound({enhanced})
      let time=0
      candidate.ctx=new Proxy(offline,{get(target,key){
        if(key==='state')return 'running'
        if(key==='currentTime')return time
        const value=Reflect.get(target,key,target)
        return typeof value==='function'?value.bind(target):value
      }})
      candidate.noise=offline.createBuffer(1,Math.floor(sampleRate*.48),sampleRate)
      let rng=113
      const noise=candidate.noise.getChannelData(0)
      for(let i=0;i<noise.length;i++){
        rng=(Math.imul(1664525,rng)+1013904223)>>>0
        noise[i]=rng/2147483648-1
      }
      const actor={id:0,side:'CT',x:4,y:6,angle:0,alive:true}
      const guns=['pistol','smg','rifle','shotgun','sniper']
      const game={time:0,phase:'live',bomb:{state:'carried'},map:{walls:[]},events:[]}
      for(const [i,weapon] of guns.entries()){
        time=.15+.59*i
        game.time=time
        game.events.push({n:i+1,t:time,type:'shot',actor:0,weapon,...actor})
        candidate.process(game,actor)
      }
      const buffer=await offline.startRendering()
      const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
      const pcm=new Int16Array(left.length*2)
      let peak=0
      for(let i=0;i<left.length;i++)for(let ch=0;ch<2;ch++){
        const value=(ch?right:left)[i]
        peak=Math.max(peak,Math.abs(value))
        pcm[2*i+ch]=Math.round(Math.max(-1,Math.min(1,value))*32767)
      }
      const bytes=new Uint8Array(pcm.buffer),chunks=[]
      for(let i=0;i<bytes.length;i+=8192)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+8192))))
      result.push({mode:enhanced?'enhanced':'base',sampleRate,peak,duration,guns,chunks})
    }
    return result
  })
  await page.close()
  for(const a of results){
    assert.ok(a.peak>.03&&a.peak<1)
    const pcm=Buffer.concat(a.chunks.map(c=>Buffer.from(c,'base64')))
    const wav=Buffer.alloc(44)
    wav.write('RIFF');wav.writeUInt32LE(36+pcm.length,4);wav.write('WAVEfmt ',8)
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
    wav.writeUInt32LE(a.sampleRate,24);wav.writeUInt32LE(a.sampleRate*4,28)
    wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length,40)
    await writeFile(resolve(root,'media/p2-'+a.mode+'.wav'),Buffer.concat([wav,pcm]))
    delete a.chunks
  }
  return results
}
try{
  await fixed('base')
  await fixed('enhanced')
  assert.deepEqual(samples[0].events,samples[1].events)
  assert.deepEqual(samples[0].view,samples[1].view)
  const waves=await audio()
  await writeFile(resolve(root,'data/p2.json'),JSON.stringify({viewport,chromium:browser.version(),seed:120,samples,waves},null,2)+'\n')
  console.log({events:samples[0].events.map(x=>x.type),audio:waves})
}finally{await browser.close()}
