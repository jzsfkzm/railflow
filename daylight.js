import * as T from 'three'

// Local civil time, without location access. Blend around the boundaries
// so a session in progress never changes lighting in a single frame.
const looks=[
 {name:'Full moon',horizon:0x344c78,sky:0x040d26,band:0x182b57,water:0x738abd,
  sun:0xbadfff,fill:0x9abff9,ground:0x789fd8,power:2.1,ambient:1.93,altitude:.081,moon:1},
 {name:'Sunrise',horizon:0xffce96,sky:0x5788c5,band:0xf39ca6,water:0xb1a4bd,
  sun:0xffdb9c,fill:0xffe6dc,ground:0x7183a3,power:3.1,ambient:1.36,altitude:.055,moon:0},
 {name:'Noon',horizon:0xc4dce5,sky:0x4284ba,band:0x83b1c9,water:0xdde8e8,
  sun:0xfff6df,fill:0xfffaff,ground:0x8ebfc6,power:2.55,ambient:1.55,altitude:1.55,moon:0},
 {name:'Sunset',horizon:0xff984a,sky:0x373969,band:0xc55371,water:0x97738c,
  sun:0xffab5f,fill:0xffc7ba,ground:0x625c86,power:3.65,ambient:1.25,altitude:.047,moon:0}
]
const boundaries=[300,480,1020,1200]
export function sessionAt(minute){
 const index=boundaries.filter(t=>minute>=t).length%4
 return looks[index].name
}
export function localMinute(date=new Date()){
 return date.getHours()*60+date.getMinutes()
}
export function daylight(scene,sun,fill){
 const light=new T.Vector3(),sky=new T.Color(),band=new T.Color(),water=new T.Color()
 const uniforms={light:{value:light},horizon:{value:scene.background},zenith:{value:sky},band:{value:band},
   moon:{value:0},waterLight:{value:water},sunColor:{value:sun.color}}
 let last=-1,altitude
 const foam=[]
 function update(minute,dir){
  if(last!==minute){
   last=minute
   const edge=boundaries.findIndex(t=>Math.abs(minute-t)<20)
   const start=edge<0?looks.find(v=>v.name===sessionAt(minute)):looks[edge]
   const end=edge<0?start:looks[(edge+1)%4]
   const f=edge<0?0:T.MathUtils.smoothstep(minute,boundaries[edge]-20,boundaries[edge]+20)
   const number=key=>T.MathUtils.lerp(start[key],end[key],f)
   const color=(out,key)=>out.setHex(start[key]).lerp(new T.Color(end[key]),f)
   color(scene.background,'horizon');color(sky,'sky');color(band,'band');color(water,'water')
   scene.fog.color.copy(scene.background)
   color(sun.color,'sun');color(fill.color,'fill');color(fill.groundColor,'ground')
   sun.intensity=number('power');fill.intensity=number('ambient')
   altitude=number('altitude')
   uniforms.moon.value=number('moon')
   if(!foam.length)scene.traverse(o=>{if(o.isPoints)foam.push(o.material)})
   for(const mat of foam)mat.color.copy(water).multiplyScalar(1.1)
  }
  light.set(dir,altitude,.31).normalize()
 }
 return {uniforms,update}
}
