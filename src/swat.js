import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function swat({T, S, C, comp, car, drive}) {
  const PI = Math.PI;
  function mat(color, rough = .6, metal = .25, noise = true) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    if (noise) for (let i = 0; i < 2600; i++) {
      g.fillStyle = i % 2 ? '#0000002a' : '#ffffff18';
      g.fillRect(Math.random() * 256, Math.random() * 256, i % 90 ? 1.5 : 14, 1);
    }
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new T.MeshStandardMaterial({map, roughness: rough, metalness: metal});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const paint = mat('#23282f', .55, .35), black = mat('#121315', .8, .1), rubber = mat('#151515', .95, 0),
    steel = mat('#6f757c', .4, .8), glass = mat('#1d3850', .08, .7), lamp = mat('#fff4d0', .2, .3, false), tail = mat('#9c1218', .3, .1, false);
  lamp.emissive.set(0x665a30);
  tail.emissive.set(0x440000);

  const sets = new Map();
  function add(m, geo, x = 0, y = 0, z = 0) {
    geo.translate(x, y, z);
    if (!sets.has(m)) sets.set(m, []);
    sets.get(m).push(geo.index ? geo.toNonIndexed() : geo);
  }
  const box = (m, w, h, d, x, y, z, rx = 0) => add(m, new T.BoxGeometry(w, h, d).rotateX(rx), x, y, z);
  const cyl = (m, r, l, x, y, z, axis = 'y', seg = 12) => {
    const g = new T.CylinderGeometry(r, r, l, seg);
    if (axis === 'x') g.rotateZ(PI / 2);
    if (axis === 'z') g.rotateX(PI / 2);
    add(m, g, x, y, z);
  };
  const half = y => 1.18 * (1 - Math.max(0, y - 1.75) * .14); // скошенные борта

  // ---------- Бронекорпус с колёсными арками ----------
  const s = new T.Shape();
  s.moveTo(-2.92, .8);
  s.lineTo(-2.69, .8); s.absarc(-2.05, .56, .68, PI - .36, .36, true);
  s.lineTo(1.16, .8); s.absarc(1.8, .56, .68, PI - .36, .36, true);
  for (const p of [[2.92, .8], [2.92, 2.3], [2.75, 2.5], [-1.15, 2.5], [-1.55, 1.78], [-2.85, 1.55], [-2.95, 1.3]]) s.lineTo(...p);
  const hull = new T.ExtrudeGeometry(s, {depth: 2.26, bevelSize: .05, bevelThickness: .05, bevelSegments: 1}).rotateY(-PI / 2).translate(1.13, 0, 0);
  const v = hull.attributes.position;
  for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) * half(v.getY(i)) / 1.18);
  hull.computeVertexNormals();
  add(paint, hull);
  box(black, 1.9, .3, 5.4, 0, .72, 0);

  // ---------- Окна с рамами и бойницами ----------
  for (const x of [-.53, .53]) {
    add(glass, new T.PlaneGeometry(.94, .62).rotateY(PI).rotateX(.52), x, 2.135, -1.42);
    for (const d of [-.34, .34]) box(black, 1, .06, .04, x, 2.135 + d * .868, -1.43 + d * .497, .52);
    for (const d of [-.49, .49]) box(black, .06, .72, .04, x + d, 2.135, -1.43, .52);
    box(black, .03, .03, .55, x, 1.95, -1.72, -.7); // дворники
  }
  for (const side of [-1, 1]) {
    for (const [z, w] of [[-.72, .72], [.22, .62], [1.12, .62], [2.02, .62]]) {
      add(glass, new T.PlaneGeometry(w, .46).rotateY(side * PI / 2).rotateZ(side * .164), side * (half(2.08) + .056), 2.08, z);
      for (const y of [1.83, 2.33]) box(black, .05, .05, w + .1, side * (half(y) + .055), y, z);
      for (const d of [-w / 2, w / 2]) box(black, .05, .53, .05, side * (half(2.08) + .055), 2.08, z + d);
      if (z > 0) cyl(steel, .075, .05, side * (half(1.65) + .06), 1.65, z, 'x', 14); // бойница
    }
    // двери, петли, ручки, заклёпки
    for (const z of [-1.15, -.28, .68, 1.6, 2.5]) box(black, .02, 1.2, .025, side * 1.232, 1.34, z);
    for (const z of [-.45, 1.4]) box(steel, .07, .05, .18, side * 1.25, 1.52, z);
    for (const y of [1.0, 1.55]) cyl(steel, .035, .14, side * 1.25, y, -1.12);
    for (let z = -1.4; z < 2.85; z += .2) for (const y of [.9, 1.72]) if (y > 1 || Math.abs(z - 1.8) > .75) cyl(steel, .018, .03, side * 1.235, y, z, 'x', 6);
    // подножки и крылья
    box(black, .34, .07, 2.4, side * 1.27, .62, -.15);
    for (const z of [-1.2, -.15, .9]) box(steel, .3, .04, .04, side * 1.2, .68, z);
    for (const z of [-2.05, 1.8]) add(black, new T.TorusGeometry(.69, .07, 6, 20, PI - .6).rotateZ(.3).rotateY(PI / 2), side * 1.19, .56, z);
    // зеркала
    box(black, .34, .04, .04, side * 1.33, 1.95, -1.42);
    box(black, .14, .38, .16, side * 1.52, 1.88, -1.42);
    box(glass, .11, .33, .02, side * 1.52, 1.88, -1.33);
    // поручни крыши
    cyl(steel, .025, 3.2, side * .95, 2.64, .8, 'z');
    for (const z of [-.7, .3, 1.3, 2.3]) cyl(steel, .02, .14, side * .95, 2.57, z);
  }

  // ---------- Передок ----------
  box(black, 1.5, .5, .06, 0, 1.16, -2.99);
  for (let i = 0; i < 7; i++) box(steel, 1.36, .025, .04, 0, .98 + i * .065, -3.03);
  for (const x of [-.95, .95]) {
    box(black, .36, .36, .08, x, 1.22, -2.98);
    cyl(lamp, .11, .06, x, 1.26, -3.02, 'z', 18);
    box(tail, .14, .07, .04, x, 1.09, -3.03);
  }
  box(paint, 2.46, .3, .26, 0, .73, -3.07);
  for (const x of [-.75, -.25, .25, .75]) cyl(black, .045, .8, x, 1.05, -3.22);
  for (const y of [.9, 1.42]) cyl(black, .05, 1.7, 0, y, -3.22, 'x');
  for (const x of [-1, 1]) { box(black, .1, .1, .22, x, .68, -3.22); add(steel, new T.TorusGeometry(.08, .025, 8, 16), x, .68, -3.34); }
  box(steel, .6, .16, .18, 0, .72, -3.24); // лебёдка
  for (let z = -2.6; z < -1.75; z += .14) box(black, .9, .02, .05, 0, 1.6 + (z + 2.85) * .177, z, -.175);

  // ---------- Корма ----------
  for (const x of [-.52, .52]) {
    box(black, .98, 1.5, .03, x, 1.55, 2.975);
    box(paint, .9, 1.42, .04, x, 1.55, 2.99);
    add(glass, new T.PlaneGeometry(.5, .36), x, 1.98, 3.02);
    box(steel, .05, .22, .06, x * .25, 1.45, 3.04);
    for (const y of [1.0, 2.1]) cyl(steel, .04, .2, x * 1.95, y, 3.01);
    cyl(steel, .07, .04, x, 1.5, 3.02, 'z', 14);
    box(tail, .14, .34, .05, x * 2.1, 1.2, 2.99);
  }
  box(black, 2.4, .12, .5, 0, .62, 3.16);
  cyl(steel, .07, .4, -.85, .55, 3.0, 'z');

  // ---------- Крыша ----------
  cyl(paint, .52, .14, 0, 2.6, 1.0, 'y', 24);
  add(black, new T.TorusGeometry(.53, .04, 8, 32).rotateX(PI / 2), 0, 2.67, 1.0);
  box(paint, .7, .06, .7, 0, 2.7, 1.0);
  box(black, 1.7, .08, .34, 0, 2.62, -.85);
  for (const x of [-.75, .75]) { cyl(black, .11, .16, x, 2.66, -.35, 'z', 14); cyl(lamp, .09, .02, x, 2.66, -.44, 'z', 14); }
  for (const x of [-.8, .8]) { cyl(black, .012, 1.1, x, 3.1, 2.4); cyl(steel, .03, .08, x, 2.56, 2.4); }
  // приборная панель (видна из кабины)
  box(black, 2.0, .16, .3, 0, 1.72, -1.38);
  add(black, new T.TorusGeometry(.2, .025, 8, 24).rotateX(-.4), -.45, 1.86, -1.18);

  // ---------- Сборка ----------
  const body = new T.Group();
  for (const [m, list] of sets) {
    const o = new T.Mesh(mergeGeometries(list), m);
    o.castShadow = o.receiveShadow = true;
    body.add(o);
  }
  function label(text, w, h) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.font = '900 130px Montserrat, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8ebef';
    g.fillText(text, 256, 86);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map, transparent: true, depthWrite: false}));
  }
  for (const side of [-1, 1]) {
    const t = label('SWAT', 1.5, .47);
    t.position.set(side * 1.246, 1.3, .2);
    t.rotation.y = side * PI / 2;
    body.add(t);
  }
  const back = label('SWAT', .8, .25);
  back.position.set(0, 2.36, 2.99);
  body.add(back);
  const beacons = [0xff1522, 0x1550ff].map((color, i) => {
    const m = new T.MeshBasicMaterial({color});
    const o = new T.Mesh(new T.BoxGeometry(.74, .12, .28), m);
    o.position.set(i ? .42 : -.42, 2.71, -.85);
    body.add(o);
    return {m, color};
  });

  // ---------- Колёса ----------
  const tyre = new T.LatheGeometry([[.33, -.2], [.5, -.21], [.56, -.15], [.56, .15], [.5, .21], [.33, .2]].map(p => new T.Vector2(...p)), 32).rotateZ(PI / 2);
  const parts = [[rubber, tyre]];
  for (let i = 0; i < 26; i++) for (const x of [-.09, .09])
    parts.push([rubber, new T.BoxGeometry(.15, .045, .07).translate(x, .565, 0).rotateX((i + (x > 0 ? .5 : 0)) * PI / 13)]);
  parts.push([steel, new T.CylinderGeometry(.33, .33, .3, 24).rotateZ(PI / 2)]);
  for (const side of [-1, 1]) {
    parts.push([black, new T.CylinderGeometry(.25, .25, .04, 24).rotateZ(PI / 2).translate(side * .15, 0, 0)]);
    parts.push([steel, new T.CylinderGeometry(.1, .12, .12, 16).rotateZ(PI / 2).translate(side * .2, 0, 0)]);
    for (let i = 0; i < 8; i++) parts.push([steel, new T.CylinderGeometry(.025, .025, .06, 6).rotateZ(PI / 2).translate(side * .18, .18, 0).rotateX(i * PI / 4)]);
  }
  const wheelSets = [rubber, steel, black].map(m => [m, mergeGeometries(parts.filter(p => p[0] === m).map(p => p[1].index ? p[1].toNonIndexed() : p[1]))]);
  const wheels = [];
  for (const z of [-2.05, 1.8]) for (const x of [-1.06, 1.06]) {
    const pivot = new T.Group(), spin = new T.Group();
    pivot.position.set(x, .56, z);
    pivot.add(spin);
    for (const [m, geo] of wheelSets) { const o = new T.Mesh(geo, m); o.castShadow = true; spin.add(o); }
    body.add(pivot);
    wheels.push({pivot, spin, front: z < 0});
  }
  car.add(body);

  const beam = car.children.find(o => o.isMesh && o.material.blending === T.AdditiveBlending);
  const head = car.children.find(o => o.isSpotLight);
  if (beam) beam.position.set(0, 1.25, -3.1);
  if (head) head.position.set(0, 1.3, -3.1);

  // кабина: камера выше и левее, на месте водителя
  const offset = new T.Vector3();
  const before = S.onBeforeRender;
  S.onBeforeRender = (...args) => {
    before.apply(S, args);
    if (args[2] !== C || !drive() || Math.hypot(C.position.x - car.position.x, C.position.z - car.position.z) > 2) return;
    C.position.copy(offset.set(-.45, 2.2, -.7).applyQuaternion(car.quaternion)).add(car.position);
    C.updateMatrixWorld();
  };

  const prev = car.position.clone();
  let last = performance.now(), yaw = car.rotation.y, speed = 0;
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.max(.001, Math.min((now - last) / 1000, .05));
    last = now;
    for (let i = 0; i < car.children.length; i++) { // прячем старую машину
      const o = car.children[i];
      if (o !== body && o !== beam && !o.isLight) o.visible = false;
    }
    const a = car.rotation.y;
    let moved = -((car.position.x - prev.x) * Math.sin(a) + (car.position.z - prev.z) * Math.cos(a)) / dt;
    if (Math.abs(moved) > 60) moved = 0;
    prev.copy(car.position);
    const turn = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) / dt;
    yaw = a;
    const accel = (moved - speed) * Math.min(1, dt * 6);
    speed += accel;
    for (const w of wheels) {
      w.spin.rotation.x -= speed * dt / .56;
      if (w.front) w.pivot.rotation.y = T.MathUtils.clamp(turn * .35, -.5, .5);
    }
    body.rotation.z += (T.MathUtils.clamp(-turn * speed * .0018, -.04, .04) - body.rotation.z) * Math.min(1, dt * 6);
    body.rotation.x += (T.MathUtils.clamp(accel * .06, -.025, .025) - body.rotation.x) * Math.min(1, dt * 6);
    const blink = Math.floor(now / 140) % 4;
    beacons.forEach((b, i) => b.m.color.setHex(b.color).multiplyScalar(car.visible && (blink >> 1) === i && blink % 2 === 0 ? 3 : .35));
    render();
  };
}