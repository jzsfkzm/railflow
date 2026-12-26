import {readFileSync} from 'node:fs'
import * as T from 'three'
import {rideLine,railLoad,rideStance} from './line.js'
import {height,createOcean} from './ocean.js'
const V=(...a)=>new T.Vector3(...a),board=new T.Group()
const scene=new T.Scene(),update=createOcean(scene,{uniforms:{clock:{value:0}}})
const sea=scene.children[0]
const source=readFileSync('ride.js','utf8')
const pose=eval('((dir,u,time)=>{'+source.slice(source.indexOf('function path('),source.indexOf('// Reconstruct'))+source.slice(source.indexOf(' const p=path(u,dir,time),forward'),source.indexOf(' const counter='))+'\nreturn {p,forward}})')
const mounts={chase:[-4.25,1.82],coast:[4.2,2.38,-1.85]}
const result=Object.fromEntries(Object.keys(mounts).map(k=>[k,[0,0,0,0]]))
const samples=Number(process.argv[2]||100)
for(const dir of [-1,1])for(let i=0;i<samples;i++){
 const u=i*.051,time=u*Math.PI
 const {p,forward}=pose(dir,u,time)
 update(p,forward,time,dir)
 sea.updateMatrixWorld()
 for(const [name,[x,y,z]] of Object.entries(mounts)){
  const from=z?p.clone().add(V(x*dir,y,z)):board.localToWorld(V(x,y,0))
  for(const [index,[a,b]] of [[-1,.13],[-.4,.15],[0,.7],[1,.23]].entries()){
   const ray=board.localToWorld(V(a,b,0)).sub(from)
   const hit=new T.Raycaster(from,ray.clone().normalize(),0,ray.length()-.13).intersectObject(sea)[0]
   if(hit){
    const hits=++result[name][index]
    if(hits<=1)console.log(dir,u,name,index,hit.distance)
   }
  }
 }
}
console.log(result)
