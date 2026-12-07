import { readFile,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { depot } from '../../../../../src/map.js'
import { camera, direction, offset, visibilityPolygon } from '../../../../../src/geometry.js'
import { path } from '../../../../../src/nav.js'
import { aspectCases,stations,base } from './coordinates.mjs'

const root=resolve(process.env.T120_SPACE_EVIDENCE??'docs/research/r05/p04/p00')
const raw=JSON.parse(await readFile(root+'/data/parameters.json','utf8'))
const X=82,Y=120,U=9.8,W=1230,H=845
const mx=x=>X+x*U,my=y=>Y+y*U
const right=mx(depot.w),bottom=my(depot.h)
const palette={wall:'#29363a',roof:'#627782',container:'#a4774e',crate:'#c29e70'}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const txt=(x,y,s,opts='')=>'<text x="'+x+'" y="'+y+'" '+opts+'>'+esc(s)+'</text>'
const worldText=(x,y,s,opts='')=>txt(mx(x),my(y),s,opts)
const box=(b,opts='')=>'<rect x="'+mx(b.x)+'" y="'+my(b.y)+'" width="'+b.w*U+'" height="'+b.h*U+'" '+opts+'/>'
const segment=(a,b,opts='')=>'<line x1="'+mx(a.x)+'" y1="'+my(a.y)+'" x2="'+mx(b.x)+'" y2="'+my(b.y)+'" '+opts+'/>'
const mark=(p,r,opts='')=>'<circle cx="'+mx(p.x)+'" cy="'+my(p.y)+'" r="'+r+'" '+opts+'/>'
const line=(points,opts='')=>'<polyline points="'+points.map(p=>[mx(p.x),my(p.y)].join(',')).join(' ')+'" '+opts+'/>'
const bounds={x:0,y:0,w:depot.w,h:depot.h}
const style=`font-family="Noto Sans CJK SC, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif" fill="#20323b"`
const border='fill="none" stroke="#253d46" stroke-width="1.4"'
const fixed=(n,d=1)=>n.toFixed(d)
const title=(name,subtitle)=>txt(82,58,name,'font-size="33" font-weight="750"')+txt(82,87,subtitle,'font-size="14" fill="#556b74"')
const footer=()=>txt(82,803,'PROJECT T120 / 物流枢纽 · X 向东 / Y 向南 · 世界单位 m · 基准 '+base.slice(0,12),'font-size="12" fill="#4f656c"')
const north=()=>'<path d="M1130 83 v-31 m-7 8 7-8 7 8" fill="none" stroke="#293943" stroke-width="2"/>'+txt(1130,42,'N','text-anchor="middle" font-weight="700"')
function grid(labels=true){
  let s=box(bounds,'fill="#f0f3f2"')
  for(let x=0;x<=72;x+=4){
    s+=segment({x,y:0},{x,y:64},'stroke="'+(x%8===0?'#bcc8ca':'#d9e0e0')+'" stroke-width=".7"')
    if(labels&&x%8===0)s+=worldText(x,-1.1,x,'font-size="10" text-anchor="middle" fill="#546c76"')
  }
  for(let y=0;y<=64;y+=4){
    s+=segment({x:0,y},{x:72,y},'stroke="'+(y%8===0?'#bcc8ca':'#d9e0e0')+'" stroke-width=".7"')
    if(labels&&y%8===0)s+=worldText(-.8,y+.35,y,'font-size="10" text-anchor="end" fill="#546c76"')
  }
  return s
}
function obstacles(opacity=1,labels=true) {
  return depot.walls.map((w,i)=>box(w,'fill="'+palette[w.kind]+'" opacity="'+opacity+'" stroke="#415458" stroke-width=".75"')+
    (labels&&i>=4?worldText(w.x+w.w/2,w.y+w.h/2+.36,w.label||('C'+String(i+1).padStart(2,'0')),
      'fill="#fff" text-anchor="middle" font-size="'+(w.label?11:8)+'" font-weight="650"'):'' )).join('')
}
function sites(withDimensions=false){
  return Object.entries(depot.sites).map(([id,s])=>box(s,'fill="#ffc879" fill-opacity=".17" stroke="#ae661f" stroke-width="1.5" stroke-dasharray="5 3"')+
    mark(s.pin,9,'fill="#a75f1f" stroke="#fff3d9" stroke-width="1.5"')+
    worldText(s.pin.x,s.pin.y+.41,id,'fill="#fff6e4" text-anchor="middle" font-size="11" font-weight="700"')+
    (withDimensions?worldText(s.x+s.w/2,s.y+s.h+1.2,s.w+' × '+s.h+' m','text-anchor="middle" fill="#814213" font-weight="700" font-size="11"'):'')
  ).join('')
}
function scale(){
  let s=''
  for(let i=0;i<3;i++)s+='<rect x="'+(X+i*5*U)+'" y="767" width="'+5*U+'" height="8" fill="'+(i%2?'#fff':'#334c57')+'" stroke="#334c57"/>'
  for(let i=0;i<=3;i++)s+=txt(X+i*5*U,790,i*5+(i===3?' m':''),'text-anchor="middle" font-size="10"')
  return s
}
const sideX=825
function sidebar(group,rows,y=135){
  let s=txt(sideX,y,group,'font-size="16" font-weight="750"')
  for(const [i,row] of rows.entries()){
    const pos=y+30+i*22
    if(Array.isArray(row)){
      s+='<rect x="'+sideX+'" y="'+(pos-10)+'" width="12" height="12" rx="2" fill="'+row[0]+'"/>'
      s+=txt(sideX+22,pos,row[1],'font-size="12"')
    }else s+=txt(sideX,pos,row,'font-size="12"')
  }
  return s
}
function shell(name,subtitle,body,notes){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" '+style+'>'+
    '<rect width="100%" height="100%" fill="#fafcfb"/><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#365762"/></marker></defs>'+
    title(name,subtitle)+north()+body+box(bounds,border)+scale()+footer()+notes+'</svg>\n'
}
const legend=[['#627782','建筑屋顶（roof）'],['#29363a','围墙及结构墙（wall）'],['#a4774e','实体货柜（container）'],['#c29e70','实体箱体（crate）']]
const collision=shell('碰撞结构平面','矩形源数据投影；仅绘制阻挡实体，去掉地表装饰、阴影和战术标记',
  grid()+obstacles(),sidebar('碰撞类型',legend)+sidebar('口径',[
    '边界围墙包含在结构碰撞中。','实线为碰撞盒边缘。','每条结构的坐标和长宽见 walls.csv。','阴影、地面标线、材质与贴花均已去除。'
  ],280))
const spawnColors={CT:'#01658c',T:'#a74822'}
function spawns(){
  return Object.entries(depot.spawn).map(([side,ps])=>ps.map((a,i)=>
    mark(a,7,'fill="'+spawnColors[side]+'" stroke="#f9fdfd" stroke-width="1.3"')+
    worldText(a.x,a.y+.32,i+1,'text-anchor="middle" fill="white" font-size="8" font-weight="850"')
  ).join('')).join('')
}
function navigated(points){
  return points.flatMap((p,i)=>i?path(depot,points[i-1],p):[p])
}
let tactical=grid()+obstacles(.64)+sites()
for(const [id,lanes] of Object.entries(depot.routes)){
  const color=id==='A'?'#ac4921':'#c17b15'
  for(const [i,waypoints] of lanes.entries()){
    tactical+=line(navigated([depot.spawn.T[i?2:0],...waypoints,depot.sites[id].pin]),
      'fill="none" stroke="'+color+'" stroke-width="2.4" opacity=".86" '+(i?'stroke-dasharray="4 4"':''))
    for(const p of waypoints)tactical+=mark(p,3,'fill="'+color+'" stroke="#fcfffa"')
  }
}
for(const [i,d] of depot.defense.entries()){
  tactical+=line(navigated([depot.spawn.CT[i],d.at]),'fill="none" stroke="#007396" stroke-width="1.6" stroke-dasharray="5 3" opacity=".85"')
  tactical+=mark(d.at,4,'fill="#006887" stroke="#feffff" stroke-width="1"')
}
tactical+=spawns()
for(const [label,x,y] of depot.labels)tactical+=worldText(x,y,label,'text-anchor="middle" font-size="11" font-weight="700" paint-order="stroke fill" stroke="#f8fbf9" stroke-width="3"')
for(const [id,s] of Object.entries(depot.sites))for(const p of s.gates){
  tactical+='<rect x="'+(mx(p.x)-3)+'" y="'+(my(p.y)-3)+'" width="6" height="6" fill="#fff3d5" stroke="#9d5821" transform="rotate(45 '+mx(p.x)+' '+my(p.y)+')"/>'
}
const tacticalSvg=shell('战术标注平面','出生位 / A、B 站点 / 地图主路 / 初始防守位 / 实体掩体',
  tactical,sidebar('图例',[
    ['#01658c','CT 出生 1–5；蓝虚线到防守位'],['#a74822','T 出生 1–5；红线到 A'],['#c17b15','金线到 B；同色虚线为第二路线'],
    ['#ae661f','金框为站区，菱形为入口标记'],...legend
  ])+sidebar('路线绘制口径',[
    'T 路线来自现有路线关键点。','段与段之间走当前地图导航路径。','CT 蓝点来自 defense 定义。','标注用于辨认源数据和掩体位置。'
  ],375))
let dimensions=grid()+obstacles(.58,false)+sites(true)
dimensions+=segment({x:0,y:-2.0},{x:72,y:-2.0},'stroke="#365762" marker-start="url(#arrow)" marker-end="url(#arrow)"')
dimensions+=worldText(36,-2.38,'72 m','text-anchor="middle" font-size="14" font-weight="750"')
dimensions+=segment({x:-4.7,y:0},{x:-4.7,y:64},'stroke="#365762" marker-start="url(#arrow)" marker-end="url(#arrow)"')
dimensions+=txt(mx(-5.6),my(32),'64 m','text-anchor="middle" font-size="14" font-weight="750" transform="rotate(-90 '+mx(-5.6)+' '+my(32)+')"')
for(const s of raw.narrow){
  dimensions+=segment(...s.endpoints,'stroke="#7e2e5d" stroke-width="1.6" marker-start="url(#arrow)" marker-end="url(#arrow)"')
  dimensions+=worldText(s.x+.7,s.y-.55,s.id,'fill="#702750" paint-order="stroke fill" stroke="#fcf6fb" stroke-width="3" font-size="9" font-weight="750"')
}
const scaleSvg=shell('等比尺寸与通道截面','东西／南北同尺度；细网格 4 m，主网格 8 m；定点截面记录两侧第一个碰撞面',
  dimensions,sidebar('净宽实测（墙面至墙面）',raw.narrow.map(s=>s.id+'  '+s.name+'  '+fixed(s.widthM)+' m'))+
  sidebar('标注口径',[
    '截面宽度为本处的几何值。','角色中心走廊见原始 JSON。','站区外接矩形尺寸标于地图。','图面 1 m 对应 '+U+' 个 SVG 单位。'
  ],420))

const hues=['#316489','#ad4f2a','#7b3d9c']
const start=stations[0]
let cameras=grid()+obstacles(.42,false)+sites()
for(const [i,p] of aspectCases.entries()){
  const v=camera(start,depot,1,{aspect:p.width/p.height,followHeading:false})
  cameras+=box(v,'fill="'+hues[i]+'" fill-opacity=".025" stroke="'+hues[i]+'" stroke-width="'+(3.2-i*.4)+'" stroke-dasharray="'+['','9 5','3 5'][i]+'"')
}
const edge=stations[2]
const mobile=aspectCases[1]
const edgeView=camera(edge,depot,1,{aspect:mobile.width/mobile.height,followHeading:false})
cameras+=box(edgeView,'fill="#21876b" fill-opacity=".04" stroke="#21876b" stroke-width="2" stroke-dasharray="9 5"')
cameras+=mark(start,6,'fill="#223d4a" stroke="white" stroke-width="1.8"')+
  mark(edge,6,'fill="#21876b" stroke="white" stroke-width="1.8"')+
  worldText(start.x+1,start.y+.3,'S01 CT 出生镜头标定','font-size="12" font-weight="700" paint-order="stroke fill" stroke="#f8fbf9" stroke-width="3"')+
  worldText(edge.x+1,edge.y+.3,'S03 西侧边界夹持示例','font-size="12" font-weight="700" paint-order="stroke fill" stroke="#f8fbf9" stroke-width="3"')
const camSvg=shell('手机镜头实际矩形覆盖','0 m 朝向偏移；矩形是相机裁剪范围，120° 可见区再由方向和遮挡确定',
  cameras,sidebar('S01 出生位／构建实际视口',aspectCases.map((p,i)=>{
    const v=camera(start,depot,1,{aspect:p.width/p.height,followHeading:false})
    return [hues[i],p.id+' · '+fixed(v.w,2)+' × '+fixed(v.h,2)+' m · '+fixed(v.w*v.h,1)+' m²']
  }))+sidebar('边缘对照',[
    ['#21876b','S03 · 19.5:9 · 左边界 x = 0 m'],
    'S01 北边界均为 y = 0 m。',
    '相机跟随位置。地图边界触发夹持。',
    '角色距边界较近时，角色可偏离画幅中心。'
  ],265))
let sampleMap=grid()+obstacles(.49,false)+sites()
for(const st of stations){
  const v=camera(st,depot,1,{aspect:858/396,followHeading:false})
  if(['S03','S04','S07','S10'].includes(st.id)){
    const poly=visibilityPolygon(st,depot,120,v)
    sampleMap+='<polygon points="'+poly.map(q=>[mx(q.x),my(q.y)].join(',')).join(' ')+'" fill="#4db59a" fill-opacity=".18" stroke="#30917a" stroke-width=".9"/>'
  }
  const tip=offset(st,direction(st.angle),2.15)
  sampleMap+=segment(st,tip,'stroke="#365762" stroke-width="1.7" marker-end="url(#arrow)"')
  sampleMap+=mark(st,5.4,'fill="#164d54" stroke="#fff" stroke-width="1.1"')
  sampleMap+=worldText(st.x+.75,st.y-.55,st.id,'fill="#163b43" paint-order="stroke fill" stroke="#fff" stroke-width="3.2" font-size="10" font-weight="800"')
}
const stationSvg=shell('空间测量采样位','12 个采样点；箭头标默认朝向；着色扇形仅绘出四个站位的 19.5:9 原始可见区',
  sampleMap,sidebar('采样站位',stations.map(s=>s.id+'  '+s.name+'  ('+s.x+', '+s.y+')'))+
  sidebar('读图口径',[
    ['#4db59a','S03 / S04 / S07 / S10 的实际可见扇形'],
    '同一站位还分别采样 8 个世界朝向。',
    '具体比例、最大观察距离见原始 CSV。'
  ],450))
await Promise.all([
  ['02-collision.svg',collision],['03-tactical.svg',tacticalSvg],['04-scale.svg',scaleSvg],['05-camera.svg',camSvg],['06-stations.svg',stationSvg]
].map(([file,svg])=>writeFile(root+'/maps/'+file,svg)))
const wallCsv=['id,label,kind,x_m,y_m,width_m,height_m,area_m2',...depot.walls.map((w,i)=>
  ['C'+String(i+1).padStart(2,'0'),JSON.stringify(w.label),w.kind,w.x,w.y,w.w,w.h,(w.w*w.h).toFixed(3)].join(','))]
await writeFile(root+'/data/walls.csv',wallCsv.join('\n')+'\n')
