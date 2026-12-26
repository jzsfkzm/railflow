import * as T from 'three'
import {railLoad} from './line.js'
import {inner,paddleAngle} from './wavemaker.js'
import recorded from './spray-samples.json' with {type:'json'}

// Fixed offsets let the same instant be played backwards, paused or mirrored.
const fract=x=>x-Math.floor(x)
const seed=i=>fract(Math.sin(12.9898*i+7.13)*43758.5453)
const mix=T.MathUtils.lerp

export function createSpray(scene,renderer){
 const railCount=4600,count=railCount+3100
 const geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const style=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',positions)
 geometry.setAttribute('style',style)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{pixels:{value:1}},
  vertexShader:`
   attribute vec2 style;
   uniform float pixels;
   varying float opacity;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    float size=style.x*pixels*projectionMatrix[1][1]/gl_Position.w;
    gl_PointSize=clamp(size,1.,68.);
    opacity=style.y*min(1.,size);
   }`,
  fragmentShader:`
   varying float opacity;
   void main(){
    vec2 d=gl_PointCoord*2.-1.;
    float r=dot(d,d);
    gl_FragColor=vec4(.9,.985,1.,opacity*(1.-smoothstep(.04,1.,r)));
   }`
 })
 const mist=new T.Points(geometry,material)
 mist.name='pool-spray'
 mist.frustumCulled=false
 scene.add(mist)

 let drops
 function setTracks(tracks){
  // Use outward-moving splashes and leave the receding piston wash alone.
  const paths=tracks.filter(({points:p})=>p.at(-1)[0]-p[0][0]>900)
  if(!paths.length)return
  const high=paths.filter(({points})=>points.some(([,gap])=>gap>620))
  drops=Array.from({length:count},(_,i)=>{
   const j=i*8
   const candidates=i<railCount&&i%3!==0&&high.length?high:paths
   const path=candidates[Math.floor(seed(j)*candidates.length)]
   const fine=i%5!==0
   return {path,offset:seed(j+1),speed:seed(j+2),spread:seed(j+3),side:seed(j+4),
    size:fine ? .011+.032*seed(j+5) : .065+.14*seed(j+5),
    alpha:fine ? .64+.35*seed(j+6) : .16+.2*seed(j+6)}
  })
 }
 setTracks(recorded.spray)
 function update({p,forward,elevation,angle},dir,u){
  const length=Math.hypot(forward.x,forward.z)
  const dx=forward.x/length,dz=forward.z/length
  const phase=Math.abs(angle)/(paddleAngle(0)-paddleAngle(1))
  for(let i=0;i<count;i++){
   const {path,offset,speed,spread,side,size,alpha}=drops[i]
   const {start,points}=path
   const rail=i<railCount
   const age=fract(offset+(rail?u*(4.5+speed*2):phase/(points.length-1)))
   const index=age*(points.length-1),k=Math.floor(index)
   const a=points[k],b=points[k+1]
   const radial=mix(a[0],b[0],index-k)*.001
   const gap=mix(a[1],b[1],index-k)*.001
   const fade=Math.min(1,age*9,(1-age)*5)
   let x,z,lift,opacity
   if(rail){
    // Reorient the observed spray paths at the tail. A loaded edge
    // throws the larger fan to the outside of the carve.
    const load=railLoad(u+.08-age*.13)
    const power=Math.abs(load)
    const sign=side<.5?1:-1
    const fan=sign*load>0?power:0
    const travel=radial-points[0][0]*.001
    const back=.27+.45*speed+age*(.82+.94*spread)+fan*travel*.42
    const out=sign*(.17+.1*spread+travel*(.11+fan*.54)*(.44+.68*spread))
    x=-dx*back-dir*dz*out
    z=p.z-dz*back+dir*dx*out
    lift=gap*(.29+fan*(load<0?1.35:1.04))*(.47+.73*speed)
    opacity=alpha*fade*(.65+.65*fan-.2*power)
   }else{
    // At the breaker each trajectory stays in its own paddle's radial lane.
    const theta=paddleAngle(start+index)
    const r=inner+radial+(spread-.5)*.24
    x=dir*Math.sin(theta)*r
    z=Math.cos(theta)*r
    lift=gap*(.35+.75*speed)
    const clearance=Math.hypot(x,z-p.z)
    opacity=alpha*fade*T.MathUtils.smoothstep(clearance,1.05,2.4)*.96
   }
   positions.setXYZ(i,x,elevation(x,z)+lift,z)
   style.setXY(i,size,opacity)
  }
  material.uniforms.pixels.value=renderer.domElement.height*.5
  positions.needsUpdate=style.needsUpdate=true
 }
 return {setTracks,update}
}
