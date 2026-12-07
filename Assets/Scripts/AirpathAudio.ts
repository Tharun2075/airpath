// AirpathAudio.ts - owns the three one-shot SFX (marker place, flow whoosh, off-view chime).
// @inputs: placeClip, flowClip, chimeClip (AudioTrackAsset, may be null), sfxVolume.
// Must not: decide when to play (Main and the cue decide), loop anything, or touch other components.

@component
export class AirpathAudio extends BaseScriptComponent {
  @input
  @hint("Assets/GeneratedSFX/MarkerPlace.wav")
  @allowUndefined
  placeClip: AudioTrackAsset

  @input
  @hint("Assets/GeneratedSFX/FlowWhoosh.wav")
  @allowUndefined
  flowClip: AudioTrackAsset

  @input
  @hint("Assets/GeneratedSFX/OffViewChime.wav")
  @allowUndefined
  chimeClip: AudioTrackAsset

  @input
  @widget(new SliderWidget(0, 1, 0.05))
  sfxVolume: number = 0.6

  private placeOut: AudioComponent | null = null
  private flowOut: AudioComponent | null = null
  private chimeOut: AudioComponent | null = null
  private plays: { [k: string]: number } = { place: 0, flow: 0, chime: 0 }

  onAwake(): void {
    // Own components only: one AudioComponent per clip so a chime never cuts a whoosh.
    this.placeOut = this.makeOut("AirpathSfx_Place", this.placeClip)
    this.flowOut = this.makeOut("AirpathSfx_Flow", this.flowClip)
    this.chimeOut = this.makeOut("AirpathSfx_Chime", this.chimeClip)
  }

  playPlace(): void { this.playOn(this.placeOut, "place") }
  playFlow(): void { this.playOn(this.flowOut, "flow") }
  playChime(): void { this.playOn(this.chimeOut, "chime") }

  /** For LEAF: how many times a cue was requested (counts even when the clip is missing). */
  playCount(kind: string): number { return this.plays[kind] || 0 }

  private makeOut(name: string, clip: AudioTrackAsset | undefined): AudioComponent | null {
    const so = global.scene.createSceneObject(name)
    so.setParent(this.getSceneObject())
    const ac = so.createComponent("Component.AudioComponent") as AudioComponent
    if (clip) ac.audioTrack = clip
    ac.volume = this.sfxVolume
    try {
      ac.playbackMode = Audio.PlaybackMode.LowLatency
    } catch (e) {
      // older runtimes: default playback mode is fine
    }
    return ac
  }

  private playOn(ac: AudioComponent | null, kind: string): void {
    this.plays[kind] = (this.plays[kind] || 0) + 1
    if (!ac || !ac.audioTrack) return
    try {
      if (ac.isPlaying()) ac.stop(false)
      ac.play(1)
    } catch (e) {
      print("[Airpath] sfx " + kind + " failed: " + e)
    }
  }
}
