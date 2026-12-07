// AirpathMain.ts - entry: pinch a wall spot -> state -> FlowModel -> ribbons, verdict, voice, cue, sound.
// Owns: the AirpathState instance and the refresh pipeline.
// Expects: wallSpots, renderer, panel, voice, cue, audio, room wired by the bootstrap step.
// Must not: create text or UIKit (panel owns that), build spot visuals, or invent copy.
import { computeFlow, FlowResult, stateLabel } from "./FlowModel"
import { AirpathState } from "./AirpathState"
import {
  MODEL_ROOM, CELL_M, SPOT_Y_CM, MAX_OPENINGS, SPOTS,
  PRESET_WINDOW_ONLY, PRESET_WINDOW_DOOR, openingLocal,
} from "./AirpathSceneContracts"
import { AirpathWallSpots } from "./AirpathWallSpots"
import { AirpathFlowRenderer } from "./AirpathFlowRenderer"
import { AirpathPanelUI } from "./AirpathPanelUI"
import { AirpathVoice } from "./AirpathVoice"
import { AirpathOffViewCue } from "./AirpathOffViewCue"
import { AirpathAudio } from "./AirpathAudio"

@component
export class AirpathMain extends BaseScriptComponent {
  @input wallSpots: AirpathWallSpots
  @input renderer: AirpathFlowRenderer
  @input panel: AirpathPanelUI
  @input @allowUndefined voice: AirpathVoice
  @input @allowUndefined cue: AirpathOffViewCue
  @input @allowUndefined audio: AirpathAudio
  @input room: SceneObject

  @input
  @widget(new SliderWidget(-200, 0, 1))
  @hint("Floor height (cm) relative to the head at start")
  floorY: number = -150

  @input
  @widget(new ComboBoxWidget([new ComboBoxItem("None", 0), new ComboBoxItem("Window only", 1), new ComboBoxItem("Window + door", 2)]))
  @hint("Openings placed at start")
  startPreset: number = 0

  @input
  @hint("Speak the verdict with TTS")
  speakVerdict: boolean = true

  @input
  @hint("Draw every collider under the room as a wireframe")
  debugColliders: boolean = false

  private state = new AirpathState(MAX_OPENINGS)
  private started = false
  private lastVerdict = ""
  private lastResult: FlowResult | null = null

  onAwake(): void {
    const missing: string[] = []
    if (!this.wallSpots) missing.push("wallSpots")
    if (!this.renderer) missing.push("renderer")
    if (!this.panel) missing.push("panel")
    if (!this.room) missing.push("room")
    if (missing.length > 0) print("[Airpath] AirpathMain: unwired inputs: " + missing.join(", "))
    if (this.room) this.setColliderDebugAll(this.room, this.debugColliders)
    this.createEvent("OnStartEvent").bind(() => this.onStart())
  }

  private onStart(): void {
    if (this.started) return
    this.started = true
    if (this.room) {
      const t = this.room.getTransform()
      const p = t.getLocalPosition()
      t.setLocalPosition(new vec3(p.x, this.floorY, p.z))
    }
    if (this.wallSpots) {
      this.wallSpots.onSpotPinched.add((id: string) => this.onPinch(id))
      if (this.debugColliders) this.wallSpots.setDebugColliders(true)
    }
    if (this.panel) this.panel.onModeToggled.add((on: boolean) => this.onMode(on))
    this.state.onChange(() => this.refresh())
    if (this.startPreset === 1) this.state.applyPreset(PRESET_WINDOW_ONLY)
    else if (this.startPreset === 2) this.state.applyPreset(PRESET_WINDOW_DOOR)
    else this.refresh()
  }

  private onPinch(id: string): void {
    const r = this.state.toggleSpot(id)
    if (!this.audio) return
    if (r === "added") this.audio.playPlace()
    else if (r === "full") this.audio.playChime()
  }

  private onMode(windowAndDoor: boolean): void {
    const windows: string[] = []
    for (const id of this.state.activeSpotIds()) {
      for (const s of SPOTS) if (s.id === id && s.opening.kind === "window") windows.push(id)
    }
    if (windows.length === 0) windows.push(PRESET_WINDOW_ONLY[0])
    if (windowAndDoor) windows.push(PRESET_WINDOW_DOOR[PRESET_WINDOW_DOOR.length - 1])
    this.state.applyPreset(windows)
  }

  private refresh(): void {
    if (!this.started) return
    const t0 = getTime()
    const openings = this.state.openings()
    const flipped = this.state.hasDoor()
    let verdict = ""
    if (openings.length > 0) {
      const result = computeFlow(MODEL_ROOM, openings, CELL_M)
      this.lastResult = result
      verdict = result.verdict
      if (this.renderer) this.renderer.render(result, flipped)
      if (this.audio) this.audio.playFlow()
      print("[Airpath] flow verdict=" + verdict + " stale=" + result.staleCells.length +
        " crosses=" + result.crosses + " ms=" + Math.round((getTime() - t0) * 1000))
    } else {
      this.lastResult = null
      if (this.renderer) this.renderer.clear()
      print("[Airpath] flow cleared")
    }
    if (this.wallSpots) this.wallSpots.setActive(this.state.activeSpotIds())
    if (this.panel) {
      this.panel.setVerdict(verdict)
      this.panel.setChip(stateLabel(openings))
      this.panel.setMode(flipped)
    }
    if (verdict !== this.lastVerdict) {
      this.lastVerdict = verdict
      if (verdict && this.speakVerdict && this.voice) this.voice.speak(verdict)
    }
    if (this.cue && this.room) {
      const m = this.room.getTransform().getWorldTransform()
      const targets: vec3[] = []
      for (const o of openings) targets.push(m.multiplyPoint(openingLocal(o, SPOT_Y_CM)))
      this.cue.setTargets(targets)
    }
  }

  /** Public getter so LEAF can assert the verdict line. */
  get verdictText(): string {
    return this.lastVerdict
  }

  get openingCount(): number {
    return this.state.activeSpotIds().length
  }

  get staleCellCount(): number {
    return this.lastResult ? this.lastResult.staleCells.length : 0
  }

  /** Test hook: same path as a real pinch. */
  pinchSpot(id: string): void {
    this.onPinch(id)
  }

  private setColliderDebugAll(obj: SceneObject, on: boolean): void {
    const cols = obj.getComponents("Physics.ColliderComponent") as ColliderComponent[]
    for (const c of cols) c.debugDrawEnabled = on
    const bodies = obj.getComponents("Physics.BodyComponent") as BodyComponent[]
    for (const b of bodies) b.debugDrawEnabled = on
    for (let i = 0; i < obj.getChildrenCount(); i++) this.setColliderDebugAll(obj.getChild(i), on)
  }
}
