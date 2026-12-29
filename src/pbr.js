import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export function pbrAll({T, R, S, car}) {
  const rnd = i => { const s = Math.sin(i * 53.3) * 43758.5; return s - Math.floor(s); };
  function tex(base, draw, color = true) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    rect(0, 0, 512, 512, base);
    draw(rect);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = R.capabilities.getMaxAnisotropy();
    if (color) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const speckle = (n, size) => r => {
    for (let i = 0; i < n; i++) r(rnd(i) * 512, rnd(i + .5) * 512, size, size, i % 2 ? '#0001' : '#fff1');
  };

  // Машина
  const lamp = car.children.find(o => o.geometry?.parameters?.width === .35).material;
  car.children.filter(o => o.material?.isMeshStandardMaterial).forEach(o => car.remove(o));
  const env = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
  const std = (map, roughness, metalness, more = {}) =>
    new T.MeshStandardMaterial({map, roughness, metalness, envMap: env, ...more});
  const paint = new T.MeshPhysicalMaterial({map: tex('#a5121f', speckle(30000, 2)),
    roughness: .3, metalness: .55, clearcoat: 1, clearcoatRoughness: .08, envMap: env});
  paint.map.repeat.set(2, 2);
  const plastic = std(tex('#1b1d21', speckle(20000, 4)), .65, .1);
  const chrome = std(tex('#d5d9de', r => { for (let y = 0; y < 512; y += 6) r(0, y, 512, 2, '#0001'); }), .2, 1);
  const rubber = std(tex('#17181a', r => {
    for (let x = 0; x < 512; x += 32) { r(x, 0, 10, 512, '#000'); r(x + 10, 250, 22, 12, '#000'); }
  }), .9, 0);
  const red = std(tex('#c01018', r => { for (let x = 0; x < 512; x += 64) r(x, 0, 12, 512, '#500'); }),
    .25, .1, {emissive: 0x550000});
  const plate = std(tex('#eee', r => {
    r(0, 0, 512, 40, '#111'); r(0, 472, 512, 40, '#111');
    for (let i = 0; i < 6; i++) r(50 + i * 72, 130, 44, 250, '#111');
  }), .5, .2);
  const glass = std(null, .05, .2, {color: 0x9fc4d8, transparent: true, opacity: .18, side: T.DoubleSide, depthWrite: false});

  function add(geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = m !== glass;
    o.receiveShadow = true;
    car.add(o);
    return o;
  }
  const box = (w, h, d, m, x, y, z) => add(new T.BoxGeometry(w, h, d), m, x, y, z);

  const s = new T.Shape();
  s.moveTo(-2.15, .45);
  s.lineTo(-1.92, .45); s.absarc(-1.4, .45, .52, Math.PI, 0, true);
  s.lineTo(.88, .45); s.absarc(1.4, .45, .52, Math.PI, 0, true);
  for (const p of [[2.15, .45], [2.2, 1.05], [1.5, 1.18], [-.85, 1.18], [-2, .98], [-2.18, .72]]) s.lineTo(...p);
  add(new T.ExtrudeGeometry(s, {depth: 1.85, bevelSize: .06, bevelThickness: .08, bevelSegments: 4, curveSegments: 16})
    .rotateY(-Math.PI / 2).translate(.925, 0, 0), paint);

  // Стойки, крыша и стёкла
  const span = (a, b) => [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.atan2(b[0] - a[0], b[1] - a[1]),
    (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (const [a, b] of [[[-.85, 1.18], [-.35, 1.95]], [[.45, 1.18], [.45, 1.95]], [[1.6, 1.18], [1.2, 1.95]]]) {
    const [l, angle, z, y] = span(a, b);
    for (const x of [-.86, .86]) box(.08, l, .08, plastic, x, y, z).rotation.x = angle;
    if (a[0] !== .45) add(new T.PlaneGeometry(1.66, l), glass, 0, y, z).rotation.x = angle;
  }
  box(1.82, .09, 1.65, paint, 0, 1.98, .43);
  for (const x of [-.87, .87]) add(new T.PlaneGeometry(1.9, .76), glass, x, 1.57, .4).rotation.y = Math.PI / 2;

  // Салон, бамперы, фары, номера, зеркала
  box(1.7, .18, .35, plastic, 0, 1.2, -.72);
  add(new T.TorusGeometry(.2, .03, 8, 24), plastic, -.4, 1.3, -.5).rotation.x = -.4;
  for (const z of [-2.2, 2.22]) {
    box(2, .24, .18, plastic, 0, .55, z);
    box(.55, .14, .02, plate, 0, .58, z + Math.sign(z) * .1);
  }
  box(.9, .2, .04, chrome, 0, .82, -2.24);
  for (const x of [-.68, .68]) {
    box(.36, .18, .08, lamp, x, .85, -2.22);
    box(.34, .2, .08, red, x, .9, 2.24);
    box(.22, .15, .1, paint, x * 1.6, 1.3, -.72);
  }

  // Колёса
  for (const x of [-.95, .95]) for (const z of [-1.4, 1.4]) {
    add(new T.CylinderGeometry(.45, .45, .32, 32).rotateZ(Math.PI / 2), rubber, x, .45, z);
    const out = x + Math.sign(x) * .17;
    add(new T.TorusGeometry(.27, .035, 8, 32).rotateY(Math.PI / 2), chrome, out, .45, z);
    for (let i = 0; i < 5; i++) box(.03, .52, .06, chrome, out, .45, z).rotation.x = i * Math.PI / 5;
    add(new T.CylinderGeometry(.09, .09, .08, 16).rotateZ(Math.PI / 2), chrome, out, .45, z);
  }

  // PBR-карты для всех материалов из их цветовых текстур
  const cache = new Map();
  function maps(src) {
    const img = src.image, w = img.width, h = img.height;
    const d = img.getContext('2d').getImageData(0, 0, w, h).data;
    const lum = (x, y) => {
      const i = (((y + h) % h) * w + (x + w) % w) * 4;
      return (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255;
    };
    const make = fn => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d'), out = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.data.set([...fn(x, y), 255], (y * w + x) * 4);
      g.putImageData(out, 0, 0);
      const t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.copy(src.repeat);
      t.anisotropy = 4;
      return t;
    };
    const normal = make((x, y) => {
      const nx = (lum(x - 1, y) - lum(x + 1, y)) * 2, ny = (lum(x, y + 1) - lum(x, y - 1)) * 2;
      const l = Math.hypot(nx, ny, 1);
      return [nx / l, ny / l, 1 / l].map(v => v * 127.5 + 127.5);
    });
    const rough = make((x, y) => Array(3).fill(255 - lum(x, y) * 60));
    const ao = make((x, y) => Array(3).fill(180 + lum(x, y) * 75));
    const metal = make(() => [255, 255, 255]);
    return {normal, rough, ao, metal};
  }
  S.traverse(o => {
    const m = o.material;
    if (!m?.isMeshStandardMaterial || !m.map || m.userData.done) return;
    m.userData.done = true;
    if (!cache.has(m.map)) cache.set(m.map, maps(m.map));
    const t = cache.get(m.map);
    m.bumpMap = null;
    m.normalMap = t.normal;
    if (!m.roughnessMap) m.roughnessMap = t.rough;
    m.metalnessMap = t.metal;
    m.aoMap = t.ao;
    m.needsUpdate = true;
  });

  // Отражения на машине слабеют ночью
  const sun = S.children.find(o => o.isDirectionalLight);
  const shiny = new Set(car.children.map(o => o.material).filter(m => m?.envMap));
  setInterval(() => shiny.forEach(m => m.envMapIntensity = .08 + sun.intensity * .3), 500);
}