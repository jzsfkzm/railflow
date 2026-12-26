import {inner,outer,scale,hz,lastFrame,extension} from './wavemaker.js'
import {Object3D, Vector3} from 'three'
import {createParticleRenderer, ParticleSystem, PrimitiveSet, FluidSystem, SimLoop} from 'threejs-particle-fluids'

// One radial lane of the phased wavemaker, in a 1:10 scale tank.
// Each successive paddle repeats the same stroke with a small delay.
const columns=160, layers=16, width=6, bin=2
const diameter=(outer-inner)/(scale*columns),radius=diameter/2
const V=(...xyz)=>new Vector3(...xyz)

// Estimate the free surface across the lane. Take the median of the
// uppermost layer in each bin to reject detached spray.
function surface(positions){
 const bins=Array.from({length:columns/bin},()=>[])
 for(let i=0;i<positions.length;i+=4){
  const column=Math.floor(positions[i]/(diameter*bin))
  if(column>=0&&column<bins.length)bins[column].push(positions[i+1])
 }
 const points=bins.map(values=>{
  values.sort((a,b)=>b-a)
  const y=values[Math.floor(width*bin/2)]
  return y===undefined?null:Math.round((y+radius-layers*diameter)*scale*1000)
 })
 // Dry cells behind the moving piston are covered by the machinery.
 for(let i=points.length-1;i>=0;i--)points[i]??=points[i+1]??0
 return points
}

export async function simulatePool(){
 const renderer=await createParticleRenderer()
 const init=[]
 for(let x=0;x<columns;x++)for(let y=0;y<layers;y++)for(let z=0;z<width;z++){
  init.push({position:[(x+.5)*diameter,(y+.5)*diameter,(z+.5)*diameter]})
 }
 const particles=new ParticleSystem(renderer,init.length,radius)
 particles.uploadParticles(init)
 const walls=new PrimitiveSet(particles)
 walls.addPlane(V(0,1,0),V())
 walls.addPlane(V(0,0,1),V())
 walls.addPlane(V(0,0,-1),V(0,0,width*diameter))
 walls.addPlane(V(-1,0,0),V(columns*diameter,0,0))
 const piston=new Object3D()
 walls.attach(walls.addPlane(V(1,0,0),V()),piston)
 const water=new FluidSystem(particles)
 const loop=new SimLoop(particles,{substeps:5,iterations:2,materials:[water],colliders:[walls]})
 const frames=[]
 try{
  for(let i=-20;i<=lastFrame;i++){
   piston.position.x=extension(i)/scale
   await loop.step(1/hz)
   if(i>=0){
    const xyz=new Float32Array(await renderer.getArrayBufferAsync(particles.positions.value))
    frames.push(surface(xyz))
   }
  }
  const overflow=await loop.readbackOverflow()
  if(Object.values(overflow).some(Boolean))throw Error('Pool solver exceeded GPU buffer capacity')
  return frames
 }finally{
  loop.dispose()
  walls.dispose()
  particles.dispose()
  renderer.dispose()
 }
}
