import TEX from './tex.js';

export async function photo({T, R, S, C, comp, car, trunk, crown, drive}) {
  const set = {};
  for (const [name, maps] of Object.entries(TEX)) {
    set[name] = {};
    for (const [k, url] of Object.entries(maps)) {
      const img = new Image();
      img.src = url;
      await img.decode();
      set[name][k] = img;
    }
  }
  function data(img, rep) {
    const t = new T.Texture(img);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.copy(rep);
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  function apply(m, name, mode = 'source-over', rep) {
    const p = set[name], c = m?.map?.image;
    if (!p || !c?.getContext || m.userData.photo) return;
    m.userData.photo = true;
    const g = c.getContext('2d');
    g.globalCompositeOperation = mode;
    g.globalAlpha = mode === 'source-over' ? 1 : .75;
    const step = c.width > 512 ? 256 : c.width;
    for (let x = 0; x < c.width; x += step) for (let y = 0; y < c.height; y += step) g.drawImage(p.c, x, y, step, step);
    m.map.needsUpdate = true;
    const r = rep || m.map.repeat;
    m.normalMap = data(p.n, r);
    if (!m.emissiveMap) m.roughnessMap = data(p.r, r);
    m.bumpMap = m.aoMap = m.metalnessMap = null;
    m.metalness = 0;
    m.needsUpdate = true;
  }
  const ground = S.children.find(o => o.isMesh && o.geometry.type === 'PlaneGeometry');
  function upgrade() {
    apply(ground.material, 'snow');
    apply(trunk.material, 'bark');
    S.traverse(o => {
      const m = o.material, img = m?.map?.image;
      if (!img) return;
      if (img.width === 1024 && m.emissiveMap) apply(m, 'concrete', 'overlay', new T.Vector2(1, 1));
      if (img.width === 512 && img.height === 1024) apply(m, 'asphalt', 'overlay', new T.Vector2(2, 2));
      if (o.isInstancedMesh && o.instanceMatrix.count === 900) apply(m, 'brick');
    });
  }
  upgrade();

  const snowMat = new T.MeshStandardMaterial({color: 0xf2f6ff, roughness: .85});
  if (set.snow) {
    snowMat.map = data(set.snow.c, new T.Vector2(1, 1));
    snowMat.map.colorSpace = T.SRGBColorSpace;
    snowMat.normalMap = data(set.snow.n, new T.Vector2(1, 1));
  }
  function inst(geo, m, n) {
    const o = new T.InstancedMesh(geo, m, n);
    o.frustumCulled = false;
    o.receiveShadow = true;
    o.count = 0;
    S.add(o);
    return o;
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  const place = (o, i, x, y, z, a, sx, sy, sz) =>
    o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, a), Z.set(sx, sy, sz)));
  const rnd = i => { const s = Math.sin(i * 61.7) * 43758.5; return s - Math.floor(s); };

  // Сугробы вдоль домов и обочин
  const drifts = inst(new T.IcosahedronGeometry(1, 2), snowMat, 1500);
  const within = (x, z, p) => p.reduce((c, a, i) => {
    const q = p[(i + 1) % p.length];
    return (a[1] > z) !== (q[1] > z) && x < (q[0] - a[0]) * (z - a[1]) / (q[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const spots = [];
  function line(a, b, off, step, poly) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    for (let d = step / 2; d < l; d += step) for (const side of [-1, 1]) {
      const x = a[0] + dx * d / l - dz / l * off * side, z = a[1] + dz * d / l + dx / l * off * side;
      if (!poly || !within(x, z, poly)) spots.push({x, z, a: Math.atan2(-dz, dx)});
    }
  }
  for (const [, p] of MAP.b) p.forEach((a, i) => line(a, p[(i + 1) % p.length], .7, 4, p));
  for (const [w, p] of MAP.r) if (w >= 4) for (let i = 1; i < p.length; i++) line(p[i - 1], p[i], w / 2 + 1, 6);
  const last = new T.Vector3(1e9, 0, 0);
  function fill() {
    let n = 0;
    spots.forEach((s, i) => {
      if (n >= 1500 || Math.abs(s.x - C.position.x) > 90 || Math.abs(s.z - C.position.z) > 90) return;
      place(drifts, n++, s.x, 0, s.z, s.a, 1.5 + rnd(i), .3 + rnd(i + 1) * .5, .7 + rnd(i + 2) * .5);
    });
    drifts.count = n;
    drifts.instanceMatrix.needsUpdate = true;
  }

  // Снежные шапки на елях, гуще снегопад
  const caps = inst(new T.ConeGeometry(.75, 1.4, 10).translate(0, 7, 0), snowMat, crown.count);
  caps.count = crown.count;
  let version = -1;
  S.children.find(o => o.isPoints && o.material.isShaderMaterial)?.geometry.setDrawRange(0, 9000);

  // Следы шин
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#4a5568aa';
  g.fillRect(8, 0, 48, 64);
  g.fillStyle = '#20283499';
  for (let y = 0; y < 64; y += 16) { g.fillRect(8, y, 22, 7); g.fillRect(34, y + 8, 22, 7); }
  const tracks = inst(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({
    map: new T.CanvasTexture(c), transparent: true, depthWrite: false, roughness: .6,
    polygonOffset: true, polygonOffsetFactor: -6}), 2000);
  let next = 0;
  const prev = car.position.clone();

  const render = comp.render.bind(comp);
  let tick = 0;
  comp.render = () => {
    const dx = car.position.x - prev.x, dz = car.position.z - prev.z, len = Math.hypot(dx, dz);
    if (len > 5 || !drive()) prev.copy(car.position);
    else if (len > .5) {
      const a = car.rotation.y, dir = Math.atan2(dx, dz);
      for (const side of [-.84, .84]) {
        const x = (prev.x + car.position.x) / 2 + Math.cos(a) * side + Math.sin(a) * 1.44;
        const z = (prev.z + car.position.z) / 2 - Math.sin(a) * side + Math.cos(a) * 1.44;
        place(tracks, next, x, .13, z, dir, .32, 1, len + .05);
        next = (next + 1) % 2000;
        tracks.count = Math.min(2000, tracks.count + 1);
      }
      tracks.instanceMatrix.needsUpdate = true;
      prev.copy(car.position);
    }
    if (last.distanceTo(C.position) > 25) { last.copy(C.position); fill(); }
    if (tick++ % 30 === 0) {
      upgrade();
      if (version !== crown.instanceMatrix.version) {
        version = crown.instanceMatrix.version;
        caps.instanceMatrix.array.set(crown.instanceMatrix.array.subarray(0, caps.count * 16));
        caps.instanceMatrix.needsUpdate = true;
      }
    }
    render();
  };
}