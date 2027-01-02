export function drifts({T, S, C, comp}) {
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem('gfx')) || {}; } catch (e) {}
  const rich = !!cfg.details, SEG = rich ? 30 : 18, RINGS = rich ? 10 : 6, RANGE = rich ? 130 : 75, CHUNK = 60;
  let seed = 11;
  const rnd = (a = 1, b = 0) => b + (seed = (seed * 16807) % 2147483647) / 2147483647 * a;
  const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));

  // ---------- Восемь форм: гребень смотрит в сторону -z ----------
  const shapes = [
    (x, z) => .9 * bump(x, z, 0, -.15, .75, .62),                                                   // пологий холм
    (x, z) => .55 * bump(x, z, -.5, -.1, .4, .45) + .8 * bump(x, z, .05, -.2, .38, .4) + .5 * bump(x, z, .55, 0, .35, .4), // вал
    (x, z) => (z < -.2 ? bump(0, z, 0, -.2, 1, .2) : bump(0, z, 0, -.2, 1, .65)) * (1 - x * x * .5) * .95, // надув с гребнем
    (x, z) => .95 * bump(x, z, -.42, -.15, .4, .45) + .6 * bump(x, z, .45, .15, .38, .4),           // двойной
    (x, z) => .75 * bump(x, z, 0, 0, .6, .6) + .17 * Math.sin(x * 9 + z * 4) * Math.sin(z * 8 - x * 3) + .12 * bump(x, z, .3, -.3, .18, .18), // куча после уборки
    (x, z) => .42 * bump(x, z, 0, 0, .95, .8) + .07 * Math.sin(x * 7 + z * 2),                      // плоский нанос с рябью
    (x, z) => bump(x, z, -.1 + z * .3, -.1, .3, .55) * .9 + .45 * bump(x, z, .35, .1, .5, .5),      // косой язык
    (x, z) => (.7 + .2 * Math.sin(x * 5)) * bump(0, z, 0, -.35, 1, .42) * (1 - x ** 4)              // отвал вдоль стены
  ];
  function geometry(shape, k) {
    const pos = [0, shape(0, 0), 0], col = [], uv = [0, 0], index = [];
    const p1 = rnd(6.3), p2 = rnd(6.3);
    for (let r = 1; r <= RINGS; r++) {
      const t = r / RINGS;
      for (let s = 0; s < SEG; s++) {
        const a = s / SEG * Math.PI * 2, edge = 1 + .16 * Math.sin(3 * a + p1) + .09 * Math.sin(5 * a + p2);
        const x = Math.cos(a) * t * edge, z = Math.sin(a) * t * edge;
        const fade = 1 - t ** 4;
        const y = shape(x, z) * fade * (1 + .05 * Math.sin(x * 13 + k) * Math.sin(z * 11)) - .07 * t ** 6;
        pos.push(x, y, z);
        uv.push(x, z);
      }
    }
    for (let i = 0; i < pos.length; i += 3) { // низ чуть голубее, верх белый
      const h = Math.max(0, Math.min(1, pos[i + 1] * 1.6));
      col.push(.80 + h * .16, .85 + h * .13, .94 + h * .06);
    }
    for (let s = 0; s < SEG; s++) index.push(0, 1 + (s + 1) % SEG, 1 + s);
    for (let r = 0; r < RINGS - 1; r++) for (let s = 0; s < SEG; s++) {
      const a = 1 + r * SEG + s, b = 1 + r * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG;
      index.push(a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  const geos = shapes.map(geometry);

  // зернистость снега
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f6f8';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = i % 5 ? (i % 2 ? '#c9d4e444' : '#ffffffaa') : '#aab8d055';
    g.fillRect(rnd(256), rnd(256), rnd(2, 1), rnd(2, 1));
  }
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.repeat.set(2, 2);
  const mat = new T.MeshLambertMaterial({map, vertexColors: true, emissive: 0x0c1220});
  mat.userData = {photo: true, hd: true};

  // ---------- Где лежит снег ----------
  const chunks = new Map(), roads = new Map(), homes = new Map();
  const cell = (x, z, s) => Math.floor(x / s) * 10000 + Math.floor(z / s);
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  function spot(s) {
    const k = cell(s.x, s.z, CHUNK);
    if (!chunks.has(k)) chunks.set(k, {x: (Math.floor(s.x / CHUNK) + .5) * CHUNK, z: (Math.floor(s.z / CHUNK) + .5) * CHUNK, spots: [], meshes: null});
    chunks.get(k).spots.push(s);
  }
  for (const [w, p] of MAP.r) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    for (let d = 0; d <= l; d += 3) push(roads, cell(a[0] + dx * d / l, a[1] + dz * d / l, 20), {a, b, w});
    if (w < 4) continue;
    for (let d = rnd(5); d < l; d += rnd(7, 3)) for (const side of [-1, 1]) {
      if (rnd() < .25) continue;
      const sz = rnd(.8, .6), off = w / 2 + sz + .2;
      spot({x: a[0] + dx * d / l - dz / l * off * side, z: a[1] + dz * d / l + dx / l * off * side,
        a: Math.atan2(-dz, dx) + (side > 0 ? 0 : Math.PI), sx: rnd(2.2, 1), sz, sy: rnd(.65, .25),
        k: [1, 4, 7, 0, 3][rnd(5) | 0], road: true});
    }
  }
  for (const [h, p] of MAP.b) {
    for (const q of p) push(homes, cell(q[0], q[1], 40), p);
    p.forEach((a, j) => {
      const b = p[(j + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 2) return;
      const u = Math.max(1, Math.round(l / 3.2));
      for (let d = rnd(3, .5); d < l; d += rnd(5, 2.2)) {
        const i = Math.floor(d / (l / u));
        if ([i - 1, i, i + 1].some(n => n >= 0 && n < u && window.isDoor?.(p, j, h, n)) || rnd() < .3) continue;
        const sz = rnd(1, .45);
        for (const side of [1, -1]) spot({x: a[0] + dx * d / l - dz / l * sz * .65 * side, z: a[1] + dz * d / l + dx / l * sz * .65 * side,
          a: Math.atan2(-dz, dx) + (side > 0 ? 0 : Math.PI), sx: rnd(1.8, .8), sz, sy: rnd(.75, .2),
          k: [2, 5, 6, 7, 0][rnd(5) | 0], home: p});
      }
    });
  }
  // крупные надувы во дворах
  for (let i = 0; i < 5000; i++) spot({x: rnd(3000, -1500), z: rnd(2400, -1200), a: rnd(6.3), sx: rnd(3.5, 1.5), sz: rnd(2.2, 1.2), sy: rnd(.7, .25), k: rnd(8) | 0});

  const inside = (x, z, p) => p.reduce((c, a, i) => {
    const b = p[(i + 1) % p.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  function free(s) {
    if (window.G && window.G(s.x, s.z) < -1) return false;
    const margin = s.road ? s.sz : Math.max(s.sx, s.sz);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const p of homes.get(cell(s.x + i * 40, s.z + j * 40, 40)) || []) if (inside(s.x, s.z, p)) return false;
      for (const {a, b, w} of roads.get(cell(s.x + i * 20, s.z + j * 20, 20)) || []) {
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((s.x - a[0]) * dx + (s.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(s.x - a[0] - dx * t, s.z - a[1] - dz * t) < w / 2 + margin * .75) return false;
      }
    }
    return true;
  }

  // ---------- Участки строятся по одному за кадр ----------
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  function build(chunk) {
    const sets = geos.map(() => []);
    for (const s of chunk.spots) if (free(s)) sets[s.k].push(s);
    chunk.meshes = sets.flatMap((list, k) => {
      if (!list.length) return [];
      const mesh = new T.InstancedMesh(geos[k], mat, list.length);
      list.forEach((s, i) => mesh.setMatrixAt(i, M.compose(P.set(s.x, window.G ? window.G(s.x, s.z) : 0, s.z),
        Q.setFromAxisAngle(Y, s.a), Z.set(s.sx, s.gone ? 0 : s.sy, s.sz))));
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.userData.list = list;
      S.add(mesh);
      return [mesh];
    });
  }
  const blast = window.blast;
  window.blast = (at, r) => { // взрывы разбрасывают снег
    blast?.(at, r);
    if (at.y > 5) return;
    for (const chunk of chunks.values()) if (chunk.meshes && Math.hypot(chunk.x - at.x, chunk.z - at.z) < CHUNK) for (const mesh of chunk.meshes)
      mesh.userData.list.forEach((s, i) => {
        if (s.gone || Math.hypot(s.x - at.x, s.z - at.z) > r + 1) return;
        s.gone = true;
        mesh.setMatrixAt(i, M.makeScale(0, 0, 0));
        mesh.instanceMatrix.needsUpdate = true;
      });
  };

  let frame = 0, queue = [];
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (frame++ % 20 === 0) {
      queue = [];
      for (const chunk of chunks.values()) {
        const near = Math.hypot(chunk.x - C.position.x, chunk.z - C.position.z) < RANGE;
        if (near && !chunk.meshes) queue.push(chunk);
        for (const m of chunk.meshes || []) m.visible = near;
      }
    }
    if (queue.length) build(queue.pop());
    render();
  };
}