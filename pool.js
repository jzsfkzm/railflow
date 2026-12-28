import * as T from 'three'
import {inner,outer,paddleFrame,lastFrame,resetFrames} from './wavemaker.js'
import {lane,courseFor,run,turnLead} from './line.js'
import recorded from './pool-samples.json' with {type:'json'}
import {riderPose} from './rider.js'

export {lane}
const tau=2*Math.PI
const lerp=T.MathUtils.lerp

// A pulse travels out from each paddle. Index the same radial simulation
// at successive times around the ring, like firing a bank of phased pistons.
// Positions are in metres, measured heights in millimetres.
export function smoothRow(row,rest){
 return row.map((_,j)=>{
  let sum=0
  for(let k=-3;k<=3;k++)sum+=(4-Math.abs(k))*row[Math.max(0,Math.min(row.length-1,j+k))]
  return (sum/16-rest)/1000
 })
}

// Catmull–Rom passes through every measured height and shares a tangent
// across adjacent cells, so the board's tilt changes smoothly at each join.
function radialHeight(row,j,t){
 const a=row[Math.max(0,j-1)],b=row[j],c=row[j+1],d=row[Math.min(row.length-1,j+2)]
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}

export function poolSurface(frames=recorded){
 const count=frames.length, bins=frames[0].length
 if(count!==lastFrame+1||bins<2||frames.some(row=>row.length!==bins||!row.every(Number.isFinite)))
  throw Error('Incomplete pool simulation')
 const spacing=(outer-inner)/bins
 const rest=frames[0].reduce((a,b)=>a+b,0)/bins
 // Smooth particle-scale noise before computing contact normals. Blend
 // the final wall reflection into the settled start across the reset gap.
 const samples=frames.map(row=>smoothRow(row,rest))
 function height(angle,radius){
  const phase=paddleFrame(angle)
  const cell=T.MathUtils.clamp((radius-inner)/spacing-.5,0,bins-1)
  const i=Math.floor(phase), j=Math.min(bins-2,Math.floor(cell))
  const reset=i>=lastFrame
  const a=radialHeight(samples[reset?lastFrame:i],j,cell-j)
  const b=radialHeight(samples[reset?0:i+1],j,cell-j)
  return lerp(a,b,reset?(phase-lastFrame)/resetFrames:phase-i)
 }
 return height
}

export function ridingFrame(height,u,dir){
 const rideLine=courseFor(height)
 const {along:origin,load,radialSpeed}=rideLine(u)
 const angle=dir*origin/lane
 const elevation=(x,z)=>height(dir*Math.atan2(x,z),Math.hypot(x,z))
 function path(t){
  const {along,across}=rideLine(t)
  const a=(along-origin)/lane,r=lane+across
  return new T.Vector3(dir*Math.sin(a)*r,height(a,r),Math.cos(a)*r)
 }
 const p=path(u)
 // Fit a tangent over the board's contact patch, so isolated particles
 // don't throw the board off balance. The lesson supplies steering only.
 const d=.32
 const normal=new T.Vector3(elevation(-d,p.z)-elevation(d,p.z),2*d,
  elevation(0,p.z-d)-elevation(0,p.z+d)).normalize()
 // Keep the intended horizontal heading and solve the vertical component
 // on the sampled water tangent, including the rail changes.
 const forward=new T.Vector3(dir*run*p.z/lane,0,radialSpeed)
 forward.y=-forward.dot(normal)/normal.y
 forward.normalize()
 const across=forward.clone().cross(normal)
 return {p,forward,normal,across,angle,elevation,path,load,rideLine}
}

export function boardPose(frame,u,dir,face){
 const {p,forward,normal,across,path}=frame
 const surfaceRotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(forward,normal,across))
 // Keep the board's heading and rail angle while taking 30% off the
 // local slope's pitch. Rotate around the horizontal transverse axis.
 const transverse=new T.Vector3(-forward.z,0,forward.x).normalize()
 surfaceRotation.premultiply(new T.Quaternion().setFromAxisAngle(transverse,-.30*Math.asin(forward.y)))
 // Turn the nose across the face while the wake follows travel. The
 // tail slips downhill until the fins regain their line at the trough.
 const backside=dir===face
 const slip=backside?dir*.15*frame.rideLine.drift(u):0
 surfaceRotation.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),slip))
 const roll=-dir*.44*(backside?frame.rideLine.rail(u):frame.load)
 const rotation=surfaceRotation.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),roll))
 const counter=rotation.clone().invert()
 const vertical=new T.Vector3(0,1,0).applyQuaternion(counter)
 // Look along the upcoming line before the arms start to sweep.
 const sight=u+turnLead.head
 const aim=path(sight+.66).sub(path(sight)).applyQuaternion(counter)
 const body=riderPose(u,dir,face,vertical,aim,frame.rideLine)
 return {surfaceRotation,roll,rotation,vertical,body,position:p.clone().addScaledVector(normal,.035)}
}

export function waterGeometry(height){
 const strips=684,rows=160
 const geo=new T.PlaneGeometry(1,1,strips,rows)
 const pos=geo.attributes.position
 for(let j=0;j<=rows;j++){
  const r=inner+(outer-inner)*j/rows
  for(let i=0;i<=strips;i++){
   const a=tau*i/strips
   pos.setXYZ(j*(strips+1)+i,Math.sin(a)*r,height(a,r),Math.cos(a)*r)
  }
 }
 // The first and last vertex columns share a normal at the lap boundary.
 geo.computeVertexNormals()
 const n=geo.attributes.normal
 for(let i=0;i<pos.count;i+=strips+1){
  const average=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,i+strips)).normalize()
  n.setXYZ(i,...average)
  n.setXYZ(i+strips,...average)
 }
 return geo
}
