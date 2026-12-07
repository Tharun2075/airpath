// AirpathSceneContracts.ts - pure shared surface: names, room/spot/preset constants, frame mapping, colour helper.
// Owns: every cross-file constant. Expects: nothing (no @input). Must not: touch the scene or hold state.
// FlowModel works in corner-origin metres (x 0..W, z 0..D, N wall at z = D); the room root is centred on the viewer.

import { Colour } from "./Palette"
import { DEFAULT_ROOM, Opening, Room, openingPosition } from "./FlowModel"
import { OPENINGS as LAYOUT, Opening as LayoutOpening, ROOM } from "./RoomLayout"

export const ROOM_CM = { w: 700, d: 600 }
export const MODEL_ROOM: Room = DEFAULT_ROOM
export const CELL_M = 0.5
export const SPOT_Y_CM = 120
export const RIBBON_Y_CM = 100
export const MAX_OPENINGS = 3

export const HONESTY_TEXT = "A rough guide, not a measurement."
export const LEGEND_TEXT = "Orange frame = open · White frame = closed"

export const NAMES = {
  room: "AirpathRoom",
  spots: "AirpathSpots",
  spotN: "Spot_N_Window",
  spotW: "Spot_W_Window",
  spotE: "Spot_E_Door",
  spotS: "Spot_S_Door",
  flow: "AirpathFlow",
  panel: "AirpathPanel",
  cue: "AirpathCue",
  cueArrow: "CueArrow",
  staleFloor: "StaleFloor",
  ribbonPrefix: "Ribbon_",
}

export interface SpotDef { id: string; opening: Opening; label: string; objectName: string }

// Order matters: AirpathWallSpots.spotObjects[] is wired in this order.
// R2: spot ids stay, positions come only from RoomLayout.OPENINGS (one map here):
// N_WIN -> W1, W_WIN -> W2 (both front S wall), E_DOOR -> DOOR (back N wall).
// The old fourth spot (S_DOOR) is gone; its scene object is disabled.
function spotFrom(o: LayoutOpening, label: string, objectName: string): SpotDef {
  const along = o.wall === "N" || o.wall === "S" ? o.centre.x + ROOM.w / 2 : ROOM.d / 2 - o.centre.z
  const len = o.wall === "N" || o.wall === "S" ? ROOM.w : ROOM.d
  return { id: o.spot, opening: { wall: o.wall, t: along / len, kind: o.kind }, label, objectName }
}

export const SPOTS: SpotDef[] = [
  spotFrom(LAYOUT[0], "Front window, left", "Spot_N_Window"),
  spotFrom(LAYOUT[1], "Front window, right", "Spot_W_Window"),
  spotFrom(LAYOUT[2], "Back door", "Spot_E_Door"),
]

export const PRESET_WINDOW_ONLY: string[] = ["N_WIN"]
export const PRESET_WINDOW_DOOR: string[] = ["N_WIN", "E_DOOR"]

export function spotById(id: string): SpotDef | undefined {
  for (const s of SPOTS) {
    if (s.id === id) return s
  }
  return undefined
}

/** Model point (corner-origin metres) -> AirpathRoom-local cm. */
export function modelToLocal(p: { x: number; z: number }, yCm: number): vec3 {
  const lx = (p.x - MODEL_ROOM.width / 2) * 100
  const lz = (MODEL_ROOM.depth / 2 - p.z) * 100
  return new vec3(lx, yCm, lz)
}

/** Opening centre in AirpathRoom-local cm. */
export function openingLocal(o: Opening, yCm: number): vec3 {
  return modelToLocal(openingPosition(MODEL_ROOM, o), yCm)
}

/** Palette colour -> vec4, optional alpha override. The only colour conversion in the project. */
export function colour(c: Colour, alpha?: number): vec4 {
  return new vec4(c.r, c.g, c.b, alpha === undefined ? c.a : alpha)
}
