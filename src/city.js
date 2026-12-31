export function city({T, S, C, comp}) {
  const rnd = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };

  // ---------- Фасады ----------
  const kinds = [['#b9b7ae', 'panel'], ['#d9d5c8', 'brick'], ['#b5654a', 'brick'], ['#c7d0d6', 'panel'],
    ['#d9b25f', 'plaster'], ['#cf9a82', 'plaster'], ['#4f7d8c', 'wood'], ['#5d7a45', 'wood'], ['#8a5a34', 'wood']];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function paint(m) {
    const c = m.map.image, g = c.getContext('2d'), d = g.getImageData(14, 14, 5, 5).data, avg = [0, 0, 0];
    for (let i = 0; i < 100; i++) if (i % 4 < 3) avg[i % 4] += d[i] / 25;
    const off = k => Math.hypot(...rgb(k[0]).map((v, i) => v - avg[i]));
    const [color, type] = kinds.reduce((a, b) => off(b) < off(a) ? b : a);
    const base = rgb(color), seed = base[0] + base[2] * 3;
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    const tone = k => `rgb(${base.map(v => v * k | 0)})`;
    r(0, 0, 1024, 1024, color);
    if (type === 'brick') {
      r(0, 0, 1024, 1024, '#bdb6aa');
      for (let y = 0, row = 0; y < 1024; y += 8, row++)
        for (let x = -(row % 2) * 12; x < 1024; x += 24) r(x + 1, y + 1, 22, 6, tone(.82 + rnd(x * 7 + y + seed) * .3));
    } else if (type === 'wood') {
      for (let y = 0; y < 1024; y += 18) { r(0, y, 1024, 18, tone(.85 + rnd(y + seed) * .25)); r(0, y, 1024, 2, '#0008'); r(0, y + 2, 1024, 2, '#fff3'); }
    }
    for (let i = 0; i < 26000; i++)
      r(rnd(i) * 1024, rnd(i + .3) * 1024, 2 + rnd(i + .6) * 2, 2, i % 2 ? '#0000001c' : '#ffffff18');
    for (let i = 0; i < 90; i++) { // пятна и потёки
      const x = rnd(i + seed) * 1024, y = rnd(i + 5) * 1024, f = g.createLinearGradient(0, y, 0, y + 160);
      f.addColorStop(0, '#2a241c30'); f.addColorStop(1, '#2a241c00');
      r(x, y, 3 + rnd(i) * 14, 160, f);
    }
    for (let i = 0; i < 16; i++) {
      const x = i % 4 * 256, y = (i / 4 | 0) * 256, w = type === 'wood' ? 100 : 130, l = x + 128 - w / 2;
      if (type === 'panel') { r(x, y, 256, 5, '#45423d'); r(x, y + 5, 256, 2, '#fff5'); r(x, y, 5, 256, '#45423d'); if (rnd(i + seed) < .2) r(x + 5, y + 5, 251, 251, '#7a6a4a22'); }
      if (type === 'plaster') { r(x, y + 236, 256, 20, '#efe8d8'); r(x, y + 254, 256, 2, '#0006'); r(l - 14, y + 46, w + 28, 16, '#efe8d8'); }
      r(l - 8, y + 64, w + 16, 144, '#2226');
      r(l, y + 70, w, 130, ['#e8e8e4', '#e8e8e4', '#7a5230'][rnd(i * 3 + seed) * 3 | 0]);
      const f = g.createLinearGradient(l, y + 70, l + w, y + 200);
      f.addColorStop(0, '#55707f'); f.addColorStop(.5, '#1b2832'); f.addColorStop(1, '#33475a');
      r(l + 7, y + 77, w - 14, 116, f);
      if (rnd(i + seed + 2) < .6) r(l + 7, y + 77, (w - 14) * (.2 + rnd(i) * .3), 116, ['#d8cfc0', '#9a4a42', '#c9b27a'][i % 3] + 'cc');
      r(l + w / 2 - 3, y + 77, 6, 116, '#e4e4e0'); r(l + w / 2, y + 108, w / 2 - 7, 4, '#e4e4e0');
      r(l - 12, y + 208, w + 24, 7, '#f2f6fb'); r(l - 6, y + 215, w + 12, 26, '#1c181428');
    }
    m.map.needsUpdate = true;
    const e = m.emissiveMap.image.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 16; i++) if (rnd(i + seed + 9) < .42) {
      e.fillStyle = ['#ffc870', '#ffe7b8', '#bcd8ff'][i % 3];
      const w = type === 'wood' ? 86 : 116, x = i % 4 * 256 + 128 - w / 2, y = (i / 4 | 0) * 256 + 77;
      e.fillRect(x, y, w / 2 - 3, 116); e.fillRect(x + w / 2 + 3, y, w / 2 - 3, 116);
    }
    m.emissiveMap.needsUpdate = true;
    m.userData.hd = m.userData.photo = true;
  }
  S.traverse(o => {
    const m = o.material;
    if (m?.emissiveMap && m.map?.image?.width === 1024 && m.map.image.getContext && !m.userData.city) {
      m.userData.city = true;
      paint(m);
    }
  });

  // ---------- Объёмные детали рядом с игроком ----------
  const box = new T.BoxGeometry(1, 1, 1), MAX = 6000;
  const detail = new T.InstancedMesh(box, new T.MeshLambertMaterial(), MAX);
  const dishes = new T.InstancedMesh(new T.SphereGeometry(1, 12, 4, 0, 7, 0, .8).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({color: 0xd8dade, side: T.DoubleSide}), 300);
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), Y = new T.Vector3(0, 1, 0), col = new T.Color();
  for (const o of [detail, dishes]) { o.frustumCulled = false; o.count = 0; S.add(o); }
  detail.setColorAt(0, col);
  const within = (x, z, p) => p.reduce((c, a, i) => {
    const b = p[(i + 1) % p.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const holes = [], last = new T.Vector3(1e9, 0, 0);
  let n = 0, nd = 0;
  const gone = (x, y, z) => holes.some(h => Math.hypot(x - h.x, y - h.y, z - h.z) < h.r);

  function building([h, p], id) {
    p.forEach((a, j) => {
      const b = p[(j + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 2) return;
      const tx = dx / len, tz = dz / len;
      let nx = -tz, nz = tx;
      if (within(a[0] + dx / 2 + nx * .3, a[1] + dz / 2 + nz * .3, p)) { nx = -nx; nz = -nz; }
      const angle = Math.atan2(-dz, dx);
      // d вдоль стены, y высота, out вынос наружу
      const put = (d, y, out, w, ht, depth, color) => {
        const x = a[0] + tx * d + nx * out, z = a[1] + tz * d + nz * out;
        if (n >= MAX || gone(x, y, z)) return;
        detail.setMatrixAt(n, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, angle), Z.set(w, ht, depth)));
        detail.setColorAt(n++, col.set(color));
      };
      for (let d = 0; d < len; d += 3) {
        const s = Math.min(3, len - d);
        put(d + s / 2, h + .12, .06, s, .28, .45, 0x6d7076);
        put(d + s / 2, .28, .06, s, .56, .14, 0x55524e);
      }
      put(.2, h / 2, .12, .12, h, .12, 0x8b9096); // водосток
      const u = Math.max(1, Math.round(len / 3.2)), floors = Math.max(1, Math.round(h / 3)), cw = len / u, fh = h / floors;
      for (let i = 0; i < u; i++) for (let f = 0; f < floors; f++) {
        const d = (i + .5) * cw, y0 = (f + .22) * fh, y1 = (f + .73) * fh, mid = (y0 + y1) / 2, ww = cw * .51;
        const q = rnd(id * 31 + j * 7 + i * 3 + f * 17);
        const entrance = f === 0 && h >= 9 && len > 14 && i % 5 === 2;
        if (entrance) {
          put(d, 1.15, .06, 1.35, 2.3, .1, [0x5a2f22, 0x2f4a3a, 0x3a3f4a][id % 3]);
          put(d + .45, 1.1, .14, .06, .3, .06, 0xc9ccd0);
          put(d, 2.55, .7, 2.3, .16, 1.4, 0x8d8a84);
          put(d, .1, .6, 2, .2, 1.1, 0x77746e);
          for (const s of [-1.05, 1.05]) put(d + s, 1.25, 1.3, .07, 2.5, .07, 0x3b3f44);
          put(d, 2.4, .12, .3, .14, .14, 0xffe2a0);
          if (i === 2) put(d + 2.2, .6, 1.8, 1.4, 1.2, .9, 0x2f5a3c);
          continue;
        }
        for (const s of [-1, 1]) put(d + s * ww / 2, mid, .05, .08, y1 - y0 + .1, .1, 0xe6e6e2);
        put(d, y1 + .04, .07, ww + .16, .09, .14, 0xe6e6e2);
        put(d, y0 - .05, .13, ww + .28, .07, .28, 0xcfd4da);
        if (f === 0 && h >= 9 && i % 2) put(d, .32, .15, .7, .28, .06, 0x1a1c20);
        if (f && h >= 9 && q < .28) { // балкон
          const c = [0x8fa6b4, 0xb9b4a6, 0x9a6b52, 0xd6d3cb][q * 50 & 3], bw = cw * .78;
          put(d, y0 - .2, .55, bw, .12, 1.1, 0x8a8781);
          put(d, y0 + .3, 1.07, bw, .9, .07, c);
          for (const s of [-1, 1]) put(d + s * bw / 2, y0 + .3, .55, .07, .9, 1.05, c);
          if (q < .13) {
            for (let k = 0; k <= 3; k++) put(d - bw / 2 + k * bw / 3, mid + .25, 1.07, .06, y1 - y0 - .2, .06, 0xeeeeea);
            put(d, y1 + .15, .55, bw + .1, .08, 1.15, 0x777a80);
          }
        } else if (f && q > .9) {
          put(d + ww / 2 + .35, y0 + .1, .18, .75, .5, .32, 0xe4e4e0);
          put(d + ww / 2 + .25, y0 + .1, .35, .34, .34, .02, 0x33363b);
        } else if (f && q > .87 && nd < 300) {
          const x = a[0] + tx * (d + cw * .4) + nx * .25, z = a[1] + tz * (d + cw * .4) + nz * .25;
          if (!gone(x, mid, z)) dishes.setMatrixAt(nd++, M.compose(P.set(x, mid, z), Q.setFromAxisAngle(Y, Math.atan2(-nx, -nz)), Z.set(.55, .55, .55)));
        }
      }
    });
  }
  function rebuild() {
    let cfg = {};
    try { cfg = JSON.parse(localStorage.getItem('gfx')) || {}; } catch (e) {}
    const range = cfg.details ? 90 : 45;
    n = nd = 0;
    MAP.b.map((b, i) => [Math.hypot(b[1][0][0] - C.position.x, b[1][0][1] - C.position.z), b, i])
      .filter(q => q[0] < range).sort((a, b) => a[0] - b[0]).forEach(q => building(q[1], q[2]));
    detail.count = n;
    dishes.count = nd;
    for (const o of [detail, dishes]) o.instanceMatrix.needsUpdate = true;
    detail.instanceColor.needsUpdate = true;
  }
  setTimeout(() => {
    const blast = window.podBlast;
    window.podBlast = (at, r) => { blast?.(at, r); holes.push({x: at.x, y: at.y, z: at.z, r: r + .4}); if (holes.length > 80) holes.shift(); last.x = 1e9; };
  });
  let frame = 0;
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (frame++ % 10 === 0 && Math.hypot(C.position.x - last.x, C.position.z - last.z) > 15) {
      last.copy(C.position);
      rebuild();
    }
    detail.visible = dishes.visible = C.position.y < 80;
    render();
  };
}