---
status: approved
source: learner answers taken from ../repick/IDEA-v2.md, Candidate 1 (Airpath), 2026-12-07
---

# Design brief: Airpath

## The one spatial moment
Ms. Rao, a primary-school teacher, stands in her cold classroom in winter. She can open only one or two windows and does not know if the fresh air reaches the back rows. She pinches the window and pale blue ribbons curl in, hug the window and loop back, while the far corner glows faint grey ("stale"). She pinches the door across the room and the ribbons straighten and sweep across the whole room, and the grey fades. A voice and a label say the verdict in one line.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free.
- Why it's better than the phone or laptop version: a phone or CO2 meter gives one number at one spot. On glasses she sees the whole path of the air across her own room, at real size, while standing in it with her hands free to open the next window.

## Product or overlay
- Type: overlay: it responds to the real room's walls and openings.
- What the real version would sense: the room's walls and where the window and door are.
- Stand-in for the preview: SIK wall hit-test on the preview room; if a hit misses, 3-4 fixed wall spots (big pinch targets on the preview walls) stand in for "this is a window / door". The airflow itself is a simple rough guide model, not physics: the flow follows the walls from inlet to outlet, slows in corners, and the stale zone is the cells the path never reaches. Room size comes from the preview room, fallback 7 m x 6 m.

## Where things live
- Where the user is looking during the main task: across the room at the wall with the window, then at the door.
- Opening markers: on the wall where she pinched, flat against it, about 40 cm wide (default), light outline.
- Ribbons: soft light ribbons at about 1 m height (default), placed 0.6-1.6 m from the head where they pass her, running inlet to outlet along the walls. Pale blue for "window only", a second light tone after the flip.
- Stale glow: faint grey patches on the floor in cells the flow never reaches.
- Flip toggle and verdict label: one small UI Kit panel about 60 cm in front, a little below eye level (default), with the toggle "window only / window + door" and the verdict text.
- Honesty label: always visible on the panel: "A rough guide model, not a measurement."

## Hands and input
- Drop an opening: pinch a wall spot to place a window or door marker. Max 3 openings.
- The flip: pinch the UI Kit toggle "window only / window + door". Ribbons re-flow within 1 s.
- Targets are big and highlight when aimed at.
- Voice: the Lens speaks the verdict (text to speech); it does not listen. The label shows the same text, so nothing depends on sound.

## When things show
- Ribbons and stale glow: show as soon as the first opening exists; re-flow on each change.
- Verdict: spoken and shown each time the flow changes. Lines: "Air now crosses the room." / "Air loops back by the window; the back corner stays stale."
- Honesty label: always on.
- If something needs attention out of view: an opening out of view gets a small arrow at the edge of view plus a soft sound.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Pinching a wall spot as the window makes ribbons appear that loop back by the window, and a grey stale glow shows in the far corner.
2. Flipping to "window + door" re-flows the ribbons across the room within 1 s, and the grey stale area shrinks.
3. The verdict label changes text on the flip ("Air loops back by the window; the back corner stays stale." to "Air now crosses the room.") and the same line is spoken.
4. The label "A rough guide model, not a measurement." is visible at all times.
5. Turning away from an opening shows an arrow toward it and plays a soft sound.

## Never cut (the three moments)
- The before/after flip (one window vs two openings).
- The stale-corner glow.
- The spoken one-line verdict.

## Out of scope
- Real airflow physics, CO2 readings or any measurement.
- A third opening type, a draggable fan, a window-width slider, the CO2 note card (cut list).
- Any camera recording, people detection or stored data.

## Risks and open questions
- The model may read as fake. Kept: label it plainly as a rough guide model and keep the honest limits in the README.
- Openings may not sit well on the preview room walls. Kept: hit-test with fixed-spot fallback.
- Only real glasses could tell: how ribbons feel at room scale over the 37° x 32° view.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
