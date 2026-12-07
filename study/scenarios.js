import { Game } from '../src/game.js'
import { config } from '../src/config.js'
import { dist, angle } from '../src/geometry.js'

const box=(x,y,w,h,kind,label='')=>({x,y,w,h,kind,label})
export const ARENA={
  id:'range', name:'操作实验场', w:72,h:46, sites:{},
  walls:[
    box(0,0,72,1,'wall'),box(0,45,72,1,'wall'),box(0,1,1,44,'wall'),box(71,1,1,44,'wall'),
    box(13,11,8,9,'roof','转运仓'),box(28,13,5,6,'roof','维护间'),
    box(46,12,9,6,'roof','集运库'),box(20,28,6,4,'container'),
    box(31,28,4,8,'container'),box(50,29,8,7,'roof','设备仓'),
    box(10,33,4,3,'crate'),box(59,20,6,4,'container')
  ],
  floors:[box(3,20,66,6,'lane'),box(24,9,3.5,28,'lane'),box(38,16,7,15,'yard'),box(54,20,6,7,'dock')],
  labels:[['操作区',11,24],['观察廊',36,21],['测试线',52,24],['练习区',37,39]]
}
const at=(x,y)=>({x,y})
const target=(x,y,{start=0,end=null,speed=1.8}={})=>({from:at(x,y),start,end,speed})
const center=at(39,23)
export const SCENARIOS={
  free:{label:'01 自由移动',hint:'用左摇杆探索。松手后观察角色是否保持朝向。',spawn:at(36,23),targets:[]},
  corner:{label:'02 拐角遮挡',hint:'沿维护间南侧走，从墙角观察靶标出现。',spawn:at(25,16.5),targets:[target(36,18.5)]},
  still:{label:'03 静止靶',hint:'对准正前方靶标，一次动作完成开火。',spawn:center,targets:[target(47,23)]},
  moving:{label:'04 移动靶',hint:'跟踪在测试线往返的靶标。',spawn:center,targets:[target(47,20,{end:at(47,27)})]},
  sectors:{label:'05 多向来靶',hint:'观察不同方向。靶标按照固定时间出现。',spawn:center,targets:[target(45,23),target(40,16,{start:.85}),target(34,25,{start:1.7})]},
  turn:{label:'06 快速回身',hint:'身后有靶标。转身观察，再快速开火。',spawn:center,targets:[target(33,23)]},
  strafe:{label:'07 移动交火',hint:'保持向侧方移动，同时朝右方靶标交火。',spawn:center,targets:[target(45,23.8)]},
  retreat:{label:'08 后撤交火',hint:'左手向后撤，右手保持朝前射击。',spawn:center,targets:[target(46,23)]},
  chain:{label:'09 连续交火',hint:'依次处理同一区域内的多个靶标。',spawn:center,targets:[target(46,20),target(49,23),target(46,27)]}
}
export const SEED=120
const maps=Object.fromEntries(Object.entries(SCENARIOS).map(([key,scene])=>[key,
  {...ARENA,spawn:{CT:[scene.spawn],T:scene.targets.map(t=>t.from)}}
]))

export function targetAt(target,time){
  if(!target.end)return target.from
  const length=dist(target.from,target.end)
  const travel=(Math.max(0,time-target.start)*target.speed/length)%2
  const u=travel<=1?travel:2-travel
  return {x:target.from.x+(target.end.x-target.from.x)*u,y:target.from.y+(target.end.y-target.from.y)*u}
}

export function createScenario(key){
  const scene=SCENARIOS[key]
  const game=new Game({map:maps[key],settings:config('B'),seed:SEED})
  const waiting=game.actors.splice(1).map((actor,i)=>({actor,track:scene.targets[i]}))
  const active=[]
  return {
    game,
    step(action,dt){
      const now=game.time+dt
      while(waiting.length&&waiting[0].track.start<=now){
        const ready=waiting.shift()
        active.push(ready)
        game.actors.push(ready.actor)
      }
      const motion=active.map(({actor,track})=>{
        if(!actor.alive)return 0
        const next=targetAt(track,now)
        const distance=dist(actor,next)
        if(distance>1e-6)actor.angle=angle(actor,next)
        Object.assign(actor,next)
        return distance
      })
      game.step(action,dt)
      active.forEach(({actor},i)=>{
        if(!actor.alive)return
        actor.move=motion[i]/dt
        actor.walk+=motion[i]
      })
    }
  }
}
