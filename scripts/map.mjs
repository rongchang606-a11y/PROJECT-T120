import {mkdir,writeFile} from 'node:fs/promises'
import {depot as map} from '../src/map.js'
import {path,pathLength} from '../src/nav.js'

await mkdir('evidence',{recursive:true})
const speed=4.5
const materials={wall:'#839191',roof:'#344649',container:'#6d5f49',crate:'#a18d63'}
const blocks=map.walls.map(r=>`<g><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${materials[r.kind]}" stroke="#90a09a" stroke-width=".095"/>${r.label?`<text x="${r.x+r.w/2}" y="${r.y+r.h/2}" fill="#e0e8dd" text-anchor="middle" font-size=".65">${r.label}</text>`:''}</g>`).join('')
const circle=(p,r,fill,stroke='none')=>`<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width=".15"/>`
const route=(start,segments,color,dash='')=>{
  const points=[start]
  for(const goal of segments)points.push(...path(map,points.at(-1),goal))
  return `<polyline points="${points.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="${color}" stroke-width=".19" stroke-linejoin="round" stroke-dasharray="${dash}"/>`
}
const ctRoutes=map.defense.map((d,i)=>route(map.spawn.CT[i],[d.at],'#89e5df','.48 .28')).join('')
const tRoutes=Object.entries(map.routes).flatMap(([key,routes])=>routes.map((way,i)=>route(map.spawn.T[i],[...way,map.sites[key].pin],'#ffac72','.62 .23'))).join('')
const sites=Object.entries(map.sites).map(([id,s])=>`<g><rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="#8e674d" fill-opacity=".45" stroke="#edb689" stroke-width=".16" stroke-dasharray=".55 .32"/><text x="${s.pin.x}" y="${s.pin.y-1.2}" fill="#ffd09f" text-anchor="middle" font-weight="bold" font-size="2.6">${id}</text>${s.gates.map((p,i)=>`${circle(p,.43,'#282f30','#f1d5ab')}<text x="${p.x+.61}" y="${p.y+.19}" fill="#f5ddbd" font-size=".65">${id}${i+1}</text>`).join('')}</g>`).join('')
const labels=map.labels.map(([label,x,y])=>`<text fill="#d5dfdb" stroke="#1c2b2d" stroke-width=".11" paint-order="stroke" x="${x}" y="${y}" font-size=".78" text-anchor="middle">${label}</text>`).join('')
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="1060" viewBox="-4 -6 97 80" font-family="monospace, sans-serif"><title>物流枢纽 · 导航路径图</title>
<defs><pattern id="grid" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M4 0H0V4" stroke="#819291" stroke-opacity=".36" stroke-width=".05" fill="none"/></pattern></defs>
<rect x="-4" y="-6" width="97" height="80" fill="#141e20"/>
<text x="0" y="-2.1" font-size="2.1" font-weight="bold" fill="#f6ead9">物流枢纽 · 攻防平面图</text>
<text x="72" y="-2.2" fill="#9fafac" text-anchor="end" font-size=".78">PROJECT T120 / 72 × 64 M / V0.1</text>
<rect width="72" height="64" fill="#394649"/><rect width="72" height="64" fill="url(#grid)"/>
${blocks}${sites}${ctRoutes}${tRoutes}
${map.spawn.CT.map(p=>circle(p,.27,'#89e5df')).join('')}${map.spawn.T.map(p=>circle(p,.27,'#ffac72')).join('')}
${map.defense.map(p=>circle(p.at,.34,'#29494b','#89e5df')).join('')}${labels}
<g font-size="1.1" fill="#e4eae1"><text x="76" y="5" font-size="1.42" font-weight="bold">图例</text>
<text x="76" y="8" fill="#89e5df">● CT 出生与部署</text><text x="76" y="10.2" fill="#ffac72">● T 出生与进攻</text>
<text x="76" y="12.4" fill="#f1d5ab">○ 爆破点入口</text><text x="76" y="14.6">■ 碰撞 / 遮挡</text>
<text x="76" y="20">↑ 北</text><text x="76" y="24">4 m / 网格</text></g>
<path d="M0 67H10M0 66.6V67.4M10 66.6V67.4" stroke="#ecccaf" stroke-width=".18"/>
<text x="5" y="69" fill="#ecccaf" text-anchor="middle" font-size=".85">10 m</text></svg>`
const measurements={
  map:[map.w,map.h],preset:'B',speed,
  gates:Object.fromEntries(Object.entries(map.sites).map(([id,site])=>[id,site.gates.map((p,i)=>{
    const ct=Math.min(...map.spawn.CT.map(s=>pathLength(map,s,p)))/speed
    const t=Math.min(...map.spawn.T.map(s=>pathLength(map,s,p)))/speed
    return {gate:id+(i+1),point:p,ct:+ct.toFixed(2),t:+t.toFixed(2),ctLead:+(t-ct).toFixed(2)}
  })])),
  defense:map.defense.map((d,i)=>({side:d.site,slot:i+1,seconds:+(pathLength(map,map.spawn.CT[i],d.at)/speed).toFixed(2)})),
  rotate:{meters:+pathLength(map,map.sites.A.pin,map.sites.B.pin).toFixed(2),seconds:+(pathLength(map,map.sites.A.pin,map.sites.B.pin)/speed).toFixed(2)}
}
await Promise.all([
  writeFile('evidence/map.svg',svg),
  writeFile('evidence/map-metrics.json',JSON.stringify(measurements,null,2)+'\n')
])
console.log(JSON.stringify(measurements,null,2))
