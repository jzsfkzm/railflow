// Rebuild the packed, seamless ocean fields with node scripts/sea-texture.mjs.
// FFTs aren't needed at runtime. Integer wave numbers wrap exactly, and
// hardware mipmaps filter short waves and bubble edges at grazing angles.
import {execFileSync} from 'node:child_process'
const size=512,tau=2*Math.PI
let seed=151
function random(){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 return seed/4294967296
}
const bytes=Buffer.alloc(size*size*4)
const field=()=>new Float32Array(size*size)
const sx=field(),sy=field(),cloud=field()
const lookup=Float32Array.from({length:size},(_,i)=>Math.sin(i*tau/size))
for(let i=0;i<320;i++){
 const angle=tau*random(),frequency=3*42**random()
 const x=Math.round(frequency*Math.sin(angle)),y=Math.round(frequency*Math.cos(angle))
 const length=Math.hypot(x,y)
 const wind=(.32+.68*Math.abs(y)/length)/Math.pow(length,.21)
 const phase=Math.floor(size*random())
 for(let j=0,k=0;j<size;j++){
  for(let m=0;m<size;m++,k++){
   const h=lookup[(phase+j*y+m*x)&(size-1)]
   sx[k]+=h*x/length*wind
   sy[k]+=h*y/length*wind
   cloud[k]+=h/length**.85
  }
 }
}
function pack(data,channel){
 const rms=Math.sqrt(data.reduce((a,b)=>a+b*b,0)/data.length)
 for(let i=0;i<data.length;i++)bytes[i*4+channel]=Math.max(0,Math.min(255,128+data[i]*44/rms))
}
pack(sx,0);pack(sy,1);pack(cloud,2)
// Difference of the nearest two distances gives the thin web between
// bubbles. Distort this field as it stretches across the moving water.
const count=19
const centers=Array.from({length:count**2},()=>[random(),random()])
for(let j=0;j<size;j++)for(let i=0;i<size;i++){
 const k=j*size+i
 const x=count*(i+.64*sx[k])/size,y=count*(j+.64*sy[k])/size
 let first=10,second=10
 for(let b=Math.floor(y)-1;b<=Math.floor(y)+1;b++)for(let a=Math.floor(x)-1;a<=Math.floor(x)+1;a++){
  const [u,v]=centers[(b+count)%count*count+(a+count)%count]
  const d=(x-a-u)**2+(y-b-v)**2
  if(d<first){second=first;first=d}
  else if(d<second)second=d
 }
 bytes[k*4+3]=32+223*Math.exp(-6*(Math.sqrt(second)-Math.sqrt(first)))
}
execFileSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',size+'x'+size,'-i','-','-frames:v','1','public/coast/sea.png'],{input:bytes})
