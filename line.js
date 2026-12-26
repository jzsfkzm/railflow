// One half-cycle per maneuver. Hold the low carve a little longer and
// redirect more sharply up high, without a corner at either transition.
export const run=5.8
export function rideLine(u){
 const s=Math.sin(Math.PI*u)
 return {along:run*u, across:.43+1.22*(s+.15*(1-s*s))}
}

// Positive is the climbing rail. Keep the deck almost flat during the
// release, then load the opposite rail for the redirect and ease it off.
export function railLoad(u){
 const t=u-2*Math.floor(u/2)
 const ease=(a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(t-a)/(b-a))))
 return ease(0,.54)-ease(.63,1.31)-ease(1.43,1.59)+ease(1.63,2)
}

// Carry the crouch across the lesson boundary. The drop ends in the next
// low carve, with the largest extension coming on the climb.
export function rideStance(u){
 const t=u-2*Math.floor(u/2)
 const ease=(a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(t-a)/(b-a))))
 // Draw the knees up as the board comes under the hips near the lip,
 // reach down the face, then cushion the run into the trough.
 const compression=.62+.38*ease(.015,.47)-.95*ease(.5,.99)
                  +.72*ease(1.02,1.48)-.29*ease(1.51,1.76)+.14*ease(1.76,2)
 const descent=1-ease(.06,.35)+ease(1.39,1.72)
 // Sit back over the fins to pivot, then bring the hips through the turn.
 const shift=.055-.145*ease(.03,.46)+.17*ease(.46,.93)
              -.21*ease(.93,1.49)+.185*ease(1.49,1.93)
 return {compression,descent,shift}
}
