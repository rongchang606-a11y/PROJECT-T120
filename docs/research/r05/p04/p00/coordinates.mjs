import { depot } from '../../../../../src/map.js'
import { free } from '../../../../../src/geometry.js'
import { PLAYER_RADIUS } from '../../../../../src/config.js'

export const base='01d58164185504fbcd1fe610120c86057d3f8122'
export const runtimeCommit='a5715c392dc3d9dfa5d2b5e817e7ab163fdfd72f'
export const aspectCases=[
  {id:'16:9',width:704,height:396},
  {id:'19.5:9',width:858,height:396},
  {id:'20:9',width:880,height:396}
]
const make=(id,name,x,y,degrees)=>({id,name,x,y,angle:degrees*Math.PI/180,degrees})
export const stations=[
  make('S01','CT 出生区',36,8,90),make('S02','T 出生区',36.5,57,-90),
  make('S03','A 长道',10.8,34.6,-90),make('S04','中央仓库西南角',22.1,28,-35),
  make('S05','中路开口',31.6,31.2,90),make('S06','A 爆破点',16,23,90),
  make('S07','B 爆破点',55.5,24,90),make('S08','北连接道',32,12.1,0),
  make('S09','B 短道',58,34,-90),make('S10','中路东接点',41.5,29,115),
  make('S11','A 侧维护通道',11.9,45.5,-90),make('S12','南装卸面',55.7,47.25,-75)
]
const shot=(id,against)=>[id,against]
export const stills=[
  {id:'01-spawn',label:'出生区',sample:'S01',positions:[]},
  {id:'02-lane',label:'正常移动通道',sample:'S03',positions:[]},
  {id:'03-corner',label:'建筑转角',sample:'S04',positions:[[5,24,24.5],[6,23.5,29.4],[7,28,29.3],[8,33,29],[9,22,36]]},
  {id:'04-open',label:'开阔交战区域／北连接道',sample:'S08',positions:[[5,43,12.1],[6,47,15],[7,35,28],[8,18,17.9],[9,37,3.2]]},
  {id:'05-site-a',label:'A 爆破点',sample:'S06',positions:[[5,13,29.5],[6,19.5,26],[7,23.3,18],[8,9.6,26],[9,25,14]]},
  {id:'06-site-b',label:'B 爆破点',sample:'S07',positions:[[5,57,26],[6,56.8,31.5],[7,50,21.4],[8,55,14.5],[9,60,24.7]]},
  {id:'07-duel',label:'单人交火',sample:'S08',positions:[[5,42,12.1],[6,35,28.3],[7,14,21.5],[8,22,7],[9,32,41]],engagements:[shot(5,0)],aim:0},
  {id:'08-crossfire',label:'多人交火',player:make(null,'中路东侧交火带',43.4,34,0),positions:[[1,43,31.1],[2,45,34.9],[5,49,34],[6,48,33.4],[7,52,34.8],[8,39.6,34.4],[9,44,22]],engagements:[shot(1,6),shot(2,7),shot(5,0),shot(6,1),shot(7,2)],aim:0}
].map(scene=>({...scene,player:scene.player??stations.find(s=>s.id===scene.sample)}))

export const sections=[
  ['C01','CT 出生区南北出口',36,7.8,0],
  ['C02','北连接道窄段',27.5,13.2,90],
  ['C03','A 长道维护棚西侧',10.8,40.3,0],
  ['C04','A 北门／箱体至仓库',22.7,17.0,0],
  ['C05','中路南段／维护棚至货柜',31.3,39,0],
  ['C06','中路东支／货柜至办公室',38,40.8,0],
  ['C07','B 短道／办公室至装卸通道',58,37.7,0],
  ['C08','B 西入口／货柜与箱体',49,25.4,0],
  ['C09','T 东侧出口／货检站至货柜',46.2,52.4,0]
].map(([id,name,x,y,bearing])=>({id,name,x,y,bearing}))

export const combatAreas=[
  ['A-LONG','A 长道接战区',10.8,29.5],['MID','中路接战区',32.2,31.2],
  ['B-SHORT','B 短道接战区',58.3,33.2],['LINK','北连接道接战区',41.3,13.2],
  ['A','A 爆破点',depot.sites.A.pin.x,depot.sites.A.pin.y],
  ['B','B 爆破点',depot.sites.B.pin.x,depot.sites.B.pin.y]
].map(([id,name,x,y])=>({id,name,x,y}))

for(const point of [...stations,...sections,...combatAreas,...stills.flatMap(s=>s.positions.map(([id,x,y])=>({id:s.id+':'+id,x,y})))]) {
  if(!free(point,PLAYER_RADIUS,depot))throw Error('Fixture inside collision: '+JSON.stringify(point))
}
