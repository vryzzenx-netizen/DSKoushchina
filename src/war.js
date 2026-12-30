export function war({T, S, C, comp}) {
  const CATS = ['Разведка', 'Пехота', 'Техника', 'Поддержка', 'Вертолёты', 'Авиация'];
  // категория, название, цена, HP, скорость, обзор, дальность, урон, перезарядка, боезапас, броня [лоб,борт,корма,крыша], свойства
  // i пехота, w колёса, t гусеницы, h вертолёт, p самолёт, a бьёт и воздух, A только воздух, x навес,
  // m ракеты, s снабжение, r радар, c десант, z скрытный, g подавление, e инженер
  const U = {
    buggy: [0,'Багги',350,90,20,160,100,7,.3,300,[2,1,1,0],'wzg'], brm: [0,'БРМ',800,150,14,260,130,18,.5,150,[10,6,4,3],'t'],
    uav: [0,'БПЛА',400,40,22,270,0,0,1,0,[0,0,0,0],'hz'],
    assault: [1,'Штурмовики',300,100,4,110,80,9,.5,200,[0,0,0,0],'i'], sniper: [1,'Снайперы',350,45,3.5,200,160,28,2,40,[0,0,0,0],'iz'],
    mg: [1,'Пулемёт',350,80,3,110,115,6,.2,500,[0,0,0,0],'ig'], atgm: [1,'ПТРК',600,60,3,140,190,120,7,6,[0,0,0,0],'imz'],
    manpads: [1,'ПЗРК',500,60,3.5,160,180,100,6,4,[0,0,0,0],'imAz'], eng: [1,'Сапёры',400,90,4,90,45,35,1.5,60,[0,0,0,0],'ie'],
    apc: [1,'БТР',700,180,16,120,110,11,.3,400,[12,8,6,4],'wcg'], ifv: [1,'БМП',1200,260,11,130,150,26,.5,200,[20,12,8,5],'tca'],
    tank: [2,'ОБТ',2200,420,9,130,200,140,4,36,[90,40,20,12],'t'], td: [2,'Истребитель танков',1400,200,15,140,220,120,5,20,[20,10,8,5],'wmz'],
    art: [3,'САУ',1800,180,7,70,600,110,7,30,[12,8,6,4],'tx'], mlrs: [3,'РСЗО',2100,140,12,70,650,60,.4,32,[6,5,4,2],'wx'],
    sam: [3,'ЗРК',2400,150,8,280,360,180,6,8,[8,6,5,3],'wmAr'], spaag: [3,'ЗСУ',1300,220,10,180,150,13,.15,600,[14,9,7,4],'ta'],
    truck: [3,'Снабжение',500,140,13,80,0,0,1,0,[3,2,2,1],'ws'],
    heli: [4,'Ударный вертолёт',2600,220,30,180,200,110,2.5,24,[8,8,6,5],'hm'], theli: [4,'Транспортный',1500,240,30,150,110,10,.25,400,[6,6,5,4],'hcg'],
    strike: [5,'Штурмовик',2800,200,55,160,130,160,1,10,[8,8,8,8],'px'], fighter: [5,'Истребитель',3200,180,75,320,320,190,2,6,[5,5,5,5],'pAm']};
  const MODS = {era: ['ДЗ', 300], aps: ['КАЗ', 400], atk: ['ПТУР/усиление', 250], troop: ['С десантом', 300]};
  const BUDGET = 10000, units = [];
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tmp = V(), cam = V(), look = V(), focus = V();
  const clamp = T.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rand = n => (Math.random() - .5) * n;
  const lam = color => { const m = new T.MeshLambertMaterial({color}); m.userData = {photo: true, hd: true}; return m; };
  const team = [lam(0x46688a), lam(0x8a5040)], dark = lam(0x1c1e20), steel = lam(0x666a66), dirt = lam(0x66543f), skin = lam(0xc99a78);
  const glow = new T.MeshBasicMaterial({color: 0xffd060});
  const ground = (x, z) => window.G ? window.G(x, z) : 0;
  const within = (x, z, p) => p.reduce((c, a, i) => {
    const b = p[(i + 1) % p.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const near = MAP.b.filter(([, p]) => Math.hypot(p[0][0], p[0][1]) < 800);
  const house = (x, z) => near.some(([, p]) => Math.abs(p[0][0] - x) < 90 && Math.abs(p[0][1] - z) < 90 && within(x, z, p));
  const blocked = (x, z) => ground(x, z) < -2 || house(x, z);
  function free(x, z) {
    for (let r = 0; r < 200; r += 8) for (let a = 0; a < 6.3; a += .5) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!blocked(px, pz)) return V(px, ground(px, pz), pz);
    }
    return V(x, 0, z);
  }

  // ---------- Модели ----------
  function mesh(parent, geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  const extrude = (pts, d) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), {depth: d, bevelSize: .05, bevelThickness: .05, bevelSegments: 1});
  const side = (pts, w) => extrude(pts, w).rotateY(-Math.PI / 2).translate(w / 2, 0, 0); // пары [z, y]
  const flat = (pts, d) => extrude(pts, d).rotateX(-Math.PI / 2);
  const cyl = (r, l, axis) => {
    const g = new T.CylinderGeometry(r, r, l, 12);
    return axis === 'z' ? g.rotateX(Math.PI / 2) : axis === 'x' ? g.rotateZ(Math.PI / 2) : g;
  };
  const trackCanvas = document.createElement('canvas');
  trackCanvas.width = trackCanvas.height = 32;
  const tc = trackCanvas.getContext('2d');
  tc.fillStyle = '#222'; tc.fillRect(0, 0, 32, 32); tc.fillStyle = '#555'; tc.fillRect(0, 0, 32, 9);

  function model(u) {
    const k = u.key, f = u.f, m = team[u.side];
    const g = new T.Group(), body = new T.Group(), turret = new T.Group(), barrel = new T.Group();
    g.add(body);
    Object.assign(u, {g, body, turret, barrel, wheels: [], legs: [], men: [], rotors: []});
    if (f.includes('i')) {
      const count = k === 'sniper' || k === 'manpads' ? 2 : k === 'mg' || k === 'atgm' ? 3 : 6;
      for (let i = 0; i < count; i++) {
        const man = new T.Group();
        man.position.set((i % 3 - 1) * 1.5, 0, Math.floor(i / 3) * 1.8 - .9);
        body.add(man);
        u.men.push(man);
        mesh(man, new T.CapsuleGeometry(.24, .45, 3, 8), m, 0, 1.15);
        mesh(man, new T.SphereGeometry(.17, 8, 6), skin, 0, 1.68);
        mesh(man, new T.SphereGeometry(.2, 8, 4, 0, 7, 0, 1.6), m, 0, 1.72);
        mesh(man, cyl(.04, k === 'sniper' ? 1.4 : .9, 'z'), dark, .22, 1.25, -.35);
        if (f.includes('m')) mesh(man, cyl(.1, 1.3, 'z'), steel, -.25, 1.55);
        for (const x of [-.13, .13]) {
          const leg = new T.Group();
          leg.position.set(x, .8, 0);
          man.add(leg);
          mesh(leg, new T.CapsuleGeometry(.1, .6, 2, 6), dark, 0, -.4);
          u.legs.push(leg);
        }
      }
      return;
    }
    body.add(turret);
    if (f.includes('p')) {
      mesh(body, new T.LatheGeometry([[0, -6], [.7, -5], [.85, 0], [.6, 4], [0, 7]].map(p => new T.Vector2(...p)), 16).rotateX(-Math.PI / 2), m);
      const span = k === 'strike' ? 7 : 5.5, sweep = k === 'strike' ? .6 : 3.5;
      for (const s of [-1, 1]) {
        mesh(body, flat([[s * .6, 1], [s * span, 1 - sweep], [s * span, -sweep], [s * .6, -2]], .12), m);
        mesh(body, flat([[s * .4, -4], [s * 2.6, -5.5], [s * 2.6, -6], [s * .4, -5.5]], .08), m);
        mesh(body, side([[3.5, 0], [5.5, 2], [6, 2], [5.6, 0]], .08), m, s * .6);
        mesh(body, cyl(.14, 2.2, 'z'), steel, s * 2.6, -.35, -.2);
      }
      mesh(body, new T.SphereGeometry(.5, 10, 8).scale(1, .8, 2), dark, 0, .65, -3);
      return;
    }
    if (f.includes('h')) {
      if (k === 'uav') {
        for (const a of [-.78, .78]) mesh(body, new T.BoxGeometry(2.2, .08, .12), dark).rotation.y = a;
        for (const x of [-.8, .8]) for (const z of [-.8, .8]) u.rotors.push(mesh(body, new T.BoxGeometry(1, .03, .08), steel, x, .15, z));
        mesh(body, new T.SphereGeometry(.3, 8, 6), m, 0, -.15);
        return;
      }
      const long = k === 'theli';
      mesh(body, side([[-4, -.4], [-3, .7], [-1, 1], [1.5, .8], [2.5, .2], [7, .3], [7.6, 1.8], [7.9, 1.8], [7.6, -.1], [2, -.9], [-3, -1]], long ? 2.2 : 1.3), m);
      mesh(body, new T.SphereGeometry(.7, 10, 8).scale(long ? 1.4 : .8, .8, 1.6), dark, 0, .4, -2.7);
      for (let i = 0; i < 2; i++) u.rotors.push(mesh(body, new T.BoxGeometry(13, .05, .35), dark, 0, 1.6, 0));
      u.rotors[1].rotation.y = Math.PI / 2;
      mesh(body, cyl(.2, .7), steel, 0, 1.3);
      mesh(body, new T.BoxGeometry(.05, 2, .15), dark, .35, 1, 7.4);
      for (const s of [-1, 1]) {
        mesh(body, cyl(.1, 4.5, 'z'), steel, s * 1.4, -1.5, -.5);
        mesh(body, new T.BoxGeometry(1.8, .1, .7), m, s * 1.6, -.2);
        mesh(body, cyl(.3, 1.4, 'z'), dark, s * 2.1, -.45);
      }
      turret.position.set(0, -1, -2.8);
      turret.add(barrel);
      mesh(barrel, cyl(.07, 1.4, 'z'), dark, 0, 0, -.6);
      return;
    }
    const tracked = f.includes('t'), len = k === 'buggy' ? 4 : k === 'tank' ? 7 : 6.4;
    const h = len / 2;
    mesh(body, side([[-h, .75], [-h + 1.1, 1.55], [h - .3, 1.55], [h, 1.2], [h - .5, .55], [-h + .6, .55]], 2.3), m);
    if (tracked) {
      u.track = new T.CanvasTexture(trackCanvas);
      u.track.wrapS = u.track.wrapT = T.RepeatWrapping;
      u.track.repeat.set(3, 3);
      const mat = new T.MeshLambertMaterial({map: u.track});
      mat.userData = {photo: true, hd: true};
      for (const s of [-1, 1]) {
        mesh(body, side([[-h - .1, .7], [-h + .5, 1.15], [h - .3, 1.15], [h + .1, .7], [h - .7, .05], [-h + .7, .05]], .55), mat, s * 1.45);
        mesh(body, side([[-h - .15, 1.2], [h + .15, 1.2], [h + .15, 1.3], [-h - .15, 1.3]], .75), m, s * 1.5);
        mesh(body, cyl(.24, 1.8, 'z'), m, s * 1.6, 1.55, h - 1.4);
      }
    }
    const count = k === 'tank' || k === 'art' ? 6 : k === 'buggy' ? 2 : 4;
    for (const s of [-1, 1]) for (let i = 0; i < count; i++) {
      const w = new T.Group(), r = tracked ? .38 : .55;
      w.position.set(s * (tracked ? 1.74 : 1.35), r, -h + .8 + i * (len - 1.6) / (count - 1));
      g.add(w);
      mesh(w, cyl(r, tracked ? .12 : .45, 'x'), dark);
      mesh(w, cyl(r * .55, tracked ? .16 : .5, 'x'), steel);
      mesh(w, new T.BoxGeometry(tracked ? .18 : .53, r * 1.1, .09), m);
      u.wheels.push(w);
    }
    turret.position.set(0, 1.6, .1);
    if (k === 'truck') {
      mesh(body, side([[-h + .3, 1.55], [-h + .5, 2.8], [-h + 2, 2.8], [-h + 2, 1.55]], 2.3), m);
      mesh(body, side([[-.6, 1.55], [-.6, 2.9], [h - .2, 2.9], [h - .2, 1.55]], 2.4), steel);
      return;
    }
    const big = k === 'tank' || k === 'art' || k === 'td';
    mesh(turret, flat([[-.5, 1.5], [.5, 1.5], [1.2, .3], [1, -1.4], [-1, -1.4], [-1.2, .3]], k === 'buggy' ? .35 : .65).scale(big ? 1 : .7, 1, big ? 1 : .7), m);
    mesh(turret, cyl(.3, .2), dark, -.4, .8, .4);
    mesh(turret, cyl(.015, 1.8), dark, .7, 1.6, .9);
    turret.add(barrel);
    barrel.position.set(0, .38, -1);
    if (k === 'mlrs' || k === 'sam') {
      for (let x = -1; x <= 1; x++) for (let y = 0; y < 2; y++) mesh(barrel, cyl(k === 'sam' ? .28 : .14, 4, 'z'), steel, x * (k === 'sam' ? .65 : .35), y * .4 + .6, .5);
      barrel.rotation.x = .45;
      if (k === 'sam') mesh(turret, new T.BoxGeometry(2, 1, .15), dark, 0, 1.8, 1.4);
    } else {
      const l = k === 'art' ? 5.5 : big ? 4.5 : 2.6;
      for (const x of k === 'spaag' ? [-.8, .8] : [0]) {
        mesh(barrel, cyl(big ? .12 : .07, l, 'z'), dark, x, 0, -l / 2);
        if (big) mesh(barrel, cyl(.19, .7, 'z'), m, x, 0, -l * .55);
        mesh(barrel, cyl(big ? .17 : .1, .35, 'z'), steel, x, 0, -l);
      }
      mesh(turret, flat([[-.4, 0], [.4, 0], [.3, .5], [-.3, .5]], .45), m, 0, .15, -1.1);
      if (k === 'art') barrel.rotation.x = .3;
    }
    if (k === 'brm') { mesh(turret, cyl(.07, 2), steel, .5, 1.5, .7); mesh(turret, new T.SphereGeometry(.3, 8, 6), dark, .5, 2.5, .7); }
    if (f.includes('c')) {
      u.ramp = new T.Group();
      u.ramp.position.set(0, .6, h);
      body.add(u.ramp);
      mesh(u.ramp, new T.BoxGeometry(1.6, .9, .12), steel, 0, .45, .05);
    }
    if (u.mods.era) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      mesh(body, new T.BoxGeometry(.2, .5, .65), steel, s * 1.83, 1.15, -h + 1 + i * .75);
      if (i < 3) mesh(turret, new T.BoxGeometry(.5, .25, .4), steel, s * .65, .3, -1.35 + i * .3).rotation.y = s * .6;
    }
    if (u.mods.aps) for (const x of [-1, 1]) for (const z of [-.7, .7]) mesh(turret, cyl(.13, .4), dark, x, .85, z);
    if (u.mods.atk) for (const s of [-1, 1]) mesh(turret, cyl(.17, 1.6, 'z'), m, s * 1.25, .55, -.1);
  }

  // ---------- Частицы и снаряды ----------
  const smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({transparent: true, opacity: .5, depthWrite: false}), 500);
  smoke.frustumCulled = false;
  const M = new T.Matrix4(), Q = new T.Quaternion(), Z = V(), col = new T.Color();
  const puffs = Array.from({length: 500}, () => ({p: V(), age: 9, life: 1, size: 1}));
  M.makeScale(0, 0, 0);
  for (let i = 0; i < 500; i++) { smoke.setMatrixAt(i, M); smoke.setColorAt(i, col); }
  S.add(smoke);
  let next = 0;
  function puff(x, y, z, size, color, life = 2) {
    const q = puffs[next];
    q.p.set(x, y, z); q.size = size; q.life = life; q.age = 0;
    smoke.setColorAt(next, col.set(color));
    smoke.instanceColor.needsUpdate = true;
    next = (next + 1) % 500;
  }
  const shotGeo = new T.BoxGeometry(.18, .18, 2);
  const shots = Array.from({length: 120}, () => {
    const o = {mesh: new T.Mesh(shotGeo, glow), to: V(), from: V(), live: false};
    o.mesh.visible = false;
    S.add(o.mesh);
    return o;
  });

  const has = (u, c) => u.f.includes(c);
  const air = u => has(u, 'h') || has(u, 'p');
  function canHit(u, e) {
    if (!u.dmg) return false;
    if (air(e)) return has(u, 'A') || has(u, 'a');
    return !has(u, 'A') || (u.key === 'fighter' && e.radar);
  }
  const hidden = u => !air(u) && (u.screen > 0 || u.trench || (has(u, 'z') && !u.goal) || u.ambush ||
    (has(u, 'i') && MAP.f.some(p => within(u.pos.x, u.pos.z, p))));
  const sees = (a, b) => a.pos.distanceTo(b.pos) < a.sight * (hidden(b) ? .3 : 1);
  function clear(a, b) {
    if (air(a) || air(b) || has(a, 'x')) return true;
    for (let i = 1; i < 10; i++) if (house(a.pos.x + (b.pos.x - a.pos.x) * i / 10, a.pos.z + (b.pos.z - a.pos.z) * i / 10)) return false;
    return true;
  }
  function hurt(u, dmg, from, fromTop) {
    const yaw = u.g.rotation.y, dx = from.x - u.pos.x, dz = from.z - u.pos.z;
    const cos = -(Math.sin(yaw) * dx + Math.cos(yaw) * dz) / (Math.hypot(dx, dz) || 1);
    let armor = u.armor[fromTop ? 3 : cos > .6 ? 0 : cos < -.6 ? 2 : 1];
    if (u.mods.era && !fromTop) armor *= 1.5;
    u.hp -= Math.max(dmg - armor, dmg * .04) * (u.trench ? .35 : 1);
    u.sup = 3;
  }
  function fire(u, e) {
    if (u.cool > 0 || u.ammo <= 0 || !canHit(u, e) || (u.key === 'sam' && !u.radar)) return;
    const o = shots.find(s => !s.live);
    if (!o) return;
    const bonus = u.ambush ? 1.6 : 1;
    u.ambush = false;
    u.cool = u.rate * (u.sup > 0 && has(u, 'i') ? 1.8 : 1);
    u.ammo--;
    if (!has(u, 'p')) u.aim = wrap(Math.atan2(u.pos.x - e.pos.x, u.pos.z - e.pos.z) - u.g.rotation.y);
    u.recoil = .6;
    u.kick += u.dmg > 80 ? .12 : .01;
    Object.assign(o, {live: true, e, side: u.side, dmg: u.dmg * bonus, arc: has(u, 'x'), missile: has(u, 'm'), he: u.he, g: has(u, 'g'), t: 0});
    o.from.copy(u.pos).y += air(u) ? 0 : 2;
    o.mesh.position.copy(o.from);
    o.to.copy(e.pos);
    if (o.arc) { o.to.x += rand(u.key === 'mlrs' ? 34 : 14); o.to.z += rand(u.key === 'mlrs' ? 34 : 14); }
    o.time = clamp(o.from.distanceTo(o.to) / (o.arc ? 110 : o.missile ? 90 : 450), .08, 5);
    o.mesh.visible = true;
    puff(o.from.x, o.from.y, o.from.z, u.dmg > 80 ? 1.2 : .35, 0xffcc77, .3);
  }
  function shot(o, dt) {
    o.t += dt / o.time;
    const e = o.e, p = o.mesh.position, k = Math.min(1, o.t);
    if (!o.arc) o.to.copy(e.pos).y += air(e) ? 0 : 1.3;
    p.lerpVectors(o.from, o.to, k);
    if (o.arc) p.y += Math.sin(k * Math.PI) * o.from.distanceTo(o.to) * .3;
    o.mesh.lookAt(o.to);
    if (o.missile || o.arc) puff(p.x, p.y, p.z, .35, 0xdddddd, 1);
    if (o.missile && e.aps > 0 && k > .85) {
      e.aps--;
      puff(p.x, p.y, p.z, 2, 0xffaa33, .5);
    } else if (k < 1) return;
    else if (o.arc) {
      window.blast?.(o.to, 4);
      for (const v of units) if (v.pos.distanceTo(o.to) < 16) hurt(v, o.dmg, o.from, true);
    } else if (!(o.missile && e.screen > 0 && Math.random() < .7)) {
      if (o.he) {
        for (const v of units) if (v.pos.distanceTo(o.to) < 9) hurt(v, o.dmg * (has(v, 'i') ? 1.5 : .3), o.from);
        puff(o.to.x, o.to.y, o.to.z, 3, 0xff8833, .6);
      } else hurt(e, o.dmg, o.from, o.from.y - o.to.y > 15);
      if (o.g) e.sup = 5;
      if (o.dmg > 80) puff(o.to.x, o.to.y, o.to.z, 2.2, 0xff8833, .6);
    }
    o.live = false;
    o.mesh.visible = false;
  }

  // ---------- Юниты, экономика, зоны ----------
  const zones = [[-90, -20], [0, 60], [90, -30]].map(([x, z]) => {
    const p = free(x, z), ring = mesh(S, new T.RingGeometry(27, 30, 48).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .7, depthWrite: false}), p.x, p.y + .6, p.z);
    ring.visible = false;
    return {p, ring, own: -1, cap: 0};
  });
  const bases = [free(-270, 0), free(270, 0)];
  let points = [3500, 3500], active = false, speed = 1, sandbox = false, unlimited = false, paused = false;
  let cat = 1, pick = 'tank', team2 = 0, selected = null, direct = false, sight = false, aiTime = 0, plan = '', planTime = 0;
  const mods = {};
  const price = (key, m) => U[key][2] + Object.keys(MODS).reduce((n, k) => n + (m[k] ? MODS[k][1] : 0), 0);
  const allowed = (key, k) => {
    const f = U[key][11];
    return k === 'troop' ? f.includes('c') : (f.includes('t') || f.includes('w')) && key !== 'truck';
  };
  function spawn(key, side, pos, m = {}) {
    const [, name, , hp, spd, sightR, range, dmg, rate, ammo, armor, f] = U[key];
    const u = {key, side, name, f, mods: {...m}, cost: price(key, m), hp, max: hp, speed: spd, sight: sightR, range,
      dmg: dmg * (m.atk ? 1.25 : 1), rate, ammo, full: ammo, armor, aps: m.aps ? 3 : 0, troop: !!m.troop, radar: f.includes('r'),
      cool: 0, sup: 0, screen: 0, screens: 2, goal: null, rtb: false, ambush: false, trench: false, dig: -1, aim: 0, recoil: 0,
      kick: 0, pitchV: 0, vel: 0, lastVel: 0, he: false};
    model(u);
    u.pos = u.g.position;
    u.pos.copy(free(pos.x + rand(30), pos.z + rand(30)));
    if (air(u)) u.pos.y += has(u, 'p') ? 70 : 25;
    u.g.rotation.y = side ? Math.PI / 2 : -Math.PI / 2;
    S.add(u.g);
    units.push(u);
    return u;
  }
  function buy(key, side, pos) {
    const m = {};
    for (const k in MODS) if (mods[k] && allowed(key, k)) m[k] = true;
    if (!unlimited) {
      if (points[side] < price(key, m)) return;
      points[side] -= price(key, m);
    }
    return spawn(key, side, pos, m);
  }
  function remove(u) {
    units.splice(units.indexOf(u), 1);
    if (u === selected) { setDirect(false); selected = null; }
  }
  function die(u) {
    window.blast?.(tmp.copy(u.pos).setY(ground(u.pos.x, u.pos.z) + 1), has(u, 'i') ? 1 : 2.8);
    for (let i = 0; i < 14; i++) puff(u.pos.x + rand(4), u.pos.y + Math.random() * 3, u.pos.z + rand(4), 1.5, i % 2 ? 0x222222 : 0xff7722, 3);
    remove(u);
    if (has(u, 'i') || air(u)) return S.remove(u.g);
    u.g.traverse(o => { if (o.isMesh) o.material = dark; }); // остов остаётся
    u.turret.rotation.z = rand(.4);
    u.turret.position.y += .3;
  }
  function unload(u) {
    if (!u.troop || (air(u) && u.goal)) return;
    u.troop = false;
    u.rampTime = 4;
    spawn('assault', u.side, tmp.copy(u.pos).add(V(Math.sin(u.g.rotation.y) * 7, 0, Math.cos(u.g.rotation.y) * 7)));
  }
  function screen(u) {
    if (!u.screens) return;
    u.screens--;
    u.screen = 7;
    for (let i = 0; i < 20; i++) puff(u.pos.x + rand(10), u.pos.y + Math.random() * 3, u.pos.z + rand(10), air(u) ? .6 : 2.2, air(u) ? 0xffcc55 : 0xcccccc, air(u) ? 2 : 6);
  }
  const goTo = (u, p, spread = 25) => { u.goal = V(p.x + rand(spread), 0, p.z + rand(spread)); u.trench = false; u.dig = -1; };

  // ---------- ИИ-командир ----------
  function think(s) {
    const mine = units.filter(u => u.side === s), foe = units.filter(u => u.side !== s && mine.some(w => sees(w, u)));
    const lost = zones.filter(z => z.own === 1 - s).length;
    if ((planTime -= 1) <= 0 || lost >= 2) {
      planTime = 5;
      plan = lost >= 2 ? 'налёт' : mine.length < 4 ? 'оборона' : ['кулак', 'фланги', 'налёт'][Math.floor(Math.random() * 3)];
    }
    if (!sandbox && mine.length < 16) {
      const count = f => mine.filter(f).length;
      const need = !count(u => u.sight > 180) ? 'brm' : foe.some(air) && !count(u => has(u, 'A') || has(u, 'a')) ? 'spaag'
        : foe.some(u => u.armor[0] > 40) && !count(u => u.key === 'atgm') ? 'atgm' : count(u => u.ammo < u.full / 3) && !count(u => has(u, 's')) ? 'truck' : null;
      const keys = need ? [need] : Object.keys(U).filter(k => U[k][2] <= points[s]);
      const key = keys[Math.floor(Math.random() * keys.length)];
      for (const k in MODS) mods[k] = Math.random() < .25;
      if (key) buy(key, s, bases[s]);
      for (const k in MODS) mods[k] = false;
    }
    const target = zones.find(z => z.own !== s) || zones[1], home = bases[s];
    const truck = mine.find(u => has(u, 's'));
    mine.forEach((u, i) => {
      if (u === selected && (direct || !sandbox && u.side === 0)) return;
      if (u.hp < u.max * .4 || (!u.ammo && u.full)) return goTo(u, truck && u !== truck ? truck.pos : home, 10);
      if (u.hp < u.max * .7) screen(u);
      if (has(u, 'x') || has(u, 's') || u.key === 'sam') return goTo(u, tmp.copy(home).lerp(target.p, .3), 40);
      if (u.sight > 200 && !air(u)) return goTo(u, target.p, 120);
      if (plan === 'оборона') {
        const z = zones.find(q => q.own === s);
        goTo(u, z ? z.p : home, 45);
        if (has(u, 'i')) u.dig = 0;
        if (has(u, 'i') || has(u, 'z')) u.ambush = true;
        return;
      }
      if (plan === 'налёт' && planTime > 2 && !air(u)) return goTo(u, tmp.copy(home).lerp(target.p, .45), 40);
      const z = plan === 'фланги' ? zones[i % 3] : target;
      const flank = plan === 'фланги' && u.speed > 9 ? (i % 2 ? 70 : -70) : 0;
      u.ambush = false;
      goTo(u, tmp.set(z.p.x, 0, z.p.z + flank), 35);
      if (u.troop && u.pos.distanceTo(z.p) < 80) unload(u);
    });
  }

  // ---------- Симуляция ----------
  function move(u, x, z, dt, power = 1) {
    const want = Math.atan2(-x, -z), flying = air(u);
    for (const turn of [0, .7, -.7, 1.5, -1.5]) {
      const a = want + turn, step = u.speed * power * (u.sup > 0 && has(u, 'i') ? .4 : 1) * dt;
      if (!flying && blocked(u.pos.x - Math.sin(a) * (step + 2.5), u.pos.z - Math.cos(a) * (step + 2.5))) continue;
      u.g.rotation.y += wrap(a - u.g.rotation.y) * Math.min(1, dt * 3);
      u.pos.x -= Math.sin(a) * step;
      u.pos.z -= Math.cos(a) * step;
      u.vel = u.speed * power;
      return;
    }
  }
  function animate(u, dt) {
    const yaw = u.g.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const accel = (u.vel - u.lastVel) / Math.max(dt, .001);
    u.lastVel += (u.vel - u.lastVel) * Math.min(1, dt * 4);
    if (has(u, 'i')) {
      const t = performance.now() / 110, prone = u.sup > 0 || u.ambush || u.trench;
      u.legs.forEach((l, i) => l.rotation.x = u.vel ? Math.sin(t + i * Math.PI) * .7 : 0);
      for (const man of u.men) {
        man.rotation.x = prone && !u.vel ? -1.45 : u.vel ? -.15 : 0;
        man.position.y = prone && !u.vel ? (u.trench ? -.6 : .25) : 0;
      }
      return;
    }
    for (const r of u.rotors) r.rotation.y += dt * 30;
    for (const w of u.wheels) w.rotation.x -= u.vel * dt / .5;
    if (u.track) u.track.offset.x = (u.track.offset.x + u.vel * dt * .6) % 1;
    u.recoil = Math.max(0, u.recoil - dt * 2);
    u.turret.rotation.y += clamp(wrap(u.aim - u.turret.rotation.y), -dt * 1.4, dt * 1.4);
    if (has(u, 't') || has(u, 'w')) u.barrel.position.z = -1 + u.recoil;
    // подвеска: пружина с демпфером по рельефу, разгону и отдаче
    let pitch = 0, roll = 0;
    if (!air(u)) {
      const h = (a, b) => ground(u.pos.x + fx * a - fz * b, u.pos.z + fz * a + fx * b);
      pitch = Math.atan2(h(3, 0) - h(-3, 0), 6) + clamp(accel * .006, -.07, .07);
      roll = Math.atan2(h(0, -1.6) - h(0, 1.6), 3.2);
    } else pitch = has(u, 'h') ? -u.vel * .006 : 0;
    u.pitchV += ((pitch - u.body.rotation.x) * 60 - u.pitchV * 7) * dt + u.kick * Math.cos(u.turret.rotation.y);
    u.body.rotation.x += u.pitchV * dt;
    u.kick = 0;
    u.body.rotation.z += (roll - u.body.rotation.z) * Math.min(1, dt * 5);
    if (u.ramp) u.ramp.rotation.x += (((u.rampTime -= dt) > 0 ? 1.9 : 0) - u.ramp.rotation.x) * Math.min(1, dt * 3);
  }
  const nearestFoe = (u, ok) => {
    let best = null, d = 1e9;
    for (const v of units) if (v.side !== u.side) {
      const q = u.pos.distanceTo(v.pos);
      if (q < d && ok(v, q)) { best = v; d = q; }
    }
    return best;
  };
  function sim(dt) {
    if ((aiTime -= dt) <= 0) { aiTime = 6; think(1); if (sandbox) think(0); }
    for (const s of [0, 1]) {
      const value = units.reduce((n, u) => n + (u.side === s ? u.cost : 0), 0);
      points[s] += 45 * Math.max(0, 1 - value / (BUDGET * .5)) * dt;
    }
    for (const u of [...units]) {
      u.cool -= dt; u.sup -= dt; u.screen -= dt; u.vel = 0;
      const manual = direct && u === selected, home = bases[u.side];
      if (u.rtb) u.goal = home.clone();
      if (manual) {
        yaw -= stick.x * dt * 1.6;
        const drive = has(u, 'p') ? 1 : -stick.y;
        if (Math.abs(drive) > .15) move(u, -Math.sin(yaw) * drive, -Math.cos(yaw) * drive, dt, Math.abs(drive));
        u.aim = wrap(yaw - u.g.rotation.y);
      } else {
        const e = nearestFoe(u, (v, d) => d < u.range && canHit(u, v) && (has(u, 'x') || u.key === 'fighter' && v.radar
          ? units.some(w => w.side === u.side && sees(w, v)) || v.radar : sees(u, v)) && clear(u, v));
        if (e) {
          const side = Math.abs(wrap(Math.atan2(e.pos.x - u.pos.x, e.pos.z - u.pos.z) - e.g.rotation.y)) < 2.2;
          if (!u.ambush || (u.pos.distanceTo(e.pos) < u.range * .55 && (!e.armor[0] || side || u.dmg > 60))) fire(u, e);
          if (!u.goal && !has(u, 'i') && !air(u)) u.g.rotation.y += wrap(Math.atan2(u.pos.x - e.pos.x, u.pos.z - e.pos.z) - u.g.rotation.y) * Math.min(1, dt);
        } else u.aim = 0;
        if (has(u, 'p')) {
          // самолёт всегда летит: заход на цель, круг над точкой или возврат на перезарядку
          const prey = u.ammo ? nearestFoe(u, v => canHit(u, v) && units.some(w => w.side === u.side && sees(w, v))) : null;
          const to = !u.ammo || u.rtb ? home : u.goal || prey?.pos || zones[1].p;
          const x = to.x - u.pos.x, z = to.z - u.pos.z, d = Math.hypot(x, z);
          const a = u.g.rotation.y, turn = d < 60 ? 0 : clamp(wrap(Math.atan2(-x, -z) - a), -dt * .8, dt * .8);
          move(u, -Math.sin(a + turn), -Math.cos(a + turn), dt);
          u.body.rotation.z += (turn / Math.max(dt, .001) * .9 - u.body.rotation.z) * Math.min(1, dt * 3);
          if (u.goal && d < 60) u.goal = null;
        } else if (u.goal) {
          const x = u.goal.x - u.pos.x, z = u.goal.z - u.pos.z;
          if (x * x + z * z < 25) u.goal = null;
          else move(u, x, z, dt);
        }
      }
      if (u.dig >= 0 && !u.goal && !u.trench && !air(u)) {
        const helper = units.some(w => w.side === u.side && has(w, 'e') && w.pos.distanceTo(u.pos) < 30);
        if (!u.mound) u.mound = mesh(S, new T.TorusGeometry(has(u, 'i') ? 3.6 : 5.2, .9, 6, 24, has(u, 'i') ? 6.29 : 4.6).rotateX(Math.PI / 2), dirt);
        u.mound.position.copy(u.pos);
        u.mound.rotation.y = u.g.rotation.y + .8;
        u.dig += dt * (helper ? 2.5 : 1);
        u.mound.scale.y = Math.min(1, u.dig / 9);
        if (u.dig > 9) { u.trench = true; u.mound = null; u.dig = -1; }
      }
      const supplied = u.pos.distanceTo(home) < 45 || units.some(w => w !== u && w.side === u.side && has(w, 's') && w.pos.distanceTo(u.pos) < 30);
      if (supplied && (u.cool < 0 || !u.ammo)) {
        u.hp = Math.min(u.max, u.hp + 12 * dt);
        if ((u.load = (u.load || 0) + dt) > 1) { u.load = 0; u.ammo = Math.min(u.full, u.ammo + Math.ceil(u.full / 8)); u.screens = 2; }
      }
      if (u.rtb && u.pos.distanceTo(tmp.copy(home).setY(u.pos.y)) < (has(u, 'p') ? 90 : 30)) {
        const share = u.hp / u.max < .35 ? .2 : .4 + .2 * u.hp / u.max;
        points[u.side] += u.cost * share;
        S.remove(u.g);
        remove(u);
        continue;
      }
      const base = ground(u.pos.x, u.pos.z);
      u.pos.y = has(u, 'p') ? base + 70 : has(u, 'h') ? base + (u.key === 'uav' ? 45 : u.troop && !u.goal ? 3 : 25) : base;
      animate(u, dt);
      if (u.hp < u.max * .55 && Math.random() < dt * 8) puff(u.pos.x, u.pos.y + 2, u.pos.z, .7, u.hp < u.max * .25 ? 0x111111 : 0x999999, 2.5);
      if (u.vel > 6 && !air(u) && Math.random() < dt * 12) puff(u.pos.x + Math.sin(u.g.rotation.y) * 3.5, base + .4, u.pos.z + Math.cos(u.g.rotation.y) * 3.5, .7, 0xe8eef5, 1.5);
      if (u.hp <= 0) die(u);
    }
    for (const o of shots) if (o.live) shot(o, dt);
    for (const z of zones) {
      const inside = [0, 1].map(s => units.some(u => u.side === s && !air(u) && Math.hypot(u.pos.x - z.p.x, u.pos.z - z.p.z) < 30));
      if (inside[0] === inside[1]) continue;
      z.cap = clamp(z.cap + (inside[0] ? 1 : -1) * dt / 8, -1, 1);
      if (Math.abs(z.cap) === 1) z.own = z.cap > 0 ? 0 : 1;
      z.ring.material.color.set([0xffffff, 0x3399ff, 0xff4433][z.own + 1]);
    }
    for (let i = 0; i < 500; i++) {
      const q = puffs[i];
      if (q.age >= q.life) continue;
      q.age += dt;
      q.p.y += dt * .6;
      const k = q.age / q.life, s = k < 1 ? q.size * (1 + 1.5 * k) * (1 - k * k * k) : 0;
      smoke.setMatrixAt(i, M.compose(q.p, Q, Z.set(s, s, s)));
      smoke.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------- Интерфейс ----------
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = `body.war>button,body.war>div:not(.war),body.war #ui,body.war>canvas[style*="position: fixed"]{display:none!important}
    .war button{padding:8px;font-size:10px}`;
  const el = (tag, parent, css, text = '', fn) => {
    const e = parent.appendChild(document.createElement(tag));
    e.style.cssText = css;
    e.textContent = text;
    if (fn) e.onclick = fn;
    return e;
  };
  el('button', document.body, 'position:fixed;left:464px;top:30px;width:72px;height:36px;padding:0;font-size:10px', 'Война', () => toggle(true));
  const ui = el('div', document.body, 'position:fixed;inset:0;z-index:8;display:none;touch-action:none');
  ui.className = 'war';
  const bar = css => el('div', ui, 'position:absolute;display:flex;gap:4px;' + css);
  const info = el('div', ui, 'position:absolute;left:8px;top:48px;font-size:11px;text-shadow:0 0 4px #000;pointer-events:none');
  const top = bar('left:8px;top:6px'), time = bar('right:8px;top:6px');
  const deck = bar('left:8px;bottom:6px;width:calc(100% - 220px);flex-direction:column');
  const orders = el('div', ui, 'position:absolute;right:8px;top:48px;width:190px;display:grid;grid-template-columns:1fr 1fr;gap:4px');
  const directBar = bar('right:8px;bottom:8px');
  const row = () => el('div', deck, 'display:flex;flex-wrap:wrap;gap:4px');
  const modRow = row(), unitRow = row(), catRow = row();
  for (const v of [0, .5, 1, 2, 3]) el('button', time, '', v ? v + 'x' : 'ПАУЗА', () => speed = v);
  const modeButton = el('button', top, '', '', () => { sandbox = !sandbox; paused = sandbox; refresh(); });
  const teamButton = el('button', top, '', '', () => { team2 = 1 - team2; refresh(); });
  const moneyButton = el('button', top, '', '', () => { unlimited = !unlimited; refresh(); });
  const startButton = el('button', top, '', '', () => { paused = !paused; refresh(); });
  el('button', top, '', 'Выход', () => toggle(false));
  CATS.forEach((n, i) => el('button', catRow, '', n, () => { cat = i; refresh(); }));
  function refresh() {
    modeButton.textContent = sandbox ? 'Песочница' : 'Против ИИ';
    if (!sandbox) { unlimited = paused = false; team2 = 0; }
    for (const b of [teamButton, moneyButton, startButton]) b.style.display = sandbox ? '' : 'none';
    teamButton.textContent = 'Спавн: ' + 'АБ'[team2];
    moneyButton.textContent = unlimited ? 'Безлимит' : 'Бюджет';
    startButton.textContent = paused ? '▶ Бой' : '❚❚ Бой';
    unitRow.textContent = modRow.textContent = '';
    for (const key in U) if (U[key][0] === cat) el('button', unitRow, key === pick ? 'background:#2a7' : '', `${U[key][1]} ${price(key, Object.fromEntries(Object.keys(MODS).filter(k => mods[k] && allowed(key, k)).map(k => [k, 1])))}`, () => {
      const again = key === pick;
      pick = key;
      selected = null;
      if (!sandbox && again) buy(key, 0, bases[0]);
      refresh();
    });
    for (const k in MODS) if (U[pick][0] === cat && allowed(pick, k))
      el('button', modRow, mods[k] ? 'background:#c80' : '', `${MODS[k][0]} +${MODS[k][1]}`, () => { mods[k] = !mods[k]; refresh(); });
  }
  const order = (text, fn) => el('button', orders, '', text, () => selected && fn(selected));
  order('Окоп', u => { u.goal = null; u.dig = 0; });
  order('Засада', u => { u.ambush = !u.ambush; u.goal = null; });
  order('Вселиться', () => setDirect(!direct));
  order('Дымы/ЛТЦ', screen);
  order('На базу', u => { setDirect(false); u.rtb = true; selected = null; });
  order('Радар', u => { if (has(u, 'r')) u.radar = !u.radar; });
  order('Высадка', unload);
  order('Отмена', () => { setDirect(false); selected = null; });
  el('button', directBar, 'padding:16px;background:#c22', 'ОГОНЬ', () => {
    const u = selected, angle = e => Math.abs(wrap(Math.atan2(u.pos.x - e.pos.x, u.pos.z - e.pos.z) - yaw));
    const e = units.filter(v => v.side !== u.side && canHit(u, v) && u.pos.distanceTo(v.pos) < u.range && angle(v) < .4)
      .sort((a, b) => angle(a) - angle(b))[0];
    if (e) fire(u, e);
  });
  el('button', directBar, '', 'Прицел', () => sight = !sight);
  const ammoButton = el('button', directBar, '', 'Снаряд: ББ', () => {
    selected.he = !selected.he;
    ammoButton.textContent = 'Снаряд: ' + (selected.he ? 'ОФ' : 'ББ');
  });
  const stick = {x: 0, y: 0};
  const joy = el('div', ui, 'position:absolute;left:24px;bottom:30px;width:120px;height:120px;border-radius:50%;border:2px solid #fff8;background:#0005;touch-action:none');
  joy.onpointerdown = joy.onpointermove = e => {
    if (e.type === 'pointerdown') joy.setPointerCapture(e.pointerId);
    if (!joy.hasPointerCapture(e.pointerId)) return;
    const r = joy.getBoundingClientRect();
    stick.x = clamp((e.clientX - r.left - 60) / 50, -1, 1);
    stick.y = clamp((e.clientY - r.top - 60) / 50, -1, 1);
  };
  joy.onpointerup = joy.onpointercancel = () => stick.x = stick.y = 0;

  let yaw = 0, dist = 260, oldFog, oldFar;
  function setDirect(on) {
    direct = on && !!selected;
    sight = false;
    stick.x = stick.y = 0;
    directBar.style.display = direct ? 'flex' : 'none';
    joy.style.display = direct ? 'block' : 'none';
    deck.style.display = direct ? 'none' : 'flex';
    if (direct) { selected.goal = null; selected.rtb = false; yaw = selected.g.rotation.y; }
  }
  setDirect(false);
  // свой туман для войны: другие модули не могут изменить его дальность
  const warFog = new T.Fog(0x99aabb);
  Object.defineProperty(warFog, 'near', {get: () => 1500, set() {}});
  Object.defineProperty(warFog, 'far', {get: () => 4000, set() {}});
  function toggle(on) {
    active = on;
    ui.style.display = on ? 'block' : 'none';
    document.body.classList.toggle('war', on);
    for (const z of zones) z.ring.visible = on;
    for (const u of units) u.g.visible = on;
    smoke.visible = on;
    if (on) { oldFog = S.fog; oldFar = C.far; S.fog = warFog; C.far = 4000; refresh(); }
    else { setDirect(false); S.fog = oldFog; C.far = oldFar; C.fov = 70; }
    C.updateProjectionMatrix();
  }

  // Камера и приказы: палец двигает, два пальца приближают и вращают
  const touches = new Map(), ray = new T.Raycaster(), plane = new T.Plane(V(0, 1, 0), 0), ndc = new T.Vector2();
  let moved = 0;
  ui.onpointerdown = e => {
    if (e.target !== ui) return;
    ui.setPointerCapture(e.pointerId);
    if (!touches.size) moved = 0;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  };
  ui.onpointermove = e => {
    const p = touches.get(e.pointerId);
    if (!p) return;
    const o = [...touches].find(t => t[0] !== e.pointerId)?.[1], dx = e.clientX - p[0], dy = e.clientY - p[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (o) {
      dist = clamp(dist * Math.hypot(p[0] - o[0], p[1] - o[1]) / (Math.hypot(e.clientX - o[0], e.clientY - o[1]) || 1), 15, 900);
      yaw += wrap(Math.atan2(p[1] - o[1], p[0] - o[0]) - Math.atan2(e.clientY - o[1], e.clientX - o[0]));
      moved += 99;
    } else if (direct) yaw -= dx * .005;
    else {
      const k = dist * .0022;
      focus.x = clamp(focus.x - (Math.cos(yaw) * dx + Math.sin(yaw) * dy) * k, -1300, 1300);
      focus.z = clamp(focus.z - (-Math.sin(yaw) * dx + Math.cos(yaw) * dy) * k, -1100, 1100);
    }
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  };
  ui.onpointerup = ui.onpointercancel = e => {
    if (!touches.delete(e.pointerId) || moved > 14 || direct) return;
    ray.setFromCamera(ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), C);
    const at = ray.ray.intersectPlane(plane, V());
    if (!at) return;
    const reach = Math.max(4, dist * .025);
    const hit = units.find(u => u.g.visible && ray.ray.distanceToPoint(tmp.copy(u.pos).setY(u.pos.y + 1)) < reach);
    if (hit && (sandbox || hit.side === 0)) selected = hit;
    else if (selected) { goTo(selected, at, 0); selected.rtb = false; }
    else if (sandbox) buy(pick, team2, at);
  };

  const ring = mesh(S, new T.RingGeometry(4, 4.8, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0x33ff66, depthTest: false}));
  setTimeout(() => {
    const before = S.onBeforeRender, concealed = [];
    S.onBeforeRender = (...args) => {
      before.apply(S, args);
      if (!active) return;
      C.position.copy(cam);
      C.lookAt(look);
      const fov = direct && sight ? 28 : 65;
      if (C.fov !== fov) { C.fov = fov; C.updateProjectionMatrix(); }
      C.updateMatrixWorld();
      for (const o of C.children) if (o.visible) { concealed.push(o); o.visible = false; }
      for (const o of S.children) if (o.type === 'Mesh' && o.geometry.boundingSphere?.radius > 20) o.visible = true;
    };
    let last = performance.now();
    const render = comp.render.bind(comp);
    comp.render = () => {
      const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
      last = now;
      ring.visible = active && !!selected;
      if (active) {
        const steps = Math.max(1, Math.ceil(speed));
        if (!paused && speed) for (let i = 0; i < steps; i++) sim(dt * speed / steps);
        for (const u of units) u.g.visible = sandbox || u.side === 0 || units.some(w => w.side === 0 && sees(w, u));
        if (selected) ring.position.copy(selected.pos).y += .4;
        ammoButton.style.display = selected?.key === 'tank' ? '' : 'none';
        orders.style.display = selected ? 'grid' : 'none';
        if (direct) {
          const p = selected.pos, back = sight ? -2 : air(selected) ? 24 : 13, high = sight ? 3 : air(selected) ? 7 : 6;
          cam.set(p.x + Math.sin(yaw) * back, p.y + high, p.z + Math.cos(yaw) * back);
          look.set(p.x - Math.sin(yaw) * 40, p.y + (air(selected) ? -8 : 2), p.z - Math.cos(yaw) * 40);
        } else {
          const pitch = .4 + Math.min(1, dist / 450);
          focus.y = ground(focus.x, focus.z);
          cam.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, focus.y + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * Math.cos(pitch) * dist);
          look.copy(focus);
        }
        C.position.copy(cam);
        info.textContent = `Очки ${Math.floor(points[0])} : ${Math.floor(points[1])} | зоны ${zones.filter(z => z.own === 0).length}:${zones.filter(z => z.own === 1).length} | ИИ: ${plan || '—'}`
          + (selected ? ` | ${selected.name} HP ${Math.ceil(selected.hp)} БК ${selected.ammo}${selected.radar ? ' РЛС' : ''}${selected.ambush ? ' засада' : ''}` : '');
      }
      render();
      while (concealed.length) concealed.pop().visible = true;
    };
  });
}