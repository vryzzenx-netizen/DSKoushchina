export function destroy({T, S, C, comp, car, me, walls, trunk, crown, grid, drive}) {
  const rnd = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  const colors = [0x9a4f3f, 0xb98b5e, 0x8b5a35, 0x5f7f8f, 0xc9c2b2, 0x9aa58c, 0xd1a95a, 0xa8a9ad];
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(),
    Y = new T.Vector3(0, 1, 0), col = new T.Color(), zero = new T.Matrix4().makeScale(0, 0, 0);
  const houses = S.children.filter(o => o.isMesh && !o.isInstancedMesh && o.geometry.type === 'BufferGeometry');
  const mat = new T.MeshStandardMaterial({map: walls.map, bumpMap: walls.bumpMap, roughnessMap: walls.roughnessMap, roughness: 1});

  function inst(geo, m, max) {
    const o = new T.InstancedMesh(geo, m, max);
    for (let i = 0; i < max; i++) { o.setMatrixAt(i, zero); o.setColorAt(i, col.set(0xffffff)); }
    o.frustumCulled = false; o.castShadow = o.receiveShadow = true;
    S.add(o);
    return o;
  }
  function put(o, i, x, y, z, a, sx, sy, sz, c) {
    o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, a), Z.set(sx, sy, sz)));
    if (c !== undefined) { o.setColorAt(i, col.set(c)); o.instanceColor.needsUpdate = true; }
    o.instanceMatrix.needsUpdate = true;
  }

  // Обломки с физикой
  const deb = inst(new T.BoxGeometry(1, 1, 1), mat, 700), bits = [];
  let next = 0;
  function debris(x, y, z, c, size = .4, power = 6) {
    bits[next] = {x, y, z, vx: (Math.random() - .5) * power, vy: Math.random() * power, vz: (Math.random() - .5) * power,
      a: Math.random() * 6, s: size, t: 8};
    put(deb, next, x, y, z, 0, size, size, size, c);
    next = (next + 1) % 700;
  }

  // Особенности домов: трубы, шпили, крыльцо с колоннами, балконы, антенны
  const boxes = inst(new T.BoxGeometry(1, 1, 1), mat, 9000), cones = inst(new T.ConeGeometry(.7, 1, 4), mat, 600);
  const extras = new Map(), lots = new Map();
  let nb = 0, nc = 0;
  MAP.b.forEach(([h, p], i) => {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    for (let x = Math.floor(Math.min(...xs) / 20); x <= Math.floor(Math.max(...xs) / 20); x++)
      for (let z = Math.floor(Math.min(...zs) / 20); z <= Math.floor(Math.max(...zs) / 20); z++) {
        if (!lots.has(x + ',' + z)) lots.set(x + ',' + z, []);
        lots.get(x + ',' + z).push(i);
      }
    const list = [], type = Math.floor(rnd(i + .2) * 6);
    const [a, b] = p, ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    let mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const l = Math.hypot(mx - cx, mz - cz) || 1, ox = (mx - cx) / l, oz = (mz - cz) / l;
    const box = (x, y, z, sx, sy, sz, c) => {
      if (nb < 9000) { put(boxes, nb, x, y, z, ang, sx, sy, sz, c); list.push([boxes, nb++, x, y, z, c]); }
    };
    const cone = (x, y, z, r, tall, c) => {
      if (nc < 600) { put(cones, nc, x, y, z, ang + .78, r, tall, r, c); list.push([cones, nc++, x, y, z, c]); }
    };
    if (type === 0) box(cx + 1, h + 2, cz, .8, 3, .8, 0x8a3b2e);
    if (type === 1 && h > 5) { box(cx, h + 2, cz, 3, 4, 3, 0xd8d0c0); cone(cx, h + 6.5, cz, 3.2, 5, 0x2f6b55); }
    if (type === 2) {
      mx += ox * 1.2; mz += oz * 1.2;
      box(mx, 3, mz, 4, .3, 2.6, 0x8b3028);
      for (const s of [-1.7, 1.7]) box(mx + Math.cos(ang) * s + ox, 1.5, mz - Math.sin(ang) * s + oz, .3, 3, .3, 0xffffff);
    }
    if (type === 3) for (let y = 3; y < h - 1; y += 3) box(mx + ox * .6, y, mz + oz * .6, 2.5, 1, 1.2, 0x55606a);
    if (type === 4) { box(cx, h + 3, cz, .15, 6, .15, 0x999999); box(cx, h + 5, cz, 2, .12, .12, 0xff3333); }
    extras.set(i, list);
  });

  // Блоки разрушаемых домов
  const vox = inst(new T.BoxGeometry(1, 1, 1), mat, 40000), cells = new Map(), owned = new Map();
  let used = 0;
  vox.count = 0;
  const ck = (x, y, z) => Math.floor(x) + ',' + Math.floor(y) + ',' + Math.floor(z);
  const inside = (x, z, p) => p.reduce((c, a, i) => {
    const q = p[(i + 1) % p.length];
    return (a[1] > z) !== (q[1] > z) && x < (q[0] - a[0]) * (z - a[1]) / (q[1] - a[1]) + a[0] ? !c : c;
  }, false);

  function shatter(n) {
    if (owned.has(n)) return;
    const [h, p] = MAP.b[n], list = [], c = colors[Math.floor(rnd(n) * 8)];
    owned.set(n, list);
    const add = (x, y, z, a, sy, color) => {
      if (used >= 40000) return;
      const v = {x, y, z, i: used++, c: color, live: true};
      put(vox, v.i, x, y, z, a, 1.02, sy, .5, color);
      if (sy < .5) put(vox, v.i, x, y, z, 0, 1.05, sy, 1.05);
      list.push(v);
      const k = ck(x, y, z);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(v);
    };
    p.forEach((a, j) => {
      const b = p[(j + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l);
      const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let s = 0; s < m; s++) for (let y = 0; y < Math.ceil(h); y++) {
        const t = (s + .5) / m;
        add(a[0] + (b[0] - a[0]) * t, y + .5, a[1] + (b[1] - a[1]) * t, ang, 1, y % 3 === 1 && s % 3 === 1 ? 0x243647 : c);
      }
    });
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let x = Math.min(...xs) + .5; x < Math.max(...xs); x++)
      for (let z = Math.min(...zs) + .5; z < Math.max(...zs); z++)
        if (inside(x, z, p)) add(x, h, z, 0, .3, 0xdde6f0);
    vox.count = used;
    // прячем целый дом и его стены для столкновений
    const key = (x, z) => Math.round(Math.fround(x) * 10) + ',' + Math.round(Math.fround(z) * 10);
    const set = new Set(p.map(q => key(...q)));
    if (p.length === 4) set.add(key((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2));
    for (const o of houses) {
      const at = o.geometry.attributes.position, d = at.array;
      for (let k = 0; k < d.length; k += 9)
        if ([0, 3, 6].every(q => set.has(key(d[k + q], d[k + q + 2])))) { d.fill(0, k, k + 9); at.needsUpdate = true; }
    }
    const pts = new Set(p);
    for (const [k, seg] of grid) grid.set(k, seg.filter(([a]) => !pts.has(a)));
    for (const [o, i, x, y, z, color] of extras.get(n)) { o.setMatrixAt(i, zero); o.instanceMatrix.needsUpdate = true; debris(x, y, z, color, 1); }
  }

  function kill(v, power) {
    v.live = false;
    vox.setMatrixAt(v.i, zero);
    vox.instanceMatrix.needsUpdate = true;
    if (Math.random() < .6) debris(v.x, v.y, v.z, v.c, .25 + Math.random() * .4, power);
  }
  // Всё, что не связано с землёй, падает
  function collapse(list) {
    const h = new Map(), k = (x, y, z) => Math.floor(x / 2) + ',' + Math.floor(y / 2) + ',' + Math.floor(z / 2);
    const alive = list.filter(v => v.live);
    for (const v of alive) {
      v.ok = v.y < 1;
      const q = k(v.x, v.y, v.z);
      if (!h.has(q)) h.set(q, []);
      h.get(q).push(v);
    }
    const stack = alive.filter(v => v.ok);
    while (stack.length) {
      const v = stack.pop();
      for (const i of [-2, 0, 2]) for (const j of [-2, 0, 2]) for (const l of [-2, 0, 2])
        for (const u of h.get(k(v.x + i, v.y + j, v.z + l)) || [])
          if (!u.ok && Math.hypot(u.x - v.x, u.y - v.y, u.z - v.z) < 1.8) { u.ok = true; stack.push(u); }
    }
    for (const v of alive) if (!v.ok) kill(v, 2);
  }

  const trees = [];
  for (let i = 0; i < trunk.count; i++) { trunk.getMatrixAt(i, M); trees.push([M.elements[12], M.elements[14], i, true]); }
  const forest = new Map();
  for (const t of trees) {
    const k = Math.floor(t[0] / 20) + ',' + Math.floor(t[1] / 20);
    if (!forest.has(k)) forest.set(k, []);
    forest.get(k).push(t);
  }
  const around = (map, x, z) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j =>
    map.get((Math.floor(x / 20) + i) + ',' + (Math.floor(z / 20) + j)) || []));

  const flash = new T.PointLight(0xffaa44, 0, 40);
  S.add(flash);
  function blast(at, r) {
    for (const n of new Set(around(lots, at.x, at.z))) {
      const [h, p] = MAP.b[n];
      const near = inside(at.x, at.z, p) || p.some((a, j) => {
        const b = p[(j + 1) % p.length];
        return new T.Line3(new T.Vector3(a[0], 0, a[1]), new T.Vector3(b[0], 0, b[1]))
          .closestPointToPoint(P.set(at.x, 0, at.z), true, Z).distanceTo(P) < r;
      });
      if (near && at.y < h + r) shatter(n);
    }
    for (const list of owned.values()) {
      let hit = false;
      for (const v of list) if (v.live && Math.hypot(v.x - at.x, v.y - at.y, v.z - at.z) < r) { kill(v, r * 3); hit = true; }
      if (hit) collapse(list);
    }
    for (const t of around(forest, at.x, at.z)) if (t[3] && Math.hypot(t[0] - at.x, t[1] - at.z) < r + .5 && at.y < 8) {
      t[3] = false;
      for (const o of [trunk, crown]) { o.setMatrixAt(t[2], zero); o.instanceMatrix.needsUpdate = true; }
      for (let i = 0; i < 12; i++) debris(t[0], 1 + i * .5, t[1], i < 4 ? 0x57402f : 0x2f6b45, .5, 5);
    }
    for (let i = 0; i < r * 3; i++) debris(at.x, at.y, at.z, 0xffcc66, .12, r * 4);
    flash.position.copy(at); flash.intensity = r * 60;
  }

  function solid(q) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++)
      for (const v of cells.get(ck(q.x + i, q.y + j, q.z + k)) || [])
        if (v.live && Math.hypot(v.x - q.x, v.y - q.y, v.z - q.z) < .75) return true;
    return q.y <= 0
      || around(lots, q.x, q.z).some(n => !owned.has(n) && q.y < MAP.b[n][0] && inside(q.x, q.z, MAP.b[n][1]))
      || (q.y < 7 && around(forest, q.x, q.z).some(t => t[3] && Math.hypot(t[0] - q.x, t[1] - q.z) < 1));
  }
  function cast(from, dir, range, start = 0) {
    const q = new T.Vector3();
    for (let d = start; d < start + range; d += .4) if (solid(q.copy(from).addScaledVector(dir, d))) return q;
  }

  // Оружие, вид от 1 и 3 лица
  const guns = [{n: 'Кувалда', r: 1.6, range: 3.5, c: 0x8a5a30, s: [.12, .12, .8]},
    {n: 'Дробовик', r: 1.1, range: 40, c: 0x333333, s: [.1, .14, 1]},
    {n: 'Ракетница', r: 5, c: 0x3d5a30, s: [.25, .25, 1.1]},
    {n: 'Динамит', r: 8, range: 12, c: 0xcc2222, s: [.15, .15, .4]}];
  let gun = 0, third = false, wait = 0, last = performance.now();
  const rockets = [], bombs = [];
  S.add(C);
  const hand = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({roughness: .5, metalness: .4}));
  C.add(hand);
  const man = new T.Group();
  for (const [w, h, y, c] of [[.6, .8, 1.1, 0x2b4a7a], [.35, .35, 1.7, 0xd8a080], [.45, .7, .35, 0x222222]]) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, .35), new T.MeshStandardMaterial({color: c}));
    m.position.y = y; m.castShadow = true; man.add(m);
  }
  S.add(man);
  const button = (text, css, fn) => {
    const b = document.body.appendChild(document.createElement('button'));
    b.textContent = text; b.style.cssText = css; b.onpointerdown = fn;
    return b;
  };
  const choose = () => {
    const g = guns[gun];
    weapon.textContent = g.n; hand.scale.set(...g.s); hand.material.color.set(g.c);
  };
  const weapon = button('', 'position:fixed;right:12px;top:68px', () => { gun = (gun + 1) % 4; choose(); });
  button('Вид 1 / 3', 'position:fixed;right:12px;top:122px', () => third = !third);
  button('ОГОНЬ', 'position:fixed;right:185px;bottom:30px;padding:24px;border-radius:50%;background:#c22b', () => {
    if (wait > 0) return;
    wait = [.35, .6, 1.2, 1][gun];
    const g = guns[gun], dir = C.getWorldDirection(new T.Vector3()), from = C.position.clone();
    const skip = third ? (drive() ? 9 : 4) : drive() ? 3 : .5;
    if (gun === 2) return rockets.push({p: from.addScaledVector(dir, skip), d: dir, t: 4});
    const hit = cast(from, dir, g.range, skip);
    if (gun === 3) {
      const b = new T.Mesh(hand.geometry, new T.MeshBasicMaterial({color: 0xff2222}));
      b.scale.set(.3, .5, .3);
      b.position.copy(hit || from.addScaledVector(dir, skip + 4));
      S.add(b); bombs.push({b, t: 3});
    } else if (hit) blast(hit, g.r);
  });
  button('+', 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);background:none;border:0;color:#fff;pointer-events:none');
  choose();
  const shell = inst(new T.SphereGeometry(.25), new T.MeshBasicMaterial(), 8);

  // Обновление перед каждым кадром
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now; wait -= dt; flash.intensity *= .85;
    bits.forEach((b, i) => {
      if (!b || b.t <= 0) return;
      b.t -= dt; b.vy -= 14 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < b.s / 2) { b.y = b.s / 2; b.vy *= -.3; b.vx *= .8; b.vz *= .8; } else b.a += dt * 3;
      const s = b.t > 0 ? b.s : 0;
      put(deb, i, b.x, b.y, b.z, b.a, s, s, s);
    });
    for (let i = 0; i < 8; i++) shell.setMatrixAt(i, zero);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      const hit = cast(r.p, r.d, 40 * dt + .4);
      r.p.addScaledVector(r.d, 40 * dt); r.t -= dt;
      if (hit || r.t < 0) { blast(hit || r.p, 5); rockets.splice(i, 1); }
      else if (i < 8) shell.setMatrixAt(i, M.makeTranslation(r.p.x, r.p.y, r.p.z));
    }
    shell.instanceMatrix.needsUpdate = true;
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      if ((b.t -= dt) < 0) { blast(b.b.position, 8); S.remove(b.b); bombs.splice(i, 1); }
    }
    // столкновения с блоками
    const p = drive() ? car.position : me, rad = drive() ? 1.5 : .6;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const y of [0, 1])
      for (const v of cells.get(ck(p.x + i, y, p.z + j)) || []) {
        const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz);
        if (v.live && d < rad && d > 0) { p.x += dx / d * (rad - d); p.z += dz / d * (rad - d); }
      }
    man.visible = third && !drive();
    man.position.copy(me); man.rotation.y = C.rotation.y;
    hand.visible = !third && !drive();
    hand.position.set(.35, -.3, -.8 + Math.max(wait, 0) * .25);
    if (third) {
      C.position.addScaledVector(C.getWorldDirection(P), drive() ? -9 : -4);
      C.position.y = Math.max(.5, C.position.y + (drive() ? 2 : .5));
    }
    render();
  };
}