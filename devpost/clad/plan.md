# Airpath - CLAD build plan (SPECS 27)

Source: devpost/design-brief.md (approved). Tier: **interactive**. Music: none (utility tool; brief has no music).
No generated meshes: primitives + MeshBuilder only. Reused as-is: Assets/Scripts/FlowModel.ts, Assets/Scripts/Palette.ts.
Packages: SpectaclesInteractionKit 4.0.1, SpectaclesUIKit 4.0.1, LEAF 4.0.1 (installed).

## Frames and units
- Lens units cm. Camera starts at world origin facing -Z. Room 7 x 6 m centred on the viewer: walls at
  N z=-300 (ahead), S z=+300 (behind), E x=+350 (right), W x=-350 (left).
- `AirpathRoom` root sits at world (0, floorY, 0); `floorY` @input default -150 (head-origin tracking: floor
  about 1.5 m below the start head). All room children are room-local; "y 100" = 1 m above the floor.
  Bootstrap must confirm floorY against the preview room floor (WorldQuery hit or preview camera height) and log it.
- FlowModel frame is **corner-origin metres** (x 0..7, z 0..6, N wall at z=depth), not room-centred.
  Mapping (AirpathSceneContracts.modelToLocal): `lx = (x - W/2)*100`, `lz = (D/2 - z)*100`. Model N (z=6) -> lens z=-300.
- Palette has no exported hex(); use `Palette.*` {r,g,b,a} -> vec4 via a helper in AirpathSceneContracts.

## Script manifest (all flat in Assets/Scripts/)
| File | Kind | Owns |
|---|---|---|
| FlowModel.ts | existing, pure | computeFlow, openingPosition, VERDICT_* (do not edit) |
| Palette.ts | existing, pure | colours (do not edit) |
| AirpathSceneContracts.ts | pure | names, room/spot/preset constants, modelToLocal(), colour(c) -> vec4 |
| AirpathState.ts | pure | the opening list (single owner), max 3, presets, change callback |
| AirpathMain.ts | @component | orchestration: state -> flow -> renderer/UI/voice/cue |
| AirpathWallSpots.ts | @component | 4 pinch targets, hover highlight, window/door markers |
| AirpathFlowRenderer.ts | @component | MeshBuilder ribbons + one stale-floor mesh, re-flow tween |
| AirpathPanelUI.ts | @component (UI Kit, /specs-build-ui) | panel: Switch, verdict Text, honesty Text (passive view) |
| AirpathVoice.ts | @component | TextToSpeechModule -> AudioComponent; speaks verdict |
| AirpathOffViewCue.ts | @component | head-locked edge arrow + chime for off-view openings |
| AirpathAudio.ts | @component | SFX refs: playPlace(), playFlow(), playChime() |

### AirpathSceneContracts.ts (pure)
- `ROOM_CM = {w:700, d:600}`, `MODEL_ROOM = DEFAULT_ROOM`, `CELL_M = 0.5`.
- `SPOTS: SpotDef[]` = {id, opening: Opening, label}. `PRESET_WINDOW_ONLY = ['N_WIN']`, `PRESET_WINDOW_DOOR = ['N_WIN','E_DOOR']`.
- `modelToLocal(p:{x,z}, yCm:number): vec3`; `openingLocal(o: Opening, yCm): vec3`; `colour(c: Colour): vec4`.
- Names: AirpathRoom, AirpathSpots, Spot_N_Window, Spot_W_Window, Spot_E_Door, Spot_S_Door, AirpathFlow, AirpathPanel, AirpathCue.

### AirpathState.ts (pure)
- `class AirpathState { constructor(maxOpenings = 3) }`
- `toggleSpot(id: string): 'added'|'removed'|'full'`; `applyPreset(ids: string[]): void`; `openings(): Opening[]`;
  `activeSpotIds(): string[]`; `hasDoor(): boolean`; `onChange(cb: () => void): void`.

### AirpathMain.ts (@component on AirpathRoot)
- References: `wallSpots: AirpathWallSpots`, `renderer: AirpathFlowRenderer`, `panel: AirpathPanelUI`,
  `voice: AirpathVoice`, `cue: AirpathOffViewCue`, `audio: AirpathAudio`, `room: SceneObject`.
- Settings (<=6): `floorY` (slider -200..0, -150), `startPreset` (combo none|window only|window + door, none),
  `speakVerdict` (bool true).
- Flow: spot pinched -> state.toggleSpot -> on change: `computeFlow(MODEL_ROOM, openings, 0.5)` ->
  renderer.render(result, hasDoor) -> panel.setVerdict + setMode -> voice.speak (only if verdict changed or forced)
  -> cue.setTargets(openingLocal...) -> audio.playFlow. 'full' -> audio.playChime + panel.setHint("Max 3 openings").
  Panel onModeToggled(on) -> state.applyPreset(on ? WINDOW_DOOR : WINDOW_ONLY).
- Empty openings: renderer.clear(), panel.setVerdict("Pinch a window to start."), nothing spoken.
- Logs `[Airpath] flow verdict=<..> stale=<n> crosses=<b> ms=<t>` for LEAF.

### AirpathWallSpots.ts (@component on AirpathSpots)
- References: `spotObjects: SceneObject[]` (4, ordered as SPOTS), `markerMaterial: Material`, `targetMaterial: Material`.
- Settings: `targetSizeCm` (slider 30..80, 60), `idleColour`/`hoverColour` (ColorWidget, Palette.label a0.25 / Palette.accent a0.6).
- Each spot: Plane quad 60x60 + BoxCollider (60x60x10) + SIK `Interactable`; hover via onHoverEnter/Exit tints quad;
  onTriggerEnd -> `onSpotPinched` event. Marker child: 40 cm wide outline (4 thin boxes), window 40x60, door 40x90, hidden by default.
- API: `onSpotPinched: Event<string>`; `setActive(ids: string[]): void` (marker on/off per spot).

### AirpathFlowRenderer.ts (@component on AirpathFlow)
- References: `ribbonMaterial: Material` (unlit, double-sided, additive-safe), `staleMaterial: Material` (unlit, transparent).
- Settings: `ribbonHeightCm` (slider 60..150, 100), `ribbonWidthCm` (slider 2..15, 6), `reflowSeconds` (slider 0.2..1.0, 0.6),
  `staleInsetCm` (slider 0..10, 3).
- Per path: one MeshBuilder flat ribbon (vertical strip, 2 verts per sample, along-path UV for a flow scroll), width
  scaled by FlowPoint.speed (slower = thinner/fainter vertex alpha). Colour Palette.ribbon (window only) or
  Palette.ribbonFlip (door present). Up to 3 RenderMeshVisual children, reused.
- Stale: ONE MeshBuilder mesh of floor quads (cell 50 cm minus inset) at room-local y=1, Palette.stale (a 0.25).
- Re-flow: reveal along path 0->1 and stale fade over `reflowSeconds` (< 1 s, done criterion 2). Emits `onReflowDone(ms)`.
- API: `render(result: FlowResult, flipped: boolean): void`; `clear(): void`; `staleCellCount(): number`;
  `onReflowDone: Event<number>`.

### AirpathPanelUI.ts (UI Kit, passive view) - see ui_api
- `setVerdict(text: string): void`; `setMode(windowAndDoor: boolean): void` (silent, no event); `setHint(text: string): void`;
  `onModeToggled: Event<boolean>`. Honesty Text is static, always enabled, never touched by code.

### AirpathVoice.ts (@component on AirpathRoot)
- References: `tts: TextToSpeechModule`, `audioOut: AudioComponent`. Settings: `voiceName` (combo, default Sasha), `pace` (slider 75..150, 100).
- API: `speak(text: string): void` (cancels previous; logs `[Airpath] speak "<text>"` before and on complete).
- TTS failure logs an error; the label still carries the verdict (brief: nothing depends on sound).

### AirpathOffViewCue.ts (@component on AirpathCue, child of Camera)
- References: `camera: Camera`, `arrow: SceneObject`, `audio: AirpathAudio`.
- Settings: `edgeRadiusCm` (slider 8..20, 14), `halfFovDeg` (slider 10..25, 17), `chimeCooldownS` (slider 1..10, 3).
- Each frame: nearest active opening; if its view angle > halfFovDeg, arrow at panel-plane edge pointing toward it;
  on in-view -> off-view transition play chime (cooldown). API: `setTargets(worldPos: vec3[]): void`;
  `offViewCount(): number`; `chimeCount(): number` (LEAF reads).

### AirpathAudio.ts (@component on AirpathRoot)
- References: `placeClip`, `flowClip`, `chimeClip: AudioTrackAsset`, 3 AudioComponents. Settings: `sfxVolume` (slider 0..1, 0.6).
- API: `playPlace()`, `playFlow()`, `playChime()`.

## Scene tree (world positions cm unless marked local)
```
Camera (existing, origin)
  AirpathCue            local (0,0,-80)    AirpathOffViewCue
    CueArrow            local (14,0,0)     MeshBuilder triangle 4x4 cm, Palette.accent, hidden
AirpathRoot             (0,0,0)            AirpathMain, AirpathVoice, AirpathAudio, 3x AudioComponent
  AirpathRoom           (0,-150,0)         floorY; room-local below
    RoomOutline         local y 1          MeshBuilder floor rectangle 700x600 outline, Palette.label a0.15 (stand-in, visible)
    AirpathSpots        local (0,0,0)      AirpathWallSpots
      Spot_N_Window     local (-200,120,-298)  N wall t=0.214 window; quad 60x60, BoxCollider, Interactable; Marker child
      Spot_W_Window     local (-348,120,-50)   W wall t=0.583 window, rotY 90
      Spot_E_Door       local (348,120,150)    E wall t=0.25 door, rotY -90
      Spot_S_Door       local (100,120,298)    S wall t=0.643 door, rotY 180 (behind viewer)
    AirpathFlow         local (0,0,0)      AirpathFlowRenderer; Ribbon_0..2 (RenderMeshVisual), StaleFloor (RenderMeshVisual)
AirpathPanel            (0,-15,-60)        AirpathPanelUI, UI Kit Frame ~30x20 cm, at scene root (local == world)
  ModeSwitch            local (0,5,0.6)    UI Kit Switch, label "Window + door" (off = window only)
  VerdictText           local (0,-1,0.6)   Text, 2 lines, Palette.label
  HonestyText           local (0,-7,0.6)   Text "A rough guide model, not a measurement.", always on
```
- Spot positions = openingLocal(spot.opening, 120); table values are the derived numbers (W window -> t=(3-(-0.5))/6).
  Spots 30 cm tall above ribbons (120 vs 100) so the ribbon never covers a target.
- Relations: Spot_N_Window `far` Spot_E_Door (across the room); panel `near` viewer; ribbons at 0.6-1.6 m from head
  where they pass (model MARGIN 0.2 m keeps them off walls; panel at 60 cm sits in front of all ribbons).
- Panel depth: only co-visible surface in its plane; CueArrow at z-80 is head-locked and offset to the edge (x>=14),
  outside the panel rect at its depth. Light text only (additive display).
- Preview stand-in (brief): fixed spots are the opening input; SIK wall hit-test is out of this build (deviation).

## Presets and the flip
- Window only = [N_WIN]: model loops back by the N wall -> VERDICT_LOOP, SE/S back corner stale.
- Window + door = [N_WIN, E_DOOR]: path crosses centre -> VERDICT_CROSS, stale area shrinks.
- Switch replaces the opening set with the preset; spot pinches edit it freely (max 3); Main pushes setMode(hasDoor) after each change.

## LEAF scenarios (Assets/Tests/Airpath*.leaf, written by /specs-leaf-write-scenarios)
| # | Scenario | Steps | Pass when | Done criterion |
|---|---|---|---|---|
| L1 | WindowLoopsBack | pinch Spot_N_Window | 1+ Ribbon_i enabled with >0 verts; log verdict=LOOP; StaleFloor verts>0 and stale cells in the back half (lz>0) | 1 |
| L2 | FlipReflowsUnder1s | L1, then toggle ModeSwitch on | onReflowDone ms < 1000 measured from the toggle; stale count after < before; Ribbon colour = ribbonFlip | 2 |
| L3 | VerdictTextAndSpeech | L1 then flip | VerdictText.text goes LOOP -> CROSS; `[Airpath] speak` log with the same strings each time | 3 |
| L4 | HonestyAlwaysVisible | check at start, after L1, after flip, after removing all openings | HonestyText enabled, text exact, inside camera frustum | 4 |
| L5 | OffViewArrowAndChime | pinch Spot_N_Window, rotate camera 180 deg | CueArrow enabled, points toward N (x sign), chimeCount incremented by 1 | 5 |
| L6 | MaxThreeOpenings | pinch all 4 spots | 4th returns 'full', 3 markers on, chime played | brief input rule (no criterion) |
- Untestable in preview: comfort over the 37 x 32 deg view, real hand pinch at 3 m, audibility of the voice (L3 checks the call, not the sound).

## SFX list (generated via /build-sfx, Assets/Audio/)
| Name | Description | Used by |
|---|---|---|
| MarkerPlace | soft wooden tap, 0.2 s, gentle, low volume | spot toggle |
| FlowWhoosh | soft airy breath whoosh, 0.8 s, fades in and out, no harsh highs | every re-flow |
| OffViewChime | soft two-note glass chime, 0.5 s, calm, not alarming | off-view cue, max-openings refusal |

## UI assets
- ui `AirpathPanelUI`: elements panel frame, switch (labels "Window only", "Window + door"), verdict text
  (longest label "Air loops back by the window; the back corner stays stale."), honesty text.
- No icons, no music, no meshes.

## Risks
- floorY guess: wrong floor makes ribbons float; bootstrap measures it. - TTS needs the TextToSpeech module in the
  project; if unavailable in preview, L3 passes on the log only and that is reported. - Preview Specs FOV is narrow:
  most of the room is off view; the cue and the panel carry the story.
