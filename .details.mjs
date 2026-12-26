import * as T from 'three'
import {poolSurface,ridingFrame,boardPose} from './pool.js'
const V=(...a)=>new T.Vector3(...a), height=poolSurface()
const pose=(dir,face,u)=>boardPose(ridingFrame(height,u,dir),u,dir,face).body
const fmt=a=>a.toArray().map(n=>n.toFixed(2)).join(' ')
for(const face of [1,-1])for(const u of [0,.28,.5,.75,1,1.3,1.5,1.72,1.9]){
const {limbs:[r,f],hip,neck}=pose(-1,face,u,u*Math.PI)
console.log(face,u,'hip',fmt(hip),'neck',fmt(neck),'knees',fmt(r.knee),'/',fmt(f.knee))}
