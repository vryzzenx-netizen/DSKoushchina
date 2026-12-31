export function podezd({T, S, C, comp, me, drive}) {
  // ---------- Материалы (общие на все квартиры) ----------
  const mat = (color, draw, glow = .25) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    r(0, 0, 128, 128, color);
    for (let i = 0; i < 1400; i++) r(Math.random() * 128, Math.random() * 128, 1.5, 1.5, i % 2 ? '#0002' : '#fff2');
    draw?.(r);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new T.MeshLambertMaterial({map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow});
    m.userData = {photo: true, hd: true};
    return m;
  };
  const stripes = col => r => { for (let x = 0; x < 128; x += 16) { r(x, 0, 6, 128, col); r(x + 10, 0, 1, 128, col); } };
  const flowers = col => r => { for (let y = 8; y < 128; y += 24) for (let x = 8 + y % 48 / 2; x < 128; x += 24) { r(x - 4, y - 1, 9, 3, col); r(x - 1, y - 4, 3, 9, col); } };
  const planks = r => { for (let y = 0; y < 128; y += 16) { r(0, y, 128, 1, '#0009'); r((y * 5) % 128, y, 1, 16, '#0009'); r(0, y + 1, 128, 5, y % 32 ? '#fff1' : '#0001'); } };
  const tiles = r => { for (let i = 0; i < 128; i += 32) { r(i, 0, 2, 128, '#8a9296'); r(0, i, 128, 2, '#8a9296'); } };
  const M = {
    paper: [mat('#d4c49c', stripes('#a8905c55')), mat('#b9c7b0', flowers('#7d9472')), mat('#c9b3a8', flowers('#9a6e68'))],
    cloth: [mat('#7a2e38', stripes('#0002')), mat('#3f5c48', flowers('#fff1')), mat('#3d4a6a', stripes('#fff1'))],
    floor: mat('#8a5c36', planks), tile: mat('#d8e2e4', tiles), stair: mat('#8d8a84'), paint: mat('#4f7f6a', r => r(0, 0, 128, 40, '#e8e6dc')),
    wood: mat('#5b3824', planks), oak: mat('#a9784a', planks), white: mat('#e6e6e0'), black: mat('#141518', null, .1),
    metal: mat('#7d848a'), rug: mat('#8e1f22', r => { for (let i = 8; i < 56; i += 12) { r(i, i, 128 - 2 * i, 4, '#e0b860'); r(i, 124 - i, 128 - 2 * i, 4, '#e0b860'); r(i, i, 4, 128 - 2 * i, '#e0b860'); r(124 - i, i, 4, 128 - 2 * i, '#e0b860'); } }),
    lamp: mat('#fff2c8', null, 1), sky: mat('#a9c8e0', r => r(0, 90, 128, 38, '#e8eef5'), .7)
  };
  const GEO = {box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(.5, .5, 1, 14), bowl: new T.CylinderGeometry(.5, .32, 1, 16),
    ring: new T.TorusGeometry(.42, .09, 8, 18)};
  const M4 = new T.Matrix4(), zero = new T.Matrix4().makeScale(0, 0, 0), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), Z = new T.Vector3();

  const houses = MAP.b.map(([h, p]) => {
    let best = 0, ux = 1, uz = 0;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > best) { best = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; }
    });
    const pts = p.map(q => [q[0] * ux + q[1] * uz, -q[0] * uz + q[1] * ux]);
    const xs = pts.map(q => q[0]), zs = pts.map(q => q[1]);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    return {h, ux, uz, x: mx * ux - mz * uz, z: mx * uz + mz * ux, w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs),
      poly: pts.map(q => [q[0] - mx, q[1] - mz]), hits: [], built: null};
  });
  const local = {x: 0, y: 0, z: 0};
  function toLocal(o, p, pad = 0) {
    const dx = p.x - o.x, dz = p.z - o.z;
    local.x = dx * o.ux + dz * o.uz;
    local.z = -dx * o.uz + dz * o.ux;
    local.y = p.y;
    return Math.abs(local.x) < o.w / 2 + pad && Math.abs(local.z) < o.d / 2 + pad && p.y < o.h + pad;
  }
  const world = (o, x, z) => [o.x + x * o.ux - z * o.uz, o.z + x * o.uz + z * o.ux];
  function within(poly, x, z) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  const layout = o => {
    const floors = Math.min(9, Math.max(1, Math.round(o.h / 3))), count = Math.max(1, Math.round(o.w / 4.5)), size = o.w / count;
    return {floors, fh: o.h / floors, count, size, hd: o.d / 2, stairs: i => floors > 1 && o.d >= 9 && size >= 3.2 && i % 3 === Math.min(1, count - 1)};
  };

  // ---------- Планировка и мебель ----------
  function plan(o) {
    const parts = [], {floors, fh, count, size, hd, stairs} = layout(o);
    const box = (m, x, y, z, w, h, d, kind = '', g = 'box', a = 0, rx = 0) => {
      if (kind === 'skin' || within(o.poly, x, z)) parts.push({m, x, y, z, w, h, d, kind, g, a, rx, alive: true});
    };
    const cell = o.w * o.d > 1500 ? 4 : 2, doorZ = Math.min(3.6, hd - .8);
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      // внутренняя отделка наружных стен, окна и шторы
      o.poly.forEach((a, j) => {
        const b = o.poly[(j + 1) % o.poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
        if (l < 1) return;
        let nx = -dz / l, nz = dx / l;
        if (!within(o.poly, a[0] + dx / 2 + nx * .3, a[1] + dz / 2 + nz * .3)) { nx = -nx; nz = -nz; }
        const n = Math.ceil(l / 1.6), s = l / n, ang = Math.atan2(-dz, dx), paper = M.paper[(j + f) % 3];
        for (let k = 0; k < n; k++) {
          const t = (k + .5) / n, at = (m, off, h, w, ht, th, shift = 0) =>
            box(m, a[0] + dx * t + nx * off + dx / l * shift, y + h, a[1] + dz * t + nz * off + dz / l * shift, w, ht, th, 'skin', 'box', ang);
          at(paper, .08, fh / 2, s, fh, .03);
          if (k % 2 === 0 || s < 1.2) continue;
          at(M.white, .11, 1.55, 1.2, 1.4, .04); at(M.sky, .14, 1.55, 1.04, 1.24, .02); at(M.white, .16, 1.55, .06, 1.24, .02);
          at(M.white, .2, .83, 1.35, .07, .2); at(M.white, .18, .45, .9, .5, .1);
          for (const side of [-.68, .68]) at(M.cloth[(j + k) % 3], .2, 1.45, .22, 1.9, .07, side);
        }
      });
      for (let i = 0; i < count; i++) {
        const x0 = -o.w / 2 + i * size, cx = x0 + size / 2, well = stairs(i);
        const seed = Math.abs(Math.round(o.x * 7 + o.z * 13)) + i * 5 + f * 3;
        const wallM = M.paper[seed % 3], sofa = M.cloth[(seed >> 1) % 3], room = (i + f) % 3;
        if (!well || !f) {
          const nx = Math.ceil(size / cell), nz = Math.ceil(o.d / cell);
          for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
            const z = -hd + (b + .5) * o.d / nz;
            box(well ? M.stair : z < 0 && room !== 1 ? M.tile : M.floor, x0 + (a + .5) * size / nx, y + .02, z, size / nx, .12, o.d / nz, 'floor');
          }
        }
        if (i) {
          const n = Math.ceil(o.d - .6), m = well || stairs(i - 1) ? M.paint : wallM;
          for (let k = 0; k < n; k++) {
            const d = (o.d - .6) / n, z = -hd + .3 + (k + .5) * d;
            if (Math.abs(z - doorZ) > .75) box(m, x0, y + 1.05, z, .14, 2.1, d);
            box(m, x0, y + (fh + 2.1) / 2, z, .14, fh - 2.1, d);
          }
          for (const s of [-.78, .78]) box(M.wood, x0, y + 1.08, doorZ + s, .2, 2.16, .08, 'deco');
          box(M.wood, x0 + .6, y + 1.05, doorZ + .72, 1.15, 2.1, .06, 'deco');
          box(M.metal, x0 + 1.05, y + 1.05, doorZ + .66, .14, .04, .06, 'deco');
        }
        const item = (m, x, h, z, w, t, d, kind = 'deco', g = 'box', rx = 0) => box(m, cx + x, y + h, z, w, t, d, kind, g, 0, rx);
        const lamp = z => { item(M.metal, 0, fh - .25, z, .03, .4, .03); item(M.lamp, 0, fh - .5, z, .5, .18, .5, 'deco', 'bowl'); };
        if (well) {
          box(M.stair, cx, y + .02, (2.75 + hd) / 2, size, .12, hd - 2.75, 'floor');
          if (f < floors - 1) {
            box(M.stair, cx, y + fh / 2 - .06, (-2.75 - hd) / 2, size, .12, hd - 2.75, 'floor');
            for (let s = 0; s < 10; s++) {
              const low = y + (s + 1) * fh / 20, z = 2.475 - s * .55;
              box(M.stair, cx - .75, low - .08, z, 1.4, .16, .57, 'floor');
              box(M.stair, cx + .75, low + fh / 2 - .08, -z, 1.4, .16, .57, 'floor');
              box(M.metal, cx - .05, low + .48, z, .04, .96, .04, 'deco');
              box(M.wood, cx - .05, low + .98, z, .08, .06, .57, 'deco');
            }
          }
          lamp(hd - 1);
          item(M.metal, -size / 2 + .12, 1.5, 3.4, .1, .8, .6); // электрощиток
          item(M.black, -size / 2 + .18, 1.6, 3.4, .02, .2, .35);
          if (!f) for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) item(M.paint, size / 2 - .14, .9 + b * .25, 3.1 + a * .32, .12, .22, .29);
          if (floors > 5) { // лифт
            for (const s of [-.28, .28]) item(M.metal, s, 1.1, hd - .25, .54, 2.2, .06);
            item(M.black, .75, 1.2, hd - .28, .12, .2, .03);
          }
          continue;
        }
        const n = Math.ceil(size);
        for (let k = 0; k < n; k++) {
          const x = x0 + (k + .5) * size / n;
          if (Math.abs(x - cx - size * .25) > .7) box(wallM, x, y + 1.05, 0, size / n, 2.1, .12);
          box(wallM, x, y + (fh + 2.1) / 2, 0, size / n, fh - 2.1, .12);
        }
        if (hd < 2 || size < 3) continue;
        const L = -size / 2, R = size / 2;
        lamp(hd / 2); lamp(-hd / 2);
        // гостиная
        item(sofa, -.4, .28, .55, 2, .4, .85, ''); item(sofa, -.4, .72, .22, 2, .55, .22);
        for (const a of [-1.45, .65]) item(sofa, a, .5, .55, .18, .55, .9);
        for (const a of [-.85, .05]) item(wallM, a, .72, .42, .5, .4, .16);
        item(M.rug, -.4, 1.55, .09, 2.3, 1.4, .03);
        item(M.wood, -.4, .28, hd - .65, 1.8, .5, .45, ''); item(M.black, -.4, .98, hd - .6, 1.15, .7, .07); item(M.metal, -.4, .57, hd - .6, .3, .1, .2);
        item(M.rug, -.4, .09, Math.min(1.8, hd - 1.2), 2.3, .02, 1.6);
        item(M.oak, -.4, .42, Math.min(1.7, hd - 1.3), 1, .06, .55); item(M.wood, -.4, .2, Math.min(1.7, hd - 1.3), .12, .4, .12);
        item(M.wood, R - .4, 1.1, hd - 1.4, .55, 2.2, 1.6, ''); item(M.black, R - .69, 1.1, hd - 1.4, .02, 2, .02);
        for (let k = 0; k < 4; k++) item(M.cloth[k % 3], R - .69, 1.6, hd - 2 + k * .12, .02, .28, .08);
        if (room === 1) { // спальня
          item(M.wood, L + .95, .25, -hd + 1.35, 1.5, .4, 2.1, ''); item(M.white, L + .95, .55, -hd + 1.35, 1.42, .22, 2);
          item(sofa, L + .95, .69, -hd + 1.7, 1.46, .1, 1.35); item(M.white, L + .95, .74, -hd + .6, .9, .16, .4);
          item(M.wood, L + .95, .75, -hd + .28, 1.55, .9, .08);
          item(M.oak, L + 2, .3, -hd + .55, .45, .6, .45); item(M.lamp, L + 2, .8, -hd + .55, .3, .25, .3, 'deco', 'bowl');
          item(M.wood, R - .45, 1.05, -hd + 1, .7, 2.1, 1.4, ''); item(M.sky, R - .81, 1.2, -hd + 1, .02, 1.5, .55);
        } else if (room === 0) { // кухня
          item(M.white, L + .5, 1, -hd + .6, .7, 2, .65, ''); item(M.metal, L + .75, 1.3, -hd + .95, .04, .6, .04);
          for (let k = 0; k < 3; k++) {
            const x = L + 1.25 + k * .65;
            item(M.white, x, .45, -hd + .55, .63, .88, .6, ''); item(M.stair, x, .92, -hd + .55, .66, .06, .64);
            item(M.metal, x, .72, -hd + .87, .25, .03, .03);
            item(M.oak, x, 2.05, -hd + .42, .62, .7, .35); item(M.metal, x, 1.82, -hd + .61, .18, .03, .03);
          }
          item(M.tile, L + 1.9, 1.33, -hd + .28, 1.95, .75, .02);
          for (const a of [-.14, .14]) for (const b of [-.13, .13]) item(M.black, L + 1.25 + a, .96, -hd + .55 + b, .18, .02, .18, 'deco', 'cyl');
          item(M.black, L + 1.25, .5, -hd + .86, .45, .35, .02);
          item(M.metal, L + 1.9, .96, -hd + .55, .45, .03, .4, 'deco', 'cyl'); item(M.metal, L + 1.9, 1.13, -hd + .38, .04, .32, .04, 'deco', 'cyl');
          item(M.metal, L + 1.9, 1.29, -hd + .46, .03, .03, .18);
          item(M.oak, .5, .76, -1.3, 1.1, .06, .75, '');
          for (const a of [.05, .95]) for (const b of [-1.62, -.98]) item(M.wood, a, .37, b, .06, .74, .06);
          item(M.white, .5, .86, -1.3, .14, .14, .14, 'deco', 'cyl');
          for (const a of [-.35, 1.35]) { item(M.wood, a, .46, -1.3, .42, .06, .42); item(M.wood, a, .22, -1.3, .3, .44, .3); item(M.wood, a + (a < 0 ? -.19 : .19), .78, -1.3, .05, .65, .4); }
        } else { // ванная и туалет
          for (const s of [-.36, .36]) item(M.white, L + 1.05, .45, -hd + .7 + s, 1.7, .5, .08);
          for (const s of [-.81, .81]) item(M.white, L + 1.05 + s, .45, -hd + .7, .08, .5, .8);
          item(M.white, L + 1.05, .24, -hd + .7, 1.6, .08, .7);
          item(M.metal, L + .35, .95, -hd + .45, .04, .5, .04, 'deco', 'cyl');
          item(M.white, L + 2.35, .82, -hd + .5, .55, .18, .45, 'deco', 'bowl'); item(M.white, L + 2.35, .37, -hd + .45, .16, .74, .16, 'deco', 'cyl');
          item(M.metal, L + 2.35, 1, -hd + .35, .04, .18, .04, 'deco', 'cyl'); item(M.sky, L + 2.35, 1.55, -hd + .28, .5, .65, .03);
          item(M.white, R - .55, .22, -hd + .85, .4, .44, .5, 'deco', 'bowl'); item(M.white, R - .55, .46, -hd + .85, .46, .46, .3, 'deco', 'ring', Math.PI / 2);
          item(M.white, R - .55, .72, -hd + .42, .5, .45, .2);
          item(M.white, R - .5, .43, -1.2, .65, .85, .62, ''); // стиральная машина
          item(M.metal, R - .84, .42, -1.2, .02, .4, .4); item(M.black, R - .86, .42, -1.2, .02, .28, .28); item(M.black, R - .84, .77, -1.2, .02, .08, .5);
          item(M.tile, L + 1.2, 1.1, -hd + .25, 2.4, 2, .02);
        }
      }
    }
    return parts;
  }

  // ---------- Загрузка, разрушение ----------
  const meshes = window.extraMeshes = [];
  const hide = p => { p.alive = false; p.mesh.setMatrixAt(p.i, zero); p.mesh.instanceMatrix.needsUpdate = true; };
  function damage(o, hit) {
    toLocal(o, hit);
    for (const p of o.built.parts) {
      if (!p.alive || (p.kind === 'floor' && p.y < .5)) continue;
      const skin = p.kind === 'skin';
      const d = Math.hypot(Math.max(0, Math.abs(local.x - p.x) - (skin ? .6 : p.w / 2)), Math.max(0, Math.abs(local.y - p.y) - p.h / 2),
        Math.max(0, Math.abs(local.z - p.z) - (skin ? .6 : p.d / 2)));
      if (d < hit.r * .85) hide(p);
    }
  }
  function build(o) {
    const group = new T.Group(), parts = plan(o), sets = new Map(), list = [];
    group.position.set(o.x, 0, o.z);
    group.rotation.y = Math.atan2(-o.uz, o.ux);
    for (const p of parts) {
      const key = p.g + p.m.id;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(p);
    }
    for (const same of sets.values()) {
      const mesh = new T.InstancedMesh(GEO[same[0].g], same[0].m, same.length);
      same.forEach((p, i) => {
        p.mesh = mesh;
        p.i = i;
        mesh.setMatrixAt(i, M4.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.rx, p.a, 0)), p.rx ? Z.set(p.w, p.d, p.h * .3) : Z.set(p.w, p.h, p.d)));
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
      list.push(mesh);
    }
    S.add(group);
    group.updateMatrixWorld(true);
    meshes.push(...list);
    o.built = {group, parts, list};
    for (const hit of o.hits) damage(o, hit);
  }
  function unload(o) {
    S.remove(o.built.group);
    for (const m of o.built.list) { meshes.splice(meshes.indexOf(m), 1); m.dispose(); }
    o.built = null;
  }
  const damaged = new Set();
  let active = [], queue = [], entered = null, level = 0, frame = 0;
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
  const solidPart = p => p.alive && p.kind !== 'deco' && p.kind !== 'skin';
  window.solid = pos => active.some(o => o.built && toLocal(o, pos) && o.built.parts.some(p => solidPart(p) &&
    Math.abs(local.x - p.x) < p.w / 2 + .1 && Math.abs(local.y - p.y) < p.h / 2 + .1 && Math.abs(local.z - p.z) < p.d / 2 + .1));

  // ---------- Вход и выход ----------
  const button = document.body.appendChild(document.createElement('button'));
  button.style.cssText = 'position:fixed;left:50%;bottom:76px;transform:translateX(-50%);padding:12px 26px;display:none';
  const out = {x: 0, z: 0};
  let door = null;
  function entry(o) {
    const l = layout(o);
    for (let i = 0; i < l.count; i++) {
      const x = -o.w / 2 + (i + .5) * l.size;
      for (const z of l.stairs(i) ? [(2.75 + l.hd) / 2] : [Math.min(3.2, l.hd - 1), 1.6, -1.6, 0])
        if (within(o.poly, x, z) && (l.stairs(i) || i === 0)) return world(o, x, z);
    }
    return [o.x, o.z];
  }
  function nearest() {
    return houses.find(o => toLocal(o, me, 2) && o.poly.some((a, i) => {
      const b = o.poly[(i + 1) % o.poly.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((local.x - a[0]) * dx + (local.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(local.x - a[0] - dx * t, local.z - a[1] - dz * t) < 1.8;
    }));
  }
  button.onclick = () => {
    if (entered) {
      me.x = out.x; me.z = out.z;
      entered = null;
    } else if (door) {
      out.x = me.x; out.z = me.z;
      entered = door;
      const [x, z] = entry(door);
      me.x = x; me.z = z;
    }
    level = 0;
    frame = 0;
  };

  const far = o => Math.hypot(o.x - C.position.x, o.z - C.position.z) - o.w / 2;
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (frame++ % 20 === 0) {
      if (entered && (me.alt > 2 || !toLocal(entered, me, 1))) entered = null;
      door = entered || (drive() || me.alt > 1 ? null : nearest());
      button.textContent = entered ? 'Выйти' : 'Войти';
      button.style.display = door ? 'block' : 'none';
      const next = [...damaged].filter(o => o !== entered && far(o) < 100).sort((a, b) => far(a) - far(b)).slice(0, 4);
      if (entered) next.unshift(entered);
      for (const o of active) if (o.built && !next.includes(o)) unload(o);
      active = next;
      queue = next.filter(o => !o.built);
    }
    if (queue.length) build(queue.shift());
    let ground = 0;
    const inside = !drive() && active.find(o => o.built && toLocal(o, me, .5));
    if (inside) {
      const feet = level + (me.alt || 0);
      for (const p of inside.built.parts) {
        if (!solidPart(p)) continue;
        const dx = local.x - p.x, dz = local.z - p.z;
        if (p.kind === 'floor') {
          const top = p.y + p.h / 2;
          if (Math.abs(dx) <= p.w / 2 && Math.abs(dz) <= p.d / 2 && top <= feet + .5 && top > ground) ground = top;
          continue;
        }
        if (p.y - p.h / 2 > feet + 1.7 || p.y + p.h / 2 < feet + .35) continue;
        const ox = p.w / 2 + .25 - Math.abs(dx), oz = p.d / 2 + .25 - Math.abs(dz);
        if (ox <= 0 || oz <= 0) continue;
        if (ox < oz) local.x += Math.sign(dx || 1) * ox;
        else local.z += Math.sign(dz || 1) * oz;
      }
      const [x, z] = world(inside, local.x, local.z);
      C.position.x += x - me.x;
      C.position.z += z - me.z;
      me.x = x;
      me.z = z;
    }
    if (drive()) level = 0;
    else {
      level += (ground - level) * .35;
      me.y += level;
      C.position.y += level;
    }
    render();
  };
}