import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Координаты сняты с твоего скриншота (в метрах)
const RIVERS = [
  {w: 80, b: 35, p: [[-2600,700],[-1512,950],[-1270,1060],[-1040,1150],[-800,1190],[-570,1150],[-330,1040],[-140,910],
    [120,675],[305,470],[470,310],[660,170],[850,47],[1090,-80],[1320,-140],[2600,-130]]},
  {w: 18, b: 20, p: [[1110,-450],[1180,-385],[1218,-300],[1215,-200],[1205,-100]]}];
const HILLS = [{r: 115, h: 24, p: [[5,-945],[35,-950]]}, {r: 100, h: 20, p: [[180,-1165],[570,-1170]]}];
const ICE = -2.5, TOP = 7, RAMP = 80, HALF = 11;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function near(x, z, p) {
  let d = 1e9, s = 0, len = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], dx = p[i][0] - a[0], dz = p[i][1] - a[1], l = Math.hypot(dx, dz) || 1;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), 0, 1);
    const q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (q < d) { d = q; s = len + t * l; }
    len += l;
  }
  return {d, s, len};
}

// Ось моста прижимается к настоящей дороге
function axis() {
  const guide = [[924,-441],[1027,-503],[1147,-497]], out = [];
  for (let k = 1; k < 3; k++) for (let i = k - 1; i <= 12; i++) {
    const a = guide[k - 1], b = guide[k], q = lerp(a, b, i / 12);
    const dx = (b[0] - a[0]) / dist(a, b), dz = (b[1] - a[1]) / dist(a, b);
    let sum = 0, n = 0;
    for (const [w, p] of MAP.r) if (w >= 9) for (let j = 1; j < p.length; j++) {
      const c = p[j - 1], ex = p[j][0] - c[0], ez = p[j][1] - c[1], along = ex * dx + ez * dz;
      if (Math.abs(along) <= Math.hypot(ex, ez) * .8) continue;
      const u = ((q[0] - c[0]) * dx + (q[1] - c[1]) * dz) / along;
      if (u < 0 || u > 1) continue;
      const t = (c[1] + ez * u - q[1]) * dx - (c[0] + ex * u - q[0]) * dz;
      if (Math.abs(t) < 35) { sum += t; n++; }
    }
    const t = n ? sum / n : 0;
    out.push([q[0] - dz * t, q[1] + dx * t]);
  }
  for (let r = 0; r < 6; r++) for (let i = 1; i < out.length - 1; i++)
    out[i] = lerp(out[i], lerp(out[i - 1], out[i + 1], .5), .5);
  return out;
}
const BR = axis();
const river = (x, z, m) => RIVERS.some(r => near(x, z, r.p).d < r.w + r.b + m);
const hill = (x, z, k, m = 0) => HILLS.some(h => near(x, z, h.p).d < h.r * k + m);
const bridge = (x, z, m) => { const q = near(x, z, BR); return q.d < HALF + m && q.s > 3 && q.s < q.len - 3; };

// Дома и дороги под рекой, холмами и мостом убираем
const cutRoad = q => river(q[0], q[1], 0) || hill(q[0], q[1], .9) || bridge(q[0], q[1], 9);
const cutHouse = q => river(q[0], q[1], 6) || hill(q[0], q[1], 1) || bridge(q[0], q[1], 16);
function clip(p) {
  const parts = [];
  let cur = [], off = cutRoad(p[0]);
  const end = () => { if (cur.length > 1) parts.push(cur); cur = []; };
  p.forEach((a, i) => {
    const b = p[i - 1], n = b ? Math.ceil(dist(b, a) / 8) : 1;
    for (let k = 1; k <= n; k++) {
      const q = b && k < n ? lerp(b, a, k / n) : a, now = cutRoad(q);
      if (!now && (k === n || off)) cur.push(q);
      else if (now && !off) { cur.push(q); end(); }
      off = now;
    }
  });
  end();
  return parts;
}
MAP.b = MAP.b.filter(([, p]) => !p.some(cutHouse));
MAP.t = MAP.t.filter(q => !cutHouse(q));
MAP.r = MAP.r.flatMap(([w, p]) => clip(p).map(c => [w, c]));

// Рельеф
function terrain(x, z, far = 0) {
  let low = 0, keep = 1, up = 0;
  for (const r of RIVERS) {
    const d = near(x, z, r.p).d;
    low = Math.max(low, 5 * (1 - ease(d, r.w - 6, r.w + r.b)));
    keep = Math.min(keep, ease(d, r.w + r.b, r.w + r.b + 150));
  }
  for (const h of HILLS) {
    const k = 1 - ease(near(x, z, h.p).d, 0, h.r);
    up = Math.max(up, h.h * k * (.85 + .3 * Math.sin(x / 23) * Math.sin(z / 31)));
  }
  return far * keep + up - low;
}
const deck = (s, len) => TOP * ease(s, 0, RAMP) * ease(len - s, 0, RAMP);
window.G = (x, z) => Math.max(terrain(x, z), ICE);
window.H = (x, z, far, level = 0) => {
  let y = Math.max(terrain(x, z, far), ICE);
  const {d, s, len} = near(x, z, BR);
  if (s > 0 && s < len) {
    const h = deck(s, len), solid = s < RAMP || s > len - RAMP, side = d - HALF;
    if (side <= 0) { if (solid || level > h - 2) y = Math.max(y, h); }
    else if (solid) y = Math.max(y, h - side / 1.3);
  }
  return y;
};
window.mapExtra = (b, path) => {
  const line = (p, w, color) => { b.strokeStyle = color; b.lineWidth = w; b.lineCap = b.lineJoin = 'round'; path(p); b.stroke(); };
  RIVERS.forEach(r => line(r.p, r.w * 2 + r.b, '#4aa8ff'));
  HILLS.forEach(h => line(h.p, h.r * 1.6, '#e8cf4a99'));
  line(BR, HALF * 2, '#d22');
};

export function world({T, S, comp, car, grid, trunk, crown, farHills, drive}) {
  const ground = S.children.find(o => o.isMesh && o.geometry.type === 'PlaneGeometry');
  const tiles = [];
  for (let x = -2400; x <= 2400; x += 200) for (let z = -2400; z <= 2400; z += 200) {
    const n = river(x, z, 150) || hill(x, z, 1, 150) ? 24 : Math.max(Math.abs(x), Math.abs(z) * 1.2) > 1450 ? 8 : 1;
    const g = new T.PlaneGeometry(200, 200, n, n).rotateX(-Math.PI / 2).translate(x, 0, z);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), pz = p.getZ(i);
      p.setY(i, terrain(px, pz, farHills(px, pz)));
      g.attributes.uv.setXY(i, (px + 2500) / 5000, (2500 - pz) / 5000);
    }
    g.computeVertexNormals();
    tiles.push(g);
  }
  ground.geometry.dispose();
  ground.geometry = mergeGeometries(tiles);
  ground.geometry.type = 'PlaneGeometry';

  const M = new T.Matrix4();
  for (let i = 0; i < trunk.count; i++) {
    trunk.getMatrixAt(i, M);
    const e = M.elements, x = e[12], z = e[14];
    e[13] = terrain(x, z, farHills(x, z));
    if (river(x, z, 0) || bridge(x, z, 14)) M.makeScale(0, 0, 0);
    trunk.setMatrixAt(i, M);
    crown.setMatrixAt(i, M);
  }
  trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
  trunk.computeBoundingSphere();
  crown.computeBoundingSphere();

  function surface(color, height, draw, more) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = height;
    const g = c.getContext('2d');
    const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    rect(0, 0, 512, height, color);
    for (let i = 0; i < 9000; i++) rect(Math.random() * 512, Math.random() * height, 3, 3, i % 2 ? '#0003' : '#fff2');
    draw(rect);
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const m = new T.MeshStandardMaterial({map, roughness: .8, side: T.DoubleSide, ...more});
    m.userData.photo = true;
    return m;
  }
  const road = surface('#45484e', 1024, r => {
    for (const x of [12, 243, 262, 492]) r(x, 0, 8, 1024, '#eee');
    r(130, 0, 8, 384, '#eee');
    r(374, 0, 8, 384, '#eee');
  });
  const concrete = surface('#4a4f5c', 512, r => { r(0, 0, 512, 6, '#0006'); r(0, 0, 6, 512, '#0006'); });
  const ice = surface('#56758c', 512, r => {
    for (let i = 0; i < 70; i++) r(Math.random() * 512, Math.random() * 512, Math.random() * 90, 2, '#dfefffaa');
    for (let i = 0; i < 40; i++) r(Math.random() * 480, Math.random() * 480, 20 + Math.random() * 40, 8 + Math.random() * 20, '#eef4fc66');
  }, {roughness: .12, metalness: .35});
  ice.userData.hd = true;

  function strip(A, B, material, uv) {
    const pos = [], st = [];
    for (let i = 1; i < A.length; i++)
      for (const [row, j, u] of [[A, i-1, 0], [B, i-1, 1], [B, i, 1], [A, i-1, 0], [B, i, 1], [A, i, 0]]) {
        pos.push(...row[j]);
        st.push(...uv(row[j], u, j));
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(st, 2));
    g.computeVertexNormals();
    const o = new T.Mesh(g, material);
    o.castShadow = material !== ice && material !== ground.material;
    o.receiveShadow = true;
    S.add(o);
  }
  const sample = (p, step) => p.slice(1).flatMap((b, i) => {
    const n = Math.ceil(dist(p[i], b) / step) || 1;
    return Array.from({length: n + (i === p.length - 2 ? 1 : 0)}, (_, k) => lerp(p[i], b, k / n));
  });
  const shift = (p, i, off) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = dist(a, b) || 1;
    return [p[i][0] - (b[1] - a[1]) / l * off, p[i][1] + (b[0] - a[0]) / l * off];
  };

  // Замёрзшая река
  RIVERS.forEach((r, k) => {
    const p = sample(r.p, 20);
    const edge = off => p.map((_, i) => { const [x, z] = shift(p, i, off); return [x, ICE - k * .03, z]; });
    strip(edge(r.w + r.b / 2), edge(-r.w - r.b / 2), ice, q => [q[0] / 40, q[2] / 40]);
  });

  // Мост
  const p = sample(BR, 4), at = [0];
  for (let i = 1; i < p.length; i++) at[i] = at[i - 1] + dist(p[i - 1], p[i]);
  const len = at[p.length - 1], hs = at.map(s => deck(s, len));
  const edge = (off, y, from = 0, to = len) => p.flatMap((_, i) => {
    if (at[i] < from || at[i] > to) return [];
    const [x, z] = shift(p, i, typeof off === 'function' ? off(hs[i]) : off);
    return [[x, y(hs[i]), z]];
  });
  const flatUv = q => [q[0] / 4, q[2] / 4];
  const snowUv = q => [(q[0] + 2500) / 5000, (2500 - q[2]) / 5000];
  strip(edge(HALF, h => h + .08), edge(-HALF, h => h + .08), road, (q, u, j) => [u, at[j] / 8]);
  strip(edge(HALF, h => h - .9), edge(-HALF, h => h - .9), concrete, flatUv);
  for (const o of [HALF, -HALF])
    strip(edge(o, h => h + .35), edge(o, h => h - .9), concrete, q => [(q[0] + q[2]) / 4, q[1] / 4]);
  for (const [from, to] of [[0, RAMP], [len - RAMP, len]]) for (const s of [1, -1])
    strip(edge(s * HALF, h => h - .1, from, to), edge(h => s * (HALF + h * 1.3 + .5), () => -.3, from, to), ground.material, snowUv);

  function block(a, b, flag) {
    const n = Math.ceil(dist(a, b) / 8) || 1;
    for (let i = 0; i < n; i++) {
      const u = lerp(a, b, i / n), v = lerp(a, b, (i + 1) / n), k = Math.floor(u[0] / 20) + ',' + Math.floor(u[1] / 20);
      u[flag] = v[flag] = true;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([u, v]);
    }
  }
  for (const s of [RAMP, len - RAMP]) {
    const i = at.findIndex(v => v >= s), h = hs[i];
    const pt = (off, y) => { const [x, z] = shift(p, i, off); return [x, y, z]; };
    strip([pt(HALF + h * 1.3, -.5), pt(HALF, h - .1)], [pt(-HALF - h * 1.3, -.5), pt(-HALF, h - .1)], concrete, (q, u) => [u * 10, q[1] / 4]);
    block(shift(p, i, HALF + h * 1.3), shift(p, i, -HALF - h * 1.3), 'top');
  }

  const parts = [], A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion();
  const bar = (a, b, size) => {
    A.set(...a);
    B.set(...b);
    const g = new T.BoxGeometry(size, size, A.distanceTo(B));
    Q.setFromUnitVectors(new T.Vector3(0, 0, 1), B.clone().sub(A).normalize());
    g.applyMatrix4(new T.Matrix4().compose(A.lerp(B, .5), Q, new T.Vector3(1, 1, 1)));
    parts.push(g);
  };
  for (const s of [HALF - .3, .3 - HALF]) {
    const top = edge(s, h => h + 1.2), low = edge(s, h => h);
    for (let i = 1; i < top.length; i++) {
      if (hs[i] > .4) { bar(top[i - 1], top[i], .14); bar(low[i], top[i], .12); }
      if (hs[i] > 3) block([low[i - 1][0], low[i - 1][2]], [low[i][0], low[i][2]], 'rail');
    }
  }
  for (const s of [len / 2 - 13, len / 2 + 13]) {
    const i = at.findIndex(v => v >= s);
    for (const off of [-6, 6]) {
      const [x, z] = shift(p, i, off);
      parts.push(new T.CylinderGeometry(1, 1.2, TOP, 12).translate(x, TOP / 2 - 1, z));
      for (const [a, b] of [[[-1,-1],[1,-1]], [[1,-1],[1,1]], [[1,1],[-1,1]], [[-1,1],[-1,-1]]])
        block([x + a[0], z + a[1]], [x + b[0], z + b[1]], 'top');
    }
  }
  const frame = new T.Mesh(mergeGeometries(parts), concrete);
  frame.castShadow = true;
  S.add(frame);

  // Наклон машины на склонах
  const render = comp.render.bind(comp);
  comp.render = () => {
    const c = car.position, a = car.rotation.y, dx = -Math.sin(a) * 1.5, dz = -Math.cos(a) * 1.5;
    const h = (x, z) => window.H(x, z, farHills(x, z), c.y);
    car.rotation.order = 'YXZ';
    if (!drive()) c.y = h(c.x, c.z);
    car.rotation.x = Math.atan2(h(c.x + dx, c.z + dz) - h(c.x - dx, c.z - dz), 3);
    render();
  };
}