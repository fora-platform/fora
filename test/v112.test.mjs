// Tests for v1.12, run with `npm test`. The palette has its own file, theme.test.mjs.

import { test } from "node:test";
import assert from "node:assert/strict";

import { buildColours, paintPoints } from "../src/pointColours.js";
import { REPORT_MARK, buildInventoryPDF } from "../src/inventoryReport.js";

// When a tree is selected, the other trees are dimmed. Since v1.12 they keep a
// share of their own colour, so that their crowns can still be told apart and
// clicked on the map.
test("2D painting: a dimmed point keeps the stated share of its own colour", () => {
  const W = 6, H = 6;
  const cols = buildColours(2, (i) => (i ? [200, 100, 0] : [255, 0, 0]), (i) => i === 1);
  const paint = (keep) => {
    const img = { data: new Uint8ClampedArray(W * H * 4) };
    paintPoints(img, W, H, 2, 1, (i) => (i ? 4 : 1), (i) => (i ? 4 : 1), cols, 1, [20, 40, 60], 1, keep);
    return (x, y) => Array.from(img.data.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
  };

  const px = paint(0.3);
  assert.deepEqual(px(1, 1), [255, 0, 0, 255], "a point that is not dimmed keeps its colour");
  const kq = Math.round(0.3 * 256), iq = 256 - kq;
  assert.deepEqual(px(4, 4), [(200 * kq + 20 * iq) >> 8, (100 * kq + 40 * iq) >> 8, (0 * kq + 60 * iq) >> 8, 255]);
  // the mix lies between the dim colour and the point's own colour, channel by channel
  const [r, g, b] = px(4, 4);
  assert.ok(r > 20 && r < 200 && g > 40 && g < 100 && b > 0 && b < 60);

  // without a share (the default) the dimmed point is painted in the dim colour alone, as before v1.12
  assert.deepEqual(paint(undefined)(4, 4), [20, 40, 60, 255]);
  assert.deepEqual(paint(0)(4, 4), [20, 40, 60, 255]);
  // a share of 1 leaves the colour unchanged; values outside 0–1 are clamped
  assert.deepEqual(paint(1)(4, 4), [200, 100, 0, 255]);
  assert.deepEqual(paint(7)(4, 4), [200, 100, 0, 255]);
  assert.deepEqual(paint(-1)(4, 4), [20, 40, 60, 255]);
});

// The PDF report carries the logo of the site. The rings are drawn from curve
// segments given relative to the point before; a wrong number would leave a
// ring open or send it out of the logo's box.
test("PDF report: the rings of the mark are closed and stay inside the logo's box", async () => {
  assert.equal(REPORT_MARK.rings.length, 3);
  for (const ring of REPORT_MARK.rings) {
    let [x, y] = ring.start;
    for (const seg of ring.segs) {
      assert.equal(seg.length, 6, "each segment is one cubic curve");
      for (const [px, py] of [[x + seg[0], y + seg[1]], [x + seg[2], y + seg[3]], [x + seg[4], y + seg[5]]]) {
        assert.ok(px >= 0 && px <= REPORT_MARK.box && py >= 0 && py <= REPORT_MARK.box, "control and end points inside the box");
      }
      x += seg[4]; y += seg[5];
    }
    assert.ok(Math.abs(x - ring.start[0]) < 1e-9 && Math.abs(y - ring.start[1]) < 1e-9, "the ring returns to its start");
  }
  // the rings are nested: each starts lower than the one outside it (the logo is drawn from the top of each ring)
  const tops = REPORT_MARK.rings.map((r) => r.start[1]);
  assert.ok(tops[0] < tops[1] && tops[1] < tops[2]);
  // the tree-top point lies inside the innermost ring's start level and the box
  assert.ok(REPORT_MARK.dot.c[1] > tops[2] && REPORT_MARK.dot.r > 0);

  // the report still builds with the mark in its header
  const { jsPDF } = await import("jspdf");
  const trees = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, h: 18 + i, cd: 4 + i / 4, cpa: 12 + i, dbhModel: 22 + i, cx: 0, cy: 0 }));
  const doc = buildInventoryPDF(trees, { projectName: "mark test" }, jsPDF);
  assert.equal(doc.getNumberOfPages(), 1);
});
