// pointColours.js — colour of every point, computed once per colour mode.
//
// The 2D view writes these colours straight into the canvas image, so panning
// and zooming no longer rebuild a colour string per point. The 3D view uses the
// same intensity scaling.

// Intensity: most sensors store 0–65535, some 0–255. The colour ramp runs from
// the 2nd to the 98th percentile of the file's own values, so a few very bright
// returns do not wash the cloud out and 16-bit values are not clipped at 255.
export function intensityRange(it) {
  const n = it ? it.length : 0;
  if (!n) return { lo: 0, hi: 1 };
  const step = Math.max(1, Math.floor(n / 100000));
  const s = [];
  for (let i = 0; i < n; i += step) s.push(it[i]);
  s.sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  let lo = q(0.02), hi = q(0.98);
  if (hi <= lo) { lo = s[0]; hi = s[s.length - 1]; }
  if (hi <= lo) hi = lo + 1;
  return { lo, hi };
}

export const intensityLevel = (v, r) => Math.min(1, Math.max(0, (v - r.lo) / (r.hi - r.lo)));

// colours: Uint8Array of r, g, b, flag per point (flag 1 = dimmed: a tree other
// than the selected one). colourOf(i) returns [r, g, b] in 0–255 for point i.
export function buildColours(n, colourOf, dimmed = null) {
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = colourOf(i), k = i * 4;
    out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2]; out[k + 3] = dimmed && dimmed(i) ? 1 : 0;
  }
  return out;
}

// Write points into an ImageData buffer. px, py: functions from point index to
// canvas pixel; size: square side in pixels; dimRGB / dimSize for dimmed points.
// dimKeep: the share of its own colour a dimmed point keeps over dimRGB, 0–1
// (0 paints it in dimRGB alone). With a share above 0 the other trees stay
// recognisable next to the selected one.
export function paintPoints(img, W, H, n, step, px, py, colours, size, dimRGB, dimSize, dimKeep = 0) {
  const d = img.data;
  const kq = Math.round(Math.min(1, Math.max(0, dimKeep)) * 256), iq = 256 - kq;
  for (let i = 0; i < n; i += step) {
    const x0 = Math.round(px(i)), y0 = Math.round(py(i));
    if (x0 < -5 || x0 > W + 5 || y0 < -5 || y0 > H + 5) continue;
    const k = i * 4, dim = colours[k + 3] === 1, s = dim ? dimSize : size;
    const r = dim ? (colours[k] * kq + dimRGB[0] * iq) >> 8 : colours[k];
    const g = dim ? (colours[k + 1] * kq + dimRGB[1] * iq) >> 8 : colours[k + 1];
    const b = dim ? (colours[k + 2] * kq + dimRGB[2] * iq) >> 8 : colours[k + 2];
    for (let dy = 0; dy < s; dy++) {
      const y = y0 + dy;
      if (y < 0 || y >= H) continue;
      let p = (y * W + Math.max(0, x0)) * 4;
      for (let dx = Math.max(0, -x0); dx < s && x0 + dx < W; dx++) {
        d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255; p += 4;
      }
    }
  }
}
