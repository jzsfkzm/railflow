# Railflow — bottom-turn coaching plan

## What the learner should understand

A bottom turn redirects speed from the drop back up the wave face. Pick an exit on the face, get low as you approach the trough, lean into the arc to engage the inside edge of the board (the rail), then progressively extend as the board takes the new line. The eyes and upper body help guide the turn. Reaching sideways with a hand alone doesn't steer the board. A shallow arc carries speed down the line. A deeper arc sets up a steeper climb. Start with one gentle arc.

[Surfer’s bottom-turn tutorial](https://www.surfer.com/how-to/bottom-turn-step-by-step-instruction-tutorial) explains entry speed, compression and the different arm cues on each side. [Barefoot Surf coach Franco Rivas](https://tutorials.barefootsurftravel.com/articles/bottom-turn-wisdom-technique-franco-rivas/) explains how rail engagement and the intended exit shape the turn. Translate these into a dry-land timing drill. Keep feet planted on a clear floor and rehearse a small, balanced lean. The camera cannot establish actual pressure, speed, rail angle or gaze.

## 1. Establish the baseline and fix orientation

- In main.js, separate anatomical left/right, mirrored camera coordinates and board direction. Preserve MediaPipe joint identities throughout. Remove the per-frame shoulder-order swap, which can exchange the lead and trailing limbs as shoulders cross.
- Use one stance mapping for demo, live overlays, cue text and scoring. From a chest-facing mirrored view, regular has left foot forward and nose to screen right. Goofy has right foot forward and nose to screen left. Confirm with a labeled left-foot fixture and a real mirror check.
- Move the fixed board path into a board renderer. Mirror the entire demo geometry around its center, including nose, tail, feet, motion arrow and exit target. Draw labels separately so they stay readable. Keep camera mirroring constant. In live mode show a small board diagram with the same orientation.
- Changing stance immediately redraws even while paused. During practice clear calibration and partial progress, retain completed turns and return to setup. Save stance locally.
- Keep wave side independent. Frontside means facing the wave and using the toe rail in the bottom turn. Backside means back toward the wave and using the heel rail. Teach frontside first and offer backside explicitly. Switching side changes the highlighted rail and coaching while the front foot stays put.

## 2. Keep tracking through rotation

- Split live() into landmark validation, feature extraction, sequence evaluation and rendering. Pass numeric measurements directly to scoring. Currently it reads rounded knee text from the UI.
- During setup collect about one second of stable shoulders, hips, knees and ankles. Record neutral hip height, torso length, shoulder span and leg bend. Show specific framing prompts if feet or head are clipped. Normalize against this baseline because the visible shoulder span shrinks in a turn.
- Give each joint its own confidence and bounds check. Draw only reliable bone segments. Losing an elbow, wrist or nose should never clear the legs. Estimate compression from hip descent and visible hip–knee–ankle chains. Allow one complete leg with corroborating hip motion. Suppress unsupported measurements.
- For rotation, test changes in shoulder orientation relative to hips using MediaPipe world landmarks, checked against projected shoulder movement and the calibrated start. Smooth over time and reject implausible jumps. Treat depth as an estimate. If the far shoulder disappears, preserve the phase and continue coaching visible lower-body movement. Require reliable evidence before crediting rotation. Never infer a successful turn from a vanishing shoulder or arm reach.
- Start with a 250 ms grace period for missing required evidence. Freeze scoring during gaps and exclude missing time from progress. After a longer gap give a specific recovery cue. After about two seconds of complete loss, return to setup without deleting reps. Reacquire on stable frames and clear old smoothing history. Tune timings with replay data.
- Record local diagnostic traces of timestamps, confidence, phase and transition reasons during testing. Compare detection cadence and dropout duration before changing model or camera resolution. Keep video local and avoid saving frames by default.

## 3. Teach a continuous movement

Show a short looping demonstration before practice. Pair the surfer with a small wave diagram showing the drop, trough, curved path and exit. Synchronize the board nose, highlighted inside rail and target with the rider. Label the diagram as an illustration during live practice. Allow slow playback and phase replay.

| Moment | Spoken cue | What advances practice |
| --- | --- | --- |
| Set the line | “Find your exit. Soften your knees.” | Stable stance and calibration. Show the target on the wave. |
| Compress | “Lower your hips as you reach the bottom.” | Sustained hip drop with increasing knee bend relative to setup. |
| Guide the arc | “Look up the face. Let your shoulders follow. Stay low.” | A coherent change in torso orientation while still compressed. Highlight toes for frontside or heels for backside. |
| Drive out | “Rise smoothly as the nose points up the face.” | Hip height recovers and knee bend decreases after the arc. Keep knees soft. |

- Replace the four 700 ms holds with ordered transitions, short noise filtering and separate entry/exit thresholds. Let rotation overlap compression. Count once on controlled recovery and require a fresh descent before another rep. Manual seeking, stance changes and tracking recovery cannot award reps.
- Give one correction at a time. If the rider rises early, say “Stay low until you’ve turned.” If only the arm moves, say “Let your chest follow the turn.” If evidence is missing, give a tracking cue and withhold form judgments. Avoid repeating audio every frame.
- End each rep with one observed success and one next focus. Update setup help, metric labels and voice cues together. Make clear which cues are for rehearsal only.

## 4. Verify before shipping

1. Add deterministic tests for both stances and both wave sides. Check nose, front foot, rail and target at every phase, including paused toggles. Verify camera pixels stay mirrored exactly once.
2. Replay timestamped landmarks with a hidden wrist throughout, a brief shoulder occlusion, crossed shoulders, one hidden knee, clipped feet, full loss and recovery. Confirm useful joints remain visible, unavailable metrics disappear and gaps never advance scoring.
3. Test a valid continuous turn at several speeds, an arm-only reach, a squat, early extension, static poses and repeated exits. Expect one count per complete sequence and zero for incomplete attempts. Verify stop, restart and history.
4. Extend check.mjs beyond fake-camera startup with deterministic pose playback. Run the production build and check narrow and wide layouts. Compare phase transitions against labeled real turns before trusting depth thresholds.
5. For real-camera validation, capture ten attempts per stance and side with consent, including natural arm occlusion. Log false resets during the arc, missed turns, extra counts and cue delay. Initial target is at least nine correct counts per ten clean attempts in each combination and no counts on negative controls. Report actual results separately. If rotation remains unreliable, offer guided rehearsal with unscored rotation and test a modest camera angle adjustment before claiming automatic feedback.

Ship the orientation fix and tracking tests first, then the continuous evaluator, then synchronized coaching and real-camera tuning. The current code confirms the rejection rules. The exact landmark that failed during any particular session still needs a trace.
