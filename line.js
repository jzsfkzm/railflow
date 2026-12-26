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
 const compression=.72+.28*ease(.08,.5)-.87*ease(.69,1.01)
                  +.53*ease(1.11,1.49)-.11*ease(1.49,1.68)+.17*ease(1.68,1.94)
 const descent=1-ease(.06,.35)+ease(1.39,1.72)
 return {compression,descent}
}
