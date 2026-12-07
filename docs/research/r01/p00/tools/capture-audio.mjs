import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile,writeFile } from 'node:fs/promises'
import { aimAt,launch,state,url,waitPhase } from '../../../../../scripts/chromium.mjs'

const release=JSON.parse(await readFile(new URL('../../../../../evidence/deployment.json',import.meta.url)))
for(const [asset,expected] of Object.entries(release.verified.sha256)){
  const response=await fetch(new URL(asset,url))
  assert.equal(response.status,200,asset)
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'),expected,asset)
}
const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const Original=window.AudioContext
    const taps=new WeakMap()
    let context
    window.AudioContext=class extends Original{
      constructor(...args){
        super(...args)
        context=this
        taps.set(this,this.createGain())
      }
    }
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(destination,...args){
      const current=taps.get(this.context)
      if(current&&destination===this.context.destination){
        connect.call(this,current)
      }
      return connect.call(this,destination,...args)
    }
    window.__beginCombatCapture=()=>{
      if(!context)throw Error('Frozen game has not created an AudioContext')
      const tap=taps.get(context)
      const meter=context.createScriptProcessor(2048,2,1)
      const silence=context.createGain()
      const collect=[]
      silence.gain.value=0
      tap.connect(meter)
      connect.call(meter,silence)
      connect.call(silence,context.destination)
      meter.onaudioprocess=event=>{
        const l=event.inputBuffer.getChannelData(0)
        const r=event.inputBuffer.getChannelData(1)
        const buffer=new Int16Array(l.length*2)
        for(let i=0;i<l.length;i++){
          buffer[i*2]=Math.round(Math.max(-1,Math.min(1,l[i]))*32767)
          buffer[i*2+1]=Math.round(Math.max(-1,Math.min(1,r[i]))*32767)
        }
        collect.push(buffer)
      }
      const start=performance.now()
      window.__combatTime=()=>((performance.now()-start)/1000)
      window.__finishCombatCapture=()=>{
        meter.onaudioprocess=null
        tap.disconnect(meter)
        meter.disconnect()
        silence.disconnect()
        return collect.map(chunk=>btoa(String.fromCharCode(...new Uint8Array(chunk.buffer))))
      }
      return {audioState:context.state,audioRate:context.sampleRate,channelCount:2}
    }
  })
  await page.goto(url)
  await page.locator('#range-start').click()
  await waitPhase(page,'live')
  await aimAt(page,27,8)
  await page.waitForTimeout(180)
  const channels=await page.evaluate(()=>window.__beginCombatCapture())
  assert.equal(channels.audioState,'running')
  const marks=[]
  for(const weapon of ['pistol','smg','rifle','shotgun','sniper']){
    if(weapon==='pistol'){
      await page.keyboard.press('Digit2')
    }else{
      await page.keyboard.press('Digit1')
      await page.waitForFunction(()=>window.t120.state().player.slot===0)
      await page.locator('#range-weapons-btn').click()
      await page.locator('#lab-weapons [data-gun='+weapon+']').click()
      await page.locator('#lab .close').click()
    }
    await page.waitForFunction(id=>{
      const a=window.t120.state().player
      return a.loadout[a.slot]===id
    },weapon)
    await aimAt(page,27,8)
    const before=(await state(page)).events.at(-1)?.n??0
    const time=await page.evaluate(()=>window.__combatTime())
    await page.mouse.down({button:'right'})
    await page.mouse.down({button:'left'})
    await page.waitForTimeout(weapon==='sniper'?270:580)
    await page.mouse.up({button:'left'})
    await page.mouse.up({button:'right'})
    const shots=(await state(page)).events.filter(e=>e.n>before&&e.type==='shot'&&e.weapon===weapon).length
    assert.ok(shots>0,weapon)
    marks.push({weapon,t:Number(time.toFixed(2)),shots})
    await page.waitForTimeout(820)
  }
  const encoded=await page.evaluate(()=>window.__finishCombatCapture())
  assert.deepEqual(errors,[])
  const pcm=Buffer.concat(encoded.map(chunk=>Buffer.from(chunk,'base64')))
  assert.ok(pcm.length>channels.audioRate*8,'Audio graph did not produce sufficient PCM frames')
  let peak=0
  for(let offset=0;offset<pcm.length;offset+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(offset)))
  assert.ok(peak>327,'Captured audio is near-silent')
  const wav=Buffer.alloc(44)
  wav.write('RIFF',0); wav.writeUInt32LE(36+pcm.length,4)
  wav.write('WAVEfmt ',8); wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20)
  wav.writeUInt16LE(2,22); wav.writeUInt32LE(channels.audioRate,24)
  wav.writeUInt32LE(channels.audioRate*4,28); wav.writeUInt16LE(4,32); wav.writeUInt16LE(16,34)
  wav.write('data',36); wav.writeUInt32LE(pcm.length,40)
  await writeFile(new URL('../media/five-weapons-audio.wav',import.meta.url),Buffer.concat([wav,pcm]))
  await writeFile(new URL('../data/audio-capture.json',import.meta.url),JSON.stringify({
    channels, marks, peak16bit:peak, durationS:pcm.length/4/channels.audioRate, chromium:browser.version(), build:release.verified.sha256,
    method:'Isolated Web Audio stereo output tap to a ScriptProcessor QA recorder. Original destination retained. Separate run without physical speaker or sample-level video synchronization.'
  },null,2)+'\n')
}finally{await browser.close()}
