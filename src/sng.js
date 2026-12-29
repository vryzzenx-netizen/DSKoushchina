export function sng({T, R, S, walls}) {
  const rnd = i => { const s = Math.sin(i * 77.7) * 43758.5; return s - Math.floor(s); };
  // [цвет стены, тип, цвет рамы]
  const kinds = [
    ['#b9b7ae', 'panel', '#eee'], ['#d9d5c8', 'brick', '#eee'], ['#b5654a', 'brick', '#eee'],
    ['#c7d0d6', 'panel', '#fff'], ['#d9b25f', 'plaster', '#f4efe0'], ['#cf9a82', 'plaster', '#f4efe0'],
    ['#4f7d8c', 'wood', '#fff'], ['#5d7a45', 'wood', '#fff'], ['#8a5a34', 'wood', '#cfe3f5']];
  function canvas(base, draw, color = true) {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    r(0, 0, 1024, 1024, base);
    draw(r);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(.25, .25);
    t.anisotropy = R.capabilities.getMaxAnisotropy();
    if (color) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const each = fn => { for (let i = 0; i < 16; i++) fn((i % 4) * 256, Math.floor(i / 4) * 256, i); };
  const mats = kinds.map(([wall, type, frame], v) => {
    const map = canvas(wall, r => {
      for (let i = 0; i < 12000; i++) r(rnd(i) * 1024, rnd(i + .5) * 1024, 3, 3, i % 2 ? '#0002' : '#fff2');
      if (type === 'brick') for (let y = 0; y < 1024; y += 20) {
        r(0, y, 1024, 3, '#0003');
        for (let x = (y / 20 % 2) * 20; x < 1024; x += 40) r(x, y, 3, 20, '#0003');
      }
      if (type === 'wood') for (let y = 0; y < 1024; y += 24) { r(0, y, 1024, 4, '#0006'); r(0, y + 4, 1024, 3, '#fff3'); }
      for (let i = 0; i < 40; i++) r(rnd(i + v) * 1024, rnd(i + 9) * 1024, 6, 60 + rnd(i) * 150, '#0001');
      each((x, y, i) => {
        if (type === 'panel') { r(x, y, 256, 6, '#555'); r(x, y, 6, 256, '#555'); }
        if (type === 'plaster') r(x, y + 240, 256, 16, '#f4efe0');
        const w = type === 'wood' ? 100 : 130, l = x + 128 - w / 2;
        r(l - 12, y + 58, w + 24, 154, frame);
        if (type === 'wood') { r(l - 24, y + 36, w + 48, 22, frame); r(l - 44, y + 70, 30, 130, '#0006'); r(l + w + 14, y + 70, 30, 130, '#0006'); }
        r(l, y + 70, w, 130, i % 5 === 2 ? '#6b7f8c' : '#24333f');
        r(l + w / 2 - 4, y + 70, 8, 130, frame); r(l + w / 2, y + 105, w / 2, 6, frame);
        if (i % 3 === 0) r(l, y + 70, w / 3, 130, ['#c9b79a', '#a33', '#ddd'][i % 9 / 3]);
        r(l - 16, y + 212, w + 32, 9, '#f2f6fb');
      });
    });
    const glow = canvas('#000', r => each((x, y, i) => {
      if (rnd(i + v * 20) < .45) r(x + 75, y + 70, 106, 130, ['#ffc870', '#ffe7b8', '#bcd8ff'][i % 3]);
    }));
    const rough = canvas('#eee', r => each((x, y) => r(x + 70, y + 70, 116, 130, '#333')), false);
    return new T.MeshStandardMaterial({map, bumpMap: map, roughnessMap: rough, roughness: 1,
      emissive: 0xffffff, emissiveMap: glow, side: T.DoubleSide});
  });

  S.children.filter(o => o.isMesh && !o.isInstancedMesh && o.material !== walls &&
    o.material.emissiveMap && o.geometry.type === 'BufferGeometry').forEach(o => S.remove(o));

  const data = kinds.map(() => [[], []]);
  MAP.b.forEach((house, i) => {
    const [h, p] = house;
    const pick = (from, count) => from + Math.floor(rnd(i) * count);
    const v = h >= 24 ? 3 : h >= 12 ? pick(0, 3) : h <= 9 && p.length <= 6 ? pick(6, 3) : pick(4, 2);
    house[2] = parseInt(kinds[v][0].slice(1), 16);
    const [pos, uv] = data[v];
    p.forEach(([x1, z1], j) => {
      const [x2, z2] = p[(j + 1) % p.length];
      const u = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3.2)), f = Math.max(1, Math.round(h / 3));
      pos.push(x1,0,z1, x2,0,z2, x2,h,z2, x1,0,z1, x2,h,z2, x1,h,z1);
      uv.push(0,0, u,0, u,f, 0,0, u,f, 0,f);
    });
  });
  data.forEach(([pos, uv], v) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const o = new T.Mesh(g, mats[v]);
    o.castShadow = o.receiveShadow = true;
    o.onBeforeRender = () => mats[v].emissiveIntensity = walls.emissiveIntensity;
    S.add(o);
  });
}