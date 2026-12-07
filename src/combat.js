import { circleRay, clamp, direction, dist, offset, unit, wallRay } from './geometry.js'

export function stock(gun) {
  return { mag:gun.mag, reserve:gun.reserve, next:0, reloadAt:0, bloom:0, last:-10, held:false }
}
export function gunOf(game, a) {
  const id = a.loadout[a.slot]
  return [game.config.guns[id],a.ammo[a.slot],id]
}
export function reload(game,a) {
  const [gun,ammo] = gunOf(game,a)
  if (ammo.reloadAt || ammo.mag >= gun.mag || !ammo.reserve) return false
  ammo.reloadAt = game.time + gun.reload
  game.emit('reload',{actor:a.id,x:a.x,y:a.y,side:a.side})
  return true
}
export function equip(a,slot) {
  if (slot === a.slot) return
  a.ammo[a.slot].reloadAt=0
  a.ammo[a.slot].held=false
  a.slot=slot
}
export function cool(game,a,dt) {
  for (const [slot,ammo] of a.ammo.entries()) {
    ammo.bloom=Math.max(0,ammo.bloom-dt*.12)
    if (!ammo.reloadAt || game.time+1e-8<ammo.reloadAt) continue
    const room=game.config.guns[a.loadout[slot]].mag-ammo.mag
    const transfer=Math.max(0,Math.min(room,ammo.reserve))
    ammo.mag+=transfer
    ammo.reserve-=transfer
    ammo.reloadAt=0
  }
}
export function shotSpread(game,a) {
  const [gun,ammo]=gunOf(game,a)
  const moving=clamp(a.move/game.config.speed,0,1)
  const leverage=gun.pellets>1 ? .78 : 1
  return (gun.spread + ammo.bloom + moving*game.config.movePenalty*leverage) * (a.focus?.52:1) * game.config.spreadScale
}
function comparePosition(a,b) {
  return a.x-b.x||a.y-b.y||a.angle-b.angle||a.id-b.id
}

function traceShot(game,a,wants,aim=a.angle) {
  const [gun,ammo,weapon]=gunOf(game,a)
  if (!wants) {
    ammo.held=false
    return
  }
  if (ammo.reloadAt) return
  if (!ammo.mag) {
    if (!ammo.held) game.emit('dry',{actor:a.id,side:a.side,x:a.x,y:a.y})
    ammo.held=true
    return
  }
  const time=game.time
  if (time+1e-8<ammo.next) return
  ammo.next=(ammo.held && ammo.next > time-.055 ? ammo.next : time)+1/gun.rate
  ammo.held=true
  ammo.mag--
  ammo.last=time
  const spread=shotSpread(game,a)
  ammo.bloom=Math.min(.17,ammo.bloom+gun.bloom*(a.focus?.72:1))
  const muzzle=offset(a,direction(aim),.64)
  a.recoil=gun.recoil
  const hits=new Map()
  const rays=[]
  for (let i=0; i<gun.pellets; i++) {
    const heading=aim+((game.rng()+game.rng())-1)*spread
    const d=direction(heading)
    const wall=wallRay(a,d.x,d.y,gun.range,game.map.walls)
    let far=wall.d
    let target=null
    for (const enemy of game.actors) {
      if (!enemy.alive || enemy.id === a.id) continue
      const hit=circleRay(a,d,enemy,.31)
      if (hit < far-1e-7 ||
          target && Math.abs(hit-far)<=1e-7 && comparePosition(enemy,target)<0) {
        far=hit
        target=enemy
      }
    }
    const end=offset(a,d,far)
    rays.push({
      x:Math.min(.64,far)*d.x+a.x,y:Math.min(.64,far)*d.y+a.y,ex:end.x,ey:end.y,wall:!!wall.wall&&!target,
      hit:!!target,target:target?.id,clearX:wall.x,clearY:wall.y
    })
    if (!target || target.side===a.side) continue
    const drop=clamp((far-gun.falloff)/(gun.range-gun.falloff),0,1)
    const damage=gun.damage*(1-drop*(1-gun.floor))
    hits.set(target,(hits.get(target)??0)+damage)
  }
  game.emit('shot',{actor:a.id,side:a.side,x:a.x,y:a.y,muzzle,aim,weapon,rays})
  return {source:a,weapon,hits}
}

export function resolveFire(game,intents) {
  // Geometry fixes the RNG assignment for eligible shots independently of actor-array order.
  intents.sort((a,b)=>comparePosition(a.actor,b.actor))
  const damageByTarget=new Map()
  for(const {actor,wants,aim} of intents){
    const shot=traceShot(game,actor,wants,aim)
    if(!shot)continue
    for(const [target,damage] of shot.hits){
      const contributions=damageByTarget.get(target)??[]
      contributions.push({source:shot.source,weapon:shot.weapon,damage})
      damageByTarget.set(target,contributions)
    }
  }
  const deaths=[]
  for(const [target,contributions] of damageByTarget){
    target.hp=Math.max(0,target.hp-contributions.reduce((total,hit)=>total+hit.damage,0))
    target.hitAt=game.time
    for(const {source,damage} of contributions){
      game.emit('hit',{actor:source.id,target:target.id,side:source.side,x:target.x,y:target.y,damage})
    }
    if(target.hp>0)continue
    contributions.sort((a,b)=>b.damage-a.damage||
      dist(a.source,target)-dist(b.source,target)||comparePosition(a.source,b.source))
    deaths.push({target,credit:contributions[0]})
  }
  for(const {target,credit} of deaths)game.kill(target,credit.source,credit.weapon)
}
export function separate(a,actors,move) {
  let x=move.x
  let y=move.y
  for (const b of actors) {
    if (!b.alive || a===b) continue
    const distance=dist(a,b)
    if (distance>.84 || distance<1e-7) continue
    const strength=(.84-distance)/.84 * .82
    x+=(a.x-b.x)/distance*strength
    y+=(a.y-b.y)/distance*strength
  }
  return Math.hypot(x,y)>1 ? unit(x,y) : {x,y}
}
