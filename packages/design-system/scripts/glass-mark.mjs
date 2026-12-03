// The ORIVILO mark as a glass object, rendered from the real geometry. No image model draws the mark
// (ORV-323 `book-glass-1`): the five key visuals of the brandbook are made by this script and nothing else.
//
// Run by hand only, from packages/design-system:   node scripts/glass-mark.mjs
// It is never run in CI or in a test. It needs:
//   - the `playwright` package of this workspace and a Chromium that Playwright has installed
//     (Chromium also encodes the WebP files, so no image tool is added);
//   - a network, once per run: it loads three.js 0.160.0 from a CDN (the version is pinned below).
// It writes five WebP files to .storybook/static/orv-274/: glass-front, glass-hero, glass-close,
// glass-low and glass-side, each at most 400 KB and 1600 px on the long side (`book-images-1`), with a
// clear background. Run again, it writes the same ids at the same sizes.
/* global console, window, Buffer */
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", ".storybook", "static", "orv-274");

// The mark's geometry, on the 150 grid of packages/design-system/src/components/logo/geometry.ts:
// the ring's centreline radius and stroke, the opening, the dot's radius and its place from the ring's centre
// (in the middle of the gap, at 55 degrees, on the ring's centreline). A test reads these five against GEOMETRY.
const RING_R = 52.5;
const STROKE = 30;
const OPENING_DEG = 110;
const DOT_R = 19;
const DOT_AT = [30.11, 43.01];

const THREE = "0.160.0";
const LIMIT = 400 * 1024; // bytes, the images rule

// Each view's size is the size of the committed file; the camera is the view's own.
const VIEWS = [
  { name: "glass-front", w: 1400, h: 1400, rx: -0.32, ry: 0.42, rz: 0, dist: 330, fov: 30 },
  {
    name: "glass-hero",
    w: 1600,
    h: 1000,
    rx: -0.62,
    ry: 0.5,
    rz: 0.18,
    dist: 205,
    fov: 34,
    ox: 26,
    oy: -8,
  },
  {
    name: "glass-close",
    w: 1400,
    h: 1400,
    rx: -0.5,
    ry: -0.55,
    rz: -0.2,
    dist: 118,
    fov: 48,
    ox: 34,
    oy: 34,
  },
  {
    name: "glass-low",
    w: 1500,
    h: 1200,
    rx: -1.08,
    ry: 0.22,
    rz: 0.5,
    dist: 190,
    fov: 40,
    ox: 0,
    oy: -6,
  },
  {
    name: "glass-side",
    w: 1300,
    h: 1300,
    rx: 0.5,
    ry: 0.85,
    rz: -0.35,
    dist: 210,
    fov: 38,
    ox: 0,
    oy: 0,
  },
];

const html = (
  v,
) => `<!doctype html><html><body style="margin:0;background:transparent"><canvas id="c" width="${v.w}" height="${v.h}"></canvas>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@${THREE}/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@${THREE}/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const V = ${JSON.stringify(v)};
const G = ${JSON.stringify({ RING_R, STROKE, OPENING_DEG, DOT_R, DOT_AT, LIMIT })};
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c"), antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setClearColor(0x000000, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const cam = new THREE.PerspectiveCamera(V.fov, V.w / V.h, 1, 2000); cam.position.set(V.ox || 0, V.oy || 0, V.dist); cam.lookAt(V.ox || 0, V.oy || 0, 0);
class Arc extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = (G.OPENING_DEG + (360 - G.OPENING_DEG) * t) * Math.PI / 180; return o.set(G.RING_R * Math.cos(a), G.RING_R * Math.sin(a), 0); } }
// clear glass: light passes through and bends; the colour comes from the depth of the glass, not from a painted surface
const glass = (att, dist) => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transmission: 1, thickness: 34, ior: 1.5, attenuationColor: new THREE.Color(att), attenuationDistance: dist, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.25 });
// a backdrop only the glass sees: soft violet and lilac light with a few bright lines, so the refraction has something to bend
const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 1024; const x2 = cv.getContext("2d");
x2.fillStyle = "#4A1A86"; x2.fillRect(0, 0, 1024, 1024);
const blob = (cx, cy, rad, col) => { const gr = x2.createRadialGradient(cx, cy, 0, cx, cy, rad); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)"); x2.fillStyle = gr; x2.fillRect(0, 0, 1024, 1024); };
blob(360, 400, 520, "rgba(150,70,235,1)"); blob(720, 340, 420, "rgba(200,160,250,1)"); blob(540, 680, 340, "rgba(245,232,255,.95)"); blob(180, 820, 300, "rgba(122,34,199,1)"); blob(880, 820, 300, "rgba(176,127,238,.9)");
x2.filter = "blur(5px)"; x2.fillStyle = "rgba(255,255,255,.9)"; x2.fillRect(120, 250, 780, 7); x2.fillRect(240, 560, 620, 5); x2.fillStyle = "rgba(240,220,255,.8)"; x2.fillRect(620, 120, 6, 760);
const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
const back = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), new THREE.MeshBasicMaterial({ map: tex })); back.position.set(0, 0, -150); scene.add(back);
const g = new THREE.Group();
const ringMat = glass(0xa468f0, 260), dotMat = glass(0xe9dcff, 400);
dotMat.emissive = new THREE.Color(0xb07fee); dotMat.emissiveIntensity = 0.18;
const tube = G.STROKE / 2;
g.add(new THREE.Mesh(new THREE.TubeGeometry(new Arc(), 320, tube, 72, false), ringMat));
for (const deg of [G.OPENING_DEG, 360]) { const a = deg * Math.PI / 180; const s = new THREE.Mesh(new THREE.SphereGeometry(tube, 72, 48), ringMat); s.position.set(G.RING_R * Math.cos(a), G.RING_R * Math.sin(a), 0); g.add(s); }
const d = new THREE.Mesh(new THREE.SphereGeometry(G.DOT_R, 96, 64), dotMat); d.position.set(G.DOT_AT[0], G.DOT_AT[1], 0); g.add(d);
g.rotation.set(V.rx, V.ry, V.rz); scene.add(g);
const L = (c, i, x, y, z) => { const l = new THREE.PointLight(c, i, 0, 0); l.position.set(x, y, z); scene.add(l); };
L(0xffffff, 2.2, 120, 160, 220); L(0xb07fee, 3, -220, 40, 120); L(0xf0c8ff, 1.2, 40, -200, 160);
// first the picture, with the backdrop; then the same shapes in flat white as a cut-out, so the file keeps a clear background
r.render(scene, cam);
const pic = document.createElement("canvas"); pic.width = V.w; pic.height = V.h; const px = pic.getContext("2d"); px.drawImage(r.domElement, 0, 0);
back.visible = false; scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff }); r.toneMapping = THREE.NoToneMapping; r.setClearColor(0x000000, 0); r.render(scene, cam);
px.globalCompositeOperation = "destination-in"; px.drawImage(r.domElement, 0, 0);
// WebP from the browser itself: the best quality that fits the size limit
let best = null;
for (let q = 0.92; q >= 0.4; q -= 0.04) { const url = pic.toDataURL("image/webp", q); if (url.length * 0.75 <= G.LIMIT) { best = url; break; } }
window.out = best; window.done = true;
</script></body></html>`;

const b = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
for (const v of VIEWS) {
  const p = await b.newPage({ viewport: { width: v.w, height: v.h } });
  p.on("console", (m) => {
    if (m.type() === "error") console.log("page error:", m.text().slice(0, 200));
  });
  await p.setContent(html(v));
  await p.waitForFunction(() => window.done === true, null, { timeout: 120000 });
  const data = await p.evaluate(() => window.out);
  if (!data) throw new Error(`${v.name}: no WebP within ${LIMIT} bytes`);
  const file = path.join(out, v.name + ".webp");
  fs.writeFileSync(file, Buffer.from(data.split(",")[1], "base64"));
  console.log("saved", v.name, `${v.w}x${v.h}`, Math.round(fs.statSync(file).size / 1024), "KB");
  await p.close();
}
await b.close();
