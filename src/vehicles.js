import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function vehicles({T, S, C, comp, me, drive}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, UP = V(0, 1, 0), PI = Math.PI;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ground = (x, z, y) => window.H ? window.H(x, z, 0, y) : 0;

  // PBR с грязью и потёртостями
  function paint(color, roughness = .8, metalness = .2) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = i % 3 ? 'rgba(80,60,35,.13)' : 'rgba(0,0,0,.14)';
      g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 14, 0, 7); g.fill();
    }
    for (let i = 0; i < 250; i++) {
      g.fillStyle = i % 4 ? '#0004' : '#c8c8b866';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 9, 1);
    }
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.repeat.set(.7, .7);
    const m = new T.MeshStandardMaterial({map, bumpMap: map, roughness, metalness, side: T.DoubleSide});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const green = paint('#4c5634'), dark = paint('#262820', .6, .5), rubber = paint('#161616', .95, 0),
    steel = paint('#6d6f6a', .45, .8), glass = paint('#1c3040', .1, .7), lampM = paint('#e8e4c8', .2, .3);

  // Геометрия: бронеплиты с фасками, тела вращения, трубы
  const v2 = p => new T.Vector2(p[0], p[1]);
  const side = (pts, w, b = .04) => new T.ExtrudeGeometry(new T.Shape(pts.map(v2)),
    {depth: w - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 1}).rotateY(-PI / 2).translate(w / 2 - b, 0, 0);
  function taper(g, y0, k) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - Math.max(0, p.getY(i) - y0) * k));
    g.computeVertexNormals();
    return g;
  }
  const lathe = (pts, n = 20) => new T.LatheGeometry(pts.map(v2), n);
  const lz = (pts, n) => lathe(pts, n).rotateX(-PI / 2);
  const tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0), pts.length * 6, r, 6);
  function builder() {
    const map = new Map();
    return {
      add(g, m, x = 0, y = 0, z = 0) {
        g.translate(x, y, z);
        if (!map.has(m)) map.set(m, []);
        map.get(m).push(g.index ? g.toNonIndexed() : g);
        return this;
      },
      into(group) {
        for (const [m, list] of map) {
          const o = new T.Mesh(mergeGeometries(list), m);
          o.castShadow = o.receiveShadow = true;
          group.add(o);
        }
        return group;
      }
    };
  }
  function wheelMesh(r, w) {
    const b = builder();
    b.add(lathe([[r * .65, -w / 2], [r * .93, -w / 2], [r, -w * .3], [r, w * .3], [r * .93, w / 2], [r * .65, w / 2]], 28).rotateZ(PI / 2), rubber);
    b.add(lathe([[0, -w * .5], [r * .2, -w * .55], [r * .28, -w * .2], [r * .65, -w * .35], [r * .65, w * .35], [r * .28, w * .2], [r * .2, w * .55], [0, w * .5]]).rotateZ(PI / 2), green);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1])
      b.add(lathe([[0, 0], [.035, 0], [.025, .05], [0, .05]], 6).rotateZ(-s * PI / 2), steel, s * w * .36, Math.cos(i * PI / 3) * r * .42, Math.sin(i * PI / 3) * r * .42);
    return b.into(new T.Group());
  }

  // Твёрдое тело на лучевой подвеске (пружина + демпфер)
  const r = V(), a = V(), vp = V(), f = V(), s = V(), F = V(), tau = V(), fw = V(), ww = V(), up = V();
  const inv = new T.Quaternion(), dq = new T.Quaternion();
  class Vehicle {
    constructor(mass, w, h, l) {
      this.group = new T.Group();
      this.pos = this.group.position;
      this.q = this.group.quaternion;
      this.vel = V(); this.w = V();
      this.mass = mass; this.width = w; this.length = l;
      this.I = V(mass * (h * h + l * l) / 12, mass * (w * w + l * l) / 12, mass * (w * w + h * h) / 12);
      this.wheels = [];
      this.steer = 0;
    }
    wheel(x, y, z, rest, rad, width, more = {}) {
      const mesh = wheelMesh(rad, width);
      this.group.add(mesh);
      this.wheels.push({p: V(x, y, z), rest, r: rad, mesh, len: rest, spin: 0, ...more});
    }
    step(dt) {
      const n = this.wheels.length, k = this.mass * 9.81 / (n * .17), c = 1.1 * Math.sqrt(k * this.mass / n);
      up.set(0, 1, 0).applyQuaternion(this.q);
      F.set(0, -9.81 * this.mass, 0); tau.set(0, 0, 0);
      ww.copy(this.w).applyQuaternion(this.q);
      for (const wh of this.wheels) {
        r.copy(wh.p).applyQuaternion(this.q);
        a.copy(this.pos).add(r);
        const d = (a.y - ground(a.x, a.z, a.y)) / Math.max(up.y, .4);
        const squeeze = clamp(wh.rest - d, 0, .6);
        wh.len = wh.rest - squeeze;
        if (!squeeze) continue;
        r.addScaledVector(up, -wh.len);
        vp.copy(ww).cross(r).add(this.vel);
        const N = Math.max(0, k * squeeze - c * vp.y), turn = wh.steer ? this.steer : 0;
        f.set(-Math.sin(turn), 0, -Math.cos(turn)).applyQuaternion(this.q).setY(0).normalize();
        s.crossVectors(f, UP);
        const vf = vp.dot(f), max = .9 * N, m = this.mass / n;
        const pull = clamp(this.drive(wh, vf) * m, -max, max);
        const lat = clamp(-vp.dot(s) * m * 9, -max * this.grip, max * this.grip);
        fw.copy(up).multiplyScalar(N).addScaledVector(f, pull).addScaledVector(s, lat);
        F.add(fw);
        tau.add(r.cross(fw));
        wh.spin += vf * dt / wh.r;
      }
      this.vel.addScaledVector(F, dt / this.mass);
      tau.applyQuaternion(inv.copy(this.q).invert()).divide(this.I);
      this.w.addScaledVector(tau, dt).multiplyScalar(1 - dt * .5);
      this.pos.addScaledVector(this.vel, dt);
      const angle = this.w.length();
      if (angle > 1e-6) this.q.multiply(dq.setFromAxisAngle(a.copy(this.w).divideScalar(angle), angle * dt)).normalize();
    }
    collide() {
      for (const x of [-.5, .5]) for (const z of [-.5, .5]) {
        r.set(x * this.width, 0, z * this.length).applyQuaternion(this.q);
        a.copy(this.pos).add(r);
        if (!wallAt(a)) continue;
        r.setY(0).normalize();
        const v = this.vel.dot(r);
        if (v > 4) window.blast?.(a, 1.6);
        if (v > 0) this.vel.addScaledVector(r, -1.3 * v);
        this.pos.addScaledVector(r, -.07);
      }
    }
    pose() {
      for (const wh of this.wheels) {
        wh.mesh.position.set(wh.p.x, wh.p.y - wh.len + wh.r, wh.p.z);
        wh.mesh.rotation.set(-wh.spin, wh.steer ? this.steer : 0, 0, 'YXZ');
      }
    }
  }

  // ---------- Танк ----------
  class Tank extends Vehicle {
    constructor() {
      super(30000, 3.4, 1.6, 6.8);
      Object.assign(this, {name: 'Танк', grip: .5, left: 0, right: 0, ty: 0, rate: 0, elev: 0, recoil: 0, load: 0});
      for (const x of [-1.45, 1.45]) for (let i = 0; i < 6; i++) this.wheel(x, .0 - .25, -2.1 + i * .85, .75, .36, .42);
      const b = builder();
      b.add(taper(side([[-3.35, -.15], [-2.1, .42], [2.9, .42], [3.3, .1], [2.9, -.55], [-2.7, -.55]], 2.4, .07), .1, .2), green);
      for (const x of [-1.5, 1.5]) {
        b.add(side([[-3.55, 0], [-3.2, .2], [3.3, .2], [3.55, 0], [3.2, .13], [-3.2, .13]], .66, .015), green, x);
        b.add(lz([[0, -.7], [.17, -.68], [.22, -.55], [.22, .55], [.17, .68], [0, .7]]), green, x * 1.02, .43, 1.8);
        for (const z of [1.35, 2.25]) b.add(new T.TorusGeometry(.225, .022, 6, 24), dark, x * 1.02, .43, z);
        b.add(tube([[x * .8, .42, -1.7], [x * .8, .58, -1.6], [x * .8, .58, -.4], [x * .8, .42, -.3]], .025), steel);
        b.add(lz([[0, 0], [.1, 0], [.12, .14], [0, .16]]), dark, x * .6, .34, -2.6);
        b.add(lz([[0, 0], [.08, 0], [0, .03]]), lampM, x * .6, .34, -2.77);
        b.add(lathe([[0, 0], [.1, 0], [.1, .25], [0, .27]]).rotateZ(PI / 2), steel, x * .9, -.2, 3.05);
        for (let i = 0; i < 12; i++) b.add(side([[-.04, .28], [.04, .28], [.015, .39], [-.015, .39]], .12, .008).rotateX(i * PI / 6), steel, x * .97, -.2, 3.05);
        b.add(lathe([[0, -.15], [.3, -.15], [.33, 0], [.3, .15], [0, .15]]).rotateZ(PI / 2), green, x * .97, -.2, -2.98);
      }
      for (let i = 0; i < 9; i++) b.add(side([[0, 0], [.07, 0], [.04, .05]], 1.5, .008), dark, 0, .46, 1.3 + i * .15);
      b.add(lathe([[0, .06], [.25, .05], [.3, 0]]), green, 0, .46, -1.75);
      b.into(this.group);
      this.turret = new T.Group();
      this.turret.position.set(0, .48, -.1);
      const t = builder();
      const outline = [[-.6, 1.45], [.6, 1.45], [1.3, .5], [1.2, -1.2], [.7, -1.6], [-.7, -1.6], [-1.2, -1.2], [-1.3, .5]];
      t.add(taper(new T.ExtrudeGeometry(new T.Shape(outline.map(v2)), {depth: .62, bevelSize: .09, bevelThickness: .09, bevelSegments: 1}).rotateX(-PI / 2).translate(0, .09, 0), .1, .3), green);
      t.add(lathe([[.34, 0], [.33, .18], [.24, .22], [0, .25]]), green, -.45, .8, .4);
      t.add(new T.TorusGeometry(.33, .03, 6, 24).rotateX(PI / 2), dark, -.45, .93, .4);
      t.add(lathe([[0, .07], [.2, .05], [.26, 0]]), green, .45, .8, .2);
      t.add(tube([[-1.2, .45, .7], [-1.2, .5, 1.6], [0, .5, 1.95], [1.2, .5, 1.6], [1.2, .45, .7]], .028), steel);
      t.add(tube([[.8, .75, 1.2], [.85, 2.6, 1.35]], .012), dark);
      for (const x of [-1, 1]) for (let i = 0; i < 3; i++) t.add(lz([[0, 0], [.06, 0], [.06, .25], [0, .25]], 10).rotateX(.5), dark, x * 1.13, .4, -.35 - i * .14);
      t.into(this.turret);
      this.gun = new T.Group();
      this.gun.position.set(0, .4, -1.4);
      builder().add(lz([[0, -.25], [.36, -.2], [.34, .15], [.2, .42], [0, .42]], 14).scale(1.5, .9, 1), green).into(this.gun);
      this.barrel = builder().add(lz([[.17, .3], [.16, .9], [.11, 1], [.1, 2.1], [.16, 2.2], [.16, 2.8], [.1, 2.9], [.09, 4.4], [.14, 4.45], [.14, 4.85], [.065, 4.86]], 24), green).into(new T.Group());
      this.gun.add(this.barrel);
      this.turret.add(this.gun);
      this.group.add(this.turret);
      this.links = new T.InstancedMesh(side([[-.085, -.025], [.085, -.025], [.085, .025], [.025, .065], [-.025, .065], [-.085, .025]], .52, .01), dark, 160);
      this.links.frustumCulled = false;
      this.group.add(this.links);
      this.path = Array.from({length: 10}, () => [0, 0]);
    }
    drive(wh, vf) { return ((wh.p.x < 0 ? this.left : this.right) * 12 - vf) * 2.5; }
    pose() {
      super.pose();
      const M = this.m ||= new T.Matrix4(), p = this.path;
      let n = 0;
      for (let k = 0; k < 2; k++) {
        const x = k ? 1.45 : -1.45;
        p[0][0] = -2.98; p[0][1] = .15; p[1][0] = -3.34; p[1][1] = -.2;
        for (let i = 0; i < 6; i++) { const m = this.wheels[k * 6 + i].mesh.position; p[i + 2][0] = m.z; p[i + 2][1] = m.y - .39; }
        p[8][0] = 3.44; p[8][1] = -.2; p[9][0] = 3.05; p[9][1] = .17;
        let total = 0;
        for (let i = 0; i < 10; i++) total += Math.hypot(p[(i + 1) % 10][0] - p[i][0], p[(i + 1) % 10][1] - p[i][1]);
        const offset = this.wheels[k * 6 + 2].spin * .36;
        for (let j = 0; j < 80; j++) {
          let d = ((offset + j * total / 80) % total + total) % total, i = 0, l;
          for (;; i++) { l = Math.hypot(p[(i + 1) % 10][0] - p[i][0], p[(i + 1) % 10][1] - p[i][1]); if (d <= l || i === 9) break; d -= l; }
          const A = p[i], B = p[(i + 1) % 10], t = d / l;
          M.makeRotationX(Math.atan2(A[1] - B[1], B[0] - A[0])).setPosition(x, A[1] + (B[1] - A[1]) * t, A[0] + (B[0] - A[0]) * t);
          this.links.setMatrixAt(n++, M);
        }
      }
      this.links.instanceMatrix.needsUpdate = true;
    }
    update(dt) {
      // инерционная башня
      f.set(0, 0, -1).applyQuaternion(this.q);
      if (current === this) {
        const want = clamp(wrap(yaw - Math.atan2(-f.x, -f.z) - this.ty) * 2, -.6, .6);
        this.rate += clamp(want - this.rate, -1.2 * dt, 1.2 * dt);
        this.ty += this.rate * dt;
        this.elev += clamp(clamp(pitch + .12, -.1, .35) - this.elev, -.25 * dt, .25 * dt);
      }
      this.turret.rotation.y = this.ty;
      this.gun.rotation.x = this.elev;
      this.recoil = Math.max(0, this.recoil - dt * .9);
      this.barrel.position.z = this.recoil;
      this.load -= dt;
    }
    fire() {
      const sh = shells.find(q => !q.mesh.visible);
      if (!sh || this.load > 0) return;
      this.load = 4; this.recoil = .6;
      this.group.updateMatrixWorld(true);
      this.gun.getWorldPosition(sh.mesh.position);
      f.set(0, 0, -1).applyQuaternion(this.gun.getWorldQuaternion(dq));
      sh.mesh.position.addScaledVector(f, 5);
      sh.v.copy(f).multiplyScalar(260);
      sh.mesh.visible = true;
      sh.age = 0;
      // отдача в корпус
      r.copy(sh.mesh.position).sub(this.pos).setY(.95);
      fw.copy(f).multiplyScalar(-this.mass * 1.3);
      this.vel.addScaledVector(fw, 1 / this.mass);
      this.w.add(r.cross(fw).applyQuaternion(inv.copy(this.q).invert()).divide(this.I));
      for (let i = 0; i < 25; i++) puff(a.copy(sh.mesh.position).addScaledVector(f, Math.random() * 3), .5, 0xbbb5aa, 2);
    }
  }

  // ---------- БМ-13 ----------
  const rocketGeo = (() => {
    const list = [lz([[0, -.7], [.05, -.68], [.04, -.35], [.07, -.25], [.07, .35], [.058, .55], [.022, .74], [0, .82]], 14).toNonIndexed()];
    for (let i = 0; i < 4; i++) list.push(side([[.32, .03], [.72, .03], [.72, .17], [.55, .17]], .014, .002).rotateZ(PI / 4 + i * PI / 2));
    return mergeGeometries(list);
  })();
  const flameGeo = new T.ConeGeometry(.13, 1.8, 10).rotateX(PI / 2).translate(0, 0, 1.6);
  const flameMat = new T.MeshBasicMaterial({color: 0xffaa33, blending: T.AdditiveBlending, transparent: true, depthWrite: false});

  class Katyusha extends Vehicle {
    constructor() {
      super(7500, 2.3, 1.7, 6.6);
      Object.assign(this, {name: 'БМ-13', grip: .9, gas: 0, combat: false, deploy: 0, elev: 0, salvo: false, timer: 0});
      for (const x of [-.98, .98]) {
        this.wheel(x, -.15, -2.3, .85, .52, .3, {steer: true});
        for (const z of [1.15, 2.3]) this.wheel(x, -.15, z, .85, .52, .42, {powered: true});
      }
      for (const x of [-1, 1]) this.wheel(x, -.1, 2.95, .3, .05, .02, {jack: true});
      const b = builder();
      for (const x of [-.45, .45]) b.add(side([[-2.9, -.12], [3.1, -.12], [3.1, .1], [-2.9, .1]], .14, .02), dark, x);
      b.add(taper(side([[-2.95, .05], [-2.95, .72], [-1.6, .92], [-1.6, .05]], 1.05, .08), .2, .22), green);
      for (let i = 0; i < 11; i++) b.add(tube([[-.3 + i * .06, .12, -3.05], [-.3 + i * .06, .66, -3.05]], .011), steel);
      b.add(tube([[-.37, .08, -3.05], [-.37, .7, -3.05], [0, .76, -3.05], [.37, .7, -3.05], [.37, .08, -3.05], [-.37, .08, -3.05]], .035), green);
      const arc = rad => Array.from({length: 9}, (_, i) => [-Math.cos(i * PI / 8) * rad, Math.sin(i * PI / 8) * rad]);
      for (const x of [-1, 1]) {
        b.add(side([...arc(.7), ...arc(.62).reverse()], .52, .015), green, x * .95, -.3, -2.3);
        b.add(lz([[0, -.12], [.13, -.1], [.14, .1], [0, .11]]), green, x * .72, .55, -2.85);
        b.add(lz([[0, 0], [.11, 0], [0, .04]]), lampM, x * .72, .55, -2.96);
        b.add(side([[-1.65, -.3], [-.2, -.3], [-.2, -.24], [-1.65, -.24]], .4, .012), dark, x * 1.05);
        b.add(new T.PlaneGeometry(.95, .55).rotateY(x * PI / 2), glass, x * 1.0, 1.3, -.8);
        b.add(new T.PlaneGeometry(.78, .64).rotateY(PI).rotateX(.19), glass, x * .46, 1.33, -1.62);
      }
      b.add(side([[-1.6, .05], [-1.6, .95], [-1.42, 1.75], [-.2, 1.75], [-.1, .05]], 1.95, .07), green);
      b.add(lz([[0, -.5], [.24, -.47], [.26, .47], [0, .5]]), green, .85, -.15, -.05);
      b.add(side([[.3, .1], [3.1, .1], [3.1, .2], [.3, .2]], 1.9, .025), green);
      for (const x of [-.6, .6]) b.add(tube([[x, .15, .9], [x, .55, 1.9], [x, .15, 2.9]], .07), green);
      b.add(tube([[-.75, .55, 1.9], [.75, .55, 1.9]], .08), steel);
      b.into(this.group);
      this.shutters = [];
      for (const x of [-.46, .46]) {
        const g = builder().add(side([[-.03, -.78], [.01, -.78], [.01, 0], [-.03, 0]], .84, .012), green).into(new T.Group());
        g.position.set(x, 1.73, -1.55);
        this.group.add(g);
        this.shutters.push(g);
      }
      this.rack = new T.Group();
      this.rack.position.set(0, .55, 1.9);
      const l = builder();
      const beam = [[-.045, -.07], [.045, -.07], [.045, -.05], [.012, -.05], [.012, .05], [.045, .05], [.045, .07], [-.045, .07], [-.045, .05], [-.012, .05], [-.012, -.05], [-.045, -.05]];
      for (let i = 0; i < 8; i++) l.add(new T.ExtrudeGeometry(new T.Shape(beam.map(v2)), {depth: 5.2, bevelEnabled: false}), steel, -.98 + i * .28, 1.65, -4.2);
      for (const x of [-1.05, 1.05]) {
        l.add(tube([[x, 1.3, -4], [x, 1.3, .9]], .045), green);
        for (let z = -4; z < .5; z += .82) l.add(tube([[x, 1.3, z], [x, 1.55, z + .41], [x, 1.3, z + .82]], .022), green);
        l.add(tube([[x * .57, 0, 0], [x, 1.3, -1], [x, 1.3, .8], [x * .57, 0, 0]], .05), green);
      }
      for (const z of [-4, -2.35, -.7, .9]) l.add(tube([[-1.05, 1.3, z], [-.5, 1.55, z], [0, 1.3, z], [.5, 1.55, z], [1.05, 1.3, z]], .028), green).add(tube([[-1.05, 1.55, z], [1.05, 1.55, z]], .035), green);
      l.into(this.rack);
      this.load = [];
      for (const y of [1.84, 1.46]) for (let i = 0; i < 8; i++) {
        const m = new T.Mesh(rocketGeo, dark);
        m.position.set(-.98 + i * .28, y, -1.4);
        this.rack.add(m);
        this.load.push(m);
      }
      this.group.add(this.rack);
      this.jacks = [-1, 1].map(x => {
        builder().add(lathe([[.1, 0], [.1, .5], [0, .52]]), green, x, -.25, 2.95).into(this.group);
        const p = builder().add(lathe([[0, -.02], [.22, 0], [.2, .05], [.065, .08], [.065, .55]]), steel).into(new T.Group());
        p.position.set(x, -.2, 2.95);
        this.group.add(p);
        return p;
      });
    }
    drive(wh, vf) {
      if (wh.jack || this.combat) return -vf * 4;
      if (!this.gas) return -vf * 1.6;
      return wh.powered ? (this.gas * 20 - vf) * .7 : -vf * .05;
    }
    update(dt) {
      this.deploy = clamp(this.deploy + (this.combat ? dt : -dt) * .6, 0, 1);
      for (const wh of this.wheels) if (wh.jack) wh.rest = .3 + .55 * this.deploy;
      for (const j of this.jacks) j.position.y = -.2 - .55 * this.deploy;
      for (const g of this.shutters) g.rotation.x = 1.9 - 1.71 * this.deploy;
      const aim = this.combat && this.deploy === 1 ? (current === this ? clamp(.45 + pitch, .26, .75) : this.elev) : 0;
      this.elev += clamp(aim - this.elev, -.22 * dt, .22 * dt);
      this.rack.rotation.x = this.elev;
      if (!this.salvo || (this.timer -= dt) > 0) return;
      const m = this.load.find(q => q.visible), q = flying.find(p => !p.mesh.visible);
      if (!m || !q) { this.salvo = false; return; }
      this.timer = .2;
      this.group.updateMatrixWorld(true);
      m.getWorldPosition(q.mesh.position);
      m.getWorldQuaternion(q.mesh.quaternion);
      q.v.set(0, 0, -25).applyQuaternion(q.mesh.quaternion).add(this.vel);
      q.v.x += Math.random() * 2 - 1; q.v.y += Math.random() - .5;
      q.age = 0;
      q.mesh.visible = true;
      m.visible = false;
      this.w.x += (Math.random() - .3) * .09;
      this.w.z += (Math.random() - .5) * .07;
      for (let i = 0; i < 18; i++) {
        a.set((Math.random() - .5) * 5, 0, 4 + Math.random() * 3).applyQuaternion(this.q).add(this.pos);
        a.y = ground(a.x, a.z, this.pos.y) + Math.random();
        puff(a, .7, 0xcfc8ba, 2.5);
      }
    }
    fire() {
      if (!this.combat || this.elev < .2) return say('Сначала боевой режим');
      if (!this.load.some(q => q.visible)) { this.load.forEach(q => q.visible = true); return say('Перезаряжено'); }
      this.salvo = true;
    }
  }

  // ---------- Снаряды, дым, стены ----------
  const cells = new Map();
  for (const [h, p] of MAP.b) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let x = Math.floor(Math.min(...xs) / 40); x <= Math.floor(Math.max(...xs) / 40); x++)
      for (let z = Math.floor(Math.min(...zs) / 40); z <= Math.floor(Math.max(...zs) / 40); z++) {
        const k = x * 10000 + z;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push({h, p});
      }
  }
  function wallAt(q) {
    return cells.get(Math.floor(q.x / 40) * 10000 + Math.floor(q.z / 40))?.find(({h, p}) => q.y < h && p.reduce((c, u, i) => {
      const w = p[(i + 1) % p.length];
      return (u[1] > q.z) !== (w[1] > q.z) && q.x < (w[0] - u[0]) * (q.z - u[1]) / (w[1] - u[1]) + u[0] ? !c : c;
    }, false));
  }
  const smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({transparent: true, opacity: .45, depthWrite: false}), 600);
  smoke.frustumCulled = false;
  const M = new T.Matrix4(), Q = new T.Quaternion(), Z = V(), col = new T.Color();
  const puffs = Array.from({length: 600}, () => ({p: V(), age: 9, life: 1, size: 1}));
  M.makeScale(0, 0, 0);
  for (let i = 0; i < 600; i++) { smoke.setMatrixAt(i, M); smoke.setColorAt(i, col); }
  S.add(smoke);
  let next = 0;
  function puff(p, size, color, life) {
    const q = puffs[next];
    q.p.copy(p); q.size = size; q.life = life; q.age = 0;
    smoke.setColorAt(next, col.set(color));
    smoke.instanceColor.needsUpdate = true;
    next = (next + 1) % 600;
  }
  const shells = Array.from({length: 3}, () => ({mesh: new T.Mesh(lz([[0, -.2], [.07, -.2], [.07, .1], [0, .35]]), flameMat), v: V(), age: 0}));
  const flying = Array.from({length: 16}, () => {
    const mesh = new T.Mesh(rocketGeo, dark), flame = new T.Mesh(flameGeo, flameMat);
    mesh.add(flame);
    return {mesh, flame, v: V(), age: 0};
  });
  for (const o of [...shells, ...flying]) { o.mesh.visible = false; S.add(o.mesh); }
  function fly(o, dt, rocket) {
    o.age += dt;
    const p = o.mesh.position;
    if (rocket) {
      o.flame.visible = o.age < 1.5;
      if (o.age < 1.5) {
        o.v.addScaledVector(a.copy(o.v).normalize(), 85 * dt);
        o.flame.scale.z = .7 + Math.random() * .6;
        for (let i = 0; i < 3; i++) puff(a.copy(p).addScaledVector(o.v, -dt * i / 3), .45, 0xd8d4cc, 3.5);
      }
    }
    const n = Math.ceil(o.v.length() * dt / 1.2);
    for (let i = 0; i < n; i++) {
      o.v.y -= 9.81 * dt / n;
      p.addScaledVector(o.v, dt / n);
      const wall = wallAt(p), floor = p.y <= ground(p.x, p.z, p.y);
      if (!wall && !floor) continue;
      s.set(0, 1, 0);
      if (wall) { // нормаль ближайшей грани
        let best = 1e9;
        wall.p.forEach((u, j) => {
          const w = wall.p[(j + 1) % wall.p.length], dx = w[0] - u[0], dz = w[1] - u[1];
          const t = clamp(((p.x - u[0]) * dx + (p.z - u[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          const d = Math.hypot(p.x - u[0] - dx * t, p.z - u[1] - dz * t);
          if (d < best) { best = d; s.set(-dz, 0, dx).normalize(); }
        });
      }
      const dot = o.v.dot(s), cos = Math.abs(dot) / o.v.length(), angle = Math.round(Math.acos(Math.min(1, cos)) * 180 / PI);
      if (!rocket && cos < (wall ? .42 : .2)) {
        p.addScaledVector(o.v, -dt / n);
        o.v.addScaledVector(s, -2 * dot).multiplyScalar(.55);
        say(`РИКОШЕТ, угол ${angle}°`);
        continue;
      }
      if (!rocket) say(`ПРОБИТИЕ, угол ${angle}°`);
      o.mesh.visible = false;
      window.blast?.(p, rocket ? 4 : 3);
      return;
    }
    a.copy(o.v).normalize();
    o.mesh.quaternion.setFromUnitVectors(f.set(0, 0, -1), a);
    if (o.age > 15) o.mesh.visible = false;
  }

  // ---------- Интерфейс ----------
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = `body.veh>button:not(.keep),body.veh #ui>button:not(.keep),body.veh #joy{display:none!important}
    body.veh .keep{z-index:6!important}`;
  const el = (tag, parent, css, text = '') => {
    const e = parent.appendChild(document.createElement(tag));
    e.style.cssText = css;
    e.textContent = text;
    return e;
  };
  const open = el('button', document.body, 'position:fixed', 'Техника');
  const menu = el('div', document.body, 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;display:none;gap:10px');
  const hud = el('div', document.body, 'position:fixed;inset:0;z-index:4;display:none;touch-action:none');
  const info = el('div', hud, 'position:absolute;left:50%;top:80px;transform:translateX(-50%);white-space:nowrap;text-shadow:0 0 4px #000;pointer-events:none');
  const row = el('div', hud, 'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:flex;gap:10px;white-space:nowrap');
  const exit = el('button', hud, 'position:absolute;left:10px;top:78px', 'Покинуть');
  const fireButton = el('button', row, 'background:#c22b;padding:16px 24px', 'ОГОНЬ');
  const modeButton = el('button', row, '', 'Боевой режим');
  function lever(css, flat) {
    const base = el('div', hud, 'position:absolute;bottom:14px;border:2px solid #fff8;border-radius:40px;background:#0005;touch-action:none;' + css);
    const knob = el('div', base, 'position:absolute;width:56px;height:56px;border-radius:50%;background:#fffc;left:calc(50% - 28px);top:calc(50% - 28px);pointer-events:none');
    const state = {v: 0, base};
    const set = v => { state.v = v; knob.style.transform = flat ? `translateX(${v * 50}px)` : `translateY(${-v * 50}px)`; };
    const read = e => {
      const b = base.getBoundingClientRect();
      set(clamp(flat ? (e.clientX - b.left - b.width / 2) / 55 : (b.top + b.height / 2 - e.clientY) / 55, -1, 1));
    };
    base.onpointerdown = e => { base.setPointerCapture(e.pointerId); read(e); };
    base.onpointermove = e => { if (base.hasPointerCapture(e.pointerId)) read(e); };
    base.onpointerup = base.onpointercancel = () => set(0);
    return state;
  }
  const leverL = lever('left:20px;width:80px;height:160px'), leverR = lever('right:20px;width:80px;height:160px');
  const wheelStick = lever('right:20px;width:170px;height:80px', true);

  let current = null, yaw = 0, pitch = 0, note = '', noteTime = 0, lx = 0, ly = 0;
  const made = {}, cam = V(), look = V();
  function say(text) { note = text; noteTime = 2.5; }
  hud.onpointerdown = e => { if (e.target === hud) { hud.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; } };
  hud.onpointermove = e => {
    if (e.target !== hud || !hud.hasPointerCapture(e.pointerId)) return;
    yaw -= (e.clientX - lx) * .005;
    pitch = clamp(pitch - (e.clientY - ly) * .004, -.5, .4);
    lx = e.clientX; ly = e.clientY;
  };
  function board(Type) {
    menu.style.display = 'none';
    const v = made[Type.name] ||= new Type();
    C.getWorldDirection(a).setY(0).normalize();
    yaw = Math.atan2(-a.x, -a.z); pitch = 0;
    v.pos.copy(me).addScaledVector(a, 9);
    v.pos.y = ground(v.pos.x, v.pos.z, me.y) + 1.2;
    v.q.setFromAxisAngle(UP, yaw);
    v.vel.set(0, 0, 0); v.w.set(0, 0, 0);
    S.add(v.group);
    current = v;
    hud.style.display = 'block';
    document.body.classList.add('veh');
    const tank = v instanceof Tank;
    leverR.base.style.display = tank ? 'block' : 'none';
    wheelStick.base.style.display = tank ? 'none' : 'block';
    modeButton.style.display = tank ? 'none' : 'block';
  }
  open.onclick = () => { if (!drive()) menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex'; };
  el('button', menu, 'padding:20px', 'Танк').onclick = () => board(Tank);
  el('button', menu, 'padding:20px', 'Катюша БМ-13').onclick = () => board(Katyusha);
  exit.onclick = () => {
    me.set(4, 0, 0).applyQuaternion(current.q).add(current.pos);
    current.left = current.right = current.gas = 0;
    current = null;
    hud.style.display = 'none';
    document.body.classList.remove('veh');
  };
  fireButton.onclick = () => current?.fire();
  modeButton.onclick = () => {
    if (current.vel.length() > 1) return say('Остановись');
    current.combat = !current.combat;
  };

  // Раскладка кнопок без наложений
  const place = (b, css) => { for (const k of ['left', 'top', 'right', 'bottom', 'width', 'height']) b.style.setProperty(k, k in css ? css[k] + 'px' : 'auto', 'important'); };
  const slots = {};
  ['Машина', 'Время', 'Планшет', 'Рация', '⚙ Графика', 'Техника'].forEach((n, i) => slots[n] = {left: 8 + i * 76, top: 30, width: 72, height: 36});
  ['ОГОНЬ', 'Сесть', 'Прыжок', 'Полёт', '▲', '▼'].forEach((n, i) => slots[n] = {right: 10 + (i % 3) * 60, bottom: 8 + Math.floor(i / 3) * 58, width: 54, height: 52});
  for (const n of ['Кувалда', 'Дробовик', 'Ракетница', 'Динамит']) slots[n] = {right: 10, top: 136, width: 108, height: 36};
  slots['Вид 1 / 3'] = {right: 10, top: 178, width: 108, height: 36};
  slots['Выход'] = {left: 10, top: 78, width: 108, height: 36};
  slots['Ночное зрение'] = {left: 10, top: 120, width: 108, height: 36};
  slots['Пропустить ролик'] = {left: 10, bottom: 10, width: 140, height: 40};
  function layout() {
    for (const b of document.querySelectorAll('button')) {
      if (b.parentElement === row) continue;
      const slot = slots[b.textContent];
      if (slot) { place(b, slot); b.style.boxSizing = 'border-box'; b.style.padding = '0'; b.style.fontSize = '10px'; }
      if (b.textContent === 'Время' || b.textContent === '⚙ Графика') b.classList.add('keep');
      if (b.textContent === 'УДАР') b.style.bottom = '140px';
      if (['Зум', 'СБРОС', 'АТАКА', 'ВЗРЫВ'].includes(b.textContent))
        b.parentElement.style.cssText = 'position:fixed;left:50%;top:112px;transform:translateX(-50%);z-index:6;display:flex;gap:8px;white-space:nowrap';
    }
    for (const c of document.querySelectorAll('body>canvas')) if (current && c.style.right === '10px') c.style.zIndex = 6;
  }

  setTimeout(() => {
    setInterval(layout, 300);
    const before = S.onBeforeRender, hidden = [];
    S.onBeforeRender = (...args) => {
      before.apply(S, args);
      if (!current) return;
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
      if (current instanceof Tank) { current.left = leverL.v; current.right = leverR.v; }
      else if (current) {
        current.gas = leverL.v;
        current.steer += clamp(-wheelStick.v * .55 - current.steer, -dt, dt);
      }
      for (const v of Object.values(made)) {
        for (let i = 0; i < 5; i++) v.step(dt / 5);
        v.collide();
        v.update(dt);
        v.pose();
      }
      for (const o of shells) if (o.mesh.visible) fly(o, dt, false);
      for (const o of flying) if (o.mesh.visible) fly(o, dt, true);
      for (let i = 0; i < 600; i++) {
        const q = puffs[i];
        if (q.age >= q.life) continue;
        q.age += dt;
        q.p.y += dt * .7;
        const k = q.age / q.life, size = k < 1 ? q.size * (1 + 4 * Math.sqrt(k)) * (1 - k * k * k) : 0;
        smoke.setMatrixAt(i, M.compose(q.p, Q, Z.set(size, size, size)));
        smoke.instanceMatrix.needsUpdate = true;
      }
      if (current) {
        const p = current.pos;
        me.copy(p);
        a.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
        cam.copy(p).addScaledVector(a, -12);
        cam.y = Math.max(cam.y + 3.5, ground(cam.x, cam.z, p.y) + 1);
        look.copy(p).addScaledVector(a, 20).y += 2;
        C.position.copy(cam);
        noteTime -= dt;
        const state = current instanceof Tank ? (current.load > 0 ? 'заряжание' : 'готов')
          : `ракет ${current.load.filter(q => q.visible).length}/16  угол ${Math.round(current.elev * 57)}°`;
        info.textContent = noteTime > 0 ? note : `${current.name}  ${Math.round(current.vel.length() * 3.6)} км/ч  ${state}`;
      }
      render();
      while (hidden.length) hidden.pop().visible = true;
    };
  });
}