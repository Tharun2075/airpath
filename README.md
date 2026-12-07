# Airpath

A Specs lens that shows, roughly, where the air goes in a room when you open a window or a door.

## The story

Ms. Rao teaches 28 children in a cold classroom and can open only one or two windows.
She does not know whether the fresh air reaches the back rows.
She pinches the openings, and Airpath draws soft light ribbons from the inlet to the outlet. Corners the air never reaches glow a faint grey. One switch flips from "window only" to "window + door", and the ribbons swing from a short loop to a sweep across the room.

## Open it

1. Install Lens Studio 5.25 or newer.
2. Open `Airpath.esproj`.
3. In the Preview panel, choose the Spectacles device and press play. **Lens Studio preview; no Specs required.**
4. Pinch a big wall spot to place a window or door (up to 3), then use the switch on the panel.

## The 3 rules (all of the "physics" there is)

1. Air follows the walls from the inlet (the first opening) to the outlet (the last opening).
2. It slows down in corners.
3. Any floor area the paths never come near is shown as stale.

Openings on opposite walls make the air cross the room. Openings on the same wall make it loop back.
The verdict is spoken and shown as text: "Air now crosses the room." or "Air loops back by the window; the back corner stays stale."

## Honest limits

- **A rough guide model, not a measurement.** It has no pressure, temperature, wind or fluid solver.
- It is not a CO2 meter, and it is not an engineer. For real ventilation advice, measure (for example with a CO2 meter) or ask a professional.
- Everything runs on the device. No camera frames are stored, and no data about people or children is collected.
- The room is a fixed 7 m x 6 m box. Walls are not scanned yet; fixed wall spots stand in for a wall hit-test.

## Tests

- Flow model unit tests (Vitest, 4 tests): `npm install && npm test`. Saved output: `devpost/test-results/vitest.txt`.
- Tests: Vitest 4/4 + LEAF 0/6 (LEAF scenarios L1-L6, planned in `devpost/clad/plan.md`, not run yet: the Lens Studio preview hangs; see the build log).

## How it was built

Built with the Devpost Learn skill pack, CLAD and Lens Studio MCP. The build log is in `devpost/build-log.md`, and the CLAD plan is in `devpost/clad/plan.md`.

## Licence

MIT. See `LICENSE`.
