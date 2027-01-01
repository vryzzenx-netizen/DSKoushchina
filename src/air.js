import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function air({T, S, C, comp, me, car, drive}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, PI = Math.PI;
  const ground = (x, z) => window.G ? window.G(x, z) : 0;

  // ---------- Текстуры и модели ----------
  function mat(base, spots, marks) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (const color of spots) for (let i = 0; i < 16; i++) {
      g.fillStyle = color;
      let x = Math.random() * 512, y = Math.random() * 512;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x, y, 12 + Math.random() * 30, 0, 7); g.fill(); x += Math.random() * 50 - 25; y += Math.random() * 30 - 15; }
    }
    if (marks) {
      for (let i = 0; i <= 512; i += 128) {
        g.fillStyle = '#0007'; g.fillRect(i, 0, 2, 512); g.fillRect(0, i, 512, 2);
        g.fillStyle = '#fff6';
        for (let j = 8; j < 512; j += 20) { g.fillRect(i + 6, j, 2, 2); g.fillRect(j, i + 6, 2, 2); }
      }
      for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? '#0002' : '#fff2'; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 10, 1); }
      g.font = 'bold 40px sans-serif'; g.fillStyle = '#eee'; g.fillText('27', 190, 210);
      g.fillStyle = '#c22'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, r = i % 2 ? 14 : 34; g.lineTo(330 + Math.cos(a) * r, 320 + Math.sin(a) * r); }
      g.fill();
    }
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const m = new T.MeshLambertMaterial({map, side: T.DoubleSide});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const M = {heli: mat('#4d5a38', ['#313b24', '#6b6448'], true), jet: mat('#8395a8', ['#61758c', '#a9b6c2'], true),
    dark: mat('#222428', [], false), metal: mat('#73797f', [], true), glass: mat('#16334a', ['#3f7da0aa'], false), red: mat('#b3231c', [], false)};
  const fire = new T.MeshBasicMaterial({color: 0xffaa33, blending: T.AdditiveBlending, transparent: true, depthWrite: false});

  const cache = {};
  function model(type) {
    if (!cache[type]) {
      const sets = new Map();
      const add = (m, geo, x = 0, y = 0, z = 0) => {
        geo.translate(x, y, z);
        const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 4, (p.getY(i) + p.getX(i)) / 4);
        if (!sets.has(m)) sets.set(m, []);
        sets.get(m).push(g);
      };
      const body = (pts, seg = 20) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg).rotateX(PI / 2);
      const flat = (pts, d) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], -p[1]))), {depth: d, bevelSize: .03, bevelThickness: .03, bevelSegments: 1}).rotateX(-PI / 2);
      const fin = (pts, d) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), {depth: d, bevelSize: .03, bevelThickness: .03, bevelSegments: 1}).rotateY(-PI / 2).translate(d / 2, 0, 0);
      const tube = (r, l) => new T.CylinderGeometry(r, r, l, 12).rotateX(PI / 2);
      if (type === 0) { // вертолёт, нос по -Z
        add(M.heli, body([[0, -4.6], [.45, -4.2], [.85, -3], [1.05, -1], [1, 1.2], [.55, 2.4], [.3, 4], [.2, 7.4], [0, 7.6]]).scale(.85, 1.1, 1));
        for (const [z, y, s] of [[-3.1, .75, .62], [-1.7, 1.15, .7]]) add(M.glass, new T.SphereGeometry(s, 16, 12).scale(1, .85, 1.5), 0, y, z);
        add(M.heli, body([[0, -1.6], [.42, -1.3], [.46, 1.2], [0, 1.9]], 12), 0, 1.15, .5);
        for (const s of [-1, 1]) {
          add(M.heli, flat([[s * .7, -.5], [s * 3, -.2], [s * 3, .5], [s * .7, .8]], .12), 0, -.15);
          add(M.dark, tube(.36, 1.7), s * 1.9, -.5, .1);
          for (let k = 0; k < 2; k++) add(M.metal, tube(.09, 2), s * 2.75, -.38 - k * .22, .1);
          add(M.dark, tube(.16, .5), s * .55, 1.15, -.7);
          add(M.dark, new T.TorusGeometry(.38, .15, 8, 20).rotateY(PI / 2), s * 1.15, -1.5, -1.5);
          add(M.metal, new T.CylinderGeometry(.07, .07, 1.1, 8), s * 1.05, -1, -1.5);
        }
        add(M.dark, new T.TorusGeometry(.25, .11, 8, 16).rotateY(PI / 2), 0, -1.6, 4);
        add(M.metal, new T.CylinderGeometry(.05, .05, 1.4, 8), 0, -.9, 4);
        add(M.heli, fin([[6.3, 0], [7.5, 2.1], [8, 2.1], [7.6, -.1]], .14));
        add(M.heli, flat([[-1.5, 5.6], [1.5, 5.6], [1.5, 6.2], [-1.5, 6.2]], .08), 0, .2);
        add(M.metal, new T.CylinderGeometry(.16, .22, .9, 10), 0, 1.75, 0);
        add(M.dark, new T.SphereGeometry(.4, 12, 10), 0, -1, -3.3);
        add(M.metal, tube(.07, 1.8), 0, -1.1, -4.2);
      } else { // истребитель
        add(M.jet, body([[0, -8.5], [.25, -7.5], [.75, -5], [1, -1], [1.05, 3], [.75, 6.5], [0, 6.6]]).scale(1.15, .85, 1));
        add(M.glass, new T.SphereGeometry(.6, 18, 12).scale(1, .9, 2.6), 0, .65, -4.2);
        for (const s of [-1, 1]) {
          add(M.jet, flat([[s * .8, -2.5], [s * 2, -.6], [s * 6.6, 3], [s * 6.6, 4], [s * .8, 3.6]], .16), 0, -.05);
          add(M.jet, flat([[s * .9, 4.6], [s * 3.6, 6.8], [s * 3.6, 7.5], [s * .9, 6.8]], .1));
          add(M.jet, fin([[3, 0], [5.6, 3], [6.4, 3], [6, 0]], .12), s * 1.25, .5);
          add(M.jet, body([[0, -2.6], [.55, -2.4], [.62, 1], [.5, 4.4], [0, 4.4]], 14), s * .85, -.5, 1.6);
          add(M.dark, new T.TorusGeometry(.4, .14, 8, 18), s * .85, -.5, -.9);
          add(M.dark, body([[.5, 0], [.38, .8]], 14), s * .85, -.35, 6.3);
          for (const x of [2.8, 4.6]) { add(M.metal, tube(.11, 2.6), s * x, -.35, 1.8); add(M.red, body([[.11, 0], [0, -.45]], 10), s * x, -.35, .5); }
          add(M.red, tube(.1, .9), s * 6.6, 0, 3.5);
        }
        add(M.metal, tube(.04, 1.6), 0, 0, -9.2);
      }
      cache[type] = [...sets].map(([m, list]) => [mergeGeometries(list), m]);
    }
    const group = new T.Group(), rotors = [], flames = [];
    for (const [geo, m] of cache[type]) { const o = new T.Mesh(geo, m); o.castShadow = true; group.add(o); }
    if (type === 0) {
      const main = new T.Group(), tail = new T.Group();
      main.position.y = 2.25;
      for (let i = 0; i < 5; i++) {
        const a = i * PI * .4, blade = new T.Mesh(new T.BoxGeometry(7.4, .06, .42), M.dark);
        blade.position.set(Math.cos(a) * 3.7, 0, -Math.sin(a) * 3.7);
        blade.rotation.y = a;
        main.add(blade);
      }
      tail.position.set(.25, 1.9, 7.6);
      for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.BoxGeometry(.04, 1.4, .18), M.dark); b.rotation.x = i * PI / 4; tail.add(b); }
      group.add(main, tail);
      rotors.push(main, tail);
    } else for (const s of [-1, 1]) {
      const f = new T.Mesh(new T.ConeGeometry(.42, 3.5, 12, 1, true).rotateX(PI / 2).translate(0, 0, 1.75), fire);
      f.position.set(s * .85, -.35, 7.1);
      group.add(f);
      flames.push(f);
    }
    return {group, rotors, flames, type};
  }

  // ---------- Мир ----------
  const cells = new Map();
  for (const [h, p] of MAP.b) {
    const k = Math.floor(p[0][0] / 60) * 10000 + Math.floor(p[0][1] / 60);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push({h, p});
  }
  function floorAt(x, z) {
    let top = ground(x, z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = cells.get((Math.floor(x / 60) + i) * 10000 + Math.floor(z / 60) + j);
      if (list) for (const {h, p} of list) {
        let c = false;
        for (let a = 0, b = p.length - 1; a < p.length; b = a++)
          if ((p[a][1] > z) !== (p[b][1] > z) && x < (p[b][0] - p[a][0]) * (z - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) c = !c;
        if (c && h > top) top = h;
      }
    }
    return top;
  }

  // ---------- Ракеты и пушка ----------
  const rocketGeo = mergeGeometries([new T.CylinderGeometry(.11, .11, 1.8, 10).rotateX(PI / 2), new T.ConeGeometry(.11, .4, 10).rotateX(-PI / 2).translate(0, 0, -1.1)]);
  const flameGeo = new T.ConeGeometry(.16, 2.2, 8).rotateX(PI / 2).translate(0, 0, 2);
  const pool = (n, make) => Array.from({length: n}, () => { const o = {mesh: make(), v: V(), t: 0, n: 0}; o.mesh.visible = false; S.add(o.mesh); return o; });
  const rockets = pool(24, () => { const m = new T.Mesh(rocketGeo, M.metal); m.add(new T.Mesh(flameGeo, fire)); return m; });
  const bullets = pool(30, () => new T.Mesh(new T.BoxGeometry(.08, .08, 3), fire));
  function launch(list, from, vel, life, mine) {
    const o = list.find(q => !q.mesh.visible);
    if (!o) return;
    o.mesh.position.copy(from);
    o.v.copy(vel);
    o.t = life;
    o.mine = mine;
    o.mesh.visible = true;
    o.mesh.lookAt(tmp.copy(from).sub(vel));
  }
  const prev = V();
  function fly(o, dt, rocket) {
    const p = o.mesh.position, n = Math.ceil(o.v.length() * dt / 1.5);
    o.t -= dt;
    if (rocket && o.v.length() < 230) o.v.multiplyScalar(1 + dt * 1.2);
    for (let i = 0; i < n; i++) {
      p.addScaledVector(o.v, dt / n);
      o.v.y -= (rocket ? 1.5 : 9.81) * dt / n;
      let hit = p.y <= floorAt(p.x, p.z);
      for (const t of targets()) if (!hit && o.mine && t.pos.distanceTo(p) < t.size) hit = true;
      if (!hit) continue;
      o.mesh.visible = false;
      if (o.mine) window.blast?.(p, rocket ? 4 : .9);
      return;
    }
    if (o.t <= 0) o.mesh.visible = false;
  }

  // ---------- Чужая техника и урон ----------
  const peers = new Set(), list = [];
  function targets() {
    list.length = 0;
    for (const p of peers) {
      if (p.air?.model.group.parent) list.push({p, kind: 'air', pos: p.air.model.group.position, size: 6});
      if (p.veh?.[0]) list.push({p, kind: 'tank', pos: p.veh[0].model.group.position, size: 4});
      if (p.veh?.[1]) list.push({p, kind: 'bm', pos: p.veh[1].model.group.position, size: 4});
      if (p.car?.visible) list.push({p, kind: 'car', pos: p.car.position, size: 3});
      if (p.drone) list.push({p, kind: 'drone', pos: p.drone.model.group.position, size: 2});
    }
    return list;
  }
  const hp = {car: 100, tank: 300, bm: 140, air: 200};
  let craft = null, note = '', noteTime = 0;
  const say = text => { note = text; noteTime = 3; };
  function damage(kind, amount) {
    if (kind === 'drone') { const d = window.myDrone?.(); if (d) d.battery = 0; return; }
    const v = kind === 'car' ? car : kind === 'air' ? craft?.model.group : window.myVehicles?.().find(q => !!q.turret === (kind === 'tank'))?.group;
    if (!v || !v.visible || !v.parent) return;
    hp[kind] -= amount;
    say(`Попадание! Прочность ${Math.max(0, Math.round(hp[kind]))}`);
    if (hp[kind] > 0) return;
    hp[kind] = {car: 100, tank: 300, bm: 140, air: 200}[kind];
    window.blast?.(v.position, 4);
    say('Техника уничтожена');
    if (kind === 'air') leave(true);
    else if (kind === 'car') { if (drive()) document.getElementById('enter')?.onclick?.(); car.visible = false; }
    else {
      if (v.position.distanceTo(me) < 4) [...document.querySelectorAll('button')].find(b => b.textContent === 'Покинуть')?.onclick?.();
      S.remove(v);
    }
  }
  const ok = a => Array.isArray(a) && a.every(x => Number.isFinite(x) && Math.abs(x) < 6000);
  window.netMsg = d => {
    if (d.t === 'vh' && d.to === window.netId && hp[d.k] !== undefined || d.t === 'vh' && d.to === window.netId && d.k === 'drone') damage(d.k, clamp(+d.d || 0, 0, 200));
    if (d.t === 'rk' && ok(d.a) && d.a.length === 6) launch(rockets, tmp2.set(d.a[0], d.a[1], d.a[2]), tmp3.set(d.a[3], d.a[4], d.a[5]), 5, false);
  };
  const extra = window.netExtra, peer = window.netPeer, gone = window.netGone;
  window.netExtra = () => {
    const out = extra?.() || {v: []};
    if (craft) out.f = [craft.model.type, ...craft.model.group.position.toArray(), ...craft.model.group.quaternion.toArray()].map(v => Math.round(v * 1000) / 1000);
    return out;
  };
  window.netPeer = (p, e) => {
    peer?.(p, e);
    peers.add(p);
    const a = ok(e?.f) && e.f.length === 8 ? e.f : null;
    if (p.air && (!a || p.air.model.type !== (a[0] ? 1 : 0))) { S.remove(p.air.model.group); p.air = null; }
    if (!a) return;
    if (!p.air) {
      p.air = {model: model(a[0] ? 1 : 0), to: V(), turn: new T.Quaternion()};
      p.air.model.group.position.set(a[1], a[2], a[3]);
      S.add(p.air.model.group);
    }
    p.air.to.set(a[1], a[2], a[3]);
    p.air.turn.set(a[4], a[5], a[6], a[7]).normalize();
  };
  window.netGone = p => { if (p.air) S.remove(p.air.model.group); peers.delete(p); gone?.(p); };

  // ---------- Управление ----------
  const el = (tag, parent, css, text = '') => { const e = parent.appendChild(document.createElement(tag)); e.style.cssText = css; e.textContent = text; return e; };
  const hud = el('div', document.body, 'position:fixed;inset:0;z-index:4;display:none;touch-action:none');
  const info = el('div', document.body, 'position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:5;white-space:nowrap;pointer-events:none;text-shadow:0 0 4px #000');
  el('div', hud, 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:30px;pointer-events:none', '⌖');
  const exit = el('button', hud, 'position:absolute;left:8px;top:76px', 'Покинуть');
  const row = el('div', hud, 'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:10px;white-space:nowrap');
  const rocketButton = el('button', row, 'background:#c22b;padding:16px', 'РАКЕТА');
  const gunButton = el('button', row, 'background:#c80b;padding:16px;touch-action:none', 'ПУШКА');
  function stick(side) {
    const base = el('div', hud, `position:absolute;${side}:20px;bottom:20px;width:140px;height:140px;border-radius:50%;border:2px solid #fff8;background:#0004;touch-action:none`);
    const knob = el('div', base, 'position:absolute;left:45px;top:45px;width:50px;height:50px;border-radius:50%;background:#fffc;pointer-events:none');
    const s = {x: 0, y: 0, base};
    const set = (x, y) => { s.x = x; s.y = y; knob.style.transform = `translate(${x * 45}px,${-y * 45}px)`; };
    const read = e => { const r = base.getBoundingClientRect(); set(clamp((e.clientX - r.left - 70) / 55, -1, 1), clamp((r.top + 70 - e.clientY) / 55, -1, 1)); };
    base.onpointerdown = e => { base.setPointerCapture(e.pointerId); read(e); };
    base.onpointermove = e => { if (base.hasPointerCapture(e.pointerId)) read(e); };
    base.onpointerup = base.onpointercancel = () => set(0, 0);
    return s;
  }
  const L = stick('left'), R = stick('right');
  let shooting = false, cool = 0, gunCool = 0, side = 1, shots = 0;
  gunButton.onpointerdown = e => { gunButton.setPointerCapture(e.pointerId); shooting = true; };
  gunButton.onpointerup = gunButton.onpointercancel = () => shooting = false;

  const tmp = V(), tmp2 = V(), tmp3 = V(), fwd = V(), right = V(), up = V(), cam = V(), look = V();
  const euler = new T.Euler(0, 0, 0, 'YXZ'), q = new T.Quaternion(), Y = V(0, 1, 0);
  const oldFog = () => craft?.fog;
  rocketButton.onpointerdown = () => {
    if (!craft || cool > 0) return;
    cool = .45;
    side = -side;
    const g = craft.model.group;
    fwd.set(0, 0, -1).applyQuaternion(g.quaternion);
    tmp2.set(side * 2.6, -.8, -2).applyQuaternion(g.quaternion).add(g.position);
    tmp3.copy(fwd).multiplyScalar(90).add(craft.vel);
    launch(rockets, tmp2, tmp3, 5, true);
    window.netSend?.({t: 'rk', a: [...tmp2.toArray(), ...tmp3.toArray()].map(Math.round)});
  };

  const warFog = new T.Fog(0x99aabb);
  Object.defineProperty(warFog, 'near', {get: () => 300, set() {}});
  Object.defineProperty(warFog, 'far', {get: () => 900, set() {}});
  async function board(type) {
    if (craft || drive() || document.body.classList.contains('veh')) return;
    const m = model(type), dir = C.getWorldDirection(V()).setY(0).normalize(), yaw = Math.atan2(-dir.x, -dir.z);
    const pos = m.group.position.copy(me).addScaledVector(dir, type ? 0 : 14);
    pos.y = type ? 110 : floorAt(pos.x, pos.z) + 1.9;
    m.group.quaternion.setFromAxisAngle(Y, yaw);
    await comp.renderer.compileAsync(m.group, C, S);
    craft = {model: m, vel: type ? dir.clone().multiplyScalar(80) : V(), yaw, pitch: 0, roll: 0, spool: 0, throttle: .6, fog: S.fog, far: C.far, home: me.clone()};
    S.add(m.group);
    S.fog = warFog;
    C.far = 1200;
    C.updateProjectionMatrix();
    hp.air = 200;
    hud.style.display = 'block';
    gunButton.style.display = type ? 'none' : '';
    document.body.classList.add('veh');
  }
  function leave(destroyed) {
    if (!craft) return;
    const g = craft.model.group;
    if (destroyed || craft.model.type) me.copy(craft.home);
    else { me.set(5, 0, 0).applyQuaternion(g.quaternion).add(g.position); me.y = ground(me.x, me.z); }
    S.remove(g);
    S.fog = oldFog();
    C.far = craft.far;
    C.updateProjectionMatrix();
    craft = null;
    shooting = false;
    hud.style.display = 'none';
    document.body.classList.remove('veh');
  }
  exit.onclick = () => leave(false);
  window.boardAir = board;

  // ---------- Физика ----------
  function physics(dt) {
    const g = craft.model.group, v = craft.vel, floor = floorAt(g.position.x, g.position.z);
    if (!craft.model.type) {
      craft.spool = Math.min(1, craft.spool + dt / 3);
      const landed = g.position.y <= floor + 1.95;
      const k = Math.min(1, dt * 2.2);
      craft.pitch += ((landed ? 0 : -R.y * .5) - craft.pitch) * k;
      craft.roll += ((landed ? 0 : -R.x * .55) - craft.roll) * k;
      craft.yaw -= L.x * 1.3 * dt;
      g.quaternion.setFromEuler(euler.set(craft.pitch, craft.yaw, craft.roll));
      up.set(0, 1, 0).applyQuaternion(g.quaternion);
      const lift = craft.spool ** 2 * 9.81 * (1 + L.y * .75) / Math.max(.75, up.y);
      v.addScaledVector(up, lift * dt);
      v.y -= 9.81 * dt;
      v.multiplyScalar(1 - (.25 + v.length() * .006) * dt);
      if (!L.y) v.y *= 1 - dt * 1.5;
      for (const r of craft.model.rotors) r.rotation[r.position.z > 5 ? 'x' : 'y'] += craft.spool * 38 * dt;
    } else {
      craft.throttle = clamp(craft.throttle + L.y * dt * .6, 0, 1);
      g.quaternion.multiply(q.setFromEuler(euler.set(-R.y * 1.3 * dt, -L.x * .3 * dt, -R.x * 2.6 * dt)));
      fwd.set(0, 0, -1).applyQuaternion(g.quaternion);
      right.set(1, 0, 0).applyQuaternion(g.quaternion);
      let speed = v.length();
      speed += (craft.throttle * 48 - speed * speed * .0022 - 9.81 * fwd.y) * dt;
      speed = Math.max(20, speed);
      g.quaternion.premultiply(q.setFromAxisAngle(Y, right.y * 9.81 / Math.max(40, speed) * 1.6 * dt));
      if (Math.max(Math.abs(g.position.x), Math.abs(g.position.z)) > 2300) {
        tmp.copy(g.position).negate().setY(0);
        g.quaternion.premultiply(q.setFromAxisAngle(Y, Math.sign(fwd.z * tmp.x - fwd.x * tmp.z) * dt * .8));
      }
      fwd.set(0, 0, -1).applyQuaternion(g.quaternion);
      const sink = speed < 55 ? (55 - speed) * .8 : 0;
      v.lerp(tmp.copy(fwd).multiplyScalar(speed).setY(fwd.y * speed - sink), Math.min(1, dt * 4));
      for (const f of craft.model.flames) f.scale.set(1, 1, .2 + craft.throttle * (1 + Math.random() * .25));
    }
    g.position.addScaledVector(v, dt);
    g.position.y = Math.min(400, g.position.y);
    const under = floorAt(g.position.x, g.position.z), height = craft.model.type ? 1.5 : 1.9;
    if (g.position.y < under + height) {
      if (craft.model.type || v.y < -8 || v.length() > 18) { window.blast?.(g.position, 5); say('Крушение'); leave(true); return; }
      g.position.y = under + height;
      v.set(v.x * .9, Math.max(0, v.y), v.z * .9);
    }
  }

  setTimeout(() => {
    const blast = window.blast;
    window.blast = (p, r) => { // урон чужой технике
      blast?.(p, r);
      for (const t of targets()) {
        const dist = t.pos.distanceTo(p);
        if (dist > r + t.size * .7) continue;
        window.netSend?.({t: 'vh', to: t.p.id, k: t.kind, d: Math.round(r * 24)});
        say('Попадание по технике игрока ' + t.p.nick);
      }
    };
    const shot = window.onShot;
    window.onShot = (gun, mag, from, dir) => {
      shot?.(gun, mag, from, dir);
      const power = {'Пистолет': 2, 'Автомат': 3, 'Дробовик': 8, 'Снайперская винтовка': 25, 'Миниган': 2}[gun];
      if (!power) return;
      for (const t of targets()) {
        tmp.copy(t.pos).sub(from);
        const along = tmp.dot(dir);
        if (along > 0 && along < 300 && tmp.addScaledVector(dir, -along).length() < t.size * .6) window.netSend?.({t: 'vh', to: t.p.id, k: t.kind, d: power});
      }
    };
    const before = S.onBeforeRender, hidden = [];
    S.onBeforeRender = (...args) => {
      before.apply(S, args);
      if (!craft) return;
      C.position.copy(cam);
      C.lookAt(look);
      C.updateMatrixWorld();
      for (const o of C.children) if (o.visible) { hidden.push(o); o.visible = false; }
    };
    let last = performance.now();
    const render = comp.render.bind(comp);
    comp.render = () => {
      const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
      last = now;
      cool -= dt; gunCool -= dt; noteTime -= dt;
      if (craft) physics(dt);
      if (craft) {
        const g = craft.model.group, jet = craft.model.type;
        if (shooting && !jet && gunCool <= 0) {
          gunCool = .09;
          fwd.set(0, 0, -1).applyQuaternion(g.quaternion);
          tmp2.set(0, -1.1, -5.2).applyQuaternion(g.quaternion).add(g.position);
          tmp3.copy(fwd).multiplyScalar(280).add(craft.vel);
          tmp3.x += Math.random() * 4 - 2; tmp3.y += Math.random() * 4 - 2;
          launch(bullets, tmp2, tmp3, 1.5, ++shots % 2 === 0);
        }
        fwd.set(0, 0, -1).applyQuaternion(g.quaternion);
        cam.copy(g.position).addScaledVector(fwd, jet ? -24 : -18);
        cam.y += jet ? 7 : 6;
        cam.y = Math.max(cam.y, ground(cam.x, cam.z) + 2);
        look.copy(g.position).addScaledVector(fwd, 30);
        C.position.copy(cam);
        me.copy(g.position);
      }
      for (const o of rockets) if (o.mesh.visible) fly(o, dt, true);
      for (const o of bullets) if (o.mesh.visible) fly(o, dt, false);
      for (const p of peers) if (p.air) {
        const o = p.air.model.group, k = Math.min(1, dt * 10);
        o.position.lerp(p.air.to, k);
        o.quaternion.slerp(p.air.turn, k);
        for (const r of p.air.model.rotors) r.rotation[r.position.z > 5 ? 'x' : 'y'] += 38 * dt;
      }
      info.textContent = noteTime > 0 ? note : craft ? `${Math.round(craft.vel.length() * 3.6)} км/ч · высота ${Math.round(craft.model.group.position.y)} м · прочность ${Math.round(hp.air)}` : '';
      render();
      while (hidden.length) hidden.pop().visible = true;
    };

    // ---------- Сворачиваемое меню ----------
    const style = el('style', document.head, '');
    style.textContent = `#mainmenu{position:fixed;left:8px;top:74px;z-index:12;display:none;grid-template-columns:1fr 1fr;gap:6px;background:#0b0f18e8;padding:8px;border-radius:14px}
      #mainmenu.open{display:grid}
      #mainmenu button,#mainmenu button[data-i]{position:static!important;width:130px!important;height:38px!important;font-size:11px!important;margin:0}
      #mainmenu button::before{width:18px!important;height:18px!important;margin-right:6px}`;
    const burger = el('button', document.body, 'position:fixed;left:8px;top:30px;width:46px;height:38px;padding:0;font-size:20px;z-index:12', '☰');
    const menu = el('div', document.body, '');
    menu.id = 'mainmenu';
    burger.onclick = () => menu.classList.toggle('open');
    el('button', menu, '', 'Вертолёт').onclick = () => { menu.classList.remove('open'); board(0); };
    el('button', menu, '', 'Истребитель').onclick = () => { menu.classList.remove('open'); board(1); };
    const names = ['Машина', 'Время', 'Планшет', 'Рация', '⚙ Графика', 'Техника', 'Война', 'Сеть', 'High', 'Low'];
    const collect = () => {
      for (const b of document.querySelectorAll('body>button, #ui>button')) {
        if (!names.includes(b.textContent)) continue;
        b.style.cssText = '';
        b.className = '';
        menu.appendChild(b);
        b.addEventListener('click', () => menu.classList.remove('open'));
      }
    };
    collect();
    setTimeout(collect, 2000);
  }, 600);
}