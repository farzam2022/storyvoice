// Poon Lim, 1942. Every shot starts on a spoken word, so it follows your voice.
import {
  THREE,
  stage,
  clamp,
  lerp,
  seg,
  io,
  out,
  back,
  rng,
  cam,
  view,
  shot,
  S,
  at,
  END,
  V,
  look,
  spot,
  pt,
  balls,
  arm,
  PI,
  Q,
} from '../../engine/scene.js';
import {
  sea,
  raft,
  poon,
  lifejacket,
  ship,
  gull,
  fin,
  tin,
  palm,
  fishboat,
  strawhat,
  shirt,
  inst,
  rain,
  smoke,
  wood,
  DECK,
  waveY,
} from '../../engine/sea.js';
const { G, m, mat, box, ball, cyl, tube, lathe, person, glow, cloth } = Q,
  gr = { bumpMap: Q.grit, bumpScale: 1.2 };
const ORANGE = '#ff8a3a';
const v = new THREE.Vector3(),
  rnd = rng(9);
// sea and sky moods: black -> deep blue -> green
const BLACK = { deep: '#04060b', scat: '#0f2436', hor: '#2a3346', top: '#0a0f1b' },
  BLUE = { deep: '#04142e', scat: '#1b5f94', hor: '#a9bfd4', top: '#3f6fa6' },
  DUSK = { deep: '#07132a', scat: '#2c4f78', hor: '#e8a878', top: '#4a5a88' },
  GREEN = { deep: '#0b6a5c', scat: '#4fd0a4', hor: '#dcebe4', top: '#74b6d0' },
  NIGHT = { deep: '#030711', scat: '#12304e', hor: '#1f3354', top: '#080e1e' };
const ST = (o = {}) =>
  stage({
    key: '#ffe3bd',
    ki: 3.4,
    kp: [-5, 6, 4],
    soft: 1.1,
    sky: '#9db8dc',
    si: 1.3,
    gi: 0.3,
    bg: '#101624',
    fog: '#808080',
    near: 30,
    far: 150,
    ei: 0.3,
    span: 4,
    ...o,
  });
const NST = (o = {}) => ST({ key: '#a9bfec', ki: 1.5, sky: '#5f78a8', si: 0.8, near: 14, far: 110, ...o });
const sit = { hip: [0, 0.12, 0], fL: [0.17, 0.09, 0.5], fR: [-0.19, 0.09, 0.42], kL: [0.25, 1, 0.2], kR: [-0.25, 1, 0.2] };
const kneel = { hip: [0, 0.47, 0], fL: [0.12, 0.08, -0.4], fR: [-0.12, 0.08, -0.4], kL: [0.1, -0.3, 1], kR: [-0.1, -0.3, 1] };
const splashes = (s, n = 120) => {
  const x = inst(s, n, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#dfe9f0', roughness: 0.25 })),
    P = [...Array(n)].map(() => [rnd(), rnd(), rnd(), rnd()]);
  return (t, p, R = 0.5, H = 0.6, k = 1, sp = 1.4) => {
    P.forEach(([a, b, c, d], i) => {
      const u = (a + t * sp) % 1,
        an = b * 6.28,
        r = R * (0.3 + c * 0.7) * (0.5 + u);
      x.put(
        i,
        [p[0] + Math.cos(an) * r, p[1] + H * (d * 0.6 + 0.4) * 4 * u * (1 - u) - 0.03, p[2] + Math.sin(an) * r],
        Math.max(0.0001, k * (0.006 + 0.016 * d * c) * (1 - u)),
      );
    });
    x.done();
  };
};
const withPoon = (R, o = {}, z = 0, yaw = 0, x = 0) => {
  const p = poon(o);
  p.position.set(x, DECK, z);
  p.rotation.y = yaw;
  R.add(p);
  return p;
};
const macro = (o = {}) => {
  const s = stage({
    key: '#ffe0b8',
    ki: 2.6,
    kp: [-3, 4, 1],
    soft: 1.2,
    sky: '#8fa9cf',
    si: 0.9,
    bg: '#121826',
    near: 4,
    far: 12,
    span: 1.2,
    ei: 0.4,
    ...o,
  });
  for (let i = -7; i < 8; i++)
    s.add(m(box(5, 0.05, 0.235, 0.012, 2), wood(['#7d5f40', '#6f5338', '#86674a'][(i + 7) % 3]), [(i % 2) * 0.1, -0.027, i * 0.243]));
  return s;
};
const fire = (s) => {
  const x = inst(s, 40, new THREE.IcosahedronGeometry(1, 3), glow('#ff6a18', 1.7)),
    P = [...Array(40)].map(() => [rnd(), rnd(), rnd()]);
  return (t, p, R = 1, H = 8, sp = 0.6) => {
    P.forEach(([a, b, c], i) => {
      const u = (a + t * sp * (1 + b * 0.5)) % 1,
        q = R * (0.9 - u * 0.75) * (0.5 + c * 0.6);
      x.put(
        i,
        [
          p[0] + (b - 0.5) * R * 3.2 * (1 - u * 0.6) + Math.sin(t * 6 + i) * 0.2 * R,
          p[1] + u * H * (0.5 + c * 0.5),
          p[2] + (c - 0.5) * R * 2,
        ],
        [q * 0.8, q * 1.5, q * 0.8],
      );
    });
    x.done();
  };
};
const SK = '#c69a74',
  CL = '#d8ccb2';

/* 0 barely swimming, the ship going down */
const drown = (T0, far) => {
  const s = NST({ ki: 1.7, kp: [5, 5, -3], near: 20, far: 140, span: 3 }),
    w = sea(s, { ...BLACK, A: 0.5, foam: 0.7, sun: [-0.25, 0.12, -1], sunc: '#ff6a1e' });
  w.u.uLc.value.multiplyScalar(0.12);
  const p = poon({ jacket: 1 });
  s.add(p);
  const sp = splashes(s, 200),
    S = ship({ lit: 1.2 });
  s.add(S);
  const sm = smoke(s, 60, '#2b2526');
  const f = pt(s, '#ff7a2a', 150, [-10, 9, -50], 120, 1.5),
    rim = pt(s, '#ff8a3a', 7, [-1.4, 1.6, -1.8], 8),
    fl = fire(s);
  return {
    s,
    up(t) {
      const u = t - T0,
        k = t * 4.6;
      w.up(t);
      const y = w.y(0, 0, t) + 0.05 * Math.sin(t * 3.1);
      p.position.set(0, y - 1.42, 0);
      p.rotation.set(-0.06, 0.2, 0.06 * Math.sin(t * 2.3));
      const a = Math.sin(k),
        b = Math.sin(k + PI * 0.9);
      p.userData.pose({
        nod: -0.42 + 0.08 * Math.sin(t * 4),
        look: 0.2 * Math.sin(t * 2.1),
        L: [0.4 + 0.05 * b, 1.74 + 0.22 * a, 0.24 + 0.1 * b],
        R: [-0.4 - 0.05 * a, 1.74 + 0.22 * b, 0.24 + 0.1 * a],
        pL: [0.9, -0.4, -0.3],
        pR: [-0.9, -0.4, -0.3],
      });
      sp(t, [0.42, y + 0.02, 0.25], 0.42, 0.42, 1.4);
      const q = t * 0.06;
      S.position.set(-9 + 0, -6 - t * 2.3, -62);
      S.rotation.set(0.1, 0.55, -0.62 - q);
      sm(t, [-15, 6 - t * 1.2, -66], 3.4, 42, 0.11, [0.45, 0]);
      fl(t, [-12, 2.5 - t * 1.9, -60], 1.5, 9, 0.6, [0.2, 0]);
      f.intensity = 150 * (1 + 0.2 * Math.sin(t * 17) + 0.1 * Math.sin(t * 31));
      s.userData.focus = [0, 0.3, 0];
      look({ bloom: 0.5, exposure: 1.55 });
      const e = io(u / 2);
      far
        ? V([lerp(0.5, 0.3, e), 1.0 + y * 0.4, lerp(3.4, 3.9, e)], [lerp(-0.8, -1.0, e), lerp(1.2, 1.3, e), -3], 40, {
            ap: 0.012,
            focus: lerp(8, 14, e),
            roll: 0.03 * Math.sin(t * 1.4),
          })
        : V([lerp(0.55, 0.35, e), 0.62 + y * 0.5, lerp(2.95, 2.6, e)], [0, 0.72 + y * 0.4, 0], 38, {
            ap: 0.012,
            focus: lerp(2.95, 2.6, e),
            roll: 0.045 * Math.sin(t * 1.6),
          });
    },
  };
};
shot(0, () => drown(0, 0));
shot(at(0, 'And') - 0.03, () => drown(at(0, 'And'), 1));
/* 1 the submarine */
shot(S(1) - 0.04, () => {
  const T0 = S(1),
    T1 = at(1, 'hit'),
    s = NST({ key: '#c4d2f0', ki: 2.4, kp: [-8, 12, 4], span: 42, near: 120, far: 320 }),
    w = sea(s, { ...NIGHT, scat: '#1a4166', A: 0.55, foam: 0.35 });
  const S0 = ship({ lit: 1.3 });
  S0.rotation.y = PI / 2;
  s.add(S0);
  const wake = inst(s, 420, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#dce8f0', roughness: 0.6 })),
    P = [...Array(420)].map(() => [rnd(), rnd() - 0.5, rnd()]);
  const bl = inst(s, 60, new THREE.IcosahedronGeometry(1, 2), glow('#ff8a30', 1.5)),
    B = [...Array(60)].map(() => [rnd() - 0.5, rnd(), rnd() - 0.5, rnd()]);
  const l = pt(s, '#ff8a35', 0, [7, 8, 0], 160, 1.2);
  const foam = inst(s, 260, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#cfdde8', roughness: 0.8 })),
    F = [...Array(260)].map(() => [rnd(), rnd() - 0.5, rnd()]);
  return {
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      const z = -u * 2.2;
      S0.position.set(0, -0.2, z);
      const k = clamp((t - T0 + 0.25) / (T1 - T0 + 0.25)),
        hx = lerp(44, 5, k);
      P.forEach(([a, b, c], i) => {
        const x = hx + a * 46 * (0.3 + k * 0.7),
          y = w.y(x, 4 + b * 2, t);
        wake.put(
          i,
          [x, Math.max(y, 0.1) + 0.25, 3 + z * 0.25 + b * (1.0 + a * 3.2)],
          [(0.2 + c * 0.45) * (1 - a * 0.7), 0.07, (0.2 + c * 0.45) * (1 - a * 0.7)],
        );
      });
      wake.done();
      F.forEach(([a, b, c], i) => {
        const q = 33 + a * 40,
          x = b * (3 + a * 13);
        foam.put(
          i,
          [x, w.y(x, q + z, t) + 0.04, q + z],
          [0.2 + c * 0.5, 0.07, 0.2 + c * 0.6].map((e) => e * (1 - a * 0.8)),
        );
      });
      foam.done();
      const e = t - T1;
      B.forEach(([a, b, c, d], i) => {
        const g = e < 0 ? 0 : out(e / 0.5),
          r = e < 0 ? 0.0001 : (0.8 + d * 1.7) * back(e / 0.35) * (1 - io(seg(e, 0.35, 1.3)));
        bl.put(i, [5 + a * 9 * g + 2 * g, 1 + b * 13 * g, 3 + c * 9 * g + z], Math.max(0.0001, r));
      });
      bl.done();
      l.intensity = e < 0 ? 0 : 1500 * Math.exp(-e * 1.8);
      s.userData.focus = [6, 0, 0];
      look({ bloom: 0.55, exposure: 1.4 + (e > 0 ? 0.45 * Math.exp(-e * 7) : 0) });
      const sh = e > 0 ? Math.exp(-e * 3.5) * 0.9 : 0;
      V(
        [lerp(26, 18, io(u / 2.6)) + sh * Math.sin(t * 60), lerp(96, 82, io(u / 2.6)), lerp(46, 36, io(u / 2.6)) + sh * Math.cos(t * 47)],
        [lerp(13, 9, io(u / 2.6)), 0, lerp(-15, -10, io(u / 2.6))],
        40,
        { ap: 0.08 },
      );
    },
  };
});
shot(at(1, 'middle') - 0.1, () => {
  const T0 = at(1, 'middle'),
    s = NST({ ki: 1.4, kp: [4, 8, -6], span: 40, near: 90, far: 235 }),
    w = sea(s, { ...NIGHT, A: 0.75, foam: 0.4, size: 240 });
  const S0 = ship({ lit: 0.6 });
  s.add(S0);
  const sm = smoke(s, 70, '#332c2d'),
    fl = fire(s),
    l = pt(s, '#ff7a2a', 900, [4, 9, 2], 170, 1.25);
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(u / 2.4);
      w.up(t);
      S0.position.set(0, -1.2 - u * 0.7, 0);
      S0.rotation.set(0.14, 0.6, -0.12 - u * 0.03);
      fl(t, [4, 3, 0], 1.8, 10, 0.6, [0.2, 0]);
      sm(t, [4, 9, 0], 3.6, 46, 0.13, [0.6, -0.2]);
      l.intensity = 420 * (1 + 0.18 * Math.sin(t * 19));
      s.userData.focus = [0, 0, 0];
      look({ bloom: 0.5, exposure: 1.55 });
      V([lerp(26, 34, e), lerp(56, 104, e), lerp(88, 150, e)], [0, lerp(18, 30, e), 0], 40, { ap: 0.1 });
    },
  };
});
/* 2 the only one */
shot(S(2) - 0.04, () => {
  const T0 = S(2),
    s = NST({ ki: 2.0, kp: [-4, 6, -3], near: 9, far: 60, span: 6 }),
    w = sea(s, { ...BLACK, scat: '#17364e', A: 0.34, foam: 0.4 });
  const J = [
    [-1.1, 0.6, 0.4],
    [0.9, -0.9, 2.1],
    [-0.5, -2.3, 3.3],
    [1.5, -3.6, 1.1],
    [-1.9, -4.6, 5],
    [0.3, -6.2, 0.2],
    [-1.3, 0.0 - 8, 2.2],
  ].map(([x, z, a]) => {
    const j = lifejacket();
    j.userData.yaw = 0;
    const g = G(j);
    j.rotation.set(-PI / 2 + 0.12, 0, a);
    s.add(g);
    return { g, x, z };
  });
  const wr = [...Array(9)].map((_, i) => {
    const b = m(box(0.7 + rnd() * 0.9, 0.05, 0.16, 0.01, 1), wood('#5b4734'));
    const g = G(b);
    b.rotation.y = rnd() * 6;
    s.add(g);
    return { g, x: (rnd() - 0.5) * 5, z: 1.2 - rnd() * 8 };
  });
  return {
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      for (const { g, x, z } of [...J, ...wr]) w.ride(g, x + u * 0.05, z, t, 0.25, 1, 0.05);
      s.userData.focus = [0, 0, -2];
      look({ bloom: 0.35, exposure: 1.75 });
      V([lerp(0.4, -0.1, u / 2), lerp(1.75, 1.55, u / 2), lerp(3.3, 2.6, io(u / 2.2))], [0, 0.62, -1.9], 40, {
        ap: 0.02,
        focus: lerp(3.4, 2.9, u / 2),
      });
    },
  };
});
/* 3 the raft */
const onto = (T0) => {
  const s = NST({ key: '#c3d0f0', ki: 2.2, kp: [4, 5, 3], near: 12, far: 80, span: 3 }),
    w = sea(s, { ...NIGHT, scat: '#1a4465', A: 0.32, foam: 0.45 });
  const R = raft({ canopy: 0, junk: 0 });
  s.add(R);
  const p = poon({ jacket: 1 });
  s.add(p);
  const sp = splashes(s, 120);
  pt(s, '#ff9a55', 2.2, [-1.6, 1.2, 1.8], 6);
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(u, -0.1, 1.3));
      w.up(t);
      w.ride(R, 0, -0.9, t, 1.1, 0.8);
      const y = R.position.y;
      p.position.set(0, lerp(y - 1.12, y - 0.7, e), lerp(0.78, 0.62, e));
      p.rotation.y = PI;
      p.userData.pose({
        bend: 0.35 * e,
        nod: -0.25 + 0.3 * e,
        L: [0.27, lerp(1.27, 1.0, e) - 0.08 + 0.16, 0.52],
        R: [-0.27, lerp(1.27, 1.0, e) + 0.08, 0.52],
        pL: [0.9, 0.3, -0.4],
        pR: [-0.9, 0.3, -0.4],
        oL: [
          [0, 0.1, 1],
          [0, -1, 0],
        ],
        oR: [
          [0, 0.1, 1],
          [0, -1, 0],
        ],
      });
      sp(t, [0, w.y(0, 0.8, t), 0.75], 0.45, 0.3, 1.2, 1);
      s.userData.focus = [0, 0.3, 0];
      look({ bloom: 0.35, exposure: 1.6 });
      V([lerp(1.15, 0.8, u / 1.6), 1.25, lerp(3.3, 2.9, io(u / 1.6))], [-0.02, 0.95, -0.4], 38, {
        ap: 0.014,
        focus: lerp(3.0, 2.6, io(u / 1.6)),
      });
    },
  };
};
shot(S(3) - 0.04, () => onto(S(3)));
const dayRaft = (o = {}, st = {}, rs = {}) => {
  const s = ST(st),
    w = sea(s, { ...BLUE, A: 0.42, foam: 0.5, sun: [-0.5, 0.45, -1], sunc: '#ffe2b0', ...o });
  const R = raft(rs);
  s.add(R);
  return { s, w, R };
};
shot(at(3, 'He') - 0.03, () => {
  const T0 = at(3, 'He'),
    { s, w, R } = dayRaft(
      { ...DUSK, sun: [0.35, 0.1, -1], sunc: '#ff9a55', A: 0.36 },
      { key: '#ffb27a', ki: 3.6, kp: [3.5, 3, -4], sky: '#8fa0cc' },
    );
  const p = withPoon(R, { jacket: 1 }, 0.35, PI - 0.5);
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      w.ride(R, 0, 0, t);
      p.userData.pose({ ...sit, bend: 0.3, nod: 0.1, L: [0.3, 0.52, 0.36], R: [-0.32, 0.46, 0.36] });
      s.userData.focus = [0, 0.6, 0];
      look({ bloom: 0.4, exposure: 1.3 });
      V([lerp(2.6, 1.8, io(u / 2)), lerp(1.8, 1.6, u / 2), lerp(6.6, 5.9, io(u / 2))], [0, 2.0, 0], 38, { ap: 0.02, focus: 6 });
    },
  };
});
shot(at(3, 'with') - 0.03, () => {
  const T0 = at(3, 'with'),
    s = macro({});
  const C = ['#8f9aa0', '#a08a5c', '#7f8f78'],
    T = [...Array(10)].map((_, i) => {
      const q = tin(C[i % 3], 0.1 + 0.02 * (i % 2));
      q.position.set(-0.27 + (i % 5) * 0.135, 0, -0.18 + Math.floor(i / 5) * 0.14);
      s.add(q);
      return q;
    }),
    B = [...Array(6)].map((_, i) => {
      const b = m(
        box(0.13, 0.02, 0.13, 0.006, 2),
        mat('#c9a672', 0.95, 0, gr),
        [-0.13 + (i % 3) * 0.012, 0.012 + i * 0.0215, 0.12],
        [0, i * 0.13, 0],
      );
      s.add(b);
      return b;
    });
  const cn = m(cyl(0.1, 0.1, 0.26, 36), mat('#8f9598', 0.3, 0.75), [0.33, 0.13, 0.18]);
  s.add(cn);
  return {
    s,
    up(t) {
      const u = t - T0;
      [...T, ...B].forEach((o, i) => {
        const e = back(seg(u, i * 0.055, i * 0.055 + 0.3));
        o.scale.setScalar(Math.max(0.001, e));
      });
      s.userData.focus = [0, 0.05, 0];
      look({ bloom: 0.3, exposure: 1.1 });
      V([lerp(-0.2, 0.05, io(u / 2)), 1.0, lerp(1.0, 0.88, u / 2)], [0.03, 0.24, -0.06], 41, { ap: 0.009, focus: 1.05 });
    },
  };
});
/* 4 one hundred and thirty-three */
shot(S(4) - 0.04, () => {
  const T0 = S(4),
    { s, w, R } = dayRaft(
      { deep: '#03101f', scat: '#195a8c', A: 0.7, foam: 0.22, size: 260 },
      { near: 200, far: 500, span: 6, key: '#fff0d6', ki: 4 },
    );
  const p = withPoon(R, {}, 0.55, 0.3);
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(u / 2.6);
      w.up(t);
      w.ride(R, 0, 0, t);
      p.userData.pose({ ...sit, bend: 0.25, nod: 0.3, L: [0.25, 0.42, 0.4], R: [-0.25, 0.42, 0.4] });
      s.userData.focus = [0, 0.4, 0];
      look({ bloom: 0.25, exposure: 1.2 });
      V([lerp(1.5, 5, e), lerp(8, 62, e), lerp(5, 26, e)], [0, lerp(0, 0, e), lerp(-1.4, -6, e)], 40, {
        ap: 0.02,
        roll: lerp(-0.15, 0.12, e),
      });
    },
  };
});
/* 5 the ship that sailed away */
shot(S(5) - 0.04, () => {
  const T0 = S(5),
    { s, w, R } = dayRaft({ A: 0.42, sun: [0.6, 0.4, -1] }, { kp: [5, 6, 4], span: 5, near: 40, far: 210 });
  const p = withPoon(R, {}, 0.62, PI),
    S0 = ship({ c: '#3a4450', lit: 0.4 });
  s.add(S0);
  const sm = smoke(s, 36, '#5a5a60');
  return {
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      w.ride(R, 0, 0, t);
      const a = Math.sin(t * 7.5);
      p.userData.pose({
        hip: [0, 0.93, 0],
        nod: -0.1,
        L: [0.38 + 0.16 * a, 1.86, 0.05],
        R: [-0.38 - 0.16 * a, 1.86, 0.05],
        pL: [1, 0.2, -0.2],
        pR: [-1, 0.2, -0.2],
      });
      S0.position.set(lerp(15, 5, u / 2.4), 0.2, -78);
      S0.rotation.y = PI - 0.25;
      S0.updateMatrixWorld();
      v.set(-7, 14, 0).applyMatrix4(S0.matrixWorld);
      sm(t, [v.x, v.y, v.z], 1.0, 12, 0.2, [1.2, 0]);
      s.userData.focus = [0, 1, 0];
      look({ bloom: 0.3, exposure: 1.2 });
      V([lerp(0.9, 0.4, u / 2.4), 1.7, lerp(5.4, 4.9, io(u / 2.4))], [0.25, 2.25, -3], 40, { ap: 0.014, focus: lerp(7, 10, io(u / 2)) });
    },
  };
});
shot(at(5, 'The') - 0.03, () => {
  const T0 = at(5, 'The'),
    { s, w, R } = dayRaft({ A: 0.6, size: 200 }, { kp: [-6, 9, 4], span: 9, near: 70, far: 260 });
  const p = withPoon(R, {}, 0.5, 0);
  const D = G();
  D.position.set(0, 8.6, 16);
  s.add(D);
  D.add(m(box(9, 0.2, 3, 0.03, 1), mat('#7d6a55', 0.8, 0, gr), [0, -0.1, 0.6]));
  for (const y of [0.55, 1.08]) D.add(m(cyl(0.03, 0.03, 9, 12), mat('#c9c4b4', 0.5), [0, y, -0.75], [0, 0, PI / 2]));
  for (let i = -4; i < 5; i++) D.add(m(cyl(0.025, 0.025, 1.1, 10), mat('#c9c4b4', 0.5), [i * 1.05, 0.55, -0.75]));
  const Q3 = [-0.62, 0.12, 0.95].map((x, i) => {
    const q = Q.person({
      coat: ['#28303c', '#3b3a40', '#2b3532'][i],
      pants: '#24262c',
      boot: '#141210',
      belt: 0,
      pockets: 0,
      hat: i === 1 ? 'field' : 'beret',
      hatc: '#1d232d',
      skin: '#c9a48a',
    });
    q.position.set(x, 0, -0.35);
    q.rotation.y = PI + x * -0.15;
    D.add(q);
    return q;
  });
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      R.userData.yaw = 0.4;
      w.ride(R, -1.5, -17, t);
      const a = Math.sin(t * 7.5);
      p.userData.pose({
        hip: [0, 0.93, 0],
        L: [0.42 + 0.18 * a, 1.86, 0.05],
        R: [-0.42 - 0.18 * a, 1.86, 0.05],
        pL: [1, 0.2, -0.2],
        pR: [-1, 0.2, -0.2],
        nod: -0.3,
      });
      Q3.forEach((q, i) =>
        q.userData.pose({
          nod: 0.28,
          bend: 0.12,
          look: (i - 1) * 0.12,
          L: [0.24, 1.1, 0.42],
          R: i === 1 ? [-0.2, 1.45 + 0.02 * Math.sin(t * 3), 0.5] : [-0.24, 1.1, 0.42],
        }),
      );
      s.userData.focus = [0, 8, 10];
      look({ bloom: 0.3, exposure: 1.15 });
      V([lerp(1.1, 0.7, u / 1.6), 11.0, lerp(19.7, 19.3, u / 1.6)], [-0.05, lerp(9.35, 9.2, u / 1.6), 13], 42, {
        ap: 0.02,
        focus: lerp(4.5, 24, io(seg(u, 0.35, 1.1))),
      });
    },
  };
});
shot(at(5, 'And') - 0.03, () => {
  const T0 = at(5, 'And'),
    { s, w, R } = dayRaft(
      { ...DUSK, A: 0.4, sun: [0.2, 0.09, -1], sunc: '#c8703a' },
      { key: '#ffb27a', ki: 3.0, kp: [2, 3, -5], sky: '#8fa0cc', span: 4, near: 40, far: 260 },
    );
  const p = withPoon(R, {}, 0.55, PI),
    S0 = ship({ c: '#2b2c38', lit: 0.9 });
  s.add(S0);
  const sm = smoke(s, 36, '#5b4c50');
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(u, 0.2, 1.3));
      w.up(t);
      w.ride(R, 0, 0, t);
      p.userData.pose({
        hip: [0, 0.93, 0],
        nod: 0.34 * e,
        bend: 0.1 * e,
        L: [lerp(0.4, 0.22, e), lerp(1.8, 0.84, e), 0.05],
        R: [-0.22, 0.84, 0.05],
        pL: [1, 0.2, -0.2],
      });
      S0.position.set(2 + u * 2, -0.2, -95 - u * 7);
      S0.rotation.y = PI / 2 - 0.2;
      sm(t, [2.5 + u * 2, 13, -88 - u * 7], 1.3, 15, 0.17, [-0.8, 0]);
      s.userData.focus = [0, 1, 0];
      look({ bloom: 0.4, exposure: 1.3 });
      V([lerp(-0.5, -0.2, u / 2), 1.9, lerp(4.7, 5.6, io(u / 2.4))], [0, 2.35, -3], 38, { ap: 0.014, focus: lerp(5, 6, u / 2) });
    },
  };
});
/* 6 the food runs out */
shot(S(6) - 0.04, () => {
  const T0 = S(6),
    s = macro({ key: '#a9c0ee', ki: 1.7, sky: '#6f88b8', si: 0.7, bg: '#0b1120' });
  const A = arm(CL, SK, -1, 1.05);
  s.add(A);
  const tn = tin('#8f9aa0', 0.12);
  s.add(tn);
  const c = [...Array(7)].map((_, i) => {
    const b = m(ball(0.006 + 0.004 * rnd(), 10), mat('#c9a672', 0.95));
    s.add(b);
    return b;
  });
  const O = [
    [0.24, -0.2, 1.2],
    [-0.26, -0.24, 0.3],
  ].map(([x, z, a]) => {
    const q = tin('#7f8f78', 0.11);
    q.rotation.set(PI / 2, 0, a);
    q.position.set(x, 0.05, z);
    s.add(q);
    return q;
  });
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(u, 0.05, 0.7)),
        sh = 0.012 * Math.sin(t * 26) * seg(u, 0.6, 0.8);
      const X = 0,
        Y = 0.33 + sh;
      {
        const q = lerp(0.2, 2.35, e);
        tn.rotation.set(0, 0, q);
        tn.position.set(X + Math.sin(q) * 0.06, Y - Math.cos(q) * 0.06, 0);
      }
      Q.orient(A, [-0.86, 0.05, -0.32], [-0.2, -0.2, -1]);
      A.position.set(0.098, Y - 0.012, 0.052);
      c.forEach((b, i) => {
        const q = seg(u, 0.75 + i * 0.07, 1.05 + i * 0.07);
        b.visible = q > 0;
        b.position.set(-0.05 + (i - 3) * 0.012 - 0.03 * q, lerp(0.26, 0.004, q * q), 0.01 * (i % 3));
      });
      s.userData.focus = [0, 0.15, 0];
      look({ bloom: 0.3, exposure: 1.4 });
      V([lerp(-0.15, 0.02, u / 2), 0.46, lerp(1.12, 1.0, u / 2)], [0, 0.335, 0], 36, { ap: 0.009, focus: lerp(1.12, 1.0, u / 2) });
    },
  };
});
/* 7 flashlight, spring, hook */
const helix = (r, L, turns, wire, st = 0) => {
  const P = [];
  const n = turns * 14;
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      a = k * turns * 2 * PI;
    P.push([k * L - L / 2, Math.cos(a) * r * (1 - st), Math.sin(a) * r * (1 - st)]);
  }
  return tube(P, wire, n * 3, false, 8);
};
const steel = () => mat('#d9dde0', 0.2, 0.95);
shot(S(7) - 0.04, () => {
  const T0 = S(7),
    T1 = at(7, 'spring'),
    s = macro({ key: '#a9c0ee', ki: 1.1, sky: '#6f88b8', si: 0.55, bg: '#0a0f1c' });
  const F = G(
    m(cyl(0.032, 0.032, 0.2, 36), mat('#8c9296', 0.3, 0.8), 0, [0, 0, PI / 2]),
    m(cyl(0.05, 0.034, 0.06, 36), mat('#8c9296', 0.3, 0.8), [-0.13, 0, 0], [0, 0, PI / 2]),
    m(new THREE.TorusGeometry(0.05, 0.006, 10, 40), steel(), [-0.16, 0, 0], [0, PI / 2, 0]),
    m(box(0.04, 0.012, 0.018, 0.004, 2), mat('#1f2226', 0.5), [-0.02, 0.034, 0]),
  );
  for (let i = 0; i < 7; i++)
    F.add(m(new THREE.TorusGeometry(0.0325, 0.0016, 6, 36), mat('#5f666a', 0.4, 0.8), [0.03 + i * 0.009, 0, 0], [0, PI / 2, 0]));
  const gl = glow('#ffd9a0', 9),
    dk = m(new THREE.CircleGeometry(0.046, 32), gl, [-0.159, 0, 0], [0, -PI / 2, 0]);
  dk.castShadow = false;
  F.add(dk);
  F.position.set(-0.09, 0.2, 0);
  F.rotation.z = 0.08;
  s.add(F);
  const sp = spot(s, '#ffd9a0', 5, [-0.27, 0.19, 0], [-1.2, 0.02, -0.1], 0.55, 0.8, 0, 1.3),
    gp = pt(s, '#ffd9a0', 0.25, [-0.34, 0.24, 0.05], 2);
  const sg = m(helix(0.021, 0.085, 8, 0.0028), steel());
  s.add(sg);
  const A = arm(CL, SK, 1, 0.9),
    B = arm(CL, SK, -1, 0.95);
  s.add(A, B);
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(t, T1 - 0.12, T1 + 0.55)),
        off = seg(t, T1 + 0.02, T1 + 0.1),
        k = (1 - off) * (1 + (off > 0 ? 0.6 * Math.sin(t * 90) : 0));
      gl.color.set('#ffd9a0').multiplyScalar(0.12 + 9 * k);
      sp.intensity = 5 * k;
      gp.intensity = 0.25 * k;
      Q.orient(A, [0.62, 0.25, -0.5], [0.3, -0.25, -1]);
      A.position.set(-0.17, 0.158, 0.062);
      const x = lerp(0.03, 0.24, e);
      sg.position.set(x, 0.215 + 0.05 * e, 0);
      sg.rotation.z = 0.08 + 0.12 * Math.sin(t * 20) * e * (1 - seg(t, T1 + 0.5, T1 + 1.2));
      sg.scale.x = lerp(0.6, 1.15, e);
      Q.orient(B, [-0.82, -0.05, -0.35], [-0.15, -0.3, -1]);
      B.position.set(x + 0.118, 0.212 + 0.05 * e, 0.05);
      s.userData.focus = [0, 0.15, 0];
      look({ bloom: 0.45, exposure: 1.55 });
      V([lerp(-0.05, 0.06, u / 2.2), 0.52, lerp(1.0, 0.86, io(u / 2.2))], [0.02, 0.33, 0], 36, {
        ap: 0.008,
        focus: lerp(1.0, 0.88, io(u / 2.2)),
      });
    },
  };
});
shot(at(7, 'and') - 0.03, () => {
  const T0 = at(7, 'and'),
    s = macro({ key: '#ffd2a0', ki: 2.6, kp: [3, 3, -2], bg: '#141a2a' });
  const mt = steel(),
    h = m(helix(0.02, 0.1, 6, 0.003), mt);
  s.add(h);
  const A = arm(CL, SK, -1, 1.0),
    B = arm(CL, SK, 1, 1.0);
  s.add(A, B);
  const N = 84;
  const co = [],
    hk = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N,
      a = k * 6 * 2 * PI;
    co.push([k * 0.11 - 0.055, Math.cos(a) * 0.02, Math.sin(a) * 0.02]);
    let p;
    if (k < 0.55) p = [0.035, 0.13 - (k / 0.55) * 0.13, 0];
    else {
      const q = (k - 0.55) / 0.45,
        b = q * PI * 1.22;
      p = [-0.005 + Math.cos(b) * 0.04, -Math.sin(b) * 0.05, 0];
      if (q > 0.93) p[0] += (q - 0.93) * 0.12;
    }
    hk.push(p);
  }
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(u, 0.15, 1.25));
      h.geometry.dispose();
      h.geometry = tube(
        co.map((p, i) => p.map((c, j) => lerp(c * 1.2, hk[i][j] * 1.35, e))),
        0.0036,
        170,
        false,
        8,
      );
      h.position.set(0, 0.235, 0);
      h.rotation.y = 0.35 * Math.sin(u * 1.2);
      const d = lerp(0.1, 0.24, io(seg(u, 0.95, 1.5)));
      Q.orient(A, [-0.8, 0.1, -0.4], [-0.15, -0.25, -1]);
      A.position.set(d + 0.06, 0.2, 0.07);
      Q.orient(B, [0.8, 0.1, -0.4], [0.15, -0.25, -1]);
      B.position.set(-d - 0.06, 0.2, 0.07);
      s.userData.focus = [0, 0.2, 0];
      look({ bloom: 0.4, exposure: 1.35 });
      V([lerp(-0.08, 0.04, u / 2), 0.4, lerp(0.98, 0.74, io(u / 2))], [0, 0.315, 0], 34, {
        ap: 0.007,
        focus: lerp(0.99, 0.755, io(u / 2)),
      });
    },
  };
});
/* 8 rain and birds */
shot(S(8) - 0.04, () => {
  const T0 = S(8),
    { s, w, R } = dayRaft(
      { ...NIGHT, deep: '#06182c', scat: '#22557c', hor: '#6f8296', top: '#38495e', A: 0.45, foam: 0.5, sunc: '#000000' },
      { key: '#cfdcf0', ki: 1.8, sky: '#93a8c4', si: 1.3, near: 12, far: 70, span: 3 },
    );
  const p = withPoon(R, {}, 0.55, 0.25);
  const rn = rain(s, 1100, 6),
    dr = inst(
      s,
      60,
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshPhysicalMaterial({ color: '#dfeefa', roughness: 0.05, clearcoat: 1 }),
    ),
    tn = tin('#8f9aa0', 0.1);
  R.add(tn);
  pt(s, '#ff9a55', 1.6, [1.6, 1.3, 2.4], 6);
  return {
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      w.ride(R, 0, 0, t);
      rn(t);
      p.userData.pose({
        ...kneel,
        nod: -0.62,
        bend: -0.08,
        L: [0.1, 1.17, 0.27],
        R: [-0.1, 1.17, 0.27],
        pL: [0.9, -0.5, 0],
        pR: [-0.9, -0.5, 0],
        oL: [
          [-0.2, 0.8, 0.5],
          [-1, 0.1, 0],
        ],
        oR: [
          [0.2, 0.8, 0.5],
          [1, 0.1, 0],
        ],
      });
      p.updateMatrixWorld(true);
      v.set(0, 1.21, 0.33);
      p.localToWorld(v);
      R.worldToLocal(v);
      tn.position.copy(v);
      tn.rotation.set(-0.35, 0, 0);
      for (let i = 0; i < 60; i++) {
        const q = (i / 60 + t * 1.7) % 1;
        v.set((rnd.s || 0) + 0.006 * Math.sin(i * 7), 1.3 + DECK, 0.27);
        dr.put(i, [0, -50, 0], 0.0001);
      }
      dr.done();
      s.userData.focus = [0, 0.8, 0.3];
      look({ bloom: 0.35, exposure: 1.4 });
      V([lerp(1.3, 0.9, u / 1.5), 1.55, lerp(3.7, 3.3, io(u / 1.5))], [0.02, 1.75, 0.3], 36, {
        ap: 0.013,
        focus: lerp(3.1, 2.75, io(u / 1.5)),
      });
    },
  };
});
shot(at(8, 'He', 1) - 0.03, () => {
  const T0 = at(8, 'He', 1),
    T1 = at(8, 'hands'),
    { s, w, R } = dayRaft(
      { A: 0.34, sun: [0.5, 0.3, -1] },
      { key: '#ffe0b0', ki: 3.8, kp: [3, 5, 4], near: 20, far: 120, span: 3 },
      { canopy: 0 },
    );
  const p = withPoon(R, {}, 0.35, -1.15, 0.55);
  const B = gull();
  B.scale.setScalar(1.25);
  R.add(B);
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0,
        l = io(seg(u, 0, 0.75)),
        e = io(seg(t, T1 - 0.55, T1 + 0.02));
      w.up(t);
      w.ride(R, 0, 0, t);
      const c = [lerp(-1.6, -0.52, l), lerp(1.7, DECK + 0.235, l) + (e > 0 ? 0.03 * Math.sin(t * 40) * e : 0), lerp(-0.6, 0.62, l)];
      B.position.set(...c);
      B.rotation.set(lerp(0.3, 0, l), lerp(0.9, 0.3, l), 0);
      B.userData.flap(Math.max(1 - seg(u, 0.65, 0.9), e * 0.55), 0.55 * Math.sin(t * 22));
      p.updateMatrixWorld(true);
      v.set(c[0], c[1], c[2]);
      R.localToWorld(v);
      p.worldToLocal(v);
      const g = [v.x, v.y, v.z];
      p.userData.pose({
        ...kneel,
        bend: lerp(0.3, 0.72, e),
        nod: lerp(-0.1, -0.35, e),
        L: mix3([0.32, 0.62, 0.32], [g[0] + 0.12, g[1] + 0.03, g[2] - 0.04], e),
        R: mix3([-0.32, 0.62, 0.32], [g[0] - 0.12, g[1] + 0.03, g[2] - 0.04], e),
        pL: [0.9, 0.1, -0.4],
        pR: [-0.9, 0.1, -0.4],
        oL: [
          [-0.2, -0.3, 0.9],
          [-1, -0.1, -0.1],
        ],
        oR: [
          [0.2, -0.3, 0.9],
          [1, -0.1, -0.1],
        ],
      });
      s.userData.focus = [0, 0.5, 0.4];
      look({ bloom: 0.3, exposure: 1.15 });
      V([lerp(-1.0, -0.7, u / 2), 1.45, lerp(4.9, 4.5, io(u / 2))], [0.03, 1.42, 0.2], 38, { ap: 0.014, focus: lerp(4.4, 4.0, io(u / 2)) });
    },
  };
});
const mix3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
/* 9 the shark */
shot(S(9) - 0.04, () => {
  const T0 = S(9),
    { s, w, R } = dayRaft(
      { ...DUSK, deep: '#06182f', scat: '#2d5f86', A: 0.26, foam: 0.25, sun: [-0.45, 0.12, -1], sunc: '#a85f38' },
      { key: '#ffb88a', ki: 3.2, kp: [-4, 4, -3], sky: '#8fa0cc', near: 20, far: 130, span: 4 },
    );
  const p = withPoon(R, {}, 0.3, 0.35);
  const f = fin(),
    tl = fin();
  f.scale.setScalar(1.15);
  tl.scale.set(0.62, 0.8, 0.7);
  s.add(f, tl);
  const sp = splashes(s, 70);
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0,
        a = lerp(2.25, 0.95, io(clamp((u + 0.3) / 2.6)));
      w.up(t);
      w.ride(R, 0, -1.2, t);
      const P = (o) => [Math.cos(a + o) * 1.65 + 0.05, Math.sin(a + o) * 1.35 + 0.05],
        A = P(0),
        B = P(0.4);
      f.position.set(A[0], w.y(A[0], A[1], t) + 0.1, A[1]);
      f.rotation.set(0, -Math.atan2(P(-0.05)[1] - A[1], P(-0.05)[0] - A[0]), 0.05);
      tl.position.set(B[0], w.y(B[0], B[1], t) + 0.0, B[1]);
      tl.rotation.set(0, f.rotation.y + 0.35 * Math.sin(t * 7), 0);
      sp(t, [A[0], w.y(A[0], A[1], t), A[1]], 0.32, 0.12, 0.9, 1.3);
      const lk = Math.atan2(A[0] - p.position.x, A[1] + 1.2 - p.position.z) - 0.35;
      p.userData.pose({
        ...kneel,
        bend: 0.32,
        nod: 0.18,
        look: clamp(lk, -0.9, 0.9) * 0.7,
        twist: clamp(lk, -0.9, 0.9) * 0.3,
        L: [0.3, 0.5, 0.36],
        R: [-0.24, 0.72, 0.4],
      });
      s.userData.focus = [0, 0.3, 0];
      look({ bloom: 0.4, exposure: 1.35 });
      V([lerp(0.45, 0.1, u / 2), 1.75, lerp(6.1, 5.6, io(u / 2))], [0, 1.75, -0.6], 38, { ap: 0.014, focus: lerp(5.2, 4.6, io(u / 2)) });
    },
  };
});
shot(at(9, 'With') - 0.03, () => {
  const T0 = at(9, 'With'),
    s = macro({ key: '#ffc48a', ki: 3.2, kp: [3, 3, -2], bg: '#1a1a26' });
  const A = arm(CL, SK, -1, 1.05);
  s.add(A);
  const nm = mat('#8a8178', 0.35, 0.85, gr),
    n = G(
      m(
        tube(
          [
            [0, 0.1, 0],
            [0, 0.02, 0],
            [0, -0.03, 0],
            [-0.012, -0.062, 0],
            [-0.038, -0.075, 0],
            [-0.062, -0.058, 0],
            [-0.07, -0.03, 0],
          ],
          0.0058,
          90,
        ),
        nm,
      ),
      m(cyl(0.015, 0.015, 0.005, 24), nm, [0, 0.103, 0]),
      m(new THREE.ConeGeometry(0.0058, 0.022, 16), nm, [-0.0725, -0.019, 0], [0, 0, 0.18]),
    );
  s.add(n);
  const rp = m(
    tube(
      [
        [0, 0.08, 0],
        [0.03, 0.14, 0.02],
        [0.1, 0.12, 0.05],
        [0.2, 0.02, 0.08],
        [0.36, -0.16, 0.12],
      ],
      0.006,
      60,
    ),
    mat('#c9a672', 0.95, 0, gr),
  );
  n.add(rp);
  for (let i = 0; i < 4; i++)
    n.add(m(new THREE.TorusGeometry(0.0085, 0.004, 8, 22), mat('#c9a672', 0.95), [0, 0.068 + i * 0.007, 0], [PI / 2 + 0.15, 0, 0]));
  return {
    s,
    up(t) {
      const u = t - T0;
      n.position.set(-0.02, 0.235, 0);
      n.scale.setScalar(1.25);
      n.rotation.set(0, 0.5 * Math.sin(u * 1.4) - 0.15, 0.04);
      Q.orient(A, [-0.8, 0.25, -0.4], [-0.15, -0.2, -1]);
      A.position.set(0.088, 0.285, 0.046);
      s.userData.focus = [0, 0.2, 0];
      look({ bloom: 0.45, exposure: 1.25 });
      V([lerp(-0.14, 0.0, u / 1.4), 0.36, lerp(0.86, 0.7, io(u / 1.4))], [0, 0.315, 0], 34, {
        ap: 0.007,
        focus: lerp(0.86, 0.7, io(u / 1.4)),
      });
    },
  };
});
/* 10 the rope and the storm */
shot(S(10) - 0.04, () => {
  const T0 = S(10),
    s = macro({ key: '#a9c0ee', ki: 1.9, sky: '#6f88b8', si: 0.8, bg: '#0b1120' });
  const A = arm('#d8ccb2', SK, 1, 0.35);
  A.children[2].visible = false;
  A.children[1].position.y = -0.52;
  A.add(m(new THREE.CapsuleGeometry(0.036, 0.2, 10, 24), Q.skin(SK), [0, -0.1, 0]));
  Q.orient(A, [-0.78, 0.0, -0.42], [0, -1, 0]);
  A.position.set(-0.02, 0.05, 0.0);
  s.add(A);
  const rm = mat('#d98a44', 0.95, 0, gr),
    W = [0, 1, 2, 3].map((i) => {
      const q = m(new THREE.TorusGeometry(0.044, 0.0075, 10, 44), rm, [0, -0.07 - i * 0.0145, 0], [PI / 2 + 0.05 * (i % 2), 0, 0]);
      A.add(q);
      return q;
    });
  const kn = m(ball(0.017, 20), rm, [0, -0.09, -0.05], 0, [1.3, 1, 1]);
  A.add(kn);
  const rp = m(
    tube(
      [
        [0, 0, 0],
        [0, 0.1, 0],
      ],
      0.0075,
      2,
    ),
    rm,
  );
  s.add(rp);
  const B = arm(CL, SK, -1, 1.0);
  s.add(B);
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(u, 0.1, 1.0));
      A.updateMatrixWorld(true);
      v.set(0, -0.09, -0.055);
      A.localToWorld(v);
      const b = [lerp(0.1, 0.3, e), lerp(0.12, 0.24, e), lerp(-0.02, 0.0, e)];
      rp.geometry.dispose();
      rp.geometry = tube(
        [
          [v.x, v.y, v.z],
          [lerp(v.x, b[0], 0.5), lerp(v.y, b[1], 0.5) - 0.05 * (1 - e), lerp(v.z, b[2], 0.5)],
          b,
          [b[0] + 0.18, b[1] - 0.12, b[2] - 0.12],
          [0.75, 0.01, -0.32],
        ],
        0.0075,
        90,
        false,
        10,
      );
      W.forEach((q, i) => q.scale.setScalar(lerp(1.35, 1, e)));
      Q.orient(B, [-0.7, -0.1, -0.55], [-0.1, -0.4, -1]);
      B.position.set(b[0] + 0.075, b[1] + 0.0, b[2] + 0.075);
      s.userData.focus = [0, 0.08, 0];
      look({ bloom: 0.3, exposure: 1.4 });
      V([lerp(0.0, 0.06, u / 2), 0.74, lerp(0.8, 0.7, io(u / 2))], [0.05, 0.185, -0.02], 36, { ap: 0.008, focus: 0.92 });
    },
  };
});
shot(at(10, 'so') - 0.03, () => {
  const T0 = at(10, 'so'),
    s = NST({ key: '#b9caf0', ki: 1.6, kp: [-5, 6, -4], sky: '#6f86b0', si: 0.9, near: 14, far: 75, span: 5 }),
    w = sea(s, { ...NIGHT, deep: '#040b16', scat: '#1f4d70', hor: '#3c4d66', top: '#141d2e', A: 2.1, foam: 1.0 });
  const R = raft({ canopy: 0 });
  s.add(R);
  const p = withPoon(R, {}, 0.25, 0.35);
  const rn = rain(s, 1300, 7, '#b9cbe4', 0.9),
    sp = splashes(s, 220);
  const rp = m(
    tube(
      [
        [0, 0, 0],
        [0, 0.1, 0],
      ],
      0.013,
      2,
    ),
    mat('#e08a3c', 0.9),
  );
  R.add(rp);
  const L = new THREE.DirectionalLight('#dfe8ff', 0);
  L.position.set(4, 8, -6);
  s.add(L);
  pt(s, '#ff9a55', 0, [0, 1, 2], 4);
  return {
    s,
    up(t) {
      const u = t - T0,
        fl = Math.max(0, 1 - Math.abs(u - 0.55) * 9) + 0.7 * Math.max(0, 1 - Math.abs(u - 0.75) * 10);
      w.up(t * 1.05);
      const tt = t * 1.05;
      w.ride(R, 0, 0, tt, 1.2, 1.0);
      rn(t, [0, R.position.y - 1, 0]);
      p.userData.pose({
        hip: [0, 0.3, -0.05],
        fL: [0.24, 0.08, 0.42],
        fR: [-0.24, 0.08, 0.36],
        kL: [0.4, 1, 0.2],
        kR: [-0.4, 1, 0.2],
        bend: 0.62,
        nod: 0.1,
        L: [0.42, 0.05, 0.52],
        R: [-0.42, 0.05, 0.52],
        oL: [
          [0.1, 0, 1],
          [0, -1, 0],
        ],
        oR: [
          [-0.1, 0, 1],
          [0, -1, 0],
        ],
      });
      p.updateMatrixWorld(true);
      p.userData.seg.R.c.getWorldPosition(v);
      R.worldToLocal(v);
      rp.geometry.dispose();
      rp.geometry = tube(
        [
          [v.x, v.y, v.z],
          [v.x - 0.25, v.y + 0.12, v.z + 0.08],
          [-1.0, 0.32, 0.85],
          [-1.12, 0.2, 1.13],
        ],
        0.013,
        50,
      );
      sp(t, [1.1, R.position.y + 0.1, 0.9], 1.3, 1.5, 2.4, 1.1);
      L.intensity = fl * 9;
      w.u.uP.value.set('#141d2e').lerp(new THREE.Color('#9fb4d8'), fl * 0.7);
      s.userData.focus = [0, R.position.y + 0.5, 0];
      look({ bloom: 0.4, exposure: 1.55 + fl * 0.5 });
      V([lerp(0.9, 0.5, u / 2), R.position.y * 0.45 + 1.7, lerp(5.6, 5.0, io(u / 2))], [0, R.position.y * 0.75 + 1.35, -0.4], 40, {
        ap: 0.016,
        focus: 5,
        roll: 0.09 * Math.sin(t * 1.5),
      });
    },
  };
});
/* 11 the water changes colour */
shot(S(11) - 0.04, () => {
  const T0 = S(11),
    T1 = at(11, 'changes') - 0.1,
    s = ST({ key: '#fff0d6', ki: 4, kp: [-5, 9, 4], near: 120, far: 400, span: 5 }),
    w = sea(s, { ...BLUE, deep: '#03101f', scat: '#195a8c', A: 0.42, foam: 0.3 });
  const R = raft();
  s.add(R);
  const p = withPoon(R, {}, 0.62, 0.2);
  const a = new THREE.Color('#03101f'),
    b = new THREE.Color('#0b7a68'),
    c = new THREE.Color('#195a8c'),
    d = new THREE.Color('#5fe0b4');
  return {
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(t, T1, T1 + 1.2));
      w.up(t);
      w.ride(R, 0, 0, t);
      w.u.uD.value.copy(a).lerp(b, e);
      w.u.uS.value.copy(c).lerp(d, e);
      p.userData.pose({
        ...kneel,
        bend: lerp(0.2, 0.5, e),
        nod: lerp(0.1, 0.4, e),
        L: [0.24, 0.5, 0.42],
        R: [-0.24, lerp(0.6, 0.25, e), lerp(0.4, 0.6, e)],
      });
      s.userData.focus = [0, 0.3, 0];
      look({ bloom: 0.25, exposure: 1.2 });
      V([lerp(1.2, 0.4, io(u / 2.6)), lerp(9.5, 8.2, io(u / 2.6)), lerp(5.2, 4.6, u / 2.6)], [0, 0, lerp(-2.0, -1.75, u / 2.6)], 40, {
        ap: 0.02,
        roll: lerp(0.12, -0.04, u / 2.6),
      });
    },
  };
});
const coast = (s, z, n = 26, sc = 1) => {
  const g = new THREE.PlaneGeometry(260, 40, 120, 30);
  g.rotateX(-PI / 2);
  const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i),
      k = (20 - q.getZ(i)) / 40;
    q.setY(i, -1 + k * 9 * (0.6 + 0.4 * Math.sin(x * 0.05 + 1) * Math.sin(x * 0.021)) + 0.3 * Math.sin(x * 0.3 + k * 9));
  }
  g.computeVertexNormals();
  const o = G(m(g, mat('#4f7d58', 0.95, 0, gr)), m(box(260, 0.8, 5, 0.2, 1), mat('#ead6a8', 0.95), [0, -0.05, 20]));
  for (let i = 0; i < n; i++) {
    const p = palm((i % 5) + 1, 6 + rnd() * 3);
    p.position.set((rnd() - 0.5) * 90 * sc, 0.6 + rnd() * 1.2, 17 - rnd() * 9);
    o.add(p);
  }
  o.position.z = z;
  s.add(o);
  return o;
};
shot(at(11, 'Land') - 0.03, () => {
  const T0 = at(11, 'Land'),
    { s, w, R } = dayRaft(
      { ...GREEN, A: 0.24, foam: 0.3, sun: [0.5, 0.5, -1], sunc: '#fff0c8' },
      { key: '#fff0d0', ki: 4.2, kp: [4, 6, 3], near: 60, far: 260, span: 4 },
    );
  coast(s, -82, 24);
  const p = withPoon(R, {}, 0.62, PI);
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0,
        e = io(seg(u, 0.1, 0.9));
      w.up(t);
      w.ride(R, 0, 0, t);
      p.userData.pose({
        hip: [0, lerp(0.5, 0.93, e), 0],
        bend: 0.1 * (1 - e),
        nod: -0.05,
        L: [0.24, 0.84, 0.06],
        R: [-0.2, lerp(1.0, 1.62, e), 0.22],
        pR: [-1, 0.0, 0],
      });
      s.userData.focus = [0, 1, 0];
      look({ bloom: 0.22, exposure: 1.05, vig: 0.3 });
      V([lerp(0.9, 0.5, u / 1.6), 1.8, lerp(5.4, 4.9, io(u / 1.6))], [0.1, 2.25, -3], 40, { ap: 0.013, focus: lerp(6, 16, io(u / 1.4)) });
    },
  };
});
/* 12 rescue */
shot(S(12) - 0.04, () => {
  const T0 = S(12),
    { s, w, R } = dayRaft(
      { ...GREEN, A: 0.24, foam: 0.35, sun: [-0.5, 0.5, -1], sunc: '#fff0c8' },
      { key: '#fff0d0', ki: 4.2, kp: [-4, 6, 4], near: 60, far: 240, span: 6 },
    );
  coast(s, -95, 16, 1.3);
  const p = withPoon(R, {}, 0.3, 2.4);
  const B = fishboat();
  s.add(B);
  const M = [
    [-1.25, '#c8553a'],
    [-0.35, '#e6dcc4'],
    [1.25, '#4b7f9a'],
  ].map(([x, c], i) => {
    const q = strawhat(
      Q.person({
        coat: c,
        pants: '#7a6a50',
        boot: '#7a4f35',
        skin: ['#8a5c40', '#a06c4a', '#7c5138'][i],
        hair: '#191514',
        belt: 0,
        pockets: 0,
      }),
    );
    shirt(q, c);
    q.position.set([-1.45, -0.75, 1.25][i], 0.19, i === 1 ? 0.33 : 0.06);
    B.add(q);
    return { q, x, i };
  });
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0,
        e = io(u / 2.8);
      w.up(t);
      w.ride(R, -0.95, 1.0, t);
      B.userData.yaw = -0.28;
      w.ride(B, lerp(2.0, 0.95, e), lerp(-3.4, -2.1, e), t, 1.2, 0.6, 0.0);
      const a = Math.sin(t * 7);
      p.userData.pose({ hip: [0, 0.93, 0], L: [0.36 + 0.1 * a, 1.84, 0.1], R: [-0.24, 0.95, 0.14], pL: [1, 0.2, -0.2], nod: -0.05 });
      M.forEach(({ q, i }) => {
        q.rotation.y = [-0.9, -0.7, -1.0][i];
        q.userData.pose(
          i === 1
            ? { hip: [0, 0.93, 0], L: [0.24, 0.9, 0.1], R: [-0.36 - 0.12 * Math.sin(t * 6 + 1), 1.82, 0.12], pR: [-1, 0.2, -0.2] }
            : i === 0
              ? { hip: [0, 0.86, 0.0], bend: 0.3, L: [0.16, 1.02, 0.62], R: [-0.16, 1.02, 0.62] }
              : {
                  hip: [0, 0.5, -0.1],
                  fL: [0.14, 0.1, 0.32],
                  fR: [-0.14, 0.1, 0.3],
                  bend: 0.15,
                  L: [0.2, 0.7, 0.35],
                  R: [-0.2, 0.7, 0.35],
                },
        );
      });
      s.userData.focus = [0, 1, -1];
      look({ bloom: 0.22, exposure: 1.05, vig: 0.3 });
      V([lerp(0.35, 0.55, e), 2.0, lerp(11.6, 10.9, e)], [0.72, 3.15, -1.5], 40, { ap: 0.015, focus: lerp(12.1, 11.4, e) });
    },
  };
});
const beach = (s, dir = 1) => {
  const g = new THREE.PlaneGeometry(90, 60, 200, 160);
  g.rotateX(-PI / 2);
  const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i),
      z = q.getZ(i);
    q.setY(i, dir * z * 0.055 + 0.03 * Math.sin(x * 1.3 + z * 2.1) * 0.5 + 0.012 * Math.sin(x * 5 + z * 3) + 0.05 * Math.sin(x * 0.23));
  }
  g.computeVertexNormals();
  const b = m(g, mat('#e2c591', 0.95, 0, { bumpMap: Q.grit, bumpScale: 2.2 }));
  s.add(b);
  return (x, z) => dir * z * 0.055 + 0.03 * Math.sin(x * 1.3 + z * 2.1) * 0.5 + 0.012 * Math.sin(x * 5 + z * 3) + 0.05 * Math.sin(x * 0.23);
};
const prints = (s, h, P) =>
  P.map(([x, z, a]) => {
    const f = m(ball(0.055, 18), mat('#b08f5f', 1), [x, h(x, z) + 0.001, z], [0, a, 0], [0.85, 0.09, 2.0]);
    f.castShadow = false;
    s.add(f);
    return f;
  });
shot(at(12, 'And') - 0.03, () => {
  const T0 = at(12, 'And'),
    s = ST({ key: '#ffe6bd', ki: 4.4, kp: [4, 5, 3], near: 40, far: 160, span: 4 }),
    w = sea(s, { ...GREEN, A: 0.07, foam: 0.9, size: 60, sunc: '#000000' });
  const h = beach(s, -1);
  for (let i = 0; i < 9; i++) {
    const p = palm(i + 1, 5.5 + rnd() * 2.5);
    const x = (i - 4) * 2.7 + rnd() * 1.2,
      z = -12 - rnd() * 5;
    p.position.set(x, h(x, z), z);
    if (i > 3) p.position.x += 1.3;
    if (i < 1 || i > 3) s.add(p);
  }
  const p = poon({});
  s.add(p);
  const F = [...Array(9)].map((_, i) => [i % 2 ? -0.11 : 0.11, 1.0 - i * 0.42 + 0.2, PI]),
    ft = prints(s, h, F);
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0,
        z = 0.55 - u * 0.85,
        a = ((u * 0.85) / 0.84) * 2 * PI;
      w.up(t);
      const f = (b) => [0.1 + Math.max(0, Math.sin(b)) * 0.1, -Math.cos(b) * 0.19];
      const l = f(a),
        r = f(a + PI);
      p.position.set(0, h(0, z) + 0.01, z);
      p.rotation.y = PI;
      p.userData.pose({
        hip: [0, 0.905 + 0.015 * Math.cos(a * 2), 0],
        nod: 0.08,
        bend: 0.1,
        side: 0.03 * Math.sin(a),
        fL: [0.11, l[0], l[1]],
        fR: [-0.11, r[0], r[1]],
        L: [0.25, 0.86, 0.08 + 0.14 * Math.cos(a)],
        R: [-0.25, 0.86, 0.08 - 0.14 * Math.cos(a)],
      });
      ft.forEach((q, i) => (q.visible = F[i][1] > z + 0.12));
      s.userData.focus = [0, 0.8, 0];
      look({ bloom: 0.2, exposure: 1.0, vig: 0.3 });
      V([lerp(1.0, 0.6, u / 1.8), 1.25, lerp(4.6, 4.3, u / 1.8)], [0, 1.85, -1.5], 40, { ap: 0.013, focus: lerp(4.3, 5.0, u / 1.8) });
    },
  };
});
/* 13 the record: he looks back at the sea */
const end = (T0, wide) => {
  const s = ST({ key: '#ffc08a', ki: 4.0, kp: [3, 2.6, -5], sky: '#a9b4d8', si: 1.4, near: 50, far: 230, span: 4 }),
    w = sea(s, {
      deep: '#0b5a5c',
      scat: '#56b8a4',
      hor: '#ffc796',
      top: '#7f8fc0',
      A: 0.12,
      foam: 0.8,
      size: 170,
      sun: [0.16, 0.085, -1],
      sunc: '#ff9a50',
    });
  const h = beach(s, 1);
  const p = poon({ coat: '#efe6d2', pants: '#5b6470' });
  p.position.set(0, h(0, 3.2), 3.2);
  p.rotation.y = PI;
  s.add(p);
  prints(
    s,
    h,
    [...Array(8)].map((_, i) => [i % 2 ? -0.11 : 0.11, 3.5 + i * 0.42, PI]),
  );
  const R = raft();
  s.add(R);
  R.userData.yaw = 0.5;
  return {
    light: true,
    s,
    up(t) {
      const u = t - T0;
      w.up(t);
      w.ride(R, -3.4, -26, t);
      const e = io(seg(u, 0.2, 1.2));
      p.userData.pose({
        hip: [0, 0.93, 0],
        nod: 0.03 * Math.sin(t),
        look: wide ? 0.12 * Math.sin(t * 0.7) : 0.3 * (1 - e),
        L: [0.22, 0.84, 0.05],
        R: [-0.22, 0.84, 0.05],
      });
      s.userData.focus = [0, 1, 2.5];
      look({ bloom: 0.35, exposure: 1.05, vig: 0.4 });
      wide
        ? V([lerp(0.35, 0.15, io(u / 5)), 2.0, lerp(8.0, 10.6, io(u / 5.5))], [-0.35, 2.55, -3], 38, {
            ap: 0.016,
            focus: lerp(5, 7.4, io(u / 5.5)),
          })
        : V([lerp(0.75, 0.45, u / 2), 1.72, lerp(6.5, 6.1, io(u / 2))], [0.08, 2.05, 1], 36, {
            ap: 0.013,
            focus: lerp(3.4, 3.0, io(u / 2)),
          });
    },
  };
};
shot(S(13) - 0.04, () => end(S(13), 0));
shot(at(13, 'He') - 0.03, () => end(at(13, 'He'), 1));
