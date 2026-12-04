// The 3D pavilion at golden hour (PLAN-redesign.md). COPIED from ~/coffee-3d/index.html (2026-11-26); never edit
// coffee-3d itself. Changes from the source: the canvas sits in .stage, the sign says ETHAN'S COFFEE, no page scroll,
// no dots / caption / cue / colour picker, window.pavilion (was window.shop).
import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TTFLoader } from "three/addons/loaders/TTFLoader.js";
import { Font } from "three/addons/loaders/FontLoader.js";
import { buildGrinder, beanTexture } from "./grinder.js";
import { Tree } from "@dgreenheck/ez-tree"; // MIT, procedural trees with real bark + leaf pictures (~4 MB, the pictures are inside)

await Promise.race([Promise.all([document.fonts.load('500 64px "Schibsted Grotesk"'), document.fonts.load('600 64px "Schibsted Grotesk"'), document.fonts.load('italic 500 64px "Schibsted Grotesk"'), document.fonts.load('64px "Pinyon Script"')]), new Promise((r) => setTimeout(r, 1500))]);

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const small = innerWidth < 700;
let seed = 11;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // seeded: same shop every load
const pick = (a) => a[Math.floor(rand() * a.length)];
let signMesh; // set where the roof is built
const ANCHORS = {}; // name → { m: the mesh an HTML button covers, stop: the STOPS name it is seen from, lift?: the group a hover raises } (placeAnchors)
const SIGN = "ETHAN’S COFFEE SHOP"; // the roof sign; Ethan's words 2026-11-26 (a real sign uses the curly apostrophe)

/* The build is cut into short pieces (Ethan's clip 2026-12-01, "remove the lag": one 1.2 s block froze the whole page): breathe()
   hands the page back to the browser when a piece has run 12 ms, so the still picture's cue keeps moving and clicks land. */
let piece = performance.now();
const breathe = async () => { if (performance.now() - piece < 12) return; await new Promise((r) => setTimeout(r)); piece = performance.now(); };

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance", preserveDrawingBuffer: location.search.includes("still") }); // ?still: the canvas can be read back, for assets/pavilion-still.jpg
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.info.autoReset = false; // the composer renders several passes a frame; count the whole frame
renderer.domElement.className = "pavilion";
renderer.domElement.setAttribute("aria-hidden", "true");
document.querySelector(".stage").prepend(renderer.domElement); // under the scenes: they carry the words and buttons

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 30000);

/* ---------- procedural textures (no image files) ---------- */
function canvasTex(size, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const speckle = (g, s, n, lo, hi, amax, rmax = 1.5) => {
  for (let i = 0; i < n; i++) { const v = lo + rand() * (hi - lo); g.fillStyle = `rgba(${v},${v * .97},${v * .93},${rand() * amax})`; g.fillRect(rand() * s, rand() * s, .6 + rand() * rmax, .6 + rand() * rmax); }
};
const blotches = (g, s, n, a) => {
  for (let i = 0; i < n; i++) {
    const x = rand() * s, y = rand() * s, r = 30 + rand() * 140, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rand() < .5 ? `rgba(255,252,245,${rand() * a})` : `rgba(90,78,66,${rand() * a})`); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }
};
const woodTex = (base, dk, lt) => canvasTex(512, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) {
    const y = rand() * s, a = .03 + rand() * .11, dark = rand() < .62, amp = 1 + rand() * 7, f = (1 + Math.floor(rand() * 3)) * Math.PI * 2 / s, ph = rand() * 6;
    g.strokeStyle = dark ? `rgba(${dk},${a})` : `rgba(${lt},${a})`; g.lineWidth = .4 + rand() * 2.4;
    g.beginPath(); for (let x = 0; x <= s; x += 8) { const yy = y + Math.sin(x * f + ph) * amp; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
  }
  speckle(g, s, 3000, 120, 200, .06);
});
const oakTex = woodTex("#e3cba5", "160,112,62", "255,243,222"), walnutTex = woodTex("#6a4429", "38,20,10", "150,104,66");
const brushedTex = canvasTex(256, (g, s) => { g.fillStyle = "#808080"; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { const v = 90 + rand() * 90; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(0, rand() * s, s, .5 + rand()); } }, false); // fine horizontal streaks = brushed steel
await breathe();
const concreteTex = (base) => canvasTex(512, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s); blotches(g, s, 46, .07); speckle(g, s, 14000, 60, 255, .07);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(80,70,60,${.12 + rand() * .2})`; g.beginPath(); g.arc(rand() * s, rand() * s, rand() * 1.5, 0, 7); g.fill(); }
});
const boardTex = canvasTex(512, (g, s) => {
  g.fillStyle = "#cfc8bd"; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 64) { g.fillStyle = `rgba(${rand() < .5 ? "255,250,240" : "80,70,60"},${rand() * .06})`; g.fillRect(0, y, s, 64); }
  blotches(g, s, 30, .06); speckle(g, s, 12000, 60, 255, .07);
  for (let y = 0; y < s; y += 64) { g.fillStyle = "rgba(70,60,50,.16)"; g.fillRect(0, y, s, 1.5); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(0, y + 1.5, s, 1); }
});
const plasterTex = canvasTex(512, (g, s) => { g.fillStyle = "#f1ebe2"; g.fillRect(0, 0, s, s); blotches(g, s, 40, .045); speckle(g, s, 8000, 150, 255, .04); });
const terrazzoTex = canvasTex(512, (g, s) => {
  g.fillStyle = "#eee8df"; g.fillRect(0, 0, s, s); blotches(g, s, 20, .03);
  const cols = ["#b8b0a4", "#8d857a", "#d6a487", "#6e6961", "#ffffff", "#c9bfae"];
  for (let i = 0; i < 1600; i++) {
    const x = rand() * s, y = rand() * s, r = 1 + rand() * rand() * 7; g.fillStyle = pick(cols); g.beginPath();
    for (let k = 0; k < 5; k++) { const a = k / 5 * 7 + rand(); g.lineTo(x + Math.cos(a) * r * (.6 + rand() * .6), y + Math.sin(a) * r * (.6 + rand() * .6)); } g.fill();
  }
});
await breathe();
const gravelTex = canvasTex(512, (g, s) => {
  g.fillStyle = "#b9b1a4"; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26000; i++) { const v = 105 + rand() * 120; g.fillStyle = `rgba(${v},${v * .97},${v * .92},${.4 + rand() * .5})`; g.beginPath(); g.arc(rand() * s, rand() * s, .5 + rand() * 1.6, 0, 7); g.fill(); }
});
await breathe();
const grassTex = canvasTex(512, (g, s) => {
  g.fillStyle = "#9ea173"; g.fillRect(0, 0, s, s); blotches(g, s, 50, .1);
  for (let i = 0; i < 30000; i++) { g.fillStyle = `hsla(${60 + rand() * 30},${25 + rand() * 25}%,${30 + rand() * 30}%,${rand() * .35})`; g.fillRect(rand() * s, rand() * s, 1, 1 + rand() * 3); }
});
const softDot = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
const textTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const tile = (t, size, rot = 0) => { if (!t) return null; const c = t.clone(); c.repeat.set(1 / size, 1 / size); c.rotation = rot; c.needsUpdate = true; return c; };
const std = (o) => new THREE.MeshStandardMaterial(o);
/* real scanned surfaces (2026-11-26, Ethan: "make the material look more real ... actually steel stone brass"): CC0 ambientCG maps,
   512 px, assets/tex/pbr (SOURCES.md). _c colour, _n bump (normal), _r roughness. A file that fails to load = null = the old flat look */
const pbrLoad = new THREE.TextureLoader(), PBR = Object.fromEntries(await Promise.all(["gravel_c", "gravel_n", "gravel_r", "conc_c", "conc_n", "conc_r", "plaster_n", "plaster_r", "steel_c", "steel_n", "steel_r", "brass_c", "brass_n", "brass_r", "oak_n", "oak_r"]
  .map((n) => pbrLoad.loadAsync(`assets/tex/pbr/${n}.jpg`).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (n.endsWith("_c")) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return [n, t]; }, () => [n, null]))));
// one surface: size = metres one picture covers; rough = roughness scale (the maps average .13-.8, so this sets the real level)
const scan = (k, size, rough, o = {}, rot = 0) => ({ normalMap: tile(PBR[k + "_n"], size, rot), roughnessMap: tile(PBR[k + "_r"], size, rot), roughness: rough, ...o });
await breathe();
const M = {
  oak: std({ map: tile(oakTex, 1.3), ...scan("oak", 1.3, 1, { normalScale: new THREE.Vector2(.5, .5) }, Math.PI / 2) }), // the scan's grain runs up; ours runs across
  oakV: std({ map: tile(oakTex, 1.3, Math.PI / 2), ...scan("oak", 1.3, 1, { normalScale: new THREE.Vector2(.5, .5) }) }),
  floor: std({ map: tile(concreteTex("#d9d3c9"), 3), ...scan("conc", 3, .65, { normalScale: new THREE.Vector2(.3, .3) }) }), // polished inside floor
  conc: std({ map: ((t) => tile(PBR.conc_c, 2.2) || tile(t, 2.2))(concreteTex("#cdc6bb")), ...scan("conc", 2.2, 1.7, { color: new THREE.Color().setRGB(1.21, 1.11, .98), normalScale: new THREE.Vector2(.35, .35) }) }), // colour x: the scan is cool grey; this lands on the old warm stone // cast concrete; the old drawn one is still made (seeded: rand() order)
  board: std({ map: tile(boardTex, 2.6), roughness: .92 }),
  plaster: std({ map: tile(plasterTex, 3), ...scan("plaster", 3, 1.15, { normalScale: new THREE.Vector2(.6, .6) }) }), // lime plaster: trowel marks
  terrazzo: std({ map: tile(terrazzoTex, .9), roughness: .28 }),
  // blackened steel: dark mottled mill scale, a soft sheen that varies across the sheet
  steel: std({ map: tile(PBR.steel_c, 1.5), color: PBR.steel_c ? 0x4a4642 : 0x232120, ...scan("steel", 1.5, 4.2, { metalness: .7, normalScale: new THREE.Vector2(.4, .4) }) }),
  // the roof beams + their wall joints: charcoal satin paint, so plate, flange and bolts read apart (M.steel there read pure black)
  beam: new THREE.MeshPhysicalMaterial({ color: 0x5e6570, ...scan("steel", 1.5, 1.6, { metalness: .35, normalScale: new THREE.Vector2(.25, .25) }), clearcoat: .4, clearcoatRoughness: .45 }),
  // brushed brass with handling marks (fingerprints dull it in patches)
  brass: std({ map: tile(PBR.brass_c, .5), color: 0xfff6e8, ...scan("brass", .5, 2.2, { metalness: 1, normalScale: new THREE.Vector2(.3, .3) }) }),
  // dark aged bronze for the sign letters (Ethan 2026-11-27, assets/inbox/sign-pop-2026-11-27.png: brass on the cream band did not jump out); the brass scan darkened
  bronze: std({ map: tile(PBR.brass_c, .5), color: 0x2e2018, ...scan("brass", .5, 2.6, { metalness: .85, normalScale: new THREE.Vector2(.3, .3) }) }),
  inox: std({ color: 0xd6d6d3, roughness: .42, roughnessMap: tile(brushedTex, .12), metalness: 1 }),
  sand: std({ color: 0xe9e1d3, roughness: .42, metalness: .1 }),
  ceramic: std({ color: 0xf4f0e9, roughness: .3 }),
  clay: std({ color: 0xb98d72, roughness: .8 }),
  linen: std({ color: 0xddd3c3, roughness: 1 }),
  coffee: std({ color: 0x3a2417, roughness: .2 }),
  beans: std({ color: 0x4a2c1a, roughness: .7 }),
  soil: std({ color: 0x3b3128, roughness: 1 }),
  bark: std({ color: 0x6b5747, roughness: .95 }),
  bamboo: std({ color: 0x8c9a5b, roughness: .6 }),
  kraft: std({ color: 0xc9a77c, roughness: .9 }),
  gravel: std({ color: PBR.gravel_c ? new THREE.Color().setRGB(.8, .86, 1.04) : 0xffffff, map: PBR.gravel_c || gravelTex, normalMap: PBR.gravel_n, roughnessMap: PBR.gravel_r, roughness: 2.2 }),
  grass: std({ map: grassTex, roughness: 1 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xf4f8f6, roughness: .03, metalness: 0, transparent: true, opacity: .13, envMapIntensity: 1.4, depthWrite: false }),
  tint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .25, depthWrite: false }),
};
for (const t of [M.gravel.map, M.gravel.normalMap, M.gravel.roughnessMap]) t?.repeat.set(34 / 1.2, 30 / 1.2); // one gravel picture = 1.2 m
M.grass.map.repeat.set(160, 160);

/* ---------- builders: static pieces are merged per material (few draw calls) ---------- */
const buckets = new Map();
function meterUV(geo, w, h, d) { // box faces +x -x +y -y +z -z: texture tiles by metres, not per face
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
  return geo;
}
let XF = null; // while set, put() also moves each piece by this matrix (build a thing in its own frame, then place it)
function put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  if (XF) geo.applyMatrix4(XF);
  if (!buckets.has(mat)) buckets.set(mat, []);
  buckets.get(mat).push(geo);
}
const box = (w, h, d, mat, x, y0, z, ry = 0) => put(meterUV(new THREE.BoxGeometry(w, h, d), w, h, d), mat, x, y0 + h / 2, z, 0, ry);
const cyl = (rt, rb, h, mat, x, y0, z, seg = 24) => put(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y0 + h / 2, z);
function flush() {
  for (const [mat, geos] of buckets) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = !mat.transparent; m.receiveShadow = !mat.transparent;
    scene.add(m);
  }
  buckets.clear();
}
const mesh = (geo, mat, x, y, z, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !mat.transparent; parent.add(m); return m; };
const soft = (w, h, d, r, mat, x, y0, z) => { // eased edges: a real slab's edge catches a thin line of light
  const g = new RoundedBoxGeometry(w, h, d, 2, r), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); // UVs in metres, so the picture is never stretched
    uv.setXY(i, ay >= ax && ay >= az ? p.getX(i) : ax >= az ? p.getZ(i) : p.getX(i), ay >= ax && ay >= az ? p.getZ(i) : p.getY(i)); }
  put(g, mat, x, y0 + h / 2, z);
};
const FACADE = { letters: [], trim: [], pull: null }; // the brass on the street front (walk.mjs P4)

await breathe();
/* ---------- the site ---------- */
put(new THREE.CircleGeometry(700, 64), M.grass, 0, -.46, 0, -Math.PI / 2);
{ const g = new THREE.PlaneGeometry(34, 30); put(g, M.gravel, 0, -.449, 3, -Math.PI / 2); }
for (let i = 0; i < 7; i++) soft(1.7, .06, .55, .012, M.conc, (i % 2 ? .18 : -.18) + Math.sin(i) * .1, -.45, 7.9 + i * .95); // stepping slabs, like CARL's front; 7, not 9 (Ethan 2026-11-26): the path starts just above the street cue, which sits on clean gravel
// plinth + steps
box(18.4, .45, 12.6, M.floor, 0, -.45, .2);
soft(4.4, .3, .42, .01, M.conc, 0, -.45, 6.71);
soft(4.4, .15, .42, .01, M.conc, 0, -.45, 7.13);
for (const [y, z] of [[-.15, 6.92], [-.3, 7.34]]) FACADE.trim.push(mesh(new THREE.BoxGeometry(4.36, .012, .014), M.brass, 0, y - .004, z - .005)); // brass nosing on each step's front edge

await breathe();
/* ---------- the pavilion: 16 x 10 m glass box, oak-slat roof, black steel ---------- */
const X0 = -8, X1 = 8, Z0 = -5, Z1 = 5, H = 4;
// roof slab with a round skylight over the tree
const SKY = { x: 4.5, z: -1, r: 1.1 };
const ROOF = .6; // slab depth = the sign band's height. Was .38: the brass letters touched the top (Ethan 2026-11-27, assets/inbox/sign-tight-2026-11-27.jpg)
{
  const s = new THREE.Shape(); s.moveTo(-9.3, -6.7); s.lineTo(9.3, -6.7); s.lineTo(9.3, 6.2); s.lineTo(-9.3, 6.2); s.closePath();
  const hole = new THREE.Path(); hole.absarc(SKY.x, -SKY.z, SKY.r, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: ROOF, bevelEnabled: false, curveSegments: 64 });
  put(g, M.plaster, 0, H, 0, -Math.PI / 2);
}
// thin black fascia line at the roof edge
box(18.62, .05, .02, M.steel, 0, H + ROOF - .05, 6.71);
// oak slat ceiling, split round the skylight
for (let z = -6.15; z <= 6.65; z += .14) {
  const dz = Math.abs(z - SKY.z), spans = [];
  if (dz < SKY.r) { const w = Math.sqrt(SKY.r * SKY.r - dz * dz); spans.push([-9.25, SKY.x - w], [SKY.x + w, 9.25]); } else spans.push([-9.25, 9.25]);
  for (const [a, b] of spans) box(b - a, .07, .05, M.oak, (a + b) / 2, H - .07, z);
}
put(new THREE.CylinderGeometry(SKY.r, SKY.r, ROOF + .07, 64, 1, true), new THREE.MeshStandardMaterial({ map: M.plaster.map, roughness: .95, side: THREE.DoubleSide }), SKY.x, H + ROOF / 2, SKY.z);
put(new THREE.SphereGeometry(SKY.r + .05, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glass, SKY.x, H + ROOF, SKY.z);
// exposed steel I-beams, front to back
{
  const s = new THREE.Shape(), fw = .08, h = .3, t = .022, wb = .008;
  s.moveTo(-fw, 0); s.lineTo(fw, 0); s.lineTo(fw, -t); s.lineTo(wb, -t); s.lineTo(wb, -h + t); s.lineTo(fw, -h + t); s.lineTo(fw, -h); s.lineTo(-fw, -h); s.lineTo(-fw, -h + t); s.lineTo(-wb, -h + t); s.lineTo(-wb, -t); s.lineTo(-fw, -t); s.closePath();
  // the joint on the concrete (Ethan 2026-11-28; 3 Codex research agents): a wall plate with 4 anchor bolts, a seat + one rib
  // under the beam, a 2 cm gap behind the beam's end, and a soft contact shadow (there is no AO in this scene). machine.mjs J1-J4
  const bx = (w, h, d, x, y, z) => put(meterUV(new THREE.BoxGeometry(w, h, d), w, h, d), M.beam, x, y, z);
  const ys = H - .07 - h, rib = new THREE.Shape([[0, 0], [.15, 0], [.15, -.02], [.02, -.15], [0, -.15]].map((q) => new THREE.Vector2(...q)));
  const shade = new THREE.MeshBasicMaterial({ color: 0x140b05, transparent: true, depthWrite: false, map: textTex(128, 192, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.filter = "blur(11px)"; g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(26, 26, w - 52, hh - 52); }) });
  for (const x of [-6, -3, 0, 3, 6.6]) {
    put(new THREE.ExtrudeGeometry(s, { depth: 11.462, bevelEnabled: false }), M.beam, x, H - .07, -4.962);
    put(new RoundedBoxGeometry(.3, .46, .02, 2, .003), M.beam, x, 3.66, -4.99);
    for (const dx of [-.12, .12]) for (const y of [3.82, 3.5]) {
      put(new THREE.CylinderGeometry(.022, .022, .004, 20), M.beam, x + dx, y, -4.978, Math.PI / 2); // washer
      put(new THREE.CylinderGeometry(.015, .015, .016, 6), M.beam, x + dx, y, -4.968, Math.PI / 2);
    }
    bx(.2, .02, .17, x, ys - .01, -4.895); // the seat, its top on the beam's underside
    put(new THREE.ExtrudeGeometry(rib, { depth: .014, bevelEnabled: false }), M.beam, x + .007, ys - .02, -4.98, 0, -Math.PI / 2); // the rib, in the y-z plane
    put(new THREE.PlaneGeometry(.44, .62), shade, x + .012, 3.645, -4.998);
  }
}
// front facade: big panes below, small industrial (Crittall) grid above
const DOOR = { a: -.8, b: .8, h: 2.8 };
{
  const z = Z1, xs = [-8, -6, -4, -2, DOOR.a, DOOR.b, 2, 4, 6, 8];
  for (const x of xs) box(.07, H, .14, M.steel, x, 0, z);
  for (let i = 0; i < xs.length - 1; i++) if (xs[i] !== DOOR.a) box(xs[i + 1] - xs[i] - .07, 2.9, .02, M.glass, (xs[i] + xs[i + 1]) / 2, 0, z);
  box(DOOR.b - DOOR.a - .07, 2.9 - DOOR.h, .02, M.glass, 0, DOOR.h, z);
  box(16, .07, .1, M.steel, 0, 2.9, z); box(16, .05, .1, M.steel, 0, 3.45, z); box(16, .05, .12, M.steel, 0, 0, z); box(16.1, .08, .14, M.steel, 0, H - .08, z);
  box(16, 1.02, .02, M.glass, 0, 2.95, z);
  for (let x = -7.5; x < 8; x += .5) box(.025, 1.02, .05, M.steel, x, 2.95, z);
}
// left facade: glass, with a vertical oak fin screen outside (the striped light inside)
{
  const x = X0;
  for (let z = Z0; z <= Z1 + .01; z += 2) box(.14, H, .07, M.steel, x, 0, z);
  box(.02, 2.9, 10, M.glass, x, 0, 0); box(.02, 1.02, 10, M.glass, x, 2.95, 0);
  box(.1, .07, 10, M.steel, x, 2.9, 0); box(.1, .05, 10, M.steel, x, 3.45, 0); box(.12, .05, 10, M.steel, x, 0, 0);
  for (let z = -4.5; z < 5; z += .5) box(.05, 1.02, .025, M.steel, x, 2.95, z);
  for (let z = -6.5; z <= 1.6; z += .2) box(.12, H, .045, M.oakV, -8.85, 0, z);
  box(.08, .06, 8.2, M.steel, -8.85, H - .06, -2.45); box(.08, .06, 8.2, M.steel, -8.85, 0, -2.45);
}
// right wall: lime plaster with a round moon window
{
  const s = new THREE.Shape(); s.moveTo(-5.15, 0); s.lineTo(5.15, 0); s.lineTo(5.15, H); s.lineTo(-5.15, H); s.closePath();
  const hole = new THREE.Path(); hole.absarc(-2, 1.95, 1.05, 0, Math.PI * 2, true); s.holes.push(hole);
  put(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false, curveSegments: 64 }), M.plaster, X1, 0, 0, 0, Math.PI / 2);
  put(new THREE.CircleGeometry(1.05, 64), M.glass, X1 + .15, 1.95, 2, 0, Math.PI / 2);
  put(new THREE.TorusGeometry(1.05, .025, 8, 96), M.steel, X1 + .02, 1.95, 2, 0, Math.PI / 2);
}
// back wall: board-formed concrete
box(16.6, H, .3, M.board, 0, 0, Z0 - .15);

await breathe();
/* ---------- the door: a tall oak pivot door that swings as you walk up ---------- */
const door = new THREE.Group(); door.position.set(-.5, 0, Z1); scene.add(door);
mesh(meterUV(new THREE.BoxGeometry(1.53, DOOR.h - .02, .07), 1.53, DOOR.h, .07), M.oakV, .5, DOOR.h / 2, 0, door);
for (const s of [-1, 1]) { // a long brass pull each side, on two standoffs
  const bar = mesh(new THREE.CylinderGeometry(.017, .017, 1.3, 20), M.brass, 1.12, 1.15, s * .08, door); if (s > 0) FACADE.pull = bar;
  for (const y of [.62, 1.68]) mesh(new THREE.CylinderGeometry(.009, .009, .05, 12).rotateX(Math.PI / 2), M.brass, 1.12, y, s * .06, door);
}

await breathe();
/* ---------- inside: the bar ---------- */
const BAR = { x: -1.65, z: -2.4, w: 7.5, d: .75, h: 1 }; // 50 cm longer at the register's end (Ethan 2026-11-29: room for the till, the crank and a bigger receipt)
box(BAR.w, BAR.h - .08, BAR.d, M.oak, BAR.x, .08, BAR.z);
box(BAR.w - .1, .08, BAR.d - .1, M.steel, BAR.x, 0, BAR.z - .03);
box(BAR.w + .1, .05, BAR.d + .14, M.terrazzo, BAR.x, BAR.h, BAR.z + .03);
for (let x = BAR.x - BAR.w / 2 + .04; x < BAR.x + BAR.w / 2; x += .075) cyl(.034, .034, BAR.h - .1, M.oakV, x, .09, BAR.z + BAR.d / 2 + .005, 12); // fluted front
const TOP = BAR.h + .05;
const signFont = new Font(await new TTFLoader().loadAsync("assets/sign-800.ttf"));
await breathe();
/* ---------- the espresso machine: NAVY PB 2-group (PLAN-machine-linea.md).
   Machine frame: countertop origin, +z FRONT (groups), -z BACK (raised brass letters), metres.
   ?face=room turns the whole machine; default staff shows its back to the customers. ---------- */
const Q = new URLSearchParams(location.search);
const face = Q.get("face") === "room" ? "room" : "staff";
const MX = -2.6, MZ = face === "staff" ? -2.42 : -2.38, MF = face === "staff" ? Math.PI : 0; // the staff aisle is at -z
const walnutMap = tile(walnutTex, 1.3);
const MC = {
  body: new THREE.MeshPhysicalMaterial({ color: 0x2b4c86, roughness: .3, metalness: .05, clearcoat: 1, clearcoatRoughness: .2 }), // enamel navy (bluer: the golden sun turned the old one purple-black)
  steel: new THREE.MeshPhysicalMaterial({ color: 0xcfd0cd, metalness: 1, ...scan("steel", .4, 1), roughness: .3, anisotropy: .55 }),
  post: std({ color: 0x141414, roughness: .45, metalness: .2 }),
  panel: std({ color: 0x1c2850, roughness: .5, metalness: .05 }), dark: std({ color: 0x1a1918, roughness: .6 }),
  brass: std({ color: 0xc9a253, roughness: .3, roughnessMap: tile(brushedTex, .12), metalness: 1 }), wood: std({ map: walnutMap, roughness: .45 }),
  lit: std({ color: 0xdcbd6c, roughness: .28, roughnessMap: tile(brushedTex, .12), metalness: .9, emissive: 0x94742a, emissiveIntensity: .5 }), // brass on the shaded back: the room light it would catch
  glow: std({ color: 0x3a2a18, emissive: 0xffa548, emissiveIntensity: 1.4 }), brew: std({ color: 0x3a2a18, emissive: 0xffa548, emissiveIntensity: .3 }),
  stream: std({ color: 0x6b3a1c, roughness: .15, emissive: 0x2a1206, transparent: true, opacity: .9 }),
  crema: std({ color: 0xa8683a, roughness: .35 }), paper: std({ color: 0xc49a6c, roughness: .85 }), // kraft paper cups
};
const rbox = (w, h, d, r, mat, x, y0, z) => put(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y0 + h / 2, z);
const tube = (pts, r, mat) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10), mat);
const gaugeTex = (max, step, red, label) => textTex(256, 256, (g, w) => {
  const c = w / 2; g.fillStyle = "#f3eee4"; g.fillRect(0, 0, w, w);
  const ang = (v) => Math.PI * .75 + (v / max) * Math.PI * 1.5; // 0 at lower-left, max at lower-right, clockwise
  g.strokeStyle = "#b8432f"; g.lineWidth = 10; g.beginPath(); g.arc(c, c, 100, ang(red[0]), ang(red[1])); g.stroke();
  g.strokeStyle = "#2a2520"; g.fillStyle = "#2a2520"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '500 26px "Schibsted Grotesk"';
  for (let v = 0; v <= max + 1e-6; v += step / 2) {
    const a = ang(v), big = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    g.lineWidth = big ? 5 : 2.5; g.beginPath(); g.moveTo(c + Math.cos(a) * (big ? 86 : 94), c + Math.sin(a) * (big ? 86 : 94)); g.lineTo(c + Math.cos(a) * 106, c + Math.sin(a) * 106); g.stroke();
    if (big) g.fillText(String(Math.round(v)), c + Math.cos(a) * 64, c + Math.sin(a) * 64);
  }
  g.font = '600 18px "Schibsted Grotesk"'; g.fillText(label, c, c + 62);
});
const PARTS = { groups: 0, portafilters: 0, gauges: 0, needles: 0, wands: 0, slots: 0, rail: false, plates: 0, grinders: 0, bands: [], posts: 0, holes: 0 };
const mg = new THREE.Group(); mg.position.set(MX, TOP, MZ); mg.rotation.y = MF; scene.add(mg); mg.updateMatrixWorld();
XF = mg.matrixWorld.clone();
const GX = [-.13, .13], GZ = .355, GY = .097, TRAY_Y = .162;
const bodyBox = new THREE.Box3(), mm = (v) => Math.round(v * 1000) / 1000;
function shell(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  // Metre UVs, like soft(); measure in the machine frame before put() applies XF.
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); uv.setXY(i, ay >= ax && ay >= az ? p.getX(i) : ax >= az ? p.getZ(i) : p.getX(i), ay >= ax && ay >= az ? p.getZ(i) : p.getY(i)); }
  if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry); if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z); geo.computeBoundingBox(); bodyBox.union(geo.boundingBox);
  put(geo, mat);
}
const profile = (pts, w) => { // folded y/z profile, extruded across x; 1 mm eased edges
  const s = new THREE.Shape(); pts.forEach(([y, z], i) => i ? s.lineTo(-z, y) : s.moveTo(-z, y)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: w - .002, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 2, steps: 1 }).rotateY(Math.PI / 2).translate(-w / 2 + .001, 0, 0);
};
const backBand = (geo) => {
  geo.computeBoundingBox(); const b = geo.boundingBox, p = geo.attributes.position;
  let top = Infinity, bottom = Infinity;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (Math.abs(y - b.max.y) < 1e-6) top = Math.min(top, z); if (Math.abs(y - b.min.y) < 1e-6) bottom = Math.min(bottom, z); }
  PARTS.bands.push({ h: mm(b.max.y - b.min.y), lean: mm(bottom - top) }); shell(geo, MC.body);
};
{
  for (const x of [-.339, .339]) for (const z of [-.279, .279]) shell(new RoundedBoxGeometry(.032, .015, .032, 2, .001), MC.post, x, .0075, z);
  for (const x of [-.346, .346]) { shell(new RoundedBoxGeometry(.018, .509, .018, 2, .001), MC.post, x, .2695, -.286); PARTS.posts++; }
  // Upper lip overhangs the sloping middle; 2 mm seams, base inset 33 mm from the lip.
  backBand(new RoundedBoxGeometry(.674, .155, .006, 2, .001).translate(0, .4385, -.292));
  backBand(profile([[.158, -.261], [.358, -.291], [.358, -.287], [.158, -.257]], .674));
  backBand(new RoundedBoxGeometry(.674, .140, .006, 2, .001).translate(0, .085, -.259));
  shell(new THREE.BoxGeometry(.668, .501, .002), MC.dark, 0, .2655, -.249); // recess behind the seams
  for (const x of [-.349, .349]) { // posts stand 3 mm proud of the side panels
    shell(new RoundedBoxGeometry(.006, .155, .590, 2, .001), MC.body, x, .4385, 0);
    shell(profile([[.158, -.261], [.358, -.291], [.358, .291], [.158, .261]], .006), MC.body, x);
    shell(new RoundedBoxGeometry(.006, .140, .524, 2, .001), MC.body, x, .085, 0);
  }
  shell(new RoundedBoxGeometry(.698, .155, .006, 2, .001), MC.body, 0, .4385, .292);
  shell(new RoundedBoxGeometry(.698, .140, .006, 2, .001), MC.body, 0, .085, .259);
  soft(.644, .202, .006, .001, MC.panel, 0, .157, .259); // recessed working face
  shell(new RoundedBoxGeometry(.710, .008, .590, 2, .001), MC.steel, 0, .520, 0);
  for (const [a, w, cols] of [[-.2935, .323, 13], [.0545, .239, 10]]) for (let row = 0; row < 12; row++) for (let col = 0; col < cols; col++) {
    put(new THREE.CircleGeometry(.0032, 8), MC.post, a + (col + .5) * w / cols, .5241, -.225 + row * .45 / 11, -Math.PI / 2); PARTS.holes++;
  }
  for (const x of [-.351, .351]) {
    shell(new RoundedBoxGeometry(.006, .009, .572, 2, .001), MC.steel, x, .5285, 0);
    // Corner kick-ups are above the measured rail base.
    for (const s of [-1, 1]) put(profile([[.533, s * .230], [.547, s * .279], [.547, s * .285], [.533, s * .241]], .006), MC.steel, x);
  }
  shell(new RoundedBoxGeometry(.696, .009, .006, 2, .001), MC.steel, 0, .5285, -.287);
  PARTS.rail = true;
  const size = bodyBox.getSize(new THREE.Vector3()); PARTS.body = { w: mm(size.x), d: mm(size.z), h: mm(size.y) };
  // Drip tray projects from the base; it is outside the shell measurement.
  soft(.650, .025, .190, .002, MC.body, 0, .130, .350);
  put(new THREE.CylinderGeometry(.0028, .0028, .64, 8), MC.brass, 0, .153, .446, 0, 0, Math.PI / 2);
  box(.6, .004, .16, MC.dark, 0, TRAY_Y - .006, .350);
  for (let x = -.29; x <= .291; x += .0145) { box(.0065, .006, .16, M.inox, x, TRAY_Y - .006, .350); PARTS.slots++; }
  // two button banks on the top box's front: a small display, five brass buttons; a warm lamp on the left
  for (const gx of GX) {
    rbox(.04, .014, .004, .002, MC.dark, gx, .403, .297);
    for (const dx of [-.008, .008]) box(.009, .005, .001, MC.glow, gx + dx, .4075, .2995);
    for (const dx of [-.048, -.024, 0, .024, .048]) put(new THREE.CylinderGeometry(.0075, .0075, .006, 20), MC.brass, gx + dx, .381, .298, Math.PI / 2);
  }
  put(new THREE.CylinderGeometry(.0065, .0065, .004, 16), MC.brass, -.196, .412, .297, Math.PI / 2);
  put(new THREE.CylinderGeometry(.004, .004, .002, 12), MC.brew, -.196, .412, .2995, Math.PI / 2);
  for (const gx of GX) { // brass group heads hung under the top box, walnut portafilters
    rbox(.09, .02, .07, .006, MC.brass, gx, .244 + GY, GZ - .04); // neck back into the body
    cyl(.05, .046, .024, MC.brass, gx, .24 + GY, GZ, 32); // group head
    cyl(.046, .046, .006, MC.dark, gx, .234 + GY, GZ, 32); // gasket line
    cyl(.043, .043, .008, MC.brass, gx, .226 + GY, GZ, 32); // collar
    cyl(.041, .036, .022, MC.brass, gx, .204 + GY, GZ, 32); // portafilter basket
    for (const s of [-1, 1]) put(new THREE.CylinderGeometry(.005, .007, .024, 10), MC.brass, gx + s * .013, .19 + GY, GZ);
    const a = Math.PI / 2 + .25, d = [0, Math.cos(a), Math.sin(a)], at = (k) => [gx, .214 + GY + d[1] * k, GZ + .043 + d[2] * k];
    put(new THREE.CylinderGeometry(.01, .012, .05, 14), MC.brass, ...at(.025), a);
    put(new THREE.CylinderGeometry(.021, .015, .13, 20), MC.wood, ...at(.115), a);
    put(new THREE.SphereGeometry(.021, 16, 10), MC.wood, ...at(.18));
    PARTS.groups++; PARTS.portafilters++;
  }
  // one pump gauge on the right of the working face, brass bezel (the needle moves, below)
  put(new THREE.CylinderGeometry(.027, .027, .012, 40), MC.brass, .242, .15 + GY, .268, Math.PI / 2);
  put(new THREE.CircleGeometry(.021, 40), std({ map: gaugeTex(16, 4, [12, 16], "PUMP"), roughness: .25 }), .242, .15 + GY, .2745);
  PARTS.gauges++;
  tube([[-.21, .347, .262], [-.21, .347, .315], [-.212, .332, .335], [-.214, .287, .337]], .005, MC.brass); // hot water tap
  for (const s of [-1, 1]) { // steam: a walnut lever on each front top corner, a brass wand down each outer side
    put(new THREE.CylinderGeometry(.008, .008, .02, 16), MC.brass, s * .322, .397, .300, Math.PI / 2);
    put(new RoundedBoxGeometry(.018, .06, .016, 2, .006), MC.wood, s * .332, .422, .311, 0, 0, -s * .35);
    tube([[s * .322, .359, .295], [s * .337, .327, .350], [s * .352, .257, .375], [s * .358, .197, .380]], .0055, MC.brass);
    put(new THREE.CylinderGeometry(.009, .009, .04, 14), MC.wood, s * .340, .312, .355, -.35, 0, s * .2); // its walnut grip
    cyl(.0065, .005, .018, MC.brass, s * .358, .182, .380, 12);
    PARTS.wands++;
  }
  // the right group's empty cup; the left one's glass tumbler (the shot fills it, below)
  cyl(.04, .04, .005, M.ceramic, GX[1], TRAY_Y, GZ, 28);
  put(new THREE.LatheGeometry([[0, 0], [.022, 0], [.027, .005], [.03, .045], [.028, .045], [.025, .007], [0, .007]].map(([a, b]) => new THREE.Vector2(a, b)), 28), M.ceramic, GX[1], TRAY_Y + .005, GZ);
  put(new THREE.LatheGeometry([[0, 0], [.024, 0], [.027, .006], [.029, .062], [.027, .062], [.025, .008], [0, .008]].map(([a, b]) => new THREE.Vector2(a, b)), 32), M.tint, GX[0], TRAY_Y, GZ);
  // Chat 2: the cup shelf (ref machine-ref-navy-back): walnut board, brass edge on the customer side, 4 brass posts; cups
  // upside down under it and on it. Fixed places, no rand() (seed Gotcha). Each part's box is recorded for machine.mjs S1-S4.
  const SH = PARTS.shelf = { board: null, edge: [], posts: [], cups: [] }, T0 = PARTS.trayTop = .524;
  const rec = (geo, mat, name, x, y, z) => {
    geo.translate(x, y, z); geo.computeBoundingBox(); const b = geo.boundingBox, r = { mat: name, min: b.min.toArray().map(mm), max: b.max.toArray().map(mm) };
    put(geo, mat); return r; // read the box first: put() moves geo to the world
  };
  const B0 = T0 + .125, BZ = -.16; // board underside: room for 2 stacked tumblers
  const board = new RoundedBoxGeometry(.64, .018, .22, 2, .002), bp = board.attributes.position, bn = board.attributes.normal, buv = board.attributes.uv;
  for (let i = 0; i < bp.count; i++) { const ay = Math.abs(bn.getY(i)), ax = Math.abs(bn.getX(i)), az = Math.abs(bn.getZ(i)); buv.setXY(i, ay >= ax && ay >= az ? bp.getX(i) : ax >= az ? bp.getZ(i) : bp.getX(i), ay >= ax && ay >= az ? bp.getZ(i) : bp.getY(i)); }
  SH.board = rec(board, MC.wood, "walnut", 0, B0 + .009, BZ);
  SH.edge.push(rec(new THREE.BoxGeometry(.64, .016, .003), MC.lit, "brass", 0, B0 + .009, BZ - .1115));
  for (const x of [-.3, .3]) for (const z of [BZ - .095, BZ + .095]) SH.posts.push(rec(new THREE.BoxGeometry(.008, .125, .008), MC.lit, "brass", x, T0 + .0625, z));
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 28);
  const capp = (x, y, z, a) => { // a cappuccino cup upside down, its handle turned a rad
    SH.cups.push(rec(lathe([[.047, 0], [.046, .012], [.04, .04], [.027, .06], [.026, .066], [0, .066]]), M.ceramic, "ceramic", x, y, z));
    put(new THREE.TorusGeometry(.016, .005, 6, 12), M.ceramic, x + .052 * Math.cos(a), y + .036, z - .052 * Math.sin(a), 0, a);
  };
  for (const x of [-.15, -.075]) { // glass tumblers, stacked 2 high, upside down
    const g = lathe([[.034, 0], [.031, .08], [.029, .085], [0, .085]]);
    SH.cups.push(rec(g.clone(), M.tint, "glass", x, T0, BZ)); put(g, M.tint, x, T0 + .022, BZ); // the stack counts once
  }
  SH.cups.push(rec(new THREE.CylinderGeometry(.031, .043, .115, 28), MC.paper, "paper", -.25, T0 + .0575, BZ)); // a sleeve of paper cups
  for (let k = 0; k < 5; k++) put(new THREE.TorusGeometry(.043 - k * .0022, .0015, 4, 28), MC.paper, -.25, T0 + .003 + k * .018, BZ, Math.PI / 2);
  capp(.03, T0, BZ, 1.7); capp(.135, T0, BZ - .01, 2.2); capp(.24, T0, BZ, -.6); // under the shelf
  capp(-.2, B0 + .018, BZ, 1.2); capp(-.08, B0 + .018, BZ, 1.57); capp(.04, B0 + .018, BZ, .5); // on it
  // counter props (2026-11-27, machine.mjs K1-K3): the barista's tamping mat + tamper in the gap the counter stop sees
  // (local -x = the room's +x; the +x gap hides behind the machine), the knock box on that grinder's outer side.
  const EDGE = PARTS.edgeZ = MZ - (BAR.z + .03 - (BAR.d + .14) / 2); // the terrazzo's staff edge, machine frame (ponytail: staff facing only)
  const grounds = std({ color: 0x3b2616, roughness: .95 }), U = (rs) => ({ mat: rs[0].mat, min: [0, 1, 2].map((k) => Math.min(...rs.map((r) => r.min[k]))), max: [0, 1, 2].map((k) => Math.max(...rs.map((r) => r.max[k]))) });
  const KX = -.94, KZ = .28, KW = .15, KD = .13, KH = .11, KT = .012; // knock box: walnut walls + floor, open top
  const KN = PARTS.knock = { pucks: [] }, rw = (w, h, d, x, y, z) => rec(new RoundedBoxGeometry(w, h, d, 2, .003), MC.wood, "walnut", x, y, z);
  KN.box = U([rw(KW, KT, KD, KX, KT / 2, KZ), ...[-1, 1].map((s) => rw(KW, KH, KT, KX, KH / 2, KZ + s * (KD - KT) / 2)), ...[-1, 1].map((s) => rw(KT, KH, KD - 2 * KT, KX + s * (KW - KT) / 2, KH / 2, KZ))]);
  box(KW - 2 * KT, .045, KD - 2 * KT, grounds, KX, KT, KZ); // old grounds in the bottom
  KN.bar = rec(new THREE.CylinderGeometry(.011, .011, KW, 20).rotateZ(Math.PI / 2), MC.dark, "rubber", KX, KH - .006, KZ); // the knock bar
  for (const [dx, dz, a] of [[-.03, -.02, .25], [.032, .018, -.35]]) { // 2 spent pucks, tipped where they fell
    const g = new THREE.CylinderGeometry(.029, .029, .018, 24).rotateX(a); KN.pucks.push(rec(g, grounds, "grounds", KX + dx, KT + .045 + .016, KZ + dz));
  }
  const TX = -.5, TW = .19, TD = .15, TH = .014; // the corner tamping mat: its lip hooks over the counter edge
  const TP = PARTS.tamp = {};
  TP.mat = rec(new RoundedBoxGeometry(TW, TH, TD, 2, .004), MC.dark, "rubber", TX, TH / 2, EDGE - TD / 2);
  TP.lip = rec(new RoundedBoxGeometry(TW, .044, .008, 2, .003), MC.dark, "rubber", TX, TH - .022, EDGE + .004);
  TP.base = rec(new THREE.CylinderGeometry(.0292, .0292, .02, 36), MC.steel, "steel", TX + .03, TH + .01, EDGE - .08);
  cyl(.011, .013, .008, MC.brass, TX + .03, TH + .02, EDGE - .08, 20); // brass collar
  TP.handle = rec(lathe([[.012, 0], [.009, .02], [.013, .045], [.019, .062], [.017, .074], [0, .078]]), MC.wood, "walnut", TX + .03, TH + .028, EDGE - .08);
}
XF = null;
const MLETTERS = [];
{
  const glyphs = [..."ETHAN’S COFFEE"].map((ch) => ({ ch, adv: (signFont.data.glyphs[ch]?.ha ?? signFont.data.glyphs[" "]?.ha ?? 300) / signFont.data.resolution }));
  const track = .025, em = .34 / glyphs.reduce((a, g) => a + g.adv + track, -track), bounds = new THREE.Box3();
  let x = 0;
  for (const { ch, adv } of glyphs) {
    if (ch.trim()) {
      const geo = new THREE.ExtrudeGeometry(signFont.generateShapes(ch, em), { depth: .004, bevelEnabled: true, bevelThickness: .0004, bevelSize: .00025, bevelSegments: 2, curveSegments: 6 });
      const m = mesh(geo, MC.lit, -x, 0, -.2956, mg); m.rotation.y = Math.PI; m.userData.ch = ch; MLETTERS.push(m);
      m.updateMatrix(); geo.computeBoundingBox(); bounds.union(geo.boundingBox.clone().applyMatrix4(m.matrix));
    }
    x += (adv + track) * em;
  }
  const c = bounds.getCenter(new THREE.Vector3());
  for (const m of MLETTERS) { m.position.x -= c.x; m.position.y += .4385 - c.y; }
}
// moving parts live in mg (same frame): the left paddle, the pump needle, the streams and the coffee rising in the glass
const paddle = new THREE.Group(); paddle.position.set(GX[0] - .035, .276 + GY, .306); mg.add(paddle); mesh(new RoundedBoxGeometry(.07, .014, .024, 2, .006), MC.wood, .039, 0, 0, paddle);
const pump = new THREE.Group(); pump.position.set(.242, .15 + GY, .276); mg.add(pump); PARTS.needles++;
mesh(new THREE.BoxGeometry(.0022, .03, .0015).translate(0, .011, 0), MC.dark, 0, 0, 0, pump); mesh(new THREE.CylinderGeometry(.004, .004, .003, 12).rotateX(Math.PI / 2), MC.dark, 0, 0, 0, pump);
const NEEDLE = (v, max) => Math.PI * .75 - (v / max) * Math.PI * 1.5; // rotation.z for a value (0 at lower-left)
const CUP_Y = TRAY_Y + .008, CUP_TOP = TRAY_Y + .060, SPOUT_Y = .178 + GY;
const fillM = mesh(new THREE.CylinderGeometry(.0245, .0235, 1, 24).translate(0, .5, 0), M.coffee, GX[0], CUP_Y, GZ, mg);
const cremaM = mesh(new THREE.CylinderGeometry(.0247, .0247, .004, 24), MC.crema, GX[0], CUP_Y, GZ, mg);
const streams = [-1, 1].map((s) => { const m = mesh(new THREE.CylinderGeometry(.0016, .0022, 1, 8).translate(0, -.5, 0), MC.stream, GX[0] + s * .013, SPOUT_Y, GZ, mg); m.castShadow = false; return m; });
const shotCup = mg.localToWorld(new THREE.Vector3(GX[0], CUP_TOP, GZ));
const shot = { on: false, t: 0 };
function shotState() {
  if (!shot.on) return { paddle: 0, needle: 0, flow: 0, fill: 0 };
  if (reduce.matches) return { paddle: 0, needle: 0, flow: 0, fill: 1 };
  const t = shot.t, ss = THREE.MathUtils.smoothstep;
  return { paddle: ss(t, 0, .5) - ss(t, 6.4, 6.9), needle: ss(t, .4, 2) - ss(t, 6.5, 7.3), flow: ss(t, 1.6, 2) - ss(t, 6.2, 6.6), fill: ss(t, 1.8, 6.4) };
}
function showShot() {
  const s = shotState(), top = CUP_Y + .002 + (CUP_TOP - .006 - CUP_Y) * s.fill;
  paddle.rotation.y = -Math.PI / 2 * s.paddle; // rest: points sideways; on: points at the barista
  pump.rotation.z = NEEDLE(9 * s.needle + (s.needle > .9 && motion() ? Math.sin(time * 9) * .12 : 0), 16);
  MC.brew.emissiveIntensity = .3 + 2.2 * s.paddle;
  fillM.visible = cremaM.visible = s.fill > 0; fillM.scale.y = Math.max(.001, top - CUP_Y); cremaM.position.y = top;
  for (const m of streams) { m.visible = s.flow > .02; m.scale.y = Math.max(.001, SPOUT_Y - top); m.scale.x = m.scale.z = .4 + .6 * s.flow; }
  return s;
}
// two BLACK tower grinders (PLAN-grinders.md, Ethan 2026-11-27), centres ±.75 = 30 cm clear of the 710 mm machine (15 cm was "too close"); same facing
// black that stays black in the golden sun: half metal, so little diffuse for the orange sun to tint (0x141517 at metalness .1 read dark brown on the sunlit back)
const GBLACK = new THREE.MeshPhysicalMaterial({ color: 0x0a0b0d, roughness: .35, metalness: .5, clearcoat: .8, clearcoatRoughness: .15 });
// the grinders' beans (PLAN-grinders.md Chat 2; the shelf jars use the fill + glass too): a bean-tile fill seen through the glass + single roasted beans on top
await breathe();
const BT = beanTexture(), beanTile = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.3); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; // 512 px tile = ~17 beans = ~19 cm; the hopper is ~53 cm round
const GFILL = std({ map: beanTile(BT.map, 1), bumpMap: beanTile(BT.bump), bumpScale: 3, roughness: .45 });
const GGLASS = new THREE.MeshPhysicalMaterial({ color: 0x8c8780, roughness: .05, transparent: true, opacity: .12, depthWrite: false }); // smoky clear hopper: M.tint (white, .25, two walls) washed the beans pale
const GBEAN = new THREE.MeshPhysicalMaterial({ vertexColors: true, // each bean its own tone (BEAN_TONES)
  roughness: .45, clearcoat: .3, clearcoatRoughness: .4 });
for (const gx of [-.75, .75]) {
  const o = new THREE.Object3D(); o.position.set(MX + gx, TOP, MZ); o.rotation.y = MF; o.updateMatrixWorld();
  XF = o.matrixWorld.clone();
  // machine.mjs G1-G5: each named part's box in the GRINDER frame, read before put() moves it to the world
  const R = { x: gx, faced: o.rotation.y === MF, top: 0 }; (PARTS.grinder ??= []).push(R);
  const rec = (geo, mat, name) => {
    const b = geo.boundingBox ?? (geo.computeBoundingBox(), geo.boundingBox), r = { min: b.min.toArray().map(mm), max: b.max.toArray().map(mm), steel: mat === MC.steel, shared: mat === M.beans, map: !!(mat.bumpMap || mat.normalMap) };
    R.top = Math.max(R.top, r.max[1]);
    if (name === "body") { R.body = R.body ? { min: R.body.min.map((v, k) => Math.min(v, r.min[k])), max: R.body.max.map((v, k) => Math.max(v, r.max[k])) } : r; const c = mat.color; R.bodyMat = { lum: +(.2126 * c.r + .7152 * c.g + .0722 * c.b).toFixed(4), clearcoat: mat.clearcoat ?? 0 }; }
    else if (name) (R[name] ??= []).push(r);
    if (name === "hopper") { const p = geo.attributes.position; let f = 0; for (let k = 0; k < p.count; k++) if (p.getY(k) < b.min.y + .001) f = Math.max(f, Math.hypot(p.getX(k), p.getZ(k))); R.hopperFootR = mm(f); }
    put(geo, mat);
  };
  buildGrinder(rec, { body: GBLACK, steel: MC.steel, chrome: MC.brass, dark: MC.dark, rubber: MC.dark, tint: GGLASS, beans: GFILL, bean: GBEAN, lit: MC.glow, seed: gx < 0 ? 3 : 8 });
  XF = null; PARTS.grinders++;
}
// pour-over station + kettle
{
  const x = -.05, z = -2.5, kx = .7; // moved .5 m left in Chat 4: the register stands at the bar's end
  box(1, .035, .32, M.oak, x, TOP, z);
  for (const dx of [-.42, .42]) box(.02, .26, .02, M.steel, x + dx, TOP + .035, z);
  box(.9, .015, .12, M.steel, x, TOP + .29, z);
  for (const dx of [-.28, 0, .28]) {
    cyl(.065, .028, .08, M.ceramic, x + dx, TOP + .305, z, 20);
    cyl(.05, .056, .15, M.tint, x + dx, TOP + .035, z, 20); cyl(.047, .052, .055, M.coffee, x + dx, TOP + .04, z, 20);
  }
  cyl(.058, .072, .14, M.steel, kx, TOP, z, 24); cyl(.03, .03, .02, M.steel, kx, TOP + .14, z, 12);
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(kx - .06, TOP + .03, z), new THREE.Vector3(kx - .14, TOP + .1, z), new THREE.Vector3(kx - .17, TOP + .2, z), new THREE.Vector3(kx - .22, TOP + .22, z)]), 12, .007, 8), M.steel);
  put(new THREE.TorusGeometry(.055, .009, 8, 20, Math.PI), M.steel, kx + .07, TOP + .08, z, 0, 0, -Math.PI / 2);
}
// croissants on a cake stand under a glass dome (Ethan 2026-11-28: the cake became croissants, ref `assets/inbox/counter-10.19.56-2026-11-28.png`;
// moved in from x -4.7, where the screen's left edge cut it). machine.mjs P1-P2 read pavilion.pastry (world numbers).
const PASTRY = { mat: null, croissants: [] };
{
  const x = -3.95, z = -2.35, py = TOP + .112, r = .19, h = .24;
  cyl(.035, .055, .1, M.ceramic, x, TOP, z); cyl(.165, .165, .012, M.ceramic, x, TOP + .1, z, 32);
  // rolled dough: a crescent tube whose radius dips into narrow grooves (7 wraps, a little spiral); a dark glossy egg wash on the
  // crests, pale gold in the grooves and underneath. Own hash, no rand(): the seeded shop after it stays the same.
  const DARK = new THREE.Color(0x6e3410), MID = new THREE.Color(0xb0621f), PALE = new THREE.Color(0xe2b16a), hash = (k) => { const s = Math.sin(k * 127.1) * 43758.5; return s - Math.floor(s); };
  const glaze = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .6, clearcoatRoughness: .3 });
  const croissant = (len, k) => {
    const NS = 64, NR = 22, A = 1.9, Rc = len / 2 / Math.sin(A / 2), R = len * .28, pos = [], col = [], idx = [], c = new THREE.Color();
    for (let i = 0; i <= NS; i++) {
      const t = i / NS, ph = (t - .5) * A, s = Math.sin(Math.PI * t), r0 = R * Math.pow(s, .75) + .001;
      const cx = Rc * Math.sin(ph), cz = Rc * (Math.cos(ph) - Math.cos(A / 2)), nx = Math.sin(ph), nz = Math.cos(ph);
      for (let j = 0; j <= NR; j++) {
        const th = -Math.PI / 2 + j / NR * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th); // the seam underneath
        const g = Math.pow((1 + Math.cos(2 * Math.PI * (7 * t + .5 + .15 * th / Math.PI))) / 2, 8), rr = r0 * (1 - .2 * g * (st > 0 ? 1 : .4));
        const off = rr * 1.1 * ct, y = rr * (st > 0 ? .95 * st : .3 * st) + r0 * .3; // flat bottom on the plate
        pos.push(cx + nx * off, y, cz + nz * off);
        const crest = 1 - g, top = Math.max(0, st), n = (hash(k * 31 + i * 7.3 + j) - .5) * .12;
        c.copy(PALE).lerp(MID, Math.min(1, crest * (.55 + .45 * top) + n)).lerp(DARK, Math.max(0, crest * top * .75 + n - .1 * (1 - s)));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingBox(); geo.translate(-(geo.boundingBox.min.x + geo.boundingBox.max.x) / 2, 0, -(geo.boundingBox.min.z + geo.boundingBox.max.z) / 2);
    return geo;
  };
  const lay = (len, k, px, pz, ry, lift = 0) => { const g = croissant(len, k); g.rotateY(ry); g.translate(px, py + lift, pz); g.computeBoundingBox(); PASTRY.croissants.push({ min: g.boundingBox.min.toArray(), max: g.boundingBox.max.toArray() }); put(g, glaze); };
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + .4; lay(.13 + .01 * hash(k), k, x + .07 * Math.cos(a), z + .07 * Math.sin(a), Math.PI / 2 - a); } // bellies out, tips in
  lay(.135, 3, x, z + .005, 1.1, .026); // one on top, resting on the others' tips
  put(new THREE.SphereGeometry(r, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, transparent: true, opacity: .1, depthWrite: false }), x, py, z); // thinner than M.tint: a white film washes what is under it pale (CLAUDE.md Gotchas)
  put(new THREE.SphereGeometry(.016, 16, 10), M.brass, x, py + h + .01, z);
  Object.assign(PASTRY, { mat: glaze, plate: { x, z, y: py, base: TOP, r: .165 }, dome: { r, h } });
}
// cups on saucers for the steam
await breathe();
const cups = [];
const cup = (x, y, z) => { cyl(.06, .06, .008, M.ceramic, x, y, z, 24); cyl(.042, .034, .065, M.ceramic, x, y + .008, z, 24); cyl(.038, .038, .004, M.coffee, x, y + .06, z, 20); put(new THREE.TorusGeometry(.018, .005, 6, 12), M.ceramic, x + .048, y + .042, z); cups.push(new THREE.Vector3(x, y + .07, z)); };
cup(-.95, TOP, -2.15); cup(-1.25, TOP, -2.13);

// back counter + open steel shelving
box(9.2, .88, .6, M.oak, -1.9, 0, -4.65); box(9.25, .04, .63, M.terrazzo, -1.9, .88, -4.65);
box(.6, .012, .4, M.inox, -4.2, .92, -4.65); put(new THREE.CylinderGeometry(.012, .012, .3, 8), M.inox, -4.2, 1.06, -4.86);
for (let i = 0; i < 4; i++) { cyl(.05, .045, .13, M.inox, -.6 + i * .14, .92, -4.62, 16); }
for (const x of [-6.5, -4.25, .25, 2.6]) box(.03, 2.48, .3, M.steel, x, .92, -4.85); // standing on the back counter (they ended in mid-air)
// the middle bay (-4.25 .. .25) holds the chalkboard
await breathe();
const plants = [], plant = (...a) => plants.push(a); // made after the leaf code below (it needs the leaf pictures)
// the back shelves (Ethan 2026-11-28): his 5 SF roasters' bags (look only; fronts in assets/shelf, cropped from `assets/inbox/bag-*-2026-11-28.png`),
// jars of beans and cup stacks, placed BY HAND in groups (the plants keep their old seeded spots). machine.mjs B1-B3 read SHELF.items.
const BAGS = { hedge: [.19, .19, .08, 0x8f2f22], graffeo: [.15, .2, .09, 0xb48a5c], sightglass: [.117, .25, .07, 0x2c4560], fourbarrel: [.14, .22, .07, 0xf1ece3], reveille: [.14, .22, .07, 0xeeeeec] }; // w h d (m, by eye), side colour
const SHELF = { items: [], tex: {}, loaded: () => Object.values(SHELF.tex).filter((t) => t.userData.ok).length };
for (const y of [1.5, 2.2, 2.9]) {
  for (const [a, b] of [[-6.5, -4.25], [.25, 2.6]]) if (a < 0 || y === 2.9) box(b - a, .035, .3, M.oak, (a + b) / 2, y, -4.85); // the right bay below its top shelf = the cork board (Chat 4)
  for (let x = -6.3; x < 2.3;) { // ponytail: the old random filler still draws its numbers (only the plants are placed), so the seeded shop outside stays the same
    const r = rand(), yy = y + .035;
    if (y === 2.9 && r < .3) { if (x <= -4.4 || x >= .2) { cyl(.09, .07, .16, M.ceramic, x + .1, yy, -4.85, 20); plant(x + .1, yy + .16, -4.85, .22, .26, 14); SHELF.items.push({ kind: "pot", y: yy, bay: x < -2 ? "L" : "R", min: [x + .01, yy, -4.94], max: [x + .19, yy + .16, -4.76] }); } x += .42; }
    else { if (r < .45 || r >= .7) rand(); x += r < .45 ? .19 : r < .7 ? .17 : .15; }
    x += .03 + rand() * .12;
  }
}
{
  const CAM = [-1.9, .7], Z = -4.83, kit = {}; // CAM = the counter stop's x, z (STOPS below)
  for (const [name, [w, h, d, side]] of Object.entries(BAGS)) {
    const t = SHELF.tex[name] = new THREE.TextureLoader().load(`assets/shelf/${name}.jpg`, () => { t.userData.ok = true; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const geo = new THREE.BoxGeometry(w, h, d, 10, 14, 1), p = geo.attributes.position, front = geo.groups[4];
    for (let i = 0; i < p.count; i++) { // a pouch: the faces bulge a little in the middle and pinch to a flat seal at the top
      const v = p.getY(i) / h + .5, pinch = v > .8 ? 1 - .85 * (v - .8) / .2 : 1;
      p.setZ(i, p.getZ(i) * pinch * (1 + .25 * Math.cos(p.getX(i) / w * Math.PI)));
    }
    geo.computeVertexNormals();
    const flat = geo.toNonIndexed(), cut = (keep) => { // split off the photo face, so every bag's faces merge into one draw call per material
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(flat.attributes)) { const out = []; for (let i = 0; i < a.count; i++) if (keep === (i >= front.start && i < front.start + front.count)) for (let c = 0; c < a.itemSize; c++) out.push(a.array[i * a.itemSize + c]); g.setAttribute(k, new THREE.Float32BufferAttribute(out, a.itemSize)); }
      return g;
    };
    kit[name] = { w, h, d, face: cut(true), rest: cut(false), side: std({ color: side, roughness: .7 }), front: std({ map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }) }; // a little self-light, like the book covers: the shelf is in shade
  }
  const add = (kind, bay, y, min, max, more) => SHELF.items.push({ kind, bay, y, min, max, ...more });
  // one row, left to right: a roaster's bag, "jar", "cupsN" (N cups high), or a number = extra space (m)
  const row = (bay, y, x, list) => {
    for (const it of list) {
      if (typeof it === "number") { x += it; continue; }
      if (it === "jar") {
        cyl(.055, .055, .2, GGLASS, x + .058, y, Z, 20); cyl(.05, .05, .13, GFILL, x + .058, y + .004, Z, 20); cyl(.058, .058, .03, M.oak, x + .058, y + .2, Z, 20);
        add("jar", bay, y, [x, y, Z - .058], [x + .116, y + .23, Z + .058]); x += .116;
      } else if (it.startsWith("cups")) {
        const n = +it[4]; for (let k = 0; k < n; k++) cyl(.045, .038, .06, k % 2 ? M.ceramic : M.clay, x + .045, y + k * .052, Z, 16);
        add("cups", bay, y, [x, y, Z - .045], [x + .09, y + n * .052 + .008, Z + .045]); x += .09;
      } else {
        const b = kit[it], guess = x + b.w / 2, ry = Math.atan2(CAM[0] - guess, CAM[1] - Z) * .5; // half turned toward the counter
        const hw = b.w / 2 * Math.cos(ry) + b.d * .5 * Math.abs(Math.sin(ry)), cx = x + hw, cy = y + b.h / 2, box3 = new THREE.Box3();
        for (const [g, m] of [[b.face, b.front], [b.rest, b.side]]) { const c = g.clone().rotateY(ry).translate(cx, cy, Z); c.computeBoundingBox(); box3.union(c.boundingBox); put(c, m); }
        const at = (u, v, zz) => [cx + u * Math.cos(ry) + zz * Math.sin(ry), cy + v, Z - u * Math.sin(ry) + zz * Math.cos(ry)];
        add("bag", bay, y, box3.min.toArray(), box3.max.toArray(), { name: it, ry, pts: [at(0, 0, b.d * .63), at(-b.w * .42, 0, b.d * .55), at(b.w * .42, 0, b.d * .55)] }); x = box3.max.x;
      }
      x += .022;
    }
  };
  row("L", 2.935, -6.385, ["fourbarrel", "cups3"]); row("L", 2.935, -5.82, ["sightglass", "sightglass", "jar", "cups2"]); row("L", 2.935, -4.98, ["reveille"]); row("L", 2.935, -4.5, ["cups4"]);
  row("L", 2.235, -6.385, ["hedge", "hedge", .03, "jar", "jar", .03, "sightglass", "sightglass", .03, "cups5", "cups3", .03, "fourbarrel", "fourbarrel", .03, "reveille"]);
  row("L", 1.535, -6.385, ["graffeo", "graffeo", .03, "hedge", .04, "cups4", "cups2", .04, "reveille", "reveille", .04, "jar", "jar", .04, "cups3", .05, "cups5"]);
  row("R", 2.935, .46, ["cups4", "cups2"]); row("R", 2.935, .92, ["jar"]); row("R", 2.935, 1.4, ["hedge", .02, "fourbarrel", "fourbarrel", .02, "graffeo", .03, "jar", "cups3"]);
}
// menu: an oak board on the back wall
{
  const t = textTex(512, 360, (g, w, h) => {
    g.fillStyle = "#2a2520"; g.textBaseline = "alphabetic";
    g.font = 'italic 500 36px "Schibsted Grotesk"'; g.fillText("Menu", 36, 64);
    const rows = [["Espresso", "3.5"], ["Cortado", "4"], ["Flat white", "4.5"], ["Pour over", "5"], ["Hojicha latte", "5"], ["Matcha", "5"]];
    g.font = '500 24px "Schibsted Grotesk"';
    rows.forEach(([a, b], i) => { g.fillText(a, 36, 116 + i * 40); g.textAlign = "right"; g.fillText(b, w - 36, 116 + i * 40); g.textAlign = "left"; });
  });
  box(1.5, 1.05, .04, M.oak, 5.6, 1.9, Z0 + .02);
  const m = mesh(new THREE.PlaneGeometry(1.42, 1), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .9 }), 5.6, 2.42, Z0 + .045);
  m.castShadow = false;
}

// the chalkboard in the shelves' middle bay, in an oak frame (PLAN-redesign.md Phase 3): a blank slate with old chalk
// smudges; the 3 tabs are HTML (main.js / index.html .menu-board), placed over it from the counter stop
{
  const W = 4.1, Hb = 1.35, x = -2, y = 2.33, z = Z0 + .03, s0 = seed; // s0: the smudges must not shift the seeded shop after them
  const slate = canvasTex(1024, (g, s) => {
    g.fillStyle = "#26302b"; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { // wiped chalk: wide soft swirls
      const cx = rand() * s, cy = rand() * s, r = 40 + rand() * 220, gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, `rgba(235,238,230,${.015 + rand() * .045})`); gr.addColorStop(1, "rgba(235,238,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
    g.lineCap = "round";
    for (let i = 0; i < 46; i++) { // eraser strokes
      g.strokeStyle = `rgba(230,233,225,${.02 + rand() * .035})`; g.lineWidth = 18 + rand() * 40;
      const x0 = rand() * s, y0 = rand() * s; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (rand() - .5) * 420, y0 + (rand() - .5) * 90); g.stroke();
    }
    speckle(g, s, 9000, 180, 255, .05, 1.2);
  });
  slate.wrapS = slate.wrapT = THREE.ClampToEdgeWrapping;
  const m = mesh(new THREE.PlaneGeometry(W, Hb), std({ map: slate, roughness: .97 }), x, y, z + .025);
  m.castShadow = false;
  box(W + .2, Hb + .2, .03, M.oak, x, y - Hb / 2 - .1, z); // the frame's backing board
  for (const s of [-1, 1]) { box(W + .2, .07, .05, M.oak, x, y + s * (Hb / 2 + .035) - .035, z + .02); box(.07, Hb, .05, M.oakV, x + s * (W / 2 + .035), y - Hb / 2, z + .02); }
  box(W + .2, .025, .06, M.oak, x, y - Hb / 2 - .045, z + .06); // the chalk ledge, as wide as the frame (its short end read as a dark square)
  ANCHORS.board = { m, stop: "bar" };
  seed = s0;
}

await breathe();
/* ---------- the register stop (PLAN-redesign.md Phase 4, Chat 4): a vintage brass cash register at the bar's end, a black
   receipt printer beside it, a cork board in the back shelves' right bay. The paper is HTML (index.html: the bio on the cork,
   the receipt out of the slot, the links + "Let's get coffee!" on the bar front), placed over these by placeAnchors.
   ring() (main.js, the first real arrival): the crank turns, the drawer slides out and back, the "$0.00" flags pop. ---------- */
const REG = { parts: { keys: 0, flags: "", crank: false, drawer: false, printer: false }, pending: false, t: -1, done: false, flat: false };
{
  const s0 = seed; // the cork's grain draws random numbers: keep the seeded shop after it the same
  const brass = MC.brass, dark = MC.dark, walnut = MC.wood;
  const marble = std({ color: 0xf1eee8, roughness: .18 });
  const rg = new THREE.Group(); rg.position.set(1.178, TOP, -2.31); rg.rotation.y = .42; scene.add(rg); rg.updateMatrixWorld(); // turned toward the stop
  XF = rg.matrixWorld.clone();
  for (const x of [-.19, .19]) for (const z of [-.15, .15]) put(new THREE.SphereGeometry(.016, 16, 10), brass, x, .012, z); // ball feet
  rbox(.44, .022, .38, .006, brass, 0, .02, 0); // plinth
  rbox(.42, .12, .36, .01, brass, 0, .042, 0); // the drawer's cabinet: z -.18 .. .18
  box(.36, .006, .006, dark, 0, .06, .181); box(.36, .006, .006, dark, 0, .155, .181); // the drawer's shadow seams
  box(.4, .016, .075, marble, 0, .162, .165); // the marble change plate
  { // the keyboard: a brass wedge rising to the back, 3 rows of round keys on stems
    const s = new THREE.Shape(); s.moveTo(.13, 0); s.lineTo(-.12, 0); s.lineTo(-.12, .17); s.lineTo(.07, .05); s.closePath(); // (z, y)
    put(new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }), brass, .2, .162, 0, 0, -Math.PI / 2);
    const cap = std({ color: 0xf4efe4, roughness: .35 }), rim = std({ color: 0x15130f, roughness: .4 }), slope = Math.atan2(.12, .19);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 8; k++) {
      const z = .05 - row * .038, y = .162 + .05 + (.07 - z) * (.12 / .19) + .012, x = -.165 + k * .047;
      put(new THREE.CylinderGeometry(.004, .004, .03, 8), brass, x, y - .012, z);
      put(new THREE.CylinderGeometry(.0165, .0165, .004, 20), rim, x, y + .004, z, slope);
      put(new THREE.CylinderGeometry(.0135, .0135, .005, 20), cap, x, y + .006, z, slope);
      REG.parts.keys++;
    }
  }
  rbox(.32, .15, .12, .012, brass, 0, .3, -.12); // the top case behind the keys: z -.18 .. -.06
  put(new THREE.CylinderGeometry(.075, .075, .32, 32, 1, false, 0, Math.PI), brass, 0, .45, -.12, 0, 0, Math.PI / 2); // its arched crown
  for (const x of [-.12, .12]) put(new THREE.SphereGeometry(.018, 16, 10), brass, x, .475, -.12); // finials
  box(.21, .085, .004, dark, 0, .335, -.058); // the flag window, dark inside
  for (const y of [.33, .425]) box(.23, .008, .01, brass, 0, y, -.056); // its brass frame
  XF = null;
  // moving parts: the drawer, the flags, the crank (meshes in rg, so they can move)
  const drawer = new THREE.Group(); drawer.position.z = 0; rg.add(drawer);
  mesh(meterUV(new THREE.BoxGeometry(.36, .085, .012), .36, .085, .012), walnut, 0, .102, .186, drawer); // the walnut drawer front
  mesh(new THREE.BoxGeometry(.34, .07, .3), dark, 0, .1, .03, drawer); // its body (felt coin cups)
  mesh(new THREE.SphereGeometry(.013, 16, 10), brass, 0, .102, .196, drawer); // knob
  const flagTex = textTex(256, 96, (g, w, h) => { g.fillStyle = "#14110d"; g.fillRect(0, 0, w, h); g.fillStyle = "#f4ecdc"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '600 56px "Schibsted Grotesk"'; g.fillText("$0.00", w / 2, h / 2 + 4); });
  const flags = mesh(new THREE.PlaneGeometry(.19, .07).translate(0, .035, 0), std({ map: flagTex, roughness: .5 }), 0, .34, -.0555, rg); flags.castShadow = false;
  REG.parts.flags = "$0.00";
  const base = mesh(new THREE.BoxGeometry(.44, .022, .38), dark, 0, .031, 0, rg); base.visible = false; // its plinth, only measured (register.mjs R10)
  const crank = new THREE.Group(); crank.position.set(.215, .2, -.02); rg.add(crank);
  mesh(new THREE.CylinderGeometry(.04, .044, .022, 32).rotateZ(-Math.PI / 2), MC.lit, .01, 0, 0, crank); // hub, on the till's side
  mesh(new THREE.CylinderGeometry(.016, .016, .03, 20).rotateZ(Math.PI / 2), MC.lit, .022, 0, 0, crank); // its axle
  mesh(new RoundedBoxGeometry(.014, .16, .024, 3, .006), MC.lit, .034, .07, 0, crank); // arm, at rest straight up
  mesh(new THREE.CylinderGeometry(.006, .006, .03, 12).rotateZ(Math.PI / 2), MC.lit, .047, .14, 0, crank); // pin
  REG.handle = mesh(new THREE.CapsuleGeometry(.017, .03, 6, 16).rotateZ(Math.PI / 2), walnut, .0765, .14, 0, crank); // walnut handle
  Object.assign(REG.parts, { crank: true, drawer: true });
  Object.assign(REG, { drawer, flags, crank });

  // the receipt printer: charcoal (M.beam; M.steel read pure black here), a steel tear bar behind the slot, a lid seam, a feed
  // button and a green light that blinks while it prints. The receipt is REAL 3D paper (Ethan 2026-11-29: "comes out of thin air").
  const RW = .418, PW = RW + .05, PH = .115, PD = .2, SLOT = { y: PH + .001, z: .03 };
  const PX = 1.88, pr = new THREE.Group(); pr.position.set(PX, TOP, -2.2); pr.rotation.y = .5; scene.add(pr);
  const shell = mesh(new RoundedBoxGeometry(PW, PH, PD, 4, .014), M.beam, 0, PH / 2, 0, pr);
  mesh(new THREE.BoxGeometry(PW + .001, .0025, PD + .001), dark, 0, PH * .62, 0, pr); // the lid's seam
  mesh(new THREE.BoxGeometry(RW + .014, .004, .016), std({ color: 0x050505, roughness: .9 }), 0, PH - .0005, SLOT.z, pr); // the slot
  mesh(new THREE.BoxGeometry(RW + .017, .008, .003), MC.steel, 0, PH + .003, SLOT.z - .011, pr); // the tear bar
  mesh(new THREE.CylinderGeometry(.009, .009, .004, 24).rotateX(Math.PI / 2), MC.lit, .165, PH * .32, PD / 2 + .001, pr); // the feed button
  const led = mesh(new THREE.SphereGeometry(.0035, 12, 8), std({ color: 0x1b3a22, emissive: 0x58e07a, emissiveIntensity: .8 }), .14, PH * .32, PD / 2, pr); led.castShadow = false;
  { const r = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, "rgba(20,10,4,.75)"); gr.addColorStop(.55, "rgba(20,10,4,.45)"); gr.addColorStop(1, "rgba(20,10,4,0)"); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
    const under = mesh(new THREE.PlaneGeometry(PW * 1.35, PD * 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: r, transparent: true, depthWrite: false }), 0, .0015, 0, pr); under.castShadow = under.receiveShadow = false; } // its contact shadow (the scene has no AO)
  REG.parts.printer = true;

  // the paper: index.html's facts drawn on a canvas, on a strip that bends as it comes out of the slot (feedPaper)
  const facts = document.querySelector("#register .paper-head").innerHTML.split(/<br\s*\/?>/).map((h) => { const d = document.createElement("i"); d.innerHTML = h; return d.textContent.trim(); });
  const CW = 1280, K = CW / RW, FS = .0345 * K, LH = FS * 1.5, MX = .09 * CW, TOOTH = CW / 26; // canvas px per metre; type, line, side margin, torn tooth
  const meas = document.createElement("canvas").getContext("2d"); meas.font = `500 ${FS}px "Schibsted Grotesk"`;
  const ICON = FS * 1.45, rows = facts.map((f) => { // "📍 Bay Area" → its picture, then its words wrapped beside it
    const [icon, ...w] = f.split(" "), lines = []; let line = "";
    for (const x of w) { const n = line ? line + " " + x : x; if (line && meas.measureText(n).width > CW - 2 * MX - ICON) { lines.push(line); line = x; } else line = n; }
    return { icon, lines: [...lines, line] };
  });
  const GAP = FS * .65, PAD = FS * 1.6, nLines = rows.reduce((n, r) => n + r.lines.length, 0), CH = Math.ceil(TOOTH + PAD + nLines * LH + (rows.length - 1) * GAP + PAD * 1.1), RL = CH / K;
  const lineY = []; { let y = TOOTH + PAD; for (const r of rows) { for (const _ of r.lines) { lineY.push(y); y += LH; } y += GAP; } } // each line's top on the canvas
  const ink = textTex(CW, CH, (g) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, CW, CH);
    g.fillStyle = "#1d1a17"; g.textBaseline = "middle"; g.font = meas.font;
    let n = 0;
    for (const r of rows) { g.fillText(r.icon, MX - FS * .1, lineY[n] + LH / 2); for (const l of r.lines) g.fillText(l, MX + ICON, lineY[n++] + LH / 2); }
    g.globalCompositeOperation = "saturation"; g.fillStyle = "#808080"; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = "source-over"; // a thermal printer has one ink: the little pictures print grey
    g.globalCompositeOperation = "destination-out"; g.beginPath(); // the torn top edge
    for (let x = 0; x < CW; x += TOOTH) { g.moveTo(x, 0); g.lineTo(x + TOOTH / 2, TOOTH * .6); g.lineTo(x + TOOTH, 0); } g.fill();
  });
  const strip = new THREE.PlaneGeometry(RW, RL, 1, 100), paperMat = std({ map: ink, color: 0xfff8ea, roughness: .92, alphaTest: .5, side: THREE.DoubleSide, emissive: 0xfff4e0, emissiveMap: ink, emissiveIntensity: .34 });
  const paper = mesh(strip, paperMat, 0, SLOT.y, SLOT.z, pr); paper.frustumCulled = false; paper.castShadow = true;
  const restBox = mesh(strip.clone(), new THREE.MeshBasicMaterial(), 0, SLOT.y, SLOT.z, pr); restBox.visible = false; // the paper's finished shape: where the HTML words lie
  ANCHORS.receipt = { m: restBox, stop: "register" };
  // the strip as `fed` metres of it are out: straight at the slot, leaning back, the free end curled by the roll it came off; `sway` = a small push (radians at the tip)
  //   `twist` = the mouse's hand (REG.press): metres the left top corner goes back (and the right comes forward), none at the slot
  const shape = (geo, fed, sway = 0, twist = 0) => {
    const P = geo.attributes.position, N = 100, ds = fed / N; // ds: only the fed part is sampled for the bend, the rest waits inside the printer
    const ys = [0], zs = [0]; let th = 0;
    for (let i = 1; i <= N; i++) { const s = i * ds, tip = fed - s; th = .04 + 1.15 * Math.max(0, s - .02) + .95 * Math.exp(-tip / .035) + sway * s / RL; ys.push(ys[i - 1] + Math.cos(th) * ds); zs.push(zs[i - 1] - Math.sin(th) * ds); }
    for (let r = 0; r <= N; r++) { // row r of the plane: r = 0 the torn top, N the bottom
      const s = fed - (r / N) * RL, k = Math.max(0, s) / (fed || 1) * N, i = Math.min(N - 1, Math.floor(k)), f = k - i;
      const y = fed > 0 && s > 0 ? ys[i] + (ys[i + 1] - ys[i]) * f : Math.max(-.04, s), z = fed > 0 && s > 0 ? zs[i] + (zs[i + 1] - zs[i]) * f : 0;
      const lean = fed > 0 && s > 0 ? twist * s / fed : 0;
      for (const c of [0, 1]) P.setXYZ(r * 2 + c, (c - .5) * RW, y, z + (c * 2 - 1) * lean);
    }
    P.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingBox();
  };
  shape(restBox.geometry, RL);
  // when each bit comes out: a blank lead, then one burst a line (uneven pauses, like a print head), then the cutter's last push
  const steps = []; { let at = .9, out = (TOOTH + PAD * .6) / K; steps.push([at, .16, out]); at += .24;
    let n = 0; for (const r of rows) r.lines.forEach((_, j) => { out += (LH + (j === r.lines.length - 1 ? GAP : 0)) / K; steps.push([at, .13, out]); at += .13 + [.07, .05, .09, .06][n++ % 4]; });
    steps.push([at + .05, .3, RL]); REG.paperEnd = at + .35; }
  const fedAt = (t) => { let out = 0; for (const [at, d, to] of steps) { if (t < at) break; const k = Math.min(1, (t - at) / d); out += (to - out) * (k * k * (3 - 2 * k)); } return out; };
  // the mouse on the printed paper (Ethan 2026-12-03: "like I'm actually touching it"; the listener is at the end, after `cur`):
  // x -1 left .. 1 right, y 0 top .. 1 bottom of the paper; p = the push (radians at the tip, like sway), w = the twist (m)
  const touch = REG.touch = { on: false, x: 0, y: 0, p: 0, vp: 0, w: 0, vw: 0 };
  REG.press = (dt) => { // every frame: a soft spring toward where the mouse holds the paper; let go = a few wobbles back
    if (!motion() || REG.flat || REG.t >= 0) return Object.assign(touch, { p: 0, vp: 0, w: 0, vw: 0 });
    const P = touch.on ? .08 + .1 * (1 - touch.y) : 0, W = touch.on ? -touch.x * .022 : 0; // a hand near the top bends it more
    touch.vp += (90 * (P - touch.p) - 8 * touch.vp) * dt; touch.p += touch.vp * dt; // ω ≈ 9.5, damping .42: it overshoots a little, like paper
    touch.vw += (90 * (W - touch.w) - 8 * touch.vw) * dt; touch.w += touch.vw * dt;
    if (!touch.on && Math.abs(touch.p) < 1e-4 && Math.abs(touch.vp) < 1e-3 && Math.abs(touch.w) < 1e-5 && Math.abs(touch.vw) < 1e-4) Object.assign(touch, { p: 0, vp: 0, w: 0, vw: 0 });
  };
  let shown = null;
  REG.feed = () => { // every frame: how much paper is out (none until the till rings, all of it once printed or with reduced motion)
    const t = REG.t, on = t >= .9 && t < REG.paperEnd, fed = REG.done || reduce.matches ? RL : t < 0 ? 0 : fedAt(t);
    const since = Math.max(0, t - REG.paperEnd + .05), sway = touch.p + (t < 0 || reduce.matches ? 0 : on ? Math.sin(t * 46) * .012 * Math.min(1, fed / .1) : t > REG.paperEnd ? Math.sin(since * 17) * .06 * Math.exp(-since * 4.5) : 0);
    pr.position.x = PX + (on ? Math.sin(t * 90) * .0004 : 0);
    led.material.emissiveIntensity = on ? (Math.sin(t * 30) > 0 ? 3 : .2) : .8;
    const key = fed.toFixed(5) + sway.toFixed(5) + touch.w.toFixed(5); if (key === shown) return; shown = key;
    shape(strip, fed, sway, touch.w); paper.visible = fed > 0 && !REG.flat;
  };
  REG.paper = () => { // for register.mjs, measured on the mesh: metres in the printer's frame, px from the register stop
    const P = strip.attributes.position, out = []; for (let i = 0; i < P.count; i++) if (P.getY(i) >= -.0001) out.push([P.getY(i), P.getZ(i)]);
    const R = restBox.geometry.attributes.position, rowAt = (y) => { const k = y / CH * 100, i = Math.min(99, Math.floor(k)); boxOf(restBox, "register"); corner.fromBufferAttribute(R, i * 2).lerp(new THREE.Vector3().fromBufferAttribute(R, i * 2 + 2), k - i).applyMatrix4(restBox.matrixWorld).project(scratch); return (1 - corner.y) / 2 * innerHeight; }; // a canvas row's place on screen
    const ysO = out.map((v) => v[0]), r = screenBox("receipt"), fed = REG.done || reduce.matches ? RL : REG.t < 0 ? 0 : fedAt(REG.t);
    const full = { l: r.l, r: r.r, t: r.t, b: r.b, w: r.r - r.l, h: r.b - r.t }, pb = boxOf(shell, "register");
    let moved = 0; for (let i = 0; i < P.count; i++) moved = Math.max(moved, Math.hypot(P.getY(i) - R.getY(i), P.getZ(i) - R.getZ(i))); // off its printed shape (the mouse's hand)
    const side = fed < RL - 1e-6 ? 0 : (R.getZ(0) - P.getZ(0)) - (R.getZ(1) - P.getZ(1)); // top corners: how much further back the left one is pushed than the right
    return { fed, len: RL, low: out.length ? Math.min(...ysO) : 0, high: out.length ? Math.max(...ysO) : 0, curl: fed > 0 ? -Math.min(...out.map((v) => v[1])) : 0, shadow: paper.castShadow,
      facts: rows.map((x) => [x.icon, ...x.lines].join(" ")), px: Math.min(...lineY.map((y) => (rowAt(y + LH) - rowAt(y)) / LH * FS)), margin: MX / CW, leading: LH / FS, box: full, printer: { ...pb, w: pb.r - pb.l, h: pb.b - pb.t }, moved: fed < RL - 1e-6 ? 0 : moved, side, still: REG.t < 0 && !REG.pending && (fed === 0 || fed === RL) };
  };
  REG.look = () => { // for register.mjs: the crank's handle as the stop sees it (a real ray from its middle to the camera), the plaque's colour
    const cam = new THREE.Vector3(...STOPS[REG_STOP].pos), at = new THREE.Vector3(); REG.handle.geometry.computeBoundingSphere(); REG.handle.localToWorld(at.copy(REG.handle.geometry.boundingSphere.center));
    const ray = new THREE.Raycaster(cam, at.clone().sub(cam).normalize(), 0, 10); ray.camera = camera; // sprites need it
    const hit = ray.intersectObject(scene, true).find((h) => h.object.isMesh && h.object.visible), c = REG.plaque.material.color;
    return { till: boxOf(base, "register"), crank: boxOf(REG.handle, "register"), crankSeen: hit?.object === REG.handle || (!!hit && hit.distance > at.distanceTo(cam) - .03), plaque: [c.r, c.g, c.b] };
  };
  Object.assign(REG, { mesh: paper });
  // a navy enamel plaque with a brass rim (Ethan 2026-11-29: the brass button was gold on gold oak) on the wall right of the cork: the links + "Let's get coffee!" (HTML) sit on it
  { const px = 3.075, py = 1.62, pw = .75, ph = .66, pz = Z0 + .03;
    const plaque = REG.plaque = mesh(new THREE.BoxGeometry(pw, ph, .03), std({ color: 0x24365f, roughness: .5, emissive: 0x141f3c, emissiveIntensity: .5 }), px, py, pz + .015);
    for (const sy of [-1, 1]) box(pw + .03, .015, .04, MC.lit, px, py + sy * (ph / 2 + .0075) - .0075, pz + .02);
    for (const sx of [-1, 1]) box(.015, ph, .04, MC.lit, px + sx * (pw / 2 + .0075), py - ph / 2, pz + .02);
    ANCHORS.till = { m: plaque, stop: "register" }; }

  // the cork board in the right bay (x .25 .. 2.5), oak frame like the chalkboard's
  const corkTex = canvasTex(512, (g, s) => {
    g.fillStyle = "#a79a87"; g.fillRect(0, 0, s, s); // calmer (Ethan 2026-11-29): a greyer tan (the golden sun adds the orange), finer grain, less contrast
    for (let i = 0; i < 26000; i++) { const v = rand(); g.fillStyle = v < .5 ? `rgba(96,82,66,${.08 + rand() * .16})` : `rgba(216,204,186,${.07 + rand() * .18})`; g.beginPath(); g.arc(rand() * s, rand() * s, .5 + rand() * 1.3, 0, 7); g.fill(); }
  });
  const W = 2.1, Hc = 1.58, x = 1.425, y = 1.12, z = Z0 + .03;
  const cork = mesh(new THREE.PlaneGeometry(W, Hc), std({ map: tile(corkTex, .7), roughness: 1 }), x, y + Hc / 2, z + .025); cork.castShadow = false;
  box(W + .1, Hc + .1, .03, M.oak, x, y - .05, z);
  for (const sy of [-1, 1]) box(W + .1, .05, .045, M.oak, x, y + Hc / 2 + sy * (Hc / 2 + .025) - .025, z + .02);
  for (const sx of [-1, 1]) box(.05, Hc, .045, M.oakV, x + sx * (W / 2 + .025), y, z + .02);
  ANCHORS.cork = { m: cork, stop: "register" };
  seed = s0;
}
const easeOut = (k) => 1 - (1 - k) ** 3;
function regState() { // the ring's timeline in seconds (animator's call): crank 0-.55, flags drop then pop .4-.75, drawer out .35-.7, back 1.5-1.95
  const t = REG.t; if (t < 0) return { drawer: 0, flags: 1, crank: 0 };
  const seg = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const pop = seg(.4, .75), over = Math.sin(pop * Math.PI) * .14;
  return { crank: easeOut(seg(0, .55)) * Math.PI * 2, drawer: easeOut(seg(.35, .7)) * (1 - smoother(seg(1.5, 1.95))), flags: t < .4 ? 1 - seg(0, .15) : easeOut(pop) + over };
}
function showReg() { const s = regState(); REG.drawer.position.z = s.drawer * .15; REG.flags.scale.y = Math.max(.001, s.flags); REG.crank.rotation.x = s.crank; return s; }

await breathe();
/* ---------- inside: seating ---------- */
const stool = (x, z, h = .72) => { cyl(.17, .17, .04, M.oak, x, h, z, 24); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .78; put(new THREE.CylinderGeometry(.012, .015, h, 8), M.steel, x + Math.cos(a) * .11, h / 2, z + Math.sin(a) * .11); } cyl(.12, .12, .015, M.steel, x, h * .35, z, 20); };
const chair = (x, z, ry) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  mesh(meterUV(new THREE.BoxGeometry(.44, .04, .42), .44, .04, .42), M.oak, 0, .45, 0, g);
  mesh(meterUV(new THREE.BoxGeometry(.44, .2, .03), .44, .2, .03), M.oak, 0, .76, -.2, g).rotation.x = -.12;
  for (const [dx, dz] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) mesh(new THREE.CylinderGeometry(.016, .014, .45, 8), M.oak, dx, .225, dz, g);
  for (const dx of [-.19, .19]) mesh(new THREE.CylinderGeometry(.014, .014, .3, 8), M.oak, dx, .62, -.19, g);
};
const roundTable = (x, z) => { cyl(.36, .36, .03, M.terrazzo, x, .72, z, 40); cyl(.03, .03, .72, M.steel, x, 0, z, 12); cyl(.22, .24, .02, M.steel, x, 0, z, 32); };
// communal table
// A real table (Ethan 2026-11-27): eased oak slabs on OPEN blackened-steel sled frames (4 cm tube: 2 uprights, a top rail,
// a foot rail on the floor). TABLE records what was built (inside.mjs T1-T4, I15). Tops keep their old surface heights.
const TABLE = { top: null, legs: [], benches: [], stack: [], cord: null };
const sled = (x, z, w, h, t = .04) => { // a frame in the z-y plane, centred on (x, z)
  for (const s of [-1, 1]) box(t, h, t, M.steel, x, 0, z + s * (w - t) / 2);
  box(t, t, w - 2 * t, M.steel, x, h - t, z); box(t, t, w - 2 * t, M.steel, x, 0, z);
  return { tubes: 4, thick: t, wide: w, steel: true };
};
soft(3.8, .045, .95, .008, M.oak, -3.2, .725, 1.6); TABLE.top = { h: .045, eased: true, oak: true };
for (const x of [-4.8, -1.6]) TABLE.legs.push(sled(x, 1.6, .8, .725));
for (const z of [.82, 2.38]) { soft(3.6, .04, .36, .006, M.oak, -3.2, .43, z); TABLE.benches.push({ eased: true, oak: true, legs: [-4.7, -1.7].map((x) => sled(x, z, .3, .43)) }); }
cup(-3.6, .77, 1.75);
await breathe();
/* ---------- Ethan's books on the communal table (PLAN-redesign.md Phase 2): real covers. The HTML buttons that open their
   cards sit over them (data-anchor, placeAnchors below); the inside stop looks at them. ---------- */

const covers = [];
const coverMat = (src) => { const t = new THREE.TextureLoader().load(src, () => { t.userData.ok = true; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); covers.push([src, t]); return std({ map: t, roughness: .55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .22 }); }; // a little self-light: a cover in the shade still reads
const pagesMat = std({ color: 0xf1e8d6, roughness: .9 });
function book(src, w, h, d, back, parent) { // a closed book: cover on +z, back cover on -z, spine on -x
  const b = std({ color: back, roughness: .7 });
  const m = mesh(new THREE.BoxGeometry(w, h, d), [pagesMat, b, pagesMat, pagesMat, coverMat(src), b], 0, 0, 0, parent); return m;
}
{ // The book table (Ethan 2026-11-27). Life Stories = a real paperback turned to show its spine, on a thin brass
  // stand, lit by a brass reading lamp; Empire of AI leans up on a walnut rest; a stack of the Reading list's books (real
  // spine colours + titles from content.js). No rand(): the street stays the same.
  await document.fonts.load('600 40px "Schibsted Grotesk"').catch(() => {});
  const CAM = [-.3, 2.55], toCam = (x, z) => Math.atan2(CAM[0] - x, CAM[1] - z); // matches STOPS.inside below
  const Y = new THREE.Vector3(0, 1, 0);
  const rod = (a, b, r, mat, parent) => { const d = b.clone().sub(a), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat, 0, 0, 0, parent);
    m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.normalize()); return m; };
  const canvasTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  const lines = canvasTex(256, 8, (x, w, h) => { x.fillStyle = "#f4ecdc"; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 3) { x.fillStyle = `rgba(110,85,55,${.1 + (i * 7 % 5) / 30})`; x.fillRect(i, 0, 1, h); } });
  const linesY = lines.clone(); linesY.center.set(.5, .5); linesY.rotation = Math.PI / 2; linesY.needsUpdate = true;
  const edgeX = std({ map: lines, roughness: .9 }), edgeY = std({ map: linesY, roughness: .9 }); // page edges: fine paper lines
  const spineText = (bg, ink, ink2, title, author, vertical) => canvasTex(vertical ? 96 : 1024, vertical ? 1024 : 96, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); if (vertical) { x.translate(w / 2, h / 2); x.rotate(Math.PI / 2); x.translate(-h / 2, -w / 2); [w, h] = [h, w]; }
    x.textBaseline = "middle"; x.fillStyle = ink; x.font = `600 ${h * .42}px "Schibsted Grotesk", sans-serif`; x.fillText(title, h * .5, h / 2);
    const tw = x.measureText(title).width; x.fillStyle = ink2 ?? ink; x.globalAlpha = .75; x.font = `500 ${h * .32}px "Schibsted Grotesk", sans-serif`; x.textAlign = "right"; x.fillText(author, w - h * .5, h / 2); });
  { // Life Stories: facing the reader with a small turn so the spine shows (Ethan 2026-11-27: "make it 3d ... still face me"), a thin brass wire stand, a brass reading lamp on it
    const x0 = -1.62, z0 = 1.6, W = .29, H = .435, D = .034;
    const g = new THREE.Group(); g.position.set(x0, .77, z0); g.rotation.y = toCam(x0, z0); scene.add(g);
    const turn = new THREE.Group(); turn.rotation.y = .3; g.add(turn);
    const lift = new THREE.Group(); turn.add(lift);
    const tilt = new THREE.Group(); tilt.position.set(0, .006, .03); tilt.rotation.x = -.22; lift.add(tilt);
    const cover = coverMat("assets/books/life-stories-3d.jpg"); cover.roughness = .32; cover.emissiveIntensity = .2; // paperback gloss; the 3D copy has a BLACK title (Ethan 2026-11-27: the white one was hard to read)
    const spine = std({ map: spineText("#2a4a6a", "#f2ead8", "#c9d6e4", "Life Stories", "Ethan Yap", true), roughness: .4 });
    const back = std({ color: 0x2a4a6a, roughness: .4 });
    const m = mesh(new THREE.BoxGeometry(W, H, D), [edgeX, spine, edgeY, edgeY, cover, back], 0, .008 + H / 2, -D / 2, tilt);
    const B = M.brass; // the wire stand: a front lip, two uprights behind the book, two legs to the table
    rod(new THREE.Vector3(-.135, .006, .006), new THREE.Vector3(.135, .006, .006), .0035, B, tilt);
    for (const s of [-1, 1]) {
      rod(new THREE.Vector3(s * .135, 0, .006), new THREE.Vector3(s * .135, .03, .006), .0035, B, tilt); // lip tips
      rod(new THREE.Vector3(s * .09, 0, -D - .004), new THREE.Vector3(s * .09, .29, -D - .004), .0035, B, tilt); // upright
      tilt.updateMatrix(); const top = new THREE.Vector3(s * .09, .29, -D - .004).applyMatrix4(tilt.matrix);
      rod(top, new THREE.Vector3(s * .1, 0, top.z - .13), .0035, B, lift); // leg
    }
    ANCHORS.lifeStories = { m, stop: "inside", lift };
    // the reading lamp: left of the book, its arm over it, the shade lighting the cover AND the spine
    const L = new THREE.Group(); L.position.set(-.36, 0, .02); g.add(L);
    mesh(new THREE.CylinderGeometry(.06, .066, .016, 32), B, 0, .008, 0, L);
    const top = new THREE.Vector3(0, .5, 0), tip = new THREE.Vector3(.09, .54, .14);
    rod(new THREE.Vector3(0, .016, 0), top, .006, B, L); rod(top, tip, .006, B, L);
    const shade = mesh(new THREE.ConeGeometry(.075, .1, 32, 1, true), std({ color: 0xc9a253, metalness: 1, roughness: .35, side: THREE.DoubleSide }), tip.x, tip.y - .03, tip.z, L);
    scene.updateMatrixWorld(true); const aim = L.worldToLocal(m.getWorldPosition(new THREE.Vector3())); // the cover's middle, in L's frame
    shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim.clone().sub(shade.position).normalize());
    mesh(new THREE.SphereGeometry(.022, 16, 12), std({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 3 }), shade.position.x, shade.position.y, shade.position.z, L);
    const spot = new THREE.SpotLight(0xffcf96, 4, 2.2, .42, .7, 1.3); spot.position.copy(shade.position); L.add(spot); spot.target = m;
    { // its cord: out the back of the base, straight AWAY from the camera across the oak, then off the far edge (the table hides the drop)
      const b = L.getWorldPosition(new THREE.Vector3()), r = .0032, top = .77 + r, edge = 1.6 - .475, V = (x, y, z) => new THREE.Vector3(x, y, z);
      const d = V(b.x - CAM[0], 0, b.z - CAM[1]).normalize(), at = (z) => b.x + d.x * (z - b.z) / d.z; // x where the away-line meets z
      const pts = [V(b.x + d.x * .06, top, b.z + d.z * .06), V(at(b.z - .25), top, b.z - .25), V(at(edge + .03) + .02, top, edge + .03), V(at(edge) + .02, top - .006, edge - .004),
        V(at(edge) + .02, .6, edge - .02), V(at(edge) - .01, .15, edge - .06), V(at(edge) - .06, r, edge - .22), V(at(edge) - .14, r, edge - .4)];
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, r, 8), std({ color: 0x1b1816, roughness: .55 }), 0, 0, 0);
      TABLE.cord = { offEdge: pts.at(-1).y < .01, from: b.toArray() };
    }
  }
  { // Empire of AI: leaning up ~29° on a small walnut rest, cover to the camera
    const x0 = -2.28, z0 = 1.84, Hh = .245, a = .5;
    const g = new THREE.Group(); g.position.set(x0, .77, z0); g.rotation.y = toCam(x0, z0) + .2; scene.add(g);
    const lift = new THREE.Group(); g.add(lift);
    const P = new THREE.Group(); P.position.set(0, 0, .1); P.rotation.x = -Math.PI / 2 + a; lift.add(P);
    const m = book(SITE.reading.cover, .165, Hh, .032, 0x1d1d1f, P); m.position.set(0, Hh / 2, .016);
    m.material[0] = m.material[2] = m.material[3] = edgeX;
    const rh = .8 * Hh * Math.sin(a); mesh(meterUV(new THREE.BoxGeometry(.12, rh, .04), .12, rh, .04), std({ map: tile(walnutTex, .6), roughness: .5 }), 0, rh / 2, .1 - .8 * Hh * Math.cos(a), lift);
    ANCHORS.reading = { m, stop: "inside", lift };
  }
  { // the Reading list's books, stacked, spines to the camera
    const x0 = -1.5, z0 = 1.27, g = new THREE.Group(); g.position.set(x0, .77, z0); g.rotation.y = toCam(x0, z0); scene.add(g);
    let y = 0; const yaw = [.05, -.06, .09, -.04, .02];
    SITE.readingPicks.map((t) => SITE.shelf.find((b) => b.title === t)).filter(Boolean).forEach((b, i) => {
      const L = .19 + (b.h - 14) * .02, T = b.w * .0068, Dd = .15;
      const sp = std({ map: spineText(b.spine, b.ink, b.ink2, b.title, b.author, false), roughness: .6 }), plain = std({ color: b.spine, roughness: .6 });
      const m = mesh(new THREE.BoxGeometry(L, T, Dd), [edgeX, edgeX, plain, plain, sp, edgeX], 0, y + T / 2, 0, g); m.rotation.y = yaw[i % 5]; y += T;
      TABLE.stack.push(b.title);
    });
  }
}
// window ledge along the fin screen
box(.42, .05, 7, M.oak, -7.72, 1.02, -.6);
for (let z = -3.6; z <= 2.6; z += 1.2) { stool(-7.15, z, .74); box(.03, .25, .03, M.steel, -7.85, .78, z + .6); }
cup(-7.72, 1.07, .5);
// long linen bench on the right wall + small tables
box(.5, .42, 8.2, M.oak, 7.6, 0, -.6); box(.46, .1, 8, M.linen, 7.6, .42, -.6);
for (const z of [-3.6, -.4, 3.2]) { roundTable(6.65, z); if (z !== -.4) chair(5.95, z, Math.PI / 2); } // middle table: bench only, keeps the tree ring clear
roundTable(2.9, 3.1); chair(2.9, 3.75, Math.PI); chair(2.25, 3.1, Math.PI / 2);
roundTable(5.1, 3.4); chair(5.1, 2.75, 0);

await breathe();
/* ---------- inside: the tree under the skylight ---------- */
{
  const { x, z } = SKY;
  put(new THREE.LatheGeometry([new THREE.Vector2(.85, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(1.3, .44), new THREE.Vector2(.85, .44), new THREE.Vector2(.85, 0)], 72), M.conc, x, 0, z);
  put(new THREE.LatheGeometry([new THREE.Vector2(.82, 0), new THREE.Vector2(1.36, 0), new THREE.Vector2(1.36, .05), new THREE.Vector2(.82, .05), new THREE.Vector2(.82, 0)], 72), M.oak, x, .44, z);
  cyl(.85, .85, .4, M.soil, x, .02, z, 48);
}
await breathe();
/* ---------- trees, shrubs, bamboo: every leaf is a card with a drawn leaf picture (no blobs) ---------- */
const swaying = [], windTrees = [];
const SUN_VIEW = { value: new THREE.Vector3(0, 0, -1) }, SUN_COL = { value: new THREE.Color() }; // set by the sun below / each frame
// leaf pictures are drawn GREY: the per-leaf colour (vertex or instance colour) gives the real colour
const leafPic = (draw) => { const t = canvasTex(256, (g, s) => draw(g, s)); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
const shade = (g, v) => { g.fillStyle = `rgb(${v},${v},${v})`; };
function mapleLeaf(g, x, y, r, rot, v) { // Acer palmatum: 7 deep, narrow, pointed lobes + a thin stalk
  g.save(); g.translate(x, y); g.rotate(rot);
  g.strokeStyle = `rgb(${v * .7},${v * .7},${v * .7})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r * .7); g.stroke();
  shade(g, v); g.beginPath();
  const lobes = 7, len = [.62, .82, .95, 1, .95, .82, .62];
  for (let i = 0; i < lobes; i++) {
    const a = -Math.PI / 2 + (i - 3) * .46, L = r * len[i];
    const sin0 = a - .23, P = (ang, rr) => [Math.cos(ang) * rr, Math.sin(ang) * rr];
    if (i === 0) g.moveTo(...P(sin0, r * .2));
    g.lineTo(...P(a - .1, L * .5)); g.lineTo(...P(a - .05, L * .8)); g.lineTo(...P(a, L)); g.lineTo(...P(a + .05, L * .8)); g.lineTo(...P(a + .1, L * .5));
    g.lineTo(...P(a + .23, r * .2));
  }
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(0,0,0,.16)"; g.lineWidth = 1;
  for (let i = 0; i < lobes; i++) { const a = -Math.PI / 2 + (i - 3) * .46; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * len[i] * .9, Math.sin(a) * r * len[i] * .9); g.stroke(); }
  g.restore();
}
const mapleTex = leafPic((g, s) => { for (const [x, y, r, rot, v] of [[92, 150, 50, -.5, 205], [168, 140, 52, .45, 235], [128, 92, 58, 0, 250], [70, 84, 40, -.8, 190], [190, 78, 42, .8, 220], [128, 182, 40, .1, 175]]) mapleLeaf(g, x, y, r, rot, v); });
function ovalLeaf(g, x, y, l, w, rot, v) { g.save(); g.translate(x, y); g.rotate(rot); shade(g, v); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * .5, 0, -l); g.quadraticCurveTo(-w, -l * .5, 0, 0); g.fill(); g.strokeStyle = "rgba(0,0,0,.15)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * .9); g.stroke(); g.restore(); }
await breathe();
const sprigTex = leafPic((g, s) => { // small round leaves along a few twigs: shrubs, far trees, shelf plants
  for (const [bx, lean] of [[128, 0], [100, -.35], [156, .35]]) {
    g.strokeStyle = "rgb(120,120,120)"; g.lineWidth = 2; g.beginPath(); g.moveTo(128, 252); g.lineTo(bx + lean * 200, 20); g.stroke();
    for (let k = 0; k < 9; k++) { const t = .15 + k * .095, x = 128 + (bx + lean * 200 - 128) * t, y = 252 - 232 * t, side = k % 2 ? 1 : -1; ovalLeaf(g, x, y, 30 + rand() * 12, 13 + rand() * 5, lean + side * (.7 + rand() * .3), 170 + rand() * 85); }
  }
});
// own randoms (2026-11-26): the old fan drew 21; skipping 21 after keeps every tree built later where it was (seeded scene)
const own = (fn) => { const s0 = seed, r = fn(); seed = s0; return r; }, skip = (n) => { for (let i = 0; i < n; i++) rand(); };
// a bamboo spray (Ethan 2026-11-26 "more realistic"): a thin twig, narrow pointed leaves alternating off it toward the tip, + a tip fan
await breathe();
const bambooTex = own(() => leafPic((g, s) => {
  g.strokeStyle = "rgb(140,140,140)"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(128, 256); g.quadraticCurveTo(122, 140, 134, 24); g.stroke();
  for (let k = 0; k < 6; k++) { const t = .22 + k * .13, x = 128 + (k % 2 ? 4 : -2) * t, y = 256 - 230 * t, side = k % 2 ? 1 : -1; ovalLeaf(g, x, y, 92 + rand() * 30, 9 + rand() * 3, side * (.38 + rand() * .3), 175 + rand() * 80); }
  for (const a of [-.22, .05, .3]) ovalLeaf(g, 133, 34, 30 + rand() * 10, 6 + rand() * 2, a, 200 + rand() * 50);
})); skip(21);
// a leaf material: fake light THROUGH the leaves when you look toward the sun (backlit leaves glow at golden hour)
function leafMat(map, kind, prev, keepFlip = false) {
  const m = std({ map, vertexColors: !prev?.instanced, side: THREE.DoubleSide, alphaTest: .2, alphaToCoverage: true, roughness: .72 }); // a2c (2026-11-26): soft leaf edges, no pixel speckle. Cutoff .2, not .5: far leaves are mip-blurred below .5 and a2c then dropped them all (bare trees)
  m.userData.leaf = kind;
  m.onBeforeCompile = (sh, r) => {
    prev?.fn?.(sh, r); m.userData.shader = sh; // ez-tree's update(time) reads userData.shader (its wind clock)
    sh.uniforms.uSunView = SUN_VIEW; sh.uniforms.uSunCol = SUN_COL; sh.uniforms.uGlow = { value: prev?.glow ?? 0 }; // glow: thin blades let some sun through from ANY side (the front beds)
    let f = "uniform vec3 uSunView;\nuniform vec3 uSunCol;\nuniform float uGlow;\n" + sh.fragmentShader;
    if (!keepFlip) f = f.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replaceAll("normal *= faceDirection;", "")); // crown normals point OUT on both faces
    sh.fragmentShader = f.replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * uSunCol * (pow(max(dot(normalize(-vViewPosition), uSunView), 0.), 4.) + uGlow);\n#include <opaque_fragment>");
  };
  return m;
}
// one colour per leaf, darker deep inside the crown (it gets less light), normals pointing out of the crown so it lights as one soft mass
function paintLeaves(geo, colors, inner = .45) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).multiplyScalar(.5).max(new THREE.Vector3(.01, .01, .01));
  const p = geo.attributes.position, n = geo.attributes.normal, col = new Float32Array(p.count * 3), v = new THREE.Vector3(), o = new THREE.Vector3(), k = new THREE.Color();
  for (let i = 0; i < p.count; i += 8) { // ez-tree "double" leaves = 8 vertices each
    k.set(pick(colors)).offsetHSL((rand() - .5) * .02, (rand() - .5) * .1, (rand() - .5) * .07);
    const d = Math.min(1, v.fromBufferAttribute(p, i).sub(c).divide(r).length()), lit = 1 - inner + inner * d * d;
    for (let j = i; j < Math.min(i + 8, p.count); j++) {
      col[j * 3] = k.r * lit; col[j * 3 + 1] = k.g * lit; col[j * 3 + 2] = k.b * lit;
      o.fromBufferAttribute(p, j).sub(c).divide(r).normalize(); v.fromBufferAttribute(n, j).multiplyScalar(.25).add(o).normalize(); n.setXYZ(j, v.x, v.y, v.z);
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); n.needsUpdate = true;
}
// grow an ez-tree, give it our leaves + lit bark; returns the Tree (its meshes can be shared by copies)
function grow(preset, seed, tweak, map, kind, colors, barkTint = 0xd8c8b4, inner) {
  const t = new Tree(); t.loadPreset(preset); t.options.seed = seed; tweak?.(t.options); t.generate();
  const old = t.leavesMesh.material;
  t.leavesMesh.material = leafMat(map, kind, { fn: old.onBeforeCompile });
  paintLeaves(t.leavesMesh.geometry, colors, inner);
  const ob = t.branchesMesh.material;
  t.branchesMesh.material = std({ map: ob.map, normalMap: ob.normalMap, aoMap: ob.aoMap, color: barkTint, roughness: .92 });
  t.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  windTrees.push(t); return t;
}
function stand(o, x, y, z, h, ry = 0) { // scale to h metres, feet on (x, y, z)
  o.scale.setScalar(1); o.rotation.y = 0; o.position.set(0, 0, 0); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), s = h / (b.max.y - b.min.y);
  o.scale.setScalar(s); o.rotation.y = ry; o.position.set(x, y - b.min.y * s, z); scene.add(o); return o;
}
const copyOf = (t) => { const g = new THREE.Group(); for (const m of [t.branchesMesh, t.leavesMesh]) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = c.receiveShadow = true; g.add(c); } return g; };
// the 4 main trees: JAPANESE MAPLES (Ethan's pick, 2026-11-25): low split trunk, twisting limbs, a wide layered crown, red to orange
const MAPLE = ["#8f1d1a", "#a8231c", "#bf2f1d", "#cf401f", "#dd5522", "#e86a28", "#ef8530"];
const maple = (o, wide) => {
  Object.assign(o.bark, { tint: 0xffffff, textureScale: { x: 1, y: 3 } });
  Object.assign(o.branch, {
    levels: 3, angle: { 1: wide ? 64 : 52, 2: 50, 3: 42 }, children: { 0: 6, 1: 5, 2: 5 },
    force: { direction: { x: 0, y: 1, z: 0 }, strength: wide ? -.02 : -.008 },
    gnarliness: { 0: .16, 1: .24, 2: .2, 3: .12 }, length: { 0: 22, 1: wide ? 26 : 20, 2: 13, 3: 5 },
    radius: { 0: 2, 1: .55, 2: .6, 3: .9 }, sections: { 0: 14, 1: 10, 2: 8, 3: 4 }, segments: { 0: 10, 1: 6, 2: 4, 3: 3 },
    start: { 1: .28, 2: .15, 3: .05 }, taper: { 0: .72, 1: .62, 2: .7, 3: .7 }, twist: { 0: .25, 1: .3, 2: .1, 3: 0 },
  });
  Object.assign(o.leaves, { billboard: "double", angle: 38, count: 16, start: .05, size: 3.4, sizeVariance: .45, alphaTest: .5 });
};
const trees = [];
const mainMaple = (seed, x, y, z, h, wide, colors, ry) => trees.push(stand(grow("Oak Medium", seed, (o) => maple(o, wide), mapleTex, "maple", colors, 0x7d6e66, .5), x, y, z, h, ry));
await breathe();
mainMaple(7, SKY.x, .45, SKY.z, 3.3, false, MAPLE.slice(2), 0); // under the skylight
await breathe();
mainMaple(21, -11.4, -.45, -.5, 4.8, true, MAPLE, .6); // the first screen; moved back 2026-11-26 so all of it shows (Ethan: "cut off")
await breathe();
mainMaple(5, -14, -.45, -3.5, 4.2, true, MAPLE.slice(0, 5), 2);
await breathe();
mainMaple(9, 12.8, -.45, -6.5, 5, true, MAPLE.slice(3), 4);
// shrubs along the plinth: ez-tree bushes with small green leaves
const GREEN = ["#46602f", "#557236", "#62803d", "#6f8a44", "#7c9349"];
await breathe();
const bushes = ["Bush 1", "Bush 2", "Bush 3"].map((b, i) => grow(b, 3 + i, (o) => { o.leaves.size *= 1.5; }, sprigTex, "sprig", GREEN, 0xb0a090, .55));
for (const x of [-8.4, -7.2, -6, -4.6, -3.3, 3.3, 4.6, 6, 7.2, 8.4]) stand(copyOf(pick(bushes)), x + (rand() - .5) * .3, -.45, 6.95 + rand() * .3, .7 + rand() * .35, rand() * 6);
// leaf-card clusters (instanced crossed cards): bamboo tops, shelf plants
const cardGeo = (() => { const a = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); return mergeGeometries([a, a.clone().rotateY(Math.PI / 2)]); })();
function cards(x, y, z, n, map, colors, size, dirFn, parent = scene, glow = 0) {
  const im = new THREE.InstancedMesh(cardGeo, leafMat(map, "card", { instanced: true, glow }, true), n);
  im.position.set(x, y, z);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [px, py, pz, d] = dirFn(i), sc = size * (.7 + rand() * .6);
    q.setFromUnitVectors(up, d.normalize()); q2.setFromAxisAngle(d, rand() * 6.28); q.premultiply(q2);
    m4.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(i, m4);
    im.setColorAt(i, c.set(pick(colors)).offsetHSL((rand() - .5) * .02, 0, (rand() - .5) * .08));
  }
  im.castShadow = im.receiveShadow = true; parent.add(im); return im;
}
await breathe();
const BAMBOO = ["#6f8a3e", "#7d9846", "#8aa24d", "#9aab58", "#647e38"];
skip(9698); // the old bamboo's randoms (26 stems x 373): the far trees + shelf plants stay put; the new grove is below
// far trees to close the horizon: a few ez-tree kinds, copied (shared geometry), lighter detail; the warm haze (fog) softens them
const FAR = [["#5d7436", "#6c8240", "#7a8d47", "#8e8b3f"], ["#6c7d3a", "#8a8a3c", "#a3833a", "#b8762f"], ["#58703a", "#647b40", "#71864a"], ["#7a7f3c", "#9b7a34", "#b0612a", "#86853f"]];
await breathe();
const farKinds = ["Oak Medium", "Ash Medium", "Aspen Medium", "Oak Large"].map((p, i) => grow(p, 30 + i, (o) => { o.branch.sections = { 0: 8, 1: 6, 2: 4, 3: 3 }; o.branch.segments = { 0: 6, 1: 4, 2: 3, 3: 3 }; o.leaves.size *= 2; o.leaves.count = Math.round(o.leaves.count * 1.5); }, sprigTex, "sprig", FAR[i], 0xb0a090, .5));
await breathe();
for (let i = 0; i < 46; i++) {
  const a = rand() * Math.PI * 2, d = 45 + rand() * 55, t = stand(copyOf(farKinds[i % 4]), Math.cos(a) * d, -.45, Math.sin(a) * d, 7 + rand() * 9, rand() * 6);
  t.traverse((m) => { m.castShadow = false; });
}
await breathe();
for (const [x, y, z, r, h, n] of plants) cards(x, y, z, n, sprigTex, ["#5d7a3c", "#6f8a46", "#7f9850", "#4f6a33"], h * .9, () => { const a = rand() * 6.28; return [0, 0, 0, new THREE.Vector3(Math.cos(a) * .6, 1, Math.sin(a) * .6)]; });
// the bamboo grove behind the moon window (REDONE 2026-11-26, Ethan: "more realistic"): each culm leans out of the clump a little,
// ringed nodes, and leaf sprays hang off its upper 60% (drooping, like real Phyllostachys), not a starburst on top. Culm + leaves
// sway together from the ground. Own randoms, so nothing built before or after moves.
await breathe();
const grove = new THREE.Group(); scene.add(grove);
own(() => {
  for (let i = 0; i < 24; i++) {
    const x = 9.6 + rand() * 2.1, z = -.5 + rand() * 4, h = 5.2 + rand() * 2.4, r = .028 + rand() * .012; // tighter than before: room for the right maple
    const rz = -((x - 10.6) * .035 + (rand() - .5) * .05), rx = (z - 1.5) * .035 + (rand() - .5) * .05; // the clump fans out
    const g = new THREE.Group(); g.position.set(x, -.45, z); g.rotation.set(rx, 0, rz); grove.add(g);
    const parts = [new THREE.CylinderGeometry(r * .7, r, h, 10).translate(0, h / 2, 0)];
    for (let k = 1; k < 10; k++) parts.push(new THREE.CylinderGeometry(r * 1.15, r * 1.15, .022, 10).translate(0, h * (k / 10) ** .85, 0)); // nodes
    const culm = new THREE.Mesh(mergeGeometries(parts), M.bamboo); culm.castShadow = culm.receiveShadow = true; g.add(culm);
    cards(0, 0, 0, 64, bambooTex, BAMBOO, .5, () => { const t = .4 + .6 * Math.sqrt(rand()), a = rand() * 6.28;
      return [0, h * t, 0, new THREE.Vector3(Math.cos(a), -.6 + rand() * .75 + (t - .7) * .5, Math.sin(a))]; }, g); // lower sprays droop more
    swaying.push({ g, ph: rand() * 6, rx, rz });
  }
});
// 2 more maples (Ethan 2026-11-26): one in the open ground right of the bamboo ("some space but not too much"), one by the path
await breathe();
own(() => {
  mainMaple(13, 16.2, -.45, -3.2, 3.3, false, MAPLE.slice(1, 6), 1.2); // 16.2, not 16.9: the centred street camera cut it off
  mainMaple(17, -21.6, -.45, -12, 5.5, true, MAPLE.slice(1), 3.4); // the empty lawn far left, seen on wide windows (Ethan 2026-11-27, assets/inbox/tree-gap-2026-11-27.png)
});
await breathe();
/* ---------- the front beds (Ethan 2026-11-26: the red dwarf maple by the path "looks like a blob"; refs
   assets/inbox/plants-ref-2026-11-26.png): two low blackened-steel planters either side of the stepping stones, planted in
   layers like a real garden: feathery grass drifts at the back (their plumes catch the low sun), soft green shrubs in the
   middle, ferns spilling over the front edge. Green against the red maples; all under 1 m so the glass stays open. ---------- */
const bed = new THREE.Group(); scene.add(bed);
own(() => {
  // a grass tuft (fountain grass): 50 fine blades that rise, bend out, and droop at the tips (Codex review: no broad spears)
  const bladeTex = leafPic((g) => {
    for (let k = 0; k < 40; k++) {
      const side = (rand() < .5 ? -1 : 1) * Math.sqrt(rand()), a = Math.abs(side), w = .8 + rand() * .9, x0 = 128 + side * 8;
      const top = 16 + a * 60 + rand() * 30, ex = 128 + side * (70 + a * 55), ey = top + 30 + a * 110 + rand() * 20; // a fountain: each blade peaks, then falls; outer ones fall nearly to the ground
      const c1x = x0 + side * 15, c1y = top + 40, c2x = 128 + side * (40 + a * 70), c2y = top - 30;
      shade(g, 135 + rand() * 110); g.beginPath(); g.moveTo(x0 - w, 256);
      g.bezierCurveTo(c1x - w, c1y, c2x - w * .4, c2y, ex, ey); g.bezierCurveTo(c2x + w * .4, c2y, c1x + w, c1y, x0 + w, 256); g.fill();
    }
  });
  // its seed heads: 3 unbranched stems, each ending in a soft tapered bottlebrush (short hairs, half see-through)
  const plumeTex = leafPic((g) => {
    for (let k = 0; k < 4; k++) {
      const side = (k - 1.5) * .45 + (rand() - .5) * .3, ex = 128 + side * 70, ey = 18 + Math.abs(side) * 40 + rand() * 15, cx = 128 + side * 20, cy = 90;
      const B = (t) => { const u = 1 - t; return [u * u * 128 + 2 * u * t * cx + t * t * ex, u * u * 256 + 2 * u * t * cy + t * t * ey]; };
      g.strokeStyle = "rgb(150,150,150)"; g.lineWidth = 1.1; g.beginPath(); g.moveTo(128, 256); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke();
      for (let h = 0; h < 170; h++) { // the head = the stem's last 17%, widest a third of the way up, fine at the tip
        const t = .83 + rand() * .17, f = (t - .83) / .17, [px, py] = B(t), r = 7 * Math.sin(Math.PI * Math.min(1, f * 1.3 + .1)), a = rand() * 6.28;
        g.strokeStyle = `rgba(240,240,240,${.45 + rand() * .5})`; g.lineWidth = .9; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); g.stroke();
      }
    }
  });
  // a fern frond: a curving stalk with narrow paired leaflets and gaps between them, longest low, tapering to the tip
  const fernTex = leafPic((g) => {
    const P = (t) => [128 + 46 * t * t, 256 - 236 * t]; g.strokeStyle = "rgb(130,130,130)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...P(0));
    for (let t = .05; t <= 1; t += .05) g.lineTo(...P(t)); g.stroke();
    for (let k = 0; k < 18; k++) { const t = .14 + k * .047, [x, y] = P(t), L = 8 + 38 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t * .5);
      for (const s of [-1, 1]) ovalLeaf(g, x, y, L, 2.5 + L * .07, s * (1.3 - t * .35), 160 + rand() * 80); }
  });
  // greens, not bronze: the sun already warms them (Codex review)
  const GRASS = ["#5a6a45", "#748050", "#8a8c5c", "#66724c", "#7d8a56", "#b49a62"], PLUME = ["#b49a62", "#c2ae84", "#d2bf96", "#ab9670"];
  const FERN = ["#6f8a4c", "#7f9a58", "#62803f"], SHRUB = ["#6a7a50", "#5c6e48", "#4c5f3e", "#788a58"];
  const shrubs = ["Bush 1", "Bush 2", "Bush 3"].map((b, i) => grow(b, 41 + i, (o) => { o.leaves.size *= 1.3; o.leaves.count = Math.round(o.leaves.count * 1.4); }, sprigTex, "sprig", SHRUB, 0x8a7a68, .45));
  const steel = M.steel; // the shop's blackened steel (real scan)
  const GLOW = .15; // the low sun shining through the grass blades and plumes
  const ring = (a, lean) => new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean);
  function grass(x, z, h, heads = 1 + (rand() < .5)) { // one clump = blades fanned out into a fountain + 1-2 seed-head cards (4-8 heads)
    cards(x, -.16, z, 24, bladeTex, GRASS, h, () => [0, 0, 0, ring(rand() * 6.28, .05 + rand() * .2)], bed, GLOW); // near upright: the blades' own arch makes the mound
    cards(x, -.16, z, heads, plumeTex, PLUME, h * 1.35, () => [0, 0, 0, ring(rand() * 6.28, .2)], bed, GLOW);
  }
  function fern(x, z, s) { cards(x, -.16, z, 6, fernTex, FERN, s, () => { const a = rand() * 6.28; return [0, 0, 0, ring(a, 2.2 + rand() * 1.2)]; }, bed); }
  function planter(x0, x1, z0, z1) { // a 30 cm blackened-steel box, soil just under its lip
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = .04, h = .22;
    const cap = [];
    for (const [bw, bd, bx, bz] of [[w, t, cx, z0], [w, t, cx, z1], [t, d, x0, cz], [t, d, x1, cz]]) { box(bw, h, bd, steel, bx, -.45, bz); cap.push(new THREE.BoxGeometry(bw + .006, .008, bd + .006).translate(bx, -.45 + h + .004, bz)); }
    FACADE.trim.push(mesh(mergeGeometries(cap), M.brass, 0, 0, 0, bed)); // a thin brass cap on the steel lip
    box(w - t, .2, d - t, M.soil, cx, -.45, cz);
  }
  // LEFT bed, where the maple stood: grass clumps 0.45-0.65 m apart with 2 open gaps, shorter toward the path; 2 shrubs; ferns over the front lip
  planter(-6.6, -1.5, 8.1, 9.7);
  for (const [x, z, h] of [[-6.2, 8.5, .6], [-5.9, 8.78, .5], [-6.3, 8.98, .42], // group 1
    [-4.95, 8.45, .65], [-4.6, 8.72, .55], [-4.25, 8.5, .6], [-4.75, 9.02, .45], // group 2 (gap of soil before it, at x -5.5)
    [-3.0, 8.5, .62], [-2.65, 8.78, .5], [-2.25, 8.55, .48], [-1.88, 8.92, .36]]) grass(x + (rand() - .5) * .08, z, 1.4 * h * (.9 + rand() * .2)); // group 3 (gap at x -3.6); shorter toward the path
  for (const x of [-6.35, -4.6, -2.5]) cards(x, -.16, 9.55, 14, bladeTex, GRASS, .45, () => [0, 0, 0, new THREE.Vector3((rand() - .5) * .6, .9, .45 + rand() * .5)], bed, GLOW);
  const broad = (o, k) => { o.scale.x *= k; o.scale.z *= k; return o; }; // low and broad, not round
  for (const [x, z, h, ry, k] of [[-5.45, 9.2, .5, 1, 1.2], [-3.55, 9.22, .58, 3.5, 1.5]]) bed.add(broad(stand(copyOf(pick(shrubs)), x, -.17, z, h, ry), k));
  for (const [x, s] of [[-6.25, .38], [-5.0, .34], [-3.15, .36], [-1.95, .3]]) fern(x, 9.48, s);
  // RIGHT bed: runs to the shop's right corner (Ethan 2026-11-26 "extend to this side"; assets/inbox/bed-extend-right-2026-11-26.png), shallower than the left one, so the two sides are not a mirror
  planter(1.5, 8.6, 8.1, 9.2);
  for (const [x, z, h] of [[1.9, 8.6, .4], [2.25, 8.42, .55], [2.6, 8.68, .48], [4.1, 8.45, .62], [3.88, 8.75, .46]]) grass(x, z, 1.4 * h); // gap at x 3.1, the shrub in front of it
  bed.add(broad(stand(copyOf(pick(shrubs)), 3.2, -.17, 8.8, .6, 2), 1.7));
  for (const [x, s] of [[1.8, .28], [2.85, .32], [4.15, .3], [5.35, .32], [6.3, .3], [7.45, .34], [8.3, .28]]) fern(x, 9.0, s);
  for (const [x, z, h] of [[4.75, 8.5, .58], [5.1, 8.75, .46], [5.45, 8.45, .64], // the next group
    [6.75, 8.45, .6], [7.1, 8.72, .5], [7.5, 8.5, .66], [8.25, 8.6, .48]]) grass(x + (rand() - .5) * .08, z, 1.4 * h * (.9 + rand() * .2)); // gaps at x 6.1 and 7.9, shrubs in them
  for (const [x, h, k, ry] of [[6.1, .55, 1.4, 4], [7.95, .46, 1.2, 1.3]]) bed.add(broad(stand(copyOf(pick(shrubs)), x, -.17, 8.8, h, ry), k));
  for (const x of [2.2, 3.5, 5.0, 6.9, 8.1]) cards(x, -.16, 9.05, 12, bladeTex, GRASS, .4, () => [0, 0, 0, new THREE.Vector3((rand() - .5) * .6, .9, .45 + rand() * .5)], bed, GLOW);
});
const near = [["far-left", trees[5]], ["left", trees[1]], ["back-left", trees[2]], ["back-right", trees[3]], ["right", trees[4]], ["front", bed], ["bamboo", grove]].map(([name, o]) => ({ name, o }));
const blobs = () => { let n = 0; scene.traverse((o) => { if (o.isInstancedMesh && o.geometry.type === "IcosahedronGeometry") n++; }); return n; };

await breathe();
/* ---------- outside: porch bench, stools, the sign stone ---------- */
box(3.6, .06, .44, M.oak, -5, .42, 5.72); for (const x of [-6.4, -3.6]) box(.34, .42, .4, M.conc, x, 0, 5.72);
roundTable(4.6, 5.75); stool(3.9, 5.75, .43); stool(5.3, 5.75, .43); // seat top .47 under a .75 table
{
  // the COFFEE sign stone by the path went (Ethan, 2026-11-26): it stood in front of the shop
  // raised brass letters on pins, 1.5 cm off the roof's front face (z 6.7), so each casts its own shadow (2026-11-26, Ethan's pick).
  // assets/sign-800.ttf = Schibsted Grotesk at weight 800 (bolder, Ethan 2026-11-27), cut to the sign's letters (3 KB, SIL OFL)
  const font = signFont, em = .264, track = .139, base = H + (ROOF - .055) / 2 - .095, z = 6.715; // letters (cap .19 m) centred in the band under the black top line
  const glyphs = [...SIGN].map((ch) => ({ ch, adv: (font.data.glyphs[ch]?.ha ?? font.data.glyphs[" "]?.ha ?? 300) * em / font.data.resolution }));
  const width = glyphs.reduce((a, g) => a + g.adv + track, -track);
  let x = -width / 2;
  for (const { ch, adv } of glyphs) {
    if (ch.trim()) {
      const geo = new THREE.ExtrudeGeometry(font.generateShapes(ch, em), { depth: .012, bevelEnabled: true, bevelThickness: .003, bevelSize: .0025, bevelSegments: 2, curveSegments: 6 });
      geo.computeBoundingBox(); FACADE.letters.push(mesh(geo, M.bronze, x, base, z));
    }
    x += adv + track;
  }
  (signMesh = mesh(new THREE.PlaneGeometry(width, .32), new THREE.MeshBasicMaterial(), 0, base + .095, z)).visible = false; // the sign's box, for signOnScreen
}
flush();

await breathe();
/* ---------- lamps: paper globes (Akari) over the tables, spots over the bar ---------- */
const globes = [];
const globeMat = std({ color: 0xfff4e2, emissive: 0xffc27a, emissiveIntensity: 1, roughness: 1 });
const globe = (x, y, z, r = .22) => {
  const g = new THREE.Group(); g.position.set(x, H - .07, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(.004, .004, H - .07 - y), M.steel, 0, -(H - .07 - y) / 2, 0, g).castShadow = false;
  const s = mesh(new THREE.SphereGeometry(r, 32, 20), globeMat, 0, y - (H - .07) - r * .8, 0, g); s.scale.y = .88; s.castShadow = false;
  globes.push({ g, ph: rand() * 6 });
};
for (const x of [-4.5, -3.2, -1.9]) globe(x, 2.45, 1.6, .2);
globe(2.9, 2.55, 3.1, .26); globe(5.1, 2.55, 3.4, .2);
{ // track + spots over the bar
  box(6.8, .03, .03, M.steel, -1.9, H - .42, BAR.z); for (const x of [-5, 1.2]) box(.01, .35, .01, M.steel, x, H - .39, BAR.z);
  for (let x = -4.9; x <= 1.2; x += 1.2) { const s = mesh(new THREE.CylinderGeometry(.045, .05, .16, 16), M.steel, x, H - .5, BAR.z + .08); s.rotation.x = .5; s.castShadow = false; }
  flush();
}
const lamps = [[-3.2, 2.3, 1.6, 1.2], [3.9, 2.3, 3.2, 1], [-2, 3.2, -2.2, 1.4], [-2, 2.6, -4.2, .6], [1.33, 2.5, -1.9, .45]].map(([x, y, z, k]) => { const l = new THREE.PointLight(0xffc68a, 0, 9, 1.6); l.position.set(x, y, z); l.userData.k = k; scene.add(l); return l; });

await breathe();
/* ---------- life: dust in the light, steam off the cups ---------- */
const DUST = small ? 380 : 700;
const dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: softDot, size: .022, color: 0xfff0d6, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending }));
{ const p = new Float32Array(DUST * 3); for (let i = 0; i < DUST; i++) { p[i * 3] = -7.8 + rand() * 15.6; p[i * 3 + 1] = .2 + rand() * 3.6; p[i * 3 + 2] = -4.8 + rand() * 9.6; } dust.geometry.setAttribute("position", new THREE.BufferAttribute(p, 3)); }
scene.add(dust);
const steamMat = new THREE.SpriteMaterial({ map: softDot, color: 0xffffff, transparent: true, opacity: .0, depthWrite: false });
const shotSteam = [0, 1, 2].map((k) => { const s = new THREE.Sprite(steamMat.clone()); s.userData = { k }; scene.add(s); return s; });
const steam = cups.flatMap((c) => [0, 1, 2, 3].map((k) => { const s = new THREE.Sprite(steamMat.clone()); s.position.copy(c); s.userData = { c, k }; scene.add(s); return s; }));

await breathe();
/* ---------- sky, sun: golden hour only (Ethan, 2026-11-25: daytime removed) ---------- */
const sky = new Sky(); sky.scale.setScalar(20000); scene.add(sky);
const envScene = new THREE.Scene(), envSky = new Sky(); envSky.scale.setScalar(60); envScene.add(envSky);
// the physical sky turns blue-grey AWAY from the sun (where the first screen looks); warm the whole dome like a sunset photo, most at the horizon
for (const k of [sky, envSky]) {
  k.material.uniforms.uWarmSky = { value: 0 };
  k.material.fragmentShader = "uniform float uWarmSky;\n" + k.material.fragmentShader.replace("gl_FragColor = vec4( retColor, 1.0 );",
    "float hz = 1. - smoothstep(0., .45, direction.y); retColor = mix(retColor, dot(retColor, vec3(.3, .59, .11)) * vec3(1.75, 1.05, .5) * (1. + .35 * hz), uWarmSky * (.35 + .55 * hz));\n\t\t\tgl_FragColor = vec4( retColor, 1.0 );");
}
const envGround = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9a9070 })); envGround.position.y = -1; envScene.add(envGround);
const pmrem = new THREE.PMREMGenerator(renderer);
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 120 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
sun.target.position.set(0, 1, 0); scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xffffff, 0x888070, 1); scene.add(hemi);
scene.fog = new THREE.Fog(0xffffff, 35, 260);
// warm low sun, COOL sky fill: warm lit sides + blue-ish shadows is what reads as real golden hour
const GOLD = { el: 8, az: -60, sun: "#ff9b52", sunI: 7, sky: "#a9b8dc", gnd: "#9a6e48", hemiI: .38, env: .42, exp: .62, fog: "#f0a878", fogNear: 20, fogFar: 170, turb: 12, ray: 3, mie: .02, mieG: .95, warmSky: 1, lamp: 1, dust: .3, bloom: .2, bloomAt: .95, vig: .3, warm: .5 }; // tuned against refs/golden-hour-ref-*.png
let bloom, grade;
const sunDir = new THREE.Vector3();
let envRT;
function applyGold() { // GOLD is the one place to tune the light (shop.gold({...}) tries values live)
  const g = GOLD, el = THREE.MathUtils.degToRad(g.el), az = THREE.MathUtils.degToRad(g.az);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 60);
  sun.color.set(g.sun); sun.intensity = g.sunI; SUN_COL.value.set(g.sun).multiplyScalar(g.sunI * .35);
  hemi.color.set(g.sky); hemi.groundColor.set(g.gnd); hemi.intensity = g.hemiI;
  scene.environmentIntensity = g.env; renderer.toneMappingExposure = g.exp; scene.fog.color.set(g.fog); scene.fog.near = g.fogNear; scene.fog.far = g.fogFar;
  for (const s of [sky, envSky]) { const u = s.material.uniforms; u.turbidity.value = g.turb; u.rayleigh.value = g.ray; u.mieCoefficient.value = g.mie; u.mieDirectionalG.value = g.mieG; u.sunPosition.value.copy(sunDir); u.uWarmSky.value = g.warmSky; }
  envGround.material.color.set(g.gnd);
  for (const l of lamps) l.intensity = g.lamp * l.userData.k * 2.2;
  globeMat.emissiveIntensity = .25 + g.lamp * 1.1;
  dust.material.opacity = g.dust;
  envRT?.dispose(); envRT = pmrem.fromScene(envScene, .02); scene.environment = envRT.texture;
  bloom && Object.assign(bloom, { strength: g.bloom, threshold: g.bloomAt }); grade && (grade.uniforms.uVig.value = g.vig, grade.uniforms.uWarm.value = g.warm);
}

await breathe();
/* ---------- the walk: main.js go() moves the camera one stop at a time (PLAN-redesign.md Phase 1) ---------- */
// The site's 4 scenes, in main.js HASHES order. via = points the path passes on the way to the NEXT stop.
const STOPS = [
  { name: "street", pos: [0, 1.7, 20.8], look: [0, 2.3, 5], via: [{ pos: [.15, 1.65, 8.6], look: [.1, 1.5, 3] }, { pos: [.25, 1.62, 5.3], look: [-.8, 1.3, 1.6] }] }, // dead centre on the door (Ethan 2026-11-26): motto, sign, door, path and cue on one line; the stepping stones lead to the door; up the path and through it
  { name: "inside", pos: [-.3, 1.45, 2.55], look: [-1.75, .95, 1.5], zoom: 1.2 }, // past the open door, close on Life Stories on the oak table (the book table, 2026-11-27); the bar behind
  { name: "bar", pos: [-1.9, 1.5, .7], look: [-2.1, 1.68, -4.6] }, // square on to the bar and the back wall (Phase 3: the board + tabs); 10 cm lower + tilted up a touch (Ethan 2026-11-28: less bar front, machine.mjs C1)
  { name: "register", pos: [2.6, 1.72, -.5], look: [1.42, 1.48, -4.4], zoom: 1.36 }, // the end of the bar: the brass register in front, the cork board behind (zoom: a longer lens, so the bio on the cork reads)
];
const N = STOPS.length;
const PTS = [], IDX = []; // the curve runs through every stop and its via points; IDX[k] = where stop k sits on it
for (const s of STOPS) { IDX.push(PTS.length); PTS.push(s, ...(s.via ?? [])); }
const posCurve = new THREE.CatmullRomCurve3(PTS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
const lookCurve = new THREE.CatmullRomCurve3(PTS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");
// even walking speed: each stop's place on the path by distance walked (a long path up to the door is not rushed)
const LEN = posCurve.getLengths(400), U = IDX.map((k) => LEN[Math.round((k / (PTS.length - 1)) * 400)] / LEN[400]);
const BAR_STOP = STOPS.findIndex((s) => s.name === "bar");
const REG_STOP = STOPS.findIndex((s) => s.name === "register");
let BASE_FOV = 50; // by window shape (resize); a stop's zoom narrows it
const zoomAt = (s) => { const i = Math.min(Math.floor(s), N - 2), f = s - i; return (STOPS[i].zoom ?? 1) + ((STOPS[i + 1].zoom ?? 1) - (STOPS[i].zoom ?? 1)) * f; };
const fovOf = (z) => THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV) / 2) / z));
const look = new THREE.Vector3();
let cur = 0, tw = null; // cur = where the camera is, 0 (street) .. 1 (register); tw = the move under way
const smoother = (k) => k * k * k * (k * (6 * k - 15) + 10); // smootherstep: starts and stops with no jolt, like a person walking
function goStop(i, ms = 0) { // main.js go(): walk to stop i in ms (0 = cut there)
  const to = i / (N - 1);
  if (!ms || reduce.matches) { tw = null; cur = to; place(); return; }
  tw = { from: cur, to, t0: performance.now(), ms };
}
function place() {
  const s = cur * (N - 1), i = Math.min(Math.floor(s), N - 2), f = s - i;
  const t = posCurve.getUtoTmapping(U[i] + f * (U[i + 1] - U[i]));
  camera.position.copy(posCurve.getPoint(t)); camera.lookAt(look.copy(lookCurve.getPoint(t)));
  door.rotation.y = (1 - THREE.MathUtils.smoothstep(camera.position.z, 6.8, 9.4)) * 1.45; // swings open as you walk up to it
  const atBar = Math.round(s) === BAR_STOP; // arriving at the bar pulls a shot; walking away empties the cup
  if (atBar && !shot.on) { shot.on = true; shot.t = 0; } else if (!atBar) shot.on = false;
  if (REG.pending && !tw && Math.abs(s - REG_STOP) < 1e-6) { REG.pending = false; REG.t = 0; } // landed at the register: ring it up (main.js asked once)
  const fov = fovOf(zoomAt(s)); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
const inside = () => { const p = camera.position; return p.x > X0 && p.x < X1 && p.z > Z0 && p.z < Z1 && p.y < H; };

/* ---------- render ---------- */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType }));
composer.addPass(new RenderPass(scene, camera));
bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .1, .5, 1.1);
grade = new ShaderPass({ // film-like finish: warm highlights, gentle S-curve, a soft vignette
  uniforms: { tDiffuse: { value: null }, uVig: { value: .3 }, uWarm: { value: .5 } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uWarm; varying vec2 vUv;
    void main() { vec3 x = texture2D(tDiffuse, vUv).rgb; float l = dot(x, vec3(.299, .587, .114));
      x = mix(x, x * vec3(1.06, .99, .88), uWarm * smoothstep(.15, .9, l)); // warm the lights
      x = mix(x, x * vec3(.96, .98, 1.05), uWarm * .5 * (1. - smoothstep(.05, .45, l))); // cool the shadows a touch
      x = mix(x, x * x * (3. - 2. * x), .35); // S-curve
      vec2 d = vUv - .5; x *= 1. - uVig * dot(d, d) * 2.2;
      gl_FragColor = vec4(x, 1.); }`,
});
composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);
function resize() {
  camera.aspect = innerWidth / innerHeight; BASE_FOV = camera.aspect < .8 ? 70 : camera.aspect < 1.2 ? 60 : 50; camera.fov = fovOf(zoomAt(cur * (N - 1))); camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
}
addEventListener("resize", resize); resize();
applyGold();

const motion = () => !reduce.matches;
let last = performance.now(), time = 0, drawn = 0;
const dustPos = dust.geometry.attributes.position;
function frame(dt) {
  renderer.info.reset();
  camera.updateMatrixWorld(); SUN_VIEW.value.copy(sunDir).transformDirection(camera.matrixWorldInverse); // backlit leaves glow
  if (motion()) {
    time += dt;
    for (let i = 0; i < DUST; i++) {
      let y = dustPos.getY(i) + dt * (.03 + (i % 7) * .006); if (y > 3.85) y = .2;
      dustPos.setXYZ(i, dustPos.getX(i) + Math.sin(time * .3 + i) * dt * .02, y, dustPos.getZ(i) + Math.cos(time * .25 + i * 1.3) * dt * .02);
    }
    dustPos.needsUpdate = true;
    for (const s of steam) { const { c, k } = s.userData, p = (time * .35 + k / 4) % 1; s.position.set(c.x + Math.sin(time * 1.3 + k * 2) * .015 * p * 3, c.y + p * .32, c.z); s.scale.setScalar(.05 + p * .14); s.material.opacity = Math.sin(p * Math.PI) * .22; }
    if (shot.on) shot.t += dt;
    for (const t of windTrees) t.update(time); // ez-tree's wind sway (a shader clock), still under reduced motion
    for (const { g, ph, rx = 0, rz = 0 } of swaying) { g.rotation.z = rz + Math.sin(time * .7 + ph) * .012; g.rotation.x = rx + Math.cos(time * .55 + ph) * .01; }
    for (const { g, ph } of globes) g.rotation.z = Math.sin(time * .5 + ph) * .006;
  } else for (const s of steam) s.material.opacity = 0;
  if (REG.t >= 0 && motion()) { REG.t += dt; if (REG.t > REG.paperEnd + 1.2) { REG.t = -1; REG.done = true; } }
  REG.press(dt); showReg(); REG.feed();
  const sh = showShot();
  if (motion()) for (const s of shotSteam) { const p = (time * .4 + s.userData.k / 3) % 1; s.position.set(shotCup.x + Math.sin(time * 1.6 + s.userData.k * 2) * .01 * p * 3, shotCup.y + p * .22, shotCup.z); s.scale.setScalar(.03 + p * .09); s.material.opacity = Math.sin(p * Math.PI) * .2 * THREE.MathUtils.smoothstep(sh.fill, .5, 1); }
  else for (const s of shotSteam) s.material.opacity = 0;
  composer.render(dt);
}
const loop = () => {
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
  if (drawn >= 3 && document.documentElement.classList.contains("in-room")) return; // a room covers the whole screen: draw nothing behind it (it cost My Builds half its scroll frames, rooms.mjs K10)
  if (tw) { const k = Math.min(1, (now - tw.t0) / tw.ms); cur = tw.from + (tw.to - tw.from) * smoother(k); if (k === 1) tw = null; }
  place(); frame(dt);
  if (++drawn === 3) document.querySelector(".stage").classList.add("lit"); // frames flow now: fade the canvas in over the still picture (at the first frame the fade was eaten by the freeze and the picture popped)
  for (const a of Object.values(ANCHORS)) if (a.lift) { a.k = reduce.matches ? +!!a.hot : (a.k ?? 0) + (+!!a.hot - (a.k ?? 0)) * Math.min(1, dt * 10); a.lift.position.y = a.k * .025; } // a hovered book rises a little
};

/* Warm up before the first frame: shaders compile off the page's thread (compileAsync), pictures go up to the graphics chip a few
   at a time. Both cover the WHOLE shop, not just what the street sees, so the walk does not hitch at something new either.
   The shaders are the ones for the composer's target (its colours are linear), so compile with it set. */
renderer.setRenderTarget(composer.readBuffer);
const warm = renderer.compileAsync(scene, camera);
renderer.setRenderTarget(null);
await warm; piece = performance.now();
const pics = new Set();
scene.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && v.image && (v.image.complete ?? true)) pics.add(v); });
for (const t of pics) { renderer.initTexture(t); await breathe(); }
for (const pr of renderer.info.programs) { pr.getUniforms(); await breathe(); } // a shader's first use blocks (~90 ms at the counter and the register); have it here
// only now start: the loop's first frame must come after the warm-up, and the visitor may have walked on while it ran
REG.pending = !!document.querySelector("#register .paper.print"); // a deep link to #register rang before this module loaded
goStop(Math.max(0, STOPS.findIndex((s) => s.name === document.documentElement.dataset.scene))); // main.js ran first: start where it says (a deep link)
place(); frame(0); renderer.setAnimationLoop(loop);
const sp = new THREE.Vector3();
const signOnScreen = () => { signMesh.updateMatrixWorld(); const xs = [-1, 1].map((k) => sp.set(k * signMesh.geometry.parameters.width / 2, 0, 0).applyMatrix4(signMesh.matrixWorld).project(camera).x); return { width: (xs[1] - xs[0]) / 2, y: sp.set(0, 0, 0).applyMatrix4(signMesh.matrixWorld).project(camera).y }; };
/* ---------- HTML over 3D (Chat 2's method, for the books, the board's tabs, later the register's paper): each [data-anchor=name]
   element is placed over ANCHORS[name] as seen from its stop. The scenes' words only show once the camera has landed on
   their stop, so the place is worked out once per window size (a scratch camera at the stop), not every frame. ---------- */
const scratch = new THREE.PerspectiveCamera(), corner = new THREE.Vector3();
const screenBox = (name) => ANCHORS[name] ? boxOf(ANCHORS[name].m, ANCHORS[name].stop) : null;
function boxOf(m, stop) { // where a mesh sits on screen (CSS px) when the camera stands at that stop
  const s = STOPS.find((t) => t.name === stop);
  scratch.copy(camera); scratch.fov = fovOf(s.zoom ?? 1); scratch.updateProjectionMatrix(); scratch.position.set(...s.pos); scratch.lookAt(...s.look); scratch.updateMatrixWorld();
  m.updateWorldMatrix(true, false); m.geometry.computeBoundingBox();
  const { min, max } = m.geometry.boundingBox; let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  for (let k = 0; k < 8; k++) {
    corner.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyMatrix4(m.matrixWorld).project(scratch);
    const x = (corner.x + 1) / 2 * innerWidth, y = (1 - corner.y) / 2 * innerHeight;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
  }
  return { l, t, r, b };
}
const anchored = [...document.querySelectorAll("[data-anchor]")];
for (const el of anchored) { const a = ANCHORS[el.dataset.anchor]; if (a?.lift) for (const [ev, on] of [["pointerenter", 1], ["pointerleave", 0], ["focus", 1], ["blur", 0]]) el.addEventListener(ev, () => { a.hot = on; }); }
function placeAnchors() { // phones (≤ 600 px) are not built yet: they keep the flat page (PLAN-redesign.md)
  const on = innerWidth > 600;
  document.querySelector(".stage").classList.toggle("anchored", on);
  REG.flat = parseFloat(getComputedStyle(document.documentElement).fontSize) > 20; REG.mesh.visible = !REG.flat && REG.mesh.visible; // big text: the receipt is the flat HTML paper again, so its words grow too
  document.querySelector(".stage").classList.toggle("flat-paper", REG.flat);
  for (const el of anchored) {
    const b = on && screenBox(el.dataset.anchor); if (!b) { el.removeAttribute("style"); continue; }
    const w = Math.max(44, b.r - b.l), h = Math.max(44, b.b - b.t), x = (b.l + b.r) / 2, y = (b.t + b.b) / 2; // 44 px: a finger / mouse target
    Object.assign(el.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` });
    el.style.setProperty("--aw", `${w}px`);
  }
}
addEventListener("resize", placeAnchors); new ResizeObserver(placeAnchors).observe(document.querySelector(".paper-head")); placeAnchors(); // after resize() above: the camera's aspect is already new
// the mouse on the 3D receipt (REG.press springs it): only standing at the register, never a finger (a finger scrolls the shop)
addEventListener("pointermove", (e) => {
  const here = e.pointerType !== "touch" && !tw && Math.abs(cur * (N - 1) - REG_STOP) < .01 && !!e.target.closest?.(".stage"), b = here && screenBox("receipt");
  const x = b ? (e.clientX - b.l) / (b.r - b.l) * 2 - 1 : 0, y = b ? (e.clientY - b.t) / (b.b - b.t) : 0, on = !!b && Math.abs(x) <= 1 && y >= 0 && y <= 1;
  if (on && REG.touch.on) REG.touch.vw -= (x - REG.touch.x) * .3; // a quick stroke across it flicks it a little
  Object.assign(REG.touch, { on, x, y });
});
document.documentElement.addEventListener("pointerleave", () => { REG.touch.on = false; });
const covered = () => covers.map(([src, t]) => ({ src, loaded: !!t.userData.ok }));
window.pavilion = { ready: true, table: TABLE, pastry: PASTRY, shelf: SHELF, bar: BAR, sign: SIGN, facade: { ...FACADE, mats: { gravel: M.gravel, concrete: M.conc, plaster: M.plaster, steel: M.steel, brass: M.brass, bronze: M.bronze, oak: M.oak } }, goStop, signOnScreen, screenBox, covers: covered, walk: () => ({ cur, moving: !!tw, stop: cur * (N - 1) }), cam: () => camera.position.toArray(), stopPos: (i) => STOPS[i].pos,
  register: { parts: REG.parts, look: () => REG.look(), state: () => regState(), paper: () => REG.paper(), ring: () => { REG.pending = true; } },
  machine: { parts: PARTS, group: mg, face, z: MZ, letters: MLETTERS, top: TOP, shot: () => { const s = shotState(); return { paddle: s.paddle, needle: s.needle, fill: s.fill }; } }, renderer, camera, stops: STOPS, inside, sunElevation: () => GOLD.el, gold: (o) => { Object.assign(GOLD, o); applyGold(); }, sunColor: () => ({ r: sun.color.r, g: sun.color.g, b: sun.color.b }), THREE, blobs, motion, trees, near, top: (o) => new THREE.Box3().setFromObject(o).max.y };
