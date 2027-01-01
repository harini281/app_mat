import * as THREE from "three";

/** Everything in the scene is modelled here from maths. There are no model files. */

/** A round brilliant: table, star, bezel, upper girdle, girdle, lower girdle and pavilion facets. */
export function brilliant(r = 1, sides = 8) {
  const v: number[] = [];
  const at = (rad: number, y: number, a: number) => new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)), mid = a.clone().add(b).add(c);
    const out = n.dot(mid) >= 0 ? [a, b, c] : [a, c, b]; // the stone is convex around its centre, so outward is unambiguous
    out.forEach((p) => v.push(p.x, p.y, p.z));
  };
  const step = (Math.PI * 2) / sides, tableY = 0.34 * r, midY = 0.2 * r, g = 0.03 * r, culet = at(0, -0.86 * r, 0);
  for (let i = 0; i < sides; i++) {
    const a = i * step, h = a + step / 2, b = a + step;
    const t0 = at(0.56 * r, tableY, a), t1 = at(0.56 * r, tableY, b), s0 = at(0.79 * r, midY, h), sPrev = at(0.79 * r, midY, a - step / 2);
    const g0 = at(r, g, a), gh = at(r, g, h), g1 = at(r, g, b), l0 = at(r, -g, a), lh = at(r, -g, h), l1 = at(r, -g, b);
    tri(new THREE.Vector3(0, tableY, 0), t0, t1);      // table
    tri(t0, t1, s0);                                    // star
    tri(t0, s0, g0); tri(t0, sPrev, g0);                // bezel, two halves of a kite
    tri(s0, g0, gh); tri(s0, gh, g1);                   // upper girdle
    for (const [x, y, X, Y] of [[g0, gh, l0, lh], [gh, g1, lh, l1]]) { tri(x, y, X); tri(y, Y, X); }
    const p = at(0.32 * r, -0.6 * r, h);
    tri(l0, lh, p); tri(lh, l1, p);                     // lower girdle
    tri(l0, p, culet); tri(l1, p, culet);               // pavilion mains
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A band turned on a lathe. The inside is gently domed (a comfort fit) and the edges are rounded. */
export function band(radius: number, width: number, depth: number, dome = 0.5, segments = 220) {
  const pts: THREE.Vector2[] = [], n = 40;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / 3.4;
    const x = Math.sign(c) * Math.abs(c) ** e, y = Math.sign(s) * Math.abs(s) ** e;
    pts.push(new THREE.Vector2(radius + x * (depth / 2) * (x > 0 ? 1 + dome * 0.25 * (1 - y * y) : 1), y * (width / 2)));
  }
  return new THREE.LatheGeometry(pts, segments);
}

/** One claw: a tapered tube that leans out from the collet and hooks over the edge of the stone. */
export function claw(r: number) {
  const curve = new THREE.CatmullRomCurve3([[0.42, -1.0], [0.72, -0.5], [0.98, -0.06], [1.02, 0.1], [0.86, 0.2]].map(([x, y]) => new THREE.Vector3(x * r, y * r, 0)));
  const geo = new THREE.TubeGeometry(curve, 40, 0.085 * r, 12, false), p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, c = curve.getPoint(t), k = 1.1 - 0.35 * t - (t > 0.92 ? ((t - 0.92) / 0.08) ** 2 * 0.7 : 0);
    for (let j = 0; j <= 12; j++) { const q = i * 13 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, (p.getZ(q) - c.z) * k + c.z); }
  }
  geo.computeVertexNormals();
  return geo;
}

/** One araliya (frangipani) petal: thick, waxy, one edge curled under, twisted so that five of them overlap. */
export function araliyaPetal() {
  const U = 22, V = 34, pos: number[] = [], col: number[] = [], thick: number[] = [], idx: number[] = [];
  const white = new THREE.Color("#fff6ec"), blush = new THREE.Color("#f3bfc0"), yolk = new THREE.Color("#f0ab2e");
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const t = j / V, u = (i / U) * 2 - 1;
    const w = 0.47 * Math.sin(Math.PI * (0.07 + 0.93 * t ** 0.9)) ** 0.62 * (0.62 + 0.5 * t) * (1 - 0.25 * t ** 6);
    const x = u * w + 0.12 * Math.sin(t * 2.6), y = t * 1.35;
    const curl = u > 0 ? -0.2 * u ** 3 * Math.sin(Math.PI * t) : 0.1 * u * u;
    const z = 0.34 * t - 0.2 * t * t * t + curl + u * 0.2 * (1 - t * 0.6);
    pos.push(x, y, z);
    const c = white.clone().lerp(blush, Math.max(0, Math.abs(u) ** 3 * 0.55 * t + (t - 0.75) * 0.7)).lerp(yolk, THREE.MathUtils.smoothstep(0.46 - t, 0, 0.42));
    col.push(c.r, c.g, c.b);
    thick.push(0.2 + 0.8 * (1 - Math.abs(u) ** 1.6) * (1 - t * 0.65)); // thin at the edges, thick down the middle
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aThick", new THREE.Float32BufferAttribute(thick, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The facet planes of a convex stone (normal, distance), which is all the diamond shader needs to trace light inside it. */
export function facetPlanes(geo: THREE.BufferGeometry) {
  const p = geo.attributes.position, out: THREE.Vector4[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), d = n.dot(a);
    if (!out.some((q) => q.x * n.x + q.y * n.y + q.z * n.z > 0.9995 && Math.abs(q.w - d) < 0.01)) out.push(new THREE.Vector4(n.x, n.y, n.z, d));
  }
  return out;
}
