// Palette.ts - Airpath colours, light tones only (the Specs display is additive; black is invisible).
// Every value comes from BRAND.lock (repo root), dark-mode / chart tokens, which are the light hues:
//   ribbon     = BRAND.lock dark.accent    #9FD8F0 (also chart[0])  pale sky blue
//   ribbonFlip = BRAND.lock dark.success   #9CE8C4 (also chart[1])  mint
//   stale      = BRAND.lock chart[2]       #B8B0A6                  warm grey, alpha 0.25
//   label      = BRAND.lock dark.ink       #F3F7F8                  near white
//   accent     = BRAND.lock dark.highlight #F2B77A                  warm amber

export interface Colour { r: number; g: number; b: number; a: number }

function hex(h: string, a: number = 1): Colour {
  const n = parseInt(h.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a };
}

export const Palette = {
  ribbon: hex('#9FD8F0'),
  ribbonFlip: hex('#9CE8C4'),
  stale: hex('#B8B0A6', 0.25),
  label: hex('#F3F7F8'),
  accent: hex('#F2B77A'),
};
