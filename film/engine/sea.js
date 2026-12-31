import { THREE, rng, clamp, lerp, seg, io } from './engine.js';
import * as Q from './models.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const { G, m, mat, box, ball, cyl, tube, lathe, glow, cloth } = Q,
  PI = Math.PI;
// ---------- the ocean: same waves in JS (raft) and GLSL (surface) ----------
const WV = [
  [0.8, 0.6, 23, 0.62, 0],
  [0.95, -0.3, 14, 0.4, 1.3],
  [0.3, 0.95, 9.1, 0.25, 2.1],
  [-0.5, 0.86, 5.7, 0.135, 0.7],
  [0.98, 0.2, 3.4, 0.07, 4],
  [-0.2, -0.98, 2.1, 0.036, 2.6],
].map(([x, z, L, a, p]) => {
  const n = Math.hypot(x, z),
    k = (2 * PI) / L;
  return [(x / n) * k, (z / n) * k, a, Math.sqrt(9.8 * k) * 0.8, p];
});
export const waveY = (x, z, t, A) => {
  let y = 0;
  for (const [kx, kz, a, w, p] of WV) y += a * (Math.exp(Math.sin(x * kx + z * kz - w * t + p) - 1) - 0.466) * 2;
  return y * A;
};
const f = (v) => {
  const s = String(+v.toFixed(5));
  return /[.e]/.test(s) ? s : s + '.';
};
const glsl = WV.map(
  ([kx, kz, a, w, p]) =>
    `{float q=p.x*${f(kx)}+p.y*${f(kz)}-uT*${f(w)}+${f(p)};float e=exp(sin(q)-1.)*2.*${f(a)};h+=e-.932*${f(a)};g+=e*cos(q)*vec2(${f(kx)},${f(kz)});}`,
).join('\n');
const fine = [
  [0.7, 0.7, 1.15, 0.016],
  [-0.9, 0.4, 0.71, 0.0095],
  [0.2, -1, 0.43, 0.006],
  [1, 0.1, 0.27, 0.0036],
  [-0.6, -0.8, 0.17, 0.0021],
]
  .map(([x, z, L, a], i) => {
    const k = (2 * PI) / L;
    return `g+=${f(a * k)}*cos(p.x*${f(x * k)}+p.y*${f(z * k)}-uT*${f(Math.sqrt(9.8 * k))}+${f(i * 1.7)}+2.*sin(p.y*${f(0.9 + i * 0.7)}+p.x*${f(0.6 + i * 0.5)}))*vec2(${f(x)},${f(z)})*fd;`;
  })
  .join('\n');
export function sea(
  s,
  {
    deep = '#05080f',
    scat = '#123048',
    hor = '#24304a',
    top = '#0c1222',
    A = 0.5,
    foam = 0.5,
    rough = 0.16,
    ref = 1,
    size = 170,
    sun = [0.4, 0.35, -1],
    sunc = '#000000',
  } = {},
) {
  const n = 300,
    g = new THREE.PlaneGeometry(2, 2, n, n);
  g.rotateX(-PI / 2);
  const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const e = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2.3) * size;
    q.setXYZ(i, e(q.getX(i)), 0, e(q.getZ(i)));
  }
  const C = (c) => new THREE.Color(c),
    u = {
      uT: { value: 0 },
      uA: { value: A },
      uD: { value: C(deep) },
      uS: { value: C(scat) },
      uH: { value: C(hor) },
      uP: { value: C(top) },
      uF: { value: foam },
      uR: { value: ref },
      uL: { value: new THREE.Vector3(...sun).normalize() },
      uLc: { value: C(sunc) },
    };
  const a = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: rough, envMapIntensity: 0, specularIntensity: 0.9 });
  a.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, u);
    const W = `uniform float uT,uA;varying vec3 vW;float wave(vec2 p,out vec2 g){float h=0.;g=vec2(0.);${glsl}
g*=uA;return h*uA;}\n`;
    o.vertexShader =
      W +
      o.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position;{vec2 g;transformed.y=wave(position.xz,g);}vW=transformed;',
      );
    o.fragmentShader =
      W +
      `uniform vec3 uD,uS,uH,uP,uL,uLc;uniform float uF,uR;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}
vec3 wn;float wh,fm;\n` +
      o.fragmentShader
        .replace(
          '#include <color_fragment>',
          `{vec2 p=vW.xz,g;wh=wave(p,g);float ds=distance(cameraPosition,vW),fd=1./(1.+ds*ds*.0009);${fine}
wn=normalize(vec3(-g.x,1.,-g.y));float c=smoothstep(-.25,1.15,wh/max(uA,.05));float nn=ns(p*3.1+uT*.2)*.5+ns(p*8.3-uT*.3)*.3+ns(p*21.)*.2;fm=smoothstep(1.02,1.5,wh/max(uA,.05)+nn*.75)*uF*smoothstep(.35,.7,nn+.12)*(1.-smoothstep(30.,95.,ds)*.92);diffuseColor.rgb=mix(mix(uD,uS,c*c),vec3(.82,.88,.92),fm);}`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.9,fm);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);')
        .replace(
          '#include <emissivemap_fragment>',
          '{vec3 vd=normalize(cameraPosition-vW);float fr=.02+.98*pow(1.-max(dot(wn,vd),0.),5.);vec3 r=reflect(-vd,wn);vec3 sk=mix(uH,uP,smoothstep(0.,.55,abs(r.y)));sk+=uLc*pow(max(dot(r,uL),0.),220.)*14.+uLc*pow(max(dot(r,uL),0.),12.)*.5;totalEmissiveRadiance+=sk*fr*uR*(1.-fm);}',
        );
  };
  a.customProgramCacheKey = () => 'sea';
  const w = new THREE.Mesh(g, a);
  w.receiveShadow = true;
  w.frustumCulled = false;
  s.add(w);
  const dm = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { h: u.uH, p: u.uP, l: u.uL, c: u.uLc },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec3 d;uniform vec3 h,p,l,c;void main(){vec3 n=normalize(d);float q=max(dot(n,l),0.);gl_FragColor=vec4(mix(h,p,smoothstep(0.,.55,n.y))+c*(pow(q,9.)*.45+pow(q,60.)*.8+smoothstep(.9988,.9994,q)*9.),1.);}',
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), dm);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  s.add(dome);
  if (s.fog) s.fog.color.copy(u.uH.value);
  return {
    u,
    mesh: w,
    dome,
    up(t) {
      u.uT.value = t;
      if (s.fog) s.fog.color.copy(u.uH.value);
    },
    y: (x, z, t) => waveY(x, z, t, u.uA.value),
    ride(o, x, z, t, r = 1.1, k = 1, dy = 0) {
      const y = (a, b) => waveY(a, b, t, u.uA.value),
        l = y(x - r, z),
        R = y(x + r, z),
        b = y(x, z - r),
        F = y(x, z + r);
      o.position.set(x, (l + R + b + F + y(x, z) * 2) / 6 + dy, z);
      const yaw = o.userData.yaw || 0;
      o.rotation.set(Math.atan2(b - F, 2 * r) * -k, yaw, Math.atan2(R - l, 2 * r) * k, 'ZXY');
    },
  };
}
// ---------- things ----------
const gr = { bumpMap: Q.grit, bumpScale: 1.2 };
export const wood = (c = '#8a6a48') => mat(c, 0.75, 0, gr);
const CAN = '#d9772f';
export function raft({ canopy = 1, junk = 1 } = {}) {
  const o = G(),
    r = rng(11);
  for (let i = 0; i < 9; i++)
    o.add(
      m(
        box(2.36, 0.05, 0.235, 0.012, 2),
        wood(['#8a6a48', '#7d5f40', '#957452'][Math.floor(r() * 3)]),
        [0, 0.135 + r() * 0.008, -1.05 + i * 0.2625],
        [0, (r() - 0.5) * 0.012, 0],
      ),
    );
  for (const x of [-1.1, 1.1]) o.add(m(box(0.14, 0.16, 2.44, 0.02, 2), wood('#6b5038'), [x, 0.09, 0]));
  for (const z of [-1.13, 1.13]) o.add(m(box(2.44, 0.16, 0.14, 0.02, 2), wood('#6b5038'), [0, 0.09, z]));
  for (const x of [-0.75, 0.75]) o.add(m(cyl(0.24, 0.24, 2.1, 26), mat('#5a4a3c', 0.6, 0, gr), [x, -0.12, 0], [PI / 2, 0, 0]));
  if (canopy) {
    for (const x of [-1.05, 1.05]) for (const z of [-1.05, 1.05]) o.add(m(cyl(0.028, 0.034, 1.35, 14), wood('#7d5f40'), [x, 0.82, z]));
    const g = new THREE.PlaneGeometry(2.3, 1.35, 44, 30);
    g.rotateX(-PI / 2);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i) / 1.15,
        z = q.getZ(i) / 0.675;
      q.setXYZ(i, q.getX(i), -0.2 * (1 - x * x) * (1 - z * z * 0.55) + 0.012 * Math.sin(x * 13 + z * 4), q.getZ(i) - 0.4);
    }
    g.computeVertexNormals();
    const c = m(g, new THREE.MeshPhysicalMaterial({ color: CAN, roughness: 0.9, side: 2, sheen: 0.3 }), [0, 1.48, 0]);
    o.add(c);
    o.userData.can = c;
  }
  if (junk) {
    const b = m(box(0.42, 0.3, 0.32, 0.02, 2), mat('#5d6a58', 0.6, 0.2, gr), [0.78, 0.31, -0.75]);
    o.add(
      b,
      m(cyl(0.12, 0.12, 0.3, 24), mat('#8f9598', 0.35, 0.7), [0.78, 0.31, -0.32]),
      m(cyl(0.055, 0.055, 0.09, 20), mat('#b0a080', 0.4, 0.6), [0.45, 0.205, -0.8]),
    );
  }
  return o;
}
export const DECK = 0.165;
export const shirt = (p, c) => {
  p.userData.tor.add(
    m(
      lathe([
        [0.196, -0.15],
        [0.19, -0.06],
        [0.176, 0.06],
        [0.168, 0.18],
        [0.17, 0.27],
      ]),
      cloth(c),
      0,
      0,
      [1.04, 1, 0.76],
    ),
  );
  return p;
};
export const poon = (o = {}) => {
  const p = Q.person({ coat: '#d8ccb2', pants: '#6a5846', boot: '#3a2c22', skin: '#c69a74', hair: '#191514', belt: 0, pockets: 0, ...o });
  shirt(p, o.coat || '#d8ccb2');
  if (o.jacket !== 0 && o.jacket)
    p.userData.tor.add(
      m(
        lathe([
          [0.186, -0.02],
          [0.2, 0.08],
          [0.205, 0.22],
          [0.215, 0.36],
          [0.195, 0.46],
          [0.12, 0.525],
        ]),
        cloth(CAN),
        0,
        0,
        [1.05, 1, 0.86],
      ),
      m(new THREE.TorusGeometry(0.197, 0.012, 8, 40), cloth('#e8dcc0'), [0, 0.2, 0], [PI / 2, 0, 0], [1.07, 0.9, 1.5]),
    );
  return p;
};
export const lifejacket = () =>
  G(
    m(box(0.17, 0.42, 0.1, 0.045, 4), cloth(CAN), [-0.12, 0, 0]),
    m(box(0.17, 0.42, 0.1, 0.045, 4), cloth(CAN), [0.12, 0, 0]),
    m(new THREE.TorusGeometry(0.12, 0.045, 12, 30, PI), cloth(CAN), [0, 0.19, 0], 0, [1, 0.8, 1]),
    m(box(0.42, 0.03, 0.115, 0.01, 1), cloth('#e8dcc0'), [0, -0.03, 0]),
  );
export function ship({ lit = 1, c = '#23272e', len = 62 } = {}) {
  const o = G(),
    h = len / 2,
    s = new THREE.Shape();
  s.moveTo(-h, -3.2);
  s.quadraticCurveTo(-h - 2.5, 0, -h, 3.2);
  s.lineTo(-h + 6, 4.1);
  s.lineTo(h - 15, 4.1);
  s.quadraticCurveTo(h - 5, 3.4, h, 0);
  s.quadraticCurveTo(h - 5, -3.4, h - 15, -4.1);
  s.lineTo(-h + 6, -4.1);
  s.closePath();
  const ex = (d, q) => {
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: q > 0,
      bevelSize: q,
      bevelThickness: q,
      bevelSegments: 2,
      curveSegments: 20,
    });
    g.rotateX(-PI / 2);
    return g;
  };
  const st = mat(c, 0.55, 0.3, gr),
    wh = mat('#a9a798', 0.7, 0, gr),
    dk = mat('#6d5f4e', 0.8, 0, gr);
  o.add(m(ex(6, 0), st, [0, -1.6, 0]), m(ex(2.6, 0), mat('#6e2a22', 0.7, 0, gr), [0, -4.2, 0]), m(ex(0.12, 0), dk, [0, 4.4, 0]));
  o.add(
    m(box(11, 3.2, 6.6, 0.15, 2), wh, [-4, 6.1, 0]),
    m(box(7, 2.4, 5.8, 0.15, 2), wh, [-3, 8.9, 0]),
    m(box(7.4, 0.2, 6.4, 0.05, 1), dk, [-3, 10.2, 0]),
    m(cyl(1.15, 1.25, 5, 30), mat('#2b2422', 0.6), [-7, 11, 0], [0, 0, 0.06]),
    m(cyl(1.2, 1.2, 0.9, 30), mat('#8c3a26', 0.6), [-7.1, 12.3, 0], [0, 0, 0.06]),
    m(box(6, 2.2, 6.2, 0.15, 2), wh, [-25, 5.6, 0]),
  );
  for (const x of [10, 20, -16]) o.add(m(box(6.4, 0.9, 4.6, 0.1, 2), dk, [x, 4.95, 0]));
  for (const x of [15, -20])
    o.add(
      m(cyl(0.16, 0.24, 13, 14), dk, [x, 11, 0]),
      m(cyl(0.09, 0.09, 9, 10), dk, [x + 3, 9, 0], [0, 0, -0.85]),
      m(cyl(0.09, 0.09, 9, 10), dk, [x - 3, 9, 0], [0, 0, 0.85]),
    );
  const wg = glow('#ffc27a', lit * 3);
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 6; i++)
      for (const z of [-1, 1])
        o.add(
          m(
            new THREE.CircleGeometry(0.22, 18),
            wg,
            [-8.4 + i * 1.75 + (k ? 1 : 0), k ? 9.1 : 6.3, z * (k ? 2.93 : 3.33)],
            [0, z > 0 ? 0 : PI, 0],
          ),
        );
  for (let i = 0; i < 14; i++)
    for (const z of [-1, 1]) o.add(m(new THREE.CircleGeometry(0.16, 14), wg, [-24 + i * 2.9, 2.6, z * 4.125], [0, z > 0 ? 0 : PI, 0]));
  for (const z of [-3.9, 3.9]) {
    o.add(m(cyl(0.035, 0.035, len - 22, 8), wh, [-5, 5.55, z], [0, 0, PI / 2]));
    for (let i = 0; i < 20; i++) o.add(m(cyl(0.03, 0.03, 1.1, 6), wh, [-24 + i * 2, 5, z]));
  }
  o.traverse((q) => {
    if (q.isMesh && q.material === wg) q.castShadow = false;
  });
  return o;
}
export const gull = () => {
  const w = mat('#ece8de', 0.8),
    g = mat('#8e969d', 0.8),
    o = G(
      m(ball(0.1, 26), w, 0, 0, [0.8, 0.78, 1.75]),
      m(ball(0.052, 22), w, [0, 0.095, 0.15], 0, [0.9, 1, 1.1]),
      m(new THREE.ConeGeometry(0.014, 0.07, 12), mat('#e0962c', 0.5), [0, 0.088, 0.225], [PI / 2, 0, 0]),
      m(ball(0.06, 16), w, [0, 0.0, -0.2], 0, [0.9, 0.3, 1.6]),
    );
  for (const x of [-1, 1]) o.add(m(ball(0.007, 10), mat('#111', 0.2), [x * 0.04, 0.108, 0.175]));
  const W = [-1, 1].map((x) => {
    const a = G(m(ball(0.1, 20), g, [x * 0.17, 0, -0.01], 0, [1.9, 0.14, 0.95])),
      b = G(
        m(ball(0.1, 20), g, [x * 0.17, 0, -0.03], 0, [1.9, 0.1, 0.7]),
        m(ball(0.05, 14), mat('#24262a', 0.8), [x * 0.33, 0, -0.05], 0, [1.7, 0.16, 0.7]),
      );
    b.position.x = x * 0.33;
    a.position.set(x * 0.05, 0.04, 0.02);
    a.add(b);
    o.add(a);
    return { a, b, x };
  });
  for (const x of [-0.03, 0.03])
    o.add(
      m(cyl(0.005, 0.005, 0.12, 8), mat('#d98a2c', 0.5), [x, -0.12, 0.0]),
      m(box(0.035, 0.006, 0.05, 0.002, 1), mat('#d98a2c', 0.5), [x, -0.18, 0.014]),
    );
  o.userData.flap = (k, f = 0) =>
    W.forEach(({ a, b, x }) => {
      a.rotation.set(0, x * (1 - k) * 1.35, x * (k * f));
      b.rotation.set(0, x * (1 - k) * 0.5, x * (k * f * 0.8));
      a.scale.setScalar(lerp(0.62, 1, k));
    });
  o.userData.flap(1, 0.2);
  return o;
};
export const fin = () => {
  const s = new THREE.Shape();
  s.moveTo(-0.42, -0.3);
  s.quadraticCurveTo(-0.25, 0.45, 0.3, 0.66);
  s.quadraticCurveTo(0.16, 0.3, 0.3, -0.3);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 4,
    curveSegments: 24,
  });
  g.translate(0, 0, -0.015);
  return m(g, mat('#3b444c', 0.35));
};
export const tin = (c = '#b08d57', h = 0.11) => {
  const o = G(
    m(cyl(0.05, 0.05, h, 36), mat(c, 0.45, 0.5), [0, h / 2, 0]),
    m(new THREE.TorusGeometry(0.05, 0.003, 8, 40), mat('#c9ccce', 0.25, 0.9), [0, h, 0], [PI / 2, 0, 0]),
    m(new THREE.TorusGeometry(0.05, 0.003, 8, 40), mat('#c9ccce', 0.25, 0.9), [0, 0.002, 0], [PI / 2, 0, 0]),
    m(cyl(0.0502, 0.0502, h * 0.5, 36), mat('#e2d6b6', 0.8), [0, h * 0.5, 0]),
  );
  return o;
};
export const palm = (seed = 1, h = 6) => {
  const r = rng(seed),
    b = (r() - 0.5) * 2.4,
    o = G(
      m(
        tube(
          [
            [0, -0.4, 0],
            [b * 0.15, h * 0.35, 0],
            [b * 0.45, h * 0.7, 0.1],
            [b, h, 0.1],
          ],
          0.13,
          40,
        ),
        mat('#6d5640', 0.9, 0, gr),
      ),
    ),
    lf = mat('#2f6b45', 0.7);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * PI + r() * 0.4,
      L = 2.2 + r() * 0.8,
      d = 0.5 + r() * 0.9,
      g = new THREE.CylinderGeometry(0.02, 0.02, 1, 3, 16);
    g.dispose();
    const P = new THREE.PlaneGeometry(0.62, L, 4, 18),
      q = P.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const u = (q.getY(k) + L / 2) / L,
        x = q.getX(k) * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.07)) * (1 - 0.25 * (k % 2));
      q.setXYZ(k, x, 0.35 * Math.sin(u * 2.4) - d * u * u * 1.6 - Math.abs(x) * 0.35, u * L * (1 - 0.2 * u * u));
    }
    P.computeVertexNormals();
    const lm = lf.clone();
    lm.side = 2;
    o.add(m(P, lm, [b, h, 0.1], [0, a, 0]));
  }
  return o;
};
export function fishboat() {
  const o = G(),
    n = 26,
    pos = [],
    ix = [],
    L = 4.6;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1,
      w = 0.72 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.7),
      sh = 0.5 + 0.22 * u * u;
    for (let j = 0; j <= 12; j++) {
      const a = (j / 12) * PI;
      pos.push((u * L) / 2, sh - Math.sin(a) * (0.62 * (1 - 0.35 * u * u)), -Math.cos(a) * w);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 12; j++) {
      const a = i * 13 + j;
      ix.push(a, a + 1, a + 13, a + 1, a + 14, a + 13);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      pos.filter((_, i) => i % 3 !== 2),
      2,
    ),
  );
  g.setIndex(ix);
  g.computeVertexNormals();
  const a = mat('#3f7f86', 0.6, 0, gr).clone();
  a.side = 2;
  o.add(m(g, a));
  for (const s of [-1, 1])
    o.add(
      m(
        tube(
          [...Array(15)].map((_, i) => {
            const u = i / 7 - 1;
            return [(u * L) / 2, 0.5 + 0.22 * u * u, s * 0.72 * Math.pow(1 - Math.pow(Math.abs(u) * 0.999, 2.6), 0.7)];
          }),
          0.03,
          60,
        ),
        wood('#caa877'),
      ),
    );
  for (const x of [-1.1, 0, 1.1]) o.add(m(box(0.22, 0.04, 0.98, 0.01, 1), wood('#a5845a'), [x, 0.32, 0]));
  o.add(m(cyl(0.04, 0.055, 4.2, 14), wood('#8a6a48'), [0.45, 2.2, 0]));
  const S = new THREE.PlaneGeometry(1, 1, 24, 30),
    q = S.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const u = q.getX(i) + 0.5,
      v = q.getY(i) + 0.5,
      w = 2.5 * (1 - v);
    q.setXYZ(i, 0.42 - u * w, 0.95 + v * 3.2 + u * (1 - v) * 0.35, 0.32 * Math.sin(u * PI) * (1 - v) * 1.4);
  }
  S.computeVertexNormals();
  o.add(
    m(S, new THREE.MeshPhysicalMaterial({ color: '#efe3c8', roughness: 0.95, side: 2, sheen: 0.3 })),
    m(
      tube(
        [
          [0.45, 0.95, 0],
          [-2.1, 1.3, 0.05],
        ],
        0.028,
        4,
      ),
      wood(),
    ),
  );
  return o;
}
export const strawhat = (p, c = '#d9b877') => {
  p.userData.hd.add(
    m(
      lathe(
        [
          [0.24, 0.215],
          [0.17, 0.228],
          [0.11, 0.238],
          [0.105, 0.3],
          [0.08, 0.345],
          [0.001, 0.355],
        ],
        40,
      ),
      mat(c, 0.95, 0, gr),
      0,
      [-0.05, 0, 0],
    ),
  );
  return p;
};
export const inst = (s, n, g, mt) => {
  const x = new THREE.InstancedMesh(g, mt, n),
    o = new THREE.Object3D();
  x.frustumCulled = false;
  x.put = (i, p, q = 1, r = [0, 0, 0]) => {
    o.position.set(...p);
    o.rotation.set(...r);
    Array.isArray(q) ? o.scale.set(...q) : o.scale.setScalar(q);
    o.updateMatrix();
    x.setMatrixAt(i, o.matrix);
  };
  x.done = () => (x.instanceMatrix.needsUpdate = true);
  s.add(x);
  return x;
};
export const rain = (s, n = 900, R = 9, c = '#a9bdd8', k = 0.8) => {
  const x = inst(
      s,
      n,
      new THREE.CylinderGeometry(0.004, 0.004, 1, 4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: 0.45, depthWrite: false }),
    ),
    r = rng(6),
    P = [...Array(n)].map(() => [(r() - 0.5) * 2 * R, r() * 9, (r() - 0.5) * 2 * R, r()]);
  return (t, o = [0, 0, 0]) => {
    P.forEach(([a, b, c, d], i) => {
      if (c > 1.9) c = 1.9 - (c - 1.9);
      const y = (((b - t * (9 + d * 3)) % 9) + 9) % 9;
      x.put(i, [o[0] + a + y * 0.12, o[1] + y - 1, o[2] + c], [1, 0.35 + d * 0.3, 1], [0, 0, -0.12]);
    });
    x.done();
  };
};
export const smoke = (s, n = 46, c = '#3a3638', seed = 2) => {
  const x = inst(
      s,
      n,
      (() => {
        const g = new THREE.IcosahedronGeometry(1, 7),
          q = g.attributes.position;
        for (let i = 0; i < q.count; i++) {
          const x = q.getX(i),
            y = q.getY(i),
            z = q.getZ(i),
            k = 1 + 0.13 * Math.sin(x * 4.1 + y * 2.3) * Math.sin(y * 4.7 + z) + 0.08 * Math.sin(z * 8.3 + x * 5) * Math.sin(y * 7.1);
          q.setXYZ(i, x * k, y * k, z * k);
        }
        const h = mergeVertices(g.deleteAttribute('normal').deleteAttribute('uv'));
        h.computeVertexNormals();
        return h;
      })(),
      new THREE.MeshStandardMaterial({ color: c, roughness: 1 }),
    ),
    r = rng(seed),
    P = [...Array(n)].map(() => [r(), r(), r(), r()]);
  x.castShadow = x.receiveShadow = false;
  return (t, p, R = 1, H = 14, sp = 0.16, w = [0.5, 0]) => {
    P.forEach(([a, b, c, d], i) => {
      const u = (a + t * sp) % 1,
        q = R * (0.35 + u * 2.1) * (0.7 + b * 0.6) * Math.min(1, u * 12);
      x.put(
        i,
        [p[0] + (b - 0.5) * R * (1 + u * 2) + u * H * w[0], p[1] + u * H, p[2] + (c - 0.5) * R * (1 + u * 2) + u * H * w[1]],
        Math.max(0.001, q * (1 - Math.max(0, u - 0.75) * 3.9)),
      );
    });
    x.done();
  };
};
