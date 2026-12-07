import { angle, camera, clamp, clearLine, direction, dist, free, offset, unit, visible, wrap } from './geometry.js'
import { gunOf } from './combat.js'
import { currentContact, observe, soundBearing, tracks } from './intel.js'
import { canInteract, planted } from './objective.js'
import { path,pathLength } from './nav.js'
import { trailSpacing } from './tactical-play.js'

export function newTactics(game) {
  const a = game.rng()<.5?'A':'B'
  return { T:{site:a,initialSite:a,stage:'集结',epoch:0}, CT:{stage:'分区防守',site:null}, next:game.time, heardBomb:null }
}
const rings = [[-3.4,-2.1],[3.4,-2.3],[-2.4,2.8],[3,2.6],[0,-4.2]]
const shifts = [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]
const nonHuman = (game,a) => game.bots||a.id!==0
function roleCandidate(game,side,where) {
  const options=game.actors.filter(a=>a.alive&&a.side===side&&nonHuman(game,a))
  if(!game.teamProfile?.path)return options.sort((a,b)=>dist(a,where)-dist(b,where))[0]?.id
  const routes=options.map(a=>({id:a.id,walk:pathLength(game.map,a,where)}))
  return routes.sort((a,b)=>a.walk-b.walk||a.id-b.id)[0]?.id
}
function siteFor(game,p) {
  return dist(p,game.map.sites.A.pin)<dist(p,game.map.sites.B.pin)?'A':'B'
}
function formation(game,center,index,scale=1) {
  const r=rings[index%rings.length]
  const p={x:center.x+r[0]*scale,y:center.y+r[1]*scale}
  return free(p,.43,game.map)?p:center
}
export function teamTick(game) {
  const now=game.time
  const tactics=game.tactics
  if (now<tactics.next) return
  tactics.next=now+.42
  const ct=tactics.CT
  const t=tactics.T
  const elapsed=now-game.roundStart
  const command=now-(game.command?.at??-100)<18?game.command:null
  const call=command && (command.key==='A'||command.key==='B')?command:null
  const tCall=call?.team===game.teamFor('T')?call.key:null
  if (!planted(game.bomb)) {
    const ctSight=tracks(game,'CT')
    const a=ctSight.filter(p=>siteFor(game,p)==='A').length
    const b=ctSight.length-a
    ct.site=Math.max(a,b)>=2?(a>=b?'A':'B'):null
    ct.stage=ct.site?'集结支援':'分区防守'
    const rival=tracks(game,'T').filter(p=>siteFor(game,p)===t.site)
    const rotate=elapsed>24&&elapsed<60&&t.epoch===0&&rival.length>=3&&game.bomb.state==='carried'
    if ((tCall && tCall!==t.site)||(!tCall&&rotate)) {
      t.site=tCall??(t.site==='A'?'B':'A')
      t.epoch++
    }
    t.stage=game.bomb.state==='dropped'?'回收装置':elapsed<6.4?'集结':'协同推进'
    if (game.bomb.state==='dropped') {
      if (!game.actors[t.collector]?.alive || t.drop!==game.bomb.position) {
        t.collector=roleCandidate(game,'T',game.bomb.position)
        t.drop=game.bomb.position
      }
    } else {
      t.drop=null
      t.collector=null
    }
    return
  }
  t.stage='守护装置'
  ct.stage='组织回防'
  ct.site=game.bomb.site
  const pin=tactics.heardBomb??game.map.sites[ct.site].pin
  if (!game.actors[ct.defuser]?.alive) ct.defuser=roleCandidate(game,'CT',pin)
}
function cover(game,a,threat) {
  let best=null
  let score=Infinity
  for (const [dx,dy] of shifts) {
    const p={x:a.x+dx*2.1,y:a.y+dy*2.1}
    if (!free(p,.45,game.map)||!clearLine(a,p,game.map.walls,.32)) continue
    const screened=!clearLine(p,threat,game.map.walls)
    const n=dist(p,a)+(screened?0:4)+dist(p,threat)*.08
    if (n<score) {
      best=p
      score=n
    }
  }
  return best
}
function aimTo(a,want,dt,speed) {
  return wrap(a.angle+clamp(wrap(want-a.angle),-dt*speed,dt*speed))
}
function goto(game,a,goal,dt,mode,look=null) {
  const b=a.bot
  if (!goal) return {angle:a.angle}
  if (!b.goal||dist(b.goal,goal)>.7||game.time>=b.pathAt) {
    b.goal={x:goal.x,y:goal.y}
    b.path=path(game.map,a,goal)
    b.pathAt=game.time+1.2+game.rng()*.44
  }
  while (b.path.length && dist(a,b.path[0]) < .44) b.path.shift()
  b.mode=mode
  const next=b.path[0]
  if (!next || dist(a,goal)<.52) {
    b.stuckAt=game.time
    const base=look?angle(a,look):b.guardAngle??a.angle
    b.guardAngle=base
    return {angle:aimTo(a,base+Math.sin(game.time*1.7+a.id)*.55,dt,3.8)}
  }
  let movement=unit(next.x-a.x,next.y-a.y)
  if (!b.stuckFrom || dist(b.stuckFrom,a)>.45) {
    b.stuckFrom={x:a.x,y:a.y}
    b.stuckAt=game.time
    b.breakUntil=0
  }
  if (game.time-(b.stuckAt??game.time)>2.25) {
    b.stuckAt=game.time
    b.pathAt=game.time+.25
    b.breakUntil=game.time+.28
    b.breakSign=game.rng()<.5?-1:1
    game.stalls++
    game.emit('reroute',{actor:a.id,side:a.side,x:a.x,y:a.y,mode})
  }
  if (b.breakUntil>game.time) movement=unit(movement.x-movement.y*b.breakSign,movement.y+movement.x*b.breakSign)
  const facing=look ? angle(a,look) : angle(a,next)
  b.guardAngle=facing
  const spacing=game.teamProfile?.spacing
  const moveScale=spacing===true||spacing===a.side?trailSpacing(game,a,movement):undefined
  return {...movement,moveScale,angle:aimTo(a,facing,dt,5.0)}
}
function destination(game,a) {
  const {bomb,tactics,map}=game
  const turn=game.time-game.roundStart
  const b=a.bot
  const call=game.command?.team===a.team && game.time-game.command.at<18?game.command:null
  if (planted(bomb)) {
    const pin=map.sites[bomb.site].pin
    if (a.side==='T') {
      const reserved=game.teamProfile?.cover?map.postPlant?.[bomb.site]?.[a.index]:undefined
      const post=reserved??formation(game,bomb.position,a.index)
      const entrance=map.sites[bomb.site].gates[a.index%map.sites[bomb.site].gates.length]
      if(call && dist(call,bomb.position)<8) {
        if(call.key==='hold'&&dist(a,bomb.position)<8){
          if(b.plantedHold!==call.at){b.plantedHold=call.at;b.plantedAnchor={x:a.x,y:a.y}}
          return {goal:b.plantedAnchor,look:entrance,mode:'指令坚守装置'}
        }
        if(call.key==='group'||call.key==='follow'&&dist(game.player,bomb.position)<8) {
          const anchor=call.key==='follow'?game.player:call
          return {goal:formation(game,anchor,a.index,.55),look:entrance,mode:'集结掩护装置'}
        }
        if(call.key==='retreat'){
          const fallback=offset(bomb.position,direction(angle(entrance,bomb.position)),4)
          if(free(fallback,.43,map))return {goal:formation(game,fallback,a.index,.61),look:entrance,mode:'撤至装置内侧'}
        }
      }
      return {goal:post,look:entrance,mode:reserved?'分区守点':'装置掩护'}
    }
    if (dist(a,bomb.position)<10 && visible(a,bomb.position,map,game.config.fov,camera(a,map,game.config.zoom))) {
      tactics.heardBomb={...bomb.position}
    }
    if (tactics.CT.defuser===a.id) {
      const site=map.sites[bomb.site]
      if (!tactics.heardBomb && (dist(a,pin)<1.25 || b.search) && game.time>(b.searchAt??0)) {
        b.search=(b.search??0)+1
        b.searchAt=game.time+2.2
      }
      const search=b.search?formation(game,pin,b.search,.87):pin
      return {goal:tactics.heardBomb??search,look:tactics.heardBomb??site.gates[a.index%site.gates.length],mode:'回防拆除'}
    }
    return {goal:formation(game,pin,a.index,1.12),look:map.sites[bomb.site].gates[a.index%map.sites[bomb.site].gates.length],mode:'回防掩护'}
  }
  if (a.side==='T' && bomb.state==='dropped' && tactics.T.collector===a.id) return {goal:bomb.position,mode:'回收装置'}
  if (a.side==='T' && bomb.carrier===a.id && turn>70) return {goal:map.sites[tactics.T.site].pin,mode:'抢时安装'}
  if (call) {
    const p=game.player
    const anchor={x:call.x,y:call.y}
    const label=call.key
    if (label==='follow' && p.alive) return {goal:formation(game,p,a.index,.64),look:offset(p,direction(p.angle),5),mode:'跟随玩家'}
    if (label==='retreat') return {goal:a.spawn,look:anchor,mode:'撤回出生区'}
    if (label==='hold'||label==='group') {
      if (b.commandAt!==call.at) {
        b.commandAt=call.at
        b.anchor={x:a.x,y:a.y}
      }
      if (a.side!=='T'||bomb.carrier!==a.id||game.time-call.at<7) {
        return {goal:label==='hold'?b.anchor:formation(game,anchor,a.index,.56),look:label==='hold'?null:map.sites[tactics.T.site].pin,mode:label==='hold'?'原地坚守':'向玩家集合'}
      }
    }
    if (a.side==='CT' && (label==='A'||label==='B')) {
      const site=map.sites[label]
      return {goal:formation(game,site.pin,a.index,1.2),look:site.gates[a.index%site.gates.length],mode:'指令支援'}
    }
  }
  const intel=tracks(game,a.side).sort((a,b)=>b.at-a.at)
  const recent=intel.find(p=>dist(a,p)<13 && game.time-p.at> .18)
  if (recent && dist(a,recent)>1.25 && dist(a,recent)<8 && (a.index===4 || a.side==='T'&&bomb.carrier!==a.id)) {
    return {goal:recent,mode:'搜索敌情'}
  }
  if (a.side==='CT') {
    const post=map.defense[a.index]
    const id=tactics.CT.site
    if (id && post.site!==id && [1,4].includes(a.index)) {
      const site=map.sites[id]
      return {goal:formation(game,site.pin,a.index,1.4),look:site.gates[0],mode:'情报支援'}
    }
    return {goal:post.at,look:post.look,mode:'分区防守'}
  }
  const plan=tactics.T
  const slot=a.index===2||a.index===4?1:0
  const lane=game.teamProfile?.alternate&&game.round%2===0?1-slot:slot
  const route=map.routes[plan.site][lane]
  if (b.epoch!==plan.epoch) {
    b.epoch=plan.epoch
    b.waypoint=plan.epoch?route.length-1:0
  }
  let goal=route[b.waypoint]
  if (goal) {
    const spread=formation(game,goal,a.index,.25)
    if (dist(a,spread)<1.15 && (b.waypoint!==0||turn>=6.4)) b.waypoint++
    else return {goal:spread,look:dist(a,spread)<1.3?route[b.waypoint+1]:null,mode:b.waypoint===0?'路线集结':'协同推进'}
    goal=route[b.waypoint]
    if (goal) return {goal:formation(game,goal,a.index,.25),mode:'协同推进'}
  }
  const pin=map.sites[plan.site].pin
  return {goal:bomb.carrier===a.id?pin:formation(game,pin,a.index),look:map.sites[plan.site].gates[a.index%map.sites[plan.site].gates.length],mode:bomb.carrier===a.id?'寻找安装位置':'进入爆破区'}
}
export function botAction(game,a,dt) {
  const b=a.bot
  const now=game.time
  const difficulty=game.config.aiDifficulty
  if (now>=b.nextSense) {
    b.nextSense=now+.075+a.index*.007
    const contacts=observe(game,a).sort((p,q)=>dist(a,p)-dist(a,q))
    const choice=contacts.find(p=>p.id===b.target?.id)??contacts[0]
    if (choice) {
      if (game.firstContact===null) game.firstContact=+(now-game.roundStart).toFixed(3)
      if (b.target?.id!==choice.id || !b.hasSight) b.reactAt=now+game.config.aiReaction*(.85+game.rng()*.34)/difficulty
      b.target=choice
      b.hasSight=true
    } else b.hasSight=false
    for (let i=game.events.length-1;i>=0;i--) {
      const e=game.events[i]
      if (e.t<now-.24 || e.t<=(b.heard?.at??-1)) break
      if (!['step','shot'].includes(e.type)) continue
      const heard=soundBearing(game,a,e)
      if (heard) { b.heard=heard; break }
    }
  }
  const [gun,ammo]=gunOf(game,a)
  const interact=canInteract(game.map,game.bomb,a)
  const threat=b.hasSight&&b.target&&visible(a,b.target,game.map,game.config.fov,camera(a,game.map,game.config.zoom))
  if (interact && (interact==='pickup'||!threat||game.bomb.operator===a.id||
    interact==='defuse'&&game.bomb.deadline-now<game.config.limits.defuse+2||interact==='plant'&&game.roundDeadline-now<5)) {
    if (interact==='defuse' && game.bomb.operator!==null && game.bomb.operator!==a.id) {
      const objective=destination(game,a)
      const hold=formation(game,game.bomb.position,a.index,.85)
      return goto(game,a,hold,dt,'保护拆除',objective.look)
    }
    b.mode={pickup:'拾取装置',plant:'安装装置',defuse:'拆除装置'}[interact]
    b.stuckAt=now
    return {interact:true,angle:b.target?aimTo(a,angle(a,b.target),dt,4):a.angle}
  }
  if (threat && now>=b.reactAt) {
    b.stuckAt=now
    const want=angle(a,b.target)
    const bearing=aimTo(a,want,dt,5.4*difficulty)
    const distance=dist(a,b.target)
    const confirmed=currentContact(game,a,b.target.id)
    if (ammo.reloadAt || !ammo.mag) {
      if (!ammo.reloadAt && !ammo.reserve && a.slot===0) return {slot:1,angle:bearing}
      b.cover=now<(b.coverUntil??0)?b.cover:cover(game,a,b.target)
      if (now>=(b.coverUntil??0)) b.coverUntil=now+.65
      const toward=b.cover?unit(b.cover.x-a.x,b.cover.y-a.y):direction(bearing+Math.PI)
      b.mode='掩体换弹'
      return {...toward,angle:bearing,reload:true}
    }
    const friend=game.actors.some(m=>m!==a&&m.alive&&m.side===a.side&&dist(a,m)<distance&&Math.abs(wrap(angle(a,m)-want))<.11)
    const approach=distance>gun.range*.74
    const dodge=friend||(a.hitAt>now-.19 && a.index%2===1)
    const move=approach?direction(bearing):dodge?direction(bearing+(a.index%2===0?1:-1)*Math.PI/2):{}
    b.mode=approach?'切入射程':dodge?'调整枪线':'压制交火'
    const shotAngle=bearing+(game.rng()-.5)*(.115+distance*.002)/difficulty
    return {...move,angle:bearing,shotAngle,focus:!approach&&!dodge,fire:!!confirmed&&!friend&&Math.abs(wrap(want-bearing))<.12&&distance<gun.range}
  }
  if (threat) {
    b.stuckAt=now
    b.mode='识别目标'
    return {angle:aimTo(a,angle(a,b.target),dt,4.8)}
  }
  const task=destination(game,a)
  const heard=b.heard
  const action=goto(game,a,task.goal,dt,task.mode,task.look)
  if (heard && now-heard.at<.55 && (!action.x||heard.type==='shot')) {
    action.angle=aimTo(a,heard.bearing,dt,4.8)
  } else if (b.target && now-b.target.at<1.3 && !action.x) {
    action.angle=aimTo(a,angle(a,b.target),dt,4.8)
  }
  if (!ammo.mag&& !ammo.reserve && a.slot===0) action.slot=1
  if (ammo.mag<gun.mag*.43&&ammo.reserve>0) action.reload=true
  return action
}
