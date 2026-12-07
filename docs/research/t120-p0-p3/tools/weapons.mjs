import { writeFile } from 'node:fs/promises'
import { Game,STEP } from '../../../../src/game.js'
import { config } from '../../../../src/config.js'
import { range } from '../../../../src/map.js'

const seeds=[17,42,73,120,122,131,177,227]
const distances=[2.4,11,23,35,49]
const rows=[]
for(const [id] of Object.entries(config('B').guns)){
  for(const m of distances)for(const seed of seeds){
    const map={...range,w:72,h:26,walls:[],spawn:{CT:[{x:7,y:13}],T:[{x:7+m,y:13}]}}
    const g=new Game({map,seed,weapon:id})
    const opponent=g.actors[1]
    let ticks=0
    while(opponent.alive&&ticks<600){
      const empty=!g.player.ammo[0].mag
      g.step({angle:0,fire:!empty,reload:empty},STEP)
      ticks++
    }
    const shots=g.events.filter(e=>e.type==='shot'&&e.actor===0)
    const hits=g.events.filter(e=>e.type==='hit'&&e.actor===0)
    const kill=g.events.find(e=>e.type==='kill'&&e.actor===0)
    rows.push({weapon:id,distanceM:m,seed,totalShots:shots.length,hits:hits.length,firstDamage:hits[0]?.damage??0,
      totalDamage:hits.reduce((s,e)=>s+e.damage,0),killSeconds:kill?kill.t-shots[0].t:null})
  }
}
const summary=[]
for(const weapon of Object.keys(config('B').guns))for(const distanceM of distances){
  const batch=rows.filter(r=>r.weapon===weapon&&r.distanceM===distanceM)
  const kills=batch.filter(r=>r.killSeconds!==null)
  summary.push({weapon,distanceM,kills:kills.length,meanKillSeconds:kills.length?kills.reduce((s,r)=>s+r.killSeconds,0)/kills.length:null,
    meanFirstDamage:batch.reduce((s,r)=>s+r.firstDamage,0)/batch.length})
}
await writeFile('docs/research/t120-p0-p3/data/weapons.json',JSON.stringify({preset:'B',step:STEP,seeds,distances,summary,rows})+'\n')
console.table(summary)
