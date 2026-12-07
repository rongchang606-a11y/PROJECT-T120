import assert from 'node:assert/strict'
import { writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { depot, inside } from '../../../../../src/map.js'
import { Game, STEP } from '../../../../../src/game.js'
import { PLAYER_RADIUS, config, ttk } from '../../../../../src/config.js'
import { camera, free, angle, wrap, direction, dist, offset, wallRay, visible, visibilityPolygon } from '../../../../../src/geometry.js'
import { path } from '../../../../../src/nav.js'
import { aspectCases, base, runtimeCommit, stations, sections, combatAreas } from './coordinates.mjs'

const folder=resolve(process.env.T120_SPACE_EVIDENCE??'docs/research/r05/p04/p00')
await mkdir(folder+'/data',{recursive:true})
const cfg=config('B')
const save=(file,data)=>writeFile(folder+'/data/'+file,JSON.stringify(data,null,2)+'\n')
const deg=a=>a*Math.PI/180
const pct=(n,d)=>100*n/d
function union(rects) {
  const edges=k=>[...new Set(rects.flatMap(r=>[r[k],r[k]+r[k==='x'?'w':'h']]))].sort((a,b)=>a-b)
  const x=edges('x'),y=edges('y')
  let area=0
  for(let i=1;i<x.length;i++)for(let j=1;j<y.length;j++) {
    const point={x:(x[i]+x[i-1])/2,y:(y[j]+y[j-1])/2}
    if(rects.some(r=>inside(point,r)))area+=(x[i]-x[i-1])*(y[j]-y[j-1])
  }
  return area
}
function grid(view,step,fn) {
  const cols=Math.ceil(view.w/step),rows=Math.ceil(view.h/step)
  const dx=view.w/cols,dy=view.h/rows
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)fn({x:view.x+(i+.5)*dx,y:view.y+(j+.5)*dy})
  return {cols,rows,cellX:dx,cellY:dy,n:cols*rows,area:view.w*view.h}
}
const roof=depot.walls.filter(w=>w.kind==='roof')
const staticArea=union(depot.walls)
const whole={x:0,y:0,w:depot.w,h:depot.h}
let legalCenters=0
const fullGrid=grid(whole,.10,p=>{if(free(p,PLAYER_RADIUS,depot))legalCenters++})
const world={
  dimensions:{w:depot.w,h:depot.h,area:depot.w*depot.h},wallCount:depot.walls.length,
  allCollisionM2:staticArea,roofM2:union(roof),nonRoofOnlyM2:staticArea-union(roof),
  geometricOpenM2:whole.w*whole.h-staticArea,
  radiusWalkableApproxM2:fullGrid.area*legalCenters/fullGrid.n,playerRadius:PLAYER_RADIUS,
  movementGrid:{...fullGrid,legalCenters},collisionByKind:Object.fromEntries([...new Set(depot.walls.map(x=>x.kind))].map(k=>[k,union(depot.walls.filter(r=>r.kind===k))])),
  roofFootprints:roof,sites:Object.fromEntries(Object.entries(depot.sites).map(([id,s])=>[id,{...s,area:s.w*s.h,collisionInsideM2:union(depot.walls.map(r=>({
    x:Math.max(r.x,s.x),y:Math.max(r.y,s.y),
    w:Math.min(r.x+r.w,s.x+s.w)-Math.max(r.x,s.x),h:Math.min(r.y+r.h,s.y+s.h)-Math.max(r.y,s.y)
  })).filter(r=>r.w>0&&r.h>0))}]))
}
const sampleRows=[]
const directionRows=[]
function emptyRay(p,v,view) {
  return Math.min(Math.abs(v.x)<1e-9?Infinity:((v.x>0?view.x+view.w:view.x)-p.x)/v.x,
    Math.abs(v.y)<1e-9?Infinity:((v.y>0?view.y+view.h:view.y)-p.y)/v.y)
}
for(const profile of aspectCases)for(const s of stations){
  const view=camera(s,depot,cfg.zoom,{aspect:profile.width/profile.height,followHeading:false})
  const counts={collision:0,roof:0,walkCenters:0,inSectorOpen:0,visible:0,occluded:0,outsideSectorOpen:0}
  const sampling=grid(view,.18,p=>{
    if(free(p,PLAYER_RADIUS,depot))counts.walkCenters++
    if(depot.walls.some(r=>inside(p,r))){
      counts.collision++
      if(roof.some(r=>inside(p,r)))counts.roof++
      return
    }
    if(Math.abs(wrap(angle(s,p)-s.angle))>deg(cfg.fov/2)+1e-9){counts.outsideSectorOpen++;return}
    counts.inSectorOpen++
    if(visible(s,p,depot,cfg.fov,view))counts.visible++
    else counts.occluded++
  })
  assert.equal(counts.collision+counts.visible+counts.occluded+counts.outsideSectorOpen,sampling.n)
  assert.equal(counts.visible+counts.occluded,counts.inSectorOpen)
  const polygon=visibilityPolygon(s,depot,cfg.fov,view)
  const polygonM2=Math.abs(polygon.reduce((a,p,i)=>{
    const q=polygon[(i+1)%polygon.length]
    return a+p.x*q.y-q.x*p.y
  },0))/2
  sampleRows.push({station:s.id,profile:profile.id,facingDeg:s.degrees,x:s.x,y:s.y,view,sampling,counts,
    shares:Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,pct(n,sampling.n)])),polygonM2})
  for(let bearing=0;bearing<360;bearing+=45){
    const p={...s,angle:deg(bearing)}
    const v=direction(p.angle)
    const distance=emptyRay(p,v,view)
    const along=wallRay(p,v.x,v.y,distance,depot.walls)
    const endpoints=visibilityPolygon(p,depot,cfg.fov,view).slice(1)
    const far=endpoints.reduce((best,q)=>dist(p,q)>dist(p,best)?q:best,p)
    directionRows.push({station:s.id,profile:profile.id,bearing,
      centerNoWallM:distance,centerVisibleM:along.d,centerStoppedByWall:!!along.wall,
      fanMaxM:dist(p,far),fanFarX:far.x,fanFarY:far.y,fanFarBearingDeg:angle(p,far)*180/Math.PI})
  }
}
const narrow=sections.map(section=>{
  const v=direction(deg(section.bearing))
  const left=wallRay(section,-v.x,-v.y,100,depot.walls)
  const right=wallRay(section,v.x,v.y,100,depot.walls)
  return {...section,widthM:left.d+right.d,centerSpaceM:Math.max(0,left.d+right.d-2*PLAYER_RADIUS),
    endpoints:[{x:left.x,y:left.y},{x:right.x,y:right.y}],boundaries:[left.wall,right.wall]}
})
function runRoute(from,points) {
  if(!points.length)return {status:'unreachable'}
  const arena={...depot,id:'range',spawn:{CT:[from],T:[]}}
  const g=new Game({map:arena,settings:cfg})
  let cursor=0
  let steps=0
  let traveled=0
  while(cursor<points.length&&steps<7200){
    const p=g.player,q=points[cursor]
    const distance=dist(p,q)
    if(distance<.025){cursor++;continue}
    const heading=angle(p,q)
    const at={x:p.x,y:p.y}
    g.step({...direction(heading),angle:heading,moveScale:Math.min(1,distance/(cfg.speed*STEP))})
    traveled+=dist(at,p)
    steps++
  }
  return {status:cursor===points.length?'arrived':'timeout',seconds:steps*STEP,traveledM:traveled,
    errorM:dist(g.player,points.at(-1)),x:g.player.x,y:g.player.y}
}
const routes=[]
function measureRoute(id,name,from,to,via=[]) {
  let start=from
  const points=[]
  for(const goal of [...via,to]){
    const segment=path(depot,start,goal)
    assert.ok(segment.length&&dist(segment.at(-1),goal)<1e-5,id)
    points.push(...segment)
    start=goal
  }
  const plannedM=points.reduce((n,p,i)=>n+dist(p,i?points[i-1]:from),0)
  const sim=runRoute(from,points)
  assert.equal(sim.status,'arrived',id)
  return {id,name,from,to,via,points,plannedM,idealSeconds:plannedM/cfg.speed,sim}
}
for(const [side,points] of Object.entries(depot.spawn))for(const [index,from] of points.entries()){
  for(const target of combatAreas){
    routes.push(measureRoute(side+(index+1)+'-'+target.id,side+' '+(index+1)+' → '+target.name,from,target))
  }
}
const transfers=[]
for(const [from,to] of [['A','B'],['B','A']]){
  for(const [key,name,via] of [['grid','导航默认',[]],
    ['north','经北连接道',[{x:36,y:13.2}]],['mid','经中路',[{x:32.2,y:31.2}]]]){
    transfers.push(measureRoute(from+'-'+to+'-'+key,from+' → '+to+' '+name,depot.sites[from].pin,depot.sites[to].pin,via))
  }
}
const weapons=Object.entries(cfg.guns).map(([id,g])=>{
  const measure=(m,damage)=>({m,damagePerPellet:damage,damageAllPellets:damage*g.pellets,
    shots:Math.ceil(100/(g.pellets*damage)),ttkSec:ttk(g,100,damage)})
  return {id,...g,falloffFormula:'damage * (1 - clamp((distance - falloff)/(range-falloff),0,1)*(1-floor))',
    near:measure(g.falloff,g.damage),maximumEdge:measure(g.range,g.damage*g.floor)}
})
const csv=(name,rows,cols)=>writeFile(folder+'/data/'+name,
  cols.map(c=>c[0]).join(',')+'\n'+rows.map(row=>cols.map(([,get])=>JSON.stringify(get(row))).join(',')).join('\n')+'\n')

await Promise.all([
  save('parameters.json',{base,runtimeCommit,world,preset:cfg.preset,move:cfg.speed,focus:cfg.speed*.58,quietPC:cfg.speed*.49,
    camera:'scale 1, fixed position follow, 0 m aim offset, clamp to bounds; 22.5 m nominal height',fov:cfg.fov,
    playerRadius:PLAYER_RADIUS,hitScanRadius:.31,stepSec:STEP,weapons,visibleRadiusHardLimit:null,narrow,transfers}),
  save('space.json',{base,stepLimitM:.18,rows:sampleRows,angles:directionRows}),
  save('routes.json',{base,stepSec:STEP,unobstructedPlayer:true,routes,transfers}),
  csv('space.csv',sampleRows,[['station',r=>r.station],['profile',r=>r.profile],['heading_deg',r=>r.facingDeg],
    ['view_x',r=>r.view.x],['view_y',r=>r.view.y],['view_w',r=>r.view.w],['view_h',r=>r.view.h],
    ['n',r=>r.sampling.n],['collision_pct',r=>r.shares.collision],['roof_pct',r=>r.shares.roof],
    ['walkable_centers_pct',r=>r.shares.walkCenters],['visible_pct',r=>r.shares.visible],['wall_occlusion_pct',r=>r.shares.occluded],
    ['outside_sector_open_pct',r=>r.shares.outsideSectorOpen]]),
  csv('headings.csv',directionRows,[['station',r=>r.station],['profile',r=>r.profile],['heading_deg',r=>r.bearing],
    ['bare_edge_m',r=>r.centerNoWallM],['center_visible_m',r=>r.centerVisibleM],['fan_max_m',r=>r.fanMaxM],['blocked',r=>r.centerStoppedByWall]])
])
console.log({world:world.dimensions,collision:world.allCollisionM2,roof:world.roofM2,
  stations:stations.length,viewSamples:sampleRows.length,directionSamples:directionRows.length,routes:routes.length,transfers:transfers.length})
