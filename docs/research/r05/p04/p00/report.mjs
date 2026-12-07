import { readFile,writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { base,runtimeCommit,stations } from './coordinates.mjs'

const out=resolve(process.env.T120_SPACE_EVIDENCE??'docs/research/r05/p04/p00')
const read=async name=>JSON.parse(await readFile(out+'/data/'+name+'.json','utf8'))
const [parameters,viewport,space,nav,stills,round]=await Promise.all(
  ['parameters','viewport-runtime','space','routes','stills','round'].map(read))
const f=(n,k=2)=>n.toFixed(k)
const percent=n=>f(n)+'%'
function grid(label,headers,rows){return {label,headers,rows}}
const toMd=({label,headers,rows})=>'## '+label+'\n\n| '+headers.join(' | ')+' |\n| '+headers.map(()=> '---').join(' | ')+' |\n'+rows.map(r=>'| '+r.join(' | ')+' |').join('\n')
const w=parameters.world
const tableWorld=grid('全图与爆破区面积',['项目','实测或计算值','口径'],[
  ['地图外框',w.dimensions.w+' × '+w.dimensions.h+' m，共 '+w.dimensions.area+' m²','当前 depot 地图边界'],
  ['全部碰撞实体',f(w.allCollisionM2)+' m² · '+percent(w.allCollisionM2/w.dimensions.area*100),'围墙、建筑、货柜、箱体并集，含边界围墙'],
  ['建筑屋顶占地',f(w.roofM2)+' m² · '+percent(w.roofM2/w.dimensions.area*100),'仅 kind=roof 的 9 个矩形并集'],
  ['其余碰撞占地',f(w.nonRoofOnlyM2)+' m²','全部碰撞去除屋顶覆盖区域'],
  ['几何空地',f(w.geometricOpenM2)+' m² · '+percent(w.geometricOpenM2/w.dimensions.area*100),'全域减碰撞实体并集，点状对象口径'],
  ['玩家中心可通行',f(w.radiusWalkableApproxM2)+' m² · '+percent(w.radiusWalkableApproxM2/w.dimensions.area*100),'0.10 m 网格采样，以 0.30 m 碰撞半径调用原 free()'],
  ...Object.entries(w.sites).map(([id,s])=>[id+' 爆破区',s.w+' × '+s.h+' m · '+f(s.area)+' m²',
    '角点 ('+s.x+', '+s.y+')，标记 ('+s.pin.x+', '+s.pin.y+')，区内碰撞 '+f(s.collisionInsideM2)+' m²'])
])
const tableCamera=grid('相机与角色在手机画幅中的占比',['横屏','实际 CSS 画布','实际背板（DPR 2）','相机覆盖（m）','覆盖（m²）','步枪角色（CSS px）','宽 / 高占画布','碰撞圆直径（CSS px）'],viewport.calibration.map(a=>{
  const actor=a.sprite.rifle
  return [a.profile,a.css.join(' × '),a.backing.join(' × '),f(a.view.w)+' × '+f(a.view.h),f(a.view.w*a.view.h,2),
    actor.css.join(' × '),percent(actor.ratio[0]*100)+' / '+percent(actor.ratio[1]*100),f(a.pixelsPerMeter*2*parameters.playerRadius,2)]
}))
const tableSprite=grid('横屏角色视觉包围盒',['武器','角色与枪阴影（m）','CSS px（396 px 高）','含选中圈（CSS px）'],Object.entries(viewport.calibration[1].sprite).map(([id,x])=>[
  parameters.weapons.find(w=>w.id===id).model,x.meters.map(m=>f(m,3)).join(' × '),x.css.join(' × '),[x.withRing.w/2,x.withRing.h/2].join(' × ')
]))
const tableGuns=grid('当前 B 预设五种枪械',['枪械','弹丸 × 近伤','射速（发/s）','满伤至（m）','最大射程（m）','末端伤害/弹丸','近距 TTK（s）','末端 TTK（s）'],parameters.weapons.map(g=>[
  g.model+' '+g.name,g.pellets+' × '+g.damage,g.rate,g.falloff,g.range,f(g.maximumEdge.damagePerPellet),f(g.near.ttkSec,3),f(g.maximumEdge.ttkSec,3)
]))
const tableWidths=grid('当前主要通道的地形截面',['截面','站位（x, y）','横截射线方向','墙面间净宽（m）','玩家中心余宽（m）'],parameters.narrow.map(s=>[
  s.id+' '+s.name,'('+s.x+', '+s.y+')',s.bearing+'°',f(s.widthM,1),f(s.centerSpaceM,1)
]))
const targetIds=['A-LONG','MID','B-SHORT','LINK','A','B']
function minmax(vals){const a=Math.min(...vals),b=Math.max(...vals);return f(a)+'–'+f(b)}
const tableDistances=grid('出生位到主要交战区域',['目的地','CT 五出生位（m）','CT 实走（s）','T 五出生位（m）','T 实走（s）'],targetIds.map(id=>{
  const ct=nav.routes.filter(r=>r.id.startsWith('CT')&&r.to.id===id)
  const t=nav.routes.filter(r=>r.id.startsWith('T')&&r.to.id===id)
  return [ct[0].to.name+' ('+ct[0].to.x+', '+ct[0].to.y+')',
    minmax(ct.map(r=>r.plannedM)),minmax(ct.map(r=>r.sim.seconds)),
    minmax(t.map(r=>r.plannedM)),minmax(t.map(r=>r.sim.seconds))]
}))
const tableTransfer=grid('A / B 转点',['转点','导航距离（m）','距离 ÷ 4.5（s）','实际模拟移动（s）'],nav.transfers.map(r=>[r.name,f(r.plannedM),f(r.idealSeconds),f(r.sim.seconds)]))
const tableSpace=grid('12 个站位的画幅占比（19.5:9）',['站位','朝向','通行中心','碰撞实体','仅屋顶','实际可见','扇形内墙后空地','扇形外空地'],
  space.rows.filter(s=>s.profile==='19.5:9').map(r=>[
    r.station+' '+stations.find(s=>s.id===r.station).name,r.facingDeg+'°',percent(r.shares.walkCenters),percent(r.shares.collision),
    percent(r.shares.roof),percent(r.shares.visible),percent(r.shares.occluded),percent(r.shares.outsideSectorOpen)
  ]))
const bearingNames=['东 0°','东南 45°','南 90°','西南 135°','西 180°','西北 225°','北 270°','东北 315°']
const tableReach=grid('每个朝向的扇形最远观察距离（19.5:9，m）',['站位',...bearingNames],stations.map(s=>[
  s.id,...space.angles.filter(a=>a.station===s.id&&a.profile==='19.5:9').map(a=>f(a.fanMaxM,1))
]))
const details={
  [tableWorld.label]:'所有地形盒来自地图源码；几何面积按矩形边界分割并取并集。角色碰撞直径 0.60 m，命中圆直径 0.62 m。',
  [tableCamera.label]:'移动相机缩放 1、朝向偏移 0 m，跟随角色位置并夹持地图边缘。默认三种画幅高度都是 22.5 m；横向随比例展开。角色百分比为横置、静止、朝东的步枪角色外接框。',
  [tableSprite.label]:'调用当前 Canvas pawn()，按 RGBA Alpha ≥ 128 求外接框，含枪与阴影，无滤镜。米值为 256 px/m 的光栅估计，含圈列独立渲染；跑步、后坐和朝向会改变外接框。',
  [tableGuns.label]:'线性衰减从满伤距离开始，末端伤害为从射程内侧逼近该边缘的值。TTK = (ceil(100 ÷ 全中单次伤害) − 1) ÷ 射速。首发计为 0 s，命中、霰弹弹丸全中、无装填；不含扩散、反应、走位或网络。极限距离的几何命中另受原射线比较逻辑约束。',
  [tableWidths.label]:'按标注截面沿正反方向取第一个真实障碍面，宽度是该位置的几何值。中心余宽为几何值减一个 0.60 m 角色直径。箱体、货柜、屋顶都可作为端点。',
  [tableDistances.label]:'逐一计算 CT 五出生位与 T 五出生位到六个区域的原导航路径（0.90 m 网格、0.42 m 导航留量），再用同一地图碰撞与 Game.step()，B 预设 4.50 m/s、60 Hz 无对手无换弹实走。表中为阵营最短至最长的区间；原始文件保存全部 60 条路径、点列及误差。',
  [tableTransfer.label]:'从 A/B 区域标记点起步，分别跑原导航默认路线、经北连接道与经中路两种指定路径。默认导航路线不等于连续平面全局最短路。',
  [tableSpace.label]:'各值分母均为相机矩形面积；通行中心按半径 0.30 m 检测。碰撞＋可见空地＋扇形内墙后空地＋扇形外空地约为 100%。屋顶是碰撞子集，中心可通行是另一口径。边界在 ≤0.18 m 网格离散，视觉扇形的多边形面积另录。',
  [tableReach.label]:'固定站位和本画幅，同一站位在 8 个朝向分别计算 120° 可见多边形。从角色到其最远顶点的欧氏距离是扇形最远值；CSV 同时提供中心线有墙／无墙距离。没有固定距离上限，矩形画框与建筑先截断的一方决定距离。'
}
const tables=[tableWorld,tableCamera,tableSprite,tableGuns,tableWidths,tableDistances,tableTransfer,tableSpace,tableReach]
const title='# 当前移动端战斗空间参数\n\n基准 `'+base+'`，已发布游戏代码 `'+runtimeCommit+'`。角色中心视野 **120°**，B 预设正常全幅速度 **'+f(parameters.move)+' m/s**，精瞄 **'+f(parameters.focus)+' m/s**，PC 静步 **'+f(parameters.quietPC)+' m/s**。遮挡与动态可见性使用当前游戏实现。\n\n'
const md=title+tables.map(t=>toMd(t)+'\n\n'+details[t.label]).join('\n\n')+
  '\n\n[参数原始数据](data/parameters.json) · [运行标定](data/viewport-runtime.json) · [全部导航路径](data/routes.json) · [每站位 3 种比例数据](data/space.csv) · [288 次朝向扫描](data/headings.csv) · [遮挡计算原始数据](data/space.json)\n'
await writeFile(out+'/PARAMETERS.md',md)

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(path,title)=>'<a href="'+path+'">'+esc(title)+'</a>'
const image=(path,title)=>'<a href="'+path+'"><img loading="lazy" src="'+path+'" alt="'+esc(title)+'"></a>'
const maps=[
  ['01-art.png','完整俯视图','直接导出当前地图 Canvas，2736 × 2432 px'],
  ['02-collision.svg','无装饰碰撞结构','屋顶、墙、箱体、货柜分层'],
  ['03-tactical.svg','战术标注图','CT/T 出生点、A/B、线路、入口与掩体'],
  ['04-scale.svg','等比尺寸图','站区尺寸、通道净宽及比例尺'],
  ['05-camera.svg','实际手机镜头覆盖','横屏三组比例与地图边缘夹持'],
  ['06-stations.svg','空间测量站位','12 个采样点与默认朝向']
]
const videos=[
  ['01-traversal.mp4','正常移动、转向及建筑遮挡','受控站位。移动绕角，目标从遮挡中出现，转身后离开视野。'],
  ['02-moving-contact.mp4','遭遇、瞄准和移动交火','受控站位。左摇杆开视野，右摇杆开火，同时后撤。'],
  ['03-full-round.mp4','完整 5v5 爆破回合','默认 B，T 方以触控脚本参战，阵亡后同侧观战。B 点安装，CT 拆除，模拟回合 '+round.round.duration+' 秒。']
]
const hTable=t=>'<details><summary>'+esc(t.label)+'</summary><p>'+esc(details[t.label])+
  '</p><div class="table-wrap"><table><thead><tr>'+t.headers.map(h=>'<th>'+esc(h)+'</th>').join('')+
  '</tr></thead><tbody>'+t.rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>'
const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PROJECT T120 · 战斗空间资料</title>
<style>
:root{color-scheme:light;font:15px/1.6 system-ui,sans-serif;color:#24383d;background:#eff2ee}
*{box-sizing:border-box}body{margin:0}main,header>div{width:min(1240px,calc(100% - 44px));margin:auto}
header{background:#17292e;color:#edf4ed;border-bottom:3px solid #d3a578;padding:28px 0 23px}
header .brand{font:700 13px ui-monospace,monospace;letter-spacing:.08em;color:#e8bb96}h1{font-size:clamp(29px,4vw,49px);line-height:1.15;margin:10px 0}
nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:17px}nav a{color:#d3e9e2}
h2{font-size:26px;margin:36px 0 12px}h3{margin:0 0 7px;font-size:17px}p{margin:6px 0 11px;color:#455f65}
header p{color:#d4e0dc}a{color:#235f67;text-decoration-thickness:1px;text-underline-offset:2px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.card,details{background:#fafcf8;border:1px solid #b9c8c6;border-radius:6px;padding:14px}
.card img,.card video{width:100%;height:auto;border-radius:3px;display:block;background:#263a40}.card p{height:auto}
.map-card img{max-height:465px;object-fit:contain;background:#e9efec}.map-card.large{grid-column:1/-1}.map-card.large img{max-height:720px;object-fit:contain}
figure{margin:0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}figcaption{font-size:13px;color:#4d6466;margin-top:4px}
section:target{scroll-margin-top:15px}summary{cursor:pointer;font-weight:650}details{margin:8px 0}
.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}td,th{border-bottom:1px solid #dae2df;padding:7px 9px;text-align:left;white-space:nowrap}
footer{margin:34px 0;padding-top:10px;border-top:1px solid #b9c8c6}code{word-break:break-all}
@media(max-width:720px){main,header>div{width:calc(100% - 26px)}.grid{grid-template-columns:1fr}.pair{gap:6px}.card{padding:10px}}
</style></head>
<body><header><div><div class="brand">PROJECT T120 / R05-P04-P00</div><h1>战斗空间资料</h1>
<p>《物流枢纽》· 当前手机双摇杆可玩版 · 基准 <code>${base}</code></p>
<nav><a href="#maps">地图</a><a href="#frames">场景对照</a><a href="#videos">录屏</a><a href="#numbers">参数与测量</a></nav></div></header>
<main><section id="maps"><h2>完整地图</h2><div class="grid">
${maps.map(([path,title,info],i)=>'<article class="card map-card'+(i===0?' large':'')+'"><h3>'+esc(title)+'</h3><p>'+esc(info)+'</p>'+image('maps/'+path,title)+'</article>').join('')}
</div></section>
<section id="frames"><h2>八组游戏画面对照</h2><p>Chromium 手机横屏模拟 · 858 × 396 CSS px · DPR 2。画面对使用同一游戏状态，右图仅开启游戏已有的全知调试。</p><div class="grid">
${stills.paired.map(p=>'<article class="card"><h3>'+esc(p.label)+'</h3><div class="pair">'+
  [p.normal,p.omni].map((x,i)=>'<figure>'+image('stills/'+x.image,p.label+(i?'全知调试':'正常视野'))+
    '<figcaption>'+(i?'关闭雾效 · 调试':'正常玩家视野')+'</figcaption></figure>').join('')+'</div></article>').join('')}
</div></section>
<section id="videos"><h2>三段运行录屏</h2><p>移动浏览器模拟，脚本触控，1×，无录制音轨。</p><div class="grid">
${videos.map(([file,title,desc])=>'<article class="card"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><video controls preload="metadata" playsinline src="video/'+file+'"></video><p>'+link('video/'+file,'打开 MP4')+'</p></article>').join('')}
</div></section>
<section id="numbers"><h2>原始参数和空间测量</h2>
<p>B 预设移动 4.50 m/s，120° 角色朝向视野，无额外距离上限。矩形相机与建筑遮挡共同限制可见距离。</p>
${tables.map(hTable).join('')}
<p>${link('data/space.csv','36 行画幅表')} · ${link('data/headings.csv','288 行朝向表')} · ${link('data/routes.json','导航点列')} · ${link('data/build-verification.log','构建核验')}</p></section>
<footer>实体手机安全区、触控手感与建筑战术价值留待后续联合设计。采集方法与重跑说明见 ${link('README.md','README')}。</footer></main></body></html>
`
await writeFile(out+'/review.html',html)
