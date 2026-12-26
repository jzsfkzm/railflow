import * as T from 'three'
import {beach,coastLength,sandHeight} from './shore.js'
const {sin,cos,PI}=Math
const random=i=>T.MathUtils.euclideanModulo(sin(i*73.65+14)*43758.54,1)

// Each grove follows the dune in 3D. Vary the spacing, depth and scale of
// the layers to break up the skyline and give the trees parallax.
function vegetation(scene,uniforms,palms){
 const material=new T.ShaderMaterial({
  uniforms:{...uniforms,palms:{value:palms}},side:T.DoubleSide,alphaToCoverage:true,
  vertexShader:`
   attribute float brightness;
   varying float shade;
   varying vec2 leaf;
   varying vec3 world;
   uniform float clock;
   void main(){
    shade=brightness;
    leaf=uv;
    world=(modelMatrix*vec4(position,1.)).xyz;
    float depth=length(world.xz-cameraPosition.xz);
    world.y*=1.-smoothstep(100.,162.,depth);
    float wind=sin(world.x*.69+clock*2.)+.46*sin(world.x*3.1+clock*4.);
    world.x+=.12*wind*uv.y*uv.y;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   varying float shade;
   varying vec2 leaf;
   varying vec3 world;
   uniform sampler2D palms;
   uniform vec3 waterLight,sunColor,horizon;
   uniform float moon;
   void main(){
    vec4 texel=texture2D(palms,leaf);
    float coverage=smoothstep(.22,.75,texel.a);
    if(coverage<.01)discard;
    vec3 col=texel.rgb*shade*mix(waterLight,sunColor,.32)*vec3(.88,1.08,1.22);
    col*=mix(.48,1.,smoothstep(.0,.22,leaf.y))*(1.-.72*moon);
    float dist=length(world-cameraPosition);
    float haze=.018+.27*smoothstep(35.,112.,dist)+.71*smoothstep(95.,163.,dist);
    gl_FragColor=vec4(mix(col,horizon,min(haze,1.)),coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const length=coastLength/7
 const groves=Array.from({length:7},(_,tile)=>{
  const pos=[],uv=[],shade=[],index=[]
  let seed=3187*tile
  const rnd=()=>random(++seed)
  for(const [row,count] of [2,3,6].entries()){
   const spacing=length/count
   for(let j=0;j<count;j++){
    const start=tile*length+(j-.46+.22*rnd())*spacing
    const width=spacing*(1.15+.24*rnd()),flip=rnd()>.5
    const h=[12,8.7,3.8][row]*(.64+.57*rnd())
    const offset=[14,8.7,5.4][row]+(row===2?3.2:1.6)*rnd()
    const tilt=(rnd()-.5)*.24
    const brightness=[.46,.86,1.13][row]*(.75+.48*rnd())
    for(let i=0;i<=24;i++){
     const u=i/24,x=start+u*width
     const edge=beach(x),z=edge+offset+tilt*(u-.5)*width+.64*sin(.37*x+row)
     const base=sandHeight(x,z,edge)-.48
     const k=pos.length/3
     pos.push(x,base,z,x,base+h,z)
     uv.push(flip?1-u:u,0,flip?1-u:u,1)
     shade.push(brightness,brightness)
     if(i<24)index.push(k,k+1,k+2,k+1,k+3,k+2)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('brightness',new T.Float32BufferAttribute(shade,1))
  geo.setIndex(index)
  const trees=new T.Mesh(geo,material)
  // Low volcanic outcrops break up the sand at the base of the grove.
  const rock=new T.IcosahedronGeometry(1,1)
  const points=rock.attributes.position
  for(let i=0;i<points.count;i++){
   const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
   const f=.94+.15*sin(8*x+7*y+5*z)
   points.setXYZ(i,x*f,y*f,z*f)
  }
  rock.computeVertexNormals()
  const basalt=new T.InstancedMesh(rock,new T.MeshStandardMaterial({roughness:1}),46)
  const stone=new T.Object3D()
  let patch,depth,scale
  for(let i=0;i<basalt.count;i++){
   if(i%12===0){
    patch=tile*length+rnd()*length
    depth=2.1+3.4*rnd()
    scale=.45+1.1*rnd()
   }
   const x=patch+(rnd()-.5)*scale*6,edge=beach(x)
   const z=edge+depth+2.6*(rnd()-.5)
   const radius=scale*(.15+.75*rnd()**3)
   stone.position.set(x,sandHeight(x,z,edge)-radius*.14,z)
   stone.scale.set(1.37*radius,radius*(.48+rnd()*.46),radius)
   stone.rotation.set(.43*rnd(),PI*rnd(),.37*rnd())
   stone.updateMatrix()
   basalt.setMatrixAt(i,stone.matrix)
   basalt.setColorAt(i,new T.Color(0x504840).multiplyScalar(.48+.86*rnd()))
  }
  trees.add(basalt)
  scene.add(trees)
  return trees
 })
 return x=>{
  for(const [i,tile] of groves.entries()){
   tile.position.x=coastLength*Math.round((x-(i+.5)*length)/coastLength)
  }
 }
}

// A folded ridgeline beyond the palms. Erosion gullies and canopy detail live
// in world coordinates, so the hills stay fixed as the board moves.
function hills(scene,uniforms){
 const material=new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,
  vertexShader:`
   varying vec3 world;
   varying vec3 slope;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    float depth=length(world.xz-cameraPosition.xz);
    world.y*=(1.-smoothstep(95.,169.,depth));
    slope=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   varying vec3 world,slope;
   uniform sampler2D fields;
   uniform vec3 light,waterLight,horizon;
   uniform float moon;
   void main(){
    vec2 p=world.xy+vec2(.17,.57)*world.z;
    vec4 f=texture2D(fields,p*.027);
    float crown=texture2D(fields,p*.095+f.rg*.028).b;
    float sun=max(0.,dot(normalize(slope+vec3(f.rg-.5,0.)*.65),light));
    vec3 col=mix(vec3(.015,.048,.045),vec3(.123,.193,.072),clamp(.24*sun+.68*crown+.37*f.b-.28,0.,1.));
    col*=waterLight*(.48+sun)*(1.-.76*moon);
    float dist=length(world-cameraPosition);
    float haze=.036+.28*smoothstep(47.,116.,dist)+.69*smoothstep(110.,169.,dist);
    gl_FragColor=vec4(mix(col,horizon,min(1.,haze)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const tiles=[]
 for(let i=0;i<7;i++){
  const geo=new T.PlaneGeometry(1,1,128,24)
  const pos=geo.attributes.position
  for(let n=0;n<pos.count;n++){
   const u=(n%129)/128,v=Math.floor(n/129)/24
   const x=(i+u)*coastLength/7,t=2*PI*x/coastLength
   const g=t+.036*v+.014*sin(9*t+2*v)
   const ridge=18+7*sin(3*g)+4*cos(8*g)+2.5*sin(24*g)+1.55*sin(51*g)+.86*sin(87*t)+.57*sin(234*t)
   const spur=1.6*sin(27*t-3*v)+1.4*cos(48*t+5*v)+random((i*128+n%129)%896)
   const y=-1+v*(ridge+spur)+sin(PI*v)*(4.5*sin(14*t+v*5)+1.65*sin(49*t+v*13)+1.15*cos(89*t-v*14))
   pos.setXYZ(n,x,y,49+46*v+sin(g*12)*6+2.7*cos(g*31))
  }
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material)
  scene.add(mesh);tiles.push(mesh)
 }
 return x=>tiles.forEach((tile,i)=>{
  tile.position.x=coastLength*Math.round(x/coastLength-(i+.5)/7)
 })
}
export function coast(scene,sun,renderer,lighting,palms){
 const positionTrees=vegetation(scene,lighting.uniforms,palms)
 const positionHills=hills(scene,lighting.uniforms)
 const light=lighting.uniforms.light.value
 const sky=new T.Mesh(new T.SphereGeometry(244,48,32),new T.ShaderMaterial({
  uniforms:lighting.uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 ray;
  uniform vec3 light,horizon,zenith,band,sunColor;
  uniform float moon,clock;
  uniform sampler2D fields;
  float hash(vec2 p){return fract(sin(dot(p,vec2(17.23,91.77)))*47453.63);}
  void main(){
   vec3 d=normalize(ray);
   float dist=length(d-light);
   vec3 c=mix(horizon,band,smoothstep(0.,.17,d.y));
   c=mix(c,zenith,smoothstep(.12,.49,d.y));
   // Intersect a high cloud layer with the view ray.
   vec2 uvCloud=d.xz/(max(0.,d.y)+.07)*.061+vec2(.0013*clock,0.);
   float cloud=texture2D(fields,uvCloud).b;
   cloud+=.32*texture2D(fields,uvCloud*3.51+.017*cloud).b;
   cloud+=.13*texture2D(fields,uvCloud*9.24).b;
   float cover=smoothstep(.78,1.14,cloud)*smoothstep(.0,.14,d.y);
   c=mix(c,mix(band,sunColor,.54+.31*smoothstep(.8,1.13,cloud))*(1.-.87*moon),cover*.84);
   vec2 stars=vec2(atan(d.z,d.x),asin(d.y))*85.;
   float seed=hash(floor(stars));
   float sparkle=1.-smoothstep(.0,.13,length(fract(stars)-.5));
   c+=moon*step(.944,seed)*sparkle*smoothstep(.05,.21,d.y)*.65;
   float halo=.43*exp(-dist*6.)+.9*exp(-dist*33.);
   c+=sunColor*halo*mix(1.,.24,moon);
   vec2 uv=vec2(dot(d,normalize(cross(light,vec3(0.,1.,0.)))),d.y-light.y)/.036;
   float maria=.5+.24*sin(9.*uv.x+sin(7.*uv.y))+.18*cos(15.*uv.y+sin(11.*uv.x));
   vec3 disc=mix(vec3(6.,4.7,2.1),vec3(.76,.87,1.)*(.79+.27*maria),moon);
   float radius=mix(.022,.035,moon);
   c=mix(c,disc,1.-smoothstep(radius,radius+.003,dist));
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 scene.add(sky,sun.target)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.1,far:32})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.012
 sun.shadow.bias=-.00015
 return (p,camera)=>{
  camera.getWorldPosition(sky.position)
  sun.target.position.copy(p)
  sun.position.copy(p).addScaledVector(light,15)
  positionTrees(p.x)
  positionHills(p.x)
 }
}
