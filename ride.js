import {arena} from './arena.js'
import {poolWater} from './pool-water.js'
import {ridingFrame,boardPose} from './pool.js'
import {createDiagrams} from './orientation.js'
import * as T from 'three'
const V=(...a)=>new T.Vector3(...a)
const {PI,sin,cos}=Math
const mint=0x8ed8c6, suit=0x101f30
const scene=new T.Scene(), overview=new T.PerspectiveCamera(38,1,.05,300)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.05
const surface=renderer.domElement
surface.id='pool'
// Let the live camera layout hide this canvas, including letterboxed areas.
surface.style.removeProperty('display')
document.querySelector('#stage').prepend(surface)
scene.background=new T.Color(0xcbe5ee)
scene.fog=new T.FogExp2(0xc6dce1,.008)
scene.add(new T.HemisphereLight(0xebf8ff,0xa0c9d5,1.98))
const sun=new T.DirectionalLight(0xffefd7,2.25)
sun.target.position.set(0,0,33)
sun.position.set(-5,9,37)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:1,far:23})
sun.shadow.mapSize.set(1024,1024)
sun.shadow.normalBias=.012
sun.shadow.bias=-.0003
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
scene.add(sun,sun.target)
export const cameras=['Chase','Side','Above','Deck','Arena']
export let sceneryVersion=0
const {hall,advance}=arena()
scene.add(hall)
const pool=poolWater(scene,renderer,()=>sceneryVersion++)
function mesh(parent,geometry,color,roughness=.68){
 const obj=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide}))
 obj.castShadow=obj.receiveShadow=true
 parent.add(obj)
 return obj
}
const board=new T.Group()
const waterSurface=new T.Object3D()
waterSurface.name='water-surface'
scene.add(waterSurface)
waterSurface.add(board)
// Fixed mount in board space. Both ends are on the stringer's plane
// (local Z = 0), so pitch, yaw and roll are inherited without any lag.
const chase=new T.PerspectiveCamera(53,1,.05,300)
chase.position.set(-3.85,1.97,0)
chase.lookAt(0,.9,0)
board.add(chase)
const sphere=new T.SphereGeometry(1,20,14), cylinder=new T.CylinderGeometry(1,1,1,14)
function ball(parent,color,x,y,z){
 const m=mesh(parent,sphere,color)
 m.scale.set(x,y,z)
 return m
}
const up=V(0,1,0)
function limb(color,r){
 const m=mesh(board,cylinder,color)
 return (a,b)=>{
  const delta=b.clone().sub(a)
  m.position.lerpVectors(a,b,.5)
  m.scale.set(r,delta.length(),r)
  m.quaternion.setFromUnitVectors(up,delta.normalize())
 }
}
// Cross sections taper to a point at both ends and rise at the nose and tail.
function deckPoint(i,j){
 const s=i/60,a=j*PI/12
 const taper=Math.pow(Math.max(0,sin(PI*s)),.8)
 const width=.31*taper*(1.12-.25*s)
 return V(2.28*s-1.14,.043*sin(a)*taper+.16*s**6+.055*(1-s)**5,width*cos(a))
}
// A thruster set hangs below the deck. The outline is shared with the
// side diagram so the drawing and the 3D fins cannot drift apart.
const finShape=new T.Shape()
finShape.moveTo(-.13,0)
finShape.lineTo(.13,0)
finShape.quadraticCurveTo(.045,-.045,-.055,-.105)
finShape.quadraticCurveTo(-.125,-.15,-.165,-.125)
finShape.quadraticCurveTo(-.17,-.05,-.13,0)
const finGeometry=new T.ExtrudeGeometry(finShape,{
 depth:.012,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,steps:1
})
finGeometry.translate(0,0,-.006)
const finOutline=finShape.getPoints(12)
const finSpecs=[
 {name:'fin-center',station:9,section:18,cant:0,scale:.9},
 {name:'fin-left',station:9,section:15,cant:.28,scale:.8},
 {name:'fin-right',station:9,section:21,cant:-.28,scale:.8}
]
const finOutlines=finSpecs.map(spec=>{
 const root=deckPoint(spec.station,spec.section)
 const fin=mesh(board,finGeometry,0x39787b,.48)
 fin.name=spec.name
 fin.userData.fin=true
 fin.position.copy(root)
 fin.rotation.x=spec.cant
 fin.scale.setScalar(spec.scale)
 return finOutline.map(point=>V(point.x*spec.scale,point.y*spec.scale,0)
  .applyAxisAngle(V(1,0,0),spec.cant).add(root))
})
const drawDiagrams=createDiagrams(deckPoint,finOutlines)
const vertices=[],faces=[]
for(let i=0;i<=60;i++)for(let j=0;j<=24;j++){
 vertices.push(...deckPoint(i,j).toArray())
 const k=i*25+j
 if(i<60&&j<24)faces.push(k,k+25,k+1,k+1,k+25,k+26)
}
const deck=new T.BufferGeometry()
deck.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
deck.setIndex(faces);deck.computeVertexNormals()
const deckMesh=mesh(board,deck,0xfcfff7,.3)
deckMesh.material.metalness=.04
for(const j of [1,6,11]){
 const path=new T.CatmullRomCurve3(Array.from({length:59},(_,i)=>deckPoint(i+1,j)))
 mesh(board,new T.TubeGeometry(path,60,j===6?.006:.014,7,false),j===6?0x177375:mint)
}
ball(board,0xf98051,.13,.009,.066).position.set(.84,.095,0)
// Three EVA panels follow the deck rocker and leave the tail plug exposed.
function tractionPad(){
 const texture=document.createElement('canvas')
 texture.width=texture.height=128
 const ctx=texture.getContext('2d')
 ctx.fillStyle='#26373d';ctx.fillRect(0,0,128,128)
 for(let row=-1;row<=9;row++)for(let col=-1;col<=8;col++){
  const x=col*32+(row%2)*16,y=row*16
  ctx.beginPath();ctx.moveTo(x-14,y);ctx.lineTo(x,y-13);ctx.lineTo(x+14,y);ctx.lineTo(x,y+13);ctx.closePath()
  ctx.fillStyle='#475b60';ctx.fill()
  ctx.strokeStyle='#607277';ctx.stroke()
 }
 const grip=new T.CanvasTexture(texture)
 grip.colorSpace=T.SRGBColorSpace
 grip.wrapS=grip.wrapT=T.RepeatWrapping
 grip.repeat.set(4,1)
 for(const strip of [-1,0,1]){
  const panel=new T.PlaneGeometry(1,1,32,12)
  const pos=panel.attributes.position
  for(let i=0;i<pos.count;i++){
   const u=(i%33)/32,v=Math.floor(i/33)/12
   const lateral=(strip+(v-.5)*.92)/1.5
   const station=9+12*u-1.1*u*lateral*lateral
   const a=Math.acos(.67*lateral)
   const point=deckPoint(station,a*12/PI)
   point.y+=.009+.046*(1-T.MathUtils.smoothstep(u,0,.18))
   pos.setXYZ(i,point.x,point.y,point.z)
  }
  panel.computeVertexNormals()
  const pad=mesh(board,panel,0xffffff)
  pad.material.map=grip
  pad.material.bumpMap=grip
  pad.material.bumpScale=.005
  pad.material.roughness=.92
 }
}
tractionPad()
const skin=0xce855d,hair=0x291c1c,panel=0x23485a
const head=new T.Group()
board.add(head)
head.name='head'
// Elliptical sections run from the seat to the collar. The lower rings
// follow the pelvis while the upper rings follow the shoulder line.
const sections=[
 [-.21,.04,.05],[-.16,.135,.098],[-.06,.169,.118],
 [-.045,.17,.119],[0,.171,.12],[.045,.17,.119],[.06,.169,.118],[.1,.168,.117],
 [.24,.142,.1],[.37,.13,.091],[.54,.145,.105],[.68,.161,.12],
 [.77,.168,.122],[.88,.18,.108],[.935,.191,.098],
 [.95,.194,.095],[1,.196,.086],[1.035,.183,.077],[1.05,.177,.074],
 [1.095,.108,.061],[1.12,.063,.055],[1.13,.01,.01]
]
const rings=28
const torsoGeo=new T.PlaneGeometry(1,1,rings,sections.length-1)
const torso=mesh(board,torsoGeo,0xffffff)
torso.frustumCulled=false
const tint=new T.BufferAttribute(new Float32Array(torsoGeo.attributes.position.count*3),3)
torsoGeo.setAttribute('color',tint)
torso.material.vertexColors=true
for(const [i,[t]] of sections.entries())for(let j=0;j<=rings;j++){
 const a=j*2*PI/rings
 const color=new T.Color(t>.87||Math.abs(cos(a))>.94?panel:suit)
 // The narrow suit panels follow the pelvis and shoulder rings.
 if(Math.abs(t)<=.045)color.setHex(0xffb628)
 if(t>=.95&&t<=1.035)color.setHex(0x68d5bb)
 if(j===21&&t>.24)color.setHex(0x07121b)
 tint.setXYZ(i*(rings+1)+j,color.r,color.g,color.b)
}
function fitSuit(hip,neck,hipAxis,shoulderAxis,torsoUp,face){
 const position=torsoGeo.attributes.position
 for(const [i,[t,width,depth]] of sections.entries()){
  const center=hip.clone().lerp(neck,t)
  const lateral=hipAxis.clone().lerp(shoulderAxis,T.MathUtils.smoothstep(t,.04,.91)).normalize().multiplyScalar(face)
  const front=lateral.clone().cross(torsoUp).normalize()
  // A slight lumbar curve that softens as the rider folds at the hips.
  if(t>0&&t<1)center.addScaledVector(front,.017*sin(2*PI*t)-.023*(1-torsoUp.y)*sin(PI*t))
  for(let j=0;j<=rings;j++){
   const a=j*2*PI/rings
   const pt=center.clone().addScaledVector(lateral,width*cos(a)).addScaledVector(front,depth*sin(a))
   position.setXYZ(i*(rings+1)+j,pt.x,pt.y,pt.z)
  }
 }
 position.needsUpdate=true
 torsoGeo.computeVertexNormals()
}
function place(parent,color,size,xyz){
 const m=ball(parent,color,...size)
 m.position.set(...xyz)
 return m
}
const neckLink=limb(skin,.049)
place(head,skin,[.082,.109,.089],[0,0,.012])
place(head,skin,[.066,.062,.066],[0,-.045,.027])
place(head,skin,[.016,.025,.02],[0,-.016,.096])
place(head,hair,[.089,.107,.095],[0,.025,-.013])
place(head,hair,[.086,.059,.089],[0,.074,.006])
place(head,hair,[.062,.056,.06],[0,.083,-.093])
for(const k of [-1,1]){
 place(head,skin,[.014,.024,.016],[k*.079,-.014,.002])
 place(head,hair,[.011,.005,.006],[k*.032,.005,.092])
 place(head,hair,[.019,.004,.006],[k*.033,.02,.088])
}
place(head,0x904f41,[.018,.003,.004],[0,-.05,.092])
// Revolved profiles taper from proximal to distal joint.
function segment(color,profile){
 return mesh(board,new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),18),color)
}
// Each mesh starts at its proximal joint. Both diagrams read these exact
// positions, including where the thighs and upper arms meet the suit.
function fitSegment(body,a,b){
 const axis=b.clone().sub(a)
 body.position.copy(a)
 body.scale.y=axis.length()
 body.quaternion.setFromUnitVectors(up,axis.normalize())
}
const sides=[-1,1].map(side=>{
 const hand=new T.Group(),foot=new T.Group()
 board.add(hand,foot)
 place(hand,skin,[.036,.058,.021],[0,.036,0])
 const fingers=Array.from({length:4},(_,i)=>place(hand,skin,
  [.008,.038-.003*Math.abs(i-1),.01],[(i-1.5)*.016,.096-.006*Math.abs(i-1),0]))
 place(hand,skin,[.013,.034,.014],[side*.036,.044,0]).rotation.z=side*-.5
 place(foot,skin,[.051,.039,.096],[0,-.01,.026])
 const toes=place(foot,skin,[.054,.025,.074],[0,-.023,.095])
 const heel=place(foot,skin,[.043,.05,.052],[0,.002,-.027])
 const joints={side,foot,hand,toes,heel,finger:fingers[1],
  shoulder:ball(board,panel,.066,.069,.069),knee:ball(board,suit,.06,.062,.062),
  elbow:ball(board,suit,.041,.041,.041),
  thigh:segment(suit,[[-.12,.048],[0,.087],[.19,.093],[.5,.081],[.84,.061],[1,.057]]),
  shin:segment(suit,[[0,.057],[.17,.059],[.34,.062],[.64,.045],[.88,.034],[1,.034]]),
  upper:segment(panel,[[0,.062],[.22,.065],[.57,.052],[1,.04]]),
  fore:segment(suit,[[0,.04],[.23,.046],[.6,.035],[1,.025]])
 }
 for(const key of ['foot','hand','thigh','knee','shoulder','elbow']){
  joints[key].name=(side<0?'rear':'lead')+'-'+key
 }
 return joints
})
// The rear foot is always on the negative X side of the deck. Work in
// board space so changing stance or mirroring the wave keeps both ends fixed.
const cuff=limb(0xff6025,.049)
const plug=ball(board,0x102536,.035,.015,.035)
plug.position.copy(deckPoint(3,6))
const cordPath=new T.CatmullRomCurve3([V(),V(1,0,0)])
const cord=mesh(board,new T.TubeGeometry(cordPath,48,.009,6,false),0xff6524)
cord.material.emissive.setHex(0x682000)
function leash(time,face,elevation){
 const rear=sides[0]
 const ankle=rear.foot.position
 const shin=rear.knee.position.clone().sub(ankle).normalize()
 const band=ankle.clone().addScaledVector(shin,.091)
 cuff(band.clone().addScaledVector(shin,-.034),band.clone().addScaledVector(shin,.034))
 const trail=(x,z)=>{
  const world=board.localToWorld(V(x,0,z))
  world.y=elevation(world.x,world.z)+.027
  return board.worldToLocal(world)
 }
 const swing=.085*sin(4*time)+.035*sin(9*time)
 cordPath.points=[
  band.clone().add(V(-.04,0,-face*.021)),
  band.clone().add(V(-.19,.045,-face*.13)),
  V(-.84,.137,-face*.265),
  trail(-1.18,-face*.29+swing),
  trail(-1.53,-face*.22+swing),
  trail(-1.68,-face*.06+swing),
  trail(-1.49,face*.05+swing*.55),
  V(-1.15,.095,face*.026),
  plug.position
 ]
 cordPath.updateArcLengths()
 cord.geometry.dispose()
 cord.geometry=new T.TubeGeometry(cordPath,48,.009,6,false)
}
export function ride(ctx,w,h,u,pose,view){
 if(surface.width!==Math.round(w*1.5)||surface.height!==Math.round(h*1.5))renderer.setSize(Math.round(w*1.5),Math.round(h*1.5),false)
 const {nose:dir,face}=pose,time=PI*u
 const frame=ridingFrame(pool.height,u,dir)
 const {p,angle,elevation}=frame
 // Work in the moving paddle's frame so the sampled mesh stays on the GPU.
 advance(angle,dir)
 pool.update(frame,dir,u)
 const {position,surfaceRotation,roll,vertical,body}=boardPose(frame,u,dir,face)
 waterSurface.position.copy(position)
 waterSurface.quaternion.copy(surfaceRotation)
 board.rotation.set(roll,0,0)
 const {hip,neck,hipAxis,shoulderAxis,torsoUp,headUp,right,pitch}=body
 fitSuit(hip,neck,hipAxis,shoulderAxis,torsoUp,face)
 head.position.copy(body.head)
 neckLink(neck,head.position.clone().addScaledVector(headUp,-.044))
 head.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,headUp,right.clone().cross(headUp)))
 head.rotateX(-pitch)
 let bend=0
 for(const [i,s] of sides.entries()){
  const {joint,knee,ankle,footYaw,heel,shoulder,elbow,hand,fingers}=body.limbs[i]
  bend+=90-joint.clone().sub(knee).angleTo(ankle.clone().sub(knee))*90/PI
  s.foot.position.copy(ankle)
  s.foot.rotation.set(heel,footYaw,0,'YXZ')
  s.knee.position.copy(knee)
  fitSegment(s.thigh,joint,knee)
  fitSegment(s.shin,knee,ankle)
  s.shoulder.position.copy(shoulder)
  s.hand.quaternion.setFromUnitVectors(up,fingers)
  s.elbow.position.copy(elbow)
  s.hand.position.copy(hand)
  fitSegment(s.upper,shoulder,elbow)
  fitSegment(s.fore,elbow,hand)
 }
 leash(time,face,elevation)
 const camera=view==='Chase'?chase:overview
 camera.aspect=w/h
 if(camera===overview){
  const above=view==='Above',deck=view==='Deck',wide=view==='Arena'
  const distance=Math.max(1,1.24/camera.aspect)
  camera.fov=above?43:wide?60:46
  const sideAngle=.36-.52*cos(time+.21)
  const eye=above?V(0,5.25,.25):deck?V(-6*dir,3.3,14):
   wide?V(10*dir,10,12):V(5.85*dir*sin(sideAngle),1.87,5.85*cos(sideAngle))
  camera.position.copy(p).addScaledVector(eye,deck||wide?1:distance)
  if(deck)camera.fov=17*distance
  const target=p.clone()
  if(!above&&!deck&&!wide)target.x-=dir*(.73+.54*Math.max(0,1.45-camera.aspect))
  target.y+=wide?.1:.62
  camera.lookAt(target)
 }
 camera.updateProjectionMatrix()
 renderer.render(scene,camera)
 drawDiagrams(pose,head,sides)
 ctx.clearRect(0,0,w,h)
 return [bend,torsoUp.angleTo(vertical)*180/PI,Math.asin(shoulderAxis.applyQuaternion(board.quaternion).y)*180/PI]
}
