import { clearLine, dist } from './geometry.js'
import { inside } from './map.js'

export function newBomb(carrier) {
  return { state:carrier===null?'unplanted':'carried',carrier,position:null,site:null,operator:null,progress:0,deadline:null }
}
export function planted(bomb) {
  return bomb.state === 'planted' || bomb.state === 'defusing'
}
export function siteAt(map, actor) {
  return Object.keys(map.sites).find(id=>inside(actor,map.sites[id])) ?? null
}
export function canInteract(map, bomb, actor) {
  if (!actor?.alive) return null
  if (actor.side==='T' && bomb.state==='dropped' && dist(actor,bomb.position)<=1.4 && clearLine(actor,bomb.position,map.walls)) return 'pickup'
  if (actor.side==='T' && bomb.carrier===actor.id && siteAt(map,actor)) return 'plant'
  if (actor.side==='CT' && planted(bomb) && dist(actor,bomb.position)<=1.55 && clearLine(actor,bomb.position,map.walls)) return 'defuse'
  return null
}
export function dropBomb(game, actor) {
  const b=game.bomb
  if (b.carrier!==actor.id) return
  Object.assign(b,{state:'dropped',carrier:null,operator:null,progress:0, position:{x:actor.x,y:actor.y}})
  game.emit('drop',{actor:actor.id,side:actor.side,...b.position})
}
export function updateBomb(game,actions,dt) {
  const b=game.bomb
  const now=game.time
  const limits=game.config.limits
  const eligible=game.actors.filter(a=>actions[a.id]?.interact && canInteract(game.map,b,a))
  const operator=eligible.find(a=>a.id===b.operator) ?? eligible[0]
  const type=operator && canInteract(game.map,b,operator)
  const stationary=operator && operator.move<=.55
  if (!operator || !type || (!stationary && type!=='pickup')) {
    if (b.state==='planting') b.state='carried'
    if (b.state==='defusing') b.state='planted'
    b.progress=0
    b.operator=null
    return
  }
  if (type==='pickup') {
    Object.assign(b,{state:'carried',carrier:operator.id,position:null,operator:null,progress:0})
    game.emit('pickup',{actor:operator.id,side:'T',x:operator.x,y:operator.y})
    return
  }
  if (b.operator!==operator.id) b.progress=0
  b.operator=operator.id
  b.progress+=dt
  b.state=type==='plant'?'planting':'defusing'
  if (type==='plant' && b.progress+1e-7>=limits.plant && now<=game.roundDeadline+1e-7) {
    const site=siteAt(game.map,operator)
    Object.assign(b,{state:'planted',site,carrier:null,operator:null,progress:0,position:{x:operator.x,y:operator.y},deadline:now+limits.fuse})
    game.emit('plant',{actor:operator.id,side:'T',site,...b.position})
  }
  if (type==='defuse' && b.progress+1e-7>=limits.defuse && now<=b.deadline+1e-7) {
    Object.assign(b,{state:'defused',operator:null})
    game.emit('defuse',{actor:operator.id,side:'CT',site:b.site,...b.position})
  }
}
export function roundResult(game) {
  const b=game.bomb
  const ct=game.actors.some(a=>a.alive&&a.side==='CT')
  const t=game.actors.some(a=>a.alive&&a.side==='T')
  if (b.state==='defused') return ['CT','defused']
  if (planted(b)) {
    if (game.time+1e-7>=b.deadline) {
      b.state='exploded'
      game.emit('explode',{side:'T',site:b.site,...b.position})
      return ['T','exploded']
    }
    if (!ct) return ['T','elimination_planted']
    return null
  }
  if (!t) return ['CT','elimination']
  if (!ct) return ['T','elimination']
  if (game.time+1e-7>=game.roundDeadline) return ['CT','time']
  return null
}
