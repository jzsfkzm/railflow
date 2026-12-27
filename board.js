import {Vector3,MathUtils} from 'three'

// Cross sections taper to a point at both ends and rise at the nose and tail.
export function deckPoint(i,j){
 const {PI,sin,cos}=Math
 const s=i/60,a=j*PI/12
 const taper=Math.pow(Math.max(0,sin(PI*s)),.8)
 const width=.31*taper*(1.12-.25*s)
 return new Vector3(2.28*s-1.14,.043*sin(a)*taper+.16*s**6+.055*(1-s)**5,width*cos(a))
}

// Sample just below each rail's widest point. Use the same board transform
// and water height as the renderer, including pitch, rocker and rail roll.
export const railSamples=31
export function createRailContacts(){
 const rails=[13,23].map(section=>Array.from({length:railSamples},(_,i)=>({
  local:deckPoint(i*60/(railSamples-1),section),point:new Vector3(),depth:0
 })))
 return (elevation,{position,rotation})=>{
  for(const rail of rails)for(const sample of rail){
   const {point,local}=sample
   point.copy(local).applyQuaternion(rotation).add(position)
   sample.depth=elevation(point.x,point.z)-point.y
  }
  return rails
 }
}

export const finSpecs=[
 {name:'fin-center',station:9,section:18,cant:0,scale:.9},
 {name:'fin-left',station:9,section:15,cant:.28,scale:.8},
 {name:'fin-right',station:9,section:21,cant:-.28,scale:.8}
]

// The tail and fin trails persist as the rails release. Keep their origins
// attached to the board and increase turbulence as each tip digs deeper.
export function createWakeSources(){
 const tips=[deckPoint(0,0),...finSpecs.map(({station,section,cant,scale})=>
  new Vector3(-.165,-.125,0).multiplyScalar(scale)
   .applyAxisAngle(new Vector3(1,0,0),cant).add(deckPoint(station,section))
 )]
 const sources=tips.map(()=>new Vector3())
 return (elevation,{position,rotation})=>{
  for(const [i,point] of sources.entries()){
   point.copy(tips[i]).applyQuaternion(rotation).add(position)
   const depth=elevation(point.x,point.z)-point.y
   const power=MathUtils.lerp(i===0?.68:.38,1,MathUtils.smoothstep(depth,-.05,.12))
   point.set(point.x,point.z,power)
  }
  return sources
 }
}
