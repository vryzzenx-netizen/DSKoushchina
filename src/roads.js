export function roads({T, R, S}) {
  S.children.filter(o => o.isMesh && o.material.polygonOffset).forEach(o => S.remove(o));
  function mat(lines) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 1024;
    const g = c.getContext('2d');
    const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    rect(0, 0, 512, 1024, '#45484e');
    for (let i = 0; i < 14000; i++) rect(Math.random() * 512, Math.random() * 1024, 3, 3, i % 2 ? '#0004' : '#fff2');
    lines(rect);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = R.capabilities.getMaxAnisotropy();
    return new T.MeshStandardMaterial({map: t, roughness: .7, side: T.DoubleSide});
  }
  const edges = r => { r(0, 0, 22, 1024, '#dfe6ee'); r(490, 0, 22, 1024, '#dfe6ee'); r(40, 0, 8, 1024, '#eee'); r(464, 0, 8, 1024, '#eee'); };
  const mats = {
    plain: mat(() => {}),
    path: mat(r => r(0, 0, 512, 1024, '#cfd6dfcc')),
    two: mat(r => { edges(r); r(251, 0, 10, 384, '#eee'); }),
    four: mat(r => {
      edges(r); r(243, 0, 7, 1024, '#eee'); r(262, 0, 7, 1024, '#eee');
      r(146, 0, 7, 384, '#eee'); r(359, 0, 7, 384, '#eee');
    })
  };
  const chunks = new Map();
  function push(m, x, z, verts) {
    const k = m + ',' + Math.floor(x / 200) + ',' + Math.floor(z / 200);
    if (!chunks.has(k)) chunks.set(k, {m, pos: [], uv: []});
    const c = chunks.get(k);
    for (const [px, py, pz, u, v] of verts) { c.pos.push(px, py, pz); c.uv.push(u, v); }
  }
  // скругление поворотов
  function smooth(p) {
    const out = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const b = p[i];
      const [s, e] = [p[i - 1], p[i + 1]].map(q => {
        const l = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, t = Math.min(10, l / 2) / l;
        return [b[0] + (q[0] - b[0]) * t, b[1] + (q[1] - b[1]) * t];
      });
      for (let j = 0; j <= 6; j++) {
        const t = j / 6, u = 1 - t;
        out.push([0, 1].map(n => u * u * s[n] + 2 * u * t * b[n] + t * t * e[n]));
      }
    }
    out.push(p[p.length - 1]);
    return out.filter((q, i) => !i || Math.hypot(q[0] - out[i - 1][0], q[1] - out[i - 1][1]) > .1);
  }
  const nodes = new Map();
  for (const [w, raw] of MAP.r) {
    raw.forEach(q => {
      if (w < 4) return;
      const k = q.join(), n = nodes.get(k) || {q, w: 0, count: 0};
      n.w = Math.max(n.w, w); n.count++;
      nodes.set(k, n);
    });
    const p = smooth(raw), y = .06 + w * .002;
    const type = w < 4 ? 'path' : w < 6 ? 'plain' : w < 10 ? 'two' : 'four';
    const sides = p.map((q, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2];
    });
    let v = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], [ax, az] = sides[i - 1], [bx, bz] = sides[i];
      const v2 = v + Math.hypot(b[0] - a[0], b[1] - a[1]) / 8;
      const A = [a[0] + ax, y, a[1] + az, 0, v], B = [a[0] - ax, y, a[1] - az, 1, v];
      const C = [b[0] - bx, y, b[1] - bz, 1, v2], D = [b[0] + bx, y, b[1] + bz, 0, v2];
      push(type, a[0], a[1], [A, B, C, A, C, D]);
      v = v2;
    }
  }
  // перекрёстки без разметки
  for (const {q, w, count} of nodes.values()) {
    if (count < 2) continue;
    for (let i = 0; i < 16; i++) {
      const rim = j => {
        const x = q[0] + Math.cos(j / 16 * 6.283) * w / 2, z = q[1] + Math.sin(j / 16 * 6.283) * w / 2;
        return [x, .095, z, x / 8, z / 8];
      };
      push('plain', q[0], q[1], [[q[0], .095, q[1], q[0] / 8, q[1] / 8], rim(i), rim(i + 1)]);
    }
  }
  for (const {m, pos, uv} of chunks.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const mesh = new T.Mesh(g, mats[m]);
    mesh.material.side = T.FrontSide;
    mesh.material.side = T.DoubleSide;
    mesh.receiveShadow = true;
    S.add(mesh);
  }
}