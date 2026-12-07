// DemoTimeline - plays one named demo take for the video by calling the real handlers.
// Off by default (demoMode=false); nothing here draws its own visuals.
// Takes: hero, flip, samewall, habits, label, close.
// @inputs: demoMode, take, leadS, main, renderer, panel, voice, cue, room, turnRoot, camera.
import { computeFlow, Opening, stateLabel } from "./FlowModel"
import { MODEL_ROOM, CELL_M, SPOT_Y_CM, openingLocal, spotById } from "./AirpathSceneContracts"
import { AirpathMain } from "./AirpathMain"
import { AirpathFlowRenderer } from "./AirpathFlowRenderer"
import { AirpathPanelUI } from "./AirpathPanelUI"
import { AirpathVoice } from "./AirpathVoice"
import { AirpathOffViewCue } from "./AirpathOffViewCue"

@component
export class DemoTimeline extends BaseScriptComponent {
  @input
  @hint("Play the demo take below instead of waiting for pinches")
  demoMode: boolean = false

  @input
  @widget(new ComboBoxWidget([
    new ComboBoxItem("hero", "hero"), new ComboBoxItem("flip", "flip"), new ComboBoxItem("samewall", "samewall"),
    new ComboBoxItem("habits", "habits"), new ComboBoxItem("label", "label"), new ComboBoxItem("close", "close"),
  ]))
  take: string = "hero"

  @input
  @hint("Seconds to wait before t=0 of the take")
  leadS: number = 1

  @input main: AirpathMain
  @input renderer: AirpathFlowRenderer
  @input panel: AirpathPanelUI
  @input @allowUndefined voice: AirpathVoice
  @input @allowUndefined cue: AirpathOffViewCue
  @input room: SceneObject
  @input
  @hint("Root moved for the habits turn and the close push-in (stands in for the head)")
  turnRoot: SceneObject
  @input camera: SceneObject
  @input
  @hint("Demo only: room scale so the model walls meet the preview room walls")
  fitScale: vec3 = new vec3(1, 1, 1)
  @input
  @hint("Demo only: room offset (cm) so the model walls meet the preview room walls")
  fitOffset: vec3 = new vec3(0, 0, 0)

  private t0 = -1
  private fired: { [k: string]: boolean } = {}
  private baseRot: quat
  private basePos: vec3
  private pivot: vec3

  onAwake(): void {
    if (!this.demoMode) return
    const rt = this.room.getTransform()
    rt.setLocalScale(this.fitScale)
    rt.setLocalPosition(rt.getLocalPosition().add(this.fitOffset))
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  /** Run fn once when take time t passes at. */
  private at(t: number, at: number, key: string, fn: () => void): void {
    if (t >= at && !this.fired[key]) {
      this.fired[key] = true
      print("[Airpath] demo " + this.take + " t=" + t.toFixed(2) + " " + key)
      fn()
    }
  }

  private onUpdate(): void {
    if (this.t0 < 0) {
      this.t0 = getTime()
      const tr = this.turnRoot.getTransform()
      this.baseRot = tr.getWorldRotation()
      this.basePos = tr.getWorldPosition()
      this.pivot = this.camera.getTransform().getWorldPosition()
    }
    const t = getTime() - this.t0 - this.leadS
    switch (this.take) {
      case "hero":
        this.at(t, 0, "pinch N_WIN", () => this.main.pinchSpot("N_WIN"))
        break
      case "flip":
        this.at(t, 0, "pinch N_WIN", () => this.main.pinchSpot("N_WIN"))
        this.at(t, 3, "pinch E_DOOR", () => this.main.pinchSpot("E_DOOR"))
        break
      case "samewall":
        // W1 and W2 share the front wall; the second beat swaps W2 for the back door.
        this.at(t, 0, "two windows S", () => this.show(["N_WIN", "W_WIN"]))
        this.at(t, 10, "window + back door", () => this.show(["N_WIN", "E_DOOR"]))
        break
      case "habits":
        this.at(t, -this.leadS, "pinch N_WIN+E_DOOR", () => {
          this.main.pinchSpot("N_WIN")
          this.main.pinchSpot("E_DOOR")
        })
        // Slow turn away (0-6 s), hold (6-10 s), turn back (10-15 s).
        const k = t < 0 ? 0 : t < 6 ? t / 6 : t < 10 ? 1 : t < 15 ? 1 - (t - 10) / 5 : 0
        this.turn(this.ease(k) * 75)
        this.updateCue(["N_WIN", "E_DOOR"])
        break
      case "label":
        this.at(t, -this.leadS, "pinch N_WIN+E_DOOR", () => {
          this.main.pinchSpot("N_WIN")
          this.main.pinchSpot("E_DOOR")
        })
        break
      case "close":
        this.at(t, -this.leadS, "pinch N_WIN+E_DOOR", () => {
          this.main.pinchSpot("N_WIN")
          this.main.pinchSpot("E_DOOR")
        })
        this.push(this.ease(Math.min(1, Math.max(0, t / 10))) * 90)
        break
    }
  }

  private show(ids: string[]): void {
    const openings: Opening[] = ids.map((id) => spotById(id)!.opening)
    if (this.main.wallSpots) this.main.wallSpots.setActive(ids)
    const r = computeFlow(MODEL_ROOM, openings, CELL_M)
    this.renderer.render(r, false)
    this.panel.setVerdict(r.verdict)
    this.panel.setChip(stateLabel(openings))
    if (this.voice) this.voice.speak(r.verdict)
    if (this.cue) {
      const m = this.room.getTransform().getWorldTransform()
      this.cue.setTargets(openings.map((o) => m.multiplyPoint(openingLocal(o, SPOT_Y_CM))))
    }
    print("[Airpath] demo flow verdict=" + r.verdict + " stale=" + r.staleCells.length + " crosses=" + r.crosses)
  }

  private ease(k: number): number {
    return k * k * (3 - 2 * k)
  }

  /** Turns the room about the camera, the same view change as the head turning the other way. */
  private turn(deg: number): void {
    const q = quat.angleAxis((-deg * Math.PI) / 180, vec3.up())
    const tr = this.turnRoot.getTransform()
    tr.setWorldPosition(this.pivot.add(q.multiplyVec3(this.basePos.sub(this.pivot))))
    tr.setWorldRotation(q.multiply(this.baseRot))
  }

  /** Moves the room toward the camera on the floor plane, the same as walking in. */
  private push(cm: number): void {
    const d = this.basePos.sub(this.pivot)
    const flat = new vec3(d.x, 0, d.z)
    const dir = flat.length > 1e-3 ? flat.normalize() : new vec3(0, 0, -1)
    this.turnRoot.getTransform().setWorldPosition(this.basePos.sub(dir.uniformScale(cm)))
  }

  private updateCue(ids: string[]): void {
    if (!this.cue) return
    const m = this.room.getTransform().getWorldTransform()
    const pts: vec3[] = []
    for (const id of ids) {
      const s = spotById(id)
      if (s) pts.push(m.multiplyPoint(openingLocal(s.opening, SPOT_Y_CM)))
    }
    this.cue.setTargets(pts)
  }
}
