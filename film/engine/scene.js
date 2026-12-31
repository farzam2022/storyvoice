// What a film's scenes.js needs: shots placed on spoken words, camera, look and lights.
import TIMING from 'current-timing';
import { THREE, stage, clamp, lerp, seg, io, out, back, rng, cam, view, grade } from './engine.js';
import * as Q from './models.js';
export { THREE, stage, clamp, lerp, seg, io, out, back, rng, cam, view, Q };
export const PI = Math.PI,
  shots = [];
// shot(when it starts, () => { build the scene; return {s: scene, up(t) { move things }} }). Add light:true for dark captions.
export const shot = (t0, build) => shots.push({ t0, build });
// S(line) = when a line starts. at(line,'word') = when a word is spoken.
export const S = (l, w = 0) => TIMING[l].words[w][1];
export const at = (l, p, n = 0) => {
  const i = TIMING[l].words.findIndex((w, j) => w[0].startsWith(p) && j >= n);
  if (i < 0) throw new Error(`line ${l} has no word starting with "${p}"`);
  return S(l, i);
};
export const END = Math.ceil((TIMING.at(-1).end + 1.15) * 30) / 30;
// V(camera position, look at, lens angle, {ap: lens blur, focus: distance, roll})
export const V = (p, l, fov = 36, o = {}) => Object.assign(view, { p, l, fov, focus: null, ap: 0.02, roll: 0 }, o);
export const look = (o = {}) =>
  Object.assign(
    grade,
    { exposure: 1.1, bloom: 0.35, tint: [1, 1, 1], lift: [0.01, 0.012, 0.018], vig: 0.5, grain: 0.02, sat: 1.02, fade: 1 },
    o,
  );
export const spot = (s, c, i, p, l, a = 0.6, pn = 0.8, sh = 1, dc = 1.6) => {
  const x = new THREE.SpotLight(c, i, 0, a, pn, dc);
  x.position.set(...p);
  x.target.position.set(...l);
  x.castShadow = !!sh;
  x.shadow.mapSize.set(1024, 1024);
  x.shadow.bias = -0.0008;
  x.shadow.normalBias = 0.02;
  x.shadow.radius = 3;
  s.add(x, x.target);
  return x;
};
export const pt = (s, c, i, p, d = 0, dc = 1.7) => {
  const x = new THREE.PointLight(c, i, d, dc);
  x.position.set(...p);
  s.add(x);
  return x;
};
export const balls = (s, n, mt, seg = 2) => {
  const x = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, seg + 1), mt, n),
    o = new THREE.Object3D();
  x.frustumCulled = false;
  x.castShadow = x.receiveShadow = true;
  x.put = (i, p, q) => {
    o.position.set(...p);
    Array.isArray(q) ? o.scale.set(...q) : o.scale.setScalar(q);
    o.updateMatrix();
    x.setMatrixAt(i, o.matrix);
  };
  x.done = () => (x.instanceMatrix.needsUpdate = true);
  s.add(x);
  return x;
};
export const arm = (cl, sk = '#c39a7f', side = -1, curl = 0.8) => {
  const h = Q.hand(Q.skin(sk), side, curl);
  return Q.G(
    h,
    Q.m(new THREE.CapsuleGeometry(0.05, 0.6, 10, 24), Q.cloth(cl), [0, -0.38, 0]),
    Q.m(Q.cyl(0.045, 0.047, 0.06, 24), Q.cloth('#e9e4d8'), [0, -0.045, 0]),
  );
};
