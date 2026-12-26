import * as T from 'three'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
import {inner,paddleAngle,paddleFrame} from './wavemaker.js'

// Sweep the measured particle density around the pool. Unlike the contact
// surface this can represent more than one water layer at a given radius.
export function breakerGeometry(front,height){
 const size=68
 const iso=new MarchingCubes(size,new T.MeshBasicMaterial(),false,false,24000)
 iso.isolation=.61
 const kernel=[1,4,6,4,1]
 // Widen the time filter to cover the distance travelled per solver tick.
 const timeKernel=[1,8,28,56,70,56,28,8,1]
 for(let frame=0;frame<front.length;frame++){
  const slice=front[frame]
  for(let y=0;y<24;y++)for(let x=0;x<64;x++){
   const density=slice[y*64+x]*T.MathUtils.smoothstep(y,0,3)
   if(!density)continue
   // Splat each sample across adjacent cells to join neighbouring drops.
   for(let dz=-4;dz<=4;dz++)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const weight=kernel[dx+2]*kernel[dy+2]*timeKernel[dz+4]
    const offset=x+2+dx+size*(y+3+dy+size*(frame*2+5+dz))
    iso.field[offset]+=density*weight*2/65536
   }
  }
 }
 iso.update()
 const geo=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(iso.count*3),3)
 const normals=new T.BufferAttribute(new Float32Array(iso.count*3),3)
 const clearance=new T.BufferAttribute(new Float32Array(iso.count),1)
 const local=new T.Vector3(),n=new T.Vector3()
 for(let i=0;i<iso.count;i++){
  local.fromBufferAttribute(iso.geometry.attributes.position,i).addScalar(1).multiplyScalar(size/2)
  const frame=26+(local.z-5)*.5
  const a=paddleAngle(frame),r=inner+3+(local.x-1.5)*.18
  const y=(local.y-2.5)*.18
  // Join submerged faces inside the opaque water and ease the first and
  // last slices into it, avoiding a cut edge across the pool.
  const blend=T.MathUtils.smoothstep(frame,28.6,31)*(1-T.MathUtils.smoothstep(frame,46,53))
  const level=height(a,r)
  const edge=T.MathUtils.smoothstep(r,inner+3,inner+4.4)
  const surface=Math.min(y,T.MathUtils.lerp(level-.12,y-.145,blend*edge))
  clearance.setX(i,surface-level)
  positions.setXYZ(i,r*Math.sin(a),surface,r*Math.cos(a))
  n.fromBufferAttribute(iso.geometry.attributes.normal,i)
  n.z*=.18/(r*(paddleAngle(0)-paddleAngle(1))*.5)
  n.normalize()
  normals.setXYZ(i,n.x*Math.sin(a)-n.z*Math.cos(a),n.y,n.x*Math.cos(a)+n.z*Math.sin(a))
 }
 iso.geometry.dispose()
 iso.material.dispose()
 geo.setAttribute('position',positions)
 geo.setAttribute('normal',normals)
 geo.setAttribute('clearance',clearance)
 return geo
}

// Project the aerated region onto the water underneath the lip. Integrate
// vertically to keep foam where the falling water reconnects with the face.
export function addWash(geometry,front){
 const {position}=geometry.attributes
 const mask=new T.BufferAttribute(new Float32Array(position.count),1)
 const columns=front.map(slice=>Array.from({length:64},(_,i)=>{
  let sum=0
  for(let y=2;y<24;y++)sum+=slice[64*y+i]
  return Math.min(1,sum/7)
 }))
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i)
  const t=paddleFrame(Math.atan2(x,z))-26
  if(t<2||t>=front.length-1)continue
  const cell=(Math.hypot(x,z)-inner-3)/.18-.5
  if(cell<0||cell>=63)continue
  const j=Math.floor(cell),k=Math.floor(t)
  const density=row=>{
   const center=T.MathUtils.lerp(row[j],row[j+1],cell-j)
   const left=row[Math.max(0,j-2)],right=row[Math.min(63,j+3)]
   return .5*center+.25*(left+right)
  }
  const amount=T.MathUtils.lerp(density(columns[k]),density(columns[k+1]),t-k)
  const blend=T.MathUtils.smoothstep(t,2,6)*(1-T.MathUtils.smoothstep(t,14,27))
  mask.setX(i,amount*blend*T.MathUtils.smoothstep(cell,0,9))
 }
 geometry.setAttribute('aeration',mask)
 return geometry
}
