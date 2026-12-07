// Palette.ts - Airpath colours, light tones only (the Specs display is additive; black is invisible).
// Every value comes from BRAND.lock (repo root), dark-mode / chart tokens, which are the light hues:
//   ribbon     = BRAND.lock dark.accent    #9FD8F0 (also chart[0])  pale sky blue
//   ribbonFlip = BRAND.lock dark.success   #9CE8C4 (also chart[1])  mint
//   stale      = BRAND.lock chart[2]       #B8B0A6                  warm grey, opaque (must read against the floor)
//   label      = BRAND.lock dark.ink       #F3F7F8                  near white
//   accent     = BRAND.lock dark.highlight #F2B77A                  warm amber
//   desk       = BRAND.lock dark.line      #5C6B72                  calm slate (ClassDesk material)
//   floor      = BRAND.lock light.tint     #E2F0F5                  pale cool floor (ClassFloor, ClassBackRow)
//   chipSurface= BRAND.lock dark.surface   #172026                  state chip background
//   chipInk    = BRAND.lock dark.ink       #F3F7F8                  state chip text

export interface Colour { r: number; g: number; b: number; a: number }

function hex(h: string, a: number = 1): Colour {
  const n = parseInt(h.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a };
}

export const Palette = {
  ribbon: hex('#9FD8F0'),
  ribbonFlip: hex('#9CE8C4'),
  stale: hex('#B8B0A6'),
  label: hex('#F3F7F8'),
  accent: hex('#F2B77A'),
  desk: hex('#5C6B72'),
  floor: hex('#E2F0F5'),
  chipSurface: hex('#172026'),
  chipInk: hex('#F3F7F8'),
};
