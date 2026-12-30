export function moreDrones({T, S, comp, BaseDrone, lathe, plate, tube, oct, M, roofAt, groundAt}) {
  const phys = (color, more = {}) => new T.MeshPhysicalMaterial({color, roughness: .6, metalness: .2, side: T.DoubleSide, ...more});
  const grey = phys(0x80868d), white = phys(0xc9ccce);
  const red = phys(0xff2222, {emissive: 0xff0000}), green = phys(0x22ff44, {emissive: 0x00ff22});
  const Y = new T.Vector3(0, 1, 0), FWD = new T.Vector3(0, 0, -1);
  const tmp = new T.Vector3(), tmpV = new T.Vector3();
  const canvas = comp.renderer.domElement;
  const rod = (d, pts, r, m) => d.part(tube(pts, r), m);
  const floorAt = (x, z) => Math.max(groundAt(x, z), roofAt(x, z));

  // Коптеры со стабилизацией: отпустил стики - висит
  class Copter extends BaseDrone {
    constructor() {
      super();
      this.spring = true;
      this.yaw = 0;
      this.lift = 0;
      this.up = new T.Vector3(0, 1, 0);
      this.view = new T.Quaternion();
      this.euler = new T.Euler(0, 0, 0, 'YXZ');
    }
    launch() {
      if (this.launched) return;
      this.launched = true;
      this.lift = 5;
      this.yaw = this.euler.setFromQuaternion(this.quat).y;
      this.view.copy(this.quat);
    }
    update(dt, s, floor) {
      this.yaw -= s.yaw * this.turn * dt;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      let vy = (s.throttle * 2 - 1) * this.climb;
      if (this.lift > 0) { vy = 3; this.lift -= 3 * dt; }
      tmp.set((-sin * s.pitch + cos * s.roll) * this.speed, vy, (-cos * s.pitch - sin * s.roll) * this.speed);
      this.vel.lerp(tmp, Math.min(1, dt * this.response));
      this.pos.addScaledVector(this.vel, dt);
      if (!this.airborne && this.pos.y < floor + this.rest) { this.pos.y = floor + this.rest; this.vel.set(0, Math.max(0, this.vel.y), 0); }
      if (this.pos.y > floor + 1) this.airborne = true;
      this.quat.setFromEuler(this.euler.set(-s.pitch * .22, this.yaw, -s.roll * .22));
      this.view.setFromAxisAngle(Y, this.yaw);
      this.spin(.6, dt);
    }
  }

  class Recon extends Copter {
    constructor() {
      super();
      Object.assign(this, {speed: 18, climb: 6, turn: 2, response: 3, rest: .14, scale: 1.8, blastRadius: .6, camTilt: -.3, fov: 80, battery: 600, max: 600});
      this.part(plate([[-.035, -.11], [.035, -.11], [.055, -.04], [.05, .08], [.025, .12], [-.025, .12], [-.05, .08], [-.055, -.04]], .035), grey);
      this.part(lathe([[0, 0], [.04, 0], [.032, .016], [0, .024]]).scale(1, 1, 2), grey, 0, .04);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        rod(this, [[x * .04, .02, z * .06], [x * .1, .025, z * .09], [x * .17, .02, z * .15]], .011, grey);
        this.motor(x * .17, .015, z * .15, .085, x * z);
        this.part(lathe([[0, 0], [.008, .004], [0, .012]], 8), z < 0 ? red : green, x * .17, -.005, z * .15);
      }
      for (const x of [-.045, .045]) rod(this, [[x, 0, .05], [x, -.04, .07], [x, -.07, .07]], .005, M.plastic);
      this.part(new T.TorusGeometry(.028, .004, 8, 24), M.metal, 0, -.025, -.12);
      this.part(new T.TorusGeometry(.024, .004, 8, 24).rotateY(Math.PI / 2), M.metal, 0, -.025, -.12);
      this.part(new T.TorusGeometry(.021, .004, 8, 24).rotateX(Math.PI / 2), M.metal, 0, -.025, -.12);
      this.part(lathe([[0, -.02], [.018, -.015], [.018, .016], [0, .018]]).rotateX(-Math.PI / 2), M.plastic, 0, -.025, -.12);
      this.part(lathe([[0, .018], [.012, .017], [0, .024]]).rotateX(-Math.PI / 2), M.glass, 0, -.025, -.12);
      this.finalize();
      let thermal = false;
      this.buttons = [
        ['Зум', () => this.fov = this.fov > 60 ? 40 : this.fov > 30 ? 20 : this.fov > 15 ? 8 : 80],
        ['Тепловизор', () => { thermal = !thermal; canvas.style.filter = thermal ? 'grayscale(1) invert(1) contrast(1.6)' : ''; }],
        ['Камера вниз', () => this.camTilt = this.camTilt > -1 ? -1.4 : -.3]];
    }
  }

  // Мины
  const mineGeo = lathe([[0, -.09], [.035, -.07], [.04, .03], [.015, .06], [.035, .09], [0, .09]], 12);
  const bombs = [];
  for (let i = 0; i < 6; i++) {
    const mesh = new T.Mesh(mineGeo, M.army);
    mesh.scale.setScalar(2.5);
    mesh.visible = false;
    S.add(mesh);
    bombs.push({mesh, v: new T.Vector3()});
  }
  const ring = new T.Mesh(new T.RingGeometry(1.2, 1.6, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({color: 0xff2222, depthTest: false, transparent: true}));
  ring.visible = false;
  S.add(ring);
  function fall(p, v, dt) {
    v.y -= 9.81 * dt;
    v.multiplyScalar(1 - .03 * dt);
    p.addScaledVector(v, dt);
    return p.y <= floorAt(p.x, p.z);
  }

  class Bomber extends Copter {
    constructor() {
      super();
      Object.assign(this, {speed: 11, climb: 3, turn: .9, response: .8, rest: .45, scale: 3.5, blastRadius: 4, camTilt: -1.35, fov: 75, battery: 700, max: 700, ammo: 6});
      this.part(plate([[-.06, -.1], [.06, -.1], [.11, 0], [.06, .1], [-.06, .1], [-.11, 0]], .012), M.carbon);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + Math.PI / 6, x = Math.cos(a), z = Math.sin(a);
        rod(this, [[x * .08, 0, z * .08], [x * .2, .005, z * .2], [x * .32, 0, z * .32]], .012, M.carbon);
        this.motor(x * .32, 0, z * .32, .15, i % 2 ? 1 : -1);
      }
      this.part(plate(oct(.065, .095), .05), M.plastic, 0, .025);
      this.part(plate(oct(.068, .012), .056), M.orange, 0, .023);
      rod(this, [[-.02, .08, .09], [-.03, .14, .13], [-.03, .2, .14]], .004, M.plastic);
      for (const x of [-.1, .1]) {
        rod(this, [[x * .6, 0, -.05], [x, -.06, -.07], [x, -.12, -.08]], .007, M.metal);
        rod(this, [[x * .6, 0, .05], [x, -.06, .07], [x, -.12, .08]], .007, M.metal);
        rod(this, [[x, -.12, -.12], [x, -.125, 0], [x, -.12, .12]], .007, M.carbon);
      }
      this.part(lathe([[0, 0], [.035, 0], [.035, .03], [0, .03]]), M.metal, 0, -.035);
      this.finalize();
      this.mines = [];
      for (let i = 0; i < 6; i++) {
        const mine = new T.Mesh(mineGeo, M.army), a = i * Math.PI / 3;
        mine.scale.setScalar(.6);
        mine.position.set(Math.cos(a) * .055, -.075, Math.sin(a) * .055);
        this.group.add(mine);
        this.mines.push(mine);
      }
      this.buttons = [['СБРОС', () => this.drop()]];
    }
    drop() {
      const b = bombs.find(q => !q.mesh.visible);
      if (!b || !this.ammo || this.dead) return;
      this.mines[--this.ammo].visible = false;
      b.mesh.position.copy(this.pos);
      b.mesh.position.y -= .4;
      b.v.copy(this.vel);
      b.mesh.visible = true;
    }
    update(dt, s, floor) {
      super.update(dt, s, floor);
      // расчёт точки падения
      tmp.copy(this.pos);
      tmpV.copy(this.vel);
      for (let i = 0; i < 100 && !fall(tmp, tmpV, .08); i++);
      ring.position.set(tmp.x, floorAt(tmp.x, tmp.z) + .2, tmp.z);
      ring.visible = this.ammo > 0;
    }
  }

  // Самолётная схема: не висит, поворачивает только креном
  class Plane extends BaseDrone {
    constructor() {
      super();
      this.up = new T.Vector3(0, 1, 0);
      this.euler = new T.Euler(0, 0, 0, 'YXZ');
      Object.assign(this, {yaw: 0, nose: 0, bank: 0, air: 30, sink: 0});
    }
    pusher(z, radius) {
      const holder = new T.Group(), prop = new T.Group();
      holder.position.z = z;
      holder.rotation.x = Math.PI / 2;
      const blade = plate([[.008, -.01], [radius * .8, -.016], [radius, 0], [radius * .6, .012], [.01, .008]], .003);
      for (let i = 0; i < 2; i++) {
        const b = new T.Mesh(blade, M.carbon);
        b.rotation.y = i * Math.PI;
        prop.add(b);
      }
      const disc = new T.Mesh(new T.CircleGeometry(radius, 32).rotateX(-Math.PI / 2), M.disc);
      holder.add(prop, disc);
      this.group.add(holder);
      this.props.push({prop, disc, dir: 1});
    }
    launch() {
      if (this.launched) return;
      this.launched = true;
      this.euler.setFromQuaternion(this.quat);
      this.yaw = this.euler.y;
      this.nose = .2;
    }
    update(dt, s) {
      const clamp = T.MathUtils.clamp;
      this.bank = clamp(this.bank + (s.roll * 1.4 - (s.roll ? 0 : this.bank)) * dt, -1, 1);
      this.nose = clamp(this.nose - s.pitch * .7 * dt, -1.2, .7);
      this.air += ((this.cruise + s.throttle * 20 - this.air) * .4 - 9.81 * Math.sin(this.nose)) * dt;
      this.yaw -= 9.81 * Math.tan(this.bank) / Math.max(this.air, 14) * dt;
      this.quat.setFromEuler(this.euler.set(this.nose, this.yaw, -this.bank));
      const lift = Math.min(1, (this.air / 24) ** 2); // мало скорости - сваливание
      this.sink = lift < 1 ? this.sink + 9.81 * (1 - lift) * dt : Math.max(0, this.sink - 8 * dt);
      this.vel.copy(FWD).applyQuaternion(this.quat).multiplyScalar(this.air);
      this.vel.y -= this.sink;
      this.pos.addScaledVector(this.vel, dt);
      this.spin(.8, dt);
    }
  }

  class Delta extends Plane {
    constructor() {
      super();
      Object.assign(this, {cruise: 30, rest: .2, scale: 2.6, blastRadius: 7, battery: 500, max: 500, fov: 85});
      this.part(plate([[0, .5], [.55, -.3], [.55, -.4], [.05, -.34], [-.05, -.34], [-.55, -.4], [-.55, -.3]], .018), white);
      this.part(lathe([[0, -.38], [.045, -.34], [.065, -.1], [.062, .3], [.045, .46], [0, .48]]).rotateX(-Math.PI / 2), white, 0, .02);
      this.part(lathe([[.045, .46], [.035, .55], [.015, .61], [0, .62]]).rotateX(-Math.PI / 2), grey, 0, .02);
      for (const x of [-.55, .55]) this.part(plate([[-.09, -.3], [.08, -.4], [.1, -.4], [.02, -.28]], .008).rotateZ(Math.PI / 2), grey, x);
      this.part(lathe([[0, 0], [.035, 0], [.03, .05], [0, .06]]).rotateX(Math.PI / 2), M.metal, 0, .02, .38);
      this.pusher(.46, .14);
      this.finalize();
    }
  }

  class Lancet extends Plane {
    constructor() {
      super();
      Object.assign(this, {cruise: 26, rest: .16, scale: 2, blastRadius: 5, battery: 300, max: 300, fov: 70, target: null});
      this.aim = new T.Vector3();
      this.part(lathe([[0, -.38], [.03, -.36], [.045, -.28], [.045, .28], [.04, .34], [0, .34]]).rotateX(-Math.PI / 2), grey);
      this.part(lathe([[.04, .34], [.032, .39], [.018, .415], [0, .42]]).rotateX(-Math.PI / 2), M.glass);
      for (const z of [-.14, .26]) for (let i = 0; i < 4; i++)
        this.part(plate([[.04, -.045], [.3, -.02], [.3, .02], [.04, .05]], .006).rotateZ(Math.PI / 4 + i * Math.PI / 2), M.carbon, 0, 0, z);
      this.part(lathe([[0, 0], [.028, 0], [.022, .045], [0, .05]]).rotateX(Math.PI / 2), M.metal, 0, 0, .37);
      this.pusher(.44, .11);
      this.finalize();
      this.buttons = [['АТАКА', () => this.lock()]];
    }
    lock() {
      if (this.target) { this.target = null; return; }
      tmpV.copy(FWD).applyQuaternion(this.quat);
      this.aim.copy(this.pos);
      for (let i = 0; i < 400; i++) {
        this.aim.addScaledVector(tmpV, 1.5);
        if (this.aim.y <= floorAt(this.aim.x, this.aim.z)) { this.target = this.aim; break; }
      }
    }
    update(dt, s) {
      if (!this.target) return super.update(dt, s);
      this.aim.x += s.roll * 8 * dt; // подправка стиком
      this.aim.z -= s.pitch * 8 * dt;
      tmp.copy(this.aim).sub(this.pos);
      if (tmp.lengthSq() < 4) this.target = null;
      this.vel.lerp(tmpV.copy(tmp).normalize().multiplyScalar(65), Math.min(1, dt * 3));
      this.pos.addScaledVector(this.vel, dt);
      this.quat.setFromUnitVectors(FWD, tmpV.copy(this.vel).normalize());
      this.euler.setFromQuaternion(this.quat);
      this.yaw = this.euler.y;
      this.nose = this.euler.x;
      this.air = this.vel.length();
      this.spin(1, dt);
    }
  }

  // Кнопки конкретного дрона
  const bar = document.body.appendChild(document.createElement('div'));
  bar.style.cssText = 'position:fixed;right:12px;top:60px;z-index:6;display:flex;flex-direction:column;gap:8px';
  window.droneButtons = drone => {
    bar.textContent = '';
    if (!drone) ring.visible = false;
    for (const [name, fn] of drone?.buttons || []) {
      const b = bar.appendChild(document.createElement('button'));
      b.textContent = name;
      b.onpointerdown = fn;
    }
  };

  // Полёт мин
  let last = performance.now();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now;
    for (let i = 0; i < bombs.length; i++) {
      const b = bombs[i];
      if (b.mesh.visible && fall(b.mesh.position, b.v, dt)) {
        b.mesh.visible = false;
        window.blast?.(b.mesh.position, 4);
      }
    }
    render();
  };

  return [['Разведчик', Recon], ['Баба-Яга', Bomber], ['Дельта-крыло', Delta], ['Ланцет', Lancet]];
}