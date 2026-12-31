// The starter film: five lines, six shots. Copy this folder to begin your own.
import { THREE, stage, lerp, io, shot, S, at, V, look, pt, spot, PI, Q } from '../../engine/scene.js';
import { sea, shirt, wood } from '../../engine/sea.js';
const { G, m, mat, box, ball, cyl, lathe, person, glow } = Q;

const night = (o = {}) =>
  stage({
    key: '#a9bfec',
    ki: 1.6,
    kp: [-5, 7, 5],
    sky: '#5f78a8',
    si: 0.9,
    bg: '#0a1020',
    fog: '#0f1828',
    near: 20,
    far: 120,
    span: 6,
    ...o,
  });
const TOM = { coat: '#c98a2b', pants: '#2c3440', hat: 'flat', hatc: '#3a4252', belt: 0, pockets: 0 };
const BROTHER = { coat: '#35557a', pants: '#2a2c33', hat: 'beret', hatc: '#23304a', belt: 0, pockets: 0 };

const sailor = (o) => {
  const p = person(o);
  shirt(p, o.coat); // a loose shirt over the trousers
  return p;
};

function lighthouse() {
  const o = G();
  o.add(
    m(
      lathe([
        [0.001, 0],
        [7, 0],
        [6.2, 1.2],
        [4.5, 2.2],
        [3.4, 2.8],
        [0.001, 3],
      ]),
      mat('#2c2f36', 0.95),
    ),
  );
  for (let i = 0; i < 5; i++) {
    const a = 1.7 - i * 0.16;
    o.add(m(cyl(a - 0.16, a, 2.6, 48), mat(i % 2 ? '#a83a2c' : '#d9d4c8', 0.8), [0, 4.1 + i * 2.6, 0]));
  }
  o.add(m(cyl(1.35, 1.35, 0.2, 48), mat('#22252b', 0.6), [0, 15.9, 0]));
  o.add(m(cyl(0.62, 0.62, 1.3, 32), glow('#ffc070', 1.7), [0, 16.65, 0]));
  for (let i = 0; i < 8; i++)
    o.add(m(cyl(0.035, 0.035, 1.4, 10), mat('#22252b', 0.5), [Math.cos((i * PI) / 4) * 0.85, 16.7, Math.sin((i * PI) / 4) * 0.85]));
  o.add(
    m(
      lathe([
        [0.001, 1],
        [0.35, 0.75],
        [1.05, 0.05],
        [1.0, 0],
      ]),
      mat('#8c2f24', 0.6),
      [0, 17.4, 0],
    ),
  );
  return o;
}

// line 0: the lighthouse at night, slowly moving closer
shot(0, () => {
  const s = night({ span: 22, near: 60, far: 220 });
  const water = sea(s, { deep: '#040a14', scat: '#17395a', hor: '#26395a', top: '#080f20', A: 0.45, foam: 0.6 });
  const tower = lighthouse();
  tower.position.set(0, -1, 0);
  s.add(tower);
  pt(s, '#ffb45a', 260, [0, 15.6, 2.5], 60);
  return {
    s,
    up(t) {
      water.up(t);
      s.userData.focus = [0, 6, 0];
      look({ bloom: 0.6, exposure: 1.5 });
      const k = io(t / S(1));
      V([lerp(15, 10, k), lerp(4, 5.5, k), lerp(44, 34, k)], [0, lerp(11.5, 12.5, k), 0], 38, { ap: 0.03 });
    },
  };
});

function lampRoom() {
  const s = night({ key: '#8fa8d8', ki: 0.7, si: 0.45, near: 6, far: 26, span: 3 });
  s.add(m(cyl(3, 3, 0.1, 64), wood('#5b4632'), [0, -0.05, 0]));
  s.add(m(new THREE.CylinderGeometry(3, 3, 5, 48, 1, true), mat('#59616e', 0.9, 0, { side: THREE.BackSide }), [0, 2.5, 0]));
  s.add(m(cyl(0.34, 0.42, 0.9, 40), mat('#3a3f48', 0.5), [0, 0.45, -0.9]));
  s.add(m(cyl(0.25, 0.25, 0.62, 40), glow('#ffb860', 1.6), [0, 1.24, -0.9]));
  for (const y of [0.92, 1.58]) s.add(m(cyl(0.34, 0.34, 0.06, 40), mat('#b08a4a', 0.35, 0.8), [0, y, -0.9]));
  return s;
}

// line 1: the lamp is already burning, and Tom stops
shot(S(1) - 0.04, () => {
  const from = S(1);
  const s = lampRoom();
  const lamp = pt(s, '#ffab4d', 9, [0, 1.35, -0.4], 12);
  const tom = sailor(TOM);
  tom.position.set(0.55, 0, 0.75);
  tom.rotation.y = PI + 0.35;
  s.add(tom);
  return {
    s,
    up(t) {
      const k = io((t - from) / 2.6);
      lamp.intensity = 9 * (1 + 0.06 * Math.sin(t * 13));
      tom.userData.pose({ nod: -0.05, look: lerp(0.3, 0, k), bend: lerp(0.06, -0.05, k) });
      s.userData.focus = [0.2, 1, 0];
      look({ bloom: 0.5, exposure: 1.25 });
      V([lerp(1.5, 1.25, k), 1.75, lerp(3.0, 2.5, k)], [0.1, 1.2, -0.3], 42, { ap: 0.02, focus: 3 });
    },
  };
});

// line 2: wet footprints climb the stairs, one by one
shot(S(2) - 0.04, () => {
  const from = S(2);
  const s = night({ key: '#9fb8ea', ki: 0.9, si: 0.4, near: 5, far: 14, span: 3 });
  for (let i = 0; i < 9; i++)
    s.add(m(box(2.2, 0.2, 0.42, 0.015), mat('#8b8577', 0.9, 0, { bumpMap: Q.grit, bumpScale: 1.5 }), [0, i * 0.2 - 0.1, -i * 0.42]));
  for (const x of [-1.2, 1.2]) s.add(m(box(0.2, 7, 7, 0.02), mat('#3b414c', 0.95), [x, 2, -1.5]));
  const water = mat('#4a4136', 0.18, 0, { envMapIntensity: 0.8 });
  const print = (g, side) => {
    g.add(m(ball(1, 24), water, [0, 0, 0.085], 0, [0.034, 0.003, 0.042]));
    g.add(m(ball(1, 24), water, [side * 0.012, 0, 0.01], 0, [0.026, 0.003, 0.06]));
    g.add(m(ball(1, 24), water, [0, 0, -0.06], 0, [0.046, 0.003, 0.045]));
    for (let k = 0; k < 5; k++)
      g.add(
        m(ball(1, 16), water, [side * (0.036 - k * 0.018), 0, -0.118 + k * 0.007], 0, [0.0125 - k * 0.0012, 0.003, 0.016 - k * 0.0015]),
      );
    g.traverse((o) => (o.castShadow = false));
    return g;
  };
  const steps = [...Array(7)].map((_, i) => {
    const foot = print(G(), i % 2 ? -1 : 1);
    foot.position.set(i % 2 ? 0.15 : -0.15, i * 0.2 + 0.001, 0.02 - i * 0.42);
    s.add(foot);
    return foot;
  });
  spot(s, '#ffb163', 26, [0.7, 4.2, -4], [0, 0.4, -0.6], 0.7, 0.9);
  return {
    s,
    up(t) {
      steps.forEach((foot, i) => (foot.visible = t > from - 0.2 + i * 0.32));
      const k = io((t - from) / 2.8);
      s.userData.focus = [0, 0.6, -1];
      look({ bloom: 0.35, exposure: 1.55, vig: 0.7 });
      V([0.2, lerp(1.7, 2.3, k), lerp(0.9, 0.35, k)], [0, lerp(0.15, 0.75, k), lerp(-0.45, -1.2, k)], 44, { ap: 0.012 });
    },
  };
});

// line 3: Tom shouts into the dark
shot(S(3) - 0.04, () => {
  const from = S(3);
  const s = lampRoom();
  const tom = sailor(TOM);
  s.add(tom);
  pt(s, '#ff8a3a', 5, [0.7, 1.5, -0.7], 8);
  spot(s, '#bcd0ff', 14, [-1.6, 2.2, 2.2], [0, 1.4, 0], 0.5);
  return {
    s,
    up(t) {
      const u = t - from;
      const shake = 0.012 * Math.exp(-u * 1.2);
      tom.userData.pose({ bend: 0.04, nod: -0.06, L: [0.42, 1.18, 0.34], R: [-0.42, 1.1, 0.3] });
      s.userData.focus = [0, 1.3, 0];
      look({ bloom: 0.4, exposure: 1.3 });
      V([shake * Math.sin(t * 50) - 0.25, 1.42 + shake * Math.cos(t * 43), lerp(2.5, 1.9, io(u / 1.6))], [0, 1.58, 0], 42, { ap: 0.02 });
    },
  };
});

// line 4: it was only his brother, then the two of them watch the sea
shot(S(4) - 0.04, () => {
  const from = S(4);
  const s = lampRoom();
  const brother = sailor(BROTHER);
  brother.position.set(0.15, 0, 0.1);
  s.add(brother);
  s.add(m(box(0.42, 0.3, 0.26, 0.09, 6), mat('#8a7350', 0.95), [0.62, 0.15, 0.25]));
  pt(s, '#ffab4d', 8, [-0.5, 1.9, 0.9], 10);
  return {
    s,
    up(t) {
      const k = io((t - from) / 0.9);
      const wave = 0.08 * Math.sin((t - from) * 9);
      brother.userData.pose({ cock: 0.12 * k, R: [lerp(-0.25, -0.42 + wave, k), lerp(0.85, 1.62, k), lerp(0.06, 0.16, k)] });
      s.userData.focus = [0, 1.2, 0];
      look({ bloom: 0.45, exposure: 1.3 });
      V([-0.5, 1.45, lerp(3.3, 3.0, k)], [0, 1.42, 0], 40, { ap: 0.02 });
    },
  };
});
shot(at(4, 'home') - 0.1, () => {
  const from = at(4, 'home') - 0.1;
  const s = night({ near: 40, far: 180, key: '#ffb98a', ki: 2.2, kp: [6, 3, -8] });
  const water = sea(s, {
    deep: '#0a1a33',
    scat: '#2c5680',
    hor: '#c98255',
    top: '#3b4a7a',
    A: 0.35,
    foam: 0.5,
    sun: [0.03, 0.03, -1],
    sunc: '#5a2c12',
  });
  water.mesh.position.y = -6;
  s.add(m(box(9, 0.3, 3, 0.05), wood('#4e3c2c'), [0, -0.15, 0.4]));
  const pair = [sailor(TOM), sailor(BROTHER)];
  pair.forEach((p, i) => {
    p.position.set(i ? 0.3 : -0.3, 0, 0);
    p.rotation.y = PI;
    s.add(p);
  });
  return {
    s,
    up(t) {
      water.up(t);
      pair[0].userData.pose({ look: -0.25, L: [0.25, 0.8, 0.06], R: [-0.25, 0.82, 0.06] });
      pair[1].userData.pose({ look: 0.12, R: [-0.55, 1.38, -0.08], pR: [-0.4, -0.7, -0.6] });
      s.userData.focus = [0, 1, 0];
      look({ bloom: 0.3, exposure: 1.0 });
      V([0, 1.35, lerp(3.2, 4.6, io((t - from) / 3))], [0, 1.45, 0], 40, { ap: 0.015 });
    },
  };
});
