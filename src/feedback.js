export const PROFILES=Object.freeze({
  pistol:{trace:'#ffd59d',life:.073,flash:.43,noise:.082,body:.071,hz:147},
  smg:{trace:'#ffdeaa',life:.064,flash:.40,noise:.061,body:.057,hz:192},
  rifle:{trace:'#ffe3b2',life:.096,flash:.62,noise:.125,body:.102,hz:98},
  shotgun:{trace:'#ffc88a',life:.079,flash:.76,noise:.146,body:.14,hz:65},
  sniper:{trace:'#f6f0d8',life:.114,flash:.67,noise:.119,body:.16,hz:49}
})

export function feedbackSignals(game,actor,canSee){
  const result={hit:null,kill:null,hurt:null}
  for(let i=game.events.length-1;i>=0;i--){
    const e=game.events[i]
    const age=game.time-e.t
    if(age>.31)break
    if(e.type==='hit'&&e.target===actor.id&&result.hurt===null&&age<.19)result.hurt=age
    if(e.actor!==actor.id||!['hit','kill'].includes(e.type)||!canSee(e))continue
    if(e.type==='hit'&&age<.135&&result.hit===null)result.hit=age
    if(e.type==='kill'&&result.kill===null)result.kill=age
  }
  return result
}

export function drawFeedback(g,signals,aim,scale,w,h){
  if(aim&&(signals.hit!==null||signals.kill!==null)){
    const kill=signals.kill!==null
    const life=kill?.31:.135
    const age=kill?signals.kill:signals.hit
    g.save()
    g.globalAlpha=(1-age/life)*.88
    g.strokeStyle=kill?'#9ee6d0':'#ffd09a'
    g.lineWidth=1.35/scale
    const inner=kill?.28:.21
    const outer=kill?.45:.34
    g.beginPath()
    for(const x of [-1,1])for(const y of [-1,1]){
      g.moveTo(aim.x+x*inner,aim.y+y*inner)
      g.lineTo(aim.x+x*outer,aim.y+y*outer)
    }
    g.stroke()
    g.restore()
  }
  if(signals.hurt!==null){
    g.save()
    g.setTransform(1,0,0,1,0,0)
    g.strokeStyle='#ffae90'
    g.globalAlpha=.47*(1-signals.hurt/.19)
    g.lineWidth=Math.max(1.5,w*.0016)
    const inset=Math.max(5,h*.019)
    const len=Math.min(w,h)*.041
    g.beginPath()
    for(const x of [-1,1])for(const y of [-1,1]){
      const a=x===1?inset:w-inset,b=y===1?inset:h-inset
      g.moveTo(a,b+y*len)
      g.lineTo(a,b)
      g.lineTo(a+x*len,b)
    }
    g.stroke()
    g.restore()
  }
}
