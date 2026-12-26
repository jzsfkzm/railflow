# Turn wave pool

The indoor pool has a 50 m outer radius and a central bank of 120 paddles. The lesson follows the traveling pulse around the ring. The board crosses the face as the rider links bottom and top turns.

## How the water moves

On WebGPU devices, `pool-physics.js` runs one paddle stroke with `threejs-particle-fluids` per page load. The simulation contains 15,360 particles, gravity, a moving piston, a floor, side walls and a reflecting end wall. The tank represents a radial slice at 1:10 scale. The solver advances at 60 steps per second of model time with five substeps per step.

The solver returns positions. Each frame stores the free surface in 80 radial bins, in millimetres at pool scale. The median of the upper layer filters detached spray. The mesh and board contact calculation use the same spatially smoothed samples. The shader adds reflections, foam and a wake.

The breaker uses a second mesh. The solver preserves the vertical particle distribution near the falling crest, and Marching Cubes reconstructs the spilling water above the face. The spray renderer follows individual particles above the filtered surface. The tail spray reuses scaled particle paths oriented by board heading and rail load. Both effects use the same timeline as the rider so pausing and seeking also pause and seek the splashes.

Successive paddles repeat the same stroke with a delay. The renderer samples the stroke at that delay around the ring, blending the last reflected water back to the settled state between strokes. This approximation omits sideways flow between adjacent lanes. The lesson sets steering, rail engagement and playback speed. Water height and slope determine the board's elevation and surface orientation. The board does not displace the simulated particles.

The app begins with a recorded run and uses the new GPU result when ready. Browsers without a compatible WebGPU adapter keep the recording. Seeking and replay reuse the simulation for the rest of the visit.

## Reproducing the simulation

Use Node 22.12 or later and Chrome with WebGPU. Run `npm ci`, then `npm run simulate:pool` to regenerate `pool-samples.json` and `spray-samples.json` after changing the paddle, tank or solver. GPU runs may differ slightly.

Run `npm test` and `npm run build`. With `npm run dev` running, use `node check-pool.mjs` to verify the GPU solve, recorded playback, seeking and simulated webcam transitions. Use `node check-3d.mjs` to check the coaching controls, views and rider diagrams.
