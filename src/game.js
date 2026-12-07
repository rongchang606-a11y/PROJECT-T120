import { config, PLAYER_RADIUS } from './config.js'
import { depot } from './map.js'
import { angle, camera, clamp, direction, dist, offset, random, slide, unit } from './geometry.js'
import { cool, equip, reload, resolveFire, separate, stock } from './combat.js'
import { canInteract, dropBomb, newBomb, planted, roundResult, updateBomb } from './objective.js'
import { observe } from './intel.js'
import { botAction, newTactics, teamTick } from './ai.js'
import { TACTIC_PROFILES } from './tactical-play.js'

export const STEP = 1/60
export const CALLS = { A:'前往 A 点',B:'前往 B 点',group:'集合',hold:'坚守',follow:'跟随我',retreat:'撤退' }
const names = [['01','翼盾','回声','北辰','雷达'],['01','黑砂','烬火','裂谷','隼']]
const weapons = ['rifle','smg','rifle','shotgun','sniper']

export class Game {
  constructor({preset='B',settings,side='CT',weapon='rifle',seed=120,bots=false,map=depot,researchTactics=false}={}) {
    this.config=settings ?? config(preset)
    this.map=map
    this.seed=seed
    this.rng=random(seed)
    this.side=side
    this.weapon=weapon
    this.bots=bots
    this.researchTactics=researchTactics===true?'full':researchTactics
    this.teamProfile=Object.hasOwn(TACTIC_PROFILES,this.researchTactics)?TACTIC_PROFILES[this.researchTactics]:null
    this.time=0
    this.round=1
    this.scores=[0,0]
    this.history=[]
    this.events=[]
    this.eventNumber=0
    this.stats=names.flat().map(name=>({name,kills:0,deaths:0}))
    this.spawnRound()
  }
  sideFor(team) {
    const original=team===0?this.side:(this.side==='CT'?'T':'CT')
    return this.round<=this.config.limits.swap ? original : (original==='CT'?'T':'CT')
  }
  teamFor(side) { return this.sideFor(0)===side ? 0 : 1 }
  get player() { return this.actors[0] }
  emit(type,data={}) {
    this.events.push({n:++this.eventNumber,t:this.time,type,...data})
    if (this.events.length>512) this.events.splice(0,128)
  }
  spawnRound() {
    const range=this.map.id==='range'
    this.phase=range?'live':'prep'
    this.phaseEnd=this.time+this.config.limits.prep
    this.roundStart=this.time
    this.roundDeadline=this.time+this.config.limits.round
    this.intel={CT:new Map(),T:new Map()}
    this.actors=[]
    this.aimSample=null
    this.command=null
    this.result=null
    const count=range?1:5
    for (const team of [0,1]) {
      const side=this.sideFor(team)
      const slots=range?this.map.spawn[side].length:count
      for(let index=0;index<slots;index++){
        const id=range?this.actors.length:team*5+index
        const loadout=[id===0?this.weapon:weapons[index],'pistol']
        const start=this.map.spawn[side][index]
        this.actors.push({
          id,team,index,side, name:id===0?'你':names[team][index] ?? '靶标', ...start, spawn:{...start}, alive:true,hp:100, angle:side==='T'?-Math.PI/2:(range?0:Math.PI/2),
          slot:0,loadout,ammo:loadout.map(key=>stock(this.config.guns[key])),move:0,focus:false,lastStep:this.time, recoil:0,
          hitAt:-10,deadAt:-10,walk:0,bot:{mode:'部署',path:[],pathAt:0, sensed:[], target:null, nextSense:0}
        })
      }
    }
    this.initialCarrier=range?null:this.actors.find(a=>a.side==='T'&&a.index===1).id
    this.bomb=newBomb(null)
    this.tactics=range?null:newTactics(this)
    this.firstContact=null
    this.plantSite=null
    this.stalls=0
    this.alerted=false
    this.emit('round',{round:this.round,side:this.player.side})
  }
  setWeapon(key) {
    if (!(key in this.config.guns) || key==='pistol') return
    this.weapon=key
    if (this.phase!=='prep' && this.map.id!=='range') return
    this.player.loadout[0]=key
    this.player.ammo[0]=stock(this.config.guns[key])
  }
  issue(key) {
    if(this.map.id==='range'|| !this.player.alive || !['prep','live'].includes(this.phase) || !(key in CALLS)) return false
    const a=this.player
    this.command={key,team:a.team,at:this.time,x:a.x,y:a.y}
    this.emit('command',{key,side:a.side,actor:a.id})
    return true
  }
  kill(a,by,weapon) {
    if (!a.alive) return
    a.alive=false
    a.deadAt=this.time
    a.move=0
    this.stats[a.id].deaths++
    this.stats[by.id].kills++
    dropBomb(this,a)
    this.emit('kill',{actor:by.id,target:a.id,side:by.side,weapon,x:a.x,y:a.y})
  }
  finish(side,reason) {
    const team=this.teamFor(side)
    this.scores[team]++
    this.result={seed:this.seed,preset:this.config.preset,round:this.round,winner:side,team,reason,
      duration:+(this.time-this.roundStart).toFixed(3),contact:this.firstContact,plant:this.plantSite,
      survivors:this.actors.filter(a=>a.alive).map(a=>a.id),stalls:this.stalls,tactics:this.tactics.T.initialSite}
    this.history.push(this.result)
    this.phase='result'
    this.phaseEnd=this.time+this.config.limits.result
    this.emit('result',this.result)
  }
  startCombat() {
    this.phase='live'
    this.roundStart=this.time
    this.roundDeadline=this.time+this.config.limits.round
    if(this.bomb.state==='unplanted')this.bomb=newBomb(this.initialCarrier)
    this.emit('live',{round:this.round})
  }
  samplePlayerAim(pointer) {
    this.aimSample=null
    if (!pointer || !Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)) return
    const actor=this.player
    const view=camera(actor,this.map,this.config.zoom)
    const projected={x:view.x+pointer.x*view.w,y:view.y+pointer.y*view.h}
    const deadZone=dist(actor,projected)<=.16
    if(!deadZone) actor.angle=angle(actor,projected)
    const point=deadZone?offset(actor,direction(actor.angle),.5):projected
    this.aimSample={view,point,angle:actor.angle,deadZone,t:this.time}
  }
  step(input={},dt=STEP,viewOptions) {
    this.time+=dt
    if (this.phase==='prep') {
      if (this.time+1e-7>=this.phaseEnd) this.startCombat()
      return
    }
    if (this.phase==='result') {
      if (this.time+1e-7<this.phaseEnd) return
      if (Math.max(...this.scores)>=this.config.limits.win) this.phase='match'
      else { this.round++; this.spawnRound() }
      return
    }
    if (this.phase!=='live') return
    const range=this.map.id==='range'
    const actions=[]
    if (!range) teamTick(this)
    for (const a of this.actors) {
      if (!a.alive) {
        if (range && a.id && this.time-a.deadAt>2.1) {
          a.alive=true
          a.hp=100
          Object.assign(a,a.spawn)
        }
        continue
      }
      if(a.id===0 && !this.bots) actions[a.id]=input
      else if (range) {
        if (a.id%2===0) a.angle=angle(a,this.player)
        actions[a.id]={}
      } else actions[a.id]=botAction(this,a,dt)
    }
    for (const a of this.actors) {
      if (!a.alive) continue
      const action=actions[a.id]??{}
      if (action.angle!==undefined) a.angle=action.angle
      a.focus=Boolean(action.focus)
      a.recoil=Math.max(0,a.recoil-dt*1.8)
      const move=unit(action.x??0,action.y??0)
      const active=Boolean(action.x||action.y)
      const intensity=Number.isFinite(action.moveScale)?clamp(action.moveScale,0,1):1
      const max=intensity*this.config.speed*(action.quiet?.49:1)*(a.focus?.58:1)
      const old={x:a.x,y:a.y}
      if (active) {
        const separated=separate(a,this.actors,move)
        slide(a,separated.x*max*dt,separated.y*max*dt,PLAYER_RADIUS,this.map)
      }
      a.move=dist(old,a)/dt
      a.walk+=a.move*dt
      if(a.move>.7 && this.time-a.lastStep>(a.focus||action.quiet?.53:.34)){
        a.lastStep=this.time
        this.emit('step',{actor:a.id,side:a.side,x:a.x,y:a.y,quiet:action.quiet||a.focus})
      }
      if(action.slot!==undefined) equip(a,action.slot)
      cool(this,a,dt)
      if(action.reload) reload(this,a)
    }
    this.samplePlayerAim(this.player.alive&&!this.bots?input.aimPointer:null)
    if (this.player.alive&&!this.bots&&!range){
      const view=this.aimSample?.view??(viewOptions&&camera(this.player,this.map,viewOptions.zoom??this.config.zoom,viewOptions))
      observe(this,this.player,view)
    }
    const intents=[]
    for (const a of this.actors) {
      if (!a.alive) continue
      const action=actions[a.id]??{}
      const armed=!(action.interact && canInteract(this.map,this.bomb,a))
      intents.push({actor:a,wants:action.fire&&armed,aim:action.shotAngle??a.angle})
    }
    resolveFire(this,intents)
    if (!range) {
      const wasPlanted=planted(this.bomb)
      updateBomb(this,actions,dt)
      if (!wasPlanted && planted(this.bomb)) this.plantSite=this.bomb.site
      const result=roundResult(this)
      if (result) this.finish(...result)
    }
  }
}
