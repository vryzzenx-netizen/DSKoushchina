import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const R = new T.WebGLRenderer({antialias: true});
R.setPixelRatio(Math.min(devicePixelRatio, 1.3));
R.setSize(innerWidth, innerHeight);
R.shadowMap.enabled = true;
R.toneMapping = T.ACESFilmicToneMapping;
document.body.prepend(R.domElement);
const S = new T.Scene();
S.fog = new T.Fog(0x99aabb, 80, 700);
S.background = new T.Color();
const C = new T.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 1500);
C.rotation.order = 'YXZ';

// Процедурный шум
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, p = 1e4) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const h = (a, b) => hash((a % p + p) % p, (b % p + p) % p);
  return T.MathUtils.lerp(T.MathUtils.lerp(h(i, j), h(i + 1, j), u), T.MathUtils.lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
const fbm = (x, y, p) => noise(x, y, p) * 0.6 + noise(x * 2, y * 2, p * 2) * 0.3 + noise(x * 4, y * 4, p * 4) * 0.1;

// PBR-текстуры: цвет, шероховатость, рельеф
function canvas(fn) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), d = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++)
    d.data.set([...fn(x, y, fbm(x / 32, y / 32, 8)), 255], (y * 256 + x) * 4);
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function pbr(rgb, vary, rough, rep, extra = {}) {
  const map = canvas((x, y, n) => rgb.map(c => c + (n - 0.5) * vary));
  map.colorSpace = T.SRGBColorSpace;
  const roughnessMap = canvas((x, y, n) => Array(3).fill(255 * (rough + (n - 0.5) * 0.6)));
  const bumpMap = canvas((x, y, n) => Array(3).fill(n * 200 + hash(x, y) * 55));
  for (const t of [map, roughnessMap, bumpMap]) t.repeat.set(rep, rep);
  return new T.MeshStandardMaterial({map, roughnessMap, bumpMap, bumpScale: 1, side: T.DoubleSide, ...extra});
}
function mesh(geo, mat, parent = S) {
  const m = new T.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
function build(pos, uv, mat) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return mesh(g, mat);
}

// Ландшафт: ровный город, холмы за краем карты
const height = (x, z) => T.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z) * 1.2), 1600, 2100) * fbm(x / 150, z / 150, 1e4) * 90;
const ground = new T.PlaneGeometry(5000, 5000, 200, 200).rotateX(-Math.PI / 2);
const gp = ground.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
ground.computeVertexNormals();
mesh(ground, pbr([225, 232, 240], 40, 0.85, 600)).castShadow = false;

// Дома, дороги и сетка столкновений по карте
const grid = new Map(), busy = new Set();
const key = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
const wp = [], wu = [], rp = [], ru = [], dp = [], du = [];
for (const [h, p] of MAP.b) {
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    wp.push(a[0],0,a[1], b[0],0,b[1], b[0],h,b[1], a[0],0,a[1], b[0],h,b[1], a[0],h,a[1]);
    wu.push(0,0, l/4,0, l/4,h/3, 0,0, l/4,h/3, 0,h/3);
    const seen = new Set();
    for (let s = 0; s <= l + 5; s += 5) {
      const t = Math.min(s / (l || 1), 1), k = key(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      busy.add(k);
      if (!seen.has(k)) { seen.add(k); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([a, b]); }
    }
  });
  const v = p.map(q => new T.Vector2(q[0], q[1]));
  for (const f of T.ShapeUtils.triangulateShape(v, [])) for (const i of f) {
    rp.push(p[i][0], h, p[i][1]); ru.push(p[i][0] / 4, p[i][1] / 4);
  }
}
for (const [w, p] of MAP.r) for (let i = 1; i < p.length; i++) {
  const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const x = -(b[1] - a[1]) / l * w / 2, z = (b[0] - a[0]) / l * w / 2;
  dp.push(a[0]+x,.08,a[1]+z, a[0]-x,.08,a[1]-z, b[0]-x,.08,b[1]-z, a[0]+x,.08,a[1]+z, b[0]-x,.08,b[1]-z, b[0]+x,.08,b[1]+z);
  du.push(0,0, 1,0, 1,l/w, 0,0, 1,l/w, 0,l/w);
  for (let s = 0; s <= l; s += 8) busy.add(key(a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l));
}
const walls = pbr([150, 110, 95], 50, 0.8, 1);
walls.emissive.set(0xffb45a);
walls.emissiveMap = canvas((x, y) => x > 70 && x < 180 && y > 70 && y < 190 ? [255, 255, 255] : [0, 0, 0]);
build(wp, wu, walls);
build(rp, ru, pbr([235, 240, 248], 30, 0.7, 1));
build(dp, du, pbr([95, 100, 110], 60, 0.45, 1, {polygonOffset: true, polygonOffsetFactor: -2}));

// Замёрзшее озеро: планарное отражение под полупрозрачным льдом
function freeSpot() {
  for (let r = 40; r < 900; r += 20) for (let a = 0; a < 6.28; a += 0.3) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let ok = true;
    for (let i = -20; i <= 20; i += 10) for (let j = -20; j <= 20; j += 10) if (busy.has(key(x + i, z + j))) ok = false;
    if (ok) return [x, z];
  }
  return [0, -40];
}
const [lx, lz] = freeSpot();
const disk = new T.CircleGeometry(25, 48);
const mirror = new Reflector(disk, {textureWidth: 512, textureHeight: 512, color: 0x8899aa});
mirror.rotation.x = -Math.PI / 2;
mirror.position.set(lx, 0.1, lz);
S.add(mirror);
const ice = mesh(disk, pbr([170, 205, 230], 90, 0.25, 3, {transparent: true, opacity: 0.4}));
ice.rotation.x = -Math.PI / 2;
ice.position.set(lx, 0.12, lz);

// Ели: деревья и леса с карты
function inside(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
const spots = [...MAP.t];
for (const p of MAP.f) {
  const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
  for (let x = Math.max(-1600, Math.min(...xs)); x < Math.min(1600, Math.max(...xs)); x += 9)
    for (let z = Math.max(-1300, Math.min(...zs)); z < Math.min(1300, Math.max(...zs)); z += 9) {
      const a = x + hash(x, z) * 6, b = z + hash(z, x) * 6;
      if (inside(a, b, p) && !busy.has(key(a, b))) spots.push([a, b]);
    }
}
const trees = spots.filter(([x, z]) => Math.hypot(x - lx, z - lz) > 32);
const step = Math.max(1, trees.length / 12000), n = Math.floor(trees.length / step);
const trunk = new T.InstancedMesh(new T.CylinderGeometry(.25, .35, 2, 6).translate(0, 1, 0), pbr([80, 55, 40], 40, .9, 1), n);
const crown = new T.InstancedMesh(new T.ConeGeometry(2, 6, 8).translate(0, 4.5, 0), pbr([45, 80, 65], 110, .9, 3), n);
const M = new T.Matrix4();
for (let i = 0; i < n; i++) {
  const [x, z] = trees[Math.floor(i * step)], s = .7 + hash(i, 3);
  M.makeScale(s, s, s).setPosition(x, height(x, z), z);
  trunk.setMatrixAt(i, M); crown.setMatrixAt(i, M);
}
S.add(trunk, crown);

// Свет
const hemi = new T.HemisphereLight(0xbbd4ff, 0x667788, 1);
const sun = new T.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {left: -60, right: 60, top: 60, bottom: -60, far: 400});
sun.shadow.normalBias = 1;
S.add(hemi, sun, sun.target);
const orb = new T.Mesh(new T.SphereGeometry(25), new T.MeshBasicMaterial({fog: false}));
S.add(orb);

// Машина
const car = new T.Group();
car.visible = false;
S.add(car);
const paint = new T.MeshStandardMaterial({color: 0xaa1620, metalness: .6, roughness: .3});
const dark = new T.MeshStandardMaterial({color: 0x111418, roughness: .4});
const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, car).position.set(x, y, z);
box(2, .6, 4.2, paint, 0, .8, 0);
box(1.8, .08, 1.8, paint, 0, 1.95, .4);
for (const x of [-.85, .85]) for (const z of [-.45, 1.25]) box(.1, .85, .1, dark, x, 1.5, z);
box(1.7, .25, .4, dark, 0, 1.2, -.7);
const wheel = new T.CylinderGeometry(.45, .45, .3, 16).rotateZ(Math.PI / 2);
for (const x of [-1, 1]) for (const z of [-1.4, 1.4]) mesh(wheel, dark, car).position.set(x, .45, z);
const lamp = new T.MeshStandardMaterial({color: 0xffffff, emissive: 0xfff0c0});
for (const x of [-.6, .6]) box(.35, .18, .05, lamp, x, .85, -2.12);
const head = new T.SpotLight(0xfff0c0, 0, 80, .5, .5, 1.5);
head.position.set(0, 1, -2.2);
head.target.position.set(0, 0, -20);
const beam = new T.Mesh(new T.ConeGeometry(4, 18, 24, 1, true).translate(0, -9, 0).rotateX(Math.PI / 2),
  new T.MeshBasicMaterial({color: 0xffe8b0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}));
beam.position.set(0, .9, -2.2);
car.add(head, head.target, beam);

// GPU-частицы: снегопад целиком в шейдере
const sn = new Float32Array(15000 * 3).map(() => Math.random() * 80);
const sg = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(sn, 3));
const snowMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: {t: {value: 0}, c: {value: C.position}},
  vertexShader: `uniform float t; uniform vec3 c;
  void main(){
    vec3 p = position + vec3(sin(t + position.y) * 1.5, -t * 3.0, cos(t * .7 + position.x));
    p = mod(p - c + 40.0, 80.0) - 40.0 + c;
    vec4 v = viewMatrix * vec4(p, 1.0);
    gl_PointSize = min(90.0 / -v.z, 8.0);
    gl_Position = projectionMatrix * v;
  }`,
  fragmentShader: `void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(.8), 1.0 - d * 2.0); }`
});
const snow = new T.Points(sg, snowMat);
snow.frustumCulled = false;
S.add(snow);

// Частицы снежной пыли из-под колёс
const dust = new Float32Array(600).fill(-99);
const du2 = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(dust, 3));
const dustPts = new T.Points(du2, new T.PointsMaterial({size: .35, transparent: true, opacity: .6, depthWrite: false}));
dustPts.frustumCulled = false;
S.add(dustPts);
let di = 0;

// Постобработка: Bloom, объёмные лучи, цветокоррекция
const comp = new EffectComposer(R);
comp.addPass(new RenderPass(S, C));
comp.addPass(new UnrealBloomPass(new T.Vector2(innerWidth / 2, innerHeight / 2), .35, .4, .9));
const grade = new ShaderPass({
  uniforms: {tDiffuse: {value: null}, sp: {value: new T.Vector2()}, power: {value: 0}, night: {value: 0}},
  vertexShader: `varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sp; uniform float power, night; varying vec2 u;
  void main(){
    vec3 c = texture2D(tDiffuse, u).rgb, ray = vec3(0.0);
    vec2 p = u, d = (sp - u) / 32.0;
    for (int i = 0; i < 32; i++) { p += d; ray += max(texture2D(tDiffuse, p).rgb - 1.0, 0.0) * (1.0 - float(i) / 32.0); }
    c += min(ray / 16.0, vec3(1.0)) * power;
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, 1.12) * mix(vec3(1.0), vec3(.8, .9, 1.2), night);
    c *= 1.0 - .35 * dot(u - .5, u - .5);
    gl_FragColor = vec4(max(c, 0.0), 1.0);
  }`
});
comp.addPass(grade);
comp.addPass(new OutputPass());

// Сенсорное управление
let yaw = 0, pitch = 0, mx = 0, my = 0, driving = false, speed = 0, hour = 10;
const me = new T.Vector3(lx, 0, lz + 32), touches = {};
const el = R.domElement, joy = () => [100, innerHeight - 100];
el.onpointerdown = e => {
  const [x, y] = joy();
  touches[e.pointerId] = {move: Math.hypot(e.clientX - x, e.clientY - y) < 110, x: e.clientX, y: e.clientY};
  el.setPointerCapture(e.pointerId);
};
el.onpointermove = e => {
  const t = touches[e.pointerId];
  if (!t) return;
  if (t.move) {
    const [x, y] = joy();
    mx = T.MathUtils.clamp((e.clientX - x) / 60, -1, 1);
    my = T.MathUtils.clamp((e.clientY - y) / 60, -1, 1);
  } else {
    yaw -= (e.clientX - t.x) * .005;
    pitch = T.MathUtils.clamp(pitch - (e.clientY - t.y) * .005, -1.4, 1.4);
    t.x = e.clientX; t.y = e.clientY;
  }
};
el.onpointerup = el.onpointercancel = e => {
  if (touches[e.pointerId]?.move) mx = my = 0;
  delete touches[e.pointerId];
};
const $ = id => document.getElementById(id);
$('spawn').onclick = () => {
  if (driving) return;
  car.position.set(me.x - Math.sin(yaw) * 6, 0, me.z - Math.cos(yaw) * 6);
  collide(car.position, 2);
  car.rotation.y = yaw;
  car.visible = true;
  speed = 0;
};
$('enter').onclick = () => {
  if (driving) {
    driving = false; speed = 0;
    me.set(car.position.x - Math.cos(car.rotation.y) * 2.5, 0, car.position.z + Math.sin(car.rotation.y) * 2.5);
    yaw += car.rotation.y; collide(me, .5);
  } else if (car.visible && me.distanceTo(car.position) < 8) {
    driving = true; yaw = pitch = 0;
  }
};
$('time').onclick = () => hour = (hour + 3) % 24;

function collide(p, r) {
  let hit = false;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
    for (const [a, b] of grid.get(key(p.x + i * 20, p.z + j * 20)) || []) {
      const x = b[0] - a[0], z = b[1] - a[1];
      const t = T.MathUtils.clamp(((p.x - a[0]) * x + (p.z - a[1]) * z) / (x * x + z * z || 1), 0, 1);
      const dx = p.x - a[0] - x * t, dz = p.z - a[1] - z * t, d = Math.hypot(dx, dz);
      if (d < r && d > 0) { p.x += dx / d * (r - d); p.z += dz / d * (r - d); hit = true; }
    }
  return hit;
}

const clock = new T.Clock(), v = new T.Vector3(), dir = new T.Vector3();
R.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  hour = (hour + dt / 25) % 24;
  if (driving) {
    speed = T.MathUtils.clamp(speed - my * 14 * dt, -8, 30) * (1 - dt * .4);
    car.rotation.y -= mx * dt * T.MathUtils.clamp(speed / 10, -1, 1) * 1.6;
    const a = car.rotation.y;
    car.position.x -= Math.sin(a) * speed * dt;
    car.position.z -= Math.cos(a) * speed * dt;
    if (collide(car.position, 1.6)) speed *= .8;
    car.position.y = height(car.position.x, car.position.z);
    me.copy(car.position);
    C.position.set(0, 1.65, .2).applyAxisAngle(C.up, a).add(car.position);
    C.rotation.set(pitch, a + yaw, 0);
    if (Math.abs(speed) > 3) for (let i = 0; i < 4; i++) {
      v.set((i % 2 ? 1 : -1) + Math.random() - .5, Math.random() * .5, 2).applyAxisAngle(C.up, a).add(car.position);
      dust.set([v.x, v.y, v.z], di * 3);
      di = (di + 1) % 200;
    }
  } else {
    const s = 6 * dt, sin = Math.sin(yaw), cos = Math.cos(yaw);
    me.x += (mx * cos + my * sin) * s;
    me.z += (my * cos - mx * sin) * s;
    collide(me, .5);
    me.y = height(me.x, me.z);
    C.position.set(me.x, me.y + 1.75, me.z);
    C.rotation.set(pitch, yaw, 0);
  }
  for (let i = 1; i < 600; i += 3) if (dust[i] > -50) dust[i] += dt * .7 - (Math.random() * dt);
  du2.attributes.position.needsUpdate = true;

  // Смена времени суток
  const a = (hour - 6) / 24 * Math.PI * 2;
  dir.set(Math.cos(a), Math.sin(a) * .7, .35).normalize();
  const day = T.MathUtils.smoothstep(dir.y, -.1, .3), dusk = Math.max(0, 1 - Math.abs(dir.y) * 4);
  S.background.set(0x050a18).lerp(new T.Color(0x9bbbdd), day).lerp(new T.Color(0xe08860), dusk * .6);
  S.fog.color.copy(S.background);
  sun.intensity = 2.2 * day;
  sun.color.set(0xfff4e0).lerp(new T.Color(0xff8840), dusk);
  sun.position.copy(me).addScaledVector(dir, 150);
  sun.target.position.copy(me);
  hemi.intensity = .25 + day * .9;
  orb.position.copy(C.position).addScaledVector(dir, 900);
  orb.material.color.copy(sun.color).multiplyScalar(5);
  walls.emissiveIntensity = (1 - day) * 1.5;
  const lights = car.visible ? 1 - day : 0;
  head.intensity = lights * 300;
  beam.material.opacity = lights * .07;
  lamp.emissiveIntensity = lights * 4;
  snowMat.uniforms.t.value += dt;

  C.updateMatrixWorld();
  v.copy(orb.position).project(C);
  grade.uniforms.sp.value.set(v.x / 2 + .5, v.y / 2 + .5);
  grade.uniforms.power.value = v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.3 ? day * .5 : 0;
  grade.uniforms.night.value = 1 - day;
  $('info').textContent = `${Math.floor(hour)}:00  ${driving ? Math.round(Math.abs(speed) * 3.6) + ' км/ч' : 'пешком'}`;
  comp.render();
});
onresize = () => {
  C.aspect = innerWidth / innerHeight;
  C.updateProjectionMatrix();
  R.setSize(innerWidth, innerHeight);
  comp.setSize(innerWidth, innerHeight);
}; 
import {extra} from './extra.js';
extra({T, R, S, comp, walls, trunk, crown, car, paint, dark, ice, me,
  drive: () => driving, yaw: () => driving ? car.rotation.y + yaw : yaw});
import {pbrAll} from './pbr.js';
pbrAll({T, R, S, car});
import {destroy} from './destroy.js';
destroy({T, S, C, comp, car, me, walls, trunk, crown, grid, drive: () => driving});