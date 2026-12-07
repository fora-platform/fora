// Tests for the v1.10 modules: coordinate system (crs.js), point colours and
// 2D painting (pointColours.js), carrying field measurements over a new
// segmentation (fieldCarry.js) and decimal-comma CSV (csvFormat.js).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { readCRS, parseWKT, epsgName, looksLikeDegrees, COMMON_CRS } from "../src/crs.js";
import { intensityRange, intensityLevel, buildColours, paintPoints } from "../src/pointColours.js";
import { carryFieldMeasurements } from "../src/fieldCarry.js";
import { toDecimalComma } from "../src/csvFormat.js";
import { getLasInfo } from "../src/lasInfo.js";

// ---------- a minimal LAS header with variable-length records ----------
function makeLas({ minor = 2, vlrs = [], evlrs = [] } = {}) {
  const hdr = minor >= 4 ? 375 : 227;
  const vlrBytes = vlrs.reduce((s, v) => s + 54 + v.data.length, 0);
  const evlrBytes = evlrs.reduce((s, v) => s + 60 + v.data.length, 0);
  const buf = new ArrayBuffer(hdr + vlrBytes + evlrBytes);
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  "LASF".split("").forEach((c, i) => dv.setUint8(i, c.charCodeAt(0)));
  dv.setUint8(24, 1); dv.setUint8(25, minor);
  dv.setUint16(94, hdr, true); dv.setUint32(96, hdr + vlrBytes, true); dv.setUint32(100, vlrs.length, true);
  dv.setUint8(104, 0); dv.setUint16(105, 20, true);
  const put = (o, s, n) => { for (let i = 0; i < n; i++) dv.setUint8(o + i, i < s.length ? s.charCodeAt(i) : 0); };
  let o = hdr;
  for (const v of vlrs) {
    put(o + 2, v.user, 16); dv.setUint16(o + 18, v.id, true); dv.setUint16(o + 20, v.data.length, true);
    u8.set(v.data, o + 54); o += 54 + v.data.length;
  }
  if (minor >= 4 && evlrs.length) {
    dv.setBigUint64(235, BigInt(o), true); dv.setUint32(243, evlrs.length, true);
    for (const v of evlrs) {
      put(o + 2, v.user, 16); dv.setUint16(o + 18, v.id, true); dv.setBigUint64(o + 20, BigInt(v.data.length), true);
      u8.set(v.data, o + 60); o += 60 + v.data.length;
    }
  }
  return buf;
}
const geoKeys = (...keys) => {
  const a = new Uint16Array(4 + keys.length * 4);
  a.set([1, 1, 0, keys.length]);
  keys.forEach(([id, val], k) => a.set([id, 0, 1, val], 4 + k * 4));
  return new Uint8Array(a.buffer);
};
const text = (s) => new TextEncoder().encode(s + "\0");
const WKT_TM33 = 'PROJCS["TUREF / TM33",GEOGCS["TUREF",DATUM["Turkish_National_Reference_Frame",SPHEROID["GRS 1980",6378137,298.257222101,AUTHORITY["EPSG","7019"]],AUTHORITY["EPSG","1057"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","5252"]],PROJECTION["Transverse_Mercator"],PARAMETER["central_meridian",33],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AUTHORITY["EPSG","5255"]]';

test("CRS: GeoKey directory (LAS 1.2), projected and geographic", () => {
  const p = readCRS(makeLas({ vlrs: [{ user: "LASF_Projection", id: 34735, data: geoKeys([1024, 1], [3072, 32635], [3076, 9001]) }] }));
  assert.deepEqual([p.epsg, p.kind, p.units, p.source, p.name], [32635, "projected", "metre", "GeoKeys", "WGS 84 / UTM zone 35N"]);
  const g = readCRS(makeLas({ vlrs: [{ user: "LASF_Projection", id: 34735, data: geoKeys([1024, 2], [2048, 4326]) }] }));
  assert.deepEqual([g.epsg, g.kind, g.units], [4326, "geographic", "degree"]);
  const ft = readCRS(makeLas({ vlrs: [{ user: "LASF_Projection", id: 34735, data: geoKeys([1024, 1], [3072, 32767], [3076, 9002]) }] }));
  assert.deepEqual([ft.epsg, ft.kind, ft.units], [null, "projected", "foot"]);   // user-defined CRS, feet
});

test("CRS: WKT record in a VLR and in an extended record (LAS 1.4)", () => {
  const v = readCRS(makeLas({ minor: 4, vlrs: [{ user: "LASF_Projection", id: 2112, data: text(WKT_TM33) }] }));
  assert.deepEqual([v.epsg, v.name, v.kind, v.units, v.source], [5255, "TUREF / TM33", "projected", "metre", "WKT"]);
  const e = readCRS(makeLas({ minor: 4, evlrs: [{ user: "LASF_Projection", id: 2112, data: text(WKT_TM33) }] }));
  assert.equal(e.epsg, 5255);
  // WKT is preferred over GeoKeys when both are present
  const both = readCRS(makeLas({ vlrs: [{ user: "LASF_Projection", id: 34735, data: geoKeys([3072, 32636]) }, { user: "LASF_Projection", id: 2112, data: text(WKT_TM33) }] }));
  assert.equal(both.epsg, 5255);
  assert.equal(parseWKT('GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],AUTHORITY["EPSG","4326"]]').kind, "geographic");
  assert.equal(parseWKT('PROJCRS["WGS 84 / UTM zone 36N",BASEGEOGCRS["WGS 84",ID["EPSG",4326]],ID["EPSG",32636]]').epsg, 32636);
});

test("CRS: files without a coordinate system, other records and broken input", () => {
  assert.equal(readCRS(makeLas({ vlrs: [{ user: "Other", id: 1, data: new Uint8Array(10) }] })), null);
  assert.equal(readCRS(new ArrayBuffer(10)), null);
  for (const f of ["test_fmt0.las", "test_fmt1.laz", "test_fmt7.laz"]) {
    const b = readFileSync(new URL(`../test_data/${f}`, import.meta.url));
    readCRS(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));   // must not throw
  }
});

test("CRS: names of the codes offered for Türkiye and Europe", () => {
  assert.equal(epsgName(5253), "TUREF / TM27");
  assert.equal(epsgName(5254), "TUREF / TM30");
  assert.equal(epsgName(5255), "TUREF / TM33");
  assert.equal(epsgName(5259), "TUREF / TM45");
  assert.equal(epsgName(23036), "ED50 / UTM zone 36N");
  assert.equal(epsgName(25835), "ETRS89 / UTM zone 35N");
  assert.equal(epsgName(32737), "WGS 84 / UTM zone 37S");
  assert.equal(epsgName(1234), null);
  assert.ok(COMMON_CRS.every((c) => c.name));
  assert.equal(getLasInfo({ x: new Float32Array([0, 10]), y: new Float32Array([0, 10]), z: new Float32Array([0, 5]) }, { epsg: 5255 }).epsgName, "TUREF / TM33");
});

test("CRS: coordinates in degrees are recognised", () => {
  const deg = { minX: 29.01, maxX: 29.012, minY: 40.18, maxY: 40.181, widthM: 0.002, heightM: 0.001, elevRange: 35 };
  const utm = { minX: 652000, maxX: 652300, minY: 4450000, maxY: 4450200, widthM: 300, heightM: 200, elevRange: 35 };
  assert.equal(looksLikeDegrees(deg), true);
  assert.equal(looksLikeDegrees(utm), false);
  assert.equal(looksLikeDegrees(utm, { kind: "geographic" }), true);
  // a small local cloud with coordinates near zero but a large extent is not degrees
  assert.equal(looksLikeDegrees({ minX: 0, maxX: 120, minY: 0, maxY: 80, widthM: 120, heightM: 80, elevRange: 30 }), false);
});

// ---------- colours and painting ----------
test("intensity: colour ramp follows the file's own range (8- and 16-bit)", () => {
  const i16 = Uint16Array.from({ length: 1000 }, (_, k) => k * 60);          // 0 … 59940
  const r = intensityRange(i16);
  assert.ok(r.hi > 255 && r.lo < r.hi);
  assert.equal(intensityLevel(0, r), 0);
  assert.equal(intensityLevel(65535, r), 1);
  const i8 = Uint16Array.from({ length: 500 }, (_, k) => k % 200);
  const r8 = intensityRange(i8);
  assert.ok(r8.hi <= 200);
  assert.deepEqual(intensityRange(new Uint16Array(50).fill(7)), { lo: 7, hi: 8 });
});

test("2D painting: points become squares of their colour; dimmed points are smaller and grey", () => {
  const W = 10, H = 10, img = { data: new Uint8ClampedArray(W * H * 4) };
  const xs = [2, 7], ys = [3, 6];
  const cols = buildColours(2, (i) => (i ? [0, 0, 255] : [255, 0, 0]), (i) => i === 1);
  paintPoints(img, W, H, 2, 1, (i) => xs[i], (i) => ys[i], cols, 2, [9, 9, 9], 1);
  const px = (x, y) => Array.from(img.data.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
  assert.deepEqual(px(2, 3), [255, 0, 0, 255]);
  assert.deepEqual(px(3, 4), [255, 0, 0, 255]);
  assert.deepEqual(px(7, 6), [9, 9, 9, 255]);
  assert.deepEqual(px(8, 7), [0, 0, 0, 0]);       // dimmed point drawn 1 px
  // points off the canvas are skipped without writing out of bounds
  paintPoints(img, W, H, 1, 1, () => -3, () => 12, cols, 3, [0, 0, 0], 1);
  assert.equal(img.data.length, W * H * 4);
});

// ---------- field measurements ----------
test("field measurements follow the nearest new tree, one to one", () => {
  const old = [
    { id: 1, cx: 100, cy: 200, cd: 4, hManual: "18.5", dbhManual: "31" },
    { id: 2, cx: 106, cy: 200, cd: 4, cdManual: "5.2" },
    { id: 3, cx: 150, cy: 250, cd: 4, hManual: "12" },                 // no new tree nearby
    { id: 4, cx: 120, cy: 220, cd: 4 },                                // nothing measured
  ];
  const fresh = [{ id: 11, cx: 100.6, cy: 200.3 }, { id: 12, cx: 105.2, cy: 199.5 }, { id: 13, cx: 120, cy: 220 }];
  const r = carryFieldMeasurements(old, fresh);
  assert.equal(r.carried, 2);
  assert.equal(r.lost, 1);
  assert.deepEqual([r.met[0].hManual, r.met[0].dbhManual, r.met[1].cdManual], ["18.5", "31", "5.2"]);
  assert.equal(r.met[2].hManual, undefined);
  // two measured trees competing for one new tree: the closer one wins
  const r2 = carryFieldMeasurements([{ id: 1, cx: 0, cy: 0, hManual: "10" }, { id: 2, cx: 1, cy: 0, hManual: "20" }], [{ id: 9, cx: 0.8, cy: 0 }]);
  assert.equal(r2.met[0].hManual, "20");
  assert.equal(r2.lost, 1);
  assert.equal(carryFieldMeasurements(null, fresh).met, fresh);
});

// ---------- CSV ----------
test("decimal-comma CSV: numbers get a comma, fields a semicolon, text stays", () => {
  const src = "﻿ID,H_auto,Species\n1,18.25,Calabrian pine (P. brutia)\n2,-3.5,\n\nCARBON_ESTIMATE\nagb_source,Sönmez et al. 2016 (Pinus brutia)\nnote,\"a, b; c\"\nx,1e-3";
  const out = toDecimalComma(src);
  assert.ok(out.startsWith("﻿"));
  const lines = out.slice(1).split("\n");
  assert.equal(lines[0], "ID;H_auto;Species");
  assert.equal(lines[1], "1;18,25;Calabrian pine (P. brutia)");
  assert.equal(lines[2], "2;-3,5;");
  assert.equal(lines[3], "");
  assert.equal(lines[5], "agb_source;Sönmez et al. 2016 (Pinus brutia)");
  assert.equal(lines[6], 'note;"a, b; c"');
  assert.equal(lines[7], "x;1e-3");
});

// ---------- start page scene and sample data (v1.11) ----------
test("sample data: scene file matches its description; every labelled tree has a field DBH", async () => {
  const { statSync } = await import("node:fs");
  const meta = JSON.parse(readFileSync(new URL("../public/sample/hero.json", import.meta.url), "utf8"));
  assert.equal(statSync(new URL("../public/sample/hero.pts", import.meta.url)).size, meta.n * 7);   // int16 x,y,z + uint8 tree
  assert.equal(meta.epsg, 25833);
  assert.ok(meta.trees.length >= 10);
  for (const t of meta.trees) {
    assert.ok(t.h > 5 && t.h <= meta.maxH && t.cd > 1 && t.dbh > 5, `tree ${t.id}`);
    assert.ok(Math.abs(t.e - meta.e0 - t.x) < 0.02 && Math.abs(t.n - meta.n0 - t.y) < 0.02);
  }
  const b = readFileSync(new URL("../public/sample/fora_sample_CULS_plot2.laz", import.meta.url));
  const crs = readCRS(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  assert.deepEqual([crs.epsg, crs.units], [25833, "metre"]);
});
