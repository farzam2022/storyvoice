import { R, shoot, clamp } from './engine.js';
import { shots, END } from './scene.js';
import { draw } from './captions.js';
import 'current-film';
const g = document.getElementById('c').getContext('2d');
if (!shots.length) throw new Error('scenes.js has no shots');
shots.sort((a, b) => a.t0 - b.t0);
let cur = -1,
  live;
window.SHOTS = shots.map((s) => s.t0);
window.END = END;
const free = (s) => {
  s.traverse((o) => {
    if (o.isMesh) o.geometry.dispose();
  });
  s.userData.k?.shadow.map?.dispose();
  s.userData.d?.shadow.map?.dispose();
};
window.render = (t, N = 24) => {
  let i = 0;
  while (i + 1 < shots.length && t >= shots[i + 1].t0 - 1e-6) i++;
  if (i !== cur) {
    if (live) free(live.s);
    live = shots[i].build();
    cur = i;
  }
  const lo = shots[i].t0,
    hi = (shots[i + 1]?.t0 ?? END) - 1e-3;
  shoot(live.s, (x) => live.up(clamp(x, lo, hi)), t, { N });
  g.drawImage(R.domElement, 0, 0);
  draw(g, t, !!live.light);
};
window.READY = 1;
