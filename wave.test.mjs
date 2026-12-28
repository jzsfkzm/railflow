import {test} from 'node:test'
import assert from 'node:assert/strict'
import {poolSurface,ridingFrame,boardPose,waterGeometry} from './pool.js'
import {inner,outer,lastFrame} from './wavemaker.js'
import {courseFor,rideStance} from './line.js'

const height=poolSurface()
const rideLine=courseFor(height)
const railLoad=u=>rideLine(u).load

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
 assert.ok(railLoad(1.37)<-.5)
 assert.ok(railLoad(1.5)<-.95)
 for(const t of [0,1,2,7,128]){
  const h=1e-4
  const {across}=rideLine(t)
  const incoming=(across-rideLine(t-h).across)/h
  const outgoing=(rideLine(t+h).across-across)/h
  assert.ok(Math.abs(incoming-outgoing)<.01)
  assert.ok(Math.abs(railLoad(t-h)-railLoad(t+h))<.01)
 }
})

test('Lesson titles start at mid-height on descent and climb on each lap',()=>{
 for(const dir of [-1,1]){
  const low=ridingFrame(height,.5,dir).p.y,high=ridingFrame(height,1.5,dir).p.y
  const level=t=>(ridingFrame(height,rideLine.lessonPhase(t),dir).p.y-low)/(high-low)
  for(const t of [0,1,2,3]){
   assert.ok(Math.abs(level(t)-.5)<1e-8)
   assert.equal(level(t+.001)>level(t-.001),t%2===1)
  }
 }
})

test('Rail pressure and heading change continuously through both transitions',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  for(const t of [0,1,2]){
   const u=rideLine.lessonPhase(t)
   const heading=v=>{
    const {forward}=ridingFrame(height,v,dir)
    return forward.z/forward.x
   }
   assert.ok(Math.abs(railLoad(u))<1e-9)
   const switchAt=dir===face && t!==1?t+rideLine.backsideEntry:u
   for(const side of [-1,1]){
    const v=switchAt+side/192
    const {roll}=boardPose(ridingFrame(height,v,dir),v,dir,face)
    assert.ok(roll*side*dir*(t===1?1:-1)>.003)
    assert.ok(Math.abs(heading(v)-heading(switchAt))>1e-6)
   }
  }
  assert.equal(railLoad(.5),1)
  assert.equal(railLoad(1.5),-1)
 }
})

test('Gaze, shoulders, hips and rail reach their turn angles in order',()=>{
 for(const dir of [-1,1])for(const face of [-1,1])for(const apex of [.5,1.5]){
  // Measure the actual deck-relative rotations through the wind-up.
  const peaks=[-Infinity,-Infinity,-Infinity,-Infinity],times=[]
  for(let i=-80;i<=4;i++){
   const u=apex+i/200
   const {body,roll}=boardPose(ridingFrame(height,u,dir),u,dir,face)
   const gaze=body.right.clone().cross(body.headUp).applyAxisAngle(body.right,-body.pitch)
   const yaw=axis=>Math.atan2(-face*axis.z,axis.x)
   const angles=[Math.abs(Math.atan2(gaze.z,gaze.x)),yaw(body.shoulderAxis),yaw(body.hipAxis),Math.abs(roll)]
   angles.forEach((angle,j)=>{
    if(angle>peaks[j]){peaks[j]=angle;times[j]=i}
   })
  }
  assert.ok(times.every((t,j)=>!j||t>times[j-1]),`Turn at ${apex}, ${dir}/${face} peaked at ${times}`)
 }
})

test('Hip pressure leads and lateral lean peaks exactly at each board reversal',()=>{
 for(const dir of [-1,1])for(const face of [-1,1])for(const apex of [.5,1.5]){
  const peaks=[0,0,0],times=[]
  for(let i=-96;i<=96;i++){
   const u=apex+i/192,frame=ridingFrame(height,u,dir)
   const {body,vertical,roll}=boardPose(frame,u,dir,face)
   const lateral=vertical.clone().set(0,-vertical.z,vertical.y).normalize()
   const lean=Math.atan2(body.torsoUp.dot(lateral),body.torsoUp.dot(vertical))
   const sign=apex===.5?-dir:dir
   const values=[sign*lean,sign*-dir*(dir===face?rideLine.backsidePressure:rideLine.pressure)(u),sign*roll]
   values.forEach((value,j)=>{
    if(value>peaks[j]){peaks[j]=value;times[j]=i}
   })
  }
  assert.ok(times[1]<times[2])
  assert.equal(times[2],0)
  assert.equal(times[0],0)
 }
})

test('Lean flows through neutral and board pitch keeps 70% of the wave slope',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  for(const start of [.5,1.5]){
   let previous
   for(let i=0;i<=192;i++){
    const u=start+i/192
    const frame=ridingFrame(height,u,dir)
    const {body,vertical,rotation}=boardPose(frame,u,dir,face)
    const forward=frame.forward.clone().set(1,0,0).applyQuaternion(rotation)
    assert.ok(Math.abs(Math.asin(forward.y)-.70*Math.asin(frame.forward.y))<1e-9)
    const lateral=vertical.clone().set(0,-vertical.z,vertical.y).normalize()
    const lean=Math.atan2(body.torsoUp.dot(lateral),body.torsoUp.dot(vertical))
    if(i>0)assert.ok((lean-previous)*dir*(start===.5?1:-1)>0)
    previous=lean
   }
  }
 }
})

test('Switching stance and wave mirrors the full rider across the stringer',()=>{
 const mirrored=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z+b.z)<1e-9)
 for(const dir of [-1,1])for(let i=0;i<=384;i++){
  const u=i/192
  const regular=boardPose(ridingFrame(height,u,dir),u,dir,1).body
  const goofy=boardPose(ridingFrame(height,u,-dir),u,-dir,-1).body
  for(const key of ['hip','neck','head','headUp','torsoUp','hipAxis','shoulderAxis'])
   mirrored(regular[key],goofy[key])
  mirrored(regular.right,goofy.right.clone().negate())
  assert.ok(Math.abs(regular.pitch-goofy.pitch)<1e-9)
  for(const [j,a] of regular.limbs.entries()){
   const b=goofy.limbs[j]
   for(const key of ['joint','knee','ankle','shoulder','elbow','hand','fingers'])mirrored(a[key],b[key])
   assert.ok(Math.abs(a.footYaw+b.footYaw-Math.PI)<1e-9)
   assert.equal(a.heel,b.heel)
  }
 }
})

test('Backside descent engages the heel rail and slips downhill before mid-height',async()=>{
 const {createRailContacts}=await import('./board.js')
 const sample=createRailContacts()
 for(const dir of [-1,1]){
  const frame=ridingFrame(height,1.97,dir)
  const pose=boardPose(frame,1.97,dir,dir)
  const [heel,toe]=dir===1?sample(frame.elevation,pose):sample(frame.elevation,pose).slice().reverse()
  assert.ok(heel[15].depth>.02 && toe[15].depth<0)
  const nose=frame.forward.clone().set(1,0,0).applyQuaternion(pose.rotation)
  assert.ok(Math.atan2(frame.forward.z,dir*frame.forward.x)-Math.atan2(nose.z,dir*nose.x)>.12)
  for(const u of [.5,1,1.5,2.5]){
   const f=ridingFrame(height,u,dir)
   const {rotation}=boardPose(f,u,dir,dir)
   nose.set(1,0,0).applyQuaternion(rotation)
   assert.ok(Math.abs(nose.x*f.forward.z-nose.z*f.forward.x)<1e-9)
  }
 }
})

test('Backside lead shoulder opens with the early rail change',()=>{
 for(const dir of [-1,1]){
  const entry=rideLine.backsideEntry
  const low=ridingFrame(height,.5,dir).p.y,high=ridingFrame(height,1.5,dir).p.y
  const start=ridingFrame(height,entry,dir)
  assert.ok((start.p.y-low)/(high-low)>.65)
  const before=boardPose(start,entry,dir,dir).body
  const u=entry+.08
  const after=boardPose(ridingFrame(height,u,dir),u,dir,dir).body
  assert.ok(before.shoulderAxis.x-after.shoulderAxis.x>.12)
 }
})

test('Bottom-turn shoulders sweep smoothly in both board and world space',()=>{
 const fps=60,frames=3.2*fps
 for(const dir of [-1,1])for(const face of [-1,1]){
  let previous
  for(let i=0;i<=frames;i++){
   const u=i/frames
   const {body,rotation}=boardPose(ridingFrame(height,u,dir),u,dir,face)
   const local=body.shoulderAxis
   const world=local.clone().applyQuaternion(rotation)
   if(previous){
    const speed=Math.max(local.angleTo(previous.local),world.angleTo(previous.world))*fps*180/Math.PI
    assert.ok(speed<105,`Shoulder speed reached ${speed}°/s at frame ${i} for ${dir},${face}`)
   }
   previous={local,world}
  }
 }
})

test('The rider extends between carves and loads the next turn across the seam',()=>{
 const compression=u=>rideStance(u,rideLine).compression
 assert.ok(compression(1.48)-compression(1.9)>.38)
 assert.ok(compression(.42)-compression(1.9)>.6)
 assert.ok(compression(1.9)>compression(.83))
 const before=rideStance(2-1e-5,rideLine),after=rideStance(2+1e-5,rideLine)
 // The bottom-turn load is already building at the loop seam.
 const seam=rideStance(0,rideLine).compression
 assert.ok(before.compression<seam && seam<after.compression)
 assert.ok(Math.abs(before.compression+after.compression-2*seam)<1e-8)
 assert.ok(Math.abs(before.descent-after.descent)<1e-6)
})

test('Frontside sweeps nose to tail once and backside rotates and unwinds',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  const pose=u=>boardPose(ridingFrame(height,u,dir),u,dir,face).body
  const front=dir===face?1.5:.5,back=2-front
  for(const apex of [front,back]){
   const low=pose(apex),exit=pose(apex+.32)
   assert.ok(exit.hip.y-low.hip.y>.14)
   assert.ok(low.limbs[0].heel-exit.limbs[0].heel>.15)
  }
  let previous=Infinity
  for(let i=-64;i<=12;i++){
   const [rear,lead]=pose(front+i/200).limbs
   const center=(rear.hand.x+lead.hand.x)/2
   assert.ok(center<previous)
   assert.ok(rear.hand.distanceTo(lead.hand)>.62)
   if(i===-64)assert.ok(center>.45)
   previous=center
  }
  assert.ok(previous<0)
  // At the heel-side apex the rear elbow folds as the lead arm reaches.
  const [rear,lead]=pose(back).limbs
  const flex=({shoulder,elbow,hand})=>Math.PI-shoulder.clone().sub(elbow).angleTo(hand.clone().sub(elbow))
  assert.ok(flex(rear)>1.1 && flex(rear)>flex(lead)+.5)
  const forearm=rear.hand.clone().sub(rear.elbow).normalize()
  const towardLead=lead.hand.clone().sub(rear.elbow).normalize()
  assert.ok(forearm.dot(towardLead)>.65)
  for(const axis of ['shoulderAxis','hipAxis']){
   const yaw=u=>Math.atan2(-face*pose(u)[axis].z,pose(u)[axis].x)
   assert.ok(yaw(back)>yaw(back-.48)+.42)
   assert.ok(yaw(back)>yaw(back+.48)+.42)
  }
 }
})

test('Arms lower and rise in one smooth cycle across both rail changes',()=>{
 const fps=60,frames=3.2*fps
 for(const dir of [-1,1])for(const face of [-1,1]){
  const front=dir===face?1.5:.5
  const cycle=Array.from({length:2*frames},(_,i)=>{
   const u=front+i/frames
   return boardPose(ridingFrame(height,u,dir),u,dir,face).body
  })
  for(const k of [0,1]){
   // Remove the crouch to measure the arm swing alone.
   const relative=(body,key)=>body.limbs[k][key].clone().sub(body.neck)
   assert.ok(relative(cycle[frames],'hand').y-relative(cycle[0],'hand').y>.3)
   for(const key of ['hand','elbow']){
    const points=cycle.map(body=>relative(body,key))
    for(const [i,p] of points.entries()){
     const before=points[(i+points.length-1)%points.length]
     const after=points[(i+1)%points.length]
     const acceleration=before.clone().add(after).addScaledVector(p,-2).length()*fps**2
     assert.ok(acceleration<5,`${key} acceleration reached ${acceleration} m/s² at frame ${i}`)
    }
   }
  }
 }
})

test('Arms clear the torso throughout the stroke, including the return',()=>{
 for(const dir of [-1,1])for(const face of [-1,1])for(let i=0;i<400;i++){
  const u=i/200
  const {body}=boardPose(ridingFrame(height,u,dir),u,dir,face)
  for(const {shoulder,elbow,hand,fingers} of body.limbs){
   const tip=hand.clone().addScaledVector(fingers,.13)
   // Exclude the socket, where the upper arm joins the shoulder.
   for(const [a,b,start] of [[shoulder,elbow,5],[elbow,hand,0],[hand,tip,0]]){
    for(let j=start;j<=10;j++){
     const point=a.clone().lerp(b,j/10).sub(body.hip)
     const along=Math.min(.46,Math.max(-.05,point.dot(body.torsoUp)))
     assert.ok(point.addScaledVector(body.torsoUp,-along).length()>.23)
    }
   }
  }
 }
})

test('Head, shoulders and hips follow one rise and fall per lap of the ride cycle',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  const frames=Array.from({length:400},(_,i)=>{
   const u=i/200
   const frame=ridingFrame(height,u,dir)
   const {body,position,rotation}=boardPose(frame,u,dir,face)
   return {body,position,rotation}
  })
  for(const joint of ['hip','neck','head']){
   const deck=frames.map(({body})=>body[joint].y)
   const world=frames.map(({body,position,rotation})=>
    body[joint].clone().applyQuaternion(rotation).y+position.y)
   // Two compressions relative to the deck, one per turn. In the pool
   // the whole body travels up and down the wave only once.
   for(const [heights,count] of [[deck,2],[world,1]]){
    const peaks=heights.filter((y,i)=>y>heights[(i+399)%400] && y>=heights[(i+1)%400])
    assert.equal(peaks.length,count,`${joint} for ${dir},${face} in ${count===2?'deck':'pool'} space`)
   }
  }
 }
})

test('One hip compression follows the board through the crest in every setup',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  const samples=Array.from({length:181},(_,i)=>{
   const u=1+i/200
   const frame=ridingFrame(height,u,dir)
   return {deck:frame.p.y,hip:boardPose(frame,u,dir,face).body.hip.y}
  })
  const crest=samples.reduce((a,b)=>a.deck>b.deck?a:b)
  const low=samples.reduce((a,b)=>a.hip<b.hip?a:b)
  assert.ok(Math.abs(samples.indexOf(low)-samples.indexOf(crest))<=12)
  assert.ok(samples[0].hip-low.hip>.17 && samples.at(-1).hip-low.hip>.08)
  for(let i=1;i<samples.length;i++){
   const delta=samples[i].hip-samples[i-1].hip
   assert.ok(i<=samples.indexOf(low)?delta<=0:delta>=0)
  }
 }
})

test('Weight transfer keeps the rider planted and joints continuous across the loop',()=>{
 for(const dir of [-1,1])for(const face of [-1,1]){
  const pose=t=>boardPose(ridingFrame(height,t,dir),t,dir,face).body
  const crouch=pose(.47),rise=pose(.94)
  assert.ok(rise.hip.y-crouch.hip.y>.24)
  assert.ok(rise.hip.x-crouch.hip.x>.24)
  // The rear leg folds farther while the lead leg steers the nose.
  const bend=({joint,knee,ankle})=>Math.PI-joint.clone().sub(knee).angleTo(ankle.clone().sub(knee))
  const [rear,lead]=pose(1.54).limbs
  assert.ok(bend(rear)-bend(lead)>.65)
  assert.ok(bend(rear)-bend(pose(1.8).limbs[0])>.35)
  assert.ok(bend(lead)>1)
  const contact=({ankle,heel,footYaw})=>{
   const reach=.095*Math.cos(heel)-.048*Math.sin(heel)
   return ankle.clone().set(
    ankle.x+reach*Math.sin(footYaw),
    ankle.y-.048*Math.cos(heel)-.095*Math.sin(heel),
    ankle.z+reach*Math.cos(footYaw))
  }
  const planted=crouch.limbs.map(contact)
  if(dir===face){
   // On the backside drop the front leg accepts the load before the
   // rear knee folds more deeply over the fins.
   const entry=pose(.2).limbs
   assert.ok(bend(entry[1])>bend(crouch.limbs[1])+.1)
   assert.ok(bend(crouch.limbs[0])>bend(entry[0])+.3)
  }
  let previous=pose(1.995)
  for(let i=0;i<=400;i++){
   const body=pose(i/200)
   for(const [j,l] of body.limbs.entries()){
    const last=previous.limbs[j]
    assert.ok(l.hand.distanceTo(last.hand)<.05)
    assert.ok(l.knee.distanceTo(last.knee)<.03)
    assert.ok(Math.abs(l.joint.distanceTo(l.knee)-.456)<1e-5)
    assert.ok(Math.abs(l.ankle.distanceTo(l.knee)-.427)<1e-5)
    assert.ok(contact(l).distanceTo(planted[j])<1e-9)
    assert.ok(l.heel>=0 && l.heel<.58)
    if(j===1)assert.equal(l.heel,0)
   }
   previous=body
  }
 }
})

test('Rail spray follows the submerged edge, reverses with roll and stops on release',async()=>{
 const {Scene,Quaternion,Vector3}=await import('three')
 const {createSpray}=await import('./spray.js')
 const {createRailContacts,createWakeSources}=await import('./board.js')
 const scene=new Scene()
 const spray=createSpray(scene,{domElement:{height:720}})
 const mist=scene.getObjectByName('pool-spray')
 const {position,style}=mist.geometry.attributes
 const {railCount,wakeEnd}=mist.userData
 const sample=createRailContacts(),wake=createWakeSources()
 const frame={p:new Vector3(0,0,32),forward:new Vector3(1,0,0),elevation:()=>0,angle:0}
 function plume(angle){
  const pose={
   position:new Vector3(0,.035,32),
   rotation:new Quaternion().setFromAxisAngle(frame.forward,angle)
  }
  const sources=wake(frame.elevation,pose)
  spray.update(frame,1,.5,sample(frame.elevation,pose),sources)
  for(const source of sources)assert.ok(source.z>0)
  // Isolate each source to verify that none depends on the rail spray.
  if(angle===0){
   for(const tip of sources){
    const isolated=sources.map(s=>s===tip?s:s.clone().setZ(0))
    spray.update(frame,1,.5,sample(frame.elevation,pose),isolated)
    let visible=0
    for(let i=railCount;i<wakeEnd;i++){
     if(style.getY(i)<=0)continue
     assert.ok(position.getX(i)<tip.x)
     visible++
    }
    assert.ok(visible>0)
   }
  }
  let alpha=0
  for(let i=0;i<railCount;i++){
   if(style.getY(i)===0)continue
   assert.ok((position.getZ(i)-32)*angle>0)
   alpha+=style.getY(i)
  }
  return alpha
 }
 assert.equal(plume(0),0)
 assert.ok(plume(.12)>0)
 assert.ok(plume(.44)>plume(.12))
 assert.ok(plume(-.44)>0)
 assert.equal(plume(0),0)
})
