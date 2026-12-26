// One continuous coastline for the terrain, waterline and tree roots.
// The full repeat is beyond the visible horizon on either side.
export const coastLength=448
export function beach(x){
 const t=x*2*Math.PI/coastLength
 return 30+3.4*Math.cos(4*t)+1.4*Math.sin(9*t)+.64*Math.cos(16*t)+.22*Math.sin(39*t)
}
export function sandHeight(x,z,edge){
 const d=z-edge
 return d*.164+(.11*Math.sin(.53*x+.6*z)+.08*Math.sin(1.33*x-.8*z))*Math.min(1,Math.max(0,d/4))
}
