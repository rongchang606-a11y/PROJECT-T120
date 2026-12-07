import { depot,point } from './map.js'

const r=(x,y,w,h,kind,label='')=>({x,y,w,h,kind,label})
const points=rows=>rows.map(([x,y])=>point(x,y))
const site=(x,y,w,h,pin,gates)=>({...r(x,y,w,h,'site'),pin:point(...pin),gates:points(gates)})
const defense=(site,x,y,lookX,lookY)=>({site,at:point(x,y),look:point(lookX,lookY)})

const near={...depot,name:'物流枢纽 · 近景',space:'A',mobileZoom:1.23}

const compact={
  id:'compact',name:'联运站 · 双庭',space:'B',mobileZoom:1.25,w:58,h:48,
  walls:[
    r(0,0,58,1,'wall'),r(0,47,58,1,'wall'),r(0,1,1,46,'wall'),r(57,1,1,46,'wall'),
    r(4,4,13,5,'roof','西值班室'),r(43,4,11,5,'roof','东值班室'),
    r(23,15,12,9,'roof','分拣核心'),
    r(18,24,4,3,'container'),r(36,24,4,3,'container'),
    r(25.5,29,7,3,'roof','设备间'),
    r(8,16,2,2,'crate'),r(14,20.7,3,1.5,'container'),
    r(43,19.6,3.15,1.6,'container'),r(49.2,15,1.8,2.4,'crate'),
    r(6,25,6,3,'container'),r(46,27,6,3,'container'),
    r(16,35,7,6,'roof','维修库'),r(35,35,7,6,'roof','转运库'),
    r(3,36,4.2,2,'container'),r(51,36,4.3,2,'container')
  ],
  sites:{
    A:site(7,12,12,11,[12.4,18.5],[[8.5,23.4],[20,19.5]]),
    B:site(39.5,12,11.5,11,[47.1,18.4],[[54,24],[38.2,19.3]])
  },
  spawn:{CT:points([[29,7],[26.6,8],[31.4,8],[24.5,6],[33.5,6]]),
    T:points([[29,44],[26.7,43.6],[31.3,43.6],[24.5,45.4],[33.5,45.4]])},
  defense:[defense('A',12.6,16.7,9,29),defense('A',20.6,18.9,19.6,23.4),
    defense('B',42,17,37.9,23.6),defense('B',51.8,20,53.6,29.6),
    defense('mid',29,13,37,28.4)],
  routes:{
    A:[points([[12.8,34],[8.6,30],[13.5,25.3],[12.1,23.2]]),
      points([[24.8,35],[24,25.9],[20.5,22.3],[16.4,19.5]])],
    B:[points([[45,34],[53.5,30.8],[52.8,25],[49,22.4]]),
      points([[33.5,34.4],[34.6,26.6],[37.5,23],[40.6,19.4]])]
  },
  labels:[['西货庭',11.3,14],['东货庭',45.1,13.1],['北联络廊',28.8,11],['西装卸道',11.2,32.5],
    ['东装卸道',48.5,33.1],['南侧集结',29,40.8]],
  floors:[r(6,11,14,13,'yard'),r(39,11,14,13,'yard'),r(20,9.5,18,4,'lane'),
    r(8,29,7,5,'dock'),r(44,31,9,4,'dock'),r(23.5,41.5,11,5,'yard')]
}

function shellWalls(room,doors){
  const {x,y,w,h,label}=room
  const t=.64
  const segments=(start,end,[gap,width])=>[[start,gap],[gap+width,end]]
  const sides=[
    ...segments(x,x+w,doors.n).map(([a,b])=>r(a,y,b-a,t,'wall')),
    ...segments(x,x+w,doors.s).map(([a,b])=>r(a,y+h-t,b-a,t,'wall')),
    ...segments(y+t,y+h-t,doors.w).map(([a,b])=>r(x,a,t,b-a,'wall')),
    ...segments(y+t,y+h-t,doors.e).map(([a,b])=>r(x+w-t,a,t,b-a,'wall'))
  ]
  return {sides,floor:r(x+t,y+t,w-2*t,h-2*t,'dock'),label:[label+'内',x+w/2,y+h/2]}
}

function indoor(){
  const openings={
    '中央仓库':{n:[29.2,3],s:[31.4,3.6],w:[20.4,3.3],e:[20.1,3.3]},
    '联运办公室':{n:[47.2,3.6],s:[44.8,3.5],w:[39,3.3],e:[39.7,3.4]},
    '货检站':{n:[35,3.6],s:[34.8,3.9],w:[51.1,1.85],e:[51,2.0]}
  }
  const rooms=depot.walls.filter(w=>openings[w.label]).map(w=>shellWalls(w,openings[w.label]))
  const sx=.96,sy=.93
  const p=q=>point(q.x*sx,q.y*sy)
  const rect=q=>({...q,...p(q),w:q.w*sx,h:q.h*sy})
  return {...depot,id:'interior',name:'物流枢纽 · 穿仓',space:'C',w:depot.w*sx,h:depot.h*sy,mobileZoom:1.21,
    walls:[...depot.walls.filter(w=>!openings[w.label]),...rooms.flatMap(room=>room.sides),
      r(28,21,2,1.3,'crate'),r(49.8,40,2.8,1.3,'container'),r(39.2,51.45,1.3,1,'crate')].map(rect),
    floors:[...depot.floors,...rooms.map(room=>room.floor)].map(rect),
    labels:[...depot.labels,...rooms.map(room=>room.label)].map(([label,x,y])=>[label,x*sx,y*sy]),
    spawn:Object.fromEntries(Object.entries(depot.spawn).map(([side,spawns])=>[side,spawns.map(p)])),
    sites:Object.fromEntries(Object.entries(depot.sites).map(([id,q])=>[id,{...rect(q),pin:p(q.pin),gates:q.gates.map(p)}])),
    defense:depot.defense.map(d=>({...d,at:p(d.at),look:p(d.look)})),
    postPlant:{
      A:points([[12.5,24.5],[21.4,22.8],[12,14.4],[21.5,26.8],[15.8,18.7]]).map(p),
      B:points([[51,18.8],[54.5,24.2],[58.5,25.8],[50.1,28],[55,21.1]]).map(p)
    },
    routes:{
      A:[depot.routes.A[0],points([[32.1,47],[32.6,31.2],[33.1,24.6],[24,22.2],[22,22.2]])].map(line=>line.map(p)),
      B:[depot.routes.B[0],points([[43,48],[47,42],[48.7,32.9],[49,26.8]])].map(line=>line.map(p))
    }
  }
}

export const SPACES=Object.freeze({base:depot,A:near,B:compact,C:indoor()})
export const SPACE_LABELS=Object.freeze({base:'现行公开基准',A:'A · 保留布局／近景',B:'B · 紧凑双庭',C:'C · 室内外贯通'})
