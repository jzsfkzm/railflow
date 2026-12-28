import {Vector3, Quaternion, MathUtils} from 'three'
import {rideStance,turnLead} from './line.js'

const V=(x,y,z)=>new Vector3(x,y,z)
const up=V(0,1,0)
const {sin,cos}=Math
const {clamp,lerp}=MathUtils
const lateral=yaw=>V(cos(yaw),0,-sin(yaw))

function rotation(nose,shoulders,hips){
 // A heel-side carve opens farther over the leading shoulder. On the
 // toe side the chest can already see the wave.
 const chest=nose*shoulders
 const pelvis=nose*hips
 return {
  yaw:.73+.80*chest+.36*chest**2,
  twist:.36+.54*pelvis+.26*pelvis**2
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

// A scythe stroke travels nose to tail along the toe rail. The hands
// follow the same arc, separated along its tangent like two grips.
function arm(k,neck,shoulderAxis,front,torsoUp,vertical,turn,sweep,stroke){
 const lead=k>0
 const shoulder=neck.clone().addScaledVector(shoulderAxis,.174*k)
 const open=Math.max(0,-turn)
 const reach=shoulderAxis.clone().multiplyScalar(k*(.35+.14*open))
  .addScaledVector(front,.18+.14*open)
  .addScaledVector(vertical,-.26+.16*open+(lead?.10:-.10)*sweep)
 reach.x+=lead?.12:.16*open
 reach.setLength(.47+.055*open)
 const {angle,weight}=stroke
 const target=V(neck.x+.48*sin(angle)+k*.38*cos(angle),
   neck.y-.31+.09*sin(angle)**2-.035*k,
   neck.z+.10+.32*cos(angle)-k*.31*sin(angle))
 reach.lerp(target.sub(shoulder),weight)
 // Work in the rotating chest frame. Keep the wrist in front of
 // the ribs and bend each elbow outward as its hand crosses the chest.
 const outward=torsoUp.clone().cross(front).normalize().multiplyScalar(k)
 function clearance(axis,limit){
  const gap=limit-reach.dot(axis)
  reach.addScaledVector(axis,.5*(gap+Math.hypot(gap,.05)))
 }
 clearance(front,.21)
 clearance(outward,.11)
 const span=reach.length()
 const length=.31+.5*(Math.hypot(span-.31,.065)-Math.hypot(span-.565,.065)+.255)
 const hand=shoulder.clone().add(reach.setLength(length))
 const pole=outward.clone().multiplyScalar(1.25)
  .addScaledVector(torsoUp,-.53).addScaledVector(front,-.63)
 const elbow=hinge(shoulder,hand,pole,.31,.275)
 const fingers=hand.clone().sub(elbow).normalize().addScaledVector(vertical,-.26).normalize()
 return {shoulder,elbow,hand,fingers}
}

// All coordinates are in the deck frame. Only the gravity vector and the
// point ahead on the wave need converting from the world frame.
export function riderPose(u,nose,face,vertical,aim,rideLine){
 // Regular-left is the base (+1). Switching waves reverses rail use,
 // while switching stance also reflects the skeleton across the deck.
 // Keep the lead and rear chains intact, including their different timing.
 if(face>0)return basePose(u,nose,vertical,aim,rideLine)
 const mirror=v=>v.set(v.x,v.y,-v.z)
 const body=basePose(u,-nose,mirror(vertical.clone()),mirror(aim.clone()),rideLine)
 for(const v of [body.hip,body.neck,body.hipAxis,body.shoulderAxis,body.torsoUp,body.head,body.headUp])mirror(v)
 // A cross product changes handedness under reflection.
 mirror(body.right).negate()
 for(const limb of body.limbs){
  for(const v of [limb.joint,limb.knee,limb.ankle,limb.shoulder,limb.elbow,limb.hand,limb.fingers])mirror(v)
  limb.footYaw=Math.PI-limb.footYaw
 }
 return body
}

function basePose(u,nose,vertical,aim,rideLine){
 const {compression,descent,shift,pivot}=rideStance(u,rideLine)
 // Pressure already includes the hip lead. Advance shoulders and arms
 // by the remaining interval between the upper body and the pelvis.
 const pressure=nose>0?rideLine.backsidePressure:rideLine.pressure
 const torso=nose>0?rideLine.rail(u):rideLine(u).load
 const shoulderLead=turnLead.upper-turnLead.hips
 let shoulders=pressure(u+shoulderLead)
 // Open the lead shoulder earlier on the backside drop. Begin the
 // extra rotation as the heel rail engages and rejoin the regular arc at its peak.
 const phase=u-2*Math.floor((u-rideLine.backsideEntry)/2)
 const peak=rideLine.lowerPressurePeak-shoulderLead
 if(nose>0 && phase>rideLine.backsideEntry && phase<peak){
  const progress=(phase-rideLine.backsideEntry)/(peak-rideLine.backsideEntry)
  const opening=.5-.5*cos(Math.PI*Math.min(1,progress*2))
  shoulders+=.40*opening*(1-shoulders)
 }
 const load=pressure(u),rail=-nose*load
 // The pelvis follows the same stroke a little later.
 const beat=Math.PI*(u+turnLead.upper-(nose>0?1.5:.5))
 const strokeAt=angle=>sin(angle)*Math.max(0,cos(angle))**2
 const pose=rotation(nose,shoulders,load)
 const twist=pose.twist-.66*strokeAt(beat-Math.PI*shoulderLead)
 const yaw=pose.yaw-1.22*strokeAt(beat)
 const stroke={angle:-1.42*sin(beat),weight:MathUtils.smootherstep(cos(beat),-.50,.96)}
 // The front leg receives the drop. Move the load aft only as the
 // board approaches the trough, so the knees flex in sequence.
 const frontLoad=Math.max(0,pressure(u+.19))
 const frontside=Math.max(0,-nose*torso)**2
 const open=Math.max(0,nose*torso)**2
 const drive=1-compression
 const balance=vertical.clone().sub(up)
 // Sink over the fins under load and drive forward as the rail releases.
 // Keep the extra depth in the carve so the drop stays relatively tall.
 const hip=V(-.034+shift*1.15+.088*frontLoad-.061*Math.max(0,load)**3,.933-.35*compression-.068*compression**2,
   .077*rail-.116*compression+.047*frontLoad)
 hip.addScaledVector(balance,lerp(.095,.045,descent))
 // The shoulders anticipate the switch. Bank tracks the board itself,
 // passing upright at the rail change and peaking at each reversal.
 const fold=rideStance(u+.045,rideLine).compression
 const bank=-nose*torso*(.62-.13*torso)+.05*frontside
 const flex=.12+.055*descent+.35*fold+.19*fold*sin(yaw)+.10*pivot-.19*open
 const pitchBalance=.54*Math.asin(clamp(vertical.x,-1,1))
 const across=V(0,-vertical.z,vertical.y).normalize()
 const forward=vertical.clone().cross(across)
 const torsoUp=vertical.clone().multiplyScalar(cos(bank))
  .addScaledVector(across,sin(bank)).addScaledVector(forward,Math.tan(flex-pitchBalance)).normalize()
 // Carry the shoulders through the lean without distorting chest yaw.
 const shoulderAxis=lateral(yaw).applyQuaternion(new Quaternion().setFromUnitVectors(up,torsoUp))
 shoulderAxis.applyAxisAngle(torsoUp,.21*rail+.11*(drive-descent)+.30*open)
 // Let the shoulders unwind with the pelvis rather than lifting a hand overhead.
 const chestForward=shoulderAxis.clone().cross(torsoUp).normalize()
 shoulderAxis.applyAxisAngle(chestForward,.08*rail+.12*open)
 const hipNormal=vertical.clone().lerp(up,.84+.1*descent)
 hipNormal.x+=.23*frontLoad+.12*load-.08*descent+.18*shift-.3*pivot
 const hipAxis=lateral(twist).projectOnPlane(hipNormal.normalize()).normalize()
 const legs=[-1,1].map(k=>{
  const ankle=V(.37*k-.04,k<0?.103:.094,0)
  const footYaw=k>0?.52:.39
  // Rotate around the ball of the foot without skating across the pad.
  // The front foot stays flat throughout.
  const heel=k>0?0:compression*(.29+.074*rail+.04*descent)+.18*compression**3+.08*pivot
  const advance=.095*(1-cos(heel))+.048*sin(heel)
  ankle.x+=sin(footYaw)*advance
  ankle.z+=cos(footYaw)*advance
  ankle.y+=.095*sin(heel)-.048*(1-cos(heel))
  const offset=hipAxis.clone().multiplyScalar(.095*k)
  // Limit pelvis height by the longer reach, keeping a little flex in
  // both knees at full extension. Never lengthen a leg to reach the deck.
  const dx=hip.x+offset.x-ankle.x,dz=hip.z+offset.z
  const limit=ankle.y-offset.y+Math.sqrt(.845**2-dx*dx-dz*dz)
  // Smoothly approach the reach limit instead of abruptly locking a knee.
  const blend=Math.max(0,.045-Math.abs(hip.y-limit))
  hip.y=Math.min(hip.y,limit)-blend*blend/.18
  return {k,ankle,offset,heel,footYaw}
 })
 const neck=hip.clone().addScaledVector(torsoUp,.46)
 const front=shoulderAxis.clone().cross(torsoUp)
 const headUp=vertical.clone().lerp(torsoUp,.21+.16*fold).normalize()
 const head=neck.clone().addScaledVector(headUp,.168).addScaledVector(front,.044)
 // Look ahead at the exit while keeping neck rotation bounded. Pitch
 // follows the next section of the wave independently of the shoulders.
 const chest=Math.atan2(front.x,front.z)
 const delta=Math.atan2(aim.x,aim.z)-chest
 const gaze=chest+clamp(Math.atan2(sin(delta),cos(delta)),-1.34,1.34)
 const right=headUp.clone().cross(V(sin(gaze),0,cos(gaze))).normalize()
 const target=aim.clone().addScaledVector(vertical,.48).sub(head).normalize()
 const pitch=clamp(Math.asin(target.dot(headUp)),-.52,.31)
 // Offset each arm independently relative to the chest and pelvis.
 const armPhase=u+shoulderLead
 const sweep=pressure(armPhase+.12)-pressure(armPhase-.06)
 const limbs=legs.map(({k,ankle,offset,heel,footYaw})=>{
  const joint=hip.clone().add(offset)
  const tuck=.12+.40*compression+.055*descent+.23*pivot+.18*Math.max(0,-rail)
  const bend=V(k>0?.55+.62*compression-.22*rail+.09*pivot:tuck,0,1)
  const arms=-nose*pressure(armPhase)
  const knee=hinge(joint,ankle,bend,.456,.427)
  return {joint,knee,ankle,heel,footYaw,...arm(k,neck,shoulderAxis,front,torsoUp,vertical,arms,sweep,stroke)}
 })
 return {hip,neck,hipAxis,shoulderAxis,torsoUp,fold,head,headUp,right,pitch,limbs}
}
