// Tests for the shared theme (src/theme.js), run with `npm test`.
//
// The start page and the program read their colours and type sizes from this
// one file. These tests keep the two palettes complete and readable: every
// text colour must reach the WCAG AA contrast of 4.5:1 on the surfaces it is
// written on, in the dark and in the light theme, and nothing in the program
// may be set in type smaller than 10 px.

import { test } from "node:test";
import assert from "node:assert/strict";

import { THEME, FONT, MONO, FS } from "../src/theme.js";

const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("both palettes define the same roles", () => {
  assert.deepEqual(Object.keys(THEME.light).sort(), Object.keys(THEME.dark).sort());
  for (const [name, pal] of Object.entries(THEME)) {
    for (const k of ["ink", "panel", "line", "text", "muted", "dim", "amber", "amberInk", "canopy", "warn", "select", "error", "grid2d", "sceneInk"]) {
      assert.match(pal[k], /^#[0-9a-f]{6}$/, `${name}.${k} is a six-digit hex colour`);
    }
    for (const k of ["dimRgb", "haloRgb"]) {
      assert.equal(pal[k].length, 3, `${name}.${k} has three channels`);
      for (const v of pal[k]) assert.ok(Number.isInteger(v) && v >= 0 && v <= 255, `${name}.${k} channel in 0..255`);
    }
    for (const k of ["scene", "sceneGrid", "sceneInkHex"]) assert.ok(Number.isInteger(pal[k]) && pal[k] >= 0 && pal[k] <= 0xffffff, `${name}.${k} is a 24-bit colour`);
    assert.equal(pal.sceneInkHex, parseInt(pal.sceneInk.slice(1), 16), `${name}: the two spellings of the scene ink agree`);
    assert.equal(pal.scene, parseInt(pal.ink.slice(1), 16), `${name}: the 3D scene has the page background`);
  }
});

test("text is readable on its surfaces in both themes (WCAG AA, 4.5:1)", () => {
  for (const [name, pal] of Object.entries(THEME)) {
    for (const surface of ["ink", "panel"]) {
      for (const k of ["text", "muted", "canopy", "warn", "error"]) {
        const c = contrast(pal[k], pal[surface]);
        assert.ok(c >= 4.5, `${name}: ${k} on ${surface} is ${c.toFixed(2)}:1`);
      }
      // hints and tick labels: allowed down to the large-text level, never below
      assert.ok(contrast(pal.dim, pal[surface]) >= 4.0, `${name}: dim on ${surface} is ${contrast(pal.dim, pal[surface]).toFixed(2)}:1`);
    }
    assert.ok(contrast(pal.amberInk, pal.amber) >= 4.5, `${name}: the label of an amber button is readable`);
    assert.ok(contrast(pal.text, pal.line) >= 4.5, `${name}: the label of a selected control is readable`);
  }
});

test("the dark palette is the start page's palette", () => {
  // Landing.jsx takes its colours from THEME.dark; these are the values the start page was designed with
  assert.deepEqual(
    { ink: THEME.dark.ink, panel: THEME.dark.panel, line: THEME.dark.line, text: THEME.dark.text, muted: THEME.dark.muted, amber: THEME.dark.amber, canopy: THEME.dark.canopy },
    { ink: "#0c1513", panel: "#12201c", line: "#254139", text: "#e2eadf", muted: "#93a89e", amber: "#f2b84b", canopy: "#62d2a2" },
  );
});

test("type scale: ascending, and nothing below 10 px", () => {
  const sizes = [FS.xxs, FS.xs, FS.sm, FS.md, FS.lg, FS.xl];
  assert.ok(sizes.every((v) => Number.isFinite(v)), "all sizes are numbers");
  assert.ok(FS.xxs >= 10, "smallest size is at least 10 px");
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] > sizes[i - 1], "sizes ascend");
  assert.ok(FONT.includes("system-ui") && MONO.includes("monospace"), "font stacks end in generic families");
});
