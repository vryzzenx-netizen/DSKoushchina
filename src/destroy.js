export function destroy({T, S, C, comp, car, me, walls, trunk, crown, grid, drive}) {
  const rnd = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(),
    Y = new T.Vector3(0, 1, 0), col = new T.Color(), zero = new T.Matrix4().makeScale(0, 0, 0);
  const CELL = 160, cellKey = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);

  // Оптимизация
  const ratio = Math.min(devicePixelRatio, 1.25); // ещё лагает: поставь 1
  comp.renderer.setPixelRatio(ratio);
  comp.setPixelRatio(ratio);
  S.children.find(o => o.isDirectionalLight).shadow.mapSize.set(1024, 1024);
  S.children.find(o => o.getRenderTarget)?.getRenderTarget().setSize(256, 256);
  S.children.find(o => o.isPoints && o.material.isShaderMaterial)?.geometry.setDrawRange(0, 5000);
  const total = trunk.count, keep = Math.min(total, 4000);
  for (let i = 0; i < keep; i++)
    for (const o of [trunk, crown]) { o.getMatrixAt(Math.floor(i * total / keep), M); o.setMatrixAt(i, M); }
  trunk.count = crown.count = keep;

  // Дома и дороги делим на участки
  const chunks = new Map();
  const sources = S.children.filter(o => o.isMesh && !o.isInstancedMesh && o.geometry.type === 'BufferGeometry');
  for (const src of sources) {
    const p = src.geometry.attributes.position.array, u = src.geometry.attributes.uv.array;
    for (let i = 0; i < p.length / 3; i += 3) {
      const tri = [0, 1, 2].map(j => [p[(i+j)*3], p[(i+j)*3+1], p[(i+j)*3+2], u[(i+j)*2], u[(i+j)*2+1]]);
      const x = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, z = (tri[0][2] + tri[1][2] + tri[2][2]) / 3;
      const k = src.uuid + cellKey(x, z);
      if (!chunks.has(k)) chunks.set(k, {src, tris: [], x, z});
      chunks.get(k).tris.push(tri);
    }
    S.remove(src);
  }
  function rebuild(c) {
    const pos = [], uv = [];
    for (const t of c.tris) for (const v of t) { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    c.mesh.geometry.dispose();
    c.mesh.geometry = g;
  }
  for (const c of chunks.values()) {
    c.mesh = new T.Mesh(new T.BufferGeometry(), c.src.material);
    c.mesh.onBeforeRender = c.src.onBeforeRender;
    c.mesh.castShadow = c.mesh.receiveShadow = true;
    rebuild(c);
    S.add(c.mesh);
  }

  // Детали домов
  const mat = new T.MeshStandardMaterial({map: walls.map, roughness: .9});
  const boxGeo = new T.BoxGeometry(1, 1, 1), lists = new Map(), details = [];
  MAP.b.forEach(([h, p], i) => {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const box = (x, y, z, sx, sy, sz, c, a = 0) => {
      const k = cellKey(cx, cz);
      if (!lists.has(k)) lists.set(k, {cx, cz, items: []});
      lists.get(k).items.push({x, y, z, sx, sy, sz, c, a});
    };
    let long = 0;
    p.forEach((q, j) => {
      const s = p[(j + 1) % p.length], dx = s[0] - q[0], dz = s[1] - q[1], l = Math.hypot(dx, dz) || 1;
      let nx = -dz / l, nz = dx / l;
      if (nx * (q[0] + dx / 2 - cx) + nz * (q[1] + dz / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      const a = Math.atan2(-dz, dx);
      const at = (d, out, y, sx, sy, sz, c) =>
        box(q[0] + dx * d / l + nx * out, y, q[1] + dz * d / l + nz * out, sx, sy, sz, c, a);
      if (h < 12) return;
      for (let d = 0; d < l; d += 4) at(d + Math.min(4, l - d) / 2, 0, h + .25, Math.min(4, l - d), .5, .4, 0x777a7d);
      if (l < 15) return;
      for (let d = 5; d < l - 3; d += 9.6) for (let y = 3.6; y < h - 1; y += 3)
        at(d, .5, y, 2.8, 1.1, .9, [0xd8d8d0, 0x7fa0b0, 0xb0795a][Math.floor(rnd(i + d) * 3)]);
      if (l > long && l > 30) long = l;
      if (l === long) for (let d = 9.8; d < l - 4; d += 16) {
        at(d, .08, 1.15, 1.3, 2.3, .12, 0x5a2f22);
        at(d, .8, 2.65, 2.6, .2, 1.6, 0x9a9a95);
      }
    });
    if (h >= 12) box(cx, h + .7, cz, 2, 1.4, 2, 0x8d8d88);
    else if (p.length <= 6) box(cx + 1, h + 2, cz, .7, 2.6, .7, 0x8a3b2e);
  });
  for (const l of lists.values()) {
    l.mesh = new T.InstancedMesh(boxGeo, mat, l.items.length);
    l.items.forEach((d, i) => {
      l.mesh.setMatrixAt(i, M.compose(P.set(d.x, d.y, d.z), Q.setFromAxisAngle(Y, d.a), Z.set(d.sx, d.sy, d.sz)));
      l.mesh.setColorAt(i, col.set(d.c));
      details.push({...d, mesh: l.mesh, i, live: true});
    });
    l.mesh.computeBoundingSphere();
    l.mesh.castShadow = true;
    S.add(l.mesh);
  }

  // Обломки
  const deb = new T.InstancedMesh(boxGeo, new T.MeshStandardMaterial({roughness: .9}), 250), bits = [];
  for (let i = 0; i < 250; i++) { deb.setMatrixAt(i, zero); deb.setColorAt(i, col); }
  deb.frustumCulled = false;
  S.add(deb);
  let next = 0;
  function debris(x, y, z, c, size, power) {
    bits[next] = {x, y, z, vx: (Math.random() - .5) * power, vy: Math.random() * power,
      vz: (Math.random() - .5) * power, a: Math.random() * 6, s: size, t: 4};
    deb.setColorAt(next, col.set(c));
    deb.instanceColor.needsUpdate = true;
    next = (next + 1) % 250;
  }
  const tints = new Map();
  function tint(m) {
    if (!tints.has(m)) {
      const d = m.map.image.getContext('2d').getImageData(3, 100, 1, 1).data;
      tints.set(m, (d[0] << 16) | (d[1] << 8) | d[2]);
    }
    return tints.get(m);
  }

  // Дыра в стене или крыше: режем только треугольники рядом с попаданием
  const tr = new T.Triangle(), ball = new T.Vector3();
  const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function cut(t, r, out, gone) {
    tr.a.fromArray(t[0]); tr.b.fromArray(t[1]); tr.c.fromArray(t[2]);
    const jag = r * (.9 + Math.random() * .2);
    if (tr.closestPointToPoint(ball, P).distanceTo(ball) > jag) return out.push(t);
    if (t.every(v => Math.hypot(v[0] - ball.x, v[1] - ball.y, v[2] - ball.z) < jag)) return gone.push(t);
    const e = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])], i = e.indexOf(Math.max(...e));
    if (e[i] > .7) {
      const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = mid(a, b);
      cut([a, m, c], r, out, gone);
      cut([m, b, c], r, out, gone);
    } else {
      tr.getMidpoint(P);
      (P.distanceTo(ball) < jag ? gone : out).push(t);
    }
  }

  // Проход сквозь пробоину
  function openGrid(at, r) {
    const rh = Math.sqrt(Math.max(0, r * r - (at.y - 1) ** 2));
    if (rh < .7) return;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = Math.floor(at.x / 20 + i) + ',' + Math.floor(at.z / 20 + j);
      if (!grid.has(k)) continue;
      grid.set(k, grid.get(k).flatMap(([a, b]) => {
        const x = b[0] - a[0], z = b[1] - a[1], l2 = x * x + z * z || 1;
        const t = ((at.x - a[0]) * x + (at.z - a[1]) * z) / l2;
        const d = Math.hypot(a[0] + x * t - at.x, a[1] + z * t - at.z);
        if (d >= rh) return [[a, b]];
        const w = Math.sqrt((rh * rh - d * d) / l2), point = s => [a[0] + x * s, a[1] + z * s], res = [];
        if (t + w < 0 || t - w > 1) return [[a, b]];
        if (t - w > 0) res.push([a, point(t - w)]);
        if (t + w < 1) res.push([point(t + w), b]);
        return res;
      }));
    }
  }

  const trees = [];
  for (let i = 0; i < keep; i++) { trunk.getMatrixAt(i, M); trees.push({x: M.elements[12], z: M.elements[14], i, live: true}); }

  const flash = new T.PointLight(0xffaa44, 0, 40);
  S.add(flash);
  function blast(at, r) {
    ball.copy(at);
    for (const c of chunks.values()) {
      const s = c.mesh.geometry.boundingSphere;
      if (!s || s.center.distanceTo(at) > s.radius + r) continue;
      const out = [], gone = [];
      for (const t of c.tris) {
        if (Math.max(t[0][1], t[1][1], t[2][1]) < .5) out.push(t); // дороги целы
        else cut(t, r, out, gone);
      }
      if (!gone.length) continue;
      c.tris = out;
      rebuild(c);
      for (let i = 0; i < Math.min(30, gone.length); i++) {
        const v = gone[Math.floor(Math.random() * gone.length)][0];
        debris(v[0], v[1], v[2], tint(c.mesh.material), .2 + Math.random() * .35, r * 2);
      }
    }
    for (const d of details) if (d.live && Math.hypot(d.x - at.x, d.y - at.y, d.z - at.z) < r + .7) {
      d.live = false;
      d.mesh.setMatrixAt(d.i, zero);
      d.mesh.instanceMatrix.needsUpdate = true;
      debris(d.x, d.y, d.z, d.c, .6, r * 2);
    }
    for (const t of trees) if (t.live && at.y < 8 && Math.hypot(t.x - at.x, t.z - at.z) < r + .5) {
      t.live = false;
      for (const o of [trunk, crown]) { o.setMatrixAt(t.i, zero); o.instanceMatrix.needsUpdate = true; }
      for (let i = 0; i < 8; i++) debris(t.x, 1 + i * .6, t.z, i < 3 ? 0x57402f : 0x2f6b45, .5, 5);
    }
    openGrid(at, r);
    flash.position.copy(at);
    flash.intensity = r * 60;
  }

  // Луч выстрела
  const ray = new T.Raycaster();
  function cast(from, dir, range, start = 0) {
    ray.set(from.clone().addScaledVector(dir, start), dir);
    ray.far = range;
    const near = [...chunks.values()].filter(c => Math.hypot(c.x - from.x, c.z - from.z) < range + CELL * 1.5);
    const wall = ray.intersectObjects(near.map(c => c.mesh), false)[0];
    const q = new T.Vector3();
    for (let d = 0; d < (wall ? wall.distance : range); d += .5) {
      q.copy(ray.ray.origin).addScaledVector(dir, d);
      if (q.y <= 0 || (q.y < 7 && trees.some(t => t.live && Math.abs(t.x - q.x) < 1 && Math.abs(t.z - q.z) < 1))) return q;
    }
    return wall?.point;
  }

  // Оружие, вид от 1 и 3 лица
  const guns = [{n: 'Кувалда', r: 1.3, range: 3.5, s: [.12, .12, .8]},
    {n: 'Дробовик', r: .9, range: 40, s: [.1, .14, 1]},
    {n: 'Ракетница', r: 3.2, s: [.25, .25, 1.1]},
    {n: 'Динамит', r: 5, range: 12, s: [.15, .15, .4]}];
  let gun = 0, third = false, wait = 0, last = performance.now(), tick = 0;
  const rockets = [], bombs = [];
  S.add(C);
  const hand = new T.Mesh(boxGeo, new T.MeshStandardMaterial());
  C.add(hand);
  const man = new T.Group();
  const body = new T.Mesh(new T.BoxGeometry(.6, .8, .35), mat);
  man.add(body);
  S.add(man);
  const button = (text, css, fn) => {
    const b = document.body.appendChild(document.createElement('button'));
    b.textContent = text; b.style.cssText = css; b.onpointerdown = fn;
    return b;
  };
  const choose = () => { weapon.textContent = guns[gun].n; hand.scale.set(...guns[gun].s); };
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
      const b = new T.Mesh(boxGeo, new T.MeshBasicMaterial({color: 0xff2222}));
      b.scale.set(.3, .5, .3);
      b.position.copy(hit || from.addScaledVector(dir, skip + 4));
      S.add(b);
      bombs.push({b, t: 3});
    } else if (hit) blast(hit, g.r);
  });
  button('+', 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);background:none;border:0;color:#fff;pointer-events:none');
  choose();

  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now; wait -= dt; flash.intensity *= .85;
    let moved = false;
    bits.forEach((b, i) => {
      if (!b || b.t <= 0) return;
      b.t -= dt; b.vy -= 14 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < b.s / 2) { b.y = b.s / 2; b.vy *= -.3; b.vx *= .8; b.vz *= .8; } else b.a += dt * 3;
      const s = b.t > 0 ? b.s : 0;
      deb.setMatrixAt(i, M.compose(P.set(b.x, b.y, b.z), Q.setFromAxisAngle(Y, b.a), Z.set(s, s, s)));
      moved = true;
    });
    if (moved) deb.instanceMatrix.needsUpdate = true;
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], hit = cast(r.p, r.d, 40 * dt + .4);
      r.p.addScaledVector(r.d, 40 * dt);
      r.t -= dt;
      debris(r.p.x, r.p.y, r.p.z, 0xffaa33, .2, 1);
      if (hit || r.t < 0) { blast(hit || r.p, 3.2); rockets.splice(i, 1); }
    }
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      if ((b.t -= dt) < 0) { blast(b.b.position, 5); S.remove(b.b); bombs.splice(i, 1); }
    }
    // дальнее не рисуем
    if (tick++ % 15 === 0) {
      S.fog.near = 60; S.fog.far = 420;
      for (const c of chunks.values()) c.mesh.visible = Math.hypot(c.x - C.position.x, c.z - C.position.z) < 450;
      for (const l of lists.values()) l.mesh.visible = Math.hypot(l.cx - C.position.x, l.cz - C.position.z) < 280;
    }
    man.visible = third && !drive();
    man.position.copy(me);
    man.rotation.y = C.rotation.y;
    hand.visible = !third && !drive();
    hand.position.set(.35, -.3, -.8 + Math.max(wait, 0) * .25);
    if (third) {
      C.position.addScaledVector(C.getWorldDirection(P), drive() ? -9 : -4);
      C.position.y = Math.max(.5, C.position.y + (drive() ? 2 : .5));
    }
    render();
  };
}