const {sin,cos,tanh,exp}=Math
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,v)=>{
 const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
 return t*t*(3-2*t)
}
const bell=x=>exp(-x*x)

// Wave-relative coordinates in metres. Positive z points towards the beach.
// The board, the trailing cord and the unbroken mesh sample the same surface.
export function height(x,z,time){
 const r=z+.079*sin(.97*x+.83*time)+.042*sin(2.4*x-1.22*time)
 const peak=.083*sin(1.36*x-.74*time)+.032*sin(3.2*x+2.2*time)
 const face=1.19*(1-tanh(.86*r))+(.17+peak)*bell((r+1.62)/.57)
 const back=.49+(1.91+peak)*bell((r+1.62)/3.2)
 return mix(back,face,smooth(-1.85,-1.47,r))+
   .022*sin(1.9*x+2*z+time)+.012*cos(4*z-3.1*x+1.74*time)
}

// Extra samples around the crest let the surface turn back on itself.
// In a broken section these same rows form the turbulent front of the bore.
export const stations=[-10,-8,-6,-5,-4.3,-3.65,-3.2,-2.8,-2.54,-2.33,-2.16,-2.02,-1.9,-1.8,-1.72,-1.64,-1.56,-1.48,-1.36,-1.22,-1.05,-.8,-.5,-.2,.1,.4,.7,1,1.4,1.8,2.3,3,4,5,6,7,8,9,10,11,12,13,14,16,19,21,22,23,24,25,26,27,28,29,30,31,33,36,39,44,55]

// After impact the jet tip stays at the foot of the wall. Redistribute
// the underside samples along the rolling toe as the air pocket closes.
const trailing=[-10,-8,-6,-5,-4.3,-3.65,-3.12,-2.61,-2.03,-1.47,-.99,-.61,-.27,.04,.32,.49,.61,.71,.79,.87,.96,1.08,1.23,1.41,1.63,1.86,2.1,2.37,2.68,3,3.43,4,4.75,5.5]

// Let the peeling lip catch up, then fall behind as the rider accelerates.
// Keep the intact section wide enough for the board at the high redirect.
export function pocketGap(time){
 return 1.32+.54*cos(time-.65)+.18*sin(.72*time+1.4)+.09*sin(2.75*time)
}

export function profile(x,behind,time,z,y,foam,shadow){
 const phase=behind+.14*sin(2.2*x+1.45*time)+.055*sin(6.7*x-3.7*time)
 const pitch=smooth(-.1,1.46,phase)
 const flight=smooth(1.05,3.15,phase)
 const impact=smooth(2.62,3.49,phase)
 const reform=smooth(3.04,4.92,phase)
 const wave=sin(1.55*x-.84*time)+.4*sin(4.21*x+2.7*time)
 const crest=2.41+.082*wave
 for(let i=0;i<stations.length;i++){
  const r=stations[i]
  z[i]=r
  y[i]=height(x,r,time)
  foam[i]=.16*smooth(-2,.7,phase)*bell((r+1.65)/.14)
  shadow[i]=pitch*bell((r+.68)/1.1)
 }
 if(pitch===0)return
 function lip(i,at,h,f=0,s=0){
  z[i]=mix(z[i],at,pitch)
  y[i]=mix(y[i],h,pitch)
  foam[i]=mix(foam[i],f,pitch)
  shadow[i]=mix(shadow[i],s,pitch)
 }
 // A thinning sheet leaves the crest, then falls ballistically. Trace its
 // underside back to the face to leave an open hollow until touchdown.
 const duration=.17+.52*flight+.016*flight*sin(8.7*x-4.1*time)
 const jetZ=t=>-1.36+3.46*t
 const jetY=t=>crest+.13+.47*t-4.905*t*t
 lip(6,-3.06,1.93)
 lip(7,-2.55,crest-.17)
 lip(8,-1.96,crest+.04,.08)
 for(let i=0;i<=4;i++){
  const f=i/4,t=duration*f
  lip(9+i,jetZ(t),jetY(t),.13+.61*f**3)
 }
 lip(14,jetZ(duration)-.045,jetY(duration)-.075,.95,.1)
 for(let i=0;i<3;i++){
  const f=1-i/3,t=duration*f
  lip(15+i,jetZ(t)-.23,jetY(t)-.18-.19*(1-f),.66*f**4,.88)
 }
 // Join the underside to the steep wall along a rounded inner corner.
 // Follow the surrounding face at the lower end to avoid a ledge.
 lip(18,-1.23+.18*flight,crest-.34,.025,.94)
 lip(19,-1.11+.10*flight,crest-.46,0,.94)
 lip(20,-.86,1.81+.05*wave,0,.84)
 lip(21,-.68,1.68+.037*wave,0,.72)
 lip(22,-.46,1.54+.03*wave,0,.52)
 // The falling sheet hits the trough in front of the wave. Keep the
 // full-height back of the swell running along the break behind it.
 // Only the turbulent toe spreads shoreward as a low foamy roller.
 const distance=Math.max(0,phase-3)
 const advance=.62+.095*sin(1.43*x-.75*time)+.24*sin(.55*x+time)+1.23*(1-exp(-distance*.16))
 const wallHeight=2.64+.071*wave+.12*sin(.63*x-.42*time)
 const toe=1.32+.17*wave+.19*sin(3.75*x-2*time)
 const front=toe+1.6+.54*sin(1.21*x+time)
 for(let i=0;i<stations.length;i++){
  const r=trailing[i]??stations[i]
  const drift=advance*smooth(-9,-3,r)*(1-smooth(4,11,r))
  const at=z[i]=mix(z[i],r+drift,reform)
  const boil=sin(4.1*x+3*at-4*time)*cos(3*x-5.7*at+2.8*time)
            +.52*sin(8*x+7*at+6*time)+.28*sin(17*x-10*at-7*time)
  const shoulder=.49+(wallHeight-.49)*bell((r+1.45)/3.35)
  const face=wallHeight*.5*(1-tanh(1.21*(r-.04)))
  const wall=mix(shoulder,face,smooth(-1.65,-1.15,r))
  const roller=(.64+.1*wave)*bell((r-toe)/.78)+.24*bell((r-front)/.84)
  const base=smooth(.43,1.23,r+.18*boil)*(1-smooth(front-.19,front+1.23,r+.32*boil))
  const feather=bell((r+1.39)/.22)*(.36+.14*boil)
  const strike=impact*(1-reform)*bell((at-1.11)/.79)
  y[i]=mix(y[i],wall+roller,reform)+.35*strike+.012*pitch*boil+
       (.14*reform*base+.15*strike+.027*foam[i])*boil
  foam[i]=Math.max(mix(foam[i],base+feather,reform),strike)
  shadow[i]=mix(shadow[i],.22*bell((r+.61)/.82),reform)
 }
}
