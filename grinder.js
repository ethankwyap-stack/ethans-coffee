// The grinder (PLAN-grinders.md): a modern on-demand tower after Ethan's ref (assets/inbox/grinder-ref-ethan-2026-11-27.jpg), E65S family; body W/D/H 200/290/380 mm, total H 694 mm.
// Metres, countertop origin below body centre; +Y up, +Z toward the barista. add(geo, mat, name): named parts are measured (machine.mjs G1-G5).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Private fixed PRNG (the shop's rand() must not move: seed Gotcha).
const prng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// Roasted beans seen through the hopper glass, after Ethan's photo (assets/inbox/beans-ref-ethan-2026-11-27.jpg):
// a packed pile (no gaps), mixed light + dark beans, each round (gradient + a glint), about half showing the crease
// with its pale chaff line. Returns { map, bump }: colour + a height tile (bean domes, grooves) for the fill.
export const BEAN_TONES = [[26, 38, 42], [24, 42, 33], [23, 46, 25], [22, 50, 19], [21, 54, 13]]; // hsl: tan → near black, photo avg 87 55 38
export function beanTexture(n = 512) {
  const mk = () => { const c = Object.assign(document.createElement("canvas"), { width: n, height: n }); return [c, c.getContext("2d")]; };
  const [map, g] = mk(), [bump, h] = mk(), r = prng(97);
  g.fillStyle = "#170b05"; g.fillRect(0, 0, n, n); h.fillStyle = "#000"; h.fillRect(0, 0, n, n);
  for (let i = 0; i < 1400; i++) { // ~2.6x the tile's area: later beans lie over earlier ones, like a pile
    const x = r() * n, y = r() * n, a = r() * Math.PI, l = 26 + r() * 8, t = l * (.68 + r() * .12);
    const [hu, sa, li] = BEAN_TONES[Math.floor(r() ** .8 * BEAN_TONES.length)], dl = (r() - .5) * 6, crease = r() < .5, bend = (r() - .5) * .5;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { // drawn 9x so the tile wraps without seams
      for (const [k, H] of [[g, 0], [h, 1]]) {
        k.save(); k.translate(x + dx, y + dy); k.rotate(a);
        k.shadowColor = H ? "transparent" : "rgba(0,0,0,.55)"; k.shadowBlur = H ? 0 : 4; k.shadowOffsetY = H ? 0 : 2; // contact shadow on the bean below
        const gr = k.createRadialGradient(-l * .12, -t * .18, 1, 0, 0, l * .55);
        if (H) { gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#555"); }
        else { gr.addColorStop(0, `hsl(${hu},${sa}%,${li + dl + 9}%)`); gr.addColorStop(.7, `hsl(${hu},${sa}%,${li + dl}%)`); gr.addColorStop(1, `hsl(${hu - 2},${sa}%,${Math.max(4, li + dl - 7)}%)`); }
        k.fillStyle = gr; k.beginPath(); k.ellipse(0, 0, l / 2, t / 2, 0, 0, 7); k.fill();
        k.shadowColor = "transparent";
        if (crease) { // the groove (an S), with the pale chaff line in it
          k.beginPath(); k.moveTo(-l * .42, -t * bend * .3); k.bezierCurveTo(-l * .15, t * (.18 + bend * .2), l * .15, -t * (.18 - bend * .2), l * .42, t * bend * .3);
          k.strokeStyle = H ? "#111" : `hsl(${hu},${sa}%,${Math.max(3, li - 12)}%)`; k.lineWidth = 3.2; k.stroke();
          if (!H) { k.strokeStyle = "rgba(200,160,110,.5)"; k.lineWidth = .9; k.stroke(); }
        } else if (!H) { // a rounded back catches the light
          k.fillStyle = "rgba(255,236,214,.22)"; k.beginPath(); k.ellipse(-l * .12, -t * .2, l * .16, t * .08, -.2, 0, 7); k.fill();
        }
        k.restore();
      }
    }
  }
  return { map, bump };
}

export function buildGrinder(add, P) {
  const { steel, rubber, lit } = P;
  const put = (g, m, name, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const geo = g.index ? g.toNonIndexed() : g;
    geo.computeBoundingBox();
    add(geo, m, name);
  };
  const box = (name, w, h, d, r, m, x, y, z, rx = 0) =>
    put(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), m, name, x, y, z, rx);
  const lathe = (name, pts, m, x = 0, y = 0, z = 0, rx = 0) =>
    put(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 48), m, name, x, y, z, rx);
  // A rounded plan extruded upward keeps 50 mm vertical corners, flat top/bottom.
  const tower = (name, w, d, r, y, h, m, recess = false) => {
    const s = new THREE.Shape(), a = w / 2, b = d / 2;
    s.moveTo(-a + r, -b);
    if (recess) { s.lineTo(-.044, -b); s.lineTo(-.044, -b + .006); s.lineTo(.044, -b + .006); s.lineTo(.044, -b); }
    s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false);
    s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
    s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 24, steps: 1 }).rotateX(-Math.PI / 2);
    // Smooth only the curved side normals; preserve flat caps and recess jambs.
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), dx = Math.abs(x) - (a - r), dz = Math.abs(z) - (b - r);
      if (Math.abs(n.getY(i)) < .1 && dx > 1e-6 && dz > 1e-6) {
        const len = Math.hypot(dx, dz); n.setXYZ(i, Math.sign(x) * dx / len, 0, Math.sign(z) * dz / len);
      }
    }
    put(g, m, name, 0, y, 0);
  };

  for (const x of [-.060, .060]) for (const z of [-.105, .105])
    lathe("feet", [[0, 0], [.011, 0], [.012, .002], [.012, .010], [.010, .012], [0, .012]], rubber, x, 0, z);
  tower("base", .210, .300, .053, .012, .008, P.dark);
  tower("body", .200, .290, .050, .020, .140, P.body);
  tower("body", .200, .290, .050, .160, .150, P.body);
  tower("body", .200, .290, .050, .310, .058, P.body, true);
  tower("band", .203, .293, .0515, .368, .032, steel); // the bright brushed ring round the top (Ethan's ref)
  tower("shoulder", .196, .286, .048, .400, .004, P.dark);
  lathe("collar", [[.030, .404], [.050, .404], [.050, .436], [.030, .436], [.030, .404]], P.dark); // short dark neck under the bowl
  box("gate", .034, .004, .022, .001, steel, 0, .424, -.056); // the shut-off slide's tab, customer side
  // a wide BOWL, not a cone: narrow foot, round belly, near-straight walls
  const bowl = [[.044, .436], [.060, .452], [.077, .482], [.087, .522], [.092, .58], [.094, .672]];
  lathe("hopper", [...bowl, ...bowl.map(([r, y]) => [r - .002, y]).reverse(), bowl[0]], P.tint);
  // beans: a textured fill up to a DOMED top (a hopper heaps in the middle), then single beans resting on that dome
  const RIM = .552, DOME = .04, R0 = .0875, dome = (r) => RIM + DOME * (1 - (r / R0) ** 2);
  lathe("beans", [[0, .437], [.042, .437], [.058, .453], [.075, .483], [.085, .523], [R0, RIM - .003],
    ...[.07, .05, .03, .012, 0].map((r) => [r, dome(r) - .003])], P.beans);
  // One bean: an ellipsoid with a flat face and a groove down it (the crease), 11 x 8 x 6 mm. Pile = packed, no gaps.
  const BEAN = new THREE.SphereGeometry(1, 10, 6), bp = BEAN.attributes.position;
  for (let k = 0; k < bp.count; k++) {
    let y = bp.getY(k); const z = bp.getZ(k);
    if (y < 0) y *= .45; // the flat face
    if (y < -.05 && Math.abs(z) < .32) y += .3 * (1 - Math.abs(z) / .32) * Math.sqrt(Math.max(0, 1 - bp.getX(k) ** 2)); // the groove, deepest mid-bean
    bp.setY(k, y);
  }
  BEAN.scale(.0055, .0032, .004); BEAN.computeVertexNormals();
  const rb = prng(P.seed ?? 1), GOLD = Math.PI * (3 - Math.sqrt(5)), N = 230, col = new THREE.Color();
  for (let i = 0; i < N; i++) { // golden-angle spiral = even packing; jitter so it is not a pattern
    const r = .081 * Math.sqrt((i + .5) / N) + (rb() - .5) * .004, a = i * GOLD + rb() * .5;
    const g = BEAN.clone();
    if (rb() < .5) g.rotateX(Math.PI); // half lie crease-up, half show the rounded back
    g.rotateZ((rb() - .5) * .9); g.rotateX((rb() - .5) * .9); g.rotateY(rb() * Math.PI);
    const [hu, sa, li] = BEAN_TONES[Math.floor(rb() ** .8 * BEAN_TONES.length)];
    col.setHSL(hu / 360, sa / 100, (li + (rb() - .5) * 6) / 100, THREE.SRGBColorSpace);
    const c = new Float32Array(g.attributes.position.count * 3); for (let k = 0; k < c.length; k += 3) col.toArray(c, k);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    put(g, P.bean, "bean", r * Math.cos(a), dome(r) + rb() * .002, r * Math.sin(a));
  }
  lathe("lid", [[0, .672], [.095, .672], [.096, .674], [.096, .684], [.094, .686], [0, .686]], P.dark);
  lathe("lid", [[0, .686], [.011, .686], [.012, .688], [.012, .692], [.010, .694], [0, .694]], P.dark);

  // The notched body band leaves this display genuinely behind the front face.
  box("display", .082, .066, .001, 0, steel, 0, .346, .1395);
  box("display", .078, .062, .0008, 0, P.dark, 0, .346, .1401);
  box("display", .038, .002, .0005, 0, lit, -.010, .351, .141);
  lathe("display", [[0, 0], [.0045, 0], [.0045, .0024], [0, .0024]], P.chrome, .029, .325, .1407, Math.PI / 2);
  box("chute", .058, .030, .016, .002, P.dark, 0, .282, .150);
  const tilt = -.28;
  box("chute", .048, .060, .044, .002, steel, 0, .260, .173, tilt);
  const end = new THREE.Vector3(0, -.030, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt);
  put(new THREE.PlaneGeometry(.032, .028), P.dark, "chute", 0, .260 + end.y - .0002, .173 + end.z, Math.PI / 2 + tilt);
  box("fork", .086, .020, .022, .002, P.dark, 0, .160, .154);
  for (const x of [-.033, .033]) {
    box("fork", .010, .008, .072, .001, steel, x, .159, .192);
    box("fork", .012, .004, .026, .001, rubber, x, .165, .214);
  }
  lathe("tray", [[0, .012], [.117, .012], [.120, .015], [.120, .024], [.117, .028], [.112, .028], [.112, .021], [0, .021]], P.dark, 0, 0, .130);

  box("back-seam", .092, .324, .001, 0, P.dark, 0, .210, -.1455);
  box("back-panel", .088, .1085, .001, 0, P.body, 0, .10525, -.1465);
  box("back-panel", .088, .2085, .001, 0, P.body, 0, .26475, -.1465);
  box("vent", .074, .054, .001, 0, steel, 0, .100, -.1476);
  for (let i = 0; i < 6; i++) box("vent", .060, .002, .001, 0, P.dark, 0, .080 + i * .008, -.1487);
  box("label", .050, .028, .001, 0, steel, 0, .190, -.1476); // the spec label plate, two lines of small print
  for (const [w, y] of [[.034, .196], [.024, .186]]) box("label", w, .003, .0005, 0, P.dark, -(.034 - w) / 2, y, -.1483);
  for (const x of [-.036, .036]) for (const y of [.059, .361])
    lathe("back-fasteners", [[0, 0], [.0018, 0], [.0018, .001], [0, .001]], steel, x, y, -.147, -Math.PI / 2);
  lathe("cord", [[0, 0], [.007, 0], [.007, .008], [.004, .012], [0, .012]], rubber, .025, .043, -.145, -Math.PI / 2);
  const path = new THREE.CatmullRomCurve3([
    [.025, .043, -.154], [.025, .030, -.185], [.035, .012, -.212], [.058, .006, -.241], [.080, .006, -.275]
  ].map((p) => new THREE.Vector3(...p)));
  put(new THREE.TubeGeometry(path, 24, .003, 8, false), rubber, "cord");
}
