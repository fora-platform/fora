// Tests for the v2.0 DBH model choice: the DBH library generated from the
// model-library workbook (src/dbhLibrary.js), FORA's own models (species.js)
// and the species mapping (src/dbhChoice.js). Run with `npm test`.

import { test } from "node:test";
import assert from "node:assert/strict";

import { DBH_MODELS } from "../src/dbhLibrary.js";
import {
  FORA_DBH, DBH_MODEL_BY_CODE, SPECIES_DBH, dbhChoice, dbhModelsFor, crownFor, evalDbh, dbhSpread, dominantHeight,
} from "../src/dbhChoice.js";
import { SP, SPECIES } from "../src/species.js";
import { biomassChoice } from "../src/modelChoice.js";

const rel = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test("DBH library: every model reproduces the workbook value at h 18 m", () => {
  assert.equal(DBH_MODELS.length, 31);
  for (const m of DBH_MODELS) rel(m.fn(18, m.testCd), m.test);
  assert.equal(new Set([...DBH_MODELS, ...FORA_DBH].map((m) => m.code)).size, DBH_MODELS.length + FORA_DBH.length);
});

test("DBH library: models agree with coefficients typed from the papers at other trees", () => {
  const sq = Math.sqrt;
  const cases = [
    // Jucker et al. 2017, Eq. 6 (global) and Table S4 (Palearctic, temperate mixed, gymnosperm)
    ["JUC-D6", (h, c) => 0.557 * (h * c) ** 0.809 * Math.exp(0.056 ** 2 / 2)],
    ["JUC-S4-21", (h, c) => 1.004 * (h * c) ** 0.73],
    // Kalliovirta & Tokola 2005, Table 4: sqrt(d mm) = a + b sqrt(h dm) + c sqrt(dcrm dm), plus VAR
    ["KT-9.3.1", (h, c) => ((-3.155 + 0.73 * sq(10 * h) + 1.323 * sq(10 * c)) ** 2 + 0.869) / 10],
    // Balenović et al. 2015: sqrt(DBH) = 2.225 + 0.377 CD + 0.099 H
    ["BAL-D3", (h, c) => (2.225 + 0.377 * c + 0.099 * h) ** 2],
    // Valbuena Rabadán et al. 2016: DBH = -25.381 + 7.1931 sqrt(H) + 14.5527 sqrt(DCl)
    ["VAL", (h, c) => -25.381 + 7.1931 * sq(h) + 14.5527 * sq(c)],
    // Gencal 2019 (MSc thesis), Eq. 4.10 h = 2.297 d^0.570 and Eq. 4.11 CD = 1.310 + 0.198 d, solved for d;
    // Sönmez & Gencal 2023, h = exp(3.026 - 8.438/d), solved for d
    ["GEN19-QCE-H", (h) => (h / 2.297) ** (1 / 0.570)],
    // fitted for FORA on the thesis raw data (1080 trees): d = -1.80157 + 1.81581 h
    ["GEN19-QCE-DH", (h) => -1.80157 + 1.81581 * h],
    ["GEN19-QCE-CD", (h, c) => (c - 1.310) / 0.198],
    ["SON23-QCE-H", (h) => 8.438 / (3.026 - Math.log(h))],
  ];
  for (const [code, f] of cases) {
    for (const [h, c] of [[9, 2.5], [18, 4], [24, 5.5], [28, 7]]) rel(DBH_MODEL_BY_CODE[code].fn(h, c), f(h, c), 1e-9);
  }
});

test("FORA's own DBH models are the species.js models, unchanged", () => {
  for (const m of FORA_DBH) {
    const s = SP.find((x) => x.id === m.legacyId);
    assert.ok(s, m.code);
    for (const [h, c] of [[8, 2], [15, 4], [22, 6]]) {
      const a = m.fn(h, c), b = s.fn(h, c);
      assert.ok(Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b)), m.code);
    }
  }
  assert.equal(FORA_DBH.length, SP.length);
});

test("mapping: every listed code exists in its scope; seven species, each with DBH and biomass models", () => {
  for (const [k, e] of Object.entries(SPECIES_DBH)) {
    for (const s of ["eu", "tr", "world"]) for (const c of e[s]) assert.equal(DBH_MODEL_BY_CODE[c]?.scope, s, `${k} ${c}`);
    if (e.rec) assert.ok(["eu", "tr", "world"].some((s) => e[s].includes(e.rec)), `${k} rec ${e.rec}`);
  }
  assert.equal(SPECIES.length, 7);
  for (const s of SPECIES) {
    assert.ok(dbhChoice(s.id)?.model, s.id);
    assert.ok(biomassChoice(s.id)?.model, s.id);
  }
});

test("mapping: default is Europe–Mediterranean, otherwise the world (Jucker Palearctic) model; Turkey oak: the Türkiye model", () => {
  const want = { ps: "VAL", ab: "JUC-S4-21", pb: "JUC-S4-24", pn: "BAL-D3", fo: "JUC-S4-20", pp: "JUC-S4-24", qc: "GEN19-QCE-DH" };
  for (const [sp, code] of Object.entries(want)) {
    const ch = dbhChoice(sp);
    assert.equal(ch.model.code, code, sp);
    assert.equal(ch.fallback, ch.model.scope === "world", sp);
    assert.equal(ch.recommended, true);
  }
});

test("mapping: the user's model is used; a code of another species is ignored", () => {
  assert.equal(dbhChoice("pb", "OZC14-PBR-IE").model.code, "OZC14-PBR-IE");
  assert.equal(dbhChoice("pb", "OZC14-PBR-IE").recommended, false);
  assert.equal(dbhChoice("ab", "GEN25-ABN").model.code, "GEN25-ABN");
  assert.equal(dbhChoice("ab", "BAL-D3").model.code, "JUC-S4-21");
  assert.deepEqual(dbhModelsFor("pb", "tr").map((m) => m.code), ["OZC14-PBR-ME", "OZC14-PBR-IE", "OZC14-PBR-LE"]);
  assert.deepEqual(dbhModelsFor("qc", "tr").map((m) => m.code), ["GEN19-QCE-DH", "GEN19-QCE-H", "GEN19-QCE-CD", "SON23-QCE-H"]);
  // a crown-only model ignores the height range; the S model gives nothing above its asymptote (20.6 m)
  const cdOnly = evalDbh(DBH_MODEL_BY_CODE["GEN19-QCE-CD"], { h: 30, cd: 6, cdBbox: 6 });
  assert.ok(cdOnly.value > 0 && cdOnly.oor === false);
  assert.equal(evalDbh(DBH_MODEL_BY_CODE["SON23-QCE-H"], { h: 22 }).value, null);
});

test("crown: each model gets the crown measure it was fitted with", () => {
  const t = { h: 18, cd: 4.4, cdBbox: 4, cdBboxMax: 4.6, cdConvex: 4.8, cdConcave: null, cpa: 12, cpaBbox: 12.5 };
  assert.equal(crownFor(DBH_MODEL_BY_CODE["JUC-D6"], t), 4);
  assert.equal(crownFor(DBH_MODEL_BY_CODE["KT-9.3.1"], t), 4.8);
  assert.equal(crownFor(DBH_MODEL_BY_CODE["KT-9.3.1"], { ...t, cdConvex: null }), 4.6);
  rel(crownFor(DBH_MODEL_BY_CODE["VAL"], t), 2 * Math.sqrt(12 / Math.PI));
  assert.equal(crownFor(DBH_MODEL_BY_CODE["GB-dbh2"], t), 12.5);
  assert.equal(crownFor(DBH_MODEL_BY_CODE["GEN25-PSY"], t), 4.4);
  assert.equal(crownFor(DBH_MODEL_BY_CODE["KT-9.1.1"], t), null);
});

test("evaluation: no DBH without a positive result; out-of-range trees are flagged", () => {
  const VAL = DBH_MODEL_BY_CODE["VAL"];
  assert.equal(evalDbh(VAL, { h: 2.5, cpa: 0.3, cd: 0.6, cdBbox: 0.6 }).value, null);   // negative for tiny trees
  assert.equal(evalDbh(VAL, { h: 18, cpa: null, cd: 4 }).value, null);                   // no crown area
  const KT = DBH_MODEL_BY_CODE["KT-9.3.1"];
  const tall = evalDbh(KT, { h: 30, cd: 5, cdBbox: 5, cdBboxMax: 5.5 });
  assert.ok(tall.value > 0);
  assert.equal(tall.oor, true);                                                         // height range 1.4–28.6 m
  assert.equal(evalDbh(KT, { h: 18, cd: 4, cdBbox: 4, cdBboxMax: 4.6 }).oor, false);
});

test("DBH model spread: mean DBH from every model listed for the species", () => {
  const trees = [{ h: 18, cd: 4, cdBbox: 4, cdBboxMax: 4.5, cpa: 12.5, cpaBbox: 12.5 }, { h: 12, cd: 3, cdBbox: 3, cdBboxMax: 3.3, cpa: 7, cpaBbox: 7 }];
  const s = dbhSpread(trees, "pb");
  assert.equal(s.rows.length, dbhModelsFor("pb").length);
  assert.ok(s.n >= 2 && s.min <= s.max);
  assert.equal(dbhSpread([], "pb"), null);
});

// The formula shown in the interface must be the formula FORA computes.
import { MODELS } from "../src/biomassLibrary.js";
const toJs = (f) => f
  .replace(/−/g, "-").replace(/·/g, "*").replace(/²/g, "**2").replace(/³/g, "**3").replace(/\^/g, "**")
  .replace(/√\(/g, "Math.sqrt(").replace(/√([A-Za-z]+)/g, "Math.sqrt($1)")
  .replace(/\bln\(/g, "Math.log(").replace(/\bexp\(/g, "Math.exp(").replace(/π/g, "Math.PI")
  .replace(/\[/g, "(").replace(/\]/g, ")").replace(/\b(CDmax|CDe|CA|CD)\b/g, "cd");
test("formulas shown in the interface reproduce every library model", () => {
  for (const m of MODELS) rel(new Function("d", "h", "cd", `return ${toJs(m.formula)}`)(25, 18, 4), m.test, 1e-6);
  for (const m of DBH_MODELS) rel(new Function("h", "cd", `return ${toJs(m.formula)}`)(18, m.testCd), m.test, 1e-6);
});

test("formulas of FORA's own DBH models match species.js", () => {
  for (const m of FORA_DBH) {
    assert.ok(m.formula, m.code);
    for (const [h, c] of [[10, 3], [16, 4.5], [21, 5.5]]) {
      const d = m.fn(h, c);
      if (!(d > 0)) continue;
      if (m.formula.startsWith("h = ")) {
        const [lhs, hdom] = m.formula.slice(4).split("; Hdom = ");
        const js = toJs(lhs).replace(/Hdom/g, "H0");
        const H0 = hdom ? Math.max(h + 1, 10) : 0;
        rel(new Function("d", "H0", `return ${js}`)(d, H0), h, 1e-6);
      } else {
        rel(new Function("h", "cd", `return ${toJs(m.formula)}`)(h, c), d);
      }
    }
  }
});

// ---------- decisions after the source check of 2026-12-08 ----------
test("stone pine: model m13 of Carus & Akguş 2018 (Çizelge 4), inverted exactly; data range 4.3–14.5 m", () => {
  const m = DBH_MODEL_BY_CODE["CAR18-PPI"];
  for (const [h, d] of [[4.0, 4.92], [4.5, 7.07], [8.4, 25.10], [12.0, 44.42]]) assert.ok(Math.abs(m.fn(h) - d) < 0.005, `${h} m: ${m.fn(h)}`);
  // forward check: h = 2.827273 + 0.242166 d − 0.000803 d², from the inverted value
  for (const h of [5, 9, 13]) { const d = m.fn(h); assert.ok(Math.abs(2.827273 + 0.242166 * d - 0.000803 * d * d - h) < 1e-9); }
  assert.ok(Number.isNaN(m.fn(2.0)));                     // below a = 2.83 m: no solution (m8 returned 2.7 cm)
  assert.deepEqual(m.h, [4.3, 14.5]);
  assert.equal(evalDbh(m, { h: 16 }).oor, true);
  assert.equal(evalDbh(m, { h: 9 }).oor, false);
});

test("Turkey oak: the Cimini & Salvati model is no longer offered; the Türkiye model is recommended", () => {
  assert.deepEqual(dbhModelsFor("qc", "eu"), []);
  assert.ok(!dbhModelsFor("qc").some((m) => m.code === "CIM11-QCE"));
  const ch = dbhChoice("qc");
  assert.equal(ch.model.code, "GEN19-QCE-DH");
  assert.equal(ch.fallback, false);
  assert.equal(dbhChoice("qc", "CIM11-QCE").model.code, "GEN19-QCE-DH");   // an old saved choice falls back to the recommended model
});

test("beech: Ercanlı 2015 needs the stand's dominant height and diameter; the curve passes through (Ddom, Hdom)", () => {
  const m = DBH_MODEL_BY_CODE["ERC15-FOR"], st = { hdom: 25, ddom: 40 };
  assert.ok(m.stand);
  assert.equal(evalDbh(m, { h: 20 }).value, null);                       // no stand values: no DBH
  assert.equal(evalDbh(m, { h: 20 }, { hdom: 25, ddom: null }).value, null); // no dominant diameter: no DBH
  assert.ok(Math.abs(evalDbh(m, { h: 25 }, st).value - 40) < 1e-9);        // a tree of dominant height gets the dominant diameter
  // forward check with the paper's fixed effects (Table 5): b0 = 1.659, b1 = 0.051
  const fwd = (d) => (1.3 ** 1.659 + (25 ** 1.659 - 1.3 ** 1.659) * (1 - Math.exp(-0.051 * d)) / (1 - Math.exp(-0.051 * 40))) ** (1 / 1.659);
  for (const h of [12, 18, 23]) { const d = evalDbh(m, { h }, st).value; assert.ok(Math.abs(fwd(d) - h) < 1e-9, `${h} m`); }
  assert.equal(evalDbh(m, { h: 28 }, st).value, null);                    // above the curve's asymptote: no result
  assert.deepEqual(m.h, [2.5, 30]);
  assert.equal(evalDbh(m, { h: 20 }, st).oor, false);
  assert.equal(evalDbh(m, { h: 20 }, { hdom: 25, ddom: 80 }).oor, true);  // dominant diameter outside the paper's 10–71 cm
  assert.equal(evalDbh(m, { h: 20 }, { hdom: 33, ddom: 40 }).oor, true);  // dominant height outside 5–30 m
});

test("dominant height: mean of the 100 tallest trees per ha (at least one)", () => {
  const trees = [30, 28, 26, 20, 10].map((h) => ({ h }));
  assert.deepEqual(dominantHeight(trees, 400), { value: 26, n: 4, areaHa: 0.04 });   // 0.04 ha: the 4 tallest
  assert.equal(dominantHeight(trees, 100).n, 1);                                      // at least one tree
  assert.equal(dominantHeight(trees, 1e6).n, 5);                                      // never more trees than detected
  assert.equal(dominantHeight([], 400), null);
});

test("model spread: DBH spread uses the stand values for models that need them", () => {
  const trees = [12, 16, 20, 24].map((h, i) => ({ id: i, h, cd: 4, cdBbox: 4 }));
  const without = dbhSpread(trees, "fo"), withSt = dbhSpread(trees, "fo", { hdom: 25, ddom: 40 });
  assert.equal(without.rows.find((r) => r.code === "ERC15-FOR").trees, 0);
  assert.equal(withSt.rows.find((r) => r.code === "ERC15-FOR").trees, 4);
});
