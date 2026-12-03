/* Pit Stop Automotive, hero 3D layer (source).
   A procedural copy of the shop's hexagon LED ceiling over the checkered floor.
   The page loads the built file js/hero3d.js (same code, bundled as a classic script so it
   also runs from file:// on the iPad). Rebuild after editing this file, see NOTES.md.
   Three.js r187, MIT license: js/vendor/LICENSE. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, InstancedMesh, BoxGeometry, PlaneGeometry,
  ShaderMaterial, InstancedBufferAttribute, Object3D, Matrix4, Mesh, Color, Vector2, Vector3,
  AdditiveBlending, DoubleSide
} from './vendor/three.module.js';

const BG = new Color(0x060708);
const H = 3.1;            // ceiling height (m)
const R = 0.8;            // hex cell radius (the real kit has big cells)
const W = 6.4;            // half width of the ceiling frame
const Z_FRONT = 3.4;      // studio entrance
const Z_BACK = -46;

/* ---------- Ceiling layout: flat hex grid inside a rectangular frame ---------- */
function buildSegments() {
  const s3 = Math.sqrt(3);
  const key = (x, z) => Math.round(x * 1000) + ',' + Math.round(z * 1000);
  const verts = new Map();
  const segs = new Map();
  const inside = (x, z) => Math.abs(x) <= W + 1e-6 && z <= Z_FRONT + 1e-6 && z >= Z_BACK;
  const addV = (x, z) => { const k = key(x, z); if (!verts.has(k)) verts.set(k, { x, z, d: 0 }); return k; };
  const colW = 1.5 * R, rowH = s3 * R;
  const cols = Math.ceil(W / colW) + 1;
  const rows = Math.ceil((Z_FRONT - Z_BACK) / rowH) + 2;
  for (let c = -cols; c <= cols; c++) {
    for (let r = -1; r <= rows; r++) {
      const cx = c * colW;
      const cz = Z_FRONT - 0.35 * rowH - r * rowH - ((c & 1) ? rowH / 2 : 0);
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        pts.push([cx + R * Math.cos(a), cz + R * Math.sin(a)]);
      }
      for (let k = 0; k < 6; k++) {
        const [x1, z1] = pts[k], [x2, z2] = pts[(k + 1) % 6];
        if (!inside(x1, z1) || !inside(x2, z2)) continue;
        const a = addV(x1, z1), b = addV(x2, z2);
        const sk = a < b ? a + '|' + b : b + '|' + a;
        if (segs.has(sk)) continue;
        segs.set(sk, [x1, z1, x2, z2]);
        verts.get(a).d++; verts.get(b).d++;
      }
    }
  }
  const out = [...segs.values()];
  // Open ends connect straight to the frame, like the real kit's border pieces.
  verts.forEach((v) => {
    if (v.d >= 3) return;
    const dR = W - v.x, dL = v.x + W, dF = Z_FRONT - v.z;
    const m = Math.min(dR, dL, dF);
    if (m < 1e-3 || m > R * 1.05) return;
    if (m === dR) out.push([v.x, v.z, W, v.z]);
    else if (m === dL) out.push([v.x, v.z, -W, v.z]);
    else out.push([v.x, v.z, v.x, Z_FRONT]);
  });
  // Frame rails, split in pieces so the lights can come on front to back.
  const piece = 2.4;
  for (let z = Z_FRONT; z > Z_BACK; z -= piece) {
    const z2 = Math.max(Z_BACK, z - piece);
    out.push([W, z, W, z2], [-W, z, -W, z2]);
  }
  for (let x = -W; x < W; x += piece) out.push([x, Z_FRONT, Math.min(W, x + piece), Z_FRONT]);
  return out;
}

/* ---------- Shaders ---------- */
const MASK_F = /* glsl */`
  uniform float uMask; uniform float uAxis; uniform vec2 uRes;
  float photoMask() {
    float s = mix(gl_FragCoord.x / uRes.x, gl_FragCoord.y / uRes.y, uAxis);
    float edge = mix(smoothstep(0.3, 0.62, s), smoothstep(0.42, 0.7, s), uAxis);
    return 1.0 - uMask * edge * 0.82;
  }
`;
const COMMON_V = /* glsl */`
  attribute float aDelay;
  attribute float aSeed;
  uniform float uTime;
  uniform vec2 uFog;
  varying float vB;
  varying float vFog;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  float lightOn() {
    float t = uTime - aDelay;
    float on = clamp(t / 0.06, 0.0, 1.0);
    // two or three slow stutters (8 Hz steps, never below 40 %), then steady
    float fl = t < 0.5 ? 0.4 + 0.6 * step(0.45, hash(floor(t * 8.0) + aSeed * 31.7)) : 1.0;
    return on * fl;
  }
`;

const tubeMat = (u) => new ShaderMaterial({
  uniforms: u,
  vertexShader: COMMON_V + /* glsl */`
    void main() {
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      vB = lightOn();
      vFog = smoothstep(uFog.x, uFog.y, -mv.z);
    }`,
  fragmentShader: MASK_F + /* glsl */`
    uniform vec3 uColor; uniform vec3 uBg; uniform float uDim;
    varying float vB; varying float vFog;
    void main() {
      vec3 off = vec3(0.075, 0.08, 0.09);
      vec3 c = mix(off, uColor, vB) * uDim * photoMask();
      gl_FragColor = vec4(mix(c, uBg, vFog), 1.0);
    }`
});

const haloMat = (u, amt, fresnel) => new ShaderMaterial({
  uniforms: { ...u, uAmt: { value: amt }, uFres: { value: fresnel ? 1 : 0 } },
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  vertexShader: COMMON_V + /* glsl */`
    uniform float uFres;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      // floor reflections: weak looking down, stronger at grazing angles (rough Fresnel)
      vB = lightOn() * mix(1.0, smoothstep(3.0, 12.0, -mv.z), uFres);
      vFog = smoothstep(uFog.x, uFog.y, -mv.z);
    }`,
  fragmentShader: MASK_F + /* glsl */`
    uniform vec3 uColor; uniform float uAmt; uniform float uDim;
    varying vec2 vUv; varying float vB; varying float vFog;
    void main() {
      float a = abs(vUv.y - 0.5) * 2.0;
      float b = abs(vUv.x - 0.5) * 2.0;
      float g = exp(-a * a * 7.0) * (1.0 - smoothstep(0.6, 1.0, b));
      gl_FragColor = vec4(uColor * g * uAmt * vB * uDim * (1.0 - vFog) * photoMask(), 1.0);
    }`
});

const floorMat = (u) => new ShaderMaterial({
  uniforms: u,
  transparent: true, depthWrite: false,
  vertexShader: /* glsl */`
    varying vec3 vW; varying float vDepth;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      vec4 mv = viewMatrix * w;
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: MASK_F + /* glsl */`
    uniform vec3 uBg; uniform vec2 uFog; uniform float uW; uniform float uTile; uniform float uLit; uniform float uZf;
    varying vec3 vW; varying float vDepth;
    void main() {
      vec2 p = vW.xz / uTile;
      vec2 w = fwidth(p) + 1e-4;
      vec2 i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
      float ch = 0.5 - 0.5 * i.x * i.y;
      vec3 c = mix(vec3(0.030, 0.032, 0.037), vec3(0.060, 0.064, 0.072), ch);
      float ax = abs(vW.x);
      float edge = step(uW - uTile * 0.9, ax);
      c = mix(c, vec3(0.03, 0.09, 0.27), edge * 0.8);
      float under = 1.0 - smoothstep(uZf - 0.5, uZf + 2.5, vW.z);
      float outside = smoothstep(uW, uW + 0.04, ax);
      c *= mix(0.35, 1.0, uLit * under) * photoMask();
      float f = max(smoothstep(uFog.x, uFog.y, vDepth), outside);
      gl_FragColor = vec4(mix(c, uBg, f), mix(0.9, 1.0, f));
    }`
});

/* ---------- Camera path ----------
   p 0: outside, the lit studio ahead in the dark. p .5: passing under the front rail.
   p 1: inside, panned left so the frame rail runs into the photo's own ceiling line. e: keeps drifting as the hero leaves. */
const KEYS = [
  { pos: [0.6, 1.5, 10.5], tgt: [0.2, -0.15, 0.1], roll: 0.006 },
  { pos: [-0.4, 1.5, 4.6], tgt: [-1.8, -0.26, -5.3], roll: -0.012 },
  { pos: [-1.2, 1.5, -2.5], tgt: [-4.95, -0.26, -11.8], roll: 0.004 }
];
const cr = (a, b, c, d, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
};
function cameraFor(p, e, px, py, lift, out) {
  p = Math.min(1, Math.max(0, p));
  const f = p * (KEYS.length - 1);
  const i = Math.min(KEYS.length - 2, Math.floor(f));
  let t = f - i;
  t = t * t * (3 - 2 * t) * 0.35 + t * 0.65;   // a touch of ease at each key
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const v = (name, j) => cr(k0[name][j], k1[name][j], k2[name][j], k3[name][j], t);
  out.pos.set(v('pos', 0) + px * 0.18, v('pos', 1) + 0.2 * e + py * 0.08, v('pos', 2) - 2.0 * e);
  out.tgt.set(v('tgt', 0) + px * 0.5, v('tgt', 1) + py * 0.2 + lift * (1 - p * 0.75), v('tgt', 2) - 2.0 * e);
  out.roll = k1.roll + (k2.roll - k1.roll) * t;
  return out;
}

/* JS twin of the shader's lightOn(), so the photo brightens in step with the tubes */
const fract = (x) => x - Math.floor(x);
const hashJ = (n) => fract(Math.sin(n) * 43758.5453);
function lightOnJ(t, seed) {
  if (t <= 0) return 0;
  const on = Math.min(1, t / 0.06);
  const fl = t < 0.5 ? 0.4 + 0.6 * (hashJ(Math.floor(t * 8) + seed * 31.7) >= 0.45 ? 1 : 0) : 1;
  return on * fl;
}
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/* ---------- Public: start() returns { destroy, skip } ----------
   opts: container, progress() -> { e } (0..1 as the hero scrolls away), maxDpr,
   skipIntro, onLit(a, b) during the intro, onIntroEnd(), onReady(), onFail(). */
export function start(opts) {
  const host = opts.container;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');
  host.appendChild(canvas);

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (err) {
    canvas.remove();
    throw err;
  }
  const DPR = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 1.5);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor(BG, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.1, 80);

  const u = {
    uTime: { value: 0 },
    uFog: { value: new Vector2(5, 24) },
    uColor: { value: new Color(0.93, 0.95, 1.0) },
    uBg: { value: BG },
    uDim: { value: 1 },
    uMask: { value: 1 },
    uAxis: { value: 0 },
    uRes: { value: new Vector2(1, 1) }
  };

  const segs = buildSegments();
  const n = segs.length;
  const delay = new Float32Array(n), seed = new Float32Array(n);
  const tubeGeo = new BoxGeometry(1, 0.02, 0.038);
  const haloGeo = new PlaneGeometry(1, 1); haloGeo.rotateX(Math.PI / 2);
  const tubes = new InstancedMesh(tubeGeo, tubeMat(u), n);
  const halos = new InstancedMesh(haloGeo, haloMat(u, 0.3), n);
  const refl = new InstancedMesh(haloGeo, haloMat(u, 0.5, true), n);
  const o = new Object3D();
  const mirror = new Matrix4().makeScale(1, -1, 1);
  const m = new Matrix4();
  for (let i = 0; i < n; i++) {
    const [x1, z1, x2, z2] = segs[i];
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const midZ = (z1 + z2) / 2;
    delay[i] = 0.25 + ((Z_FRONT - midZ) / (Z_FRONT - Z_BACK)) * 1.5 + Math.random() * 0.35;
    seed[i] = Math.random() * 100;
    o.position.set((x1 + x2) / 2, H, midZ);
    o.rotation.set(0, -Math.atan2(dz, dx), 0);
    o.scale.set(Math.max(0.02, len - 0.06), 1, 1);
    o.updateMatrix();
    tubes.setMatrixAt(i, o.matrix);
    o.position.y = H - 0.02;
    o.scale.set(len + 0.1, 1, 0.3);
    o.updateMatrix();
    halos.setMatrixAt(i, o.matrix);
    // floor reflection: mirror the light across y = 0, softer and wider
    o.scale.set(len + 0.4, 1, 1.15);
    o.updateMatrix();
    m.multiplyMatrices(mirror, o.matrix);
    refl.setMatrixAt(i, m);
  }
  [tubes, halos, refl].forEach((mesh) => {
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.setAttribute('aDelay', new InstancedBufferAttribute(delay, 1));
    mesh.geometry.setAttribute('aSeed', new InstancedBufferAttribute(seed, 1));
    mesh.frustumCulled = false;
  });
  refl.renderOrder = 0;

  const floorU = {
    uBg: u.uBg, uFog: u.uFog, uMask: u.uMask, uAxis: u.uAxis, uRes: u.uRes, uW: { value: W + 0.6 }, uTile: { value: 0.46 },
    uLit: { value: 0 }, uZf: { value: Z_FRONT }
  };
  const floorGeo = new PlaneGeometry((W + 6) * 2, 80);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new Mesh(floorGeo, floorMat(floorU));
  floor.position.set(0, 0, -20);
  floor.renderOrder = 1;
  halos.renderOrder = 2;
  scene.add(refl, floor, tubes, halos);

  /* ---------- Loop ----------
     Intro (once, ~2.7 s): the camera eases the last metres in while the tubes power on front to back.
     After that it renders only on scroll or mouse move. Every display frame while active;
     drops to DPR 1 if frames run slow. */
  let maxDelay = 0;
  for (let i = 0; i < n; i++) maxDelay = Math.max(maxDelay, delay[i]);
  const INTRO = maxDelay + 0.55;
  let clock0 = -1, tOff = opts.skipIntro ? INTRO + 1 : 0, introEnded = false;
  const cur = { pos: new Vector3(), tgt: new Vector3(), roll: 0 };
  const want = { pos: new Vector3(), tgt: new Vector3(), roll: 0 };
  let px = 0, py = 0, tpx = 0, tpy = 0;
  let raf = 0, last = 0, visible = true, dead = false, first = true;
  let dpr = DPR, slow = 0, frames = 0;
  let lift = 0;
  const camP = (t) => 0.6 + 0.4 * easeOut(t / INTRO);
  cameraFor(camP(tOff), opts.progress().e || 0, 0, 0, lift, cur);

  function litLevels(t) {
    // a: the ceiling (top of the photo), b: the car and floor, a beat later
    let sa = 0, sb = 0;
    for (let i = 0; i < n; i++) { sa += lightOnJ(t - delay[i], seed[i]); sb += lightOnJ(t - delay[i] - 0.3, seed[i]); }
    return [Math.min(1, (sa / n) * 1.25), Math.min(1, sb / n)];
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(u.uRes.value);
    u.uAxis.value = w / h < 1 ? 1 : 0;
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 58 : 48;
    lift = w / h < 1 ? -0.8 : 0;   // portrait: tilt down so the ceiling fills the top
    camera.updateProjectionMatrix();
    kick();
  }
  function frame(now) {
    raf = 0;
    if (dead || (!visible && !first)) return;
    if (clock0 < 0) clock0 = now;           // the intro clock starts at the first drawn frame
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    const t = (now - clock0) / 1000 + tOff;
    u.uTime.value = t;
    floorU.uLit.value = Math.min(1, Math.max(0, (t - 0.3) / 1.6));
    const s = opts.progress();
    px += (tpx - px) * Math.min(1, dt * 3); py += (tpy - py) * Math.min(1, dt * 3);
    cameraFor(camP(t), s.e || 0, px, py, lift, want);
    const a = first ? 1 : 1 - Math.exp(-dt * 10);
    cur.pos.lerp(want.pos, a); cur.tgt.lerp(want.tgt, a); cur.roll += (want.roll - cur.roll) * a;
    camera.position.copy(cur.pos);
    camera.up.set(Math.sin(cur.roll), Math.cos(cur.roll), 0);
    camera.lookAt(cur.tgt);
    renderer.render(scene, camera);
    if (first) { first = false; if (opts.onReady) opts.onReady(); }
    if (!introEnded) {
      if (t >= INTRO) { introEnded = true; if (opts.onLit) opts.onLit(1, 1); if (opts.onIntroEnd) opts.onIntroEnd(); }
      else if (opts.onLit) { const l = litLevels(t); opts.onLit(l[0], l[1]); }
    }
    // adaptive resolution: 30 slow frames (> 22 ms) in a row and the canvas drops to DPR 1
    if (dpr > 1 && dt > 0) {
      frames++;
      slow = dt > 0.022 ? slow + 1 : 0;
      if (slow >= 30 && frames > 10) { dpr = 1; renderer.setPixelRatio(1); resize(); }
    }
    const moving = cur.pos.distanceToSquared(want.pos) > 1e-6 || Math.abs(px - tpx) > 1e-3 || Math.abs(py - tpy) > 1e-3;
    if (!introEnded || moving) raf = requestAnimationFrame(frame);
  }
  function skip() {
    if (introEnded || dead) return;
    const t = clock0 < 0 ? 0 : (performance.now() - clock0) / 1000 + tOff;
    tOff += Math.max(0, INTRO + 0.01 - t);
    kick();
  }
  function kick() { if (!raf && !dead && (visible || first)) raf = requestAnimationFrame(frame); }

  const onScroll = () => kick();
  const onPointer = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    tpx = (e.clientX / window.innerWidth) * 2 - 1;
    tpy = -((e.clientY / window.innerHeight) * 2 - 1);
    kick();
  };
  const onVis = () => { visible = !document.hidden && inView; if (visible) { last = 0; kick(); } };
  let inView = true;
  const io = new IntersectionObserver((es) => { inView = es[0].isIntersecting; onVis(); }, { rootMargin: '80px 0px' });
  io.observe(host);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  const onLost = (e) => { e.preventDefault(); if (opts.onFail) opts.onFail(new Error('webgl context lost')); destroy(); };
  canvas.addEventListener('webglcontextlost', onLost);

  resize();
  kick();

  function destroy() {
    if (dead) return;
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    io.disconnect(); ro.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', onVis);
    canvas.removeEventListener('webglcontextlost', onLost);
    scene.traverse((ob) => {
      if (ob.geometry) ob.geometry.dispose();
      if (ob.material) ob.material.dispose();
      if (ob.dispose && ob.isInstancedMesh) ob.dispose();
    });
    tubeGeo.dispose(); haloGeo.dispose();
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch (e) {}
    canvas.remove();
  }
  return { destroy, skip };
}
