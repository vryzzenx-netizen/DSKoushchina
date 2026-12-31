import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function guns({T, S, C, comp, drive}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  function mat(color, draw, w = 128, h = 128) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const r = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); };
    r(0, 0, w, h, color);
    for (let i = 0; i < 700; i++) r(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1, i % 2 ? '#0003' : '#fff2');
    draw?.(r, g);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const m = new T.MeshLambertMaterial({map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .12});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const M = {
    steel: mat('#53575e', r => { for (let y = 10; y < 128; y += 31) { r(0, y, 128, 2, '#0008'); r(0, y + 2, 128, 1, '#fff4'); } }),
    black: mat('#212327'), olive: mat('#55603a', r => { r(0, 40, 128, 6, '#222'); r(20, 60, 50, 14, '#d8c84a'); }),
    wood: mat('#8a4f24', r => { for (let y = 0; y < 128; y += 9) r(0, y + Math.random() * 4, 128, 2, '#3a1c0899'); }),
    red: mat('#b3231c', r => r(0, 45, 128, 38, '#e8d9a8'))
  };

  // ---------- Модели оружия: профили с фасками ----------
  const side = (pts, w) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))),
    {depth: w, bevelSize: .006, bevelThickness: .006, bevelSegments: 1}).rotateY(-Math.PI / 2).translate(w / 2, 0, 0);
  const tube = (r1, z0, z1, x = 0, y = 0, r2 = r1) => new T.CylinderGeometry(r2, r1, Math.abs(z1 - z0), 10).rotateX(-Math.PI / 2).translate(x, y, (z0 + z1) / 2);
  function model(parts) {
    const group = new T.Group(), sets = new Map();
    for (const [m, g] of parts) {
      if (!sets.has(m)) sets.set(m, []);
      sets.get(m).push(g.index ? g.toNonIndexed() : g);
    }
    for (const [m, list] of sets) group.add(new T.Mesh(mergeGeometries(list), m));
    return group;
  }
  const grip = (z, w = .035) => [M.black, side([[z, -.02], [z + .06, -.02], [z + .1, -.15], [z + .045, -.16]], w)];
  const barrels = model([0, 1, 2, 3, 4, 5].map(i => [M.steel, tube(.014, -.2, -.85, Math.cos(i * 1.047) * .045, Math.sin(i * 1.047) * .045)])
    .concat([[M.black, tube(.07, -.5, -.54)], [M.black, tube(.07, -.8, -.83)]]));
  const list = [
    {name: 'Кувалда', delay: .7, mag: 0, r: 1.3, range: 3.5, m: model([[M.wood, tube(.022, .15, -.55)],
      [M.steel, side([[-.66, -.1], [-.52, -.1], [-.5, -.07], [-.5, .07], [-.52, .1], [-.66, .1], [-.68, .07], [-.68, -.07]], .1)]])},
    {name: 'Пистолет', delay: .25, mag: 12, reload: 1.2, r: .34, range: 80, spread: .01, m: model([
      [M.steel, side([[-.2, 0], [.08, 0], [.08, .06], [-.19, .065]], .035)], [M.black, side([[-.19, -.035], [.07, -.035], [.07, 0], [-.19, 0]], .032)], grip(.01)])},
    {name: 'Автомат', delay: .1, mag: 30, reload: 2, r: .4, range: 130, spread: .018, auto: true, m: model([
      [M.black, side([[-.2, -.04], [.18, -.04], [.18, .05], [-.2, .05]], .045)], [M.steel, tube(.012, -.2, -.6, 0, .015)],
      [M.steel, tube(.01, -.2, -.45, 0, .048)], [M.wood, side([[-.38, -.035], [-.2, -.035], [-.2, .03], [-.38, .025]], .05)],
      [M.wood, side([[.18, -.04], [.45, -.11], [.46, .02], [.18, .04]], .04)],
      [M.black, side([[-.12, -.04], [-.04, -.04], [-.07, -.13], [-.13, -.22], [-.2, -.19], [-.15, -.11]], .03)], grip(.08),
      [M.black, side([[-.55, .025], [-.53, .025], [-.54, .08]], .006)]])},
    {name: 'Дробовик', delay: .8, mag: 6, reload: 2.4, r: .55, range: 40, pellets: 4, spread: .05, m: model([
      [M.steel, tube(.018, -.1, -.68, 0, .03)], [M.steel, tube(.016, -.1, -.6, 0, -.008)], [M.black, side([[-.12, -.04], [.14, -.04], [.14, .055], [-.12, .055]], .045)],
      [M.wood, tube(.032, -.25, -.45, 0, -.008)], [M.wood, side([[.14, -.04], [.5, -.12], [.51, 0], [.14, .03]], .04)], grip(.05)])},
    {name: 'Снайперская винтовка', delay: 1.3, mag: 5, reload: 3, r: .9, range: 300, scope: true, m: model([
      [M.olive, side([[-.35, -.05], [.15, -.05], [.5, -.13], [.52, .03], [.15, .05], [-.35, .03]], .045)], [M.steel, tube(.014, -.35, -.95, 0, .015)],
      [M.black, tube(.024, -.92, -1.02, 0, .015)], [M.black, tube(.028, .08, -.22, 0, .11)], [M.black, tube(.04, -.22, -.32, 0, .11)],
      [M.black, side([[-.06, .05], [-.02, .05], [-.02, .09], [-.06, .09]], .015)], [M.black, side([[-.08, -.05], [-.01, -.05], [-.01, -.12], [-.08, -.12]], .035)], grip(.07)])},
    {name: 'Миниган', delay: .07, mag: 200, reload: 4, r: .65, range: 110, spread: .035, auto: true, every: 3, m: model([
      [M.black, tube(.085, .12, -.2)], [M.steel, tube(.06, .22, .12)], [M.olive, side([[-.1, -.2], [.12, -.2], [.12, -.09], [-.1, -.09]], .14)],
      [M.black, side([[-.12, .085], [.08, .085], [.06, .16], [-.1, .16]], .025)], grip(.14)])},
    {name: 'РПГ', delay: 1, mag: 1, reload: 2.5, r: 3.2, speed: 55, m: model([
      [M.olive, tube(.045, .3, -.4)], [M.black, tube(.07, .45, .3, 0, 0, .045)], [M.wood, tube(.056, .02, -.2)],
      [M.olive, tube(.055, -.4, -.55, 0, 0, .085)], [M.olive, tube(.085, -.55, -.75, 0, 0, .008)], grip(-.15), grip(.05)])},
    {name: 'Динамит', delay: 1, mag: 0, r: 5, speed: 17, m: model([
      [M.red, tube(.03, .1, -.15, -.033)], [M.red, tube(.03, .1, -.15, .033)], [M.red, tube(.03, .1, -.15, 0, .05)], [M.black, side([[-.05, -.035], [0, -.035], [0, .085], [-.05, .085]], .13)]])}
  ];
  list[5].m.add(barrels);
  for (const g of list) g.ammo = g.mag;

  const view = new T.Group();
  view.position.set(.24, -.24, -.5);
  C.add(view);
  for (const g of list) view.add(g.m);
  const flash = new T.Mesh(mergeGeometries([0, 1, 2].map(i => new T.PlaneGeometry(.26, .07).rotateZ(i * 1.047))),
    new T.MeshBasicMaterial({color: 0xffc050, blending: T.AdditiveBlending, transparent: true, depthWrite: false}));
  view.add(flash);
  const oldRig = C.children.find(o => o.isGroup && o.children.filter(c => c.isGroup).length === 4);
  if (oldRig) C.remove(oldRig);

  // ---------- Скин и руки ----------
  const skin = mat('#c4875e'), jacket = mat('#2f5d43', r => { r(62, 0, 4, 128, '#d8d8c8'); r(0, 112, 128, 16, '#1f3f2d'); r(14, 70, 30, 3, '#1a3526'); r(84, 70, 30, 3, '#1a3526'); });
  const jeans = mat('#3b5276', r => { r(30, 0, 2, 128, '#d9b25f88'); r(96, 0, 2, 128, '#d9b25f88'); for (let i = 0; i < 8; i++) r(40, 50 + i * 3, 46, 1, '#fff2'); });
  const shoe = mat('#e6e6e0', r => { r(0, 0, 128, 40, '#c33'); r(0, 104, 128, 24, '#555'); });
  const face = mat('#c4875e', (r, g) => {
    r(0, 0, 256, 30, '#2a1a10'); r(0, 0, 130, 70, '#2a1a10');
    for (const x of [178, 206]) { r(x - 8, 52, 16, 7, '#eee'); r(x - 3, 52, 6, 7, '#2c1c10'); r(x - 10, 44, 20, 4, '#2a1a10'); }
    r(188, 60, 8, 18, '#a86c48'); r(180, 86, 24, 5, '#7a3e34');
    g.fillStyle = '#2a1a1066';
    for (let i = 0; i < 500; i++) g.fillRect(164 + Math.random() * 56, 80 + Math.random() * 30, 1.5, 1.5);
  }, 256, 128);
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const limbGeo = (a, b, len) => new T.CylinderGeometry(a, b, len, 9).translate(0, -len / 2, 0);
  const man = S.children.find(o => o.isGroup && o.children[0]?.geometry?.parameters?.width === .6);
  const hero = new T.Group();
  for (const o of man?.children || []) o.visible = false;
  man?.add(hero);
  add(hero, new T.CylinderGeometry(.27, .2, .62, 10).scale(1, 1, .62), jacket, 0, 1.3);
  add(hero, new T.CylinderGeometry(.2, .2, .14, 10).scale(1, 1, .65), jeans, 0, .94);
  add(hero, new T.CylinderGeometry(.065, .075, .1, 8), skin, 0, 1.64);
  add(hero, new T.SphereGeometry(.14, 14, 12).scale(1, 1.15, 1), face, 0, 1.8);
  function limb(x, y, r, l1, l2, m1, m2) {
    const top = new T.Group(), low = new T.Group();
    top.position.set(x, y, 0);
    low.position.y = -l1;
    hero.add(top);
    top.add(low);
    add(top, limbGeo(r, r * .8, l1), m1);
    add(low, limbGeo(r * .8, r * .6, l2), m2);
    return [top, low];
  }
  const legs = [-.11, .11].map(x => limb(x, .92, .11, .43, .41, jeans, jeans));
  for (const [, low] of legs) add(low, new T.CapsuleGeometry(.075, .13, 3, 8).rotateX(Math.PI / 2), shoe, 0, -.45, -.05);
  const arms = [-.31, .31].map(x => limb(x, 1.55, .085, .31, .29, jacket, jacket));
  for (const [, low] of arms) add(low, new T.SphereGeometry(.065, 8, 6), skin, 0, -.32);
  let held = null;
  const hands = [[0, -.1, .1], [-.07, -.06, -.22]].map(([x, y, z]) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    view.add(g);
    add(g, new T.CapsuleGeometry(.04, .05, 3, 8), skin);
    add(g, new T.CylinderGeometry(.045, .06, .3, 8), jacket, x ? -.05 : .05, -.08, .15).rotation.x = 1.15;
    return g;
  });

  // ---------- Мир: попадания и эффекты ----------
  const cells = new Map();
  for (const [h, p] of MAP.b) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let x = Math.floor(Math.min(...xs) / 20); x <= Math.floor(Math.max(...xs) / 20); x++)
      for (let z = Math.floor(Math.min(...zs) / 20); z <= Math.floor(Math.max(...zs) / 20); z++) {
        const k = x * 10000 + z;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push({h, p});
      }
  }
  const holes = [], point = V(), dir = V(), from = V();
  function solid(q) {
    if (q.y <= (window.G ? window.G(q.x, q.z) : 0)) return true;
    const found = cells.get(Math.floor(q.x / 20) * 10000 + Math.floor(q.z / 20));
    if (!found) return false;
    for (const {h, p} of found) {
      if (q.y > h) continue;
      let c = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++)
        if ((p[i][1] > q.z) !== (p[j][1] > q.z) && q.x < (p[j][0] - p[i][0]) * (q.z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
      if (c) return window.solid?.(q) || !holes.some(o => o.distanceToSquared(q) < o.r2);
    }
    return false;
  }
  function cast(o, d, start, range) {
    for (let s = start; s < range; s += .4) if (solid(point.copy(o).addScaledVector(d, s))) return point;
    return null;
  }
  function explode(p, r) {
    window.blast?.(p, r);
    const o = p.clone();
    o.r2 = r * r;
    holes.push(o);
    if (holes.length > 80) holes.shift();
  }
  const dummy = new T.Object3D();
  function pool(n, geo, m) {
    const mesh = new T.InstancedMesh(geo, m, n), items = Array.from({length: n}, () => ({p: V(), v: V(), t: 0}));
    mesh.frustumCulled = false;
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, dummy.matrix);
    S.add(mesh);
    let next = 0;
    return {
      emit(p, v, t) { const q = items[next]; next = (next + 1) % n; q.p.copy(p); q.v.copy(v); q.t = t; },
      step(dt, gravity, draw) {
        let changed = false;
        for (let i = 0; i < n; i++) {
          const q = items[i];
          if (q.t <= 0) continue;
          changed = true;
          q.t -= dt;
          q.v.y -= gravity * dt;
          q.p.addScaledVector(q.v, dt);
          dummy.position.copy(q.p);
          draw(q);
          if (q.t <= 0) dummy.scale.setScalar(0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true;
      }
    };
  }
  const tracers = pool(24, new T.BoxGeometry(.025, .025, 2.5), new T.MeshBasicMaterial({color: 0xffe090}));
  const dust = pool(60, new T.IcosahedronGeometry(.12, 0), new T.MeshBasicMaterial({color: 0xd9d4c8, transparent: true, opacity: .7}));
  const shells = pool(30, new T.CylinderGeometry(.012, .012, .05, 6), new T.MeshLambertMaterial({color: 0xd9a63c}));
  const shots = [];

  // ---------- Интерфейс ----------
  const all = [...document.querySelectorAll('body>button')];
  for (const b of all) if (['ОГОНЬ', 'Кувалда'].includes(b.textContent)) b.style.setProperty('display', 'none', 'important');
  const el = (tag, parent, css, text = '') => { const e = parent.appendChild(document.createElement(tag)); e.style.cssText = css; e.textContent = text; return e; };
  const fire = el('button', document.body, 'position:fixed;right:10px;bottom:8px;width:54px;height:52px;background:#c22b;touch-action:none', 'ОГОНЬ');
  const arsenal = el('button', document.body, 'position:fixed;right:10px;top:136px;width:108px;height:36px', 'Арсенал');
  const aim = el('button', document.body, 'position:fixed;right:132px;top:136px;width:70px;height:36px;display:none', 'Прицел');
  const info = el('div', document.body, 'position:fixed;right:10px;bottom:188px;text-shadow:0 0 4px #000;pointer-events:none');
  const scope = el('div', document.body, 'position:fixed;inset:0;pointer-events:none;display:none;background:radial-gradient(circle,#0000 36vh,#000 37vh)');
  el('div', scope, 'position:absolute;left:50%;top:14vh;bottom:14vh;width:1px;background:#000');
  el('div', scope, 'position:absolute;top:50%;left:calc(50% - 36vh);width:72vh;height:1px;background:#000');
  const menu = el('div', document.body, 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;display:none;grid-template-columns:1fr 1fr;gap:8px;background:#0b0f18ee;padding:12px;border-radius:16px');

  let gun = list[0], holding = false, scoped = false, cool = 0, reload = 0, kick = 0, count = 0, walk = 0, aiming = 0, equip = 0;
  function choose(g) {
    gun = g; reload = 0; scoped = false; equip = .35;
    for (const o of list) o.m.visible = o === g;
    hands[1].visible = !['Кувалда', 'Пистолет', 'Динамит'].includes(g.name);
    aim.style.display = g.scope ? 'block' : 'none';
    if (held) arms[1][1].remove(held);
    held = g.m.clone();
    held.visible = true;
    held.position.set(0, -.34, 0);
    held.rotation.x = -Math.PI / 2;
    arms[1][1].add(held);
    menu.style.display = 'none';
  }
  for (const g of list) el('button', menu, 'padding:14px', g.name).onclick = () => choose(g);
  choose(gun);
  arsenal.onclick = () => menu.style.display = menu.style.display === 'grid' ? 'none' : 'grid';
  aim.onclick = () => scoped = !scoped;
  fire.onpointerdown = e => { fire.setPointerCapture(e.pointerId); holding = true; };
  fire.onpointerup = fire.onpointercancel = () => holding = false;

  function shoot() {
    cool = gun.delay;
    aiming = 1.2;
    const third = man?.visible;
    C.getWorldDirection(dir);
    from.copy(C.position);
    kick = Math.min(.12, kick + (gun.name === 'Миниган' ? .008 : gun.mag > 0 ? gun.r * .07 + .015 : .03));
    if (gun.speed) {
      const rocket = gun.name === 'РПГ';
      const o = rocket ? gun.m.clone() : list[7].m.clone();
      o.visible = true;
      o.position.copy(from).addScaledVector(dir, third ? 4.5 : 1);
      S.add(o);
      shots.push({o, v: dir.clone().multiplyScalar(gun.speed), r: gun.r, fall: rocket ? 1 : 14, t: rocket ? 5 : 2.5, rocket});
    } else if (!gun.mag) {
      if (cast(from, dir, third ? 4 : .5, gun.range + (third ? 4 : 0))) explode(point, gun.r);
    } else {
      count++;
      for (let i = 0; i < (gun.pellets || 1); i++) {
        C.getWorldDirection(dir);
        dir.x += (Math.random() - .5) * gun.spread || 0;
        dir.y += (Math.random() - .5) * gun.spread || 0;
        dir.z += (Math.random() - .5) * gun.spread || 0;
        dir.normalize();
        const hit = cast(from, dir, third ? 4 : .8, gun.range);
        const start = V().copy(from).addScaledVector(dir, third ? 4.5 : 1.5);
        start.y -= .15;
        const d = hit ? start.distanceTo(hit) : 60;
        tracers.emit(start, V().copy(dir).multiplyScalar(220), Math.max(.01, d / 220));
        if (!hit) continue;
        if (count % (gun.every || 1) === 0 && i === 0) explode(hit, gun.r);
        for (let k = 0; k < 4; k++) dust.emit(hit, V(Math.random() * 3 - 1.5, Math.random() * 3, Math.random() * 3 - 1.5), .5);
      }
      start.set(.25, -.15, -.5).applyQuaternion(C.quaternion).add(C.position);
      shells.emit(start, V(1.5, 2, 0).applyQuaternion(C.quaternion), .8);
    }
  }
  const start = V();

  // Статичные объекты не пересчитывают матрицы каждый кадр
  setTimeout(() => {
    for (const o of S.children) if (o.isMesh && !o.isInstancedMesh && o.geometry.type === 'BufferGeometry' &&
      !o.position.lengthSq() && !o.rotation.x && !o.rotation.y) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  }, 3000);

  const before = S.onBeforeRender;
  let onFoot = true;
  S.onBeforeRender = (...args) => {
    before.apply(S, args);
    if (!onFoot) return;
    C.rotation.x += kick;
    if (scoped && C.fov !== 16) { C.fov = 16; C.updateProjectionMatrix(); }
    C.updateMatrixWorld();
  };

  const prev = V();
  let last = performance.now();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.max(.001, Math.min((now - last) / 1000, .05));
    last = now;
    onFoot = !drive() && !['war', 'veh', 'drone'].some(c => document.body.classList.contains(c));
    cool -= dt; aiming -= dt; equip = Math.max(0, equip - dt); kick *= Math.max(0, 1 - dt * 9);
    if (reload > 0 && (reload -= dt) <= 0) gun.ammo = gun.mag;
    if (holding && onFoot && cool <= 0 && reload <= 0) {
      if (gun.mag && !gun.ammo) reload = gun.reload;
      else {
        if (gun.mag) gun.ammo--;
        shoot();
        if (!gun.auto) holding = false;
        if (gun.mag && !gun.ammo) reload = gun.reload;
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.t -= dt;
      s.v.y -= s.fall * dt;
      const n = Math.ceil(s.v.length() * dt / .4);
      let hit = false;
      for (let k = 0; k < n && !hit; k++) {
        s.o.position.addScaledVector(s.v, dt / n);
        if (!solid(s.o.position)) continue;
        if (s.rocket) hit = true;
        else { s.o.position.addScaledVector(s.v, -dt / n); s.v.multiplyScalar(-.3); break; }
      }
      if (s.rocket) { s.o.lookAt(prev.copy(s.o.position).sub(s.v)); dust.emit(s.o.position, start.set(0, .5, 0), .6); }
      else s.o.rotation.x += dt * 9;
      if (hit || s.t <= 0) { explode(s.o.position, s.r); S.remove(s.o); shots.splice(i, 1); }
    }
    tracers.step(dt, 0, q => { dummy.scale.setScalar(1); dummy.lookAt(prev.copy(q.p).add(q.v)); });
    dust.step(dt, 3, q => { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(.5 + (.6 - q.t) * 2); });
    shells.step(dt, 12, q => { dummy.scale.setScalar(1); dummy.rotation.set(q.t * 12, 0, q.t * 9); });

    // ходьба и стрельба от третьего лица
    let speed = 0;
    if (man) {
      speed = Math.min(8, Math.hypot(man.position.x - prev.x, man.position.z - prev.z) / dt);
      if (man.visible) {
        const move = Math.min(1, speed / 4);
        walk += speed * dt * 2.3;
        legs.forEach(([top, low], i) => {
          const a = walk + i * Math.PI;
          top.rotation.x = Math.sin(a) * .7 * move;
          low.rotation.x = -Math.max(0, Math.cos(a)) * 1.1 * move;
        });
        const armed = aiming > 0, two = hands[1].visible;
        arms.forEach(([top, low], i) => {
          const raise = armed && (i === 1 || two);
          top.rotation.x = raise ? 1.35 + kick * 3 : -Math.sin(walk + i * Math.PI) * .6 * move;
          top.rotation.z = raise && !i ? .55 : (i ? .07 : -.07);
          low.rotation.x = raise ? .15 : .2 + .4 * move;
        });
        hero.position.y = Math.abs(Math.cos(walk)) * .05 * move + Math.sin(now / 600) * .006;
        hero.rotation.x = -.09 * move;
      }
      prev.copy(man.position);
    }

    // руки от первого лица
    view.visible = onFoot && !man?.visible && !scoped;
    const sway = Math.min(1, speed / 4), back = Math.max(0, cool / gun.delay), r = reload > 0 ? Math.sin(Math.PI * (1 - reload / gun.reload)) : 0;
    view.position.set(.24 + Math.cos(walk || now / 150) * .014 * sway, -.24 + Math.sin(now / 90) * .012 * sway + Math.sin(now / 700) * .004 - r * .12 - equip * .5,
      -.5 + (gun.mag ? back * back * .08 : 0));
    view.rotation.set(!gun.mag ? -Math.sin(back * Math.PI) * 1.2 : back * back * .18 - r * .6, 0, r * .5);
    barrels.rotation.z += dt * (gun.name === 'Миниган' && holding ? 30 : 2);
    hands[1].position.y = -.06 - r * .12;
    flash.visible = gun.mag > 0 && !gun.speed && gun.delay - cool < .05 && reload <= 0;
    flash.position.set(0, .02, gun.scope || gun.name === 'Миниган' ? -1 : gun.name === 'Пистолет' ? -.24 : -.7);
    flash.rotation.z = Math.random() * 6;
    for (const b of [fire, arsenal]) b.style.visibility = onFoot ? '' : 'hidden';
    aim.style.display = onFoot && gun.scope ? 'block' : 'none';
    scope.style.display = scoped && onFoot ? 'block' : 'none';
    info.textContent = onFoot ? gun.name + (gun.mag ? reload > 0 ? ' · перезарядка' : ` · ${gun.ammo}/${gun.mag}` : '') : '';
    render();
  };
}