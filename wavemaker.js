// The same piston motion drives the solver's moving wall and the visible
// actuators. Distances are full scale except inside the particle solver.
export const inner=26, outer=50, scale=10, hz=60
export const lastFrame=160, resetFrames=11
const cycle=lastFrame+resetFrames
const riderFrame=27.5
export function paddleAngle(frame){
 return (riderFrame-frame)*2*Math.PI/cycle
}
export function paddleFrame(angle){
 // The rider travels alongside the pulse just under half a second after launch.
 const t=riderFrame-angle*cycle/(2*Math.PI)
 return t-cycle*Math.floor(t/cycle)
}
export function extension(frame){
 const time=Math.max(0,frame/hz)
 const stroke=Math.min(1,time/.32)-Math.min(1,Math.max(0,(time-.36)/.8))
 return 1.2*(1-Math.cos(Math.PI*stroke))
}
