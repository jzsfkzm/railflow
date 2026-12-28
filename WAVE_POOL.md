# Railflow wave pool

The indoor pool has a 50 m outer radius and a central bank of 120 paddles. The lesson follows the traveling pulse around the ring. The board crosses the face as the rider links bottom and top turns.

## How the water moves

On WebGPU devices, `pool-physics.js` runs one paddle stroke with `threejs-particle-fluids` per page load. The simulation contains 15,360 particles, gravity, a moving piston, a floor, side walls and a reflecting end wall. The tank represents a radial slice at 1:10 scale. The solver advances at 60 steps per second of model time with five substeps per step.

The solver returns positions. Each frame stores the free surface in 80 radial bins, in millimetres at pool scale. The median of the upper layer filters detached spray. The mesh and board contact calculation use the same spatially smoothed samples. The shader adds reflections, foam and a wake.

The breaker uses a second mesh. The solver preserves the vertical particle distribution near the falling crest, and Marching Cubes reconstructs the spilling water above the face. The spray renderer follows individual particles above the filtered surface. The tail spray reuses scaled particle paths oriented by board heading and rail load. Both effects use the same timeline as the rider so pausing and seeking also pause and seek the splashes.

Successive paddles repeat the same stroke with a delay. The renderer samples the stroke at that delay around the ring, blending the last reflected water back to the settled state between strokes. This approximation omits sideways flow between adjacent lanes. The lesson sets steering, rail engagement and playback speed. Water height and slope determine the board's elevation and surface orientation. The board does not displace the simulated particles.

The app begins with a recorded run and uses the new GPU result when ready. Browsers without a compatible WebGPU adapter keep the recording. Seeking and replay reuse the simulation for the rest of the visit.

## Rider movement

Regular on a left is the reference ride. The rider looks toward the exit first. The shoulders and arms turn together, followed by the hips and finally the board. At 1× the sightline samples the path 832 milliseconds ahead. Shoulder and arm rotation leads the board by 320 milliseconds and hip pressure by 128 milliseconds. On the backside bottom turn the rider opens the whole body, then unwinds up the face. On the frontside top turn the rider winds up toward the nose. Both hands sweep in one wide arc toward the tail. The elbows bend outward to clear the ribs. The rear heel pivots around the ball of the foot without moving the toes across the deck.

The turn labels follow the halfway point of the wave. On regular-left and goofy-right descents the rider engages the heel rail earlier. The nose points across the face as the tail slides downhill, reaching about 8.6 degrees of sideslip before straightening at the trough. The other rail changes pass through neutral at half height. Shoulders and hip pressure lead the board. Lateral lean peaks at the crest and trough, passing through neutral at the rail change. The deck follows 70% of the local pitch while retaining the full rail angle. The animation uses one shared pose calculation. Switching the wave swaps heel and toe engagement. Switching both stance and wave reflects the joints across the stringer while keeping the lead and trailing legs in their respective roles.

The timing and joint angles are animation choices. The references below informed the sequence of movements.

- [Linked surfskate turns, 0:49.5–0:52](https://www.youtube.com/watch?v=1Fpfl0vgALo&t=49s) show the rider folding toward the deck, rising with an arm sweep, then sitting back into the opposite turn. The animation uses this timing with the existing wave path.
- [Surfskate demonstration, 0:29–0:31](https://www.youtube.com/shorts/IptyuohUHFY) shows the rider looking ahead and opening the arms through one compact pivot. This informs body timing only.
- [Barton Lynch’s backside bottom turn, 0:50–0:53](https://www.youtube.com/watch?v=Y2-Trj7GblI&t=50s) shows compression at the trough and extension as the nose rises.
- [Frontside top turn, 1:17–1:29](https://www.youtube.com/watch?v=8uol3s8a7t8&t=77s) shows the board reaching away beneath the front leg before the knees flex again.
- [The Exploratorium on surfing forces](https://annex.exploratorium.edu/the-world/surfing/physics/surfsci3.html) explains how rail engagement and leg extension affect turning.

## Reproducing the simulation

Use Node 22.12 or later and Chrome with WebGPU. Run `npm ci`, then `npm run simulate:pool` to regenerate `pool-samples.json` and `spray-samples.json` after changing the paddle, tank or solver. GPU runs may differ slightly.

Run `npm test` and `npm run build`. With `npm run dev` running, use `node check-pool.mjs` to verify the GPU solve, recorded playback, seeking, rail spray and wake. Use `node check-3d.mjs` to check the coaching controls, views and rider diagrams.
