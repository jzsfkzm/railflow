import {test} from 'node:test'
import assert from 'node:assert/strict'
import {poolSurface,ridingFrame,boardPose,waterGeometry} from './pool.js'
import {inner,outer,lastFrame} from './wavemaker.js'
import {rideLine,railLoad,rideStance} from './line.js'

const height=poolSurface()

test('Board rotation stays smooth across water samples at 1× and 60 fps',()=>{
 const fps=60,framesPerTurn=3.2*fps
 for(const dir of [-1,1]){
  let previous,speed
  for(let i=-1;i<=2*framesPerTurn;i++){
   const u=i/framesPerTurn
   const {rotation}=boardPose(ridingFrame(height,u,dir),u,dir,1)
   if(previous){
    const next=previous.angleTo(rotation)*180/Math.PI*fps
    if(speed!==undefined)assert.ok(Math.abs(next-speed)<20,
     `Angular speed jumped from ${speed} to ${next} degrees/s at frame ${i}`)
    speed=next
   }
   previous=rotation
  }
 }
})

test('The piston launches a pulse that reaches the outside wall later',()=>{
 const peakAt=r=>{
  let peak=-Infinity,at
  for(let i=0;i<720;i++){
   const h=height(1.05-i*Math.PI/360,r)
   if(h>peak){peak=h;at=i}
  }
  return {peak,at}
 }
 const near=peakAt(inner+5),mid=peakAt(inner+12),wall=peakAt(outer)
 assert.ok(near.peak>1.5 && wall.peak>.2)
 assert.ok(near.at<mid.at && mid.at<wall.at)
 for(let r=inner;r<=outer;r+=.25){
  assert.ok(Math.abs(height(-1e-6,r)-height(1e-6,r))<.001)
 }
})

test('Surface and board both follow the solver, including a flat tank',()=>{
 const still=poolSurface(Array.from({length:lastFrame+1},()=>[200,200]))
 const mesh=waterGeometry(still)
 assert.equal(mesh.attributes.position.getY(3456),0)
 for(const dir of [-1,1]){
  const trough=ridingFrame(height,.5,dir),crest=ridingFrame(height,1.5,dir)
  assert.ok(crest.p.y-trough.p.y>1.25)
  for(let i=0;i<=200;i++){
   const t=i/100
   const frame=ridingFrame(height,t,dir)
   const {position,rotation}=boardPose(frame,t,dir,1)
   assert.ok(Math.abs(position.y-frame.elevation(position.x,position.z))<.07)
   assert.ok(Math.abs(rotation.length()-1)<1e-6)
   assert.ok(frame.p.z>inner+3 && frame.p.z<outer-3)
   const flat=ridingFrame(still,t,dir)
   assert.equal(flat.p.y,0)
   assert.equal(flat.normal.y,1)
  }
 }
 mesh.dispose()
})

test('The rider and the rendered water agree through a full lap in either direction',()=>{
 const mesh=waterGeometry(height)
 const {widthSegments:n,heightSegments:m}=mesh.parameters
 for(const dir of [-1,1]){
  for(let i=0;i<=n;i+=3){
   for(let j=0;j<=m;j+=8){
    const index=j*(n+1)+i
    const points=mesh.attributes.position
    const x=dir*points.getX(index),z=points.getZ(index)
    const {elevation}=ridingFrame(height,i/n*40,dir)
    assert.ok(Math.abs(elevation(x,z)-points.getY(index))<.001)
   }
  }
 }
 mesh.dispose()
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

test('Weight transfer keeps the rider planted and joints continuous across the loop',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  const pose=t=>boardPose(ridingFrame(height,t,dir),t,dir,face).body
  const crouch=pose(.47),rise=pose(.94)
  assert.ok(rise.hip.y-crouch.hip.y>.13)
  assert.ok(rise.hip.x-crouch.hip.x>.12)
  let previous=pose(1.995)
  for(let i=0;i<=400;i++){
   const body=pose(i/200)
   for(const [j,l] of body.limbs.entries()){
    const last=previous.limbs[j]
    assert.ok(l.hand.distanceTo(last.hand)<.05)
    assert.ok(l.knee.distanceTo(last.knee)<.03)
    assert.ok(Math.abs(l.joint.distanceTo(l.knee)-.456)<1e-5)
    assert.ok(Math.abs(l.ankle.distanceTo(l.knee)-.427)<1e-5)
    assert.ok(l.ankle.distanceTo(crouch.limbs[j].ankle)<.05)
   }
   previous=body
  }
 }
})
