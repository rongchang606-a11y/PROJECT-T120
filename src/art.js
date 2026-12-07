import { random } from './geometry.js'

const cache = new WeakMap()
const materials = {
  wall:{top:'#5d625e',edge:'#91978c',side:'#292f2f',dark:'#424b48'},
  roof:{top:'#323f41',edge:'#617173',side:'#202929',dark:'#273436'},
  container:{top:'#5e5541',edge:'#a39a70',side:'#36332b',dark:'#413f32'},
  crate:{top:'#666450',edge:'#aaa17a',side:'#383c33',dark:'#454939'}
}
const roofColors=['#3a494a','#364243','#464742','#343e43','#484a41']
function rounded(ctx,x,y,w,h,r) {
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
}
function outline(ctx,x,y,w,h,t,c) {
  ctx.strokeStyle=c
  ctx.lineWidth=t
  ctx.strokeRect(x,y,w,h)
}
function mark(ctx,text,x,y,size,color,align='center') {
  ctx.fillStyle=color
  ctx.textAlign=align
  ctx.textBaseline='middle'
  ctx.font='700 '+size+'px monospace'
  ctx.fillText(text,x,y)
}
function stripe(ctx,x,y,w,h,opacity) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x,y,w,h)
  ctx.clip()
  ctx.fillStyle='rgba(231,177,75,'+opacity+')'
  for (let d=-h;d<w+h;d+=.75) {
    ctx.beginPath()
    ctx.moveTo(x+d,y+h);ctx.lineTo(x+d+.25,y+h)
    ctx.lineTo(x+d+h+.25,y);ctx.lineTo(x+d+h,y);ctx.fill()
  }
  ctx.restore()
}
function block(ctx,r,order) {
  const {x,y,w,h,kind}=r
  const mat=materials[kind]??materials.roof
  const edge=kind==='wall'?.16:.24
  ctx.fillStyle='#11191b88'
  ctx.fillRect(x+.29,y+.31,w+.29,h+.37)
  ctx.fillStyle='#0f191b55'
  ctx.fillRect(x+.64,y+.58,w+.16,h+.1)
  ctx.fillStyle=mat.side
  ctx.fillRect(x,y,w,h)
  ctx.fillStyle=kind==='roof'?roofColors[order%roofColors.length]:mat.top
  ctx.fillRect(x+edge,y+edge,w-edge*2,h-edge*2)
  ctx.fillStyle=mat.edge
  ctx.fillRect(x,y,w,edge)
  ctx.fillRect(x,y,edge,h)
  outline(ctx,x+edge+.08,y+edge+.08,w-edge*2-.16,h-edge*2-.16,.054,'#0b171a77')
  if (kind==='roof') {
    ctx.fillStyle='#18262b77'
    for(let k=.82;k<w-.32;k+=1.22) ctx.fillRect(x+k,y+.29,.055,h-.58)
    for(let k=1.4;k<h-.28;k+=1.4) ctx.fillRect(x+.27,y+k,w-.54,.045)
    const panels=Math.max(1,Math.floor(w/4.2))
    for(let k=0;k<panels;k++){
      const xx=x+.9+k*(w-1.55)/panels
      if (k===panels-1 && panels>2) break
      const ww=Math.min(2.4,(w-1.55)/panels-.16)
      ctx.fillStyle='#152325aa';ctx.fillRect(xx+.13,y+.83,ww,.83)
      ctx.fillStyle='#576b6c';ctx.fillRect(xx,y+.7,ww,.8)
      ctx.fillStyle='#93a19966';ctx.fillRect(xx,y+.7,ww,.085)
      for(let g=.15;g<ww-.12;g+=.14) {ctx.fillStyle='#283a40';ctx.fillRect(xx+g,y+.86,.06,.43)}
    }
    ctx.fillStyle='#73807650'
    ctx.fillRect(x+.55,y+h-.74,w-1.1,.075)
    if (w>=9) mark(ctx,'◆  '+String(order).padStart(2,'0'),x+w-.72,y+h-1.0,.4,'#9aa6a680','right')
    if (h>=3 && w>=4) mark(ctx,r.label,x+w/2,y+h*.62,Math.min(.82,w*.11),'#9fa9a498')
    if (w>8) stripe(ctx,x+.45,y+h-.48,w-.9,.23,.48)
  } else if (kind==='container') {
    const vertical=h>w
    const length=vertical?h:w
    for(let k=.42;k<length-.32;k+=.37) {
      ctx.fillStyle='#1a22254f'
      if(vertical) ctx.fillRect(x+.28,y+k,w-.56,.078)
      else ctx.fillRect(x+k,y+.28,.078,h-.56)
      ctx.fillStyle='#b4a57333'
      if(vertical) ctx.fillRect(x+.28,y+k+.08,w-.56,.048)
      else ctx.fillRect(x+k+.08,y+.28,.05,h-.56)
    }
    if(vertical) {
      ctx.fillStyle='#343a36';ctx.fillRect(x+.2,y+h-.56,w-.4,.44)
      stripe(ctx,x+.21,y+h-.47,w-.42,.22,.65)
    } else {
      ctx.fillStyle='#373a33';ctx.fillRect(x+w-.59,y+.2,.44,h-.4)
      stripe(ctx,x+w-.55,y+.33,.27,h-.66,.53)
    }
    mark(ctx,'L-'+order,x+w*.5,y+h*.5,.43,'#cfbd8988')
  } else if(kind==='crate') {
    outline(ctx,x+.37,y+.37,w-.74,h-.74,.085,'#322e2444')
    ctx.strokeStyle='#b4ab7b50';ctx.lineWidth=.075
    ctx.beginPath();ctx.moveTo(x+.37,y+.36);ctx.lineTo(x+w-.39,y+h-.39)
    ctx.moveTo(x+w-.38,y+.37);ctx.lineTo(x+.38,y+h-.38);ctx.stroke()
    for(const xx of [x+.27,x+w-.33]) for(const yy of [y+.27,y+h-.32]){
      ctx.fillStyle='#c0b195';ctx.fillRect(xx,yy,.09,.09)
    }
  } else {
    for(let k=.35;k<w-.14;k+=1.2) {
      ctx.fillStyle='#161f2168';ctx.fillRect(x+k,y+.22,.055,h-.42)
    }
    for(let k=.39;k<h-.16;k+=1.3) {
      ctx.fillStyle='#161f2168';ctx.fillRect(x+.22,y+k,w-.42,.05)
    }
  }
}
export function bakedMap(map) {
  if (cache.has(map)) return cache.get(map)
  const canvas=document.createElement('canvas')
  const density=38
  canvas.width=map.w*density
  canvas.height=map.h*density
  const g=canvas.getContext('2d')
  g.scale(density,density)
  const base=g.createLinearGradient(0,0,map.w,map.h)
  base.addColorStop(0,'#52605b');base.addColorStop(.48,'#444c49');base.addColorStop(1,'#323d3c')
  g.fillStyle=base
  g.fillRect(0,0,map.w,map.h)
  const rng=random(82)
  for(let i=0;i<map.w*map.h*8;i++){
    const x=rng()*map.w
    const y=rng()*map.h
    g.fillStyle=i%2?'rgba(15,29,34,.10)':'rgba(182,190,149,.09)'
    g.fillRect(x,y,.025+rng()*.23,.018+rng()*.045)
  }
  for(let x=1.4;x<map.w;x+=2.4) {
    for(let y=1.4;y<map.h;y+=2.4){
      g.strokeStyle='#202b2d42'
      g.lineWidth=.032
      g.strokeRect(x,y,2.4,2.4)
      if(rng()>.73){g.fillStyle='#a5a79813';g.fillRect(x+.02,y+.02,2.36,2.36)}
    }
  }
  for(const f of map.floors){
    g.fillStyle=f.kind==='yard'?'#72857130':f.kind==='dock'?'#1c313854':'#68665842'
    g.fillRect(f.x,f.y,f.w,f.h)
    outline(g,f.x+.07,f.y+.07,f.w-.14,f.h-.14,.052,'#adac8563')
    if(f.kind==='dock') {
      stripe(g,f.x+.21,f.y+.25,.49,f.h-.5,.43)
      if(f.w>7) stripe(g,f.x+f.w-.7,f.y+.25,.49,f.h-.5,.34)
      for(let y=f.y+.5;y<f.y+f.h-.38;y+=1.05){
        g.fillStyle='#c1c3a335';g.fillRect(f.x+.84,y,f.w-1.68,.046)
      }
    } else if (f.kind==='lane') {
      g.setLineDash([.6,.66]);g.strokeStyle='#d6c28b66';g.lineWidth=.06
      g.beginPath();g.moveTo(f.x,f.y+f.h/2);g.lineTo(f.x+f.w,f.y+f.h/2);g.stroke();g.setLineDash([])
    }
  }
  for(const [id,site] of Object.entries(map.sites)){
    g.fillStyle=id==='A'?'#b47c3c26':'#8c9c5d25'
    g.fillRect(site.x,site.y,site.w,site.h)
    g.setLineDash([.34,.25])
    outline(g,site.x,site.y,site.w,site.h,.09,'#edb86c95')
    g.setLineDash([])
    for(const x of [site.x,site.x+site.w]) for(const y of [site.y,site.y+site.h]){
      const dx=x===site.x?1:-1
      const dy=y===site.y?1:-1
      g.strokeStyle='#ffd08db0';g.lineWidth=.13
      g.beginPath();g.moveTo(x,y+dy*1.08);g.lineTo(x,y);g.lineTo(x+dx*1.08,y);g.stroke()
    }
    mark(g,id,site.pin.x,site.pin.y-1.1,3,'#ebc18274')
    outline(g,site.pin.x-1.42,site.pin.y-2.48,2.84,2.84,.065,'#f3c67983')
    mark(g,'TARGET  /  '+id,site.pin.x,site.pin.y+1.15,.39,'#efbf8599')
  }
  if(map.id==='depot') {
    for (const x of [4,21.3,33.5,42.2,68]) for(const y of [3,14.2,47.3,60]){
      g.fillStyle='#151c1f88';g.fillRect(x-.3,y-.25,.66,.56)
      outline(g,x-.25,y-.2,.5,.42,.08,'#bac3ab66')
      for(let k=0;k<4;k++){g.fillStyle='#81827377';g.fillRect(x-.21+k*.118,y-.15,.045,.31)}
    }
  } else if(map.id==='range') {
    for(const x of [14,19,24,29,34,39]) {
      g.fillStyle='#e4c38966';g.fillRect(x,10,.04,5.4)
      mark(g,String(x-9),x,9.1,.42,'#dbc99ca0')
    }
  }
  map.walls.forEach((r,i)=>block(g,r,i))
  for(const [label,x,y] of map.labels) mark(g,label,x,y,.55,'#a3b0ab98')
  cache.set(map,canvas)
  return canvas
}
export function pawn(g,a,time,friend,focus) {
  const color=a.side==='CT'?'#7de1e0':'#efaa68'
  const base=a.side==='CT'?'#4c827e':'#87644c'
  const hit=time-a.hitAt<.13
  const dead=!a.alive
  const shift=dead?0:Math.sin(a.walk*9)*Math.min(a.move*.037,.14)
  g.save()
  g.translate(a.x,a.y)
  if(dead) {
    g.globalAlpha=.53
    g.rotate(a.angle+.72)
  } else {
    if(focus||friend) {
      g.strokeStyle=focus?'#eff8e6c9':color+'99'
      g.lineWidth=.046
      g.beginPath();g.arc(0,0,focus?.63:.49,0,Math.PI*2);g.stroke()
    }
    g.rotate(a.angle)
  }
  g.fillStyle='#111c21a8';g.beginPath();g.ellipse(.11,.11,.47,.39,0,0,Math.PI*2);g.fill()
  for(const side of [-1,1]) {
    g.fillStyle='#182326'
    rounded(g,-.43+shift*side,side*.23-.085,.34,.17,.055);g.fill()
    g.fillStyle='#364245'
    rounded(g,-.39+shift*side,side*.23-.052,.2,.11,.04);g.fill()
  }
  g.fillStyle=hit?'#f1d7bb':base
  rounded(g,-.31,-.34,.58,.68,.15);g.fill()
  g.strokeStyle='#19282b';g.lineWidth=.062;g.stroke()
  g.fillStyle='#25363a';rounded(g,-.31,-.245,.26,.49,.072);g.fill()
  g.fillStyle=color
  g.fillRect(-.23,-.35,.24,.08);g.fillRect(-.23,.27,.24,.08)
  g.fillStyle='#1c292c';rounded(g,.025,-.215,.36,.43,.15);g.fill()
  g.fillStyle=hit?'#fff8dd':'#969e8e';rounded(g,.068,-.168,.244,.336,.097);g.fill()
  g.fillStyle='#304148';g.fillRect(.242,-.109,.073,.218)
  if(!dead){
    const rot=a.ammo[a.slot]?.reloadAt?Math.sin(time*13)*.24:0
    g.save();g.translate(.16-(a.recoil||0),.235);g.rotate(rot)
    const id=a.loadout[a.slot]
    const length={rifle:.71,smg:.51,shotgun:.76,sniper:.92,pistol:.31}[id]
    g.fillStyle='#101b20';rounded(g,0,-.075,length,.15,.052);g.fill()
    g.fillStyle='#a3aca3';g.fillRect(length*.37,-.024,length*.58,.044)
    g.fillStyle='#4e686e';g.fillRect(.21,-.09,length*.33,.034)
    if(id==='sniper') {g.fillStyle='#1b2d33';g.fillRect(.24,-.145,.34,.092)}
    g.fillStyle='#bbc0a3';g.fillRect(.02,.008,.115,.095)
    g.restore()
  }
  g.restore()
}
