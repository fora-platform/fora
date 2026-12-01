// crs.js — coordinate reference system of a LAS/LAZ file, and checks on it.
//
// readCRS(buf) reads the variable-length records of the file header:
//   - GeoKeyDirectoryTag (LASF_Projection, record 34735), used by LAS 1.0–1.3
//     and allowed in 1.4: EPSG code of the projected or geographic CRS and the
//     horizontal units;
//   - OGC WKT (LASF_Projection, record 2112), required by LAS 1.4 point
//     formats 6–10; also searched in the extended records at the end of 1.4
//     files.
// LAZ files have the same header and records, so the original file is read.
//
// looksLikeDegrees(info) flags clouds whose X/Y are latitude/longitude while Z
// is in metres (common in photogrammetry exports): distances, areas and
// segmentation in FORA need a projected CRS in metres.

const str = (dv, o, n) => {
  let s = "";
  for (let i = 0; i < n; i++) { const c = dv.getUint8(o + i); if (!c) break; s += String.fromCharCode(c); }
  return s;
};

// Names for the codes FORA shows; others appear as "EPSG:<code>".
export function epsgName(code) {
  const c = Number(code);
  if (!Number.isInteger(c)) return null;
  if (c >= 32601 && c <= 32660) return `WGS 84 / UTM zone ${c - 32600}N`;
  if (c >= 32701 && c <= 32760) return `WGS 84 / UTM zone ${c - 32700}S`;
  if (c >= 25828 && c <= 25838) return `ETRS89 / UTM zone ${c - 25800}N`;
  if (c >= 23028 && c <= 23038) return `ED50 / UTM zone ${c - 23000}N`;
  if (c >= 5253 && c <= 5259) return `TUREF / TM${27 + 3 * (c - 5253)}`;
  return ({
    4326: "WGS 84 (latitude/longitude)", 4979: "WGS 84 (latitude/longitude, 3D)",
    4258: "ETRS89 (latitude/longitude)", 4230: "ED50 (latitude/longitude)", 5252: "TUREF (latitude/longitude)",
    3067: "ETRS89 / TM35FIN (Finland)", 3035: "ETRS89 / LAEA Europe", 2154: "RGF93 / Lambert-93 (France)",
  })[c] || null;
}

export const GEOGRAPHIC_EPSG = new Set([4326, 4979, 4258, 4937, 4230, 5252]);

// Common choices when the file carries no CRS (Türkiye and Europe).
export const COMMON_CRS = [
  ...[5253, 5254, 5255, 5256, 5257, 5258, 5259],
  ...[32635, 32636, 32637, 32638],
  ...[23035, 23036, 23037, 23038],
  ...[25832, 25833, 25834, 25835],
].map((code) => ({ code, name: epsgName(code) }));

// The block that starts at index i (keyword followed by [ ... ]), brackets matched.
function block(s, i) {
  const open = s.indexOf("[", i);
  if (open < 0) return null;
  let depth = 0;
  for (let k = open; k < s.length; k++) {
    const ch = s[k];
    if (ch === "[" || ch === "(") depth++;
    else if (ch === "]" || ch === ")") { depth--; if (depth === 0) return s.slice(i, k + 1); }
  }
  return null;
}

export function parseWKT(wkt) {
  const s = String(wkt || "").trim();
  if (!s) return null;
  const pi = s.search(/\b(PROJCS|PROJCRS)\[/);
  const gi = s.search(/\b(GEOGCS|GEOGCRS|GEODCRS)\[/);
  const root = pi >= 0 ? block(s, pi) : gi >= 0 ? block(s, gi) : null;
  if (!root) return null;
  const name = (root.match(/^[A-Z]+\["([^"]+)"/) || [])[1] || null;
  // the root's own authority is the last one inside its block
  const ids = [...root.matchAll(/(?:AUTHORITY|ID)\["EPSG",\s*"?(\d+)"?\]/g)];
  const epsg = ids.length ? Number(ids[ids.length - 1][1]) : null;
  const kind = pi >= 0 ? "projected" : "geographic";
  const units = pi >= 0 ? (/UNIT\["(US survey foot|foot|ft|Foot_US|foot_survey_us)/i.test(root.slice(root.lastIndexOf("UNIT["))) ? "foot" : "metre") : "degree";
  return { name, epsg, kind, units };
}

function parseGeoKeys(dv, off, len) {
  if (len < 8) return null;
  const n = dv.getUint16(off + 6, true);
  const keys = {};
  for (let k = 0; k < n && 8 + 8 * k + 8 <= len; k++) {
    const p = off + 8 + 8 * k;
    const id = dv.getUint16(p, true), loc = dv.getUint16(p + 2, true), val = dv.getUint16(p + 6, true);
    if (loc === 0) keys[id] = val;
  }
  const model = keys[1024];                       // 1 projected, 2 geographic, 3 geocentric
  const proj = keys[3072], geog = keys[2048];
  const ok = (c) => c > 0 && c < 32767;           // 32767 = user-defined
  const epsg = ok(proj) ? proj : ok(geog) && model !== 1 ? geog : null;
  const kind = ok(proj) || model === 1 ? "projected" : ok(geog) || model === 2 ? "geographic" : null;
  const u = keys[3076];
  const units = kind === "geographic" ? "degree" : u === 9002 || u === 9003 ? "foot" : u === 9001 || u == null ? "metre" : `unit ${u}`;
  if (!epsg && !kind) return null;
  return { epsg, kind, units };
}

export function readCRS(buf) {
  try {
    const dv = new DataView(buf);
    if (str(dv, 0, 4) !== "LASF") return null;
    const minor = dv.getUint8(25), hdr = dv.getUint16(94, true), nV = dv.getUint32(100, true);
    const recs = [];
    let o = hdr;
    for (let i = 0; i < nV && o + 54 <= buf.byteLength; i++) {
      const len = dv.getUint16(o + 20, true);
      recs.push({ user: str(dv, o + 2, 16), id: dv.getUint16(o + 18, true), off: o + 54, len });
      o += 54 + len;
    }
    if (minor >= 4 && hdr >= 375) {
      let eo = Number(dv.getBigUint64(235, true));
      const nE = dv.getUint32(243, true);
      for (let i = 0; i < nE && eo > 0 && eo + 60 <= buf.byteLength; i++) {
        const len = Number(dv.getBigUint64(eo + 20, true));
        recs.push({ user: str(dv, eo + 2, 16), id: dv.getUint16(eo + 18, true), off: eo + 60, len });
        eo += 60 + len;
      }
    }
    const proj = recs.filter((r) => r.user === "LASF_Projection" && r.off + r.len <= buf.byteLength);
    const w = proj.find((r) => r.id === 2112);
    if (w) {
      const text = new TextDecoder().decode(new Uint8Array(buf, w.off, w.len)).replace(/\0+$/, "");
      const p = parseWKT(text);
      if (p) return { ...p, name: p.name || epsgName(p.epsg), source: "WKT" };
    }
    const g = proj.find((r) => r.id === 34735);
    if (g) {
      const p = parseGeoKeys(dv, g.off, g.len);
      if (p) return { ...p, name: epsgName(p.epsg), source: "GeoKeys" };
    }
    return null;
  } catch {
    return null;
  }
}

// X/Y within latitude/longitude limits, a horizontal extent below one unit and
// a normal height range: the coordinates are almost certainly degrees.
export function looksLikeDegrees(info, crs = null) {
  if (crs && (crs.kind === "geographic" || GEOGRAPHIC_EPSG.has(Number(crs.epsg)))) return true;
  if (!info) return false;
  const inX = Math.abs(info.minX) <= 180 && Math.abs(info.maxX) <= 180;
  const inY = Math.abs(info.minY) <= 90 && Math.abs(info.maxY) <= 90;
  return inX && inY && info.widthM < 1 && info.heightM < 1 && info.elevRange > 1;
}
