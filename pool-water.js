import * as T from 'three'
import {createRailContacts,createWakeSources,railSamples} from './board.js'
import {poolSurface,waterGeometry,lane} from './pool.js'
import {createSpray} from './spray.js'
import {breakerGeometry,addWash} from './breaker.js'
import recorded from './spray-samples.json' with {type:'json'}

// The geometry is the sampled free surface. The shader adds only optical
// detail: reflections, aeration on steep faces and the board's wake.
const vertexShader=`
 #include <common>
 #include <shadowmap_pars_vertex>
 #ifdef BREAKER
  attribute float clearance;
 #else
  attribute float aeration;
 #endif
 varying vec3 world, norm;
 #ifdef BREAKER
  varying float thickness;
 #else
  varying float wash;
 #endif
 void main(){
  #ifdef BREAKER
   thickness=clearance;
  #else
   wash=aeration;
  #endif
  world=(modelMatrix*vec4(position,1.)).xyz;
  norm=mat3(modelMatrix)*normal;
  vec4 worldPosition=vec4(world,1.);
  vec3 transformedNormal=normalMatrix*normal;
  #include <shadowmap_vertex>
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const fragmentShader=`
 #include <common>
 #include <packing>
 #include <shadowmap_pars_fragment>
 uniform bool receiveShadow;
 #include <shadowmask_pars_fragment>
 varying vec3 world, norm;
 #ifdef BREAKER
  varying float thickness;
 #else
  varying float wash;
 #endif
 uniform sampler2D fields;
 uniform samplerCube hall;
 uniform vec3 rider;
 uniform vec2 heading;
 uniform vec3 wakeSources[4];
 uniform mat4 worldToDeck;
 uniform vec4 railProfile[${railSamples}];
 uniform float clock;
 void main(){
  vec3 eye=normalize(cameraPosition-world);
  vec3 n=normalize(norm);
  vec2 uv=world.xz+vec2(.85,.17)*clock;
  vec4 swell=texture2D(fields,uv*.077);
  vec4 ripple=texture2D(fields,uv*.31+.045*swell.rg-vec2(.08,.2)*clock);
  vec4 grain=texture2D(fields,uv*.91+.08*ripple.rg+.28*clock);
  vec2 distortion=.16*(swell.rg-.5)+.19*(ripple.rg-.5)+.09*(grain.rg-.5);
  float steepness=1.-n.y;
  n=normalize(n+vec3(distortion.x,0.,distortion.y));
  vec3 ray=reflect(-eye,n);
  float fresnel=.035+.82*pow(1.-clamp(dot(n,eye),0.,1.),4.);
  vec3 reflection=textureCube(hall,ray).rgb;
  float bubbles=.46*ripple.a+.54*grain.a;
  vec3 water=mix(vec3(.006,.21,.29),vec3(.018,.58,.58),clamp(.24*world.y+.58*swell.b+.22*ripple.b,0.,1.));
  water*=.8+.28*grain.b+.27*ripple.b;
  water+=vec3(.03,.16,.12)*smoothstep(.55,1.65,world.y)*swell.b;
  vec2 delta=world.xz-rider.xz;
  vec2 local=vec2(dot(delta,heading),dot(delta,vec2(-heading.y,heading.x)));
  float back=-local.x;
  float spread=.19+.18*max(0.,back);
  float wake=smoothstep(.38,1.15,back)*(1.-smoothstep(1.,4.7,back))*
   (1.-smoothstep(.4,1.2,abs(local.y+.17*(ripple.b-.5))/spread));
  float foam=smoothstep(.26,.64,steepness+.48*(bubbles-.42)+.22*(grain.b-.5))*
   smoothstep(.28,1.45,world.y);
  #ifdef BREAKER
   float froth=texture2D(fields,world.xy*.68+uv*.43+.04*ripple.rg+.31*clock).b;
   float mixFoam=smoothstep(-.04,.16,thickness+.29*(froth-.48)+.17*(ripple.b-.5));
   foam=max(foam*.45,mixFoam*smoothstep(.21,.76,.69*froth+.43*grain.b+.32*bubbles));
   if(thickness+.08*(grain.b-.6)<.005)discard;
  #else
   float churn=.41*ripple.b+.33*grain.b+.26*bubbles;
   foam=max(foam,smoothstep(.16,.71,wash+.76*(churn-.49))*churn*1.45);
  #endif
  // Break up a narrow strip of foam along the same wet sections that
  // launch the droplets. Each sample stores left/right depths and widths.
  vec3 deck=(worldToDeck*vec4(world,1.)).xyz;
  if(abs(deck.x)<1.14 && abs(deck.z)<.65){
   float sampleAt=(deck.x/2.28+.5)*${railSamples-1}.0;
   int i=clamp(int(sampleAt),0,${railSamples-2});
   vec4 profile=mix(railProfile[i],railProfile[i+1],fract(sampleAt));
   vec2 edge=deck.z<0.?profile.xz:profile.yw;
   float wet=smoothstep(0.,.04,edge.x);
   float width=.065+.85*max(edge.x,0.);
   float distanceToEdge=abs(deck.z-edge.y+.055*(grain.b-.5));
   float froth=wet*(1.-smoothstep(.01,width,distanceToEdge));
   foam=max(foam,froth*clamp(.24+1.12*bubbles+.35*ripple.b,0.,1.));
  }
  // Narrow streams from the fins merge into the broader tail wake.
  if(back>.25 && back<3.){
   for(int i=0;i<4;i++){
    vec2 offset=world.xz-wakeSources[i].xy;
    float aft=-dot(offset,heading);
    float side=dot(offset,vec2(-heading.y,heading.x));
    float radius=(i==0?.13:.075)+.19*max(0.,aft);
    float track=1.-smoothstep(.15,1.,abs(side+.09*(ripple.b-.5))/radius);
    track*=smoothstep(-.06,.08,aft)*(1.-smoothstep(.12,1.5,aft));
    foam=max(foam,track*wakeSources[i].z*clamp(.4+.9*bubbles+.3*grain.b,0.,1.));
   }
  }
  foam=max(foam,wake*clamp(.15+.75*bubbles+.42*ripple.b,0.,1.));
  // Broad warm glints connect the water to the low evening light.
  vec3 sunlight=normalize(vec3(-.5,.58,.64));
  float glint=pow(max(0.,dot(reflect(-sunlight,n),eye)),90.);
  vec3 color=mix(water,reflection,fresnel);
  color+=vec3(1.,.55,.29)*glint*.65;
  color=mix(color,vec3(.86,.99,1.)*(.54+.5*grain.b+.22*bubbles),foam);
  #ifdef BREAKER
   color*=.67+.33*max(0.,dot(n,normalize(vec3(-.2,.9,.4))));
  #endif
  color*=1.-.56*exp(-dot(local*vec2(1.34,4.2),local*vec2(1.34,4.2)));
  color*=.67+.33*getShadowMask();
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`

export function poolWater(scene,renderer,loaded){
 const target=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const probe=new T.CubeCamera(.1,140,target)
 probe.position.set(0,1.2,lane)
 probe.update(renderer,scene)
 const texture=new T.TextureLoader().load('/water.png',loaded)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 const contacts=createRailContacts(),wakeSources=createWakeSources()
 const uniforms={
  fields:{value:texture},hall:{value:target.texture},clock:{value:0},
  rider:{value:new T.Vector3()},heading:{value:new T.Vector2()},
  wakeSources:{value:[]},worldToDeck:{value:new T.Matrix4()},
  railProfile:{value:Array.from({length:railSamples},()=>new T.Vector4())}
 }
 const finish=new T.ShaderMaterial({vertexShader,fragmentShader,lights:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...uniforms},side:T.DoubleSide})
 let height=poolSurface()
 const water=new T.Mesh(addWash(waterGeometry(height),recorded.front),finish)
 water.name='pool-water'
 water.receiveShadow=true
 scene.add(water)
 const whitewater=new T.ShaderMaterial({
  vertexShader,fragmentShader,uniforms:finish.uniforms,lights:true,
  side:T.DoubleSide,defines:{BREAKER:1}
 })
 const lip=new T.Mesh(breakerGeometry(recorded.front,height),whitewater)
 lip.name='breaking-wave'
 lip.receiveShadow=true
 water.add(lip)
 const spray=createSpray(scene,renderer)
 // The bundled WebGPU recording gives an immediate first frame, including
 // on WebGL-only devices. Solve one stroke per visit and reuse it for seeks.
 if(navigator.gpu)import('./pool-physics.js').then(m=>m.simulatePool()).then(({frames,spray:tracks,front})=>{
  const result=poolSurface(frames)
  const geometry=addWash(waterGeometry(result),front)
  const breaker=breakerGeometry(front,result)
  spray.setTracks(tracks)
  lip.geometry.dispose()
  lip.geometry=breaker
  water.geometry.dispose()
  water.geometry=geometry
  height=result
  loaded()
 }).catch(error=>console.warn('Using recorded WebGPU pool simulation.',error))
 return {
  get height(){return height},
  update(frame,dir,u,pose){
   const {p,forward,angle}=frame
   const rails=contacts(frame.elevation,pose)
   uniforms.worldToDeck.value.makeRotationFromQuaternion(pose.rotation).setPosition(pose.position).invert()
   for(let i=0;i<railSamples;i++){
    const a=rails[0][i],b=rails[1][i]
    uniforms.railProfile.value[i].set(a.depth,b.depth,a.local.z,b.local.z)
   }
   const sources=wakeSources(frame.elevation,pose)
   uniforms.wakeSources.value=sources
   spray.update(frame,dir,u,rails,sources)
   water.scale.x=dir
   uniforms.clock.value=angle*lane
   uniforms.rider.value.copy(p)
   uniforms.heading.value.set(forward.x,forward.z).normalize()
  }
 }
}
