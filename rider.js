import {Vector3, MathUtils} from 'three'
import {railLoad,rideStance} from './line.js'

const V=(x,y,z)=>new Vector3(x,y,z)
const up=V(0,1,0)
const {sin,cos}=Math
const {smoothstep,clamp,lerp}=MathUtils
const lateral=yaw=>V(cos(yaw),0,-sin(yaw))

// One clock for the whole body. Overlap the end of one manoeuvre with
// preparation for the next. Delays wrap even when scrubbing through zero.
function turnAt(u){
 const t=u-2*Math.floor(u/2)
 const bottom=smoothstep(t,0,.49)-smoothstep(t,.62,1)
 const top=smoothstep(t,1,1.42)-smoothstep(t,1.5,2)
 return bottom-top
}
export function rotation(u,nose,face){
 // A heel-side carve opens farther over the leading shoulder. On the
 // toe side the chest can already see the wave.
 const chest=face*nose*turnAt(u+.045)
 const pelvis=face*nose*turnAt(u-.075)
 return {
  yaw:face*(.76+.74*chest+.15*chest*chest),
  twist:face*(.36+.35*pelvis+.065*pelvis*pelvis)
 }
}

// Fix the endpoints of a two-link chain and put the joint on the circle
// where the two spheres meet. The bend direction picks a point on it.
function hinge(start,end,bend,a,b){
 const axis=end.clone().sub(start)
 const span=axis.length()
 axis.divideScalar(span)
 const along=(a*a-b*b+span*span)/(2*span)
 const out=Math.sqrt(Math.max(0,a*a-along*along))
 return start.clone().addScaledVector(axis,along)
  .addScaledVector(bend.projectOnPlane(axis).normalize(),out)
}

// The low hand is the trailing hand on toes, and the leading hand on
// heels. Let the opposite arm open for balance, then recover with a soft
// elbow. The hands lag behind the shoulder turn.
function arm(k,neck,shoulderAxis,front,vertical,face,rail,drive,drop){
 const lead=k>0
 const shoulder=neck.clone().addScaledVector(shoulderAxis,.174*k)
 const low=lead?Math.max(0,-rail):Math.max(0,rail)
 const free=lead?Math.max(0,rail):Math.max(0,-rail)
 const reach=shoulderAxis.clone().multiplyScalar(k*(.33-.22*low+.08*free))
  .addScaledVector(front,.18+(lead?.05:.10)*free+.17*low)
  .addScaledVector(vertical,-.29-.18*low+.24*free+.18*drive-.045*drop)
 // Send the opening hand over the heel rail. The trailing hand sweeps
 // forward as the surfer squares up, rather than locking to the chest.
 reach.x+=lead?.09*drive:.19*free
 reach.z+=face*(lead?-.34*low-.16*free:.19*low)
 reach.normalize().multiplyScalar(.49+.063*low+.047*free+.012*drive)
 const hand=shoulder.clone().add(reach)
 const pole=shoulderAxis.clone().multiplyScalar(k*.8)
  .addScaledVector(vertical,-.66).addScaledVector(front,-.63)
 const elbow=hinge(shoulder,hand,pole,.31,.275)
 const fingers=hand.clone().sub(elbow).normalize().addScaledVector(vertical,-.26).normalize()
 return {shoulder,elbow,hand,fingers}
}

// All coordinates are in the deck frame. Only the gravity vector and the
// point ahead on the wave need converting from the world frame.
export function riderPose(u,nose,face,vertical,aim){
 const {compression,descent}=rideStance(u)
 const {yaw,twist}=rotation(u,nose,face)
 const load=railLoad(u),rail=-nose*face*load
 const drive=1-compression
 const balance=vertical.clone().sub(up)
 const hip=V(-.058-.041*load*load+.053*descent,.906-.275*compression,
  face*(.078*rail-.109*compression))
 hip.addScaledVector(balance,lerp(.255-.109*compression,.121,descent))
 hip.x-=.1*balance.x*descent
 // Flex through the hip toward the chest's heading, with the pelvis
 // further back on the heels. Follow the pitch of the deck on the drop.
 const hingeAngle=.14+.31*compression+.10*Math.max(0,rail)
 const torsoUp=V(.07+.14*descent+sin(yaw)*face*hingeAngle,1,
   cos(yaw)*face*hingeAngle+face*.14*rail)
  .addScaledVector(balance,.42-.23*descent).normalize()
 const shoulderAxis=lateral(yaw).projectOnPlane(torsoUp).normalize()
 const hipNormal=vertical.clone().lerp(up,.56+.31*descent)
 hipNormal.x+=.10*load-.09*descent
 const hipAxis=lateral(twist).projectOnPlane(hipNormal.normalize()).normalize()
 const legs=[-1,1].map(k=>{
  const ankle=V(.37*k-.04,k<0?.103:.094,0)
  const footYaw=face*(k>0?.52:.27)
  // Rotate around the ball of the foot without skating across the pad.
  // The front foot stays flat throughout.
  const heel=k>0?0:compression*(.14+.09*rail+.12*descent)
  const advance=.095*(1-cos(heel))+.048*sin(heel)
  ankle.x+=sin(footYaw)*advance
  ankle.z+=cos(footYaw)*advance
  ankle.y+=.095*sin(heel)-.048*(1-cos(heel))
  const offset=hipAxis.clone().multiplyScalar(.095*k)
  // Limit pelvis height by the longer reach, keeping a little flex in
  // both knees at full extension. Never lengthen a leg to reach the deck.
  const dx=hip.x+offset.x-ankle.x,dz=hip.z+offset.z
  const limit=ankle.y-offset.y+Math.sqrt(.865**2-dx*dx-dz*dz)
  hip.y=Math.min(hip.y,limit)
  return {k,ankle,offset,heel,footYaw}
 })
 const neck=hip.clone().addScaledVector(torsoUp,.46)
 const front=shoulderAxis.clone().cross(torsoUp).multiplyScalar(face)
 const headUp=vertical.clone().lerp(torsoUp,.29+.16*descent).normalize()
 const head=neck.clone().addScaledVector(headUp,.168).addScaledVector(front,.044)
 // Look ahead at the exit while keeping neck rotation bounded. Pitch
 // follows the next section of the wave independently of the shoulders.
 const chest=Math.atan2(front.x,front.z)
 const delta=Math.atan2(aim.x,aim.z)-chest
 const gaze=chest+clamp(Math.atan2(sin(delta),cos(delta)),-1.34,1.34)
 const right=headUp.clone().cross(V(sin(gaze),0,cos(gaze))).normalize()
 const target=aim.clone().addScaledVector(vertical,.48).sub(head).normalize()
 const pitch=clamp(Math.asin(target.dot(headUp)),-.52,.31)
 const arms=-nose*face*turnAt(u-.025)
 const limbs=legs.map(({k,ankle,offset,heel,footYaw})=>{
  const joint=hip.clone().add(offset)
  const tuck=.04+.205*compression+.082*descent+.165*Math.max(0,-rail)
  const bend=V(k>0?.47+.12*drive:tuck,0,face)
  const knee=hinge(joint,ankle,bend,.456,.427)
  return {joint,knee,ankle,heel,footYaw,...arm(k,neck,shoulderAxis,front,vertical,face,arms,drive,descent)}
 })
 return {hip,neck,hipAxis,shoulderAxis,torsoUp,head,headUp,right,pitch,limbs}
}
