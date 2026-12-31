import { THREE, rng, clamp, lerp } from './engine.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const G = (...a) => {
  const g = new THREE.Group();
  a.length && g.add(...a);
  return g;
};
export const cv = (w, h, f, srgb = true, rep) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...rep);
  }
  return t;
};
const noiseT = (sz, oct, seed, rep, con = 1) =>
  cv(
    sz,
    sz,
    (g) => {
      const r = rng(seed);
      g.fillStyle = '#808080';
      g.fillRect(0, 0, sz, sz);
      for (let o = 0; o < oct; o++) {
        const n = 8 << o,
          c = document.createElement('canvas');
        c.width = c.height = n;
        const q = c.getContext('2d'),
          d = q.createImageData(n, n);
        for (let i = 0; i < n * n; i++) {
          const v = r() * 255;
          d.data.set([v, v, v, 255], i * 4);
        }
        q.putImageData(d, 0, 0);
        g.globalAlpha = (con * 0.5) / (o + 1);
        g.imageSmoothingQuality = 'high';
        g.drawImage(c, 0, 0, sz, sz);
      }
    },
    false,
    rep,
  );
const weave = cv(
  64,
  64,
  (g) => {
    g.fillStyle = '#777';
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 8) {
      g.fillStyle = '#aaa';
      g.fillRect(i, 0, 4, 64);
      g.fillStyle = 'rgba(60,60,60,.6)';
      g.fillRect(0, i, 64, 3);
    }
  },
  false,
  [9, 9],
);
export const grit = noiseT(512, 6, 3, [3, 3]),
  crinkle = noiseT(512, 5, 8, [1.3, 1.3]);
const C = {};
export const cloth = (c) =>
  (C['c' + c] ??= new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: 0.95,
    bumpMap: weave,
    bumpScale: 0.25,
    sheen: 0.5,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.35),
  }));
export const skin = (c = '#c79a7e') =>
  (C['s' + c] ??= new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: 0.62,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#ffb59a'),
  }));
export const mat = (c, r = 0.6, m = 0, o = {}) =>
  (C['m' + c + r + m + JSON.stringify(o)] ??= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }));
export const glow = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) });
export const RED = '#c4281a';
export const redRubber = () =>
  (C.rr ??= new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.35 }));
export const m = (g, a, p, r, s) => {
  const x = new THREE.Mesh(g, a);
  x.castShadow = x.receiveShadow = true;
  p && x.position.set(...p);
  r && x.rotation.set(...r);
  if (s != null) Array.isArray(s) ? x.scale.set(...s) : x.scale.setScalar(s);
  return x;
};
export const box = (x, y, z, r = 0.02, n = 3) => new RoundedBoxGeometry(x, y, z, n, Math.min(r, x / 2.01, y / 2.01, z / 2.01));
export const cyl = (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r, n = 28) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
export const lathe = (pts, n = 36) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(pts.length * 6), n);
export const tube = (pts, r, n = 80, closed = false, k = 10) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(...p)),
      closed,
      'centripetal',
    ),
    n,
    r,
    k,
    closed,
  );
// ---------- people: natural proportions, no faces ----------
const limb = (a, b) => {
  const p = [];
  for (let i = 0; i <= 6; i++) {
    const q = ((i / 6) * Math.PI) / 2;
    p.push(new THREE.Vector2(Math.max(0.0001, Math.sin(q) * a), -Math.cos(q) * a));
  }
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    p.push(new THREE.Vector2(lerp(a, b, k) + Math.sin(k * Math.PI) * a * 0.08, k));
  }
  for (let i = 0; i <= 6; i++) {
    const q = ((i / 6) * Math.PI) / 2;
    p.push(new THREE.Vector2(Math.max(0.0001, Math.cos(q) * b), 1 + Math.sin(q) * b));
  }
  return new THREE.LatheGeometry(p, 20);
};
const Y = new THREE.Vector3(0, 1, 0),
  v1 = new THREE.Vector3(),
  v2 = new THREE.Vector3(),
  v3 = new THREE.Vector3(),
  q1 = new THREE.Quaternion(),
  m1 = new THREE.Matrix4();
// limb geometry has its caps scaled with length, so lengths stay fixed per segment
const boneGeo = {};
const bone = (a, b, L) =>
  (boneGeo[[a, b, L]] ??= (() => {
    const g = limb(a / 1, b / 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setY(i, y < 0 ? y : y > 1 ? L + (y - 1) : y * L);
    }
    g.computeVertexNormals();
    return g;
  })());
const U = 0.285,
  F = 0.262,
  TH = 0.425,
  SH = 0.415;
const place = (o, a, b) => {
  o.position.copy(a);
  v3.copy(b).sub(a).normalize();
  o.quaternion.setFromUnitVectors(Y, v3);
};
function ik(a, t, l1, l2, pole, k) {
  v1.copy(t).sub(a);
  let d = v1.length();
  const M = (l1 + l2) * 0.999;
  if (d > M) {
    v1.multiplyScalar(M / d);
    d = M;
    t.copy(a).add(v1);
  }
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1),
    h = l1 * Math.sqrt(1 - c * c);
  v1.normalize();
  v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize();
  return k
    .copy(a)
    .addScaledVector(v1, l1 * c)
    .addScaledVector(v2, h);
}
export function hand(sk, side = 1, curl = 0.35) {
  const h = G();
  h.add(m(box(0.075, 0.085, 0.032, 0.016, 4), sk, [0, 0.045, 0]));
  for (let i = 0; i < 4; i++) {
    const f = G();
    f.position.set((i - 1.5) * 0.0185, 0.085, 0);
    f.rotation.x = curl * 0.9;
    const L = [0.036, 0.041, 0.039, 0.031][i];
    f.add(m(bone(0.0098, 0.0092, L), sk));
    const g = G(m(bone(0.0092, 0.0075, L * 0.85), sk));
    g.position.y = L;
    g.rotation.x = curl * 1.3;
    f.add(g);
    h.add(f);
  }
  const th = G(m(bone(0.012, 0.0095, 0.045), sk));
  th.position.set(-side * 0.034, 0.022, 0.006);
  th.rotation.set(curl * 0.5, 0, side * 0.75);
  h.add(th);
  return h;
}
export function person(o = {}) {
  const root = G(),
    coat = cloth(o.coat || '#6b6a45'),
    pants = cloth(o.pants || '#77704c'),
    sk = skin(o.skin),
    boot = mat(o.boot || '#33241b', 0.55),
    w = o.wide || 1;
  const body = G();
  root.add(body);
  const add = (g, a, p, r, s, par = body) => {
    const x = m(g, a, p, r, s);
    par.add(x);
    return x;
  };
  const pel = G(),
    tor = G(),
    hd = G();
  body.add(pel);
  pel.add(tor);
  add(
    lathe([
      [0.001, -0.1],
      [0.11, -0.095],
      [0.158, -0.03],
      [0.162, 0.06],
      [0.14, 0.13],
    ]),
    pants,
    [0, 0, 0],
    0,
    [w, 1, 0.72],
    pel,
  );
  const jk = o.dress
    ? [
        [0.26, -0.42],
        [0.225, -0.2],
        [0.17, 0.0],
        [0.135, 0.14],
        [0.155, 0.3],
        [0.172, 0.42],
        [0.14, 0.5],
        [0.07, 0.545],
        [0.05, 0.56],
      ]
    : [
        [0.172, -0.1],
        [0.17, -0.02],
        [0.146, 0.12],
        [0.158, 0.25],
        [0.18, 0.38],
        [0.168, 0.465],
        [0.11, 0.52],
        [0.06, 0.545],
        [0.052, 0.565],
      ];
  add(lathe(jk), coat, [0, 0, 0], 0, [w * 1.04, 1, 0.7], tor);
  if (o.belt !== 0) {
    const b = add(
      new THREE.TorusGeometry(0.152, 0.017, 8, 40),
      mat(o.beltc || '#8a7d55', 0.8),
      [0, 0.075, 0],
      [Math.PI / 2, 0, 0],
      [w * 1.05, 0.74, 1.5],
      tor,
    );
  }
  if (o.pockets !== 0)
    for (const x of [-0.075, 0.075]) {
      add(box(0.075, 0.085, 0.02, 0.008), coat, [x * w, 0.33, 0.118], [-0.1, 0, 0], null, tor);
      add(box(0.08, 0.028, 0.024, 0.008), coat, [x * w, 0.372, 0.122], [-0.1, 0, 0], null, tor);
    }
  if (o.straps)
    for (const x of [-1, 1])
      add(
        tube(
          [
            [x * 0.09, 0.52, 0.02],
            [x * 0.1, 0.4, 0.125],
            [x * 0.07, 0.2, 0.115],
            [x * 0.05, 0.08, 0.112],
          ],
          0.011,
          30,
        ),
        mat('#9a8c60', 0.85),
        0,
        0,
        [1, 1, 1],
        tor,
      );
  if (o.vest) {
    add(
      lathe([
        [0.176, -0.06],
        [0.154, 0.12],
        [0.166, 0.25],
        [0.187, 0.38],
        [0.174, 0.46],
        [0.12, 0.515],
      ]),
      cloth(o.vest),
      [0, 0, -0.006],
      0,
      [w * 1.05, 1, 0.72],
      tor,
    );
  }
  tor.add(hd);
  hd.position.set(0, 0.55, 0);
  add(cyl(0.047, 0.056, 0.12, 20), sk, [0, 0.03, 0.004], 0, null, hd);
  const hg = ball(0.1, 36);
  {
    const p = hg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const k = clamp(-y / 0.1);
      x *= 0.79 * (1 - 0.2 * k * k);
      z *= 0.96 - (z < 0 ? -0.02 : 0.0);
      z += k * k * 0.012;
      y *= 1.22;
      p.setXYZ(i, x, y, z);
    }
    hg.computeVertexNormals();
  }
  add(hg, sk, [0, 0.165, 0.012], 0, null, hd);
  add(ball(0.016, 14), sk, [0, 0.15, 0.108], 0, [0.8, 1.5, 1], hd);
  for (const x of [-1, 1]) add(ball(0.024, 14), sk, [x * 0.079, 0.158, 0.0], 0, [0.4, 1.1, 0.8], hd);
  if (o.hair) add(ball(0.104, 28), mat(o.hair, 0.8), [0, 0.19, -0.012], 0, [0.86, 1.06, 1.0], hd).geometry;
  if (o.hat === 'helmet') {
    const hm = cloth('#4e5236');
    const h1 = lathe([
      [0.12, -0.03],
      [0.142, -0.04],
      [0.146, -0.034],
      [0.134, -0.02],
      [0.128, 0.03],
      [0.105, 0.1],
      [0.06, 0.142],
      [0.001, 0.15],
    ]);
    add(h1, mat(o.hatc || '#4c5135', 0.7), [0, 0.2, 0.004], [-0.06, 0, 0], [0.92, 0.95, 1.06], hd);
  }
  if (o.hat === 'beret') {
    add(ball(0.13, 30), cloth(o.hatc || '#1f2233'), [0.028, 0.262, -0.012], [0.05, 0, -0.24], [1.08, 0.4, 1.08], hd);
    add(cyl(0.088, 0.09, 0.03, 30), cloth(o.hatc || '#1f2233'), [0, 0.232, 0.004], [0, 0, -0.04], [1, 1, 1.1], hd);
    add(cyl(0.004, 0.005, 0.03, 8), cloth(o.hatc || '#1f2233'), [0.04, 0.32, -0.01], 0, null, hd);
  }
  if (o.hat === 'flat') {
    add(ball(0.122, 30), cloth(o.hatc || '#5a4a3a'), [0, 0.245, 0.0], [0.12, 0, 0], [0.98, 0.46, 1.12], hd);
    add(ball(0.08, 24), cloth(o.hatc || '#5a4a3a'), [0, 0.225, 0.1], [0.25, 0, 0], [1, 0.16, 0.75], hd);
  }
  if (o.hat === 'field') {
    add(cyl(0.093, 0.101, 0.085, 32), cloth(o.hatc || '#4b5152'), [0, 0.262, 0.0], [-0.05, 0, 0], [1, 1, 1.12], hd);
    add(ball(0.08, 24), cloth(o.hatc || '#4b5152'), [0, 0.222, 0.1], [0.28, 0, 0], [1, 0.14, 0.75], hd);
  }
  if (o.phones) {
    add(new THREE.TorusGeometry(0.112, 0.009, 8, 30, Math.PI), mat('#1c1c1f', 0.4), [0, 0.175, 0], 0, null, hd);
    for (const x of [-1, 1]) add(cyl(0.036, 0.036, 0.03, 22), mat('#1c1c1f', 0.4), [x * 0.098, 0.165, 0], [0, 0, Math.PI / 2], null, hd);
  }
  if (o.scarf)
    add(new THREE.TorusGeometry(0.066, 0.024, 10, 28), cloth(o.scarf), [0, 0.0, 0.006], [Math.PI / 2 + 0.15, 0, 0], [1, 0.95, 1.2], hd);
  const seg = {};
  for (const s of ['L', 'R']) {
    const d = s === 'L' ? 1 : -1;
    const h = hand(sk, d, o.curl ?? 0.35);
    seg[s] = {
      u: add(bone(0.056 * (o.wide ? 1.08 : 1), 0.045, U), coat),
      f: add(bone(0.045, 0.034, F - 0.02), coat),
      c: add(cyl(0.037, 0.039, 0.03, 18), coat),
      h,
      t: add(bone(0.088, 0.064, TH), pants),
      s: add(bone(0.064, 0.05, SH - 0.06), pants),
      b: G(),
    };
    body.add(h);
    const b = seg[s].b;
    b.add(
      m(bone(0.055, 0.052, 0.12), boot, [0, 0.0, 0]),
      m(ball(0.058, 20), boot, [0, -0.05, 0.055], 0, [0.88, 0.82, 1.95]),
      m(box(0.092, 0.026, 0.255, 0.012), mat('#1a1310', 0.7), [0, -0.095, 0.05]),
    );
    body.add(b);
  }
  const A = { L: new THREE.Vector3(), R: new THREE.Vector3() },
    T = new THREE.Vector3(),
    K = new THREE.Vector3(),
    P = new THREE.Vector3(),
    Z = new THREE.Vector3();
  // pose in the person's own space: +z is forward, metres
  root.userData = {
    hd,
    tor,
    pel,
    seg,
    pose(p = {}) {
      const hp = p.hip || [0, 0.93, 0];
      pel.position.set(...hp);
      pel.rotation.set(p.pitch || 0, p.yaw || 0, p.side || 0, 'YXZ');
      tor.rotation.set(p.bend || 0, p.twist || 0, p.tilt || 0, 'YXZ');
      hd.rotation.set(p.nod || 0, p.look || 0, p.cock || 0, 'YXZ');
      body.updateMatrixWorld(true);
      const inv = m1.copy(body.matrixWorld).invert();
      for (const s of ['L', 'R']) {
        const d = s === 'L' ? 1 : -1,
          q = seg[s];
        A[s]
          .set(d * 0.185 * w, 0.45, 0)
          .applyMatrix4(tor.matrixWorld)
          .applyMatrix4(inv);
        const t = p[s] || [d * 0.25, hp[1] - 0.12, 0.06];
        T.set(...t);
        const pl = p['p' + s] || [d * 0.55, -0.75, -0.5];
        ik(A[s], T, U, F, P.set(...pl), K);
        place(q.u, A[s], K);
        place(q.f, K, T);
        q.c.quaternion.copy(q.f.quaternion);
        q.c.position.copy(K).lerp(T, 0.93);
        q.h.position.copy(T);
        if (p['o' + s]) orient(q.h, ...p['o' + s]);
        else if (p['h' + s]) q.h.rotation.set(...p['h' + s]);
        else {
          q.h.quaternion.copy(q.f.quaternion);
          q.h.rotateY(d * 1.2);
        }
        A[s]
          .set(d * 0.088 * w, -0.03, 0)
          .applyMatrix4(pel.matrixWorld)
          .applyMatrix4(inv);
        const f = p['f' + s] || [d * 0.115, 0.105, 0.0];
        T.set(...f);
        const kp = p['k' + s] || [d * 0.12, 0, 1];
        ik(A[s], T, TH, SH, P.set(...kp), K);
        place(q.t, A[s], K);
        place(q.s, K, T);
        q.b.position.copy(T);
        q.b.rotation.set(p['r' + s] || 0, d * 0.14 + (p['y' + s] || 0), 0);
      }
    },
  };
  root.userData.pose({});
  return root;
}
// ---------- the tank ----------
const outline = (pts, r) => {
  const s = new THREE.Shape(),
    n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n],
      b = pts[i],
      c = pts[(i + 1) % n],
      u = [a[0] - b[0], a[1] - b[1]],
      v = [c[0] - b[0], c[1] - b[1]],
      lu = Math.hypot(...u),
      lv = Math.hypot(...v),
      q = Math.min(r, lu / 2.1, lv / 2.1);
    const p = [b[0] + (u[0] / lu) * q, b[1] + (u[1] / lu) * q],
      z = [b[0] + (v[0] / lv) * q, b[1] + (v[1] / lv) * q];
    i ? s.lineTo(...p) : s.moveTo(...p);
    s.quadraticCurveTo(...b, ...z);
  }
  s.closePath();
  return s;
};
const slab = (pts, w, r, bev, soft, puff = 0) => {
  // clean loft: rings across the width, then caps that close to the middle
  const P = outline(pts, r).getSpacedPoints(soft ? 150 : 110);
  P.pop();
  const n = P.length;
  let A = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i],
      b = P[(i + 1) % n];
    A += a.x * b.y - b.x * a.y;
  }
  const sg = A > 0 ? 1 : -1;
  const N = P.map((_, i) => {
    const a = P[(i + n - 1) % n],
      b = P[(i + 1) % n],
      x = b.x - a.x,
      y = b.y - a.y,
      l = Math.hypot(x, y);
    return [(y / l) * sg, (-x / l) * sg];
  });
  let cx = 0,
    cy = 0;
  P.forEach((q) => {
    cx += q.x / n;
    cy += q.y / n;
  });
  const rows = [],
    h = w / 2,
    cap = soft ? 14 : 6,
    cr = soft ? 7 : 4,
    mid = soft ? 16 : 6;
  const ring = (z, ins, k) => rows.push([z, ins, k]);
  for (let i = 0; i <= cap; i++) {
    const k = i / cap;
    ring(-h - puff * (1 - k * k) * 1.1, bev, k);
  }
  for (let i = 1; i <= cr; i++) {
    const a = ((i / cr) * Math.PI) / 2;
    ring(-h + bev * (1 - Math.cos(a)), bev * (1 - Math.sin(a)), 1);
  }
  for (let i = 1; i <= mid; i++) {
    const k = i / mid;
    ring(lerp(-h + bev, h - bev, k), -puff * Math.sin(k * Math.PI) * 0.8, 1);
  }
  for (let i = 1; i <= cr; i++) {
    const a = ((1 - i / cr) * Math.PI) / 2;
    ring(h - bev * (1 - Math.cos(a)), bev * (1 - Math.sin(a)), 1);
  }
  for (let i = 1; i <= cap; i++) {
    const k = 1 - i / cap;
    ring(h + puff * (1 - k * k) * 1.1, bev, k);
  }
  const pos = [],
    uv = [],
    ix = [];
  rows.forEach(([z, ins, k]) => {
    for (let i = 0; i < n; i++) {
      let x = P[i].x - N[i][0] * ins,
        y = P[i].y - N[i][1] * ins;
      x = lerp(cx, x, k);
      y = lerp(cy, y, k);
      pos.push(x, y, z);
      uv.push(x * 0.45 + z * 0.31, y * 0.45 + z * 0.37);
    }
  });
  for (let a = 0; a < rows.length - 1; a++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        q = a * n + i,
        b = a * n + j,
        c = q + n,
        d = b + n;
      sg > 0 ? ix.push(q, b, c, b, d, c) : ix.push(q, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
};
export const air = {
  k: { value: 1 },
  t: { value: 0 },
  dp: { value: new THREE.Vector3(0, -99, 0) },
  dn: { value: new THREE.Vector3(0, 0, 1) },
  da: { value: 0 },
  dr: { value: 0.05 },
};
export function rubber(color, rough = 0.42, u = air) {
  const a = new THREE.MeshPhysicalMaterial({
    color,
    roughness: rough,
    clearcoat: 0.35,
    clearcoatRoughness: 0.45,
    bumpMap: crinkle,
    bumpScale: 0.9,
  });
  a.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uK: u.k, uT: u.t, uP: u.dp, uN: u.dn, uA: u.da, uR: u.dr });
    s.vertexShader =
      `uniform float uK,uT,uA,uR;uniform vec3 uP,uN;
float fo(vec2 p){return sin(p.x*4.1+sin(p.y*3.3)*1.4)*.5+sin(p.y*7.3+p.x*2.7)*.3+sin(p.x*12.1-p.y*9.7)*.16;}
vec3 sag(vec3 w){float d=1.-uK;float y=w.y*mix(1.,.045,d*d*(3.-2.*d));y+=d*(.09+.09*fo(w.xz))*smoothstep(0.,.5,w.y);y+=sin(uT*2.+w.x*1.7)*.006*w.y;return vec3(w.x*(1.+.05*d)+d*.05*fo(w.zy*1.3),max(y,.012*w.y+.004),w.z*(1.+.07*d)+d*.05*fo(w.xy*1.3));}
` +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 objectNormal=normal;{mat3 mm=mat3(tM);vec3 w=(tM*vec4(position,1.)).xyz;vec3 n=normalize(mm*normal);vec3 t1=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.)));vec3 t2=cross(n,t1);float e=.03;vec3 c=sag(w);vec3 nn=normalize(cross(sag(w+t1*e)-c,sag(w+t2*e)-c));if(dot(nn,n)<0.&&uK>.5)nn=-nn;if(uK<.999)n=normalize(mix(nn,n,uK*uK));vec3 q=w-uP;vec3 qt=q-uN*dot(q,uN);float g=exp(-dot(qt,qt)/uR)*step(abs(dot(q,uN)),.3);n=normalize(n+qt*(2.*uA/uR)*g);objectNormal=transpose(mm)*n;}`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed;{vec3 w=(tM*vec4(position,1.)).xyz;vec3 q=w-uP;vec3 qt=q-uN*dot(q,uN);float g=exp(-dot(qt,qt)/uR)*step(abs(dot(q,uN)),.3);w=sag(w);w-=uN*uA*g;transformed=(inverse(tM)*vec4(w,1.)).xyz;}`,
        )
        .replace('void main() {', 'uniform mat4 tM;\nvoid main() {');
    s.uniforms.tM = a.userData.tM;
  };
  a.userData.tM = { value: new THREE.Matrix4() };
  a.customProgramCacheKey = () => 'rub';
  return a;
}
const starT = cv(256, 256, (g) => {
  g.fillStyle = '#e9e4d2';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      q = i % 2 ? 47 : 122;
    g.lineTo(128 + Math.cos(a) * q, 134 + Math.sin(a) * q);
  }
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  const r = rng(5);
  for (let i = 0; i < 500; i++) {
    g.globalAlpha = r() * 0.35;
    g.fillRect(r() * 256, r() * 256, r() * 5, r() * 2);
  }
});
export function tank({ real = false, u = air, color } = {}) {
  const T = G(),
    rub = !real,
    col = color || (real ? '#3c4230' : '#66703c');
  const steel = mat(col, 0.62, 0.35, { bumpMap: grit, bumpScale: 1.2 }),
    dark = mat('#23241f', 0.7, 0.5, { bumpMap: grit, bumpScale: 1.5 }),
    D = mat('#2c2f22', 0.8, 0.2);
  // each rubber part needs its place in the tank, so the air shader can work in tank space
  const add = (g, kind = 'body', p, r, s) => {
    const x = m(
      g,
      rub
        ? rubber(kind === 'track' ? '#454a2c' : kind === 'red' ? RED : kind === 'dark' ? '#363a25' : col, kind === 'red' ? 0.35 : 0.42, u)
        : kind === 'track'
          ? dark
          : kind === 'dark'
            ? D
            : steel,
      p,
      r,
      s,
    );
    x.updateMatrix();
    if (rub) x.material.userData.tM.value.copy(x.matrix);
    T.add(x);
    return x;
  };
  const b = rub ? 0.16 : 0.035,
    pf = rub ? 0.075 : 0;
  add(
    slab(
      [
        [-2.78, 1.08],
        [-2.88, 1.78],
        [1.05, 1.86],
        [2.5, 1.05],
      ],
      2.5,
      0.16,
      b,
      rub,
      pf,
    ),
  );
  add(
    slab(
      [
        [-2.62, 0.5],
        [-2.74, 1.2],
        [2.35, 1.2],
        [2.5, 0.52],
      ],
      1.45,
      0.15,
      b,
      rub,
      pf,
    ),
    'dark',
  );
  add(rub ? new THREE.CapsuleGeometry(0.36, 1.1, 10, 28) : cyl(0.38, 0.38, 1.62, 36), 'body', [2.38, 0.84, 0], [Math.PI / 2, 0, 0]);
  const loop = [
    [-2.62, 0.98],
    [2.32, 1.0],
    [2.74, 0.86],
    [2.6, 0.55],
    [1.85, 0.05],
    [-1.95, 0.05],
    [-2.66, 0.5],
    [-2.86, 0.8],
  ];
  for (const z of [-1.03, 1.03]) {
    if (rub) {
      add(slab(loop, 0.5, 0.3, 0.12, true, 0.03), 'track', [0, 0, z]);
      const cr = new THREE.CatmullRomCurve3(
        loop.map((p) => new THREE.Vector3(p[0], p[1], 0)),
        true,
        'centripetal',
        0.5,
      );
      for (let i = 0; i < 34; i++) {
        const p = cr.getPointAt(i / 34),
          q = cr.getTangentAt(i / 34);
        add(new THREE.CapsuleGeometry(0.05, 0.34, 6, 10), 'track', [p.x, p.y + 0.0, z], [Math.PI / 2, 0, 0]);
      }
    } else {
      const L = [],
        cr = new THREE.CatmullRomCurve3(
          loop.map((p) => new THREE.Vector3(p[0], p[1], 0)),
          true,
          'centripetal',
          0.5,
        );
      for (let i = 0; i < 78; i++) {
        const p = cr.getPointAt(i / 78),
          q = cr.getTangentAt(i / 78),
          g = box(0.125, 0.05, 0.44, 0.012, 1);
        g.rotateZ(Math.atan2(q.y, q.x));
        g.translate(p.x, p.y, 0);
        L.push(g);
      }
      add(mergeGeometries(L), 'track', [0, 0, z]);
    }
    for (let i = 0; i < 6; i++) {
      const x = -1.75 + i * 0.66 + (i % 2 ? -0.06 : 0.06);
      add(
        rub ? new THREE.CapsuleGeometry(0.0, 0.0, 2, 3) : cyl(0.27, 0.27, 0.34, 30),
        rub ? 'body' : 'dark',
        [x, 0.33, z * (rub ? 1.27 : 1.0)],
        [Math.PI / 2, 0, 0],
      );
      rub && add(new THREE.SphereGeometry(0.275, 30, 18), 'body', [x, 0.33, z * 1.22], 0, [1, 1, 0.42]);
      add(
        cyl(0.09, 0.12, 0.06, 18),
        'body',
        [x, 0.33, z + (z > 0 ? 1 : -1) * (rub ? 0.34 : 0.19)],
        [(Math.PI / 2) * (z > 0 ? 1 : -1), 0, 0],
      );
    }
    for (let i = 0; i < 3; i++)
      add(box(0.34, 0.3, rub ? 0.12 : 0.36, rub ? 0.05 : 0.04, 3), 'body', [-1.42 + i * 1.32, 0.66, z * (rub ? 1.25 : 1.0)]);
    for (const [x, y, r] of [
      [2.36, 0.76, 0.29],
      [-2.44, 0.72, 0.26],
    ])
      add(cyl(r, r, rub ? 0.16 : 0.4, 30), rub ? 'body' : 'dark', [x, y, z * (rub ? 1.25 : 1.0)], [Math.PI / 2, 0, 0]);
  }
  const tg = ball(1, 48),
    tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72);
    let x = f(tp.getX(i)) * 1.02,
      y = f(tp.getY(i)) * 0.44,
      z = f(tp.getZ(i)) * 0.86;
    if (x < 0) x *= 1.22;
    tp.setXYZ(i, x, y, z * (x > 0.3 ? 1 - (x - 0.3) * 0.22 : 1));
  }
  tg.computeVertexNormals();
  add(tg, 'body', [0.12, 2.2, 0]);
  add(box(0.42, 0.52, 0.92, rub ? 0.15 : 0.1, 6), 'body', [1.12, 2.22, 0]);
  const gl = rub ? 1.95 : 2.25;
  add(
    rub ? new THREE.CapsuleGeometry(0.105, gl, 10, 24) : cyl(0.062, 0.085, gl, 24),
    'body',
    [1.3 + gl / 2, 2.25, 0],
    [0, 0, -Math.PI / 2],
  );
  add(cyl(rub ? 0.15 : 0.1, rub ? 0.15 : 0.1, 0.2, 24), 'body', [1.3 + gl - 0.03, 2.25, 0], [0, 0, -Math.PI / 2]);
  add(cyl(0.33, 0.36, 0.16, 30), 'body', [-0.18, 2.68, 0.3]);
  add(cyl(0.29, 0.31, 0.05, 30), 'body', [-0.18, 2.78, 0.3]);
  add(cyl(0.2, 0.22, 0.09, 24), 'body', [0.45, 2.65, -0.38]);
  for (const s of [1, -1]) {
    const q = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62),
      new THREE.MeshStandardMaterial({ map: starT, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3 }),
    );
    q.position.set(-0.55, 1.5, s * (rub ? 1.33 : 1.262));
    q.rotation.y = s > 0 ? 0 : Math.PI;
    q.receiveShadow = true;
    q.name = 'star';
    T.add(q);
    const r = q.clone();
    r.position.set(-0.1, 2.2, s * 0.868);
    r.scale.setScalar(0.8);
    T.add(r);
  }
  if (rub) {
    for (const z of [1.095, -1.095]) {
      const q = outline(
        [
          [-2.78, 1.08],
          [-2.88, 1.78],
          [1.05, 1.86],
          [2.5, 1.05],
        ].map(([x, y]) => [x + (x > 0 ? 0.02 : -0.02), y + (y > 1.4 ? 0.02 : -0.02)]),
        0.17,
      ).getSpacedPoints(120);
      q.pop();
      add(
        tube(
          q.map((p) => [p.x, p.y, z]),
          0.02,
          200,
          true,
          7,
        ),
        'dark',
      );
    }
    add(cyl(0.075, 0.095, 0.14, 24), 'red', [-2.93, 1.42, 0.62], [0, 0, Math.PI / 2]);
    add(cyl(0.1, 0.1, 0.06, 24), 'red', [-3.02, 1.42, 0.62], [0, 0, Math.PI / 2]);
  } else for (let i = 0; i < 9; i++) for (const z of [1.262, -1.262]) add(ball(0.022, 8), 'body', [-2.6 + i * 0.42, 1.72, z]);
  T.userData.valve = [-3.05, 1.42, 0.62];
  return T;
}
export function bakeTank() {
  const k = tank({ real: true, color: '#66703c' }),
    L = [];
  k.updateMatrixWorld(true);
  k.traverse((o) => {
    if (!o.isMesh || o.name === 'star') return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a);
    g.applyMatrix4(o.matrixWorld);
    const c = o.material.color,
      n = g.attributes.position.count,
      q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) q.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(q, 3));
    L.push(g);
  });
  return mergeGeometries(L);
}

export function bike(c = '#b52a1c') {
  const g = G(),
    f = mat(c, 0.35, 0.3),
    st = mat('#8d9096', 0.3, 0.9),
    bl = mat('#161616', 0.8);
  const wh = [];
  for (const x of [-0.52, 0.52]) {
    const w = G(
      m(new THREE.TorusGeometry(0.335, 0.018, 12, 60), bl),
      m(new THREE.TorusGeometry(0.315, 0.009, 8, 60), st),
      m(cyl(0.022, 0.022, 0.08, 14), st, 0, [Math.PI / 2, 0, 0]),
    );
    for (let i = 0; i < 14; i++) w.add(m(cyl(0.0016, 0.0016, 0.62, 5), st, [0, 0, ((i % 2) - 0.5) * 0.02], [0, 0, (i / 14) * Math.PI]));
    w.position.set(x, 0.353, 0);
    g.add(w);
    wh.push(w);
  }
  const T = (a, b, r = 0.014, M = f) => g.add(m(tube([a, b], r, 2), M));
  T([-0.52, 0.353, 0.0], [-0.06, 0.3, 0]);
  T([-0.06, 0.3, 0], [-0.2, 0.82, 0]);
  T([-0.52, 0.353, 0], [-0.18, 0.76, 0], 0.009);
  T([-0.06, 0.3, 0], [0.36, 0.72, 0], 0.017);
  T([-0.19, 0.76, 0], [0.35, 0.84, 0], 0.016);
  T([0.34, 0.9, 0], [0.52, 0.353, 0], 0.013);
  T([-0.2, 0.8, 0], [-0.21, 0.9, 0], 0.012, st);
  T([0.34, 0.88, 0], [0.32, 1.0, 0], 0.012, st);
  g.add(
    m(
      tube(
        [
          [0.18, 0.98, 0.27],
          [0.27, 1.01, 0.2],
          [0.33, 1.0, 0],
          [0.27, 1.01, -0.2],
          [0.18, 0.98, -0.27],
        ],
        0.011,
        30,
      ),
      st,
    ),
    m(ball(0.1, 20), mat('#3a2418', 0.6), [-0.22, 0.92, 0], 0, [1.35, 0.35, 0.8]),
    m(cyl(0.085, 0.085, 0.012, 28), st, [-0.06, 0.3, 0.03], [Math.PI / 2, 0, 0]),
  );
  for (const s of [1, -1]) {
    g.add(m(new THREE.TorusGeometry(0.37, 0.008, 6, 40, 1.9), f, [s * -0.52 + (s > 0 ? 0 : 0), 0.353, 0], [0, 0, 0.7]));
  }
  g.userData.wh = wh;
  return g;
}
const paper = (w, h, f) =>
  cv(w, h, (g) => {
    g.fillStyle = '#e9dfc6';
    g.fillRect(0, 0, w, h);
    const r = rng(2);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '120,95,55' : '255,250,235'},${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, r() * 3, r() * 3);
    }
    f(g, w, h);
  });
export { paper };
export function bake(root) {
  const L = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.name === 'star') return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a);
    g.applyMatrix4(o.matrixWorld);
    const c = o.material.color,
      n = g.attributes.position.count,
      q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) q.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(q, 3));
    L.push(g);
  });
  return mergeGeometries(L);
}
// light tank for crowds
export function lowTank(col = '#66703c') {
  const g = G(),
    a = mat(col, 0.5),
    d = mat('#3d4227', 0.7);
  const q = ball(1, 18);
  g.add(
    m(
      slabLow(
        [
          [-2.78, 1.08],
          [-2.88, 1.78],
          [1.05, 1.86],
          [2.5, 1.05],
        ],
        2.5,
      ),
      a,
    ),
    m(q, a, [0.1, 2.2, 0], 0, [1.15, 0.44, 0.85]),
    m(cyl(0.12, 0.12, 2.1, 10), a, [2.3, 2.25, 0], [0, 0, -Math.PI / 2]),
    m(cyl(0.33, 0.35, 0.18, 14), a, [-0.18, 2.68, 0.3]),
  );
  for (const z of [-1.03, 1.03]) {
    g.add(
      m(
        slabLow(
          [
            [-2.62, 1],
            [2.32, 1],
            [2.74, 0.8],
            [1.85, 0.05],
            [-1.95, 0.05],
            [-2.86, 0.7],
          ],
          0.5,
        ),
        d,
        [0, 0, z],
      ),
    );
    for (let i = 0; i < 6; i++) g.add(m(cyl(0.26, 0.26, 0.1, 12), a, [-1.75 + i * 0.66, 0.33, z * 1.25], [Math.PI / 2, 0, 0]));
  }
  return bake(g);
}
const slabLow = (p, w) =>
  new THREE.ExtrudeGeometry(outline(p, 0.15), {
    depth: w - 0.2,
    bevelEnabled: true,
    bevelSize: 0.1,
    bevelThickness: 0.1,
    bevelOffset: -0.1,
    bevelSegments: 2,
    curveSegments: 2,
  }).translate(0, 0, -(w - 0.2) / 2);
export const inst = (g, n, rough = 0.55) => {
  const x = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }), n);
  x.castShadow = x.receiveShadow = true;
  x.frustumCulled = false;
  const o = new THREE.Object3D();
  x.put = (i, p, r = [0, 0, 0], s = [1, 1, 1]) => {
    o.position.set(...p);
    o.rotation.set(...r);
    o.scale.set(...s);
    o.updateMatrix();
    x.setMatrixAt(i, o.matrix);
  };
  x.done = () => {
    x.instanceMatrix.needsUpdate = true;
  };
  return x;
};
export function grass(n, rx, rz, h = 0.22, cols = ['#6a6a3a', '#7c7642', '#565c34'], seed = 3, skip) {
  const a = new THREE.ConeGeometry(0.007, 1, 3, 1);
  a.translate(0, 0.5, 0);
  const x = new THREE.InstancedMesh(a, new THREE.MeshStandardMaterial({ roughness: 0.9, color: '#fff' }), n),
    o = new THREE.Object3D(),
    r = rng(seed),
    c = new THREE.Color();
  x.receiveShadow = true;
  x.frustumCulled = false;
  for (let i = 0; i < n; i++) {
    let X = (r() - 0.5) * rx,
      Z = (r() - 0.5) * rz;
    const k = skip && skip(X, Z);
    o.position.set(X, 0, Z);
    o.rotation.set((r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8);
    const s = h * (0.5 + r() * 0.9);
    o.scale.set(1.2, k ? 0.0001 : s, 1.2);
    o.updateMatrix();
    x.setMatrixAt(i, o.matrix);
    x.setColorAt(i, c.set(cols[Math.floor(r() * cols.length)]));
  }
  return x;
}
// red air hose; a bulge of air can travel along it
export function hose(pts, r = 0.035, n = 160) {
  const u = { value: -9 },
    a = redRubber().clone();
  a.onBeforeCompile = (s) => {
    s.uniforms.uB = u;
    s.vertexShader =
      'uniform float uB;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfor(int i=0;i<4;i++){float q=(uv.x-uB+float(i)*.16)/.022;transformed+=normal*exp(-q*q)*' +
          (r * 0.8).toFixed(4) +
          ';}',
      );
  };
  a.customProgramCacheKey = () => 'hose' + r;
  const x = m(tube(pts, r, n, false, 14), a);
  x.userData.u = u;
  return x;
}
export function treeM(seed, h = 5, c = '#3f4a2c') {
  const r = rng(seed),
    g = G(m(cyl(0.09, 0.17, h * 0.5, 10), mat('#3b2c22', 0.9), [0, h * 0.25, 0]));
  const a = mat(c, 0.95, 0, { bumpMap: grit, bumpScale: 4 });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.IcosahedronGeometry(h * (0.13 + r() * 0.09), 4),
      p = b.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        y = p.getY(k),
        z = p.getZ(k),
        q =
          1 +
          0.09 * Math.sin(((x * 9) / h) * 5 + i) * Math.sin(((y * 11) / h) * 5) +
          0.07 * Math.sin(((z * 17) / h) * 5 + ((x * 13) / h) * 5);
      p.setXYZ(k, x * q, y * q, z * q);
    }
    b.computeVertexNormals();
    g.add(m(b, a, [(r() - 0.5) * h * 0.36, h * (0.5 + r() * 0.36), (r() - 0.5) * h * 0.36]));
  }
  return g;
}
export function farm(w = 6, c = '#b9a98a') {
  const g = G(m(box(w, 2.6, 4, 0.03, 1), mat(c, 0.95, 0, { bumpMap: grit, bumpScale: 2 }), [0, 1.3, 0]));
  const s = new THREE.Shape();
  s.moveTo(-2.3, 0);
  s.lineTo(0, 2);
  s.lineTo(2.3, 0);
  s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: w + 0.4, bevelEnabled: false });
  e.translate(0, 0, -(w + 0.4) / 2);
  g.add(
    m(e, mat('#5b3a30', 0.9), [0, 2.6, 0], [0, Math.PI / 2, 0]),
    m(box(0.6, 1.4, 0.6, 0.02, 1), mat('#6e4a3c', 0.9), [w * 0.3, 4.3, 0]),
  );
  const W = [];
  for (const x of [-w * 0.3, 0, w * 0.3]) {
    const q = m(
      box(0.55, 0.75, 0.06, 0.01, 1),
      new THREE.MeshStandardMaterial({ color: '#20242c', roughness: 0.3, emissive: '#ffb860', emissiveIntensity: 0 }),
      [x, 1.4, 2.0],
    );
    g.add(q);
    W.push(q);
  }
  g.userData.win = W;
  return g;
}
export function church() {
  const c = mat('#a99b80', 0.95),
    g = G(
      m(box(6, 3, 3.2, 0.03, 1), c, [0, 1.5, 0]),
      m(box(1.8, 6, 1.8, 0.03, 1), c, [-3.4, 3, 0]),
      m(new THREE.ConeGeometry(1.35, 4.4, 4), mat('#3d3f4b', 0.8), [-3.4, 8.2, 0], [0, Math.PI / 4, 0]),
    );
  const s = new THREE.Shape();
  s.moveTo(-1.8, 0);
  s.lineTo(0, 1.9);
  s.lineTo(1.8, 0);
  s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: 6.2, bevelEnabled: false });
  e.translate(0, 0, -3.1);
  g.add(m(e, mat('#454650', 0.8), [0, 3, 0], [0, Math.PI / 2, 0]));
  return g;
}

// turn a hand or arm: a = direction the fingers point, p = direction the palm faces
const oX = new THREE.Vector3(),
  oY = new THREE.Vector3(),
  oZ = new THREE.Vector3(),
  oM = new THREE.Matrix4();
export function orient(o, a, p) {
  oY.set(...a).normalize();
  oZ.set(...p);
  oZ.addScaledVector(oY, -oZ.dot(oY)).normalize();
  oX.crossVectors(oY, oZ);
  oM.makeBasis(oX, oY, oZ);
  o.quaternion.setFromRotationMatrix(oM);
}
export const stars = (k, v) =>
  k.children.forEach((c) => {
    if (c.name === 'star') {
      c.userData.y ??= c.position.y;
      c.position.y = c.userData.y * Math.max(0.05, v);
      c.material.opacity = clamp((v - 0.86) / 0.12);
      c.visible = v > 0.86;
    }
  });
