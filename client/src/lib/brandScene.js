import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DynamicDrawUsage, ExtrudeGeometry, Group,
  InstancedMesh, LineSegments, Mesh, MeshStandardMaterial, NormalBlending, Object3D, PerspectiveCamera, PMREMGenerator, PointLight,
  Points, Scene, ShaderMaterial, Shape, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Login background: the Unizova "U" as a solid 3D object with a ring of candlesticks orbiting it,
// above a neon market wave. Loaded on demand (see BrandScene3D.jsx), so the app bundle does not carry three.js.
const PINK = new Color('#ec4899');
const VIOLET = new Color('#8b5cf6');
const GREEN = new Color('#10b981');
const RED = new Color('#ef4444');
const S = 2 / 258; // logo pixels (from unizova-logo-dark.png) -> world units, 2 units tall
const X = (x) => (x - 135) * S;
const Y = (y) => (185 - y) * S;

function logoMark() {
  const u = new Shape();
  u.moveTo(X(5), Y(68));
  u.lineTo(X(43), Y(68));
  u.quadraticCurveTo(X(79), Y(68), X(79), Y(104));
  u.lineTo(X(79), Y(195));
  u.absarc(X(135), Y(195), 56 * S, Math.PI, Math.PI * 2, false);
  u.lineTo(X(191), Y(182));
  u.lineTo(X(265), Y(139));
  u.lineTo(X(265), Y(180));
  u.absarc(X(135), Y(180), 130 * S, 0, -Math.PI, true);
  u.closePath();
  const poly = (pts) => { const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(X(x), Y(y)) : s.moveTo(X(x), Y(y)))); s.closePath(); return s; };
  const leaf = poly([[153, 121], [265, 58], [265, 122], [153, 190]]);
  const facet = poly([[153, 121], [262, 88], [178, 174], [153, 190]]);
  const solid = (shape, depth, z, material) => {
    const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 4, curveSegments: 40 });
    g.translate(0, 0, z);
    return new Mesh(g, material);
  };
  const group = new Group();
  group.add(
    solid(u, 0.42, -0.21, new MeshStandardMaterial({ color: '#f8fafc', metalness: 0.45, roughness: 0.24 })),
    solid(leaf, 0.42, -0.12, new MeshStandardMaterial({ color: '#4cc52a', metalness: 0.3, roughness: 0.3, emissive: '#2c9a12', emissiveIntensity: 0.35 })),
    solid(facet, 0.03, 0.34, new MeshStandardMaterial({ color: '#128043', metalness: 0.3, roughness: 0.35, emissive: '#0c6b35', emissiveIntensity: 0.3 })),
  );
  return group;
}

const WAVE_VERTEX = `
  uniform float uTime, uSurge, uPx;
  uniform vec3 uRipples[6]; // start time, strength, 1 = red
  varying float vH, vFade, vX, vRed;
  void main() {
    vec3 p = position;
    float r = length(p.xz);
    float h = sin(p.x * 0.42 + uTime * 0.7) * 0.42 + sin(p.z * 0.55 - uTime * 0.5) * 0.34 + sin((p.x + p.z) * 0.9 + uTime * 0.9) * 0.16;
    vRed = 0.0;
    for (int i = 0; i < 6; i++) {
      float age = uTime - uRipples[i].x;
      if (age < 0.0 || age > 3.0) continue;
      float d = r - age * 7.0;
      float k = exp(-d * d * 0.6) * uRipples[i].y * (1.0 - age / 3.0);
      h += k;
      vRed = max(vRed, k * uRipples[i].z);
    }
    h *= 1.0 + uSurge * 0.35;
    p.y += h;
    vH = h; vX = p.x;
    vFade = smoothstep(17.0, 5.0, r);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uPx * 26.0 / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const WAVE_FRAGMENT = `
  uniform vec3 uA, uB, uUp, uDown;
  uniform float uSurge, uAlpha;
  varying float vH, vFade, vX, vRed;
  void main() {
    vec3 c = mix(uB, uA, smoothstep(-9.0, 9.0, vX));
    c = mix(c, uUp, uSurge);
    c = mix(c, uDown, clamp(vRed, 0.0, 1.0));
    c += smoothstep(0.2, 1.2, vH) * 0.35;
    gl_FragColor = vec4(c, vFade * uAlpha * (0.45 + 0.55 * smoothstep(-0.8, 0.9, vH)));
    #include <colorspace_fragment>
  }`;

function marketWave() {
  const nx = 150, nz = 44, w = 34, d = 24;
  const pos = new Float32Array(nx * nz * 3);
  const idx = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const n = j * nx + i;
      pos[n * 3] = (i / (nx - 1) - 0.5) * w;
      pos[n * 3 + 2] = (j / (nz - 1) - 0.5) * d;
      if (i < nx - 1) idx.push(n, n + 1);
    }
  }
  const attr = new BufferAttribute(pos, 3);
  const lines = new BufferGeometry(); lines.setAttribute('position', attr); lines.setIndex(idx);
  const dots = new BufferGeometry(); dots.setAttribute('position', attr);
  const shared = {
    uTime: { value: 0 }, uSurge: { value: 0 }, uPx: { value: 1 }, uRipples: { value: Array.from({ length: 6 }, () => new Vector3(-99, 0, 0)) },
    uA: { value: PINK }, uB: { value: VIOLET }, uUp: { value: GREEN }, uDown: { value: RED },
  };
  const mat = (alpha) => new ShaderMaterial({ uniforms: { ...shared, uAlpha: { value: alpha } }, vertexShader: WAVE_VERTEX, fragmentShader: WAVE_FRAGMENT, transparent: true, depthWrite: false, blending: NormalBlending });
  const group = new Group();
  const a = new LineSegments(lines, mat(0.5));
  const b = new Points(dots, mat(0.6));
  a.frustumCulled = false; b.frustumCulled = false;
  group.add(a, b);
  group.position.set(0, -4.1, -3);
  return { group, uniforms: shared };
}

const CANDLES = 30;

/** Starts the scene on `canvas`. The logo is placed over the `anchor` element. Returns a cleanup function; throws without WebGL. */
export function startBrandScene(canvas, anchor, variant = 'trade') {
  const admin = variant === 'admin';
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let ratio = Math.min(window.devicePixelRatio || 1, 1.75);
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 80);
  camera.position.set(0, 0.6, 13);

  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  const key = new DirectionalLight('#ffffff', 1.6); key.position.set(3, 6, 8);
  const pink = new PointLight('#ec4899', 60, 30);
  const violet = new PointLight('#8b5cf6', 60, 30);
  scene.add(new AmbientLight('#ffffff', 0.25), key, pink, violet);

  const wave = marketWave();
  scene.add(wave.group);

  const hero = new Group();
  const mark = logoMark();
  hero.add(mark);
  const orbit = new Group();
  orbit.rotation.set(0.32, 0, -0.16);
  hero.add(orbit);
  scene.add(hero);

  // candle ring: bodies and wicks are two instanced meshes sharing one set of instance colours
  const box = new BoxGeometry(1, 1, 1);
  const candleMat = new MeshStandardMaterial({ metalness: 0.25, roughness: 0.35 });
  const bodies = new InstancedMesh(box, candleMat, CANDLES);
  const wicks = new InstancedMesh(box, candleMat, CANDLES);
  bodies.instanceMatrix.setUsage(DynamicDrawUsage); wicks.instanceMatrix.setUsage(DynamicDrawUsage);
  bodies.frustumCulled = false; wicks.frustumCulled = false;
  const seeds = Array.from({ length: CANDLES }, (_, i) => ({ up: Math.sin(i * 12.9898) > -0.15, p: i * 1.7, h: 0.22 + 0.2 * Math.abs(Math.sin(i * 4.1)) }));
  seeds.forEach((c, i) => { const col = admin ? [VIOLET, PINK, GREEN][i % 3] : c.up ? GREEN : PINK; bodies.setColorAt(i, col); wicks.setColorAt(i, col); });
  orbit.add(bodies);
  if (!admin) orbit.add(wicks);
  if (admin) wave.uniforms.uA.value = VIOLET, wave.uniforms.uB.value = PINK;
  const dummy = new Object3D();

  let w = 1, h = 1;
  const v = new Vector3();
  // Put the logo exactly over its placeholder in the page, whatever the layout or scroll position.
  const place = () => {
    const r = anchor?.getBoundingClientRect();
    hero.visible = Boolean(r?.height);
    if (!hero.visible) return;
    v.set(((r.left + r.width / 2) / w) * 2 - 1, -((r.top + r.height / 2) / h) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    const dist = -camera.position.z / v.z; // hit the z = 0 plane
    hero.position.copy(camera.position).addScaledVector(v, dist);
    const worldPerPx = (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / h;
    hero.scale.setScalar((Math.min(r.height, r.width * 0.62) * worldPerPx) / 3.1);
    pink.position.copy(hero.position).add(new Vector3(4, 1.5, 3));
    violet.position.copy(hero.position).add(new Vector3(-4, -1, 3));
  };
  const resize = () => {
    w = canvas.clientWidth || window.innerWidth; h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    wave.uniforms.uPx.value = ratio;
    place();
    if (reduce) draw(0);
  };

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let t = 0, last = performance.now(), raf = 0, slow = 0, surgeT = -99, kick = 0, ripple = 0, disposed = false;
  const addRipple = (strength, red) => { wave.uniforms.uRipples.value[ripple].set(t, strength, red); ripple = (ripple + 1) % 6; };

  function draw(dt) {
    const surge = Math.max(0, 1 - (t - surgeT) / 2.5);
    mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 4));
    mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 4));
    kick *= Math.exp(-dt * 4);
    wave.uniforms.uTime.value = t;
    wave.uniforms.uSurge.value = surge;
    wave.group.rotation.y = mouse.x * 0.12;
    // the mark sways instead of spinning, so it always reads as the logo; a successful sign-in spins it once
    const spin = surge > 0 ? (1 - surge ** 3) * Math.PI * 2 : 0;
    mark.rotation.set(0.08 + mouse.y * 0.5, -0.42 + Math.sin(t * 0.6) * 0.38 + mouse.x * 0.9 + spin, 0);
    mark.position.y = Math.sin(t * 1.1) * 0.06;
    mark.scale.setScalar(1 + kick * 0.06 + surge * 0.15);
    for (let i = 0; i < CANDLES; i++) {
      const c = seeds[i];
      if (admin) { // two rings, tilted against each other and turning opposite ways
        const outer = i % 2;
        const n = (Math.floor(i / 2) / (CANDLES / 2)) * Math.PI * 2 + t * (outer ? -0.3 : 0.4);
        const rad = outer ? 2.2 : 1.75;
        const size = (0.1 + 0.07 * Math.abs(Math.sin(c.p))) * (1 + kick * 0.6 + surge);
        dummy.position.set(Math.cos(n) * rad, Math.sin(n) * rad * (outer ? 0.38 : -0.3), Math.sin(n) * rad);
        dummy.rotation.set(t * 0.8 + i, t * 0.6 + i, 0);
        dummy.scale.setScalar(size); dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const a = (i / CANDLES) * Math.PI * 2 + t * 0.22;
      const y = Math.sin(a * 3 + t * 0.8) * 0.12;
      const len = c.h * (1 + 0.45 * Math.sin(t * 1.4 + c.p)) * (1 + kick * 0.8 + surge * 1.2);
      dummy.position.set(Math.cos(a) * 2.05, y, Math.sin(a) * 2.05);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(0.11, len, 0.11); dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(0.018, len + 0.24, 0.018); dummy.updateMatrix(); wicks.setMatrixAt(i, dummy.matrix);
    }
    bodies.instanceMatrix.needsUpdate = true; wicks.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; t += dt;
    // slow machine: lower the resolution step by step instead of dropping frames
    if (dt > 0.024) slow++; else if (slow > 0) slow--;
    if (slow > 40 && ratio > 0.6) { ratio = Math.max(0.6, ratio - 0.3); slow = 0; resize(); }
    draw(dt);
    raf = requestAnimationFrame(frame);
  }

  const onMove = (e) => { mouse.tx = e.clientX / w - 0.5; mouse.ty = e.clientY / h - 0.5; };
  const onScroll = () => { place(); if (reduce) draw(0); };
  const onKey = () => { kick = Math.min(1, kick + 0.6); addRipple(0.5, 0); };
  const onGranted = () => { surgeT = t; addRipple(0.7, 0); };
  const onDenied = () => addRipple(1.2, 1);
  const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduce) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas); if (anchor) ro.observe(anchor);
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  document.addEventListener('visibilitychange', onVis);
  if (!reduce) {
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('l3d-key', onKey);
    window.addEventListener('l3d-granted', onGranted);
    window.addEventListener('l3d-denied', onDenied);
  }
  resize();
  if (!reduce) raf = requestAnimationFrame(frame);

  return () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('scroll', onScroll, { capture: true });
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('l3d-key', onKey);
    window.removeEventListener('l3d-granted', onGranted);
    window.removeEventListener('l3d-denied', onDenied);
    scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    bodies.dispose(); wicks.dispose();
    env.dispose(); room.dispose(); pmrem.dispose(); renderer.dispose();
  };
}
