export function inside({T, S, C, comp}) {
  const rnd = i => { const s = Math.sin(i * 37.9) * 43758.5; return s - Math.floor(s); };
  function tex(base, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    r(0, 0, 256, 256, base);
    for (let i = 0; i < 2500; i++) r(rnd(i) * 256, rnd(i + .5) * 256, 2, 2, i % 2 ? '#0002' : '#fff2');
    draw(r);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const mat = (map, glow = .12) => new T.MeshStandardMaterial({map, bumpMap: map, roughness: .9,
    emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, side: T.DoubleSide});
  const brick = mat(tex('#a4523a', r => {
    for (let y = 0; y < 256; y += 32) {
      r(0, y, 256, 5, '#cfc6b8');
      for (let x = (y / 32 % 2) * 32; x < 256; x += 64) r(x, y, 5, 32, '#cfc6b8');
    }
  }), .05);
  const paper = mat(tex('#c9bd93', r => {
    for (let x = 0; x < 256; x += 20) r(x, 0, 5, 256, '#a8976b88');
    r(63, 60, 130, 155, '#eee'); r(73, 70, 110, 135, '#8fb4d0'); r(125, 70, 6, 135, '#eee');
  }));
  const floor = mat(tex('#8a5c36', r => { for (let y = 0; y < 256; y += 32) r(0, y, 256, 3, '#2a1808'); }));
  const wood = mat(tex('#5b3a28', r => { r(0, 120, 256, 8, '#000a'); r(120, 0, 8, 256, '#000a'); }));
  const mats = [brick, paper, floor, wood], reach = [.92, .8, .8, 1];

  const info = MAP.b.map(([h, p]) => {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    return {h, p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs)};
  });
  const within = (x, z, p) => p.reduce((c, a, i) => {
    const q = p[(i + 1) % p.length];
    return (a[1] > z) !== (q[1] > z) && x < (q[0] - a[0]) * (z - a[1]) / (q[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const walls = p => p.map((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    let nx = -dz, nz = dx;
    if (within((a[0] + b[0]) / 2 + nx * .3, (a[1] + b[1]) / 2 + nz * .3, p)) { nx = -nx; nz = -nz; }
    return {a, l, dx, dz, nx, nz, ang: Math.atan2(-dz, dx)};
  });

  // Внутренности строятся только у домов, в которые попали
  const made = new Map();
  function create({h, p}) {
    const parts = mats.map(() => []);
    const quad = (k, a, b, y0, y1, u, v) => {
      const A = [a[0], y0, a[1], 0, 0], B = [b[0], y0, b[1], u, 0], c = [b[0], y1, b[1], u, v], D = [a[0], y1, a[1], 0, v];
      parts[k].push([A, B, c], [A, c, D]);
    };
    const floors = Math.max(1, Math.round(h / 3)), fh = h / floors;
    for (const w of walls(p)) {
      const at = (d, off) => [w.a[0] + w.dx * d - w.nx * off, w.a[1] + w.dz * d - w.nz * off];
      quad(0, at(0, .18), at(w.l, .18), 0, h, w.l / 2, h / 2);
      quad(1, at(0, .36), at(w.l, .36), 0, h, Math.max(1, Math.round(w.l / 3.2)), floors);
      if (w.l < 8) continue;
      for (let d = 6.4; d < w.l - 3; d += 6.4) {
        const end = at(d, 4);
        if (!within(...end, p)) continue;
        quad(1, at(d, .36), end, 0, h - .05, 1.3, floors);
        for (let f = 0; f < floors; f++)
          [[1.8, .5, 1], [.9, 1.9, .5], [1.1, .75, .8]].forEach(([sx, sy, sz], n) => {
            const q = at(d - 1.2 - n * 1.6, .9 + n * .7);
            if (!within(...q, p)) return;
            const g = new T.BoxGeometry(sx, sy, sz).rotateY(w.ang).translate(q[0], f * fh + .15 + sy / 2, q[1]).toNonIndexed();
            const v = g.attributes.position.array, uv = g.attributes.uv.array;
            for (let i = 0; i < v.length / 3; i += 3)
              parts[3].push([0, 1, 2].map(j => [v[(i+j)*3], v[(i+j)*3+1], v[(i+j)*3+2], uv[(i+j)*2], uv[(i+j)*2+1]]));
          });
      }
    }
    const faces = T.ShapeUtils.triangulateShape(p.map(q => new T.Vector2(q[0], q[1])), []);
    for (let f = 0; f <= floors; f++) {
      const y = f === 0 ? .15 : f * fh - .06;
      for (const face of faces) parts[2].push(face.map(i => [p[i][0], y, p[i][1], p[i][0] / 2, p[i][1] / 2]));
    }
    return parts.map((tris, k) => {
      const mesh = new T.Mesh(new T.BufferGeometry(), mats[k]);
      mesh.receiveShadow = true;
      S.add(mesh);
      return {mesh, tris, k};
    });
  }
  function rebuild(part) {
    const pos = [], uv = [];
    for (const t of part.tris) for (const v of t) { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    part.mesh.geometry.dispose();
    part.mesh.geometry = g;
  }
  const tr = new T.Triangle(), P = new T.Vector3(), ball = new T.Vector3();
  function cut(t, r, out) {
    tr.a.fromArray(t[0]); tr.b.fromArray(t[1]); tr.c.fromArray(t[2]);
    const jag = r * (.9 + Math.random() * .2);
    if (tr.closestPointToPoint(ball, P).distanceTo(ball) > jag) return out.push(t);
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const e = [d(t[0], t[1]), d(t[1], t[2]), d(t[2], t[0])], i = e.indexOf(Math.max(...e));
    if (e[i] > .7) {
      const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = a.map((v, n) => (v + b[n]) / 2);
      cut([a, m, c], r, out);
      cut([m, b, c], r, out);
    } else if (tr.getMidpoint(P).distanceTo(ball) >= jag) out.push(t);
  }

  // Торчащие кирпичи по краям пробоин
  const boxGeo = new T.BoxGeometry(1, 1, 1), zero = new T.Matrix4().makeScale(0, 0, 0);
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), Z = new T.Vector3();
  const bricks = new T.InstancedMesh(boxGeo, brick, 900), placed = [], holes = [];
  for (let i = 0; i < 900; i++) { bricks.setMatrixAt(i, zero); }
  bricks.frustumCulled = false;
  S.add(bricks);
  let next = 0;
  const holed = (x, y, z, pad = 0) => holes.some(o => Math.hypot(x - o.x, y - o.y, z - o.z) < o.r + pad);

  function blast(at, r) {
    ball.copy(at);
    holes.push({x: at.x, y: at.y, z: at.z, r});
    placed.forEach((q, i) => { if (q && q.distanceTo(at) < r * .9) { bricks.setMatrixAt(i, zero); placed[i] = null; } });
    info.forEach((b, n) => {
      if (at.x < b.x0 - r || at.x > b.x1 + r || at.z < b.z0 - r || at.z > b.z1 + r || at.y > b.h + r) return;
      if (!made.has(n)) made.set(n, create(b));
      for (const part of made.get(n)) {
        const out = [];
        for (const t of part.tris) cut(t, r * reach[part.k], out);
        part.tris = out;
        rebuild(part);
      }
      for (const w of walls(b.p)) {
        const rx = at.x - w.a[0], rz = at.z - w.a[1], s = rx * w.dx + rz * w.dz, off = rx * w.nx + rz * w.nz;
        if (Math.abs(off) >= r) continue;
        const R = Math.sqrt(r * r - off * off);
        for (let k = 0; k < R * 14; k++) {
          const a = Math.random() * 6.28, d = s + Math.cos(a) * R, y = at.y + Math.sin(a) * R;
          if (d < 0 || d > w.l || y < .1 || y > b.h) continue;
          const q = new T.Vector3(w.a[0] + w.dx * d - w.nx * .18, y, w.a[1] + w.dz * d - w.nz * .18);
          E.set(0, w.ang, (Math.random() - .5) * .8);
          bricks.setMatrixAt(next, M.compose(q, Q.setFromEuler(E), Z.set(.35, .16, .34)));
          placed[next] = q;
          next = (next + 1) % 900;
        }
      }
    });
    bricks.instanceMatrix.needsUpdate = true;
  }

  // Объём снаружи: рамы, подоконники, цоколь, карнизы (только рядом)
  const trim = new T.InstancedMesh(boxGeo, new T.MeshStandardMaterial({color: 0xd9dde2, roughness: .8}), 5000);
  trim.frustumCulled = false;
  trim.receiveShadow = true;
  S.add(trim);
  const last = new T.Vector3(1e9, 0, 0);
  function relief() {
    let n = 0;
    const near = info.map(b => [Math.hypot((b.x0 + b.x1) / 2 - C.position.x, (b.z0 + b.z1) / 2 - C.position.z), b])
      .filter(q => q[0] < 90).sort((a, b) => a[0] - b[0]);
    for (const [, b] of near) for (const w of walls(b.p)) {
      const box = (d, y, sx, sy, depth) => {
        const x = w.a[0] + w.dx * d + w.nx * depth / 2, z = w.a[1] + w.dz * d + w.nz * depth / 2;
        if (n >= 5000 || holed(x, y, z, .2)) return;
        trim.setMatrixAt(n++, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, w.ang, 0)), Z.set(sx, sy, depth)));
      };
      for (let d = 0; d < w.l; d += 2) {
        const s = Math.min(2, w.l - d);
        box(d + s / 2, .3, s, .6, .22);
        box(d + s / 2, b.h - .08, s, .16, .4);
      }
      const u = Math.max(1, Math.round(w.l / 3.2)), f = Math.max(1, Math.round(b.h / 3));
      const cw = w.l / u, fh = b.h / f, width = cw * .51;
      for (let i = 0; i < u; i++) for (let j = 0; j < f; j++) {
        const d = (i + .5) * cw, y0 = (j + .17) * fh, y1 = (j + .77) * fh;
        box(d, y0, width + .24, .1, .3);
        box(d, y1, width + .16, .1, .18);
        for (const side of [-1, 1]) box(d + side * width / 2, (y0 + y1) / 2, .09, y1 - y0, .16);
      }
    }
    trim.count = n;
    trim.instanceMatrix.needsUpdate = true;
  }

  const flash = S.children.find(o => o.isPointLight);
  let light = 0;
  const render = comp.render.bind(comp);
  comp.render = () => {
    const hit = flash.intensity > light * .9 + 1;
    if (hit) blast(flash.position, flash.intensity / 60);
    light = flash.intensity;
    if (hit || last.distanceTo(C.position) > 20) { last.copy(C.position); relief(); }
    render();
  };
}