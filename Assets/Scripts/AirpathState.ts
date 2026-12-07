// AirpathState.ts - pure: the single owner of the opening list (max 3), presets, change callback.
// Expects: nothing (no @input). Must not: touch the scene, compute flow, or play sound.

import { Opening } from "./FlowModel"
import { MAX_OPENINGS, SPOTS, spotById } from "./AirpathSceneContracts"

export type ToggleResult = "added" | "removed" | "full"

export class AirpathState {
  private readonly maxOpenings: number
  private ids: string[] = []
  private listeners: (() => void)[] = []

  constructor(maxOpenings: number = MAX_OPENINGS) {
    this.maxOpenings = maxOpenings
  }

  toggleSpot(id: string): ToggleResult {
    if (!spotById(id)) return "full"
    const at = this.ids.indexOf(id)
    if (at >= 0) {
      this.ids.splice(at, 1)
      this.emit()
      return "removed"
    }
    if (this.ids.length >= this.maxOpenings) return "full"
    this.ids.push(id)
    this.emit()
    return "added"
  }

  applyPreset(ids: string[]): void {
    const next: string[] = []
    for (const id of ids) {
      if (spotById(id) && next.indexOf(id) < 0 && next.length < this.maxOpenings) next.push(id)
    }
    this.ids = next
    this.emit()
  }

  clear(): void {
    this.ids = []
    this.emit()
  }

  openings(): Opening[] {
    const out: Opening[] = []
    for (const s of SPOTS) {
      if (this.ids.indexOf(s.id) >= 0) out.push(s.opening)
    }
    return out
  }

  activeSpotIds(): string[] {
    return this.ids.slice()
  }

  hasDoor(): boolean {
    for (const id of this.ids) {
      const s = spotById(id)
      if (s && s.opening.kind === "door") return true
    }
    return false
  }

  onChange(cb: () => void): void {
    this.listeners.push(cb)
  }

  private emit(): void {
    for (const cb of this.listeners) cb()
  }
}
