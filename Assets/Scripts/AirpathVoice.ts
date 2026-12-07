// AirpathVoice.ts - speaks the verdict through TextToSpeechModule into one AudioComponent.
// @inputs: tts (TextToSpeechModule, optional), audioOut (AudioComponent, optional), voiceName, pace.
// Must not: choose the words (Main passes FlowModel's verdict), or throw when TTS is unavailable (preview).
// In the Lens Studio editor TTS raises a "Login to MyLenses" modal that blocks the preview, so it stays off there.

@component
export class AirpathVoice extends BaseScriptComponent {
  @input
  @allowUndefined
  tts: TextToSpeechModule

  @input
  @allowUndefined
  audioOut: AudioComponent

  @input
  voiceName: string = "Sasha"

  @input
  @widget(new SliderWidget(75, 150, 5))
  pace: number = 100

  private lastSpoken: string = ""
  private requests: number = 0

  onAwake(): void {
    if (!this.audioOut) {
      const so = global.scene.createSceneObject("AirpathVoiceOut")
      so.setParent(this.getSceneObject())
      this.audioOut = so.createComponent("Component.AudioComponent") as AudioComponent
    }
  }

  /** Last text passed to speak() - LEAF reads it; set even if the voice is silent. */
  get lastText(): string { return this.lastSpoken }
  get requestCount(): number { return this.requests }

  speak(text: string): void {
    if (!text) return
    this.lastSpoken = text
    this.requests++
    print('[Airpath] speak "' + text + '"')
    if (!this.tts || !this.audioOut) return
    if (global.deviceInfoSystem.isEditor()) return
    try {
      const opts = TextToSpeech.Options.create()
      opts.voiceName = this.voiceName
      const anyOpts = opts as any
      if ("voiceStylePace" in anyOpts || anyOpts.voicePace !== undefined) anyOpts.voicePace = this.pace
      const mod = this.tts as any
      if (typeof mod.synthesize !== "function") return
      mod.synthesize(
        text,
        opts,
        (track: AudioTrackAsset) => {
          try {
            if (this.lastSpoken !== text) return
            this.audioOut.audioTrack = track
            this.audioOut.play(1)
          } catch (e) {
            // silent: the voice is a nicety, the panel text carries the verdict
          }
        },
        (_code: number, _desc: string) => {
          // silent fallback: TTS unavailable (preview or offline)
        }
      )
    } catch (e) {
      // silent fallback
    }
  }
}
