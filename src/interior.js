import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function podezd({T, S, C, comp, me, drive}) {
  // ---------- Текстуры ----------
  const rnd = (a = 1, b = 0) => b + Math.random() * a;
  function mat(color, draw, glow = .2, more = {}) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    r(0, 0, 256, 256, color);
    draw?.(r, g);
    for (let i = 0; i < 2600 && !more.transparent; i++) r(rnd(256), rnd(256), 1.5, 1.5, i % 2 ? '#0000001a' : '#ffffff14');
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    const m = new T.MeshLambertMaterial({map, side: T.DoubleSide, vertexColors: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, ...more});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const damask = (ink) => (r, g) => {
    for (let x = 0; x < 256; x += 32) r(x, 0, 2, 256, '#ffffff30');
    g.fillStyle = ink;
    for (let y = 0; y <= 256; y += 64) for (let x = (y / 64 % 2) * 32; x <= 256; x += 64)
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.05) * 9, y + Math.sin(k * 1.05) * 12, 7, 3, k * 1.05, 0, 7); g.fill(); }
  };
  const grain = base => (r, g) => {
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = i % 3 ? '#2a140830' : '#ffd9a825'; g.lineWidth = rnd(2, .5); g.beginPath();
      const y = rnd(256); g.moveTo(0, y); g.bezierCurveTo(80, y + rnd(14, -7), 170, y + rnd(14, -7), 256, y); g.stroke();
    }
  };
  const parquet = r => {
    for (let y = 0; y < 256; y += 32) for (let x = -(y / 32 % 2) * 48; x < 256; x += 96) {
      r(x, y, 96, 32, `hsl(${rnd(8, 24)},45%,${rnd(14, 30)}%)`);
      for (let i = 0; i < 12; i++) r(x + rnd(60), y + rnd(30), rnd(36, 10), 1, '#1a0c0455');
      r(x, y, 96, 1.5, '#1a0c04aa'); r(x, y, 1.5, 32, '#1a0c04aa'); r(x, y + 2, 96, 1, '#ffffff22');
    }
  };
  const tiles = (r) => {
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) {
      r(x, y, 64, 64, `hsl(190,14%,${rnd(6, 80)}%)`);
      r(x + 3, y + 3, 58, 2, '#fff9'); r(x, y, 64, 2.5, '#7d8688'); r(x, y, 2.5, 64, '#7d8688');
    }
  };
  const weave = r => { for (let i = 0; i < 256; i += 4) { r(i, 0, 1.5, 256, '#0000002a'); r(0, i, 256, 1.5, '#ffffff1c'); } };
  const M = {
    paper: [mat('#cdbb8e', damask('#9c855455')), mat('#a9bca6', damask('#5f7a6255')), mat('#c6a99c', damask('#8f625855'))],
    cloth: [mat('#7c2f39', weave), mat('#3f604c', weave), mat('#3b4b70', weave)],
    floor: mat('#7a4c2a', parquet), tile: mat('#d5e0e2', tiles),
    stair: mat('#8f8c85', (r, g) => { for (let i = 0; i < 500; i++) r(rnd(256), rnd(256), rnd(5, 1), rnd(4, 1), i % 2 ? '#5a565040' : '#d8d4cc40'); }),
    paint: mat('#e4e0d4', r => { r(0, 150, 256, 106, '#4d7b68'); r(0, 147, 256, 5, '#2d4a3e'); for (let i = 0; i < 40; i++) r(rnd(256), rnd(50, 200), rnd(9, 2), rnd(6, 1), '#c9c4b470'); }),
    ceil: mat('#e9e7e0', r => { for (let i = 0; i < 30; i++) r(rnd(256), rnd(256), rnd(30, 6), 1, '#bdb8ac55'); }),
    wood: mat('#54321f', grain()), oak: mat('#a87544', grain()), white: mat('#e8e8e3', r => { r(0, 0, 256, 2, '#fff'); }),
    black: mat('#17181c', null, .05), metal: mat('#8a9197', r => { for (let y = 0; y < 256; y += 3) r(0, y, 256, 1, y % 2 ? '#fff2' : '#0002'); }),
    rug: mat('#8d1f24', (r, g) => {
      for (const [k, col] of [[8, '#e2bd68'], [20, '#1f2a48'], [34, '#e2bd68'], [40, '#8d1f24']]) r(k, k, 256 - 2 * k, 256 - 2 * k, col);
      g.fillStyle = '#e2bd68';
      for (let i = 0; i < 40; i++) { const a = i * .785, d = 18 + (i >> 3) * 16; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 9, 4, a, 0, 7); g.fill(); }
    }),
    door: mat('#6b3a25', (r, g) => { grain()(r, g); for (const [y, h] of [[18, 96], [134, 104]]) { r(34, y, 188, h, '#0004'); r(40, y + 6, 176, h - 12, '#ffffff12'); r(40, y + 6, 176, 3, '#fff4'); } r(196, 122, 30, 9, '#d8c27a'); }),
    books: mat('#3a2416', r => { for (let y = 4; y < 256; y += 64) { for (let x = 4; x < 246;) { const w = rnd(13, 6), h = rnd(16, 40); r(x, y + 58 - h, w, h, `hsl(${rnd(360)},40%,${rnd(25, 25)}%)`); r(x + 1, y + 66 - h, w - 2, 3, '#e8d9a0'); x += w + 1; } r(0, y + 58, 256, 6, '#6a4327'); } }),
    sky: mat('#8fb4d6', (r, g) => {
      const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#6f97c4'); f.addColorStop(1, '#dbe7f2'); r(0, 0, 256, 256, f);
      for (let x = 0; x < 256; x += 40) r(x, rnd(50, 140), 34, 120, `hsl(30,8%,${rnd(20, 45)}%)`);
      r(0, 222, 256, 34, '#eef3fa'); r(125, 0, 6, 256, '#eee'); r(128, 70, 128, 5, '#eee');
    }, .6),
    lamp: mat('#ffe9b0', null, 1),
    shadow: mat('#0000', (r, g) => { const f = g.createRadialGradient(128, 128, 30, 128, 128, 128); f.addColorStop(0, '#000a'); f.addColorStop(1, '#0000'); r(0, 0, 256, 256, f); }, 0, {transparent: true, depthWrite: false})
  };
  const FIT = new Set([M.rug, M.door, M.books, M.sky, M.shadow]);

  // ---------- Дома ----------
  const houses = MAP.b.map(([h, p, , type], index) => {
    let best = 0, ux = 1, uz = 0;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > best) { best = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; }
    });
    const pts = p.map(q => [q[0] * ux + q[1] * uz, -q[0] * uz + q[1] * ux]);
    const xs = pts.map(q => q[0]), zs = pts.map(q => q[1]);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    return {h, type, index, ux, uz, x: mx * ux - mz * uz, z: mx * uz + mz * ux, w: Math.max(...xs) - Math.min(...xs),
      d: Math.max(...zs) - Math.min(...zs), poly: pts.map(q => [q[0] - mx, q[1] - mz]), hits: [], built: null};
  });
  const within = (poly, x, z) => poly.reduce((c, a, i) => {
    const b = poly[(i + 1) % poly.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  function clip(poly, x0, x1, z0, z1) {
    let out = poly;
    for (const [axis, v, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
      const src = out;
      out = [];
      src.forEach((a, i) => {
        const b = src[(i + 1) % src.length], ina = (a[axis] - v) * sign >= 0, inb = (b[axis] - v) * sign >= 0;
        if (ina) out.push(a);
        if (ina !== inb) { const t = (v - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      });
    }
    return out;
  }
  const spans = (poly, axis, v) => { // отрезки линии внутри дома
    const hit = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      if ((a[axis] > v) !== (b[axis] > v)) hit.push(a[1 - axis] + (b[1 - axis] - a[1 - axis]) * (v - a[axis]) / (b[axis] - a[axis]));
    });
    hit.sort((a, b) => a - b);
    return hit.flatMap((q, i) => i % 2 ? [] : [[q, hit[i + 1]]]);
  };

  // ---------- Сборка ----------
  const cache = new Map(), matrix = new T.Matrix4(), quat = new T.Quaternion(), euler = new T.Euler(), pos = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  function base(g, w, h, d) {
    const key = g + [w, h, d].map(v => v.toFixed(2));
    if (!cache.has(key)) {
      let geo = g === 'cyl' ? new T.CylinderGeometry(w / 2, w / 2, h, 14) : g === 'bowl' ? new T.CylinderGeometry(w / 2, w * .32, h, 16)
        : g === 'ring' ? new T.TorusGeometry(w * .4, w * .09, 8, 18) : w > .18 && d > .18 && h > .05 && Math.max(w, h, d) < 3.2
        ? new RoundedBoxGeometry(w, h, d, 2, Math.min(.07, w / 4, h / 3, d / 4)) : new T.BoxGeometry(w, h, d);
      if (geo.index) geo = geo.toNonIndexed();
      cache.set(key, geo);
    }
    return cache.get(key);
  }
  function plan(o) {
    const parts = [], floors = Math.min(o.w * o.d > 900 ? 3 : 9, Math.max(1, Math.round(o.h / 3))), fh = o.h / Math.max(1, Math.round(o.h / 3));
    const count = Math.max(1, Math.round(o.w / 4.5)), size = o.w / count, hd = o.d / 2;
    const stairs = i => !o.type && floors > 1 && o.d >= 9 && size >= 3.2 && i % 3 === Math.min(1, count - 1);
    const shade = (y, f) => .72 + .28 * Math.min(1, Math.max(0, Math.min(y - f * fh, (f + 1) * fh - y)) / .8);
    function box(m, x, y, z, w, h, d, kind = 'deco', g = 'box', a = 0, rx = 0) {
      if (kind !== 'skin' && !within(o.poly, x, z)) return;
      const geo = base(g, w, h, d).clone();
      geo.applyMatrix4(matrix.compose(pos.set(x, y, z), quat.setFromEuler(euler.set(rx, a, 0)), one));
      const p = geo.attributes.position.array, n = geo.attributes.normal.array, uv = geo.attributes.uv.array;
      const col = new Float32Array(p.length);
      for (let i = 0; i < p.length / 3; i++) {
        const j = i * 3, ax = Math.abs(n[j]), ay = Math.abs(n[j + 1]), az = Math.abs(n[j + 2]);
        if (!FIT.has(m)) { uv[i * 2] = (ax > ay && ax > az ? p[j + 2] : p[j]) / 1.4; uv[i * 2 + 1] = (ay >= ax && ay >= az ? p[j + 2] : p[j + 1]) / 1.4; }
        col.fill(ay > .7 && n[j + 1] > 0 ? 1 : ay > .7 ? .6 : ax > az ? .84 : .94, j, j + 3);
      }
      const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
      parts.push({m, p, n, uv, col, x, y, z, w: w * c + d * s, h, d: d * c + w * s, kind, alive: true});
      geo.dispose();
    }
    // плоскость из треугольников с точными UV и тенью в углах
    function surface(m, tris, normal, kind) {
      const p = [], n = [], uv = [], col = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (const t of tris) {
        const [a, b, c] = t;
        const cross = [(b[1]-a[1])*(c[2]-a[2]) - (b[2]-a[2])*(c[1]-a[1]), (b[2]-a[2])*(c[0]-a[0]) - (b[0]-a[0])*(c[2]-a[2]), (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])];
        if (cross[0] * normal[0] + cross[1] * normal[1] + cross[2] * normal[2] < 0) { t[1] = c; t[2] = b; }
        for (const v of t) {
          p.push(v[0], v[1], v[2]); n.push(...normal); uv.push(v[3], v[4]); col.push(v[5], v[5], v[5]);
          for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
        }
      }
      parts.push({m, p, n, uv, col, x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2,
        w: Math.max(.12, hi[0] - lo[0]), h: Math.max(.12, hi[1] - lo[1]), d: Math.max(.12, hi[2] - lo[2]), kind, alive: true});
    }
    function wall(m, a, b, y0, y1, f, normal, kind = '') {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < .03 || y1 - y0 < .03) return;
      const ys = [y0, ...[f * fh + .8, (f + 1) * fh - .8].filter(y => y > y0 && y < y1), y1], nx = Math.ceil(l / 1.3);
      const v = y => (y - f * fh) / (m === M.paint ? fh : 1.4);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ys.length - 1; j++) {
        const at = (k, y) => { const t = k / nx; return [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, l * t / 1.4, v(y), shade(y, f)]; };
        const A = at(i, ys[j]), B = at(i + 1, ys[j]), c = at(i + 1, ys[j + 1]), D = at(i, ys[j + 1]);
        surface(m, [[A, B, c], [A, c, D]], normal, kind);
      }
    }
    // полы и потолки точно по контуру дома
    function slab(m, x0, x1, z0, z1, y, up) {
      const poly = clip(o.poly, x0, x1, z0, z1);
      if (poly.length < 3) return;
      const faces = T.ShapeUtils.triangulateShape(poly.map(q => new T.Vector2(q[0], q[1])), []);
      const tris = faces.map(face => face.map(i => [poly[i][0], y, poly[i][1], poly[i][0] / 1.4, poly[i][1] / 1.4, 1]));
      if (tris.length) surface(m, tris, [0, up ? 1 : -1, 0], up ? 'floor' : 'deco');
    }
    for (let f = 0; f < floors; f++) {
      const y = f * fh, top = y + fh - .02;
      for (let i = 0; i < count; i++) {
        const x0 = -o.w / 2 + i * size, well = stairs(i), seed = o.index + i * 5 + f * 3;
        const back = (i + f) % 3;
        const zs = [-hd, ...(well ? [-2.75, 2.75] : [0]), hd].sort((a, b) => a - b);
        for (let k = 0; k < zs.length - 1; k++) {
          const hole = well && zs[k] < 2.7 && zs[k + 1] > -2.7, stepsZ = Math.ceil((zs[k + 1] - zs[k]) / 1.6), stepsX = Math.ceil(size / 1.6);
          for (let a = 0; a < stepsX; a++) for (let b = 0; b < stepsZ; b++) {
            const xa = x0 + a * size / stepsX, za = zs[k] + b * (zs[k + 1] - zs[k]) / stepsZ;
            const xb = xa + size / stepsX, zb = za + (zs[k + 1] - zs[k]) / stepsZ;
            const m = o.type === 'school' ? M.floor : o.type || (!well && za < -.01 && back !== 1) ? M.tile : well ? M.stair : M.floor;
            if (!hole || !f) slab(m, xa, xb, za, zb, y + .08, true);
            if (!hole || f === floors - 1) slab(M.ceil, xa, xb, za, zb, top, false);
          }
        }
      }
    }
    if (o.type && window.placePlan) {
      window.placePlan(o, (m, x, y, z, w, h, d, kind, g, a) => { if (kind !== 'floor') box(m, x, y, z, w, h, d, kind, g, a); }, M, {floors, fh, hd});
      return parts;
    }
    // внутренняя сторона наружных стен с окнами
    const original = MAP.b[o.index][1];
    o.poly.forEach((a, j) => {
      const b = o.poly[(j + 1) % o.poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < .3) return;
      const tx = dx / l, tz = dz / l;
      let nx = -tz, nz = tx;
      if (!within(o.poly, a[0] + dx / 2 + nx * .2, a[1] + dz / 2 + nz * .2)) { nx = -nx; nz = -nz; }
      const at = (d, off = .09) => [a[0] + tx * d + nx * off, a[1] + tz * d + nz * off], angle = Math.atan2(-dz, dx);
      const u = Math.max(1, Math.round(l / 3.2)), cell = l / u, normal = [nx, 0, nz];
      for (let f = 0; f < floors; f++) for (let i = 0; i < u; i++) {
        const y = f * fh, m = M.paper[(o.index + j + f) % 3], d0 = i * cell, d1 = d0 + cell;
        const s0 = i ? d0 : -.09, s1 = i === u - 1 ? l + .09 : d1;
        if (!f && window.isDoor(original, j, o.h, i)) continue;
        if (cell < 1.5) { wall(m, at(s0), at(s1), y, y + fh, f, normal, 'skin'); continue; }
        const mid = d0 + cell / 2, ww = cell * .26, w0 = y + fh * .22, w1 = y + fh * .73;
        wall(m, at(s0), at(mid - ww), y, y + fh, f, normal, 'skin');
        wall(m, at(mid + ww), at(s1), y, y + fh, f, normal, 'skin');
        wall(m, at(mid - ww), at(mid + ww), y, w0, f, normal, 'skin');
        wall(m, at(mid - ww), at(mid + ww), w1, y + fh, f, normal, 'skin');
        const pane = [at(mid - ww, .04), at(mid + ww, .04)];
        const V = (q, py, pu, pv) => [q[0], py, q[1], pu, pv, 1];
        surface(M.sky, [[V(pane[0], w0, 0, 0), V(pane[1], w0, 1, 0), V(pane[1], w1, 1, 1)], [V(pane[0], w0, 0, 0), V(pane[1], w1, 1, 1), V(pane[0], w1, 0, 1)]], normal, 'skin');
        const piece = (pm, d, off, py, w, h, t, kind = 'skin') => { const q = at(d, off); box(pm, q[0], py, q[1], w, h, t, kind, 'box', angle); };
        piece(M.white, mid, .14, w0, ww * 2 + .2, .07, .18);
        piece(M.white, mid, .11, w1, ww * 2 + .1, .06, .07);
        for (const s of [-1, 1]) piece(M.white, mid + s * ww, .11, (w0 + w1) / 2, .06, w1 - w0, .07);
        for (let k = 0; k < 8; k++) piece(M.white, mid - .45 + k * .13, .16, y + .42, .08, .45, .09); // батарея
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) piece(M.cloth[(o.index + f) % 3], mid + s * (ww + .06 + k * .075), .2 + (k % 2) * .05, y + fh * .5, .09, fh * .72, .04);
        piece(M.wood, mid, .22, w1 + .12, ww * 2 + .8, .04, .04);
      }
    });
    // перегородки, мебель
    const doorZ = Math.min(3.6, hd - .9);
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      for (let i = 0; i < count; i++) {
        const x0 = -o.w / 2 + i * size, cx = x0 + size / 2, well = stairs(i), seed = o.index + i * 5 + f * 3;
        const paper = M.paper[seed % 3], sofa = M.cloth[(seed >> 1) % 3], back = (i + f) % 3;
        const two = (m, line, from, to, gap) => { // стена толщиной 14 см с проёмом
          for (const side of [-.07, .07]) {
            const P = t => line(t, side), nr = line(0, Math.sign(side)), n0 = line(0, 0), normal = [nr[0] - n0[0], 0, nr[1] - n0[1]];
            if (gap === null || gap + .55 < from || gap - .55 > to) { wall(m, P(from), P(to), y, y + fh, f, normal); continue; }
            wall(m, P(from), P(Math.max(from, gap - .55)), y, y + fh, f, normal);
            wall(m, P(Math.min(to, gap + .55)), P(to), y, y + fh, f, normal);
            wall(m, P(Math.max(from, gap - .55)), P(Math.min(to, gap + .55)), y + 2.15, y + fh, f, normal);
          }
        };
        if (i) {
          for (const [a, b] of spans(o.poly, 0, x0)) two(well || stairs(i - 1) ? M.paint : paper, (t, s) => [x0 + s, t], a + .08, b - .08, doorZ);
          for (const s of [-.6, .6]) box(M.wood, x0, y + 1.1, doorZ + s, .2, 2.2, .1, '');
          box(M.wood, x0, y + 2.2, doorZ, .2, .1, 1.3);
          box(M.door, x0 + .56, y + 1.12, doorZ + .62, 1.02, 2.1, .06);
        }
        const item = (m, x, h, z, w, t, d, kind = 'deco', g = 'box', rx = 0) => box(m, cx + x, y + h, z, w, t, d, kind, g, 0, rx);
        const fits = (x, z, w, d) => [-1, 1].every(a => [-1, 1].every(b => within(o.poly, cx + x + a * (w / 2 + .15), z + b * (d / 2 + .15))));
        const shadow = (x, z, w, d) => item(M.shadow, x, .095, z, w * 1.35, .004, d * 1.35);
        const lamp = z => { item(M.metal, 0, fh - .22, z, .025, .4, .025, 'deco', 'cyl'); item(M.lamp, 0, fh - .5, z, .5, .2, .5, 'deco', 'bowl'); };
        if (well) {
          if (f < floors - 1) {
            box(M.stair, cx, y + fh / 2 - .02, (-2.75 - hd) / 2, size - .1, .18, hd - 2.75, 'floor');
            for (let s = 0; s < 10; s++) {
              const low = y + .08 + (s + 1) * fh / 20, z = 2.475 - s * .55;
              box(M.stair, cx - .75, low - .09, z, 1.4, .18, .57, 'floor');
              box(M.stair, cx + .75, low + fh / 2 - .09, -z, 1.4, .18, .57, 'floor');
              box(M.metal, cx - .06, low + .48, z, .03, .96, .03, 'deco', 'cyl');
              box(M.wood, cx - .06, low + .98, z, .08, .06, .57);
            }
          }
          lamp(hd - 1);
          item(M.metal, -size / 2 + .16, 1.5, 3.4, .14, .8, .6);
          if (!f) for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) item(M.paint, size / 2 - .18, .9 + b * .25, 3.1 + a * .32, .14, .22, .29);
          item(M.door, 0, 1.12, hd - .18, 1, 2.1, .08);
          continue;
        }
        if (hd < 2 || size < 3) continue;
        for (const [a, b] of spans(o.poly, 1, 0)) {
          const from = Math.max(a + .08, x0), to = Math.min(b - .08, x0 + size);
          if (to > from) two(paper, (t, s) => [t, s], from, to, cx + size * .25);
        }
        const L = -size / 2, R = size / 2;
        lamp(hd / 2); lamp(-hd / 2);
        // гостиная: диван, столик, тумба с телевизором, шкаф, стеллаж
        if (fits(-.4, .65, 2.2, .9)) {
          shadow(-.4, .65, 2.2, .95);
          item(sofa, -.4, .3, .65, 2.1, .3, .88, '');
          for (const a of [-.86, .06]) { item(sofa, a, .52, .7, .88, .18, .74); item(sofa, a, .82, .34, .86, .5, .24); }
          for (const a of [-1.56, .76]) item(sofa, a, .5, .65, .24, .56, .92);
          for (const a of [-1.5, .7]) for (const b of [.3, 1]) item(M.wood, a, .12, b, .06, .12, .06, 'deco', 'cyl');
        }
        const tz = Math.min(1.9, hd - 1.2);
        if (tz > 1.4) {
          item(M.rug, -.4, .092, tz - .1, 2.5, .008, 1.9); shadow(-.4, tz, 1.1, .6);
          item(M.oak, -.4, .48, tz, 1.1, .06, .6, '');
          for (const a of [-.87, .07]) for (const b of [-.22, .22]) item(M.wood, a, .26, tz + b, .07, .42, .07, 'deco', 'cyl');
          item(M.white, -.2, .57, tz, .11, .12, .11, 'deco', 'cyl');
        }
        if (fits(-.4, hd - .55, 1.9, .5)) {
          shadow(-.4, hd - .55, 1.9, .55);
          item(M.wood, -.4, .36, hd - .55, 1.8, .48, .46, '');
          for (const a of [-.85, .05]) { item(M.door, a, .36, hd - .79, .84, .4, .02); }
          item(M.black, -.4, 1.08, hd - .52, 1.2, .7, .06); item(M.metal, -.4, .66, hd - .52, .4, .14, .2);
        }
        if (fits(R - .45, hd - 1.5, .6, 1.6)) {
          shadow(R - .45, hd - 1.5, .6, 1.6);
          item(M.wood, R - .45, 1.15, hd - 1.5, .58, 2.15, 1.6, '');
          for (const b of [-.4, .4]) { item(M.door, R - .75, 1.15, hd - 1.5 + b, .02, 2, .76); item(M.metal, R - .78, 1.15, hd - 1.5 + b * .15, .03, .2, .03); }
        }
        if (fits(L + .3, hd - 1.5, .4, 1.2)) {
          item(M.wood, L + .3, 1, hd - 1.5, .36, 1.9, 1.2, '');
          item(M.books, L + .49, 1, hd - 1.5, .02, 1.75, 1.08);
        }
        item(M.books, .9, 1.75, .09, .55, .42, .03); item(M.sky, -1.5, 1.75, .09, .5, .38, .03);
        if (back === 1) { // спальня
          if (fits(L + 1.1, -hd + 1.4, 1.6, 2.1)) {
            shadow(L + 1.1, -hd + 1.4, 1.6, 2.1);
            item(M.wood, L + 1.1, .28, -hd + 1.4, 1.6, .32, 2.1, ''); item(M.white, L + 1.1, .55, -hd + 1.4, 1.52, .24, 2);
            item(sofa, L + 1.1, .68, -hd + 1.7, 1.58, .12, 1.4);
            for (const a of [-.36, .36]) item(M.white, L + 1.1 + a, .73, -hd + .6, .6, .18, .38);
            item(M.wood, L + 1.1, .8, -hd + .3, 1.65, 1, .1);
          }
          if (fits(R - .6, -hd + 1.2, .6, 1.4)) { item(M.oak, R - .6, 1.15, -hd + 1.2, .6, 2.15, 1.4, ''); item(M.sky, R - .91, 1.2, -hd + 1.2, .02, 1.7, .6); }
        } else if (back === 0) { // кухня
          if (fits(L + .55, -hd + .65, .7, .65)) {
            shadow(L + .55, -hd + .65, .7, .65);
            item(M.white, L + .55, 1.05, -hd + .65, .68, 1.95, .64, ''); item(M.metal, L + .8, 1.45, -hd + .99, .04, .55, .04, 'deco', 'cyl');
            item(M.black, L + .55, 1.42, -hd + .975, .66, .012, .005);
          }
          for (let k = 0; k < 3; k++) {
            const x = L + 1.32 + k * .65;
            if (!fits(x, -hd + .6, .62, .6)) continue;
            item(M.oak, x, .5, -hd + .6, .64, .8, .6, ''); item(M.door, x, .5, -hd + .91, .58, .72, .02);
            item(M.stair, x, .93, -hd + .61, .66, .07, .64); item(M.tile, x, 1.35, -hd + .3, .66, .76, .02);
            item(M.oak, x, 2.08, -hd + .46, .63, .66, .34); item(M.door, x, 2.08, -hd + .64, .57, .6, .02);
            if (k === 0) {
              for (const a of [-.14, .14]) for (const b of [-.12, .14]) item(M.black, x + a, .98, -hd + .6 + b, .17, .025, .17, 'deco', 'cyl');
              item(M.metal, x + .14, 1.08, -hd + .74, .2, .16, .2, 'deco', 'cyl'); item(M.black, x, .45, -hd + .925, .46, .36, .01);
            }
            if (k === 1) { item(M.metal, x, .975, -hd + .62, .46, .02, .46, 'deco', 'cyl'); item(M.metal, x, 1.14, -hd + .42, .035, .3, .035, 'deco', 'cyl'); item(M.metal, x, 1.29, -hd + .52, .035, .035, .2); }
          }
          if (fits(.5, -1.25, 1.6, .9)) {
            shadow(.5, -1.25, 1.3, .9);
            item(M.oak, .5, .8, -1.25, 1.15, .06, .8, '');
            for (const a of [0, 1]) for (const b of [-1.55, -.95]) item(M.wood, a, .43, b, .07, .7, .07, 'deco', 'cyl');
            for (const a of [-.35, 1.35]) {
              item(sofa, a, .52, -1.25, .42, .07, .42); item(M.wood, a + (a < 0 ? -.2 : .2), .84, -1.25, .06, .56, .4);
              for (const p of [-.17, .17]) for (const q of [-.17, .17]) item(M.wood, a + p, .3, -1.25 + q, .045, .44, .045, 'deco', 'cyl');
            }
          }
        } else { // ванная
          if (fits(L + 1.1, -hd + .7, 1.7, .8)) {
            shadow(L + 1.1, -hd + .7, 1.7, .8);
            for (const s of [-.34, .34]) item(M.white, L + 1.1, .45, -hd + .7 + s, 1.72, .56, .2, '');
            for (const s of [-.76, .76]) item(M.white, L + 1.1 + s, .45, -hd + .7, .2, .56, .6);
            item(M.white, L + 1.1, .24, -hd + .7, 1.4, .1, .55);
            item(M.metal, L + .45, .95, -hd + .38, .04, .5, .04, 'deco', 'cyl');
          }
          item(M.tile, L + 1.1, 1.3, -hd + .24, 1.9, 1.9, .03);
          if (fits(L + 2.45, -hd + .55, .6, .5)) {
            item(M.white, L + 2.45, .86, -hd + .55, .6, .18, .48, 'deco', 'bowl'); item(M.white, L + 2.45, .43, -hd + .45, .17, .7, .17, 'deco', 'cyl');
            item(M.sky, L + 2.45, 1.6, -hd + .27, .52, .7, .03); item(M.metal, L + 2.45, 1.04, -hd + .4, .035, .18, .035, 'deco', 'cyl');
          }
          if (fits(R - .6, -hd + .8, .5, .7)) {
            item(M.white, R - .6, .3, -hd + .9, .42, .42, .5, '', 'bowl'); item(M.white, R - .6, .54, -hd + .9, .46, .46, .3, 'deco', 'ring', Math.PI / 2);
            item(M.white, R - .6, .82, -hd + .45, .5, .42, .2);
          }
          if (fits(R - .55, -1.2, .65, .65)) {
            item(M.white, R - .55, .52, -1.2, .64, .86, .62, ''); item(M.metal, R - .88, .5, -1.2, .02, .4, .4); item(M.black, R - .9, .5, -1.2, .02, .28, .28);
          }
        }
      }
    }
    return parts;
  }

  // ---------- Загрузка и разрушение ----------
  const meshes = window.extraMeshes = [];
  function rebuild(built, m) {
    const list = built.parts.filter(q => q.alive && q.m === m), total = list.reduce((s, q) => s + q.p.length / 3, 0);
    const p = new Float32Array(total * 3), n = new Float32Array(total * 3), col = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let at = 0;
    for (const q of list) { p.set(q.p, at * 3); n.set(q.n, at * 3); col.set(q.col, at * 3); uv.set(q.uv, at * 2); at += q.p.length / 3; }
    const geo = new T.BufferGeometry();
    for (const [name, data, k] of [['position', p, 3], ['normal', n, 3], ['color', col, 3], ['uv', uv, 2]]) geo.setAttribute(name, new T.BufferAttribute(data, k));
    geo.computeBoundingSphere();
    let mesh = built.map.get(m);
    if (!mesh) { built.map.set(m, mesh = new T.Mesh(geo, m)); built.group.add(mesh); meshes.push(mesh); }
    else { mesh.geometry.dispose(); mesh.geometry = geo; }
  }
  const local = {x: 0, y: 0, z: 0};
  function toLocal(o, p, pad = 0) {
    const dx = p.x - o.x, dz = p.z - o.z;
    local.x = dx * o.ux + dz * o.uz;
    local.z = -dx * o.uz + dz * o.ux;
    local.y = p.y;
    return Math.abs(local.x) < o.w / 2 + pad && Math.abs(local.z) < o.d / 2 + pad && p.y < o.h + pad;
  }
  function damage(o, hit) {
    toLocal(o, hit);
    const dirty = new Set();
    for (const q of o.built.parts) {
      if (!q.alive || (q.kind === 'floor' && q.y < .3)) continue;
      if (Math.hypot(Math.max(0, Math.abs(local.x - q.x) - q.w / 2), Math.max(0, Math.abs(local.y - q.y) - q.h / 2),
        Math.max(0, Math.abs(local.z - q.z) - q.d / 2)) < hit.r * .8) { q.alive = false; dirty.add(q.m); }
    }
    for (const m of dirty) rebuild(o.built, m);
  }
  function build(o) {
    const built = o.built = {group: new T.Group(), parts: plan(o), map: new Map()};
    built.group.position.set(o.x, 0, o.z);
    built.group.rotation.y = Math.atan2(-o.uz, o.ux);
    for (const m of new Set(built.parts.map(q => q.m))) rebuild(built, m);
    S.add(built.group);
    built.group.updateMatrixWorld(true);
    for (const hit of o.hits) damage(o, hit);
  }
  function unload(o) {
    S.remove(o.built.group);
    for (const mesh of o.built.map.values()) { meshes.splice(meshes.indexOf(mesh), 1); mesh.geometry.dispose(); }
    o.built = null;
  }
  window.isDoor = (p, j, h, i) => {
    const len = k => Math.hypot(p[(k + 1) % p.length][0] - p[k][0], p[(k + 1) % p.length][1] - p[k][1]);
    const l = len(j);
    if (h >= 9 && p.some((q, k) => len(k) > 14)) return l > 14 && i % 5 === 2;
    return i === Math.max(1, Math.round(l / 3.2)) >> 1 && p.every((q, k) => len(k) <= l);
  };
  const damaged = new Set();
  let active = [], queue = [], frame = 0;
  window.holed = (x, z, feet) => [.5, 1.3].every(h => [...damaged].some(o => o.hits.some(q => Math.hypot(q.x - x, q.y - feet - h, q.z - z) < q.r + .15)));
  window.podBlast = (at, r) => {
    for (const o of houses) {
      if (!toLocal(o, at, r)) continue;
      const hit = {x: at.x, y: at.y, z: at.z, r};
      o.hits.push(hit);
      if (o.hits.length > 60) o.hits.shift();
      damaged.add(o);
      if (o.built) damage(o, hit);
    }
    frame = 0;
  };
  const solid = q => q.alive && (q.kind === '' || q.kind === 'floor');
  window.solid = p => active.some(o => o.built && toLocal(o, p) && o.built.parts.some(q => solid(q) &&
    Math.abs(local.x - q.x) < q.w / 2 + .05 && Math.abs(local.y - q.y) < q.h / 2 + .05 && Math.abs(local.z - q.z) < q.d / 2 + .05));

  const far = o => Math.hypot(o.x - C.position.x, o.z - C.position.z) - o.w / 2;
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (frame++ % 20 === 0) {
      const next = houses.filter(o => (damaged.has(o) && far(o) < 100) || (o.type && far(o) < 45) || toLocal(o, me, .5))
        .sort((a, b) => far(a) - far(b)).slice(0, 4);
      for (const o of active) if (o.built && !next.includes(o)) unload(o);
      active = next;
      queue = next.filter(o => !o.built);
    }
    if (queue.length) build(queue.shift());
    let ground = 0;
    const o = !drive() && active.find(q => q.built && toLocal(q, me, .5));
    if (o) {
      const feet = me.alt || 0;
      for (const q of o.built.parts) {
        if (!solid(q)) continue;
        const dx = local.x - q.x, dz = local.z - q.z;
        if (q.kind === 'floor') {
          const top = q.y + q.h / 2 - .05;
          if (Math.abs(dx) <= q.w / 2 && Math.abs(dz) <= q.d / 2 && top <= feet + .5 && top > ground) ground = top;
          continue;
        }
        if (q.y - q.h / 2 > feet + 1.7 || q.y + q.h / 2 < feet + .4) continue;
        const ox = q.w / 2 + .22 - Math.abs(dx), oz = q.d / 2 + .22 - Math.abs(dz);
        if (ox <= 0 || oz <= 0) continue;
        if (ox < oz) local.x += Math.sign(dx || 1) * ox;
        else local.z += Math.sign(dz || 1) * oz;
      }
      const x = o.x + local.x * o.ux - local.z * o.uz, z = o.z + local.x * o.uz + local.z * o.ux;
      C.position.x += x - me.x;
      C.position.z += z - me.z;
      me.x = x;
      me.z = z;
    }
    me.floor = ground;
    render();
  };
}