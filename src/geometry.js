import { corners } from './map.js'
export const TAU = 2 * Math.PI
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n))
export const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export const direction = a => ({ x: Math.cos(a), y: Math.sin(a) })
export const offset = (p, v, d) => ({ x: p.x + v.x * d, y: p.y + v.y * d })
export function unit(x, y) {
  const d = Math.hypot(x, y) || 1
  return { x: x / d, y: y / d }
}
export function random(seed) {
  let n = seed >>> 0
  return () => {
    n = (n + 0x6D2B79F5) >>> 0
    let t = Math.imul(n ^ (n >>> 15), n | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function boxRay(p, dx, dy, r, limit = Infinity, pad = 0) {
  let from = 0
  let to = limit
  for (const [start, dir, min, max] of [[p.x,dx,r.x-pad,r.x+r.w+pad],[p.y,dy,r.y-pad,r.y+r.h+pad]]) {
    if (Math.abs(dir) < 1e-10) {
      if (start < min || start > max) return Infinity
      continue
    }
    const a = (min - start) / dir
    const b = (max - start) / dir
    from = Math.max(from, Math.min(a,b))
    to = Math.min(to, Math.max(a,b))
    if (from > to) return Infinity
  }
  return from
}
export function wallRay(p, dx, dy, max, walls) {
  let near = max
  let wall = null
  for (const rect of walls) {
    const hit = boxRay(p, dx, dy, rect, near)
    if (hit < near) {
      near = hit
      wall = rect
    }
  }
  return { d: near, wall, x: p.x + dx * near, y: p.y + dy * near }
}
export function circleRay(p, d, center, radius) {
  const x = center.x - p.x
  const y = center.y - p.y
  const projection = x * d.x + y * d.y
  const discriminant = radius ** 2 - (x * x + y * y - projection * projection)
  if (discriminant < 0) return Infinity
  const entry = projection - Math.sqrt(discriminant)
  if (entry >= 0) return entry
  return projection + Math.sqrt(discriminant) >= 0 ? 0 : Infinity
}
export function clearLine(p, q, walls, padding = 0) {
  const length = dist(p,q)
  if (length < 1e-7) return true
  const dx = (q.x - p.x) / length
  const dy = (q.y - p.y) / length
  return !walls.some(r => boxRay(p, dx, dy, r, length, padding) < length - 1e-6)
}
export function free(p, radius, map) {
  if (p.x < radius || p.y < radius || p.x > map.w-radius || p.y > map.h-radius) return false
  return map.walls.every(r => {
    const dx = p.x - clamp(p.x,r.x,r.x+r.w)
    const dy = p.y - clamp(p.y,r.y,r.y+r.h)
    return dx * dx + dy * dy >= radius * radius - 1e-9
  })
}
export function slide(p, dx, dy, radius, map) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)) / (radius * .55)))
  for (let n=0; n<steps; n++) {
    const x = p.x + dx/steps
    const y = p.y + dy/steps
    if (free({x,y},radius,map)) {
      p.x=x
      p.y=y
    } else {
      if (free({x,y:p.y},radius,map)) p.x=x
      if (free({x:p.x,y},radius,map)) p.y=y
    }
  }
}
export function camera(observer, map, zoom = 1, options) {
  const aspect=options?.aspect
  const h = aspect ? Math.min(22.5/zoom,map.w/aspect,map.h) : 22.5/zoom
  const w = aspect ? h*aspect : 40/zoom
  const lead = options?.followHeading===false ? 0 : Math.min(3, h * .19)
  const head = lead ? direction(observer.angle) : {x:0,y:0}
  const minX = Math.min(w/2, map.w/2)
  const minY = Math.min(h/2, map.h/2)
  const x = clamp(observer.x + head.x * lead+(options?.offsetX??0),minX,map.w-minX)
  const y = clamp(observer.y + head.y * lead+(options?.offsetY??0),minY,map.h-minY)
  return { x:x-w/2, y:y-h/2, w, h }
}
export function onScreen(q, view) {
  return q.x >= view.x && q.x <= view.x+view.w && q.y >= view.y && q.y <= view.y+view.h
}
export function visible(p, q, map, fov, view = camera(p,map)) {
  if (!onScreen(q, view)) return false
  if (Math.abs(wrap(angle(p,q)-p.angle)) > fov*Math.PI/360 + 1e-9 && dist(p,q)>1e-7) return false
  return clearLine(p,q,map.walls)
}
export function visibilityPolygon(observer, map, fov, view) {
  const bounds = corners(view)
  const half = fov*Math.PI/360
  const samples = [-half,half]
  for (const p of [...bounds, ...map.walls.flatMap(corners)]) {
    const a = wrap(angle(observer,p)-observer.angle)
    if (Math.abs(a) > half+.0002) continue
    for (const delta of [-.0001,0,.0001]) samples.push(clamp(a+delta,-half,half))
  }
  samples.sort((a,b) => a-b)
  return [observer,...samples.map(a => {
    const ray = direction(observer.angle+a)
    const reach = Math.min(
      Math.abs(ray.x)<1e-9 ? Infinity : ((ray.x>0 ? view.x+view.w : view.x)-observer.x)/ray.x,
      Math.abs(ray.y)<1e-9 ? Infinity : ((ray.y>0 ? view.y+view.h : view.y)-observer.y)/ray.y
    )
    return wallRay(observer,ray.x,ray.y,Math.max(0,reach),map.walls)
  })]
}
