export const run=5.8,lane=32.05
const courses=new WeakMap()
// Fractions of a 3.2 s turn at 1×. Sample every stage from the same
// board phase so scrubbing and playback follow the same sequence.
export const turnLead={head:.26,upper:.10,hips:.04}

// Reverse rail pressure at half the measured wave height. A quarter
// cosine on each side crosses neutral with no flat interval.
export function courseFor(height){
 if(courses.has(height))return courses.get(height)
 const bottom=lane+1.65,top=lane-.79
 const low=height(0,bottom),high=height(0,top)
 function boundary(fraction){
  if(high-low<1e-6)return bottom+(top-bottom)*fraction
  const target=low+(high-low)*fraction
  let a=bottom,b=top
  for(let i=0;i<32;i++){
   const r=(a+b)/2
   if(height(0,r)<target)a=r
   else b=r
  }
  return (a+b)/2
 }
 const middle=boundary(.5)
 const entry=Math.log(bottom/middle),exit=Math.log(middle/top)
 const a=entry/(entry+exit),b=1-a
 const quarter=Math.PI/2
 function progress(u){
  const t=u-2*Math.floor(u/2)
  return t>1.5?2.5-t:Math.abs(t-.5)
 }
 function loadAt(climb){
  return climb<a?Math.cos(quarter*climb/a):-Math.cos(quarter*(1-climb)/b)
 }
 // Set the downhill edge before the path curves back up. Fade the
 // advance to zero at both reversals, leaving the climb unchanged.
 function drift(u){
  const drop=u-1.5-2*Math.floor((u-1.5)/2)
  return drop<1?Math.sin(Math.PI*drop)**2:0
 }
 function rail(u){
  return loadAt(progress(u+.12*drift(u)))
 }
 function pressure(u){
  return loadAt(progress(u+turnLead.hips))
 }
 function course(u){
  const t=u-2*Math.floor(u/2)
  const climb=progress(u)
  const load=loadAt(climb)
  // Integrate in log radius so heading stays continuous as rails swap.
  const radius=middle*Math.exp((climb<a?entry:exit)*load)
  const slope=Math.sin(quarter*(climb<a?climb/a:(1-climb)/b))
  const radialSpeed=(t<.5||t>1.5?1:-1)*quarter*(entry+exit)*slope*radius
  return {along:run*u,across:radius-lane,load,radialSpeed}
 }
 course.backsidePressure=u=>rail(u+turnLead.hips)
 course.rail=rail
 course.drift=drift
 course.pressure=pressure
 // Align both lesson starts with the measured mid-height
 // climb crossings. Blend their offsets smoothly across the loop so
 // moving into a new lesson never causes a jump in board velocity.
 course.lowerEntry=.5-a
 // At the rail change the advanced phase reaches the normal entry.
 let lo=course.lowerEntry-.12,hi=course.lowerEntry
 for(let i=0;i<32;i++){
  const mid=(lo+hi)/2
  if(rail(mid)<0)lo=mid
  else hi=mid
 }
 course.backsideEntry=(lo+hi)/2
 const upperEntry=1.5-b
 course.lessonPhase=t=>{
  const blend=(1-Math.cos(Math.PI*t))/2
  return t+course.lowerEntry+(upperEntry-1-course.lowerEntry)*blend
 }
 course.lowerPressurePeak=.5-turnLead.hips
 courses.set(height,course)
 return course
}

// Carry the crouch across the lesson boundary. The drop ends in the next
// low carve, with the largest extension coming on the climb.
export function rideStance(u,course){
 const t=u-2*Math.floor(u/2)
 const ease=(a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(t-a)/(b-a))))
 // The board comes up under the rider once. Load just before the
 // crest and release progressively as the nose points down the face.
 const crest=Math.max(0,-course.pressure(u))
 // Unweight between carves. The shorter extension after the crest
 // crosses the loop seam, so the knees are already loading on entry.
 const compression=.26+.74*(ease(-.14,.42)+ease(1.86,2.42))-.94*ease(.44,.91)
                  +.44*ease(.76,1.34)+.24*crest**2-.24*ease(1.455,1.94)
 const descent=1-ease(.06,.35)+ease(1.39,1.72)
 const pivot=Math.max(0,-course.pressure(u-turnLead.hips))
 const shift=.055-.185*ease(.03,.46)+.225*ease(.46,1.04)
              -.235*ease(1.04,1.51)+.195*ease(1.51,1.97)
 return {compression,descent,shift,pivot}
}
