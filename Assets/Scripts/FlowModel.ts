// FlowModel.ts - a rough GUIDE model of how air moves between openings in a room.
// It is NOT physics (no pressure, no temperature, no fluid solver). Three rules only:
//   a) Air follows the walls from the inlet (first opening) to the outlet (last opening).
//   b) It slows down in corners (speed ~0.3 within ~1 m of two walls, ~1 elsewhere).
//   c) The stale zone is every floor cell the paths never come near (REACH = 0.9 m).
// Pure TypeScript with no imports so it compiles in Lens Studio and under vitest.
// Units: metres. Floor plan x in [0,width], z in [0,depth].
// Walls: N (z=depth), S (z=0), E (x=width), W (x=0).

export type Wall = 'N' | 'S' | 'E' | 'W';
export type OpeningKind = 'window' | 'door';
export interface Opening { wall: Wall; t: number; kind: OpeningKind } // t in 0..1 along the wall
export interface Room { width: number; depth: number }
export interface FlowPoint { x: number; z: number; speed: number } // speed 0..1
export interface Cell { i: number; j: number; x: number; z: number } // x,z = cell centre
export interface FlowResult { paths: FlowPoint[][]; staleCells: Cell[]; staleArea: number; cellSize: number; crosses: boolean; verdict: string }

export const DEFAULT_ROOM: Room = { width: 7, depth: 6 };
export const VERDICT_CROSS = 'Air now crosses the room.';
export const VERDICT_LOOP = 'Air loops at the window. The back stays stale.';

/** Big state chip text for a set of openings: WINDOW ONLY, WINDOW + DOOR, or TWO WINDOWS. */
export function stateLabel(openings: Opening[]): string {
  if (openings.length === 0) return '';
  const doors = openings.filter((o) => o.kind === 'door').length;
  const wins = openings.length - doors;
  if (doors > 0) return wins > 0 ? 'WINDOW + DOOR' : 'DOOR ONLY';
  if (wins > 1) return openings.every((o) => o.wall === openings[0].wall) ? 'TWO WINDOWS · SAME WALL' : 'TWO WINDOWS';
  return 'WINDOW ONLY';
}

const MARGIN = 0.2;       // points stay at least this far from the walls
const REACH = 0.9;        // a cell is fresh when a path point is this close
const CROSS_RADIUS = 1.0; // path point this close to the centre = air crosses
const SAMPLE_STEP = 0.1;  // dense sampling of the paths
const WALL_BAND = 1.5;    // same-wall loops stay within this distance of the wall
const LOOP_DEPTH = [1.0, 1.5, 1.95]; // one-window loop: how deep each strand turns (m)
const LOOP_HALF = [0.3, 0.45, 0.6];  // one-window loop: half width of each strand (m)
const MAX_OPENINGS = 3;
const STEPS = 48;
export const FAN_STRANDS = 5;     // window + door: strands in the fan
export const RIBBON_LOW_CM = 80;  // strand body height: just over the 75 cm desk tops
export const RIBBON_RAMP = 0.15;  // share of the path at each end used to climb to the opening

/** Height (cm) of each of n ribbon points: the ends sit at the openings (aY, bY), the body
 *  stays at lowCm so the strands sweep over the desks instead of arching up to the ceiling. */
export function ribbonProfile(n: number, aY: number, bY: number, lowCm: number = RIBBON_LOW_CM): number[] {
  const out: number[] = [];
  const last = Math.max(1, n - 1);
  const ease = (u: number) => u * u * (3 - 2 * u);
  for (let i = 0; i < n; i++) {
    const s = i / last;
    if (s < RIBBON_RAMP) out.push(aY + (lowCm - aY) * ease(s / RIBBON_RAMP));
    else if (s > 1 - RIBBON_RAMP) out.push(bY + (lowCm - bY) * ease((1 - s) / RIBBON_RAMP));
    else out.push(lowCm);
  }
  return out;
}

interface P { x: number; z: number }

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function clampPoint(room: Room, p: P): P {
  return {
    x: clamp(p.x, MARGIN, Math.max(MARGIN, room.width - MARGIN)),
    z: clamp(p.z, MARGIN, Math.max(MARGIN, room.depth - MARGIN)),
  };
}

export function openingPosition(room: Room, o: Opening): { x: number; z: number } {
  const t = clamp(o.t, 0, 1);
  switch (o.wall) {
    case 'N': return { x: t * room.width, z: room.depth };
    case 'S': return { x: t * room.width, z: 0 };
    case 'E': return { x: room.width, z: t * room.depth };
    default: return { x: 0, z: t * room.depth };
  }
}

// Wall-local frame: a = distance along the wall, d = distance into the room.
function wallLength(room: Room, w: Wall): number {
  return w === 'N' || w === 'S' ? room.width : room.depth;
}
function toXZ(room: Room, w: Wall, a: number, d: number): P {
  switch (w) {
    case 'S': return { x: a, z: d };
    case 'N': return { x: a, z: room.depth - d };
    case 'W': return { x: d, z: a };
    default: return { x: room.width - d, z: a };
  }
}
function alongOf(w: Wall, p: P): number {
  return w === 'N' || w === 'S' ? p.x : p.z;
}

function lerpP(a: P, b: P, s: number): P {
  return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s };
}

// a) opposite walls: fan of ribbons straight across, middle one through the centre.
function oppositeRibbons(room: Room, p: P, q: P): P[][] {
  const c = { x: room.width / 2, z: room.depth / 2 };
  const dx = q.x - p.x, dz = q.z - p.z;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  const nx = -dz / len, nz = dx / len;
  const spread = room.width / 2.5; // outer strands reach across most of the room width
  // Centre ribbon first, then symmetric pairs, so a renderer that shows only the first 3 stays balanced.
  return [0, -0.5, 0.5, -1, 1].slice(0, FAN_STRANDS).map(f => {
    const pts: P[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const s = k / STEPS;
      const base = s < 0.5 ? lerpP(p, c, s * 2) : lerpP(c, q, (s - 0.5) * 2);
      const off = f * spread * Math.sin(Math.PI * s);
      pts.push({
        x: clamp(base.x + nx * off, MARGIN, room.width - MARGIN),
        z: clamp(base.z + nz * off, MARGIN, room.depth - MARGIN),
      });
    }
    return pts;
  });
}

function sharedCorner(room: Room, a: Wall, b: Wall): P {
  return {
    x: a === 'E' || b === 'E' ? room.width : 0,
    z: a === 'N' || b === 'N' ? room.depth : 0,
  };
}

// a) adjacent walls: ribbons curve round the shared corner (quadratic curves).
function adjacentRibbons(room: Room, a: Wall, b: Wall, p: P, q: P): P[][] {
  const corner = sharedCorner(room, a, b);
  const c = { x: room.width / 2, z: room.depth / 2 };
  return [0.1, 0.35, 0.6].map(m => {
    const ctrl = lerpP(corner, c, m);
    const pts: P[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const s = k / STEPS, u = 1 - s;
      pts.push({
        x: u * u * p.x + 2 * u * s * ctrl.x + s * s * q.x,
        z: u * u * p.z + 2 * u * s * ctrl.z + s * s * q.z,
      });
    }
    return pts;
  });
}

// a) same wall or one opening: ribbons go out, loop along the wall, come back.
function sameWallRibbons(room: Room, w: Wall, p: P, q: P, single: boolean): P[][] {
  const len = wallLength(room, w);
  const pa = alongOf(w, p), qa = alongOf(w, q);
  // R3c: one open window = a short loop that leaves the window, turns inside the front third of
  // the room and comes back into the same window (out on one side, back on the other).
  // Two openings on one wall = two short loops, one at each, inside the wall band.
  const loop = (at: number, turn: number, half: number): P[] => {
    const pts: P[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const s = k / STEPS;
      const a = clamp(at + half * Math.sin(2 * Math.PI * s), MARGIN, len - MARGIN);
      pts.push(toXZ(room, w, a, clamp(turn * Math.sin(Math.PI * s), MARGIN, turn)));
    }
    return pts;
  };
  if (single) return LOOP_DEPTH.map((d, idx) => loop(pa, Math.min(d, room.depth / 3), LOOP_HALF[idx]));
  const out: P[][] = [];
  for (const at of [pa, qa]) for (const idx of [0, 1]) out.push(loop(at, Math.min(LOOP_DEPTH[idx], WALL_BAND), LOOP_HALF[idx]));
  return out;
}

function densify(room: Room, raw: P[]): P[] {
  const pts = raw.map(p => clampPoint(room, p));
  const out: P[] = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k];
    const d = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z));
    const n = Math.max(1, Math.ceil(d / SAMPLE_STEP));
    for (let m = 1; m <= n; m++) out.push(lerpP(a, b, m / n));
  }
  return out;
}

// b) corners slow the air: speed ~0.3 when within ~1 m of two walls, ~1 elsewhere.
function speedAt(room: Room, p: P): number {
  const dx = Math.min(p.x, room.width - p.x);
  const dz = Math.min(p.z, room.depth - p.z);
  const m = Math.max(dx, dz); // distance to the second-nearest wall
  return m >= 1 ? 1 : clamp(0.3 + 0.7 * m, 0.3, 1);
}

function isOpposite(a: Wall, b: Wall): boolean {
  return (a === 'N' && b === 'S') || (a === 'S' && b === 'N') || (a === 'E' && b === 'W') || (a === 'W' && b === 'E');
}

export function computeFlow(room: Room, openings: Opening[], cellSize: number = 0.5): FlowResult {
  const used = openings.slice(0, MAX_OPENINGS);
  const cols = Math.max(1, Math.ceil(room.width / cellSize));
  const rows = Math.max(1, Math.ceil(room.depth / cellSize));
  const cells: Cell[] = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      cells.push({ i, j, x: (i + 0.5) * cellSize, z: (j + 0.5) * cellSize });
    }
  }
  if (used.length === 0) {
    return {
      paths: [], staleCells: cells, staleArea: cells.length * cellSize * cellSize,
      cellSize, crosses: false, verdict: '',
    };
  }

  const inlet = used[0];
  const outlet = used[used.length - 1];
  const p = clampPoint(room, openingPosition(room, inlet));
  const q = clampPoint(room, openingPosition(room, outlet));

  let raw: P[][];
  if (used.length === 1 || inlet.wall === outlet.wall) {
    raw = sameWallRibbons(room, inlet.wall, p, q, used.length === 1);
  } else if (isOpposite(inlet.wall, outlet.wall)) {
    raw = oppositeRibbons(room, p, q);
  } else {
    raw = adjacentRibbons(room, inlet.wall, outlet.wall, p, q);
  }

  const paths: FlowPoint[][] = raw.map(r =>
    densify(room, r).map(pt => ({ x: pt.x, z: pt.z, speed: speedAt(room, pt) })));

  const reach2 = REACH * REACH;
  const staleCells = cells.filter(c => {
    for (const path of paths) {
      for (const pt of path) {
        const dx = pt.x - c.x, dz = pt.z - c.z;
        if (dx * dx + dz * dz <= reach2) return false;
      }
    }
    return true;
  });

  const cx = room.width / 2, cz = room.depth / 2;
  const cr2 = CROSS_RADIUS * CROSS_RADIUS;
  let crosses = false;
  for (const path of paths) {
    for (const pt of path) {
      if ((pt.x - cx) * (pt.x - cx) + (pt.z - cz) * (pt.z - cz) <= cr2) { crosses = true; break; }
    }
    if (crosses) break;
  }

  return {
    paths, staleCells, staleArea: staleCells.length * cellSize * cellSize,
    cellSize, crosses, verdict: crosses ? VERDICT_CROSS : VERDICT_LOOP,
  };
}
