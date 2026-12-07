const fs = require('fs'); const path = require('path');
const audio = require('/Users/thar/.claude-fleet/profiles/5x-4/plugins/cache/ls-extensions/ls-clad/1.1.0/skills/build-sfx/tools');
const PROJECT_ASSETS_SFX = '/Users/thar/.workflow/scratch/contests/learn-ar-with-specs/airpath/Assets/GeneratedSFX';
fs.mkdirSync(PROJECT_ASSETS_SFX, { recursive: true });
const SR = audio.SAMPLE_RATE, p = audio.sfx_presets, fx = audio.mix_bus.applyFx;
function fitCh(b, dur, fade) { const n = Math.round(dur * SR); const o = new Float32Array(n); o.set(b.subarray(0, Math.min(n, b.length))); const f = Math.round(fade * SR); for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f; return o; }
function fit(b, dur, fade) { return b.left ? { left: fitCh(b.left, dur, fade), right: fitCh(b.right, dur, fade) } : fitCh(b, dur, fade); }
function write(name, buf, dur, fade) { audio.mix_bus.masterChain(buf, { normalize: 'peak', peakCeiling: 0.5 }); const out = fit(buf, dur, fade); audio.WavBuilder.write(out, path.join(PROJECT_ASSETS_SFX, name + '.wav')); }

// MarkerPlace: soft click + gentle pop, rolled off, short room
{ const c = p.uiClick({ character: 'soft', pitch: -3 }); const pop = p.uiPop({ pitch: -2 });
  const m = new Float32Array(Math.round(0.2 * SR)); audio.addInto(m, c, 0, 0.6); audio.addInto(m, pop, Math.round(0.004 * SR), 0.7);
  write('MarkerPlace', fx(m, { hpf: 120, lpf: 4500, reverb: { duration: 0.25, roomSize: 0.3, hfDamping: 0.6, wet: 0.12 } }), 0.2, 0.02); }

// FlowWhoosh: soft airy pink-noise whoosh, darkened
{ const w = p.whoosh({ duration: 0.75, size: 1.2, direction: 'by' });
  write('FlowWhoosh', fx(w, { hpf: 150, lpf: 5000, reverb: { duration: 0.4, roomSize: 0.4, hfDamping: 0.6, wet: 0.15 } }), 0.8, 0.08); }

// OffViewChime: quiet two-note chime (E5 -> A5 rising fourth), sine-heavy, warm
{ const out = new Float32Array(Math.round(0.6 * SR));
  const note = (midi, d) => { const f = 440 * Math.pow(2, (midi - 69) / 12);
    const a = audio.sine(f, d, 1), b = audio.sine(f * 2, d, 0.18), c = audio.sine(f * 3.01, d, 0.05);
    const m = audio.mix([a, b, c], [0.8, 0.15, 0.05]); audio.adsrExp(m, 0.006, 0.08, 0.35, d - 0.09, 3); audio.fadeOut(m, 0.01); return m; };
  audio.addInto(out, note(76, 0.32), 0, 0.7); audio.addInto(out, note(81, 0.34), Math.round(0.14 * SR), 0.65);
  write('OffViewChime', fx(out, { hpf: 200, lpf: 3500, reverb: { duration: 0.5, roomSize: 0.4, hfDamping: 0.7, wet: 0.18 } }), 0.5, 0.06); }
