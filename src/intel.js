import { angle, camera, clamp, clearLine, dist, visible, wrap } from './geometry.js'

export function currentContact(game,observer,id,view=camera(observer,game.map,game.config.zoom)){
  const target=game.actors[id]
  if(!target?.alive||target.side===observer.side||!visible(observer,target,game.map,game.config.fov,view))return null
  return {id:target.id,x:target.x,y:target.y,at:game.time,by:observer.id}
}
export function observe(game, actor, view = camera(actor,game.map,game.config.zoom)) {
  const seen = []
  for (const enemy of game.actors) {
    const snapshot=currentContact(game,actor,enemy.id,view)
    if(!snapshot)continue
    game.intel[actor.side].set(enemy.id,snapshot)
    seen.push(snapshot)
  }
  return seen
}
export function tracks(game, side) {
  return [...game.intel[side].values()].filter(p => game.time-p.at <= game.config.limits.intel)
}
export function soundBearing(game, listener, event) {
  if (event.side === listener.side || !listener.alive) return null
  const occluded = !clearLine(listener,event,game.map.walls)
  const distance = dist(listener,event)
  const reach = event.type === 'shot' ? 30 : (event.quiet ? 3.2 : 9)
  if (distance > reach * (occluded ? .6 : 1)) return null
  const sector = Math.PI/4
  const bearing = wrap(Math.round(angle(listener,event)/sector)*sector)
  return { bearing, gain:clamp(1-distance/reach,.12,1)*(occluded?.44:1), at:event.t, type:event.type }
}
