import {test} from 'node:test'
import assert from 'node:assert/strict'
import {height, pocketGap, profile, stations} from './wave-profile.js'
import {rideLine, railLoad, rideStance} from './line.js'

function section(x,behind,time){
 const fields=Array.from({length:4},()=>new Float64Array(stations.length))
 profile(x,behind,time,...fields)
 const [z,y,foam,shadow]=fields
 return {y,z,foam,shadow}
}

test('Both directions stay on the unbroken face and below its crest',()=>{
 for(const dir of [-1,1]){
  for(let i=0;i<800;i++){
   const u=i/40,time=Math.PI*u
   const {along,across}=rideLine(u)
   const x=dir*along
   const {y,z,foam}=section(x,-pocketGap(time),time)
   assert.deepEqual([...z],stations)
   const j=z.findIndex(v=>v>=across)
   const f=(across-z[j-1])/(z[j]-z[j-1])
   const surface=y[j-1]+f*(y[j]-y[j-1])
   assert.ok(Math.abs(surface-height(x,across,time))<.035)
   assert.ok(Math.max(...y)-surface>.22)
   assert.ok(foam[j]<.01)
  }
 }
})

test('A steep exposed wall continues behind the overturning lip',()=>{
 for(let i=0;i<100;i++){
  const x=i*.79,time=i*.33
  const lip=section(x,2.4,time)
  assert.ok(lip.z.some((v,j)=>v<lip.z[j-1]))
  assert.ok(Math.max(...lip.shadow)>.7)
  for(const behind of [5.5,9,16]){
   const {y,z,foam}=section(x,behind,time)
   assert.ok(z.every((v,j)=>!j || v>z[j-1]))
   const peak=Math.max(...y)
   assert.ok(peak>2.3)
   const start=y.indexOf(peak)
   const upper=y.findIndex((v,j)=>j>start && v<2.1)
   // The roller can splash up the bottom half. The upper face stays clear.
   const foot=y.findIndex((v,j)=>j>upper && v<peak*.5)
   assert.ok(upper>start && foot>upper)
   assert.ok(z[foot]-z[upper]<1.4)
   assert.ok(foam.slice(upper,foot).every(v=>v<.35))
   assert.ok(foam.filter((v,j)=>v>.65 && j>=foot).length>=4)
  }
 }
})

test('The rail releases before redirecting, and repeated turns join smoothly',()=>{
 assert.ok(railLoad(.55)>.95)
 assert.equal(railLoad(1.37),0)
 assert.ok(railLoad(1.61)<-.95)
 for(const t of [0,1,2,7,128]){
  const h=1e-4
  const {across}=rideLine(t)
  const incoming=(across-rideLine(t-h).across)/h
  const outgoing=(rideLine(t+h).across-across)/h
  assert.ok(Math.abs(incoming-outgoing)<.01)
  assert.ok(Math.abs(railLoad(t-h)-railLoad(t+h))<.01)
 }
})

test('The rider stays low through the drop and into the next bottom turn',()=>{
 const {compression:high}=rideStance(1)
 for(const u of [1.75,1.9,1.9999,2,2.1]){
  const {compression,descent}=rideStance(u)
  assert.ok(compression>high+.38 && descent>.9)
 }
 const before=rideStance(2-1e-5),after=rideStance(2+1e-5)
 assert.ok(Math.abs(before.compression-after.compression)<1e-6)
 assert.ok(Math.abs(before.descent-after.descent)<1e-6)
})
