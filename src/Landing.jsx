// Landing.jsx — FORA's start page: what is shown before a file is loaded.
//
// An interactive 3D scene of a real UAV-LiDAR plot (rotate, zoom, click a labelled
// tree), a drop zone for LAS/LAZ, a "try with sample data" button, and a short
// description of the program. Loading a file hands over to the program (App.jsx).
//
// Scene data: public/sample/hero.json + hero.pts (not ".bin": download managers such as IDM take .bin requests away from the page), built by tools/make_sample_scene.py
// from plot 2 of the CULS collection of FOR-instance (Puliti et al. 2023,
// https://doi.org/10.5281/zenodo.8287792, CC BY 4.0).
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { THEME, FONT, MONO } from "./theme.js";

export const SAMPLE_URL = `${import.meta.env.BASE_URL}sample/fora_sample_CULS_plot2.laz`;
export const SAMPLE_META_URL = `${import.meta.env.BASE_URL}sample/hero.json`;
const SCENE_BIN_URL = `${import.meta.env.BASE_URL}sample/hero.pts`;
export const SAMPLE_DOI = "10.5281/zenodo.8287792";

// the palette is shared with the program (App.jsx): see theme.js
const C = THEME.dark;

export function Logo({ size = 34, ring = C.canopy, dot = C.amber }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 3.5c8.6 0 16.5 6.2 16.5 16.2S29.6 36.5 20.4 36.5 3.5 30.6 3.5 20.6 11.4 3.500 20 3.5Z" stroke={ring} strokeWidth="1.6" />
      <path d="M19.6 9.5c5.6 0 10.9 3.9 10.9 10.3s-4.6 10.7-10.4 10.7S9.5 26.4 9.5 20.2 14 9.5 19.6 9.5Z" stroke={ring} strokeWidth="1.6" opacity=".75" />
      <path d="M19.8 15c3 0 5.4 2 5.4 5.200s-2.3 5.3-5.3 5.3-5.2-2.2-5.2-5.3S16.8 15 19.8 15Z" stroke={ring} strokeWidth="1.6" opacity=".5" />
      <circle cx="19.2" cy="19.6" r="2.3" fill={dot} />
    </svg>
  );
}

const CSS = `
.lp{height:100vh;overflow-y:auto;background:${C.ink};color:${C.text};font:400 16px/1.6 ${FONT};-webkit-font-smoothing:antialiased}
.lp *{box-sizing:border-box}
.lp h1,.lp h2,.lp h3{margin:0;line-height:1.1;letter-spacing:-.01em;text-wrap:balance}
.lp a{color:inherit}
.lp :focus-visible{outline:2px solid ${C.amber};outline-offset:3px;border-radius:4px}
.lp-wrap{max-width:1180px;margin:0 auto;padding:0 clamp(16px,4vw,40px)}
.lp-mono{font-family:${MONO};font-variant-numeric:tabular-nums}
.lp-nav{display:flex;align-items:center;gap:20px;padding:18px 0;flex-wrap:wrap}
.lp-brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;letter-spacing:.06em}
.lp-links{display:flex;gap:22px;margin-left:auto;flex-wrap:wrap;font-size:14px}
.lp-links a{text-decoration:none;color:${C.muted}}
.lp-links a:hover{color:${C.text}}
.lp-lang{display:flex;border:1px solid ${C.line};border-radius:999px;overflow:hidden}
.lp-lang button{background:none;border:0;color:${C.muted};font-size:12px;padding:6px 11px;cursor:pointer}
.lp-lang button[aria-pressed="true"]{background:${C.line};color:${C.text}}
.lp-btn{display:inline-flex;align-items:center;gap:8px;font:600 15px inherit;font-family:inherit;padding:11px 18px;border-radius:8px;border:1px solid ${C.line};color:${C.text};background:transparent;cursor:pointer}
.lp-btn:hover{border-color:${C.muted}}
.lp-btn:disabled{opacity:.55;cursor:default}
.lp-btn.primary{background:${C.amber};border-color:${C.amber};color:${C.amberInk}}
.lp-hero{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(20px,3vw,44px);align-items:center;padding:20px 0 56px}
.lp-hero h1{font-size:clamp(34px,4.6vw,58px);font-weight:800}
.lp-hero h1 em{font-style:normal;color:${C.amber}}
.lp-lead{color:${C.muted};font-size:18px;max-width:34em;margin:18px 0 24px}
.lp-drop{border:1.5px dashed ${C.line};border-radius:12px;padding:18px;background:${C.panel};max-width:34em;transition:border-color .15s,background .15s}
.lp-drop.over{border-color:${C.amber};background:#1b2a22}
.lp-drop-t{margin:0 0 12px;font-weight:500}
.lp-cta{display:flex;gap:12px;flex-wrap:wrap}
.lp-adv{margin-top:14px;font-size:13px;color:${C.muted}}
.lp-adv summary{cursor:pointer}
.lp-adv-body{margin-top:8px}
.lp-msg{margin-top:12px;font-size:14px}
.lp-small{font-size:13px;color:${C.muted};margin:14px 0 0;max-width:36em}
.lp-small b{color:${C.canopy};font-weight:500}
.lp-manual{display:flex;align-items:center;gap:14px;max-width:34em;margin-top:14px;padding:14px 16px;border:1px solid ${C.line};border-radius:12px;text-decoration:none;transition:border-color .15s}
.lp-manual:hover{border-color:${C.canopy}}
.lp-manual svg{flex:none}
.lp-manual b{display:block;font-size:16px;font-weight:600;color:${C.text}}
.lp-manual span{color:${C.muted};font-size:14px;line-height:1.45}
.lp-manual .go{margin-left:auto;padding-left:8px;color:${C.canopy};font-weight:600;white-space:nowrap}
.lp-stage{position:relative;border:1px solid ${C.line};border-radius:14px;overflow:hidden;background:radial-gradient(120% 90% at 50% 100%,#16302a 0%,${C.ink} 70%)}
.lp-canvas{display:block;width:100%;height:540px;cursor:grab;touch-action:pan-y}
.lp-top{position:absolute;left:12px;right:12px;top:12px;display:flex;gap:8px;justify-content:space-between;align-items:flex-start;pointer-events:none;flex-wrap:wrap}
.lp-chips{display:flex;gap:4px;pointer-events:auto;background:#0c1513cc;border:1px solid ${C.line};border-radius:9px;padding:4px}
.lp-chips button{background:none;border:0;border-radius:6px;color:${C.muted};font-size:12px;padding:6px 10px;cursor:pointer;min-width:30px}
.lp-chips button[aria-pressed="true"]{background:${C.line};color:${C.text}}
.lp-chips button:hover{color:${C.text}}
.lp-hint{position:absolute;right:12px;bottom:58px;font-size:12px;color:${C.muted};background:#0c1513cc;border-radius:6px;padding:4px 8px;pointer-events:none}
.lp-legend{position:absolute;right:12px;top:60px;font-size:11px;color:${C.muted};background:#0c1513cc;border:1px solid ${C.line};border-radius:8px;padding:8px 10px;pointer-events:none;max-width:170px}
.lp-legend .ramp{height:90px;width:10px;border-radius:3px;float:left;margin-right:8px;background:linear-gradient(to top,rgb(36,64,84),rgb(38,120,128) 18%,rgb(78,186,140) 45%,rgb(214,214,96) 72%,rgb(242,160,60))}
.lp-legend .ticks{display:flex;flex-direction:column;justify-content:space-between;height:90px}
.lp-legend .row{display:flex;align-items:center;gap:6px;line-height:1.7}
.lp-legend i{width:9px;height:9px;border-radius:2px;display:inline-block;flex:none}
.lp-tag{position:absolute;transform:translate(-50%,-135%);font-size:12px;font-weight:500;background:${C.text};color:${C.ink};padding:3px 7px;border-radius:5px;pointer-events:none;white-space:nowrap;display:none}
.lp-card{position:absolute;left:12px;bottom:58px;width:min(270px,calc(100% - 24px));background:#0c1513ee;border:1px solid ${C.amber};border-radius:10px;padding:12px 14px}
.lp-card h3{font-size:14px;font-weight:600;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.lp-card h3 button{background:none;border:0;color:${C.muted};font-size:18px;line-height:1;cursor:pointer;padding:2px 4px}
.lp-card dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:13px}
.lp-card dt{color:${C.muted}}
.lp-card dd{margin:0;text-align:right}
.lp-card small{display:block;margin-top:8px;color:${C.muted};font-size:11px;line-height:1.4}
.lp-stats{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid ${C.line};background:#0c1513cc}
.lp-stats div{padding:8px 12px;border-left:1px solid ${C.line}}
.lp-stats div:first-child{border-left:0}
.lp-stats b{display:block;font-size:16px;font-weight:500;color:${C.text}}
.lp-stats span{font-size:11px;color:${C.muted}}
.lp-credit{font-size:12px;color:${C.muted};margin-top:8px}
.lp-band{border-top:1px solid ${C.line};padding:64px 0}
.lp-eyebrow{font-size:12px;color:${C.canopy};letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px}
.lp-band h2{font-size:clamp(26px,3vw,38px);font-weight:800;max-width:20em}
.lp-steps{list-style:none;margin:36px 0 0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));counter-reset:s}
.lp-steps li{counter-increment:s;padding:0 18px 0 0;border-top:2px solid ${C.line}}
.lp-steps li::before{content:counter(s);font-size:12px;font-weight:600;color:${C.amberInk};background:${C.amber};width:22px;height:22px;border-radius:50%;display:grid;place-items:center;position:relative;top:-12px}
.lp-steps h3{font-size:16px;font-weight:600;margin:2px 0 6px}
.lp-steps p{margin:0;color:${C.muted};font-size:14px}
.lp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:${C.line};border:1px solid ${C.line};border-radius:12px;overflow:hidden;margin-top:36px}
.lp-grid article{background:${C.ink};padding:22px}
.lp-grid h3{font-size:16px;font-weight:600;margin-bottom:6px}
.lp-grid p{margin:0;color:${C.muted};font-size:14px}
.lp-grid .k{font-size:12px;color:${C.canopy};display:block;margin-bottom:10px}
.lp-sci{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:36px;margin-top:30px}
.lp-cite{background:${C.panel};border:1px solid ${C.line};border-radius:12px;padding:22px}
.lp-cite p{margin:0 0 14px;font-size:15px}
.lp-cite .doi{font-size:13px;color:${C.muted};word-break:break-all}
.lp-cite .doi a{color:${C.canopy}}
.lp-facts{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.lp-facts li{border-left:2px solid ${C.line};padding-left:14px;color:${C.muted};font-size:15px}
.lp-facts b{color:${C.text};font-weight:600;display:block}
.lp-docs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:${C.line};border:1px solid ${C.line};border-radius:12px;overflow:hidden;margin-top:36px}
.lp-docs a{display:block;background:${C.ink};padding:22px;text-decoration:none;transition:background .15s}
.lp-docs a:hover{background:${C.panel}}
.lp-docs h3{font-size:16px;font-weight:600;margin-bottom:6px}
.lp-docs p{margin:0;color:${C.muted};font-size:14px}
.lp-docs .k{font-size:12px;color:${C.canopy};display:block;margin-bottom:10px}
.lp-docs-other{margin:16px 0 0;color:${C.muted};font-size:14px}
.lp-docs-other a{color:${C.canopy}}
.lp-foot{border-top:1px solid ${C.line};padding:26px 0 40px;color:${C.muted};font-size:13px}
.lp-foot .lp-wrap{display:flex;flex-wrap:wrap;gap:6px 22px;align-items:baseline}
.lp-foot nav{display:flex;gap:18px;margin-left:auto}
@media (max-width:900px){.lp-hero{grid-template-columns:1fr}.lp-canvas{height:420px}.lp-legend{display:none}.lp-steps{grid-template-columns:1fr 1fr;gap:26px 0}.lp-grid,.lp-docs{grid-template-columns:1fr 1fr}.lp-sci{grid-template-columns:1fr}}
@media (max-width:560px){.lp-stats{grid-template-columns:repeat(2,1fr)}.lp-stats div:nth-child(3){border-left:0}.lp-stats div:nth-child(n+3){border-top:1px solid ${C.line}}.lp-card{bottom:100px}.lp-hint{display:none}.lp-steps,.lp-grid,.lp-docs{grid-template-columns:1fr}.lp-manual{flex-wrap:wrap}.lp-manual .go{margin-left:0;padding-left:0}}
@media (prefers-reduced-motion:reduce){.lp *{transition:none!important}}
`;

const RAMP = [[0, [36, 64, 84]], [0.18, [38, 120, 128]], [0.45, [78, 186, 140]], [0.72, [214, 214, 96]], [1, [242, 160, 60]]];
function ramp(v) {
  v = Math.max(0, Math.min(1, v));
  for (let i = 1; i < RAMP.length; i++) if (v <= RAMP[i][0]) {
    const a = RAMP[i - 1], b = RAMP[i], k = (v - a[0]) / (b[0] - a[0]);
    return [a[1][0] + (b[1][0] - a[1][0]) * k, a[1][1] + (b[1][1] - a[1][1]) * k, a[1][2] + (b[1][2] - a[1][2]) * k];
  }
  return RAMP[RAMP.length - 1][1];
}
const PAL = [[98, 210, 162], [242, 184, 75], [120, 170, 240], [232, 120, 110], [190, 150, 235], [150, 210, 90], [240, 150, 200], [90, 200, 220]];
const LAYERS = [
  { max: 0.5, c: [96, 84, 70], en: "Ground", tr: "Zemin" },
  { max: 2, c: [150, 170, 90], en: "Low < 2 m", tr: "Alçak < 2 m" },
  { max: 10, c: [78, 186, 140], en: "Medium < 10 m", tr: "Orta < 10 m" },
  { max: 1e9, c: [242, 184, 75], en: "High ≥ 10 m", tr: "Yüksek ≥ 10 m" },
];

function Scene({ L }) {
  const canvasRef = useRef(null), tagRef = useRef(null), api = useRef(null);
  const [meta, setMeta] = useState(null), [failed, setFailed] = useState(false);
  const [mode, setMode] = useState("height"), [sel, setSel] = useState(null);

  useEffect(() => {
    let dead = false, cleanup = null;
    Promise.all([fetch(SAMPLE_META_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
                 fetch(SCENE_BIN_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })])
      .then(([m, buf]) => { if (dead) return; setMeta(m); cleanup = build(m, buf); })
      .catch(() => { if (!dead) setFailed(true); });
    return () => { dead = true; if (cleanup) cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function build(m, buf) {
    const canvas = canvasRef.current, n = m.n;
    const q = new Int16Array(buf, 0, n * 3), tid = new Uint8Array(buf, n * 6, n);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cx = m.w / 2, cy = m.d / 2;
    for (let i = 0; i < n; i++) { pos[i * 3] = q[i * 3] / 100 - cx; pos[i * 3 + 1] = q[i * 3 + 2] / 100; pos[i * 3 + 2] = -(q[i * 3 + 1] / 100 - cy); }
    const trees = m.trees.map((t) => ({ ...t, X: t.x - cx, Z: -(t.y - cy) }));
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { setFailed(true); return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x0c1513, 60, 170);
    const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 400);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.13, vertexColors: true, sizeAttenuation: true });
    scene.add(new THREE.Points(geo, mat));
    const mkRing = (color) => {
      const pts = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.2832; pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
      const r = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color })); r.visible = false; scene.add(r); return r;
    };
    const hoverRing = mkRing(0xe2eadf), selRing = mkRing(0xf2b84b);
    const pole = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineBasicMaterial({ color: 0xf2b84b }));
    pole.visible = false; scene.add(pole);
    const setRing = (r, t) => { if (!t) { r.visible = false; return; } r.position.set(t.X, t.h * 0.6, t.Z); r.scale.set(t.cd / 2, 1, t.cd / 2); r.visible = true; };

    const HOME = { th: 0.7, ph: 1.12, dist: 78, tx: 0, ty: 10, tz: 0 }, V = { ...HOME };
    let goal = null, auto = !window.matchMedia("(prefers-reduced-motion: reduce)").matches, raf = 0, selId = 0, curMode = "height", hov = null, drag = null, active = false;
    const tag = tagRef.current;
    const draw = () => { if (!raf) raf = requestAnimationFrame(tick); };
    function tick() {
      raf = 0; let again = false;
      if (goal) { let done = true; for (const k of Object.keys(HOME)) { const d = goal[k] - V[k]; if (Math.abs(d) > 0.002) { V[k] += d * 0.14; done = false; } else V[k] = goal[k]; } if (done) goal = null; else again = true; }
      else if (auto) { V.th += 0.0016; again = true; }
      cam.position.set(V.tx + V.dist * Math.sin(V.ph) * Math.sin(V.th), V.ty + V.dist * Math.cos(V.ph), V.tz + V.dist * Math.sin(V.ph) * Math.cos(V.th));
      cam.lookAt(V.tx, V.ty, V.tz); renderer.render(scene, cam);
      const t = hov && hov.i !== selId ? hov : null;
      if (t) { v3.set(t.X, t.h, t.Z).project(cam); tag.style.left = ((v3.x + 1) / 2) * canvas.clientWidth + "px"; tag.style.top = ((1 - v3.y) / 2) * canvas.clientHeight + "px"; tag.textContent = `H ${t.h.toFixed(1)} m`; tag.style.display = "block"; }
      else tag.style.display = "none";
      if (again) draw();
    }
    function paint() {
      for (let i = 0; i < n; i++) {
        const z = pos[i * 3 + 1], id = tid[i]; let c;
        if (curMode === "height") c = ramp(z / m.maxH);
        else if (curMode === "tree") c = id ? PAL[id % PAL.length] : [70, 84, 78];
        else c = LAYERS.find((l) => z < l.max).c;
        const k = selId && id !== selId ? 0.28 : 1;
        col[i * 3] = (c[0] / 255) * k; col[i * 3 + 1] = (c[1] / 255) * k; col[i * 3 + 2] = (c[2] / 255) * k;
      }
      geo.attributes.color.needsUpdate = true; draw();
    }
    function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); }
    const ro = new ResizeObserver(size); ro.observe(canvas);

    const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), on = new THREE.Vector3(), v3 = new THREE.Vector3();
    function pick(ev) {
      const r = canvas.getBoundingClientRect(); m2.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(m2, cam);
      let best = null, bd = 1e9;
      for (const t of trees) { a3.set(t.X, t.h * 0.3, t.Z); b3.set(t.X, t.h, t.Z); const d = Math.sqrt(ray.ray.distanceSqToSegment(a3, b3, on)); if (d < Math.max(0.9, t.cd * 0.4)) { const along = on.distanceTo(ray.ray.origin); if (along < bd) { bd = along; best = t; } } }
      return best;
    }
    function select(t) {
      selId = t ? t.i : 0; setRing(selRing, t);
      if (t) { pole.position.set(t.X + t.cd / 2 + 0.4, 0, t.Z); pole.scale.set(1, t.h, 1); pole.visible = true; goal = { th: V.th, ph: 1.2, dist: Math.max(30, t.h * 2.1), tx: t.X, ty: t.h * 0.5, tz: t.Z }; }
      else pole.visible = false;
      setSel(t || null); paint();
    }
    const stop = () => { auto = false; };
    const down = (e) => { stop(); active = true; drag = { x: e.clientX, y: e.clientY, th: V.th, ph: V.ph, moved: false }; goal = null; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; };
    const move = (e) => {
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        if (drag.moved) { V.th = drag.th - dx * 0.006; V.ph = Math.max(0.15, Math.min(1.5, drag.ph - dy * 0.005)); hov = null; setRing(hoverRing, null); draw(); } return; }
      const t = pick(e); if (t !== hov) { hov = t; setRing(hoverRing, t && t.i !== selId ? t : null); canvas.style.cursor = t ? "pointer" : ""; draw(); }
    };
    const up = (e) => { canvas.style.cursor = ""; const d = drag; drag = null; if (d && !d.moved) select(pick(e)); };
    const leave = () => { active = false; if (hov) { hov = null; setRing(hoverRing, null); draw(); } };
    const wheel = (e) => { if (!active) return; e.preventDefault(); stop(); goal = null; V.dist = Math.max(12, Math.min(150, V.dist * (e.deltaY > 0 ? 1.1 : 0.9))); draw(); };
    canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointerleave", leave); canvas.addEventListener("wheel", wheel, { passive: false });
    api.current = {
      zoom: (f) => { stop(); goal = { ...V, dist: Math.max(12, Math.min(150, V.dist * f)) }; draw(); },
      reset: () => { stop(); select(null); goal = { ...HOME }; draw(); },
      close: () => select(null),
      mode: (md) => { curMode = md; paint(); },
    };
    size(); paint();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); api.current = null;
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("wheel", wheel);
      geo.dispose(); mat.dispose(); renderer.dispose();
    };
  }

  const pickMode = (md) => { setMode(md); api.current?.mode(md); };
  const T = meta?.trees || [], mean = (k) => (T.length ? T.reduce((s, t) => s + t[k], 0) / T.length : 0);
  return (
    <div>
      <div className="lp-stage">
        <canvas ref={canvasRef} className="lp-canvas" aria-label={L ? "Sarıçam meşceresinin etkileşimli 3D nokta bulutu" : "Interactive 3D point cloud of a Scots pine stand"} />
        {!meta && <div className="lp-hint" style={{ left: 12, right: "auto", bottom: "auto", top: 12 }}>{failed ? (L ? "3D sahne yüklenemedi." : "The 3D scene could not be loaded.") : (L ? "Sahne yükleniyor…" : "Loading the scene…")}</div>}
        {meta && <>
          <div className="lp-top">
            <div className="lp-chips" role="group" aria-label={L ? "Renklendirme" : "Colour by"}>
              {[["height", L ? "Yükseklik" : "Height"], ["tree", L ? "Ağaçlar" : "Trees"], ["layer", L ? "Katmanlar" : "Layers"]].map(([k, t]) => (
                <button key={k} type="button" aria-pressed={mode === k} onClick={() => pickMode(k)}>{t}</button>))}
            </div>
            <div className="lp-chips" role="group" aria-label={L ? "Görünüm" : "View"}>
              <button type="button" aria-label={L ? "Yakınlaş" : "Zoom in"} onClick={() => api.current?.zoom(0.75)}>+</button>
              <button type="button" aria-label={L ? "Uzaklaş" : "Zoom out"} onClick={() => api.current?.zoom(1.33)}>−</button>
              <button type="button" aria-label={L ? "Görünümü sıfırla" : "Reset view"} onClick={() => api.current?.reset()}>⟲</button>
            </div>
          </div>
          <div className="lp-legend lp-mono">
            {mode === "height" && <><div className="ramp" /><div className="ticks"><span>{meta.maxH.toFixed(0)} m</span><span>{(meta.maxH / 2).toFixed(0)} m</span><span>0 m</span></div></>}
            {mode === "tree" && <div>{L ? `Renkli: etiketli ${T.length} ağaç. Gri: zemin ve alan dışı ağaçlar.` : `Coloured: the ${T.length} labelled trees. Grey: ground and trees outside the plot.`}</div>}
            {mode === "layer" && LAYERS.map((l) => <div className="row" key={l.en}><i style={{ background: `rgb(${l.c.join(",")})` }} />{L ? l.tr : l.en}</div>)}
          </div>
          <div className="lp-hint">{L ? "Sürükle: döndür · Tıkla: ağacı ölç · Tekerlek: yakınlaş" : "Drag to rotate · Click a tree to measure · Wheel to zoom"}</div>
        </>}
        <div className="lp-tag lp-mono" ref={tagRef} />
        {sel && <div className="lp-card">
          <h3><span>{L ? "Ağaç" : "Tree"} {sel.id}</span><button type="button" aria-label={L ? "Kapat" : "Close"} onClick={() => api.current?.close()}>×</button></h3>
          <dl>
            <dt>{L ? "Boy (H)" : "Height (H)"}</dt><dd className="lp-mono">{sel.h.toFixed(1)} m</dd>
            <dt>{L ? "Taç çapı (CD)" : "Crown diameter (CD)"}</dt><dd className="lp-mono">{sel.cd.toFixed(1)} m</dd>
            <dt>{L ? "Çap (arazi)" : "DBH (field)"}</dt><dd className="lp-mono">{sel.dbh != null ? `${sel.dbh.toFixed(1)} cm` : "–"}</dd>
            <dt>{L ? "Konum" : "Position"}</dt><dd className="lp-mono">E {sel.e.toFixed(1)}<br />N {sel.n.toFixed(1)}</dd>
          </dl>
          <small>{L ? "Boy ve taç çapı etiketli noktalardan; göğüs çapı arazide çap ölçerle ölçülmüş." : "Height and crown diameter from the labelled points; DBH measured in the field with a caliper."}</small>
        </div>}
        <div className="lp-stats lp-mono">
          <div><b>{meta ? T.length : "–"}</b><span>{L ? "etiketli ağaç" : "labelled trees"}</span></div>
          <div><b>{meta ? `${mean("h").toFixed(1)} m` : "–"}</b><span>{L ? "ortalama boy" : "mean height"}</span></div>
          <div><b>{meta ? `${mean("dbh").toFixed(1)} cm` : "–"}</b><span>{L ? "ortalama çap (arazi)" : "mean DBH (field)"}</span></div>
          <div><b>{meta ? `${Math.round(meta.w)} × ${Math.round(meta.d)} m` : "–"}</b><span>{L ? "alan" : "plot"}</span></div>
        </div>
      </div>
      <p className="lp-credit">{L ? "Veri: Çekya'da bir sarıçam meşceresi, İHA-LiDAR. " : "Data: a Scots pine stand in the Czech Republic, UAV-LiDAR. "}
        <a href={`https://doi.org/${SAMPLE_DOI}`} target="_blank" rel="noopener noreferrer">FOR-instance</a>{L ? " (Puliti ve ark. 2023), CULS 2 numaralı alan, CC BY 4.0; seyreltilmiştir." : " (Puliti et al. 2023), CULS plot 2, CC BY 4.0; thinned."}</p>
    </div>
  );
}

export default function Landing({ L, setLang, onFile, onSample, busy, message, groundPanel, extra, version, repo, doi, articleDoi, bibtex }) {
  const fileRef = useRef(null), [over, setOver] = useState(false), [copied, setCopied] = useState(false);
  const pick = () => fileRef.current?.click();
  const drop = (e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer?.files?.[0]; if (f) onFile(f); };
  const doc = (f) => `${repo}/blob/main/${f}`;
  const manual = doc(`docs/${L ? "KILAVUZ" : "MANUAL"}.md`), manualOther = doc(`docs/${L ? "MANUAL" : "KILAVUZ"}.md`);
  const ext = { target: "_blank", rel: "noopener noreferrer" };
  return (
    <div className="lp" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={(e) => { if (!e.relatedTarget) setOver(false); }} onDrop={drop}>
      <style>{CSS}</style>
      <header className="lp-wrap lp-nav">
        <div className="lp-brand"><Logo />FORA</div>
        <nav className="lp-links" aria-label={L ? "Bölümler" : "Sections"}>
          <a href="#how">{L ? "Nasıl çalışır" : "How it works"}</a>
          <a href="#features">{L ? "Özellikler" : "Features"}</a>
          <a href="#science">{L ? "Bilimsel dayanak" : "Science"}</a>
          <a href={manual} {...ext}>{L ? "Kılavuz" : "Manual"}</a>
          <a href={repo} target="_blank" rel="noopener noreferrer">GitHub</a>
        </nav>
        <div className="lp-lang" role="group" aria-label={L ? "Dil" : "Language"}>
          <button type="button" aria-pressed={!L} onClick={() => setLang("EN")}>EN</button>
          <button type="button" aria-pressed={L} onClick={() => setLang("TR")}>TR</button>
        </div>
        <button type="button" className="lp-btn primary" onClick={pick} disabled={busy}>{L ? "Dosya yükle" : "Load a file"}</button>
      </header>

      <main>
        <section className="lp-wrap lp-hero">
          <div>
            <h1>{L ? <>LAS dosyanı bırak, <em>ormanın içinde</em> dolaş.</> : <>Drop a LAS file. <em>Walk through</em> the forest.</>}</h1>
            <p className="lp-lead">{L ? "FORA, İHA-LiDAR nokta bulutlarından ağaçları tek tek bulur; boyu ve taç çapını ölçer, göğüs çapını tahmin eder, meşcere metriklerini ve envanter raporunu üretir. Hepsi tarayıcıda: kurulum yok, sunucu yok."
              : "FORA finds the individual trees in a UAV-LiDAR point cloud, measures height and crown diameter, estimates DBH, and produces stand metrics and an inventory report. All in the browser: nothing to install, no server."}</p>
            <div className={`lp-drop${over ? " over" : ""}`}>
              <p className="lp-drop-t">{L ? "LAS ya da LAZ dosyanı buraya bırak" : "Drop your LAS or LAZ file here"}</p>
              <div className="lp-cta">
                <button type="button" className="lp-btn primary" onClick={pick} disabled={busy}>{L ? "Dosya seç" : "Choose a file"}</button>
                <button type="button" className="lp-btn" onClick={onSample} disabled={busy}>{L ? "Örnek veriyle dene" : "Try with sample data"}</button>
              </div>
              <input ref={fileRef} id="lp-file" type="file" accept=".las,.laz" style={{ display: "none" }} onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f) onFile(f); }} />
              {message && <div className="lp-msg" role="status" style={{ color: message.startsWith("⚠") ? C.amber : C.canopy }}>{message}</div>}
              {extra}
              <details className="lp-adv">
                <summary>{L ? "Gelişmiş: zemin modeli" : "Advanced: ground model"}</summary>
                <div className="lp-adv-body">{groundPanel}</div>
              </details>
            </div>
            <a className="lp-manual" href={manual} {...ext}>
              <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke={C.canopy} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 7.5c-2.4-1.7-5.7-2.3-9.5-2v17c3.8-.3 7.1.3 9.5 2 2.4-1.7 5.7-2.3 9.5-2v-17c-3.8-.3-7.1.3-9.5 2Z" /><path d="M15 7.5v17" />
              </svg>
              <span><b>{L ? "Kullanım kılavuzu" : "User manual"}</b>{L ? "5 dakikada ilk sonuç, sonra dosyadan rapora 12 adım." : "A first result in 5 minutes, then 12 steps from file to report."}</span>
              <span className="go">{L ? "Kılavuzu aç" : "Open the manual"}</span>
            </a>
            <p className="lp-small"><b>{L ? "Verin sende kalır." : "Your data stays with you."}</b> {L ? "Nokta bulutu cihazından hiç çıkmaz; bütün hesap tarayıcında yapılır." : "The point cloud never leaves your device; every calculation runs in your browser."}</p>
          </div>
          <Scene L={L} />
        </section>

        <section className="lp-band" id="how"><div className="lp-wrap">
          <div className="lp-eyebrow">{L ? "Nasıl çalışır" : "How it works"}</div>
          <h2>{L ? "Dosyadan envanter raporuna beş adım" : "Five steps from file to inventory report"}</h2>
          <ol className="lp-steps">
            {(L ? [["Yükle", "LAS ya da LAZ dosyanı sürükle. Nokta sayısı, yoğunluk, sınıflar ve koordinat sistemi hemen görünür."], ["Zemini çıkar", "Yükseklikler otomatik zemin modeliyle ya da kendi DTM'inle yerden yüksekliğe çevrilir."], ["Ağaçları bul", "Taç yükseklik modelinde tepe noktaları bulunur, taçlar bölge büyütmeyle ayrılır."], ["Türü uygula", "Seçtiğin türün modeliyle göğüs çapı tahmin edilir; Kızılçam'da biyokütle ve karbon da."], ["Dışa aktar", "Ağaç tablosu CSV, haritalar PNG, envanter raporu PDF olarak iner."]]
              : [["Load", "Drag in a LAS or LAZ file. Point count, density, classes and coordinate system appear at once."], ["Normalize", "Heights become height above ground, with the automatic ground model or your own DTM."], ["Segment", "Tree tops are found on the canopy height model and crowns are grown around them."], ["Apply species", "The chosen species model estimates DBH; for Calabrian pine, biomass and carbon too."], ["Export", "Tree table as CSV, maps as PNG, the inventory report as PDF."]]
            ).map(([h, p]) => <li key={h}><h3>{h}</h3><p>{p}</p></li>)}
          </ol>
        </div></section>

        <section className="lp-band" id="features"><div className="lp-wrap">
          <div className="lp-eyebrow">{L ? "Özellikler" : "Features"}</div>
          <h2>{L ? "Tek ağaçtan meşcereye, aynı pencerede" : "From single tree to stand, in one window"}</h2>
          <div className="lp-grid">
            {(L ? [["LAS 1.2–1.4 · LAZ", "Dosyanı olduğu gibi okur", "Nokta formatı 0–10, tarayıcıda LAZ açma, EPSG okuma; derece ya da feet koordinatlarda uyarı."], ["H · CD · DBH₁", "Tek ağaç ölçüleri", "Sabit ya da değişken pencereli tepe bulma, taç izdüşümü, Türkiye'deki türler için boydan çap modelleri."], ["H5–H99 · D1–D9 · CC₁.₃", "Alan tabanlı metrikler", "Yükseklik yüzdelikleri, yoğunluk oranları, kapalılık ve değişkenlik istatistikleri."], ["2D · 3D · kesit", "Görerek kontrol et", "Yüksekliğe, yoğunluğa, sınıfa, katmana ya da ağaca göre renklendir; dikey kesit al."], ["H₂ · CD₂ · DBH₂", "Saha ölçümüyle karşılaştır", "Arazide ölçtüğün boy, taç ve çapı gir; FORA tahminleriyle farkı istatistik olarak görürsün."], ["t C · t CO₂e", "Biyokütle ve karbon", "Kızılçam için beş bileşenli biyokütle ve IPCC 2006 yöntemiyle karbon tahmini; katsayılar açık ve değiştirilebilir."]]
              : [["LAS 1.2–1.4 · LAZ", "Reads your file as it is", "Point formats 0–10, LAZ decompressed in the browser, EPSG read from the file; warnings for degrees or feet."], ["H · CD · DBH₁", "Tree-level measurements", "Tree tops with a fixed or variable window, crown projection, height-to-diameter models for species in Türkiye."], ["H5–H99 · D1–D9 · CC₁.₃", "Area-based metrics", "Height percentiles, density ratios, canopy cover and variability statistics."], ["2D · 3D · transect", "Check by looking", "Colour by height, intensity, class, vegetation layer or tree; cut a vertical transect."], ["H₂ · CD₂ · DBH₂", "Compare with field data", "Type in the height, crown and diameter you measured; see the difference from FORA's estimates as statistics."], ["t C · t CO₂e", "Biomass and carbon", "Five-component biomass for Calabrian pine and a carbon estimate after IPCC 2006; coefficients shown and adjustable."]]
            ).map(([k, h, p]) => <article key={h}><span className="k lp-mono">{k}</span><h3>{h}</h3><p>{p}</p></article>)}
          </div>
        </div></section>

        <section className="lp-band" id="docs"><div className="lp-wrap">
          <div className="lp-eyebrow">{L ? "Belgeler" : "Documentation"}</div>
          <h2>{L ? "Kılavuz, model kaynakları ve sürüm notları" : "The manual, the model sources and the release notes"}</h2>
          <div className="lp-docs">
            {(L ? [[manual, "docs/KILAVUZ.md", "Kullanım kılavuzu", "5 dakikada ilk sonuç, ardından yüklemeden dışa aktarmaya 12 adım ve sık sorulanlar."], [doc("ALLOMETRIC_MODELS.md"), "ALLOMETRIC_MODELS.md", "Modeller ve kaynakları", "Her çap ve biyokütle modelinin yayını, katsayıları ve geçerli olduğu veri aralığı (İngilizce)."], [doc("CHANGELOG.md"), "CHANGELOG.md", "Sürüm notları", "Her sürümde ne eklendi, ne düzeltildi (İngilizce)."], [doc("ROADMAP.md"), "ROADMAP.md", "Yol haritası", "Sırada ne var, hangi fikirler bekliyor (İngilizce)."]]
              : [[manual, "docs/MANUAL.md", "User manual", "A first result in 5 minutes, then 12 steps from loading to export, and the frequent questions."], [doc("ALLOMETRIC_MODELS.md"), "ALLOMETRIC_MODELS.md", "Models and their sources", "The paper, the coefficients and the valid data range of each diameter and biomass model."], [doc("CHANGELOG.md"), "CHANGELOG.md", "Release notes", "What each version added and fixed."], [doc("ROADMAP.md"), "ROADMAP.md", "Roadmap", "What comes next and which ideas are waiting."]]
            ).map(([href, k, h, p]) => <a key={k} href={href} {...ext}><span className="k lp-mono">{k}</span><h3>{h}</h3><p>{p}</p></a>)}
          </div>
          <p className="lp-docs-other">{L ? "Kılavuzun İngilizcesi: " : "The manual in Turkish: "}<a href={manualOther} {...ext}>{L ? "User manual (MANUAL.md)" : "Kullanım kılavuzu (KILAVUZ.md)"}</a></p>
        </div></section>

        <section className="lp-band" id="science"><div className="lp-wrap">
          <div className="lp-eyebrow">{L ? "Bilimsel dayanak" : "Science"}</div>
          <h2>{L ? "Hakemli, açık kaynak, her katsayının kaynağı yazılı" : "Peer-reviewed, open source, every coefficient cited"}</h2>
          <div className="lp-sci">
            <div className="lp-cite">
              <p>Gencal, B. (2026). FORA: An open-source browser-based platform for processing UAV-LiDAR point clouds in forest structures. <i>SoftwareX</i>, 35, 102927.</p>
              <div className="doi lp-mono">{L ? "Makale" : "Article"}: <a href={`https://doi.org/${articleDoi}`} target="_blank" rel="noopener noreferrer">{articleDoi}</a><br />{L ? "Yazılım arşivi" : "Software archive"}: <a href={`https://doi.org/${doi}`} target="_blank" rel="noopener noreferrer">{doi}</a></div>
              {bibtex && <details className="lp-adv"><summary>BibTeX</summary>
                <pre className="lp-mono" style={{ fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: "8px 0" }}>{bibtex}</pre>
                <button type="button" className="lp-btn" style={{ padding: "6px 12px", fontSize: 13 }} onClick={() => navigator.clipboard?.writeText(bibtex).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {})}>{copied ? (L ? "✓ Kopyalandı" : "✓ Copied") : (L ? "Kopyala" : "Copy")}</button>
              </details>}
            </div>
            <ul className="lp-facts">
              <li><b>{L ? "MIT lisansı" : "MIT licence"}</b>{L ? "Kod GitHub'da; her sürüm Zenodo'da arşivlenir." : "The code is on GitHub; every release is archived on Zenodo."}</li>
              <li><b>{L ? "Modellerin kaynağı belgede" : "Model sources documented"}</b>{L ? "Her çap ve biyokütle modelinin yayını, katsayıları ve veri aralığı ALLOMETRIC_MODELS.md dosyasında." : "The paper, coefficients and data range of each diameter and biomass model are in ALLOMETRIC_MODELS.md."}</li>
              <li><b>{L ? "Tahmin, ölçüm değil" : "Estimates, not measurements"}</b>{L ? "DBH₁ ve karbon değerleri model tahminidir; saha ölçümüyle karşılaştırma araçları programın içindedir." : "DBH₁ and carbon values are model estimates; tools for comparing them with field data are built in."}</li>
            </ul>
          </div>
        </div></section>
      </main>

      <footer className="lp-foot"><div className="lp-wrap">
        <span>FORA v{version} · MIT · Burhan Gencal, {L ? "Bursa Teknik Üniversitesi Orman Fakültesi" : "Faculty of Forestry, Bursa Technical University"}</span>
        <nav aria-label={L ? "Bağlantılar" : "Links"}><a href={manual} {...ext}>{L ? "Kılavuz" : "Manual"}</a><a href={doc("CHANGELOG.md")} {...ext}>{L ? "Sürüm notları" : "Release notes"}</a><a href={repo} {...ext}>GitHub</a></nav>
      </div></footer>
    </div>
  );
}
