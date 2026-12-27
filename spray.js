import * as T from 'three'
import {inner,paddleAngle} from './wavemaker.js'
import recorded from './spray-samples.json' with {type:'json'}

// Fixed offsets let the same instant be played backwards, paused or mirrored.
const fract=x=>x-Math.floor(x)
const seed=i=>fract(Math.sin(12.9898*i+7.13)*43758.5453)
const mix=T.MathUtils.lerp

export function createSpray(scene,renderer){
 const railCount=4600,wakeEnd=railCount+1400,count=wakeEnd+3100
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
 mist.userData.railCount=railCount
 mist.userData.wakeEnd=wakeEnd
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
   return {path,offset:seed(j+1),speed:seed(j+2),spread:seed(j+3),side:seed(j+4),station:seed(j+7),
    size:fine ? .011+.032*seed(j+5) : .065+.14*seed(j+5),
    alpha:fine ? .64+.35*seed(j+6) : .16+.2*seed(j+6)}
  })
 }
 setTracks(recorded.spray)
 function update({p,forward,elevation,angle},dir,u,rails,sources){
  const length=Math.hypot(forward.x,forward.z)
  const dx=forward.x/length,dz=forward.z/length
  const phase=Math.abs(angle)/(paddleAngle(0)-paddleAngle(1))
  for(let i=0;i<count;i++){
   const {path,offset,speed,spread,side,station,size,alpha}=drops[i]
   const {start,points}=path
   const rail=i<railCount
   const wake=!rail && i<wakeEnd
   const fineSpray=(rail||wake) && i%2===0
   const age=fract(offset+(i<wakeEnd?u*(fineSpray?10+8*speed:4.5+speed*2):phase/(points.length-1)))
   const index=age*(points.length-1),k=Math.floor(index)
   const a=points[k],b=points[k+1]
   const radial=mix(a[0],b[0],index-k)*.001
   const gap=mix(a[1],b[1],index-k)*.001
   const fade=Math.min(1,age*9,(1-age)*5)
   let x,z,lift,opacity
   if(rail){
    // Mirror the same droplets with the wave. Interpolate the wet edge
    // under each launch point, rather than emitting along the entire rail.
    const sign=side<.5?1:-1
    const edge=rails[dir*sign>0?1:0]
    const slot=station*(edge.length-1),j=Math.floor(slot),w=slot-j
    const left=edge[j],right=edge[j+1]
    const depth=mix(left.depth,right.depth,w)
    const wet=T.MathUtils.smoothstep(depth,0,.035)
    const power=T.MathUtils.smoothstep(depth,0,.12)
    // Short, fine spray traces the contact line. Longer solver tracks
    // carry the displaced water aft and outward from the buried rail.
    const travel=Math.max(0,radial-points[0][0]*.001)
    const back=age*(fineSpray?.12+.35*spread:.8+1.4*spread)
    const out=sign*(.012+age*.12*speed+travel*(fineSpray?.13:.64)*(.25+.75*power)*(.5+spread))
    x=mix(left.point.x,right.point.x,w)-dx*back-dz*out
    z=mix(left.point.z,right.point.z,w)-dz*back+dx*out
    lift=.009+gap*(fineSpray?.3:1.28)*(.22+.78*power)*(.35+.75*speed)
    opacity=alpha*fade*wet*(fineSpray?1:.48+.52*power)
   }else if(wake){
    // Give the tail half the wake particles and split the rest between fins.
    const tip=i%6<3?0:1+i%3
    const source=sources[tip]
    const travel=Math.max(0,radial-points[0][0]*.001)
    const back=age*(.32+.94*speed)+.15*travel
    const out=(side-.5)*(.08+.52*age+.21*travel)
    x=source.x-dx*back-dz*out
    z=source.y-dz*back+dx*out
    lift=.015+gap*(tip===0?.54:.32)*(.35+.65*spread)*source.z
    opacity=alpha*fade*source.z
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
   style.setXY(i,fineSpray?size*.58:size,opacity)
  }
  material.uniforms.pixels.value=renderer.domElement.height*.5
  positions.needsUpdate=style.needsUpdate=true
 }
 return {setTracks,update}
}
