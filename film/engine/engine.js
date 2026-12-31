import * as THREE from 'three';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, k) => a + (b - a) * k,
  seg = (t, a, b) => clamp((t - a) / (b - a));
export const io = (x) => {
    x = clamp(x);
    return x * x * x * (x * (6 * x - 15) + 10);
  },
  out = (x) => 1 - Math.pow(1 - clamp(x), 3),
  mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export const back = (x) => {
  x = clamp(x);
  return 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
};
export const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hal = (i, b) => {
  let f = 1,
    r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
};
export const W = 1080,
  H = 1920;
export const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setSize(W, H, false);
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.NoToneMapping;
R.autoClear = true;
export const cam = new THREE.PerspectiveCamera(35, W / H, 0.05, 800);
const rt = (w, h, t = THREE.HalfFloatType, d = false) =>
  new THREE.WebGLRenderTarget(w, h, {
    type: t,
    depthBuffer: d,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    colorSpace: THREE.LinearSRGBColorSpace,
  });
const hdr = rt(W, H, THREE.HalfFloatType, true),
  acc = rt(W, H, THREE.HalfFloatType),
  bl = [0, 1, 2, 3].map((i) => [rt(W >> (i + 1), H >> (i + 1)), rt(W >> (i + 1), H >> (i + 1))]);
const qs = new THREE.Scene(),
  qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
qm.frustumCulled = false;
qs.add(qm);
const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const M = (f, u, o = {}) =>
  new THREE.ShaderMaterial({
    vertexShader: V,
    fragmentShader: 'varying vec2 v;' + f,
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    ...o,
  });
const add = M(
  'uniform sampler2D a;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(40.))*k,1.);}',
  { a: { value: null }, k: { value: 1 } },
  { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation },
);
const down = M(
  'uniform sampler2D a;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2)c+=texture2D(a,v+px*vec2(i,j)).rgb*.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*(th>0.?smoothstep(th*.6,th*1.6,l):1.),1.);}',
  { a: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } },
);
const blur = M(
  'uniform sampler2D a;uniform vec2 d;void main(){vec3 c=texture2D(a,v).rgb*.1964;float w[4];w[0]=.1747;w[1]=.1209;w[2]=.0656;w[3]=.0406;for(int i=0;i<4;i++){vec2 o=d*(float(i)+1.);c+=(texture2D(a,v+o).rgb+texture2D(a,v-o).rgb)*w[i];}gl_FragColor=vec4(c,1.);}',
  { a: { value: null }, d: { value: new THREE.Vector2() } },
);
export const grade = { exposure: 1, bloom: 0.35, tint: [1, 1, 1], lift: [0.012, 0.014, 0.022], vig: 0.5, grain: 0.02, sat: 1, fade: 1 };
const fin = M(
  `uniform sampler2D a,b0,b1,b2,b3;uniform float ex,bm,vg,gr,t,sat,fd;uniform vec3 ti,li;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=texture2D(a,v).rgb;vec3 b=(texture2D(b0,v).rgb+texture2D(b1,v).rgb+texture2D(b2,v).rgb+texture2D(b3,v).rgb);c=(c+b*bm)*ex*ti;
vec2 q=(v-vec2(.5,.5))*vec2(.8,1.);c*=1.-vg*smoothstep(.25,.85,length(q));c=aces(c*.8);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=c*(1.-li)+li;c=pow(c,vec3(1./2.2));
c+=(h(v*vec2(1080.,1920.)+t*61.7)-.5)*gr;gl_FragColor=vec4(c*fd,1.);}`,
  {
    a: { value: null },
    b0: { value: null },
    b1: { value: null },
    b2: { value: null },
    b3: { value: null },
    ex: { value: 1 },
    bm: { value: 0.3 },
    vg: { value: 0.4 },
    gr: { value: 0.02 },
    t: { value: 0 },
    sat: { value: 1 },
    fd: { value: 1 },
    ti: { value: new THREE.Vector3(1, 1, 1) },
    li: { value: new THREE.Vector3() },
  },
);
const pass = (m, to) => {
  qm.material = m;
  R.setRenderTarget(to);
  R.render(qs, qc);
};
// a lit stage: jittered key light (soft shadow) + sky dome sampled light by light (soft contact shadow)
export function stage({
  key = '#ffd9a8',
  ki = 5,
  kp = [6, 7, 4],
  soft = 1.2,
  sky = '#8fa6d0',
  si = 1.6,
  ground = '#3a3630',
  gi = 0.25,
  bg = '#20242c',
  fog,
  near = 8,
  far = 60,
  env,
  ei = 0.3,
  span = 7,
} = {}) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(bg);
  if (fog) s.fog = new THREE.Fog(fog, near, far);
  const mk = (c, i, sz, b) => {
    const l = new THREE.DirectionalLight(c, i);
    l.castShadow = true;
    l.shadow.mapSize.set(sz, sz);
    const q = l.shadow.camera;
    q.left = q.bottom = -span;
    q.right = q.top = span;
    q.near = 0.5;
    q.far = 60;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = (0.012 * span) / 3;
    l.shadow.radius = b;
    s.add(l, l.target);
    return l;
  };
  const k = mk(key, ki, 2048, 2),
    d = mk(sky, si, 1024, 3),
    h = new THREE.HemisphereLight(sky, ground, gi);
  s.add(h);
  s.environment = env || studio();
  s.environmentIntensity = ei;
  s.userData = { k, d, h, kp, soft, focus: [0, 1, 0], si, ki };
  return s;
}
const pm = new THREE.PMREMGenerator(R);
let st;
export function studio() {
  if (st) return st;
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0b0d12');
  const b = (w, h, c, i, p) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
    );
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  b(7, 3, '#ffe2ba', 9, [4, 6, 4]);
  b(2, 7, '#a9c4ff', 5, [-8, 2, 2]);
  b(9, 2, '#cfdcff', 3, [0, 5, -8]);
  b(30, 30, '#2b2a2c', 1, [0, -6, 0]);
  st = pm.fromScene(s, 0.03).texture;
  return st;
}
export const view = { p: [0, 1, 6], l: [0, 1, 0], fov: 35, focus: null, ap: 0.0, roll: 0 };
const v3 = new THREE.Vector3(),
  rgt = new THREE.Vector3(),
  up = new THREE.Vector3(),
  fw = new THREE.Vector3();
export function shoot(scene, update, t, { N = 24, shutter = 0.5 / 30 } = {}) {
  const u = scene.userData;
  R.setRenderTarget(acc);
  R.setClearColor(0, 1);
  R.clear();
  add.uniforms.k.value = 1 / N;
  for (let i = 0; i < N; i++) {
    const a = hal(i + 1, 2),
      b = hal(i + 1, 3),
      c = hal(i + 1, 5),
      d = hal(i + 1, 7),
      e = hal(i + 1, 11);
    update(t + (((i * 7) % N) / N - 0.5) * shutter);
    const f = u.focus,
      ra = u.soft * Math.sqrt(a),
      th = b * 6.2832;
    fw.set(...u.kp).normalize();
    rgt.set(-fw.z, 0, fw.x).normalize();
    up.crossVectors(fw, rgt);
    u.k.position
      .set(...u.kp)
      .addScaledVector(rgt, ra * Math.cos(th))
      .addScaledVector(up, ra * Math.sin(th))
      .add(v3.set(...f));
    u.k.target.position.set(...f);
    const y = Math.sqrt(1 - c * 0.93),
      r = Math.sqrt(1 - y * y),
      ph = d * 6.2832;
    u.d.position.set(f[0] + r * Math.cos(ph) * 20, f[1] + y * 20, f[2] + r * Math.sin(ph) * 20);
    u.d.target.position.set(...f);
    cam.fov = view.fov;
    cam.up.set(Math.sin(view.roll), Math.cos(view.roll), 0);
    cam.position.set(...view.p);
    cam.lookAt(...view.l);
    cam.updateMatrixWorld();
    const F = view.focus ?? v3.set(...view.l).distanceTo(cam.position);
    if (view.ap > 0) {
      const q = view.ap * Math.sqrt(e),
        z = hal(i + 1, 13) * 6.2832,
        dx = q * Math.cos(z),
        dy = q * Math.sin(z);
      rgt.setFromMatrixColumn(cam.matrixWorld, 0);
      up.setFromMatrixColumn(cam.matrixWorld, 1);
      cam.position.addScaledVector(rgt, dx).addScaledVector(up, dy);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      const n = cam.near,
        hh = n * Math.tan((cam.fov * Math.PI) / 360),
        hw = (hh * W) / H,
        sx = (-dx * n) / F,
        sy = (-dy * n) / F,
        jx = ((a - 0.5) * 2 * hw) / W,
        jy = ((b - 0.5) * 2 * hh) / H;
      cam.projectionMatrix.makePerspective(-hw + sx + jx, hw + sx + jx, hh + sy + jy, -hh + sy + jy, n, cam.far, cam.coordinateSystem);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    } else {
      cam.setViewOffset(W, H, a - 0.5, b - 0.5, W, H);
      cam.updateProjectionMatrix();
      cam.clearViewOffset && (cam.view.enabled = false);
    }
    R.setRenderTarget(hdr);
    R.render(scene, cam);
    R.autoClear = false;
    add.uniforms.a.value = hdr.texture;
    pass(add, acc);
    R.autoClear = true;
  }
  let src = acc;
  bl.forEach(([x, y], i) => {
    down.uniforms.a.value = src.texture;
    down.uniforms.px.value.set(0.5 / x.width, 0.5 / x.height);
    down.uniforms.th.value = i ? 0 : 0.9;
    pass(down, x);
    for (let k = 0; k < 2; k++) {
      blur.uniforms.a.value = x.texture;
      blur.uniforms.d.value.set((1 + k) / x.width, 0);
      pass(blur, y);
      blur.uniforms.a.value = y.texture;
      blur.uniforms.d.value.set(0, (1 + k) / x.height);
      pass(blur, x);
    }
    src = x;
  });
  const q = fin.uniforms,
    g = grade;
  q.a.value = acc.texture;
  bl.forEach((b, i) => (q['b' + i].value = b[0].texture));
  q.ex.value = g.exposure;
  q.bm.value = g.bloom;
  q.vg.value = g.vig;
  q.gr.value = g.grain;
  q.t.value = (t * 30) % 97;
  q.sat.value = g.sat;
  q.fd.value = g.fade;
  q.ti.value.set(...g.tint);
  q.li.value.set(...g.lift);
  pass(fin, null);
}
