import { describe, it, expect } from 'vitest';
import { computeFlow, DEFAULT_ROOM, VERDICT_CROSS } from '../Assets/Scripts/FlowModel';

describe('flow model', () => {
  it('opposite walls cross the middle', () => {
    const r = computeFlow(DEFAULT_ROOM, [
      { wall: 'W', t: 0.5, kind: 'window' },
      { wall: 'E', t: 0.5, kind: 'door' },
    ]);
    expect(r.crosses).toBe(true);
    expect(r.verdict).toBe(VERDICT_CROSS);
  });

  it('same-wall openings loop within 1.5 m of that wall', () => {
    const r = computeFlow(DEFAULT_ROOM, [
      { wall: 'S', t: 0.2, kind: 'window' },
      { wall: 'S', t: 0.8, kind: 'door' },
    ]);
    for (const path of r.paths) for (const p of path) expect(p.z).toBeLessThanOrEqual(1.5);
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
