import * as T from 'three'
import {poolSurface,ridingFrame,boardPose} from './pool.js'

const height=poolSurface()
const samples=Number(process.argv[2]||100)
const hits={chase:0,deck:0}
for(const dir of [-1,1])for(let i=0;i<samples;i++){
 const u=2*i/samples,frame=ridingFrame(height,u,dir)
 const {position,rotation}=boardPose(frame,u,dir,1)
 const world=(x,y)=>new T.Vector3(x,y,0).applyQuaternion(rotation).add(position)
 const cameras={chase:world(-3.85,1.97),deck:frame.p.clone().add(new T.Vector3(-6*dir,3.3,14))}
 for(const [name,eye] of Object.entries(cameras)){
  for(const [x,y] of [[-.4,.15],[0,.7],[.45,.15]]){
   const target=world(x,y)
   for(let j=0;j<100;j++){
    const point=eye.clone().lerp(target,j/100)
    if(point.y<frame.elevation(point.x,point.z)){
     hits[name]++
     break
    }
   }
  }
 }
}
console.log(hits)
