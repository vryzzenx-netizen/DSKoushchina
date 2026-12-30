import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import TEX from './wartex.js';

export function warfx({T}) {
  // ---------- Текстуры: камуфляж + фото фактуры ----------
  function texture(img) {
    const t = new T.Texture(img);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }
  function material(colors, photo, repeat, panels, rim) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = colors[0];
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70 && colors[1]; i++) {
      g.fillStyle = colors[1 + i % (colors.length - 1)];
      let x = Math.random() * 512, y = Math.random() * 512;
      for (let j = 0; j < 7; j++) {
        g.beginPath(); g.arc(x, y, 8 + Math.random() * 30, 0, 7); g.fill();
        x += Math.random() * 40 - 20; y += Math.random() * 30 - 15;
      }
    }
    if (panels) for (let i = 0; i < 512; i += 128) { // стыки листов и заклёпки
      g.fillStyle = '#0006'; g.fillRect(i, 0, 3, 512); g.fillRect(0, i, 512, 3);
      for (let j = 8; j < 512; j += 24) { g.fillStyle = '#fff5'; g.fillRect(i + 7, j, 4, 4); g.fillRect(j, i + 7, 4, 4); }
    }
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    map.repeat.set(repeat, repeat);
    const m = new T.MeshLambertMaterial({map});
    m.userData = {photo: true, hd: true};
    if (rim) m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.1, 0.75, 1.0) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0);`);
    };
    const src = TEX[photo];
    if (src) {
      const load = url => { const i = new Image(); i.src = url; return i.decode().then(() => i); };
      load(src.c).then(img => {
        g.globalCompositeOperation = 'overlay';
        g.globalAlpha = .75;
        g.drawImage(img, 0, 0, 512, 512);
        map.needsUpdate = true;
      });
      load(src.n).then(img => {
        m.normalMap = texture(img);
        m.normalMap.repeat.set(repeat, repeat);
        m.normalMap.needsUpdate = true;
        m.needsUpdate = true;
      });
    }
    return m;
  }
  const camo = [['#56603a', '#343d24', '#6e6444', '#22261a'], ['#a8936a', '#7a6445', '#c4b48c', '#5c4c38']];
  const mats = [0, 1].map(s => ({
    hull: material(camo[s], 'metal', .3, true, !s),
    cloth: material(camo[s], 'fabric', 1.5, false, !s)
  }));
  const steel = material(['#666a66'], 'metal', .6, true), dark = material(['#1d1f21'], 'metal', 1),
    skin = material(['#c99a78'], null, 1), gear = material(['#3c3a2c', '#2a2a20'], 'fabric', 2);

  // ---------- Метки своей армии ----------
  const chevron = document.createElement('canvas');
  chevron.width = chevron.height = 64;
  const ch = chevron.getContext('2d');
  ch.fillStyle = '#3df'; ch.strokeStyle = '#fff'; ch.lineWidth = 5;
  ch.beginPath(); ch.moveTo(8, 14); ch.lineTo(56, 14); ch.lineTo(32, 52); ch.closePath(); ch.fill(); ch.stroke();
  const sprite = new T.SpriteMaterial({map: new T.CanvasTexture(chevron), depthTest: false, sizeAttenuation: false});
  const ringGeo = new T.RingGeometry(2.7, 3.2, 24).rotateX(-Math.PI / 2);
  const ringMat = new T.MeshBasicMaterial({color: 0x33ddff, transparent: true, opacity: .75, depthWrite: false});

  // ---------- Детали и объединение мешей (меньше draw call) ----------
  const parts = {
    pack: new T.CapsuleGeometry(.17, .25, 2, 8).scale(1, 1, .7),
    pouch: new T.CylinderGeometry(.07, .07, .2, 8),
    arm: new T.CapsuleGeometry(.07, .5, 2, 6),
    boot: new T.CapsuleGeometry(.1, .14, 2, 6).rotateX(Math.PI / 2),
    lamp: new T.SphereGeometry(.14, 10, 8),
    hatch: new T.CylinderGeometry(.36, .4, .1, 16),
    rail: new T.TorusGeometry(.4, .03, 6, 12, Math.PI),
    pipe: new T.CylinderGeometry(.13, .13, 1, 10).rotateX(Math.PI / 2),
    box: new T.CylinderGeometry(.28, .28, 1.1, 6).rotateX(Math.PI / 2)
  };
  const cache = new Map();
  function add(parent, geo, m, x, y, z, rx = 0, ry = 0) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0);
    parent.add(o);
  }
  function merge(u) {
    let index = 0;
    const id = u.key + u.side + JSON.stringify(u.mods);
    const groups = [];
    u.g.traverse(o => { if (!o.isMesh) groups.push(o); });
    for (const group of groups) {
      const byMat = new Map();
      for (const o of group.children) if (o.isMesh && !u.rotors.includes(o)) {
        if (!byMat.has(o.material)) byMat.set(o.material, []);
        byMat.get(o.material).push(o);
      }
      for (const [m, list] of byMat) {
        const key = id + ':' + index++;
        if (!cache.has(key)) cache.set(key, mergeGeometries(list.map(o => {
          o.updateMatrix();
          const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
          return g.applyMatrix4(o.matrix);
        })));
        for (const o of list) group.remove(o);
        group.add(new T.Mesh(cache.get(key), m));
      }
    }
  }
  function dress(u) {
    const set = mats[u.side];
    const swap = {[0x46688a]: null, [0x8a5040]: null, [0x1c1e20]: dark, [0x666a66]: steel, [0xc99a78]: skin};
    const soldier = u.f.includes('i');
    u.g.traverse(o => {
      if (!o.isMesh || o.material.map) return;
      const hex = o.material.color.getHex();
      if (hex in swap) o.material = swap[hex] || (soldier ? set.cloth : set.hull);
    });
    if (soldier) for (const man of u.men) {
      add(man, parts.pack, gear, 0, 1.2, .3);
      for (const x of [-.15, 0, .15]) add(man, parts.pouch, gear, x, 1.02, -.23);
      for (const x of [-.29, .29]) add(man, parts.arm, set.cloth, x * .85, 1.2, -.16, 1.0);
      for (const leg of man.children) if (leg.isGroup) add(leg, parts.boot, dark, 0, -.76, -.05);
    } else if (u.f.includes('t') || u.f.includes('w')) {
      const h = u.key === 'buggy' ? 2 : u.key === 'tank' ? 3.5 : 3.2;
      for (const s of [-1, 1]) {
        add(u.body, parts.lamp, steel, s * .8, 1.25, -h + .5);
        add(u.body, parts.box, set.hull, s * 1.35, 1.65, .3);
        add(u.body, parts.pipe, dark, s * .7, 1.25, h - .1);
        add(u.body, parts.rail, steel, s * 1.18, 1.55, -.8, 0, Math.PI / 2);
      }
      add(u.body, parts.hatch, set.hull, -.5, 1.6, -h + 1.6);
      if (u.key !== 'truck') add(u.turret, parts.hatch, set.hull, .4, .75, .2);
    }
    merge(u);
    if (!u.side) {
      const ring = new T.Mesh(ringGeo, ringMat);
      ring.position.y = .25;
      const mark = new T.Sprite(sprite);
      mark.position.y = soldier ? 3.2 : 4.6;
      mark.scale.set(.028, .028, 1);
      u.g.add(ring, mark);
      u.marks = [ring, mark];
    }
  }
  function undress(u) {
    if (u.marks) u.g.remove(...u.marks);
  }

  // ---------- Сетка проходимости и A* ----------
  const CELL = 4, W = 750, H = 600, X0 = -1500, Z0 = -1200;
  const grid = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++)
    if (window.G && window.G(X0 + (i + .5) * CELL, Z0 + (j + .5) * CELL) < -2) grid[j * W + i] = 4;
  for (const [, p] of MAP.b) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - 2.5 - X0) / CELL)), i1 = Math.min(W - 1, Math.floor((Math.max(...xs) + 2.5 - X0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - 2.5 - Z0) / CELL)), j1 = Math.min(H - 1, Math.floor((Math.max(...zs) + 2.5 - Z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL;
      let inside = false, d = 1e9;
      for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
        const u = p[a], v = p[b], dx = v[0] - u[0], dz = v[1] - u[1];
        if ((u[1] > z) !== (v[1] > z) && x < dx * (z - u[1]) / dz + u[0]) inside = !inside;
        const t = Math.max(0, Math.min(1, ((x - u[0]) * dx + (z - u[1]) * dz) / (dx * dx + dz * dz || 1)));
        d = Math.min(d, Math.hypot(x - u[0] - dx * t, z - u[1] - dz * t));
      }
      if (inside) grid[j * W + i] |= 1;
      if (inside || d < 2.5) grid[j * W + i] |= 2;
    }
  }
  const col = x => Math.max(0, Math.min(W - 1, Math.floor((x - X0) / CELL)));
  const row = z => Math.max(0, Math.min(H - 1, Math.floor((z - Z0) / CELL)));
  const cell = (x, z) => grid[row(z) * W + col(x)];
  const blocked = (x, z) => cell(x, z) !== 0;
  const visible = (x0, z0, x1, z1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2);
    for (let k = 1; k <= n; k++) if (blocked(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n)) return false;
    return true;
  };
  const cost = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H);
  let stamp = 0, budget = 2;
  function path(start, goal) {
    stamp++;
    const open = [], gx = goal % W, gz = Math.floor(goal / W);
    const h = n => Math.hypot(n % W - gx, Math.floor(n / W) - gz);
    const push = (n, f) => {
      let i = open.length;
      while (i) { const p = (i - 1) >> 1; if (open[p][1] <= f) break; open[i] = open[p]; i = p; }
      open[i] = [n, f];
    };
    const pop = () => {
      const top = open[0], last = open.pop();
      let i = 0;
      while (open.length) {
        let c = i * 2 + 1;
        if (c >= open.length) break;
        if (c + 1 < open.length && open[c + 1][1] < open[c][1]) c++;
        if (open[c][1] >= last[1]) break;
        open[i] = open[c]; i = c;
      }
      if (open.length) open[i] = last;
      return top[0];
    };
    seen[start] = stamp; cost[start] = 0; from[start] = -1; push(start, h(start));
    let best = start;
    for (let count = 0; open.length && count < 12000; count++) {
      const n = pop();
      if (h(n) < h(best)) best = n;
      if (n === goal) break;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = n % W + dx, z = Math.floor(n / W) + dz, m = z * W + x;
        if ((!dx && !dz) || x < 0 || z < 0 || x >= W || z >= H || grid[m]) continue;
        const c = cost[n] + (dx && dz ? 1.414 : 1);
        if (seen[m] === stamp && cost[m] <= c) continue;
        seen[m] = stamp; cost[m] = c; from[m] = n; push(m, c + h(m) * 1.15);
      }
    }
    const out = [];
    for (let n = best; n >= 0; n = from[n]) out.push({x: X0 + (n % W + .5) * CELL, z: Z0 + (Math.floor(n / W) + .5) * CELL});
    return out.reverse();
  }
  function way(u) {
    const goal = u.goal;
    if (u.f.includes('h') || u.f.includes('p')) return goal;
    for (let r = 4; blocked(goal.x, goal.z) && r < 80; r += 4) for (let a = 0; a < 6.3; a += .5) {
      const x = goal.x + Math.cos(a) * r, z = goal.z + Math.sin(a) * r;
      if (!blocked(x, z)) { goal.x = x; goal.z = z; break; }
    }
    const p = u.pos;
    if (visible(p.x, p.z, goal.x, goal.z)) return goal;
    const old = u.route;
    if ((!old || Math.hypot(old.x - goal.x, old.z - goal.z) > 8 || !old.list.length) && budget > 0) {
      budget--;
      u.route = {x: goal.x, z: goal.z, list: path(row(p.z) * W + col(p.x), row(goal.z) * W + col(goal.x))};
    }
    const list = u.route?.list;
    if (!list?.length) return goal;
    while (list.length > 1 && (Math.hypot(list[0].x - p.x, list[0].z - p.z) < 2.5 || visible(p.x, p.z, list[1].x, list[1].z))) list.shift();
    if (Math.hypot(list[0].x - p.x, list[0].z - p.z) < 2) list.shift();
    return list[0] || goal;
  }

  // Распределение нагрузки и LOD
  let frame = 0;
  function tick(units, C) {
    budget = 2;
    if (frame++ % 15) return;
    for (const u of units) {
      const far = C.position.distanceTo(u.pos) > 320;
      for (const leg of u.legs) leg.visible = !far;
      for (const w of u.wheels) w.visible = !far;
    }
  }
  return {dress, undress, way, blocked, house: (x, z) => (cell(x, z) & 1) !== 0, tick};
}