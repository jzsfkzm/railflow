import * as T from 'three'
import {inner,outer,paddleFrame,extension} from './wavemaker.js'

const tau=2*Math.PI
const tile=0xe7eeed,steel=0x284552,wood=0xb77948,navy=0x103745
const concrete=0xbcc6c6,mint=0x33c6b7
const basic=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})

// A repeatable surface texture gives the large architectural surfaces scale.
function weathered(kind){
 const c=document.createElement('canvas')
 c.width=c.height=512
 const g=c.getContext('2d')
 let seed=kind==='metal'?743:291
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 g.fillStyle=kind==='metal'?'#aab0a9':'#c3c0b3'
 g.fillRect(0,0,512,512)
 for(let i=0;i<11000;i++){
  const x=random()*512,y=random()*512,alpha=random()*.10
  g.fillStyle=`rgba(${random()>.5?'35,42,39':'255,245,222'},${alpha})`
  g.fillRect(x,y,kind==='metal'?1+random()*12:1+random()*4,1+random()*3)
 }
 for(let i=0;i<(kind==='metal'?75:35);i++){
  const x=random()*512,y=random()*512
  g.strokeStyle=kind==='metal'?'rgba(75,61,45,.12)':'rgba(55,57,51,.10)'
  g.lineWidth=random()*2+.3
  g.beginPath();g.moveTo(x,y);g.lineTo(x+(random()-.5)*8,y+random()*45);g.stroke()
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(8,3)
 map.anisotropy=4
 return map
}

// Cloud layers in the glazing are deliberately soft so the roof reads as sky.
function sunsetSky(){
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const g=c.getContext('2d'),gradient=g.createLinearGradient(0,0,0,512)
 gradient.addColorStop(0,'#52677f');gradient.addColorStop(.55,'#c88c7a');gradient.addColorStop(1,'#f8c88c')
 g.fillStyle=gradient;g.fillRect(0,0,1024,512)
 let seed=912
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<130;i++){
  const x=random()*1024,y=90+random()*360,r=35+random()*100
  const cloud=g.createRadialGradient(x,y,0,x,y,r)
  cloud.addColorStop(0,'rgba(255,215,184,.13)');cloud.addColorStop(1,'rgba(255,220,190,0)')
  g.fillStyle=cloud;g.fillRect(x-r,y-r,2*r,2*r)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map,side:T.DoubleSide})
}

// Annular indoor surf hall. The generator occupies the central island.
// Repeated fittings share one draw call per material.
export function arena(){
 const hall=new T.Group()
 const finishes=new Map(),instances=new Map()
 const lamp=basic(new T.Color(3.2,3.8,4))
 const glass=sunsetSky()
 const concreteMap=weathered('concrete'),metalMap=weathered('metal')
 const beamMaterial=new T.MeshStandardMaterial({color:0x9caeb2,map:metalMap,roughness:.48,metalness:.7})
 const uprightBeamMaterial=beamMaterial.clone()
 function material(key){
  if(key.isMaterial)return key
  if(!finishes.has(key)){
   const isConcrete=key===concrete||key===tile, isMetal=key===steel||key===navy
   finishes.set(key,new T.MeshStandardMaterial({color:key,side:T.DoubleSide,
    map:isConcrete?concreteMap:isMetal?metalMap:null,
    roughness:isConcrete?.94:isMetal?.58:.76,metalness:isMetal?.55:0}))
  }
  return finishes.get(key)
 }
 function add(geo,key,y){
  const mesh=new T.Mesh(geo,material(key))
  mesh.position.y=y
  hall.add(mesh)
  return mesh
 }
 function ring(r,y,h,key){
  return add(new T.CylinderGeometry(r,r,h,256,1,true),key,y)
 }
 function floor(a,b,y,key){
  add(new T.RingGeometry(a,b,256).rotateX(-Math.PI/2),key,y)
 }
 function bar(a,r,y,w,h,d,key,tilt=0){
  const t=new T.Object3D()
  t.position.set(r*Math.sin(a),y,r*Math.cos(a))
  t.rotation.set(tilt,a,0,'YXZ')
  t.scale.set(w,h,d)
  t.updateMatrix()
  if(!instances.has(key))instances.set(key,[])
  instances.get(key).push(t.matrix)
 }
 function label(str,bg,fg){
  const c=document.createElement('canvas')
  c.width=1024
  c.height=128
  const g=c.getContext('2d')
  g.fillStyle=bg
  g.fillRect(0,0,c.width,c.height)
  g.fillStyle=fg
  g.font='bold 80px sans-serif'
  g.textAlign='center'
  g.fillText(str,512,94)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshStandardMaterial({map})
 }
 const sign=label('T U R N     /     01','#103745','#edfffc')
 const depth=label('2.4 M     •     NO DIVING','#e1ecea','#204552')
 const house=inner+2.55
 // Recessed paddle bays, maintenance deck and glazed control room.
 ring(inner,1.05,6.9,navy)
 floor(inner,house,3.2,steel)
 ring(house+.03,3.56,.64,tile)
 ring(house+.05,3.18,.09,mint)
 floor(0,house+.16,3.91,concrete)
 ring(house+.16,3.86,.12,tile)
 ring(24,5.51,3.2,navy)
 ring(24.03,4.35,.86,wood)
 ring(24.03,6.86,.27,steel)
 floor(0,25.1,7.12,tile)
 ring(25.1,7.1,.2,tile)
 ring(24.9,7,.08,lamp)
 for(let i=0;i<120;i++){
  const a=i*tau/120
  bar(a,inner+.06,1.12,.074,4.16,.11,navy)
  bar(a,inner+1.24,3.13,.09,.15,2.52,steel)
  bar(a,house-.3,4.44,.05,1.1,.05,steel)
  bar(a,24.08,5.78,.09,2.1,.16,concrete)
  if(i%10===0)bar(a,24.16,5.83,9,1.12,.18,sign)
  if(i%5===0)bar(a,house+.15,3.54,3.95,.49,.09,depth)
 }
 for(const y of [4.23,4.56,4.98])ring(house-.3,y,.048,steel)

 // Overflow gutter, coping, safety rail, tiered spectator steps.
 ring(outer,.01,2.9,tile)
 ring(outer-.012,.36,.25,0x087d91)
 ring(outer-.016,.65,.065,steel)
 ring(outer-.05,.89,.34,navy)
 ring(outer-.1,1.12,.16,tile)
 floor(outer-.1,60,1.19,concrete)
 floor(outer+.45,outer+.67,1.205,steel)
 for(let i=0;i<6;i++){
  const r=54+i*.91,y=1.4+i*.44
  ring(r,y,.46,steel)
  floor(r,r+.94,y+.225,wood)
  ring(r-.015,y+.18,.075,0xedc490)
 }
 for(const y of [1.68,2.22])ring(52,y,.055,steel)
 ring(60,4,8,concrete)
 ring(59.96,5.4,2.4,navy)
 ring(59.9,7.56,1.8,wood)
 ring(60,11.55,6.25,glass)
 for(const y of [8.44,10.6,12.67,14.68])ring(59.91,y,.12,steel)

 // Skylights, acoustic ceiling and radial steel beams.
 floor(0,30,14.8,tile)
 floor(30,40,14.8,glass)
 floor(40,55,14.8,0x9caeaf)
 floor(55,61,14.8,glass)
 for(const r of [25,30,35,40,45,50,55,60])ring(r,14.6,.38,steel)
 for(let i=0;i<96;i++){
  const a=i*tau/96
  bar(a,52,1.69,.06,1.04,.06,steel)
  bar(a,59.68,9.34,.14,10.7,.26,steel)
  bar(a,45,14.52,.11,.44,30,steel)
  if(i%2===0){
   bar(a,59.3,7.94,.45,13.54,.8,tile)
   bar(a,39.6,14,.44,1.16,40,beamMaterial)
   bar(a,56.15,11.62,.35,.64,8.35,beamMaterial,-.57)
   bar(a,44,13.38,.21,.08,16,lamp)
   bar(a,26,10.3,.32,6.9,.45,uprightBeamMaterial)
   bar(a,26,7.44,.32,.7,3.9,beamMaterial)
  }
  if(i%8===0)bar(a,59.6,5.45,12,1.5,.25,sign)
  if(i%6===0){
   const buoy=add(new T.TorusGeometry(.36,.1,8,32),0xff5d20,1.95)
   buoy.position.set(51.88*Math.sin(a),1.95,51.88*Math.cos(a))
   buoy.rotation.y=a
  }
 }
 const box=new T.BoxGeometry()
 // Map the texture's horizontal axis along the length of the roof beams,
 // including their undersides, which use a different default box UV layout.
 const beamBox=box.clone(),positions=beamBox.getAttribute('position')
 const normals=beamBox.getAttribute('normal'),uvs=beamBox.getAttribute('uv')
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
  if(Math.abs(normals.getZ(i))>.5)uvs.setXY(i,x+.5,y+.5)
  else uvs.setXY(i,z+.5,Math.abs(normals.getY(i))>.5?x+.5:y+.5)
 }
 // The support posts run along local Y, unlike the radial roof beams.
 const uprightBox=box.clone(),uprightPositions=uprightBox.getAttribute('position')
 const uprightNormals=uprightBox.getAttribute('normal'),uprightUvs=uprightBox.getAttribute('uv')
 for(let i=0;i<uprightPositions.count;i++){
  const x=uprightPositions.getX(i),y=uprightPositions.getY(i),z=uprightPositions.getZ(i)
  uprightUvs.setXY(i,y+.5,(Math.abs(uprightNormals.getZ(i))>.5?x:z)+.5)
 }
 for(const [key,transforms] of instances){
  const geometry=key===beamMaterial?beamBox:key===uprightBeamMaterial?uprightBox:box
  const batch=new T.InstancedMesh(geometry,material(key),transforms.length)
  transforms.forEach((m,i)=>batch.setMatrixAt(i,m))
  hall.add(batch)
 }
 // Each piston slides under the maintenance deck. Mirror the sequence
 // when the learner reverses the wave, keeping the hall stationary relative
 // to the actuator housings.
 const paddles=new T.InstancedMesh(box,material(0x447885),120)
 paddles.frustumCulled=false
 hall.add(paddles)
 const t=new T.Object3D()
 function advance(angle,dir){
  hall.rotation.y=-angle
  for(let i=0;i<paddles.count;i++){
   const a=tau*i/paddles.count
   const r=inner+extension(paddleFrame(dir*(a-angle)))
   t.position.set((r-1.23)*Math.sin(a),.8,(r-1.23)*Math.cos(a))
   t.rotation.y=a
   t.scale.set(tau*r/paddles.count-.025,4.5,2.55)
   t.updateMatrix()
   paddles.setMatrixAt(i,t.matrix)
  }
  paddles.instanceMatrix.needsUpdate=true
 }
 advance(0,-1)
 return {hall,advance}
}
