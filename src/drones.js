import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function drones({T, S, C, comp, me, drive}) {
  // Материалы
  const weave = document.createElement('canvas');
  weave.width = weave.height = 128;
  const w = weave.getContext('2d');
  for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
    w.fillStyle = (x + y) % 4 < 2 ? '#34363a' : '#0e0f11';
    w.fillRect(x * 8, y * 8, 8, 8);
  }
  const carbonMap = new T.CanvasTexture(weave);
  carbonMap.wrapS = carbonMap.wrapT = T.RepeatWrapping;
  carbonMap.repeat.set(12, 12);
  carbonMap.colorSpace = T.SRGBColorSpace;
  const mat = (color, roughness, metalness, more = {}) =>
    new T.MeshPhysicalMaterial({color, roughness, metalness, side: T.DoubleSide, ...more});
  const M = {
    carbon: mat(0xffffff, .35, .3, {map: carbonMap, clearcoat: 1}),
    plastic: mat(0x1b1d20, .85, 0), orange: mat(0xd8641a, .7, 0),
    metal: mat(0x9aa1a8, .28, .9), copper: mat(0xb8733a, .35, .9),
    army: mat(0x4a5233, .6, .4), glass: mat(0x0a1830, .05, .8),
    disc: mat(0x9aa4ad, .4, 0, {transparent: true, opacity: .16, depthWrite: false})
  };

  // Геометрия без кубов и сфер
  const lathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  const plate = (pts, depth) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))),
    {depth, bevelSize: depth * .2, bevelThickness: depth * .2, bevelSegments: 2}).rotateX(-Math.PI / 2);
  const tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 16, r, 8);
  const oct = (a, b) => [[-a + .012, -b], [a - .012, -b], [a, -b + .012], [a, b - .012], [a - .012, b], [-a + .012, b], [-a, b - .012], [-a, -b + .012]];

  class BaseDrone {
    constructor() {
      this.group = new T.Group();
      this.parts = new Map();
      this.props = [];
      this.pos = this.group.position;
      this.quat = this.group.quaternion;
      this.vel = new T.Vector3();
      this.blastRadius = 2;
      this.battery = 240;
      this.scale = 1;
      this.camTilt = 0;
      this.autoLaunch = true;
      this.needsRamp = true;
      this.airborne = false;
      this.dead = false;
    }
    part(geo, m, x = 0, y = 0, z = 0) {
      geo.translate(x, y, z);
      if (!this.parts.has(m)) this.parts.set(m, []);
      this.parts.get(m).push(geo.index ? geo.toNonIndexed() : geo);
    }
    finalize() { // один VBO на материал
      for (const [m, list] of this.parts) {
        const mesh = new T.Mesh(mergeGeometries(list), m);
        mesh.castShadow = m !== M.disc;
        this.group.add(mesh);
      }
      this.group.scale.setScalar(this.scale);
    }
    motor(x, y, z, radius, dir) {
      this.part(lathe([[0, 0], [.017, 0], [.019, .004], [.019, .022], [.014, .027], [0, .027]]), M.metal, x, y, z);
      this.part(lathe([[.0195, .006], [.0195, .016]]), M.copper, x, y, z);
      this.part(lathe([[0, .027], [.005, .027], [.004, .04], [0, .042]], 8), M.plastic, x, y, z);
      const prop = new T.Group();
      prop.position.set(x, y + .032, z);
      const blade = plate([[.004, -.006], [.03, -.012], [radius * .9, -.007], [radius, .002], [radius * .6, .01], [.01, .006]], .0015);
      for (let i = 0; i < 3; i++) {
        const b = new T.Mesh(blade, M.orange);
        b.rotation.set(.18 * dir, i * Math.PI * 2 / 3, 0, 'YXZ');
        prop.add(b);
      }
      const disc = new T.Mesh(new T.CircleGeometry(radius, 32).rotateX(-Math.PI / 2), M.disc);
      disc.position.copy(prop.position);
      this.group.add(prop, disc);
      this.props.push({prop, disc, dir});
    }
    spin(power, dt) {
      for (const p of this.props) {
        p.prop.rotation.y += p.dir * power * 90 * dt;
        p.disc.visible = power > .15;
      }
    }
    buildRamp() { // пусковая рампа для дронов 2-5
      const ramp = new T.Group();
      for (const x of [-.25, .25]) {
        const rail = new T.Mesh(tube([[x, 0, .8], [x, .25, 0], [x, .6, -.8]], .03), M.metal);
        const leg = new T.Mesh(tube([[x, 0, -.6], [x, .5, -.6]], .025), M.army);
        ramp.add(rail, leg);
      }
      return ramp;
    }
    update() {} // физику задаёт наследник
  }

  class FpvDrone extends BaseDrone {
    constructor() {
      super();
      this.name = 'FPV-камикадзе';
      this.blastRadius = 3.5;
      this.scale = 1.8;
      this.camTilt = Math.PI / 4;
      this.autoLaunch = false;
      this.needsRamp = false;
      this.rest = .075 * 1.8;
      this.omega = new T.Vector3();
      this.up = new T.Vector3();
      this.dq = new T.Quaternion();
      this.euler = new T.Euler();
      this.build();
      this.finalize();
    }
    build() {
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        this.part(plate([[0, -.014], [.14, -.01], [.17, -.022], [.185, 0], [.17, .022], [.14, .01], [0, .014]], .006).rotateY(a), M.carbon);
        this.motor(Math.cos(a) * .165, .006, -Math.sin(a) * .165, .064, i % 2 ? 1 : -1);
        this.part(tube([[0, .012, 0], [Math.cos(a) * .08, .014, -Math.sin(a) * .08], [Math.cos(a) * .15, .009, -Math.sin(a) * .15]], .0025), M.plastic);
      }
      this.part(plate(oct(.038, .07), .004), M.carbon, 0, -.002);
      this.part(plate(oct(.034, .065), .004), M.carbon, 0, .044);
      for (const x of [-.026, .026]) for (const z of [-.052, .052])
        this.part(lathe([[0, 0], [.005, 0], [.005, .042], [0, .042]], 8), M.metal, x, .004, z);
      this.part(plate(oct(.028, .05), .026), M.plastic, 0, .056); // аккумулятор
      this.part(plate(oct(.03, .009), .032), M.orange, 0, .054);
      // камера под 45 градусов
      this.part(lathe([[0, -.018], [.018, -.018], [.02, .012], [.012, .016], [.012, .026]]).rotateX(-Math.PI / 4), M.plastic, 0, .03, -.075);
      this.part(lathe([[0, .026], [.011, .025], [0, .03]]).rotateX(-Math.PI / 4), M.glass, 0, .03, -.075);
      // антенна
      this.part(tube([[0, .045, .065], [0, .08, .1], [0, .14, .115]], .003), M.plastic);
      this.part(lathe([[0, 0], [.012, .002], [.014, .012], [.008, .02], [0, .022]]), M.orange, 0, .14, .115);
      // снаряд с взрывателем
      this.part(lathe([[0, -.13], [.014, -.125], [.03, -.08], [.032, .05], [.022, .08], [.02, .1], [0, .1]]).rotateX(Math.PI / 2), M.army, 0, -.04);
      this.part(lathe([[0, 0], [.01, .004], [.008, .026], [.003, .035], [0, .036]], 12).rotateX(-Math.PI / 2), M.metal, 0, -.04, -.128);
      for (const z of [-.04, .04]) this.part(new T.TorusGeometry(.036, .003, 8, 24), M.plastic, 0, -.035, z);
    }
    // Acro: стики задают скорость вращения, горизонт сам не выравнивается
    update(dt, stick, floor) {
      const k = Math.min(1, dt * 18);
      this.omega.x += (-stick.pitch * 8 - this.omega.x) * k;
      this.omega.y += (-stick.yaw * 5 - this.omega.y) * k;
      this.omega.z += (-stick.roll * 9 - this.omega.z) * k;
      this.euler.set(this.omega.x * dt, this.omega.y * dt, this.omega.z * dt);
      this.quat.multiply(this.dq.setFromEuler(this.euler)).normalize();
      this.up.set(0, 1, 0).applyQuaternion(this.quat);
      this.vel.addScaledVector(this.up, stick.throttle * 36 * dt);
      this.vel.y -= 9.81 * dt;
      this.vel.multiplyScalar(Math.max(0, 1 - (.08 + .012 * this.vel.length()) * dt));
      this.pos.addScaledVector(this.vel, dt);
      if (!this.airborne && this.pos.y <= floor + this.rest) {
        this.euler.setFromQuaternion(this.quat, 'YXZ');
        this.quat.setFromEuler(this.euler.set(0, this.euler.y, 0, 'YXZ'));
        this.euler.order = 'XYZ';
        this.pos.y = floor + this.rest;
        this.vel.set(0, 0, 0);
      }
      if (this.pos.y > floor + 1) this.airborne = true;
      this.spin(.2 + stick.throttle, dt);
    }
  }

  const list = [['FPV-камикадзе', FpvDrone], ['Разведчик (скоро)'], ['Баба-Яга (скоро)'], ['Дельта-крыло (скоро)'], ['Ланцет (скоро)']];

  // Дома для столкновений
  const cells = new Map();
  for (const [h, p] of MAP.b) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let x = Math.floor(Math.min(...xs) / 40); x <= Math.floor(Math.max(...xs) / 40); x++)
      for (let z = Math.floor(Math.min(...zs) / 40); z <= Math.floor(Math.max(...zs) / 40); z++) {
        const key = x * 10000 + z;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push({h, p});
      }
  }
  function roofAt(x, z) {
    const found = cells.get(Math.floor(x / 40) * 10000 + Math.floor(z / 40));
    let top = 0;
    if (found) for (let n = 0; n < found.length; n++) {
      const {h, p} = found[n];
      let c = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++)
        if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
      if (c && h > top) top = h;
    }
    return top;
  }
  const groundAt = (x, z) => window.G ? window.G(x, z) : 0;

  // Интерфейс
  const el = (tag, parent, css, text = '') => {
    const e = parent.appendChild(document.createElement(tag));
    e.style.cssText = css;
    e.textContent = text;
    return e;
  };
  const body = document.body;
  const tabletButton = el('button', body, 'position:fixed;right:12px;top:176px', 'Планшет');
  const tablet = el('div', body, 'position:fixed;inset:8% 25%;z-index:5;background:#08131cf2;border:6px solid #222;border-radius:18px;padding:12px;overflow:auto;display:none');
  const action = el('button', body, 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:3;padding:16px 28px;background:#2a7;display:none');
  const cancel = el('button', body, 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:3;display:none', 'Убрать');
  const hud = el('div', body, 'position:fixed;inset:0;z-index:4;touch-action:none;display:none');
  const info = el('div', hud, 'position:absolute;left:50%;top:40px;transform:translateX(-50%);text-shadow:0 0 4px #000;white-space:nowrap');
  el('div', hud, 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:28px', '⌖');
  const nightButton = el('button', hud, 'position:absolute;right:12px;top:12px', 'Ночное зрение');
  const exitButton = el('button', hud, 'position:absolute;left:12px;top:12px', 'Выход');

  const stick = {pitch: 0, roll: 0, yaw: 0, throttle: 0};
  function pad(side, move) {
    const base = el('div', hud, `position:absolute;${side}:30px;bottom:30px;width:150px;height:150px;border-radius:50%;border:2px solid #fff8;touch-action:none`);
    const knob = el('div', base, 'position:absolute;left:50px;top:50px;width:50px;height:50px;border-radius:50%;background:#fff8;pointer-events:none');
    const set = (x, y) => { knob.style.left = 50 + x * 50 + 'px'; knob.style.top = 50 - y * 50 + 'px'; move(x, y); };
    let id = null, lastY = 0;
    const read = e => {
      const r = base.getBoundingClientRect();
      const x = T.MathUtils.clamp((e.clientX - r.left - 75) / 60, -1, 1);
      lastY = T.MathUtils.clamp((r.top + 75 - e.clientY) / 60, -1, 1);
      set(x, lastY);
    };
    base.onpointerdown = e => { id = e.pointerId; base.setPointerCapture(id); read(e); };
    base.onpointermove = e => { if (e.pointerId === id) read(e); };
    base.onpointerup = base.onpointercancel = () => { id = null; set(0, side === 'left' ? lastY : 0); };
    return set;
  }
  const leftPad = pad('left', (x, y) => { stick.yaw = x; stick.throttle = (y + 1) / 2; });
  const rightPad = pad('right', (x, y) => { stick.roll = x; stick.pitch = y; });

  // Пульт в руке
  const remote = new T.Group();
  const add = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); remote.add(o); };
  add(plate(oct(.14, .075), .035), M.plastic, 0, 0, 0);
  add(plate(oct(.05, .035), .006), M.glass, 0, .042, -.01);
  for (const x of [-.09, .09]) {
    add(lathe([[0, 0], [.012, 0], [.008, .035], [.018, .042], [0, .046]]), M.metal, x, .04, .01);
    add(tube([[0, 0, 0], [x * .2, .02, -.08], [x * .35, .03, -.14]], .006), M.plastic, x, .02, -.07);
  }
  remote.position.set(0, -.24, -.55);
  remote.rotation.x = .7;
  remote.visible = false;
  C.add(remote);

  let drone = null, ramp = null, state = 'idle', night = false, deadTime = 0, timer = 0;
  const dir = new T.Vector3(), eye = new T.Vector3(), tilt = new T.Quaternion(), X = new T.Vector3(1, 0, 0);
  const canvas = comp.renderer.domElement;

  function setNight(on) {
    night = on;
    canvas.style.filter = on ? 'brightness(2.6) grayscale(1) sepia(1) hue-rotate(65deg) saturate(3.5) contrast(1.15)' : '';
  }
  function pilot(on) {
    state = on ? 'fly' : drone ? 'placed' : 'idle';
    hud.style.display = on ? 'block' : 'none';
    action.style.display = cancel.style.display = state === 'placed' ? 'block' : 'none';
    action.textContent = 'Активация';
    remote.visible = state === 'placed';
    if (!on) setNight(false);
  }
  function remove() {
    if (drone) {
      C.remove(drone.group);
      S.remove(drone.group);
    }
    if (ramp) S.remove(ramp);
    drone = ramp = null;
    pilot(false);
  }
  tabletButton.onclick = () => {
    if (drive()) return;
    tablet.textContent = '';
    el('div', tablet, 'margin-bottom:8px', 'ПЛАНШЕТ ОПЕРАТОРА');
    for (const [name, Type] of list) el('button', tablet, 'display:block;width:100%;margin:6px 0', name).onclick = () => {
      if (!Type) return;
      remove();
      drone = new Type();
      drone.group.position.set(0, -.22, -.8);
      drone.group.rotation.set(.35, .5, 0);
      C.add(drone.group);
      state = 'hand';
      tablet.style.display = 'none';
      action.textContent = 'Поставить';
      action.style.display = cancel.style.display = 'block';
    };
    el('button', tablet, 'margin-top:8px', 'Закрыть').onclick = () => tablet.style.display = 'none';
    tablet.style.display = 'block';
  };
  action.onclick = () => {
    if (state === 'hand') {
      C.getWorldDirection(dir).setY(0).normalize();
      const x = me.x + dir.x * 1.8, z = me.z + dir.z * 1.8, roof = roofAt(x, z);
      const floor = roof && me.y >= roof - .5 ? roof : groundAt(x, z);
      C.remove(drone.group);
      drone.pos.set(x, floor + (drone.needsRamp ? .7 : drone.rest), z);
      drone.quat.setFromAxisAngle(eye.set(0, 1, 0), Math.atan2(-dir.x, -dir.z));
      S.add(drone.group);
      if (drone.needsRamp) {
        ramp = drone.buildRamp();
        ramp.position.set(x, floor, z);
        ramp.quaternion.copy(drone.quat);
        S.add(ramp);
      }
      pilot(false);
    } else if (state === 'placed') {
      drone.airborne = drone.autoLaunch;
      leftPad(0, -1);
      rightPad(0, 0);
      pilot(true);
    }
  };
  cancel.onclick = remove;
  exitButton.onclick = () => { if (!drone.dead) pilot(false); };
  nightButton.onclick = () => setNight(!night);

  function explode() {
    drone.dead = true;
    deadTime = 1.6;
    drone.group.visible = false;
    window.blast?.(drone.pos, drone.blastRadius);
  }
  function simulate(dt) {
    if (drone.dead) {
      if ((deadTime -= dt) <= 0) remove();
      return;
    }
    const steps = Math.max(1, Math.ceil(drone.vel.length() * dt / .3));
    for (let i = 0; i < steps && !drone.dead; i++) {
      const roof = roofAt(drone.pos.x, drone.pos.z);
      const onRoof = roof > 0 && drone.pos.y >= roof - .1;
      const floor = onRoof ? roof : groundAt(drone.pos.x, drone.pos.z);
      drone.update(dt / steps, stick, floor);
      const top = roofAt(drone.pos.x, drone.pos.z), wall = top > 0 && drone.pos.y < top - .1 && !onRoof;
      const hit = drone.pos.y < floor + drone.rest;
      if (wall) explode();
      else if (hit && drone.airborne) {
        if (drone.vel.length() > 4 || drone.up.y < .75) explode();
        else drone.airborne = false;
      }
    }
    drone.battery -= dt;
    if (!drone.dead && (drone.battery <= 0 || Math.hypot(drone.pos.x - me.x, drone.pos.z - me.z) > 1500)) explode();
  }

  let last = performance.now();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now;
    if (state === 'fly') {
      simulate(dt);
      if (drone) C.position.copy(drone.pos); // чтобы мир прорисовывался вокруг дрона
      if (drone && (timer -= dt) < 0) {
        timer = .2;
        info.textContent = `${Math.round(drone.vel.length() * 3.6)} км/ч   высота ${Math.round(drone.pos.y - groundAt(drone.pos.x, drone.pos.z))} м   до тебя ${Math.round(drone.pos.distanceTo(me))} м   АКБ ${Math.ceil(drone.battery / 2.4)}%`;
      }
    }
    render();
  };
  S.onBeforeRender = () => {
    if (state === 'idle') return;
    for (let i = 0; i < C.children.length; i++) {
      const o = C.children[i];
      if (o !== remote && (!drone || o !== drone.group)) o.visible = false;
    }
    if (state !== 'fly' || !drone) return;
    eye.set(0, .06, -.14).applyQuaternion(drone.quat);
    C.position.copy(drone.pos).add(eye);
    C.quaternion.copy(drone.quat).multiply(tilt.setFromAxisAngle(X, drone.camTilt));
    if (C.fov !== 100) { C.fov = 100; C.updateProjectionMatrix(); }
    drone.group.visible = false;
    C.updateMatrixWorld();
  };
  const restore = () => { if (drone && !drone.dead && state !== 'fly') drone.group.visible = true; };
  setInterval(restore, 100);
}