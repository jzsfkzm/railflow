import {rideLine,run} from './line.js'
import {height,stations,profile,pocketGap} from './wave-profile.js'
import * as T from 'three'
import {beach,sandHeight} from './shore.js'
const {sin,cos,PI,exp}=Math
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const fract=x=>x-Math.floor(x)
const rand=i=>fract(sin(i*12.9898+7.13)*43758.5453)

export {height}
// Concentrate geometry on the overturning lip. Farther away, fewer
// subdivisions are needed to follow the shallows and the beach.
const spans=240,outerRows=56,sections=[]
for(let b=0;b<stations.length-1;b++){
 const r=stations[b],steps=r < -4 || r>3 ? 2 : r < -1.05 ? 6 : 4
 for(let j=0;j<steps;j++) sections.push({b,t:j/steps})
}
sections.push({b:stations.length-2,t:1})
const rows=outerRows+sections.length-1
const curve=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
const vertexShader=`
 #include <common>
 #include <shadowmap_pars_vertex>
 attribute vec4 aeration;
 varying vec3 world, norm;
 varying vec2 mask;
 varying float track,strand;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   norm=normal;
   mask=aeration.xy;
   track=aeration.z;
   strand=aeration.w;
   vec4 worldPosition=vec4(world,1.);
   vec3 transformedNormal=normalMatrix*normal;
   #include <shadowmap_vertex>
   gl_Position=projectionMatrix*viewMatrix*worldPosition;
 }`
const fragmentShader=`
 #include <common>
 #include <packing>
 #include <shadowmap_pars_fragment>
 uniform bool receiveShadow;
 #include <shadowmask_pars_fragment>
 varying vec3 world,norm;
 varying vec2 mask;
 varying float track,strand;
 uniform float clock;
 uniform sampler2D fields;
 uniform vec3 light,waterLight,sunColor;
 uniform float moon;
 uniform vec3 skyTint,zenith;
 uniform vec3 rider;
 uniform vec2 heading;
 void main(){
   vec3 eye=normalize(cameraPosition-world);
   vec3 n=normalize(norm);
   if(dot(n,eye)<0.)n=-n;
   float dist=length(cameraPosition-world);
   // Long ripples travel up the face. The capillary waves ride across
   // them, breaking up both the solar reflection and the sky reflection.
   vec2 uv=vec2(world.x,world.z-world.y*.81);
   vec2 flow=uv+vec2(-.18,1.3)*clock;
   vec4 swellTex=texture2D(fields,flow*vec2(.055,.105));
   float swell=swellTex.b;
   vec4 waveTex=texture2D(fields,flow*vec2(.18,.23)+.032*swellTex.rg-clock*.058);
   float warp=waveTex.b;
   vec2 current=flow+.036*waveTex.rg+.085*swellTex.rg;
   vec4 ripple=texture2D(fields,current*vec2(.41,.69)+vec2(.16,.29)*clock);
   vec4 spray=texture2D(fields,uv*vec2(1.22,1.89)+clock*.53+.043*ripple.rg);
   float grain=ripple.b,fine=spray.b;
   float wall=smoothstep(.15,1.7,world.y);
   vec2 wind=.26*(swellTex.rg-.5)+.28*(waveTex.rg-.5)+.18*(ripple.rg-.5)+.095*(spray.rg-.5);
   wind*=1.-.41*wall;
   n=normalize(n+vec3(wind.x,-n.z*wind.y,n.y*wind.y));
   float f=pow(1.-clamp(dot(n,eye),0.,1.),5.);
   vec3 reflected=reflect(-eye,n);
   vec3 sky=mix(skyTint,zenith,smoothstep(.0,.63,reflected.y));
   float clouds=texture2D(fields,reflected.xz/(max(0.,reflected.y)+.07)*.061+vec2(.0013*clock,0.)).b;
   sky=mix(sky,skyTint,.52*smoothstep(.5,.8,clouds));
   sky*=.27+.73*smoothstep(-.05,.17,reflected.y);
   // Sky occlusion by the wave, shore and palms at shallow view angles.
   float horizon=1.-smoothstep(.0,.22,reflected.y);
   sky*=1.-horizon*(.49*smoothstep(.25,.9,reflected.z)+.68*smoothstep(.15,.83,-reflected.z));
   float shade=clamp(mask.y,0.,1.);
   float depth=smoothstep(.02,2.52,world.y+.32*(swell-.5));
   float beam=texture2D(fields,flow*vec2(.27,.042)+.021*warp).b;
   float shoal=smoothstep(-26.,-3.,strand+1.68*warp);
   vec3 col=mix(vec3(.003,.045,.085),vec3(.004,.185,.195),depth);
   col=mix(col,vec3(.055,.46,.36),shoal);
   col*=.52+.47*swell+.28*warp+.22*beam;
   // Transmission through the narrowing lip and caustics on the face.
   float lip=smoothstep(1.27,2.62,world.y+.27*beam);
   col+=vec3(.055,.30,.17)*lip*lip*(.37+1.2*beam+.27*grain);
   col+=vec3(.004,.048,.036)*smoothstep(.42,.99,beam+.21*warp)*wall;
   col=mix(col,sky,.021+(.84-.32*shoal)*f);
   col*=1.-.76*shade;
   float spec=clamp(dot(reflected,light),0.,1.);
   float glint=(2.6*pow(spec,640.)+.24*pow(spec,57.))*(1.-shade);
   vec2 delta=world.xz-rider.xz;
   vec2 local=vec2(dot(delta,heading),dot(delta,vec2(-heading.y,heading.x)));

   // Broken water runs shoreward. Two sizes of stretched bubble walls
   // dissolve into independent filaments behind the breaker and board.
   vec2 washUV=uv+vec2(.23,-.76)*clock;
   vec4 poolTex=texture2D(fields,washUV*vec2(.053,.081)+.022*swellTex.rg);
   float foamField=poolTex.b;
   vec2 curl=washUV+.31*poolTex.rg+.09*waveTex.rg+.016*ripple.rg;
   vec4 cell=texture2D(fields,curl*vec2(.25,.39));
   vec4 fizz=texture2D(fields,curl*1.52+cell.rg*.094);
   float bubbles=.61*cell.b+.39*fizz.b;
   float lace=smoothstep(.18,.87,cell.a+.57*fizz.a-.15);
   float froth=smoothstep(.22,.85,mask.x+.72*(bubbles-.5)+.26*lace+.18*(fine-.5));
   froth*=smoothstep(.0,.11,mask.x);
   float pools=smoothstep(1.6,6.,world.z+1.86*foamField)*smoothstep(.45,.82,foamField+.21*(warp-.5));
   float remnants=pools*(.035+.51*lace+.32*smoothstep(.48,.79,bubbles));
   float streak=smoothstep(1.87,2.53,world.y)*smoothstep(.56,.93,warp+.23*(grain-.5))*(.26+.54*lace);
   streak+=wall*.14*lace*smoothstep(.66,.93,warp+.26*grain);
   // The line comes from the same world-space path as the board. It
   // widens and dissipates with distance behind the tail.
   float age=max(0.,-local.x);
   float width=.062+.082*age;
   float across=max(0.,track+((bubbles-.5)*.81+(grain-.5)*.46)*width)/width;
   float wake=smoothstep(.54,.91,age)*(1.-smoothstep(.97,4.1,age))*
      (1.-smoothstep(.39,1.38,across))*(.06+.70*bubbles+.45*lace+.18*grain);
   wake*=mix(1.,.26+.52*lace+.38*bubbles,smoothstep(1.,2.46,age));
   float foam=clamp(max(max(remnants,streak),max(wake,froth)),0.,1.);
   float diffuse=.31+.34*max(0.,dot(light,n))+.22*bubbles+.13*fine+.14*warp;
   col=mix(col,vec3(.82,.93,.91)*diffuse*(1.-.38*shade),foam);
   glint*=1.-foam;
   col*=1.-.48*exp(-dot(local*vec2(1.45,4.7),local*vec2(1.45,4.7)));
   // Broken water runs up the shallows in irregular bands.
   float foamEdge=strand+.78*sin(1.8*clock+.57*sin(.54*world.x))+.39*(warp-.5)+.37*(swell-.5);
   float wash=strand+8.1-1.6*sin(clock+.4*sin(.26*world.x))+.31*sin(.91*world.x+clock)+.15*sin(2.4*world.x-clock);
   float surf=smoothstep(-1.1,.0,wash+bubbles)*(1.-smoothstep(.76,5.,wash))*(.64+.73*lace);
   surf+=smoothstep(-7.3,-4.8,foamEdge)*smoothstep(.25,.68,foamField+.38*lace)*(.2+.41*lace);
   surf=max(surf,smoothstep(-4.,.0,foamEdge)*(bubbles*.48+lace*.54));
   surf=max(surf,1.-smoothstep(.04,.46,abs(foamEdge+.29)));
   col=mix(col,vec3(.75,.91,.94)*(.7+.5*bubbles),clamp(surf,0.,1.));
   vec4 dunes=texture2D(fields,world.xz*.08);
   vec3 sand=mix(vec3(.41,.28,.16),vec3(.98,.77,.48),smoothstep(.57,2.4,strand+.46*dunes.b));
   vec4 grit=texture2D(fields,world.xz*.52);
   float trail=texture2D(fields,world.xz*vec2(.045,.17)).b;
   float drift=texture2D(fields,world.xz*vec2(.042,.095)).g;
   sand*=.48+.38*dunes.b+.12*dunes.r+.25*trail+.29*grit.b;
   sand*=1.-.4*smoothstep(.57,.74,drift+.09*grit.b)*smoothstep(2.6,4.7,strand);
   sand*=1.-.24*(1.-smoothstep(.0,.32,abs(strand-2.6+.7*trail)))*grit.b;
   float shadeEdge=strand+2.1*dunes.b+1.2*trail+.62*sin(world.x*.67)+.39*grit.g;
   float understory=smoothstep(6.7,7.2,shadeEdge+1.27*(grit.b-.42)+.72*sin(world.x*.32));
   sand=mix(sand,vec3(.11,.18,.025)*(.61+1.7*grit.r),understory);
   sand*=1.-.56*smoothstep(5.2,6.6,shadeEdge);
   sand=mix(sand,sky,.42*(1.-smoothstep(.0,1.66,foamEdge)));
   sand*=1.-.56*smoothstep(4.2,6.9,strand+1.15*dunes.b);
   sand=mix(sand,vec3(.037,.074,.017),smoothstep(5.1,7.5,strand+dunes.b));
   col=mix(col,sand,smoothstep(-.1,.09,foamEdge+.12*grain));
   glint*=1.-smoothstep(.0,.6,foamEdge);
   float shadow=getShadowMask();
   col*=waterLight*(.59+.41*shadow);
   glint*=shadow;
   col+=moon*vec3(.006,.014,.028)*(.55+.55*depth);
   col+=sunColor*glint*mix(.95,.38,moon);
   col=mix(col,skyTint,(.17*smoothstep(17.,110.,dist)+.83*smoothstep(109.,178.,dist)));
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`

export function createOcean(scene,lighting){
 const geo=new T.PlaneGeometry(1,1,spans,rows)
 const pos=geo.attributes.position
 const mask=new T.BufferAttribute(new Float32Array(pos.count*4),4)
 geo.setAttribute('aeration',mask)
 const clock=lighting.uniforms.clock,skyTint={value:scene.background}
 const rider={value:new T.Vector3()},heading={value:new T.Vector2()}
 const sea=new T.Mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader,lights:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...lighting.uniforms,skyTint,rider,heading},side:T.DoubleSide}))
 sea.receiveShadow=true
 sea.frustumCulled=false
 scene.add(sea)
 const fields=Array.from({length:4},()=>new Float32Array(stations.length))
 const [z,y,foam,shade]=fields
 const splash=createSpray(scene)
 const lip=Array.from({length:spans+1},()=>new T.Vector3())
 return (p,forward,time,dir)=>{
  const offset=p.x
  rider.value.copy(p)
  heading.value.set(forward.x,forward.z).normalize()
  clock.value=time
  sea.position.x=offset
  const gap=pocketGap(time)
  for(let i=0;i<=spans;i++){
   // Resolve the barrel to centimetres, then stretch the grid into the haze.
   const r=(i-spans/2)/76,q=(Math.abs(i-spans/2)-76)/44
   const dx=q<=0?5*r+8*r**5:Math.sign(r)*(13+32*q+144*q**4)
   profile(offset+dx,-dir*dx-gap,time,z,y,foam,shade)
   const x=offset+dx,edge=beach(x)
   lip[dir===1 ? spans-i : i].set(x,y[14],z[14])
   const trackZ=rideLine(time/PI+dir*dx/run).across
   const trackY=height(x,trackZ,time)
   const shoulder=1-smooth(2.1,16,dir*dx)
   // Open ocean with Gerstner swells - no second wave in the back
   for(let j=0;j<outerRows;j++){
    const r=(outerRows-j)/outerRows
    const offshore=-10-24*r-152*r**10
    const k=j*(spans+1)+i
    pos.setXYZ(k,dx,height(x,offshore,time),offshore)
    mask.setXYZW(k,0,0,trackZ-offshore,offshore-edge)
   }
   for(let j=0;j<=rows-outerRows;j++){
    const {b,t}=sections[j]
    const a=Math.max(0,b-1),d=Math.min(stations.length-1,b+2)
    const k=(j+outerRows)*(spans+1)+i
    let depth=curve(z[a],z[b],z[b+1],z[d],t)
    let top=curve(y[a],y[b],y[b+1],y[d],t)
    if(shoulder<1){
     const flat=.006*sin(x*.93+depth*2+time)+.004*cos(depth*3-time*2)
     top=mix(flat+.49*(1-smooth(-7,1,depth)),top,1-(1-shoulder)*smooth(-9,-4,depth))
    }
    if(depth>9){
     depth+=(edge-30)*smooth(9,24,depth)
     const d=depth-edge
     const roll=d+8.1-1.6*sin(time+.4*sin(.26*x))+.31*sin(.91*x+time)+.15*sin(2.4*x-time)
     const inside=.11*sin(.85*x-.8*time+1.24*depth)+.06*cos(1.82*depth-.66*x-time)
     top+=smooth(9,16,depth)*(inside+.54*exp(-((roll/(roll>0?.66:1.55))**2)))
     top=mix(top,sandHeight(x,depth,edge),smooth(-2,.95,d))
    }
    pos.setXYZ(k,dx,top,depth)
    mask.setXYZW(k,curve(foam[a],foam[b],foam[b+1],foam[d],t),curve(shade[a],shade[b],shade[b+1],shade[d],t),Math.sqrt((depth-trackZ)**2+.46*(top-trackY)**2),depth-edge)
   }
  }
  pos.needsUpdate=mask.needsUpdate=true
  geo.computeVertexNormals()
  splash(offset-dir*gap,time,dir,lip)
 }
}

// Legacy spray layer for ride.js wake effect - kept for backward compatibility
function foamPoints(scene,count,size,opacity){
  const g=new T.BufferGeometry()
  const p=new T.BufferAttribute(new Float32Array(count*3),3)
  g.setAttribute('position',p)
  const mat=new T.PointsMaterial({color:0xe8f1ec,size,transparent:true,opacity,depthWrite:false})
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
    'float dist=length(gl_PointCoord-.5);\ndiffuseColor.a *= 1.-smoothstep(.05,.48,dist);\ndiffuseColor.a *= smoothstep(.5,.35,dist);\n#include <opaque_fragment>')
  }
  const particles=new T.Points(g,mat)
  particles.frustumCulled=false
  scene.add(particles)
  return p
}
// Seeds stay fixed while the lesson is paused, scrubbed or mirrored.
export function sprayLayer(scene,count,size,opacity,seed){
 const points=foamPoints(scene,count,size,opacity)
 const seeds=Array.from({length:count},(_,i)=>{
  const k=seed+4*i
  return [rand(k),rand(k+1),rand(k+2),rand(k+3)]
 })
 return {points,seeds}
}

function createSpray(scene){
 const layers=[sprayLayer(scene,450,.46,.17,0),sprayLayer(scene,940,.104,.34,2000),
               sprayLayer(scene,1650,.029,.63,6000)]
 const veil=[sprayLayer(scene,420,.17,.14,17000),sprayLayer(scene,1380,.027,.54,19000)]
 return (offset,time,dir,lip)=>{
  // Sample the actual falling edge of the mesh. As it peels, fine drops
  // detach from the lip and soften the silhouette of the closing section.
  for(const {points,seeds} of veil){
   let j=0
   for(let i=0;i<points.count;i++){
    const [start,speed,spread,side]=seeds[i]
    const age=fract(start+time*(1.71+speed))
    const x=offset-dir*(1.09+2.06*(i+spread)/points.count)
    while(j<spans-1 && dir*(lip[j+1].x-x)>0)j++
    const a=lip[j],b=lip[j+1],f=(x-a.x)/(b.x-a.x)
    const y=mix(a.y,b.y,f)-(.06+.31*speed)*age*age
    const z=mix(a.z,b.z,f)+(.45-side)*(.035+.29*age)
    points.setXYZ(i,x,y,z)
   }
   points.needsUpdate=true
  }
  for(const {points,seeds} of layers){
   for(let i=0;i<points.count;i++){
    const [start,speed,spread,side]=seeds[i]
    // Wind tears fine spray off the top of the pitching sheet. The
    // denser splash at touchdown shoots up and towards the beach.
    const feather=side<.39
    const age=fract(start+time*(1.12+.6*speed))
    const behind=feather?.42+3.25*spread:3.01+4.9*spread**2
    const x=offset-dir*(behind+age*(.48+.3*speed))
    const lift=4*age*(1-age)
    let y,z
    if(feather){
     z=-1.24-(.74+speed)*age+.46*side+.19*sin(2*x+time)
     const gust=.73+.24*sin(4.6*x+time*2.7)+.15*sin(8*x-time)
     y=2.53+.095*sin(1.55*x-.84*time)+(.06+.84*speed*side*2.56)*lift*gust-.29*age
    }else{
     z=.68+(side-.32)*.66+age*(.76+1.19*speed)+.19*sin(2*x+time)+1.36*spread*spread
     y=.68+.12*sin(4*x-2*time)+(.32+1.13*speed)*lift*(1-.65*spread)-.73*age
    }
    points.setXYZ(i,x,y,z)
   }
   points.needsUpdate=true
  }
 }
}
