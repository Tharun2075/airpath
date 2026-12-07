// AirpathPanelUI.ts - the only UI module: verdict line, honesty line, and the window/window+door switch.
// Owns: all Component.Text and UIKit usage in the project.
// Expects: placed on AirpathPanel; optional modeSwitch (a UIKit Switch) - created at start if not wired.
// Must not: compute flow, hold the opening list, or invent copy (lines come from FlowModel VERDICT_* or HONESTY_TEXT).
import Event, { PublicApi } from "InteractionKit.lspkg/Utils/Event"
import { Switch } from "UIKit.lspkg/Scripts/Components/Switch/Switch"
import { Palette } from "./Palette"
import { HONESTY_TEXT, colour } from "./AirpathSceneContracts"

@component
export class AirpathPanelUI extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Optional UIKit Switch: off = window only, on = window + door. Created at start when empty.")
  modeSwitch: Switch

  @input
  @hint("Verdict text size")
  verdictSize: number = 30

  @input
  @hint("Half-width in cm of the text box; lines wrap inside it so the verdict stays in the panel")
  textHalfWidthCm: number = 13

  @input
  @hint("Honesty line text size")
  honestySize: number = 32

  private modeEvt = new Event<boolean>()
  /** Fires when the user flips the switch: true = window + door. */
  onModeToggled: PublicApi<boolean> = this.modeEvt.publicApi()

  private verdictTextComp: Text | null = null
  private honestyTextComp: Text | null = null
  private currentVerdict = ""
  private lastMode = false
  private started = false

  onAwake(): void {
    this.verdictTextComp = this.makeText("AirpathVerdict", new vec3(0, 7, 0), this.verdictSize)
    this.honestyTextComp = this.makeText("AirpathHonesty", new vec3(0, -3, 0), this.honestySize)
    if (this.honestyTextComp) this.honestyTextComp.text = HONESTY_TEXT
    this.createEvent("OnStartEvent").bind(() => this.onStart())
  }

  private onStart(): void {
    if (this.started) return
    this.started = true
    if (!this.modeSwitch) {
      try {
        const so = global.scene.createSceneObject("AirpathModeSwitch")
        so.setParent(this.getSceneObject())
        so.getTransform().setLocalPosition(new vec3(0, -10, 0))
        this.modeSwitch = so.createComponent(Switch.getTypeName()) as Switch
        if (!this.modeSwitch.initialized) this.modeSwitch.initialize()
      } catch (e) {
        print("[Airpath] AirpathPanelUI: switch unavailable: " + e)
        this.modeSwitch = undefined
      }
    }
    if (this.modeSwitch) {
      try {
        this.modeSwitch.isOn = this.lastMode
        this.modeSwitch.onFinished.add(() => this.onSwitchFinished())
      } catch (e) {
        print("[Airpath] AirpathPanelUI: switch wiring failed: " + e)
      }
    }
  }

  private onSwitchFinished(): void {
    if (!this.modeSwitch) return
    const on = this.modeSwitch.isOn
    if (on === this.lastMode) return
    this.lastMode = on
    this.modeEvt.invoke(on)
  }

  /** Shows the verdict line (a FlowModel VERDICT_* constant, or "" for none). */
  setVerdict(text: string): void {
    this.currentVerdict = text || ""
    if (this.verdictTextComp) this.verdictTextComp.text = this.currentVerdict
  }

  /** Silently mirrors the mode on the switch (no onModeToggled). */
  setMode(windowAndDoor: boolean): void {
    this.lastMode = windowAndDoor
    if (this.modeSwitch && this.started) {
      try {
        this.modeSwitch.isOn = windowAndDoor
      } catch (e) {
        // switch not ready yet; lastMode is applied at start
      }
    }
  }

  /** Reserved for a future hint line; currently unused so no extra copy is shown. */
  setHint(_text: string): void {}

  /** Public getter so LEAF can assert the visible verdict. */
  get verdictText(): string {
    return this.currentVerdict
  }

  get honestyText(): string {
    return this.honestyTextComp ? this.honestyTextComp.text : ""
  }

  private makeText(name: string, pos: vec3, size: number): Text | null {
    try {
      const so = global.scene.createSceneObject(name)
      so.setParent(this.getSceneObject())
      so.getTransform().setLocalPosition(pos)
      const t = so.createComponent("Component.Text") as Text
      t.size = size
      const hw = this.textHalfWidthCm
      t.worldSpaceRect = Rect.create(-hw, hw, -5, 5)
      t.horizontalOverflow = HorizontalOverflow.Wrap
      t.verticalOverflow = VerticalOverflow.Shrink
      t.horizontalAlignment = HorizontalAlignment.Center
      t.verticalAlignment = VerticalAlignment.Center
      t.textFill.color = colour(Palette.label)
      t.text = ""
      return t
    } catch (e) {
      print("[Airpath] AirpathPanelUI: text create failed: " + e)
      return null
    }
  }
}
