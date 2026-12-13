// theme.js — FORA's colours and type, shared by the start page (Landing.jsx)
// and the program (App.jsx), so that both read as one product.
//
// Two palettes: "dark" is the one the start page uses; "light" is the same
// family on paper, for figures and bright rooms. Roles, not just colours:
//   ink      page and viewer background        panel   header, side panel
//   line     borders, a selected control       text    body text
//   muted    labels, secondary text            dim     hints, tick labels
//   amber    the action to take                amberInk  text on amber
//   canopy   done, ok, links, small headings   warn    warnings as text
//   select   what is selected or being drawn in the views
// The rest are the same roles for the 2D canvases and the 3D scene.

export const THEME = {
  dark: {
    ink: "#0c1513", panel: "#12201c", line: "#254139",
    text: "#e2eadf", muted: "#93a89e", dim: "#74897f",
    amber: "#f2b84b", amberInk: "#1b1404",
    canopy: "#62d2a2", warn: "#f2b84b", select: "#f2b84b", error: "#ff8f7a",
    grid2d: "#16261f", dimRgb: [0x1b, 0x2b, 0x26], haloRgb: [0x14, 0x22, 0x1e],
    scene: 0x0c1513, sceneGrid: 0x21372f, sceneInk: "#93a89e", sceneInkHex: 0x93a89e,
  },
  light: {
    ink: "#f1f4ee", panel: "#fbfcf9", line: "#cbd5ca",
    text: "#16211c", muted: "#4f6058", dim: "#5f6f67",
    amber: "#f2b84b", amberInk: "#1b1404",
    canopy: "#1c7a55", warn: "#8a5a00", select: "#b46f00", error: "#b3261e",
    grid2d: "#dde4d8", dimRgb: [0xd3, 0xd9, 0xd0], haloRgb: [0xe4, 0xe8, 0xe0],
    scene: 0xf1f4ee, sceneGrid: 0xc6d0c5, sceneInk: "#3d4a44", sceneInkHex: 0x3d4a44,
  },
};

// One family for the interface, one for figures that must line up.
export const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
export const MONO = 'ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace';

// Type scale of the program, in px. Nothing in the interface is set smaller than xxs.
export const FS = { xxs: 10, xs: 11, sm: 12, md: 13, lg: 14, xl: 18 };
