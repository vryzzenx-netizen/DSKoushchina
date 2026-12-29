import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function extra({T, R, S, comp, walls, trunk, crown, car, paint, dark, ice, me, drive, yaw}) {
  // Разрешение и тени
  const ratio = Math.min(devicePixelRatio, 2); // если тормозит, поставь 1.5
  R.setPixelRatio(ratio);
  comp.setPixelRatio(ratio);
  S.children.find(o => o.isDirectionalLight).shadow.mapSize.set(2048, 2048);

  // Рисование текстур
  const rnd = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  function tex(base, draw, rep = 1, color = true) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    rect(0, 0, 512, 512, base);
    for (let i = 0; i < 9000; i++)
      rect(rnd(i) * 512, rnd(i + .3) * 512, 2, 2, i % 2 ? '#0002' : '#fff2');
    draw(rect);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.anisotropy = R.capabilities.getMaxAnisotropy();
    if (color) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const mat = (map, rough = .8, more = {}) =>
    new T.MeshStandardMaterial({map, bumpMap: map, bumpScale: 1, roughness: rough, side: T.DoubleSide, ...more});

  // 8 фасадов: кирпич, доски, панели
  const colors = ['#9a4f3f', '#b98b5e', '#8b5a35', '#5f7f8f', '#c9c2b2', '#9aa58c', '#d1a95a', '#a8a9ad'];
  const kind = [0, 0, 1, 1, 2, 2, 2, 2];
  const facades = colors.map((col, v) => {
    const map = tex(col, r => {
      if (kind[v] === 0) for (let y = 0; y < 512; y += 32) {
        r(0, y, 512, 4, '#ddd8');
        for (let x = (y / 32 % 2) * 32; x < 512; x += 64) r(x, y, 4, 32, '#ddd8');
      }
      if (kind[v] === 1) for (let y = 0; y < 512; y += 40) { r(0, y, 512, 5, '#0007'); r(0, y + 5, 512, 3, '#fff4'); }
      if (kind[v] === 2) { r(0, 0, 512, 8, '#0006'); r(0, 0, 8, 512, '#0006'); }
      r(146, 116, 220, 270, v % 2 ? '#eee' : '#4a3426');
      r(160, 130, 192, 242, '#243647');
      r(252, 130, 8, 242, '#ddd'); r(160, 220, 192, 8, '#ddd');
      r(136, 386, 240, 18, '#f4f8ff');
    });
    const rough = tex('#ddd', r => r(160, 130, 192, 242, '#222'), 1, false);
    const glow = tex('#000', r => { if (v % 3 !== 2) r(160, 130, 192, 242, v % 2 ? '#ffc36b' : '#ffe2a8'); });
    return mat(map, 1, {roughnessMap: rough, emissive: 0xffffff, emissiveMap: glow});
  });
  const roofs = ['#7a2f28', '#3d5a45', '#4a4f5c', '#e8eef5'].map((col, v) => mat(tex(col, r => {
    if (v === 2) for (let y = 0; y < 512; y += 48) {
      r(0, y, 512, 6, '#0008');
      for (let x = (y / 48 % 2) * 32; x < 512; x += 64) r(x, y, 4, 48, '#0006');
    } else if (v < 2) for (let x = 0; x < 512; x += 64) { r(x, 0, 8, 512, '#fff5'); r(x + 8, 0, 6, 512, '#0006'); }
  }), v < 2 ? .45 : .8));

  // Делим дома по вариантам; маленьким прямоугольным делаем скатную крышу
  const at = S.children.findIndex(o => o.material === walls);
  const [wall, roof, road] = S.children.slice(at, at + 3);
  const wp = wall.geometry.attributes.position.array, wu = wall.geometry.attributes.uv.array;
  const rp = roof.geometry.attributes.position.array;
  const W = facades.map(() => [[], []]), F = roofs.map(() => [[], []]);
  let wo = 0, ro = 0;
  MAP.b.forEach(([h, p], i) => {
    const w = W[Math.floor(rnd(i) * 8)], f = F[Math.floor(rnd(i + .5) * 4)], n = p.length * 6;
    for (let k = wo; k < wo + n; k++) {
      w[0].push(wp[k * 3], wp[k * 3 + 1], wp[k * 3 + 2]);
      w[1].push(wu[k * 2], wu[k * 2 + 1]);
    }
    wo += n;
    const flat = T.ShapeUtils.triangulateShape(p.map(q => new T.Vector2(...q)), []).length * 3;
    const add = (x, y, z) => { f[0].push(x, y, z); f[1].push(x / 4, z / 4); };
    if (p.length === 4 && h <= 9) {
      const cx = (p[0][0] + p[2][0]) / 2, cz = (p[0][1] + p[2][1]) / 2;
      p.forEach((a, j) => {
        const b = p[(j + 1) % 4];
        add(a[0], h, a[1]); add(b[0], h, b[1]); add(cx, h + 2.2, cz);
      });
    } else for (let k = ro; k < ro + flat; k++) add(rp[k * 3], rp[k * 3 + 1], rp[k * 3 + 2]);
    ro += flat;
  });
  function build([pos, uv], m) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const o = new T.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    S.add(o);
    return o;
  }
  W.forEach((d, i) => build(d, facades[i]).onBeforeRender = () => facades[i].emissiveIntensity = walls.emissiveIntensity);
  F.forEach((d, i) => build(d, roofs[i]));
  S.remove(wall, roof);

  // Дороги, снег, лёд, ели
  road.material = mat(tex('#4d525a', r => {
    r(0, 0, 50, 512, '#dfe6ee'); r(462, 0, 50, 512, '#dfe6ee');
    r(248, 0, 16, 256, '#e8d56a');
  }), .55, {polygonOffset: true, polygonOffsetFactor: -2});
  S.children.find(o => o.isMesh).material = mat(tex('#e4ebf4', r => {
    for (let i = 0; i < 500; i++) r(rnd(i + 7) * 512, rnd(i + 9) * 512, 5, 5, i % 3 ? '#fff' : '#b9c8dc');
  }, 800), .75);
  ice.material.map = tex('#a9cde6', r => {
    for (let i = 0; i < 40; i++) r(rnd(i) * 512, rnd(i + 2) * 512, rnd(i + 4) * 150, 3, '#fff');
  }, 2);
  trunk.material = mat(tex('#57402f', r => { for (let x = 0; x < 512; x += 40) r(x, 0, 12, 512, '#0008'); }));
  crown.material = mat(tex('#244b3a', r => {
    for (let i = 0; i < 1500; i++) r(rnd(i) * 512, rnd(i + 1) * 512, 3, 18, i % 5 ? '#3f7a55' : '#eef4ff');
  }, 2));
  crown.geometry = mergeGeometries([[2.3, 3, 3], [1.8, 2.7, 4.7], [1.2, 2.4, 6.3]]
    .map(([r, h, y]) => new T.ConeGeometry(r, h, 10).translate(0, y, 0)));

  // Машина
  paint.map = tex('#b51d28', r => { r(0, 250, 512, 12, '#ddd'); r(170, 0, 4, 512, '#0008'); r(340, 0, 4, 512, '#0008'); });
  dark.map = tex('#24272c', r => { for (let x = 0; x < 512; x += 48) r(x, 0, 20, 512, '#000a'); });
  const lens = tex('#fff', r => { for (let x = 0; x < 512; x += 64) r(x, 0, 8, 512, '#999'); });
  car.children.forEach(o => {
    if (o.geometry?.parameters?.width === .35) o.material.map = o.material.emissiveMap = lens;
  });

  // Карта и телепорт
  const bg = document.createElement('canvas');
  bg.width = 1500; bg.height = 1200;
  const b = bg.getContext('2d');
  b.fillStyle = '#e9eef5'; b.fillRect(0, 0, 1500, 1200);
  b.setTransform(.5, 0, 0, .5, 750, 600);
  const path = p => { b.beginPath(); p.forEach(q => b.lineTo(q[0], q[1])); };
  b.fillStyle = '#8fbf8f'; MAP.f.forEach(p => { path(p); b.fill(); });
  b.fillStyle = '#9a6b5a'; MAP.b.forEach(([, p]) => { path(p); b.fill(); });
  b.strokeStyle = '#555';
  MAP.r.forEach(([w, p]) => { b.lineWidth = w; path(p); b.stroke(); });

  const el = (tag, css, text = '') => {
    const e = document.body.appendChild(document.createElement(tag));
    e.style.cssText = 'position:fixed;' + css;
    e.textContent = text;
    return e;
  };
  const mini = el('canvas', 'right:10px;bottom:10px;width:150px;height:120px;border:2px solid #fff');
  const big = el('canvas', 'left:50%;top:50%;transform:translate(-50%,-50%);height:94vh;width:117.5vh;display:none;z-index:2');
  const go = el('button', 'left:10px;top:45%;z-index:3;display:none', 'Телепорт');
  const close = el('button', 'right:10px;top:45%;z-index:3;display:none', 'Закрыть');
  mini.width = big.width = 750; mini.height = big.height = 600;
  let point = null;
  function draw(c) {
    const g = c.getContext('2d');
    g.drawImage(bg, 0, 0, 750, 600);
    const dot = (x, z, col) => {
      g.fillStyle = col; g.beginPath(); g.arc(375 + x / 4, 300 + z / 4, 10, 0, 7); g.fill();
    };
    dot(me.x, me.z, '#06f');
    dot(me.x - Math.sin(yaw()) * 60, me.z - Math.cos(yaw()) * 60, '#0cf');
    if (car.visible) dot(car.position.x, car.position.z, '#f80');
    if (point) dot(point[0], point[1], '#f00');
  }
  setInterval(() => draw(big.style.display === 'none' ? mini : big), 200);
  const open = on => { for (const e of [big, go, close]) e.style.display = on ? 'block' : 'none'; };
  mini.onclick = () => open(true);
  close.onclick = () => open(false);
  big.onclick = e => {
    const r = big.getBoundingClientRect();
    point = [((e.clientX - r.left) / r.width - .5) * 3000, ((e.clientY - r.top) / r.height - .5) * 2400];
  };
  const inside = (x, z, p) => p.reduce((c, a, i) => {
    const q = p[(i + 1) % p.length];
    return (a[1] > z) !== (q[1] > z) && x < (q[0] - a[0]) * (z - a[1]) / (q[1] - a[1]) + a[0] ? !c : c;
  }, false);
  go.onclick = () => {
    if (!point) return;
    let [x, z] = point;
    if (MAP.b.some(([, p]) => inside(x, z, p))) {
      // точка внутри дома: переносим на ближайшую дорогу
      let best = 1e9;
      for (const [, p] of MAP.r) for (const q of p) {
        const d = Math.hypot(q[0] - point[0], q[1] - point[1]);
        if (d < best) { best = d; [x, z] = q; }
      }
    }
    me.set(x, 0, z);
    if (drive()) car.position.set(x, 0, z);
    point = null;
    open(false);
  };
}