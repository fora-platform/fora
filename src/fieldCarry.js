// fieldCarry.js — keep field measurements when segmentation is re-run.
//
// H₂, CD₂ and DBH₂ are typed into the metrics table against FORA's tree IDs.
// A new segmentation gives new IDs, so each measured old tree is matched to the
// nearest new tree by crown centre (absolute X/Y), one to one, closest pairs
// first. A pair counts only if the centres are within maxDist metres
// (default: the larger of 1.5 m and half the old crown diameter).

export const FIELD_KEYS = ["hManual", "cdManual", "dbhManual"];
const has = (m) => FIELD_KEYS.some((k) => m[k] !== undefined && m[k] !== null && m[k] !== "");

export function carryFieldMeasurements(oldMet, newMet, opts = {}) {
  const measured = (oldMet || []).filter(has);
  if (!measured.length || !newMet?.length) return { met: newMet, carried: 0, lost: measured.length, pairs: [] };
  const lim = (o) => (opts.maxDist != null ? opts.maxDist : Math.max(1.5, (o.cd || 0) / 2));
  const cand = [];
  measured.forEach((o, i) => {
    const r = lim(o), r2 = r * r;
    newMet.forEach((t, j) => {
      const dx = t.cx - o.cx, dy = t.cy - o.cy, d2 = dx * dx + dy * dy;
      if (d2 <= r2) cand.push({ i, j, d2 });
    });
  });
  cand.sort((a, b) => a.d2 - b.d2);
  const usedO = new Set(), usedN = new Set(), pairs = [];
  for (const c of cand) {
    if (usedO.has(c.i) || usedN.has(c.j)) continue;
    usedO.add(c.i); usedN.add(c.j);
    pairs.push({ oldId: measured[c.i].id, newId: newMet[c.j].id, dist: Math.sqrt(c.d2) });
  }
  const byNew = new Map(pairs.map((p) => [p.newId, measured.find((m) => m.id === p.oldId)]));
  const met = newMet.map((t) => {
    const o = byNew.get(t.id);
    if (!o) return t;
    const add = {};
    FIELD_KEYS.forEach((k) => { if (o[k] !== undefined && o[k] !== "") add[k] = o[k]; });
    return { ...t, ...add };
  });
  return { met, carried: pairs.length, lost: measured.length - pairs.length, pairs };
}
