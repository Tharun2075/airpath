// AirpathOffViewCue.ts - edge arrow + soft chime when an active opening is outside the field of view.
// @inputs: camera, arrow (SceneObject, child of the camera), audio (AirpathAudio), edgeRadiusCm, halfFovDeg, chimeCooldownS.
// Must not: compute flow, own the opening list, or call AirpathAudio before OnStart.

import { AirpathAudio } from "./AirpathAudio"

@component
export class AirpathOffViewCue extends BaseScriptComponent {
  @input
  camera: Camera

  @input
  @allowUndefined
  arrow: SceneObject

  @input
  @allowUndefined
  audio: AirpathAudio

  @input
  @widget(new SliderWidget(5, 30, 1))
  edgeRadiusCm: number = 14

  @input
  @widget(new SliderWidget(10, 45, 1))
  halfFovDeg: number = 17

  @input
  @widget(new SliderWidget(0.5, 10, 0.5))
  chimeCooldownS: number = 3

  private targets: vec3[] = []
  private offCount: number = 0
  private chimes: number = 0
  private lastChimeAt: number = -1000
  private wasAllVisible: boolean = true
  private started: boolean = false

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  private onStart(): void {
    this.started = true
    if (this.arrow) this.arrow.enabled = false
  }

  /** World positions of the active openings. */
  setTargets(worldPos: vec3[]): void {
    this.targets = worldPos ? worldPos.slice() : []
  }

  offViewCount(): number { return this.offCount }
  chimeCount(): number { return this.chimes }

  private onUpdate(): void {
    if (!this.started || !this.camera) return
    const camT = this.camera.getSceneObject().getTransform()
    const camPos = camT.getWorldPosition()
    const fwd = camT.forward.uniformScale(-1) // camera looks down its -Z
    const right = camT.right
    const up = camT.up
    const cosHalf = Math.cos((this.halfFovDeg * Math.PI) / 180)

    let off = 0
    let firstOff: vec3 | null = null
    for (const p of this.targets) {
      const d = p.sub(camPos)
      const len = d.length
      if (len < 1e-3) continue
      const dn = d.uniformScale(1 / len)
      if (dn.dot(fwd) < cosHalf) {
        off++
        if (!firstOff) firstOff = dn
      }
    }
    this.offCount = off

    if (this.arrow) {
      this.arrow.enabled = off > 0
      if (firstOff) {
        const x = firstOff.dot(right)
        const y = firstOff.dot(up)
        const a = Math.atan2(y, x)
        const t = this.arrow.getTransform()
        t.setLocalPosition(new vec3(Math.cos(a) * this.edgeRadiusCm, Math.sin(a) * this.edgeRadiusCm, -60))
        t.setLocalRotation(quat.fromEulerAngles(0, 0, a))
      }
    }

    const allVisible = off === 0
    const now = getTime()
    if (!allVisible && this.wasAllVisible && now - this.lastChimeAt >= this.chimeCooldownS) {
      this.lastChimeAt = now
      this.chimes++
      if (this.audio) this.audio.playChime()
    }
    this.wasAllVisible = allVisible
  }
}
