import {readFileSync} from 'node:fs'
import * as T from 'three'
import {rideLine,railLoad,rideStance} from './line.js'
import {height} from './ocean.js'
import {riderPose} from './rider.js'
const V=(...a)=>new T.Vector3(...a),board=new T.Group()
const source=readFileSync('ride.js','utf8')
const pose=eval('((dir,face,u,time)=>{'+source.slice(source.indexOf('function path('),source.indexOf('// Reconstruct'))+source.slice(source.indexOf(' const p=path(u,dir,time),forward'),source.indexOf(' const {hip,neck,hipAxis,shoulderAxis,torsoUp,headUp,right,pitch}'))+'\nreturn body})')
const max={},min={},when={}
function check(n,v,t){
 if(!(n in max)||v>max[n]){max[n]=+v;when[n]=t}
 if(!(n in min)||v<min[n])min[n]=v
}
for(const dir of [-1,1])for(const face of [-1,1]){
 let prev
 for(let i=0;i<12001;i++){
 const u=i*.001,t=[dir,face,u],body=pose(dir,face,u,u*Math.PI)
 for(const [j,l] of body.limbs.entries()){
 const {knee,ankle,joint,shoulder,hand,elbow,fingers}=l
 const angle=(a,b,c)=>a.clone().sub(b).angleTo(c.clone().sub(b))*180/Math.PI
 const k=j?'lead':'rear'
 check(k+'Knee',180-angle(joint,knee,ankle),t)
 check(k+'Ankle',angle(knee,ankle,ankle.clone().add(V(0,1,0))),t)
 check(k+'Hand',hand.y,t)
 check(k+'Hip',body.hip.y,t)
 check(k+'Elbow',angle(shoulder,elbow,hand),t)
 check(k+'Gap',knee.distanceTo(hand),t)
 if(prev)for(const key of ['elbow','hand','knee','fingers'])check(key+'Speed',l[key].distanceTo(prev.limbs[j][key])*250,t)
 }
 prev=body
 }
}
for(const name of Object.keys(max))console.log(name,min[name].toFixed(3),max[name].toFixed(3),when[name])
