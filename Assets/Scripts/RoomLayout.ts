// RoomLayout: the ONLY source of classroom positions (R1).
// Pure data, no Lens imports, so tests and editor build scripts can read it.
// Frame: AirpathRoom-local cm. Origin = room centre on the floor, +x = east,
// +y = up, model z (metres, 0..6) maps to local z = 300 - z*100, so the
// model N wall (z=6) is local z=-300 (far side) and S wall (z=0) is +300.
// FlowModel coordinates are unchanged; toLocal() is the same map as
// AirpathSceneContracts.modelToLocal.

export type Wall = "N" | "S" | "E" | "W"
export type OpeningKind = "window" | "door"

export interface Opening {
  id: "W1" | "W2" | "DOOR"
  kind: OpeningKind
  wall: Wall
  spot: "N_WIN" | "W_WIN" | "E_DOOR" // SPOTS slot this opening fills (R2 moves the spot)
  centre: { x: number; y: number; z: number } // local cm, centre of the gap
  width: number // cm, along the wall
  height: number // cm, gap height
  sill: number // cm, bottom of the gap above the floor
}

export interface Rect {
  x0: number
  x1: number
  z0: number
  z1: number
}

export const ROOM = { w: 700, d: 600, wallH: 120, wallT: 8 } as const

export function toLocal(xm: number, zm: number, yCm = 0) {
  return { x: xm * 100 - 350, y: yCm, z: 300 - zm * 100 }
}

function opening(
  id: Opening["id"], kind: OpeningKind, wall: Wall, spot: Opening["spot"],
  xm: number, zm: number, width: number, sill: number, top: number
): Opening {
  const c = toLocal(xm, zm, (sill + top) / 2)
  return { id, kind, wall, spot, centre: c, width, height: top - sill, sill }
}

// W1, W2: windows on the front (S, camera-side) wall. DOOR: opposite (N) wall.
export const OPENINGS: readonly Opening[] = [
  opening("W1", "window", "S", "N_WIN", 1.5, 0, 140, 80, 150),
  opening("W2", "window", "S", "W_WIN", 5.3, 0, 140, 80, 150),
  opening("DOOR", "door", "N", "E_DOOR", 5.35, 6, 110, 0, 200),
]

export const DESK = { w: 120, d: 60, h: 75 } as const
export const DESK_ROWS_Z = [1.8, 2.7, 3.6, 4.6] as const // model metres
export const DESK_COLS_X = [1.5, 3.5, 5.5] as const // model metres

// Back row (model x 0.8..6.2, z 4.2..5.2) in local cm.
export const BACK_ROW: Rect = { x0: -270, x1: 270, z0: -220, z1: -120 }

// Display scale of RoomRoot (about 1:10, so the room reads ~70 x 60 cm).
export const DISPLAY_SCALE = 0.1
