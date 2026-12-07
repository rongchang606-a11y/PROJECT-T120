import { writeFile } from 'node:fs/promises'
import { StudyCamera, viewReach } from '../../../../study/camera.js'
import { ARENA, SCENARIOS } from '../../../../study/scenarios.js'
import { direction, wallRay } from '../../../../src/geometry.js'

const output=process.argv[2]??'docs/research/r05/p02/evidence/view-reach.json'
const rows=[]
for(const scene of ['free','corner','still']){
  for(const [width,height] of [[640,360],[844,390],[800,360]])for(const mode of ['K0','K1','K2']){
    const camera=new StudyCamera()
    for(const [name,angle] of [['东',0],['南',Math.PI/2],['西',Math.PI],['北',-Math.PI/2]]){
      camera.reset()
      const actor={...SCENARIOS[scene].spawn,angle}
      for(let i=0;i<150;i++)camera.advance(mode,angle,1/60)
      const view=camera.view(mode,actor,ARENA,width,height)
      const edge=viewReach(actor,view,angle)
      const ray=direction(angle)
      const wall=wallRay(actor,ray.x,ray.y,edge,ARENA.walls)
      rows.push({scene,mode,width,height,heading:name,edgeM:edge,visibleAlongCenterM:wall.d,stoppedByWall:!!wall.wall})
    }
  }
}
await writeFile(output,JSON.stringify({cameraHeldSec:2.5,rows},null,2)+'\n')
