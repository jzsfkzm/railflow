import {Vector3, Quaternion, MathUtils} from 'three'
import {rideStance} from './line.js'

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
  yaw:(.77+.80*chest+.07*chest*chest),
  twist:(.37+.42*pelvis+.06*pelvis*pelvis)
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
function arm(k,neck,shoulderAxis,front,vertical,rail,drive,drop,sweep,pivot){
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
 reach.z+=(lead?-.34*low-.16*free:.19*low)
 // The front arm opens into the next line. Let the trailing elbow fold
 // toward the ribs before the hand swings through behind the shoulders.
 reach.addScaledVector(vertical,(lead?.18:-.14)*sweep)
 reach.x+=lead?.095*sweep:-.14*sweep
 // Spread the arms through the pivot, then reach into the descent.
 reach.addScaledVector(shoulderAxis,k*.18*pivot)
 reach.addScaledVector(vertical,(.27+.34*low)*pivot)
 const extension=.435+.107*low+.091*free+.028*drive+.05*pivot
 reach.normalize().multiplyScalar(clamp(extension+(lead?.04:-.068)*sweep,.355,.567))
 const hand=shoulder.clone().add(reach)
 const pole=shoulderAxis.clone().multiplyScalar(k*.8)
  .addScaledVector(vertical,-.66).addScaledVector(front,-.63)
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
 // The shoulders initiate the turn, then the torso banks and the hips
 // transfer pressure to the feet.
 const pressure=nose>0?rideLine.backsidePressure:rideLine.pressure
 const torso=nose>0?rideLine.rail(u):rideLine(u).load
 const shoulderLead=.06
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
 const {yaw,twist}=rotation(nose,shoulders,load)
 // The front leg receives the drop. Move the load aft only as the
 // board approaches the trough, so the knees flex in sequence.
 const frontLoad=Math.max(0,pressure(u+.19))
 const drive=1-compression
 const balance=vertical.clone().sub(up)
 // Sink over the fins under load and drive forward as the rail releases.
 // Keep the extra depth in the carve so the drop stays relatively tall.
 const hip=V(-.034+shift*1.15+.088*frontLoad-.035*Math.max(0,load),.933-.35*compression-.068*compression**2,
   .063*rail-.085*compression+.047*frontLoad)
 hip.addScaledVector(balance,lerp(.095,.045,descent))
 // The shoulders anticipate the switch. Bank tracks the board itself,
 // passing upright at the rail change and peaking at each reversal.
 const fold=rideStance(u+.045,rideLine).compression
 const bank=-nose*torso*(.62-.13*torso)
 const flex=.15+.08*descent+.23*fold+.30*fold*sin(yaw)+.04*pivot
 const pitchBalance=.54*Math.asin(clamp(vertical.x,-1,1))
 const across=V(0,-vertical.z,vertical.y).normalize()
 const forward=vertical.clone().cross(across)
 const torsoUp=vertical.clone().multiplyScalar(cos(bank))
  .addScaledVector(across,sin(bank)).addScaledVector(forward,Math.tan(flex-pitchBalance)).normalize()
 // Carry the shoulders through the lean without distorting chest yaw.
 const shoulderAxis=lateral(yaw).applyQuaternion(new Quaternion().setFromUnitVectors(up,torsoUp))
 shoulderAxis.applyAxisAngle(torsoUp,.21*rail+.11*(drive-descent))
 const hipNormal=vertical.clone().lerp(up,.84+.1*descent)
 hipNormal.x+=.23*frontLoad+.12*load-.08*descent+.18*shift-.3*pivot
 const hipAxis=lateral(twist).projectOnPlane(hipNormal.normalize()).normalize()
 const legs=[-1,1].map(k=>{
  const ankle=V(.37*k-.04,k<0?.103:.094,0)
  const footYaw=k>0?.52:.27
  // Rotate around the ball of the foot without skating across the pad.
  // The front foot stays flat throughout.
  const heel=k>0?0:compression*(.37+.03*rail+.06*descent)+.16*compression**3+.14*pivot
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
 const sweep=pressure(u+.12)-pressure(u-.06)
 const limbs=legs.map(({k,ankle,offset,heel,footYaw})=>{
  const joint=hip.clone().add(offset)
  const tuck=.095+.38*compression+.08*descent+.36*pivot+.14*Math.max(0,-rail)
  const bend=V(k>0?.62+.72*compression-.16*rail+.12*pivot:tuck,0,1)
  const arms=-nose*pressure(u+(k>0?.075:-.015))
  const knee=hinge(joint,ankle,bend,.456,.427)
  return {joint,knee,ankle,heel,footYaw,...arm(k,neck,shoulderAxis,front,vertical,arms,drive,descent,sweep,pivot)}
 })
 return {hip,neck,hipAxis,shoulderAxis,torsoUp,fold,head,headUp,right,pitch,limbs}
}
