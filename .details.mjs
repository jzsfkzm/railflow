import {readFileSync} from 'node:fs'
import * as T from 'three'
import {rideLine,railLoad,rideStance} from './line.js'
import {height} from './ocean.js'
import {riderPose} from './rider.js'
const V=(...a)=>new T.Vector3(...a),board=new T.Group()
const source=readFileSync('ride.js','utf8')
const pose=eval('((dir,face,u,time)=>{'+source.slice(source.indexOf('function path('),source.indexOf('// Reconstruct'))+source.slice(source.indexOf(' const p=path(u,dir,time),forward'),source.indexOf(' const {hip,neck,hipAxis,shoulderAxis,torsoUp,headUp,right,pitch}'))+'\nreturn body})')
const fmt=a=>a.toArray().map(n=>n.toFixed(2)).join(' ')
for(const face of [1,-1])for(const u of [0,.28,.5,.75,1,1.3,1.5,1.72,1.9]){
const {limbs:[r,f],hip,neck}=pose(-1,face,u,u*Math.PI)
console.log(face,u,'hip',fmt(hip),'neck',fmt(neck),'knees',fmt(r.knee),'/',fmt(f.knee))}
