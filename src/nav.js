import { clearLine, dist, free } from './geometry.js'

const CELL = .9
const MARGIN = .42
const neighbors = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]

class Heap {
  items = []
  push(entry) {
    let i = this.items.length
    this.items.push(entry)
    while (i > 0) {
      const parent = (i-1)>>1
      if (this.items[parent][0] <= entry[0]) break
      this.items[i] = this.items[parent]
      i = parent
    }
    this.items[i] = entry
  }
  pop() {
    const head = this.items[0]
    const last = this.items.pop()
    if (this.items.length) {
      let i = 0
      while (i*2+1 < this.items.length) {
        let next = i*2+1
        if (next+1 < this.items.length && this.items[next+1][0] < this.items[next][0]) next++
        if (this.items[next][0] >= last[0]) break
        this.items[i] = this.items[next]
        i = next
      }
      this.items[i] = last
    }
    return head
  }
}
const grids = new WeakMap()
function grid(map) {
  if (grids.has(map)) return grids.get(map)
  const w = Math.floor(map.w/CELL)
  const h = Math.floor(map.h/CELL)
  const positions = Array.from({length:w*h},(_,i) => ({x:(i%w+.5)*CELL,y:(Math.floor(i/w)+.5)*CELL}))
  const valid = positions.map(p => free(p,MARGIN,map))
  const links = positions.map((p,i) => {
    if (!valid[i]) return []
    const x = i%w
    const y = Math.floor(i/w)
    const result = []
    for (const [dx,dy] of neighbors) {
      if (x+dx<0 || x+dx>=w || y+dy<0 || y+dy>=h) continue
      const j = i+dx+dy*w
      if (!valid[j] || (dx && dy && (!valid[i+dx] || !valid[i+dy*w]))) continue
      result.push([j,Math.hypot(dx,dy)*CELL])
    }
    return result
  })
  const value = {w,h,valid,positions,links}
  grids.set(map,value)
  return value
}
function nearest(p, g) {
  const x = Math.floor(p.x/CELL)
  const y = Math.floor(p.y/CELL)
  let best = -1
  let delta = Infinity
  for (let iy=Math.max(y-3,0); iy<=Math.min(y+3,g.h-1); iy++) {
    for (let ix=Math.max(x-3,0); ix<=Math.min(x+3,g.w-1); ix++) {
      const i = iy*g.w+ix
      if (!g.valid[i]) continue
      const d = dist(p,g.positions[i])
      if (d<delta) {
        best=i
        delta=d
      }
    }
  }
  return best
}
export function path(map, from, to) {
  if (clearLine(from,to,map.walls,MARGIN)) return [{x:to.x,y:to.y}]
  const g = grid(map)
  const start = nearest(from,g)
  const goal = nearest(to,g)
  if (start < 0 || goal < 0) return []
  const cost = new Float32Array(g.positions.length).fill(Infinity)
  const parent = new Int32Array(g.positions.length).fill(-1)
  const closed = new Uint8Array(g.positions.length)
  const queue = new Heap()
  cost[start] = 0
  queue.push([0,start])
  while (queue.items.length) {
    const [,i] = queue.pop()
    if (closed[i]) continue
    if (i === goal) break
    closed[i]=1
    for (const [j,weight] of g.links[i]) {
      const next = cost[i]+weight
      if (next+1e-5 >= cost[j]) continue
      cost[j]=next
      parent[j]=i
      queue.push([next+dist(g.positions[j],g.positions[goal]),j])
    }
  }
  if (goal !== start && parent[goal] < 0) return []
  const raw = []
  for (let i=goal; i>=0; i=parent[i]) raw.push(g.positions[i])
  const points = raw.reverse()
  if (free(to,MARGIN,map)) points.push({x:to.x,y:to.y})
  const result = []
  let origin = from
  for (let i=0; i<points.length;) {
    let next = i
    for (let candidate=i+1; candidate<points.length; candidate++) {
      if (!clearLine(origin,points[candidate],map.walls,MARGIN)) break
      next=candidate
    }
    origin=points[next]
    result.push(origin)
    i=next+1
  }
  return result
}
export function pathLength(map, from, to) {
  const points = path(map,from,to)
  if (!points.length || dist(points.at(-1),to)>.9) return Infinity
  return points.reduce((length,p,i) => length + dist(i ? points[i-1] : from,p),0)
}
