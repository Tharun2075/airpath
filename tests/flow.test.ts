import { describe, it, expect } from 'vitest';
import { computeFlow, DEFAULT_ROOM, VERDICT_CROSS, FAN_STRANDS, RIBBON_LOW_CM, ribbonProfile, stateLabel } from '../Assets/Scripts/FlowModel';

describe('flow model', () => {
  it('opposite walls cross the middle', () => {
    const r = computeFlow(DEFAULT_ROOM, [
      { wall: 'W', t: 0.5, kind: 'window' },
      { wall: 'E', t: 0.5, kind: 'door' },
    ]);
    expect(r.crosses).toBe(true);
    expect(r.verdict).toBe(VERDICT_CROSS);
  });

  it('same-wall openings loop in the front third, as far as one window does', () => {
    const r = computeFlow(DEFAULT_ROOM, [
      { wall: 'S', t: 0.2, kind: 'window' },
      { wall: 'S', t: 0.8, kind: 'door' },
    ]);
    const one = computeFlow(DEFAULT_ROOM, [{ wall: 'S', t: 0.2, kind: 'window' }]);
    const reach = (ps: { z: number }[][]) => Math.max(...ps.flat().map((p) => p.z));
    for (const path of r.paths) for (const p of path) expect(p.z).toBeLessThanOrEqual(DEFAULT_ROOM.depth / 3 + 1e-9);
    expect(reach(r.paths)).toBeCloseTo(reach(one.paths), 2);
    expect(r.crosses).toBe(false);
  });

  it('one opening gives stale area > 0', () => {
    const r = computeFlow(DEFAULT_ROOM, [{ wall: 'S', t: 0.5, kind: 'window' }]);
    expect(r.staleArea).toBeGreaterThan(0);
  });

  it('two opposite openings give less stale area than one', () => {
    const one = computeFlow(DEFAULT_ROOM, [{ wall: 'S', t: 0.5, kind: 'window' }]);
    const two = computeFlow(DEFAULT_ROOM, [
      { wall: 'S', t: 0.5, kind: 'window' },
      { wall: 'N', t: 0.5, kind: 'door' },
    ]);
    expect(two.staleArea).toBeLessThan(one.staleArea);
  });
});

describe('room layout spots', () => {
  it('front window + back door (the flip) gives crosses=true', async () => {
    const { SPOTS } = await import('../Assets/Scripts/AirpathSceneContracts');
    const win = SPOTS.find(s => s.id === 'N_WIN')!.opening;
    const door = SPOTS.find(s => s.id === 'E_DOOR')!.opening;
    expect(win.wall).toBe('S');
    expect(door.wall).toBe('N');
    const r = computeFlow(DEFAULT_ROOM, [win, door]);
    expect(r.crosses).toBe(true);
    expect(r.verdict).toBe(VERDICT_CROSS);
    const one = computeFlow(DEFAULT_ROOM, [win]);
    expect(r.staleArea).toBeLessThan(one.staleArea);
  });
});

describe('window + door fan', () => {
  const win = { wall: 'S' as const, t: 1.5 / 7, kind: 'window' as const };
  const door = { wall: 'N' as const, t: 5.35 / 7, kind: 'door' as const };
  const r = computeFlow(DEFAULT_ROOM, [win, door]);

  it('draws 3-5 strands that spread across the room width', () => {
    expect(r.paths.length).toBe(FAN_STRANDS);
    expect(r.paths.length).toBeGreaterThanOrEqual(3);
    expect(r.paths.length).toBeLessThanOrEqual(5);
    const mids = r.paths.map(p => p[Math.floor(p.length / 2)].x);
    expect(Math.max(...mids) - Math.min(...mids)).toBeGreaterThan(DEFAULT_ROOM.width * 0.5);
    for (const p of r.paths) for (const q of p) {
      expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x).toBeLessThanOrEqual(DEFAULT_ROOM.width);
      expect(q.z).toBeGreaterThanOrEqual(0); expect(q.z).toBeLessThanOrEqual(DEFAULT_ROOM.depth);
    }
  });

  it('strand body stays at desk height and ends at the openings', () => {
    const ys = ribbonProfile(49, 115, 100);
    expect(ys[0]).toBe(115);
    expect(ys[48]).toBe(100);
    const body = ys.slice(8, 41);
    expect(Math.max(...body)).toBeLessThanOrEqual(RIBBON_LOW_CM);
    expect(RIBBON_LOW_CM).toBeLessThanOrEqual(80); // just over the 75 cm desks, under the 120 cm walls
  });
});

describe('state chip label', () => {
  it('names the three takes', () => {
    const win = { wall: 'S' as const, t: 0.2, kind: 'window' as const };
    expect(stateLabel([win])).toBe('WINDOW ONLY');
    expect(stateLabel([win, { wall: 'N' as const, t: 0.8, kind: 'door' as const }])).toBe('WINDOW + DOOR');
    expect(stateLabel([win, { ...win, t: 0.7 }])).toBe('SAME-WALL WINDOWS');
    expect(stateLabel([win, { ...win, wall: 'E' as const }])).toBe('TWO WINDOWS');
    expect(stateLabel([])).toBe('');
  });
});

describe('window-only loop', () => {
  it('stays in the front third and starts and ends at the window', () => {
    const win = { wall: 'S' as const, t: 1.5 / 7, kind: 'window' as const };
    const r = computeFlow(DEFAULT_ROOM, [win]);
    expect(r.paths.length).toBeGreaterThan(0);
    for (const path of r.paths) {
      for (const p of path) expect(p.z).toBeLessThanOrEqual(DEFAULT_ROOM.depth / 3 + 1e-9);
      expect(Math.abs(path[0].x - 1.5)).toBeLessThan(0.05);
      expect(Math.abs(path[path.length - 1].x - 1.5)).toBeLessThan(0.05);
      for (const p of path) expect(Math.abs(p.x - 5.3)).toBeGreaterThan(2);
    }
  });
});
