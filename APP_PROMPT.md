# Railflow — detailed app creation prompt

Create a polished, responsive web app called **Railflow**, a surf training experience that teaches users to rehearse bottom turns and top turns on dry land. The app combines a continuously animated 3D surfing demonstration, clear phase-by-phase instruction, and optional webcam-based movement feedback. It should feel like a focused coaching tool: immersive and visually beautiful, but practical enough to use while standing several steps away from a screen.

## Product goals

Help a learner understand how a surfer links a bottom turn and a top turn, see how body position and board direction change throughout the movement, and practice the sequence in front of a camera. The demonstration must remain useful without a camera. The experience should favor short, actionable cues over dense explanations, while providing more context in a setup dialog.

Treat the camera experience as a dry-land rehearsal and its measurements as estimates. A webcam cannot directly establish actual board speed, rail pressure, rail angle, or gaze. Do not present its feedback as proof of in-water technique or promise accuracy that has not been validated.

## Layout and visual direction

Use a dark ocean-inspired interface with a deep blue-black page background, dark teal panels, thin muted borders, off-white text, and a fresh mint accent. Use Manrope or a similarly clean geometric sans-serif. The visual language should be restrained, premium, and athletic rather than playful or dashboard-heavy. Use rounded corners, subtle translucent overlays, minimal icons, and strong contrast.

Create a top navigation bar with a custom wave mark and the word “Railflow” at the left, “Practice” and “Sessions” navigation in the center, and a settings icon at the right. Indicate the active practice section with mint text and a thin underline.

Below the header, use a wide, centered two-column layout on desktop. The left column contains the primary visual experience; the right column is a narrower coaching panel. On smaller screens, stack the visual and coaching panels vertically and keep controls usable without horizontal scrolling.

The main visual panel consists of:

- A large, cinematic stage displaying an animated surfer riding a wave, or the mirrored webcam feed during practice.
- A compact translucent coaching card near the top with a simplified route diagram, stance and rail context, and the current instruction.
- Segmented controls for regular/goofy stance, right/left wave, and demonstration playback speed.
- A temporary, oversized centered title announcing “Bottom turn” or “Top turn” when the lesson changes.
- A bottom playback bar with play/pause, elapsed time, seekable timeline, total duration, replay, camera-angle selector, audio toggle, and full-screen control.
- Two supplementary board-relative diagrams below the stage in demonstration mode: an overhead view and a side view, each on a light checkerboard background. These show the rider's movement relative to a fixed deck.

The coaching panel includes a “Turn sequence” heading, a prominent mint “Start camera” button, a checkbox to practice both wave directions, four numbered phase cards with the current phase highlighted, and three compact metrics: knee bend, torso lean, and shoulder tilt. Use degrees and em dashes when measurements are unavailable.

## 3D demonstration

Build a real-time 3D scene, not a static placeholder. Show a clearly readable surfer and surfboard moving across a shaped ocean wave and linking bottom and top turns. Include a coastal setting, sky, lighting, and atmospheric depth. Animate the rider's body, board orientation, and line together so the movement illustrates the lesson. The board and rider should stay visually coherent with the wave surface. Vary scene lighting with local time where practical.

Provide a looping sequence that alternates between a bottom turn and a top turn. Each turn has four phases. Start at 1× by default and remember the selected speed. Each turn lasts 3.2 seconds at 1×, with slower 0.5× and 0.25× playback options. Support pausing, timeline seeking, replaying the current turn, and selecting a phase from the coaching panel while not using the camera. Start in Deck view and cycle through Arena, Chase, Side, Above, and back to Deck. Respect reduced-motion preferences by starting paused when requested.

The route diagram should illustrate a connected bottom-turn/top-turn path, display a moving board marker and trail, and show a target ring. Mirror the route for the selected wave direction. Indicate the relevant board edge as the turn develops. Keep the route, body animation, labels, and highlighted instruction synchronized.

The overhead and side diagrams should make movement easier to read than the cinematic view. Keep the deck fixed and differentiate shoulders, hips, lead leg, trailing leg, and head direction using a consistent visual key. Update them when stance, wave direction, or phase changes.

## Surfing instruction

Teach these phases in sequence using concise, contextual language:

**Bottom turn**

1. **Pick your exit:** Choose where to travel back up the wave face; keep the knees soft.
2. **Get low:** Bend both knees and lower the hips as the board reaches the bottom.
3. **Carve the arc:** Stay low and guide the chest toward the exit. Explain the appropriate toe-side or heel-side rail for the selected wave and stance. On land, keep both feet planted.
4. **Drive up the face:** Rise smoothly as the board points back up the wave, finishing with soft knees.

**Top turn**

1. **Spot the descent:** Look toward the intended line down the face.
2. **Release the rail:** Soften the knees and let the board flatten.
3. **Redirect the nose:** Change rail and guide the board back down the face, coordinating shoulders and hips.
4. **Follow the drop:** Bend the knees to absorb the descent and settle into a balanced stance.

Show a short current cue on the stage and a title plus supporting sentence for each phase in the coaching panel. Adapt wording and the relevant rail to the user's stance, wave direction, and current turn. Keep long technical explanations in the setup dialog, not over the video.

Regular stance means left foot forward; goofy means right foot forward. Right and left wave directions are described from the rider's perspective at takeoff. Regular on a right or goofy on a left is frontside; the other combinations are backside. Keep anatomical left/right, camera mirroring, board orientation, and wave direction conceptually distinct. Make the rider, route, labels, and rail cues consistent when a selection changes.

Optionally play short prerecorded spoken instructions at phase transitions. Provide an obvious mute control. Adjust the verbosity of cues to playback speed, and avoid restarting audio continuously on every frame. If audio fails, leave the rest of the lesson usable and provide a clear retry message.

## Camera practice

The camera is optional and should start only after the user explicitly selects “Start camera.” Ask for a front-facing video stream without microphone access. Explain that the camera should be approximately hip height, facing the user's chest, with enough space to see the entire body and extend both arms. Mirror the live preview like a mirror and overlay a clear pose skeleton. Process video locally in the browser; do not upload or save video frames by default.

Use browser-based pose detection, such as MediaPipe Pose Landmarker, to estimate the visible body landmarks. Calibrate from a stable starting posture and guide the user through the same four phases. Display a live turn count, contextual feedback, and approximate knee bend, torso lean, and shoulder tilt. Count completed turns and alternate between bottom and top turns. When “Practice both directions” is enabled, switch wave direction after a bottom/top pair.

Handle missing or unreliable landmarks gracefully. Ask the user to bring feet, shoulders, or hips back into view as appropriate; clear unsupported measurements rather than inventing values. Pause progression when there is insufficient tracking evidence and return to setup after sustained loss. Preserve already completed turns. On camera failure, stop any acquired tracks and show useful guidance about permissions, secure contexts, and camera availability.

Stop camera tracks when practice ends. Store a local session record containing the date, number of turns, and elapsed seconds; show recent records in the Sessions dialog, with a helpful empty state. Save stance, wave direction, and playback speed locally. The app should still be usable if camera access is denied.

## Settings, accessibility, and interaction

The settings dialog should explain camera positioning, stance and wave terminology, the visual diagram key, the estimated nature of the angles, voice controls, and the basic purpose of bottom and top turns. Make the dialog dismissible and keep its text readable on narrow screens.

Use semantic buttons, accessible labels for icon-only controls, descriptive labels for diagrams, pressed states for segmented controls, and a polite live region for dynamic feedback. Ensure keyboard operation for controls, the timeline, and dialogs. Provide visible focus states and sufficient contrast. Keep text and controls legible over moving footage with translucent dark surfaces and subtle gradients. On compact screens, reflow controls and diagrams without clipping the stage or important instructions.

## Implementation direction

Implement as a client-side app using JavaScript modules and Vite. Use Three.js for the 3D scene, MediaPipe Tasks Vision for local pose detection, Lucide for interface icons, and locally served model, WASM, image, and coaching audio assets. Keep rendering, rider and wave geometry, orientation, lesson state, and tracking logic reasonably modular. Provide straightforward development and production build commands.

The 3D demonstration, interaction controls, local preferences, camera lifecycle, tracking feedback, and session history should work as a coherent product rather than a collection of mockups. Test the production build and the core interaction paths, including both stances and wave directions, seeking and pausing, camera denial and stopping, tracking loss, and responsive layouts. Validate any automatic movement scoring with real recordings before making claims about its reliability.
