import { angle, clamp, dist, wrap } from './geometry.js'
import { soundBearing } from './intel.js'
import { PROFILES } from './feedback.js'

const pitch={pistol:128,smg:176,rifle:91,shotgun:52,sniper:39}
export class Sound {
  constructor({enhanced=false}={}){this.enabled=true;this.seen=0;this.enhanced=enhanced}
  unlock() {
    if(!this.ctx) {
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio)return
      this.ctx=new Audio()
      const noise=this.ctx.createBuffer(1,Math.floor(this.ctx.sampleRate*.48),this.ctx.sampleRate)
      const ch=noise.getChannelData(0)
      for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1
      this.noise=noise
    }
    if(this.enabled&&this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  burst(pan,volume,duration,freq,noise=true) {
    const c=this.ctx
    if(!this.enabled||!c||c.state!=='running') return
    const t=c.currentTime
    const node=noise?c.createBufferSource():c.createOscillator()
    const filter=c.createBiquadFilter()
    if(noise) {
      node.buffer=this.noise
      filter.type='lowpass'
      filter.frequency.setValueAtTime(freq*20,t)
      filter.frequency.exponentialRampToValueAtTime(Math.max(90,freq*2),t+duration)
    } else {
      node.type='triangle'
      node.frequency.setValueAtTime(freq,t)
      node.frequency.exponentialRampToValueAtTime(Math.max(26,freq*.52),t+duration)
    }
    const gain=c.createGain()
    const stereo=c.createStereoPanner()
    stereo.pan.value=clamp(pan,-.96,.96)
    gain.gain.setValueAtTime(volume,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    node.connect(filter).connect(gain).connect(stereo).connect(c.destination)
    node.start(t);node.stop(t+duration+.01)
  }
  process(game,observer,allowEvent) {
    if(this.game!==game){this.game=game;this.seen=0;this.hint=null;this.beep=-10}
    if(game.phase==='live' && ['planted','defusing'].includes(game.bomb.state)) {
      const left=game.bomb.deadline-game.time
      const gap=left<6?.25:left<14?.45:.94
      if(game.time-this.beep>=gap){
        this.beep=game.time
        const p=game.bomb.position
        const d=dist(observer,p)
        if(d<15)this.burst(Math.sin(wrap(angle(observer,p)-observer.angle)),.045*(1-d/16),.11,630,false)
      }
    }
    for(const e of game.events) {
      if(e.n<=this.seen)continue
      this.seen=e.n
      if(game.time-e.t>.15 || allowEvent&&!allowEvent(e))continue
      if(e.type==='shot'||e.type==='step'){
        const own=e.actor===observer.id
        const hint=soundBearing(game,observer,e)
        const team=e.side===observer.side
        const d=dist(observer,e)
        if(!own&&!hint&&(!team||d>(e.type==='step'?7:25)))continue
        const direction=hint?.bearing??angle(observer,e)
        const pan=own?0:Math.sin(wrap(direction-observer.angle))
        const gain=own?1:hint?.gain??Math.max(.12,1-d/28)*.65
        if(e.type==='shot'){
          const profile=this.enhanced&&PROFILES[e.weapon]
          if(profile){
            this.burst(pan,gain*.18,profile.noise,profile.hz)
            this.burst(pan,gain*.08,profile.body,profile.hz,false)
            if(own)this.burst(0,.025,.036,260,false)
          }else{
            this.burst(pan,gain*.19,.19,pitch[e.weapon])
            this.burst(pan,gain*.095,.11,pitch[e.weapon],false)
          }
        } else this.burst(pan,gain*(own?.026:.065),.08,37)
        if(hint&&(e.type==='shot'||this.hint?.type!=='shot'||game.time-this.hint.at>.65))this.hint=hint
      }
      if(e.actor===observer.id&&e.type==='reload')this.burst(0,.055,.14,173)
      if(e.actor===observer.id&&e.type==='dry')this.burst(0,.05,.08,103)
      if(this.enhanced&&e.actor===observer.id&&e.type==='hit')this.burst(0,.035,.045,425,false)
      if(e.actor===observer.id&&e.type==='kill')this.burst(0,.055,.24,711,false)
      if(e.target===observer.id&&e.type==='hit')this.burst(0,.07,.12,52,false)
      if(e.type==='plant')this.burst(0,.065,.18,510,false)
      if(e.type==='defuse')this.burst(0,.068,.29,790,false)
      if(e.type==='explode')this.burst(0,.17,.45,37,true)
    }
  }
}
