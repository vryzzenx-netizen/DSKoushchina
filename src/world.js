import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const RIVERS = [
  {w: 80, b: 35, p: [[-2600,700],[-1512,950],[-1270,1060],[-1040,1150],[-800,1190],[-570,1150],[-330,1040],[-140,910],
    [120,675],[305,470],[470,310],[660,170],[850,47],[1090,-80],[1320,-140],[2600,-130]]},
  {w: 18, b: 20, p: [[1110,-450],[1180,-385],[1218,-300],[1215,-200],[1205,-100]]}];
const HILLS = [{r: 115, h: 24, p: [[5,-945],[35,-950]]}, {r: 100, h: 20, p: [[180,-1165],[570,-1170]]}];
const ICE = -2.5, TOP = 7, RAMP = 80, HALF = 11, COLS = 4;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function near(x, z, p) {
  let d = 1e9, s = 0, len = 0, lat = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], dx = p[i][0] - a[0], dz = p[i][1] - a[1], l = Math.hypot(dx, dz) || 1;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), 0, 1);
    const q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (q < d) { d = q; s = len + t * l; lat = dx * (z - a[1]) - dz * (x - a[0]) < 0 ? -q : q; }
    len += l;
  }
  return {d, s, len, lat};
}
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
const LEN = BR.slice(1).reduce((s, q, i) => s + dist(BR[i], q), 0);
const N = Math.ceil(LEN / 3.5), STEP = LEN / N;
const broken = new Set(), crater = new Set();
const deck = s => TOP * ease(s, 0, RAMP) * ease(LEN - s, 0, RAMP);
const onRamp = s => s < RAMP || s > LEN - RAMP;

const river = (x, z, m) => RIVERS.some(r => near(x, z, r.p).d < r.w + r.b + m);
const hill = (x, z, k, m = 0) => HILLS.some(h => near(x, z, h.p).d < h.r * k + m);
const bridge = (x, z, m) => { const q = near(x, z, BR); return q.d < HALF + m && q.s > 1 && q.s < q.len - 1; };
const cutRoad = q => {
  const n = near(q[0], q[1], BR);
  return river(q[0], q[1], 0) || hill(q[0], q[1], .9) || (n.s > 1 && n.s < LEN - 1 && n.d < HALF + deck(n.s) * 1.3 + 1);
};
const cutHouse = q => river(q[0], q[1], 6) || hill(q[0], q[1], 1) || bridge(q[0], q[1], 16);
function clip(p) {
  const parts = [];
  let cur = [], off = cutRoad(p[0]);
  const end = () => { if (cur.length > 1) parts.push(cur); cur = []; };
  p.forEach((a, i) => {
    const b = p[i - 1], n = b ? Math.ceil(dist(b, a) / 4) : 1;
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

function terrain(x, z, far = 0) {
  let low = 0, keep = 1, up = 0;
  for (const r of RIVERS) {
    const d = near(x, z, r.p).d;
    low = Math.max(low, 5 * (1 - ease(d, r.w - 6, r.w + r.b)));
    keep = Math.min(keep, ease(d, r.w + r.b, r.w + r.b + 150));
  }
  for (const h of HILLS) up = Math.max(up, h.h * (1 - ease(near(x, z, h.p).d, 0, h.r)) * (.85 + .3 * Math.sin(x / 23) * Math.sin(z / 31)));
  return far * keep + up - low;
}
window.G = (x, z) => Math.max(terrain(x, z), ICE);
window.H = (x, z, far, level = 0) => {
  let y = Math.max(terrain(x, z, far), ICE);
  const {s, len, lat} = near(x, z, BR);
  if (s <= 0 || s >= len) return y;
  const i = Math.floor(s / STEP), h = deck(s), side = Math.abs(lat) - HALF;
  const top = crater.has(i) ? h * .3 : h;
  if (side <= 0) {
    const col = Math.min(COLS - 1, Math.floor((lat + HALF) / (2 * HALF) * COLS));
    if (!broken.has(i * COLS + col)) { if (onRamp(s) || level > h - 2) y = Math.max(y, h); }
    else if (onRamp(s)) y = Math.max(y, crater.has(i) ? top : h - .9);
  } else if (onRamp(s)) y = Math.max(y, top - side / 1.3);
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
    const g = new T.PlaneGeometry(200, 200, n, n).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position;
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
  for (const o of [trunk, crown]) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); }

  function surface(color, height, draw, more) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = height;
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
  const mats = {
    road: surface('#45484e', 1024, r => {
      for (const x of [12, 243, 262, 492]) r(x, 0, 8, 1024, '#eee');
      r(130, 0, 8, 384, '#eee'); r(374, 0, 8, 384, '#eee');
    }, {polygonOffset: true, polygonOffsetFactor: -4}),
    concrete: surface('#6a6e76', 512, r => { r(0, 0, 512, 6, '#0006'); r(0, 0, 6, 512, '#0006'); }),
    snow: surface('#e4ebf4', 512, () => {}),
    metal: surface('#3b3f46', 512, () => {}, {metalness: .5, roughness: .4})
  };
  const ice = surface('#56758c', 512, r => {
    for (let i = 0; i < 70; i++) r(Math.random() * 512, Math.random() * 512, Math.random() * 90, 2, '#dfefffaa');
  }, {roughness: .12, metalness: .35});
  ice.userData.hd = true;

  // Замёрзшая река
  RIVERS.forEach((r, k) => {
    const p = r.p.slice(1).flatMap((b, i) => {
      const n = Math.ceil(dist(r.p[i], b) / 20);
      return Array.from({length: n + 1}, (_, j) => lerp(r.p[i], b, j / n));
    }).filter((q, i, a) => !i || dist(q, a[i - 1]) > 1);
    const pos = [], uv = [];
    const edge = (i, off) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = dist(a, b) || 1;
      return [p[i][0] - (b[1] - a[1]) / l * off, p[i][1] + (b[0] - a[0]) / l * off];
    };
    const w = r.w + r.b / 2;
    for (let i = 1; i < p.length; i++) {
      const A = edge(i - 1, w), B = edge(i - 1, -w), C = edge(i, -w), D = edge(i, w);
      for (const q of [A, B, C, A, C, D]) { pos.push(q[0], ICE - k * .03, q[1]); uv.push(q[0] / 40, q[1] / 40); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const o = new T.Mesh(g, ice);
    o.receiveShadow = true;
    S.add(o);
  });

  // Мост из цельных блоков
  function at(s, off, y) {
    let i = 1, l = dist(BR[0], BR[1]), rest = s;
    while (rest > l && i < BR.length - 1) { rest -= l; i++; l = dist(BR[i - 1], BR[i]); }
    const a = BR[i - 1], b = BR[i], q = lerp(a, b, rest / l);
    return [q[0] - (b[1] - a[1]) / l * off, y, q[1] + (b[0] - a[0]) / l * off];
  }
  const data = {};
  function quad(name, a, b, c, d, uvs) {
    const out = data[name] ||= {pos: [], uv: []};
    const auto = q => Math.abs(a[1] - c[1]) < 1 ? [q[0] / 4, q[2] / 4] : [(q[0] + q[2]) / 4, q[1] / 4];
    [a, b, c, a, c, d].forEach((q, i) => { out.pos.push(...q); out.uv.push(...(uvs ? uvs[[0, 1, 2, 0, 2, 3][i]] : auto(q))); });
  }
  function box(name, top, low, roadUv) { // 4 угла сверху и 4 снизу
    quad(roadUv ? 'road' : name, ...top, roadUv);
    quad(name, ...low);
    for (let i = 0; i < 4; i++) quad(name, top[i], top[(i + 1) % 4], low[(i + 1) % 4], low[i]);
  }
  const piers = [LEN / 2 - 13, LEN / 2 + 13].flatMap(s => [-6, 6].map(off => ({s, off, alive: true})));
  const meshes = {};
  function rebuild() {
    for (const k in data) delete data[k];
    for (let i = 0; i < N; i++) {
      const s0 = i * STEP, s1 = s0 + STEP, h0 = deck(s0), h1 = deck(s1);
      for (let c = 0; c < COLS; c++) {
        if (broken.has(i * COLS + c)) continue;
        const a = -HALF + c * 2 * HALF / COLS, b = a + 2 * HALF / COLS;
        const ring = drop => [at(s0, a, h0 + drop), at(s0, b, h0 + drop), at(s1, b, h1 + drop), at(s1, a, h1 + drop)];
        const u0 = c / COLS, u1 = (c + 1) / COLS;
        box('concrete', ring(.1), ring(-.9), [[u0, s0 / 8], [u1, s0 / 8], [u1, s1 / 8], [u0, s1 / 8]]);
      }
      if (onRamp(s0 + STEP / 2)) { // насыпь
        const k = crater.has(i) ? .3 : 1, y0 = h0 * k - .85, y1 = h1 * k - .85;
        const w0 = HALF + (y0 + 3) * 1.3, w1 = HALF + (y1 + 3) * 1.3;
        const top = [at(s0, -HALF, y0), at(s0, HALF, y0), at(s1, HALF, y1), at(s1, -HALF, y1)];
        const low = [at(s0, -w0, -3), at(s0, w0, -3), at(s1, w1, -3), at(s1, -w1, -3)];
        quad('snow', ...top);
        quad('snow', top[0], top[3], low[3], low[0]);
        quad('snow', top[1], top[2], low[2], low[1]);
        quad('concrete', top[0], top[1], low[1], low[0]);
        quad('concrete', top[3], top[2], low[2], low[3]);
      }
      for (const [c, off] of [[0, -HALF + .3], [COLS - 1, HALF - .3]]) {
        if (broken.has(i * COLS + c) || h0 < .5) continue;
        const bar = (a0, a1, y0, y1, t) => box('metal',
          [at(a0, off - t, y0), at(a0, off + t, y0), at(a1, off + t, y1), at(a1, off - t, y1)],
          [at(a0, off - t, y0 - t * 2), at(a0, off + t, y0 - t * 2), at(a1, off + t, y1 - t * 2), at(a1, off - t, y1 - t * 2)]);
        bar(s0, s1, h0 + 1.25, h1 + 1.25, .07);
        bar(s0, s0 + .14, h0 + 1.2, h0 + 1.2, .06);
        box('metal', [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(s0 + a * .07, off + b * .07, h0 + 1.2)),
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(s0 + a * .07, off + b * .07, h0)));
      }
    }
    for (const p of piers) if (p.alive) {
      const ring = y => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(p.s + a, p.off + b, y));
      box('concrete', ring(deck(p.s) - .8), ring(-3));
    }
    // подъезды к мосту
    for (const [s0, dir] of [[0, -1], [LEN, 1]]) {
      const end = at(s0, 0, 0), prev = at(s0 - dir * 2, 0, 0), dx = (end[0] - prev[0]) / 2, dz = (end[2] - prev[2]) / 2;
      const pt = (d, off) => { const q = at(s0, off, .1); return [q[0] + dx * d, q[1], q[2] + dz * d]; };
      quad('road', pt(0, -HALF), pt(0, HALF), pt(14, HALF), pt(14, -HALF), [[0, 0], [1, 0], [1, 1.75], [0, 1.75]]);
    }
    for (const name in mats) {
      const d = data[name] || {pos: [], uv: []}, g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(d.pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(d.uv, 2));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      if (!meshes[name]) {
        meshes[name] = new T.Mesh(g, mats[name]);
        meshes[name].castShadow = meshes[name].receiveShadow = true;
        S.add(meshes[name]);
      } else { meshes[name].geometry.dispose(); meshes[name].geometry = g; }
    }
  }
  rebuild();

  // Стенки перил и опоры не пропускают
  const cellKey = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
  function block(a, b, flag) {
    const u = [a[0], a[2]], v = [b[0], b[2]], k = cellKey(u[0], u[1]);
    u[flag] = v[flag] = true;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push([u, v]);
  }
  for (let i = 0; i < N; i++) if (deck(i * STEP) > 3)
    for (const off of [-HALF + .3, HALF - .3]) block(at(i * STEP, off, 0), at((i + 1) * STEP, off, 0), 'rail');
  for (const s of [RAMP, LEN - RAMP]) for (let off = -HALF - 8; off < HALF + 8; off += 5) block(at(s, off, 0), at(s, off + 5, 0), 'top');
  function unblock(p, radius) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = cellKey(p[0] + i * 20, p[2] + j * 20);
      if (grid.has(k)) grid.set(k, grid.get(k).filter(([a, b]) => Math.hypot((a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[2]) > radius));
    }
  }

  // Падающие куски
  const rubble = new T.InstancedMesh(new T.BoxGeometry(1.6, .6, 1.2), mats.concrete, 80);
  rubble.frustumCulled = false;
  const bits = Array.from({length: 80}, () => ({p: new T.Vector3(), a: 0, v: 0, t: 0}));
  const Q = new T.Quaternion(), Z = new T.Vector3(), X = new T.Vector3(1, 0, .4).normalize();
  M.makeScale(0, 0, 0);
  for (let i = 0; i < 80; i++) rubble.setMatrixAt(i, M);
  S.add(rubble);
  let next = 0;
  function drop(q) {
    const b = bits[next];
    next = (next + 1) % 80;
    b.p.set(q[0] + Math.random() * 2 - 1, q[1], q[2] + Math.random() * 2 - 1);
    b.v = Math.random() * 3;
    b.a = Math.random() * 6;
    b.t = 12;
  }
  function smash(i, c) {
    if (i < 0 || i >= N || broken.has(i * COLS + c)) return false;
    broken.add(i * COLS + c);
    const s = (i + .5) * STEP, q = at(s, -HALF + (c + .5) * 2 * HALF / COLS, deck(s) - .3);
    drop(q);
    if (c === 0 || c === COLS - 1) unblock(at(s, c ? HALF - .3 : .3 - HALF, 0), 2.5);
    return true;
  }
  function damage(p, r) {
    if (near(p.x, p.z, BR).d > HALF + r + 10) return;
    let changed = false;
    const d = q => Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z);
    for (let i = 0; i < N; i++) {
      const s = (i + .5) * STEP;
      for (let c = 0; c < COLS; c++)
        if (d(at(s, -HALF + (c + .5) * 2 * HALF / COLS, deck(s) - .4)) < r * .8 + 2) changed = smash(i, c) || changed;
      if (r > 2.5 && onRamp(s) && deck(s) > 1 && !crater.has(i) && d(at(s, 0, deck(s) / 2)) < r + 3) {
        crater.add(i);
        for (let c = 0; c < COLS; c++) smash(i, c);
        changed = true;
      }
    }
    for (const pier of piers) if (pier.alive && d(at(pier.s, pier.off, clamp(p.y, 0, TOP))) < r + 1) {
      pier.alive = false;
      changed = true;
      unblock(at(pier.s, pier.off, 0), 2);
      for (let i = 0; i < N; i++) if (Math.abs((i + .5) * STEP - pier.s) < 8)
        for (let c = 0; c < COLS; c++) if ((c < COLS / 2) === (pier.off < 0)) smash(i, c);
    }
    if (changed) rebuild();
  }

  // Подключаемся после остальных модулей
  setTimeout(() => {
    const blast = window.podBlast, solid = window.solid;
    window.podBlast = (p, r) => { blast?.(p, r); damage(p, r); };
    window.solid = p => {
      if (solid?.(p)) return true;
      const n = near(p.x, p.z, BR);
      return n.d < HALF && p.y < deck(n.s) + .2 && p.y > deck(n.s) - 1 && window.H(p.x, p.z, 0, p.y + 2) >= p.y - .2;
    };
    window.extraMeshes?.push(meshes.road, meshes.concrete, meshes.snow);

    // Карта авиаудара: двигать и приближать
    const ok = [...document.querySelectorAll('button')].find(b => b.textContent === 'Подтвердить сброс');
    const screen = ok?.parentElement, map = screen?.querySelector('canvas');
    if (!map) return;
    map.style.touchAction = 'none';
    const touches = new Map();
    let x = 0, y = 0, zoom = 1, moved = 0;
    const apply = () => map.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${zoom})`;
    map.addEventListener('pointerdown', e => {
      map.setPointerCapture(e.pointerId);
      if (!touches.size) moved = 0;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    });
    map.addEventListener('pointermove', e => {
      const prev = touches.get(e.pointerId);
      if (!prev) return;
      const other = [...touches].find(t => t[0] !== e.pointerId)?.[1];
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      moved += Math.abs(dx) + Math.abs(dy);
      x += dx / touches.size;
      y += dy / touches.size;
      if (other) {
        const k = clamp(zoom * Math.hypot(e.clientX - other[0], e.clientY - other[1]) / (dist(prev, other) || 1), 1, 6) / zoom;
        const mx = (e.clientX + other[0]) / 2 - innerWidth / 2, my = (e.clientY + other[1]) / 2 - innerHeight / 2;
        x = mx - (mx - x) * k;
        y = my - (my - y) * k;
        zoom *= k;
        moved += 99;
      }
      x = clamp(x, -innerWidth * zoom / 2, innerWidth * zoom / 2);
      y = clamp(y, -innerHeight * zoom / 2, innerHeight * zoom / 2);
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      apply();
    });
    const up = e => touches.delete(e.pointerId);
    map.addEventListener('pointerup', up);
    map.addEventListener('pointercancel', up);
    screen.addEventListener('click', e => { if (e.target === map && moved > 10) e.stopPropagation(); }, true);
  });

  let last = performance.now();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now;
    for (let i = 0; i < 80; i++) {
      const b = bits[i];
      if (b.t <= 0) continue;
      b.t -= dt;
      const floor = window.G(b.p.x, b.p.z) + .3;
      if (b.p.y > floor) { b.v -= 12 * dt; b.p.y = Math.max(floor, b.p.y + b.v * dt); b.a += dt * 2; }
      const k = b.t > 0 ? 1 : 0;
      rubble.setMatrixAt(i, M.compose(b.p, Q.setFromAxisAngle(X, b.a), Z.set(k, k, k)));
      rubble.instanceMatrix.needsUpdate = true;
    }
    const c = car.position, a = car.rotation.y, dx = -Math.sin(a) * 1.5, dz = -Math.cos(a) * 1.5;
    const h = (px, pz) => window.H(px, pz, farHills(px, pz), c.y);
    car.rotation.order = 'YXZ';
    if (!drive()) c.y = h(c.x, c.z);
    car.rotation.x = Math.atan2(h(c.x + dx, c.z + dz) - h(c.x - dx, c.z - dz), 3);
    render();
  };
}