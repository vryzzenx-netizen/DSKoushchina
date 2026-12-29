export function anim({T, S, C, comp, car, me, drive}) {
  const rnd = i => { const s = Math.sin(i * 41.3) * 43758.5; return s - Math.floor(s); };
  function tex(base, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    r(0, 0, 256, 256, base);
    for (let i = 0; i < 3000; i++) r(rnd(i) * 256, rnd(i + .5) * 256, 2, 2, i % 2 ? '#0002' : '#fff2');
    if (draw) draw(r);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  const env = car.children.find(o => o.material?.envMap)?.material.envMap;
  const std = (color, rough = .8, metal = 0, draw, more = {}) => {
    const map = tex(color, draw);
    return new T.MeshStandardMaterial({map, bumpMap: map, roughness: rough, metalness: metal, envMap: env, envMapIntensity: .4, ...more});
  };
  function add(parent, geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  }
  const box = (p, w, h, d, m, x, y, z) => add(p, new T.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (p, r, l, m, x, y, z, axis = 'z') => {
    const g = new T.CylinderGeometry(r, r, l, 24);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    return add(p, g, m, x, y, z);
  };
  const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };

  const steel = std('#7d848c', .35, .9), black = std('#15161a', .6, .3), chrome = std('#d8dde2', .18, 1);
  const wood = std('#7a4a24', .6, 0, r => { for (let y = 0; y < 256; y += 14) r(0, y, 256, 3, '#3a200c99'); });
  const olive = std('#4a5a32', .6, .2, r => { r(0, 60, 256, 10, '#222'); r(0, 190, 256, 10, '#222'); });
  const tnt = std('#b81f1a', .7, 0, r => { r(0, 90, 256, 70, '#e8d9a8'); for (let x = 20; x < 240; x += 70) r(x, 108, 45, 34, '#222'); });

  // ВАЗ-2104
  const lamp = car.children.find(o => o.geometry?.parameters?.width === .36)?.material || chrome;
  car.children.filter(o => o.isMesh && o.material.blending !== T.AdditiveBlending).forEach(o => car.remove(o));
  const root = group(car), body = group(root);
  root.scale.setScalar(1.15);
  const paint = new T.MeshPhysicalMaterial({map: tex('#8f1d2c'), roughness: .35, metalness: .4,
    clearcoat: 1, clearcoatRoughness: .1, envMap: env, envMapIntensity: .5});
  const glass = new T.MeshStandardMaterial({color: 0x9fc4d8, roughness: .05, envMap: env,
    transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false});
  const red = std('#b5101a', .2, .1, null, {emissive: 0x440000});
  const orange = std('#e07810', .2, .1, null, {emissive: 0x331800});
  const plate = std('#f4f4f4', .5, 0, r => {
    const g = r; g(0, 0, 256, 20, '#111'); g(0, 236, 256, 20, '#111');
    for (let i = 0; i < 6; i++) g(22 + i * 38, 70, 24, 120, '#111');
  });
  const s = new T.Shape();
  s.moveTo(-2.05, .35);
  s.lineTo(-1.55, .35); s.absarc(-1.17, .32, .38, Math.PI, 0, true);
  s.lineTo(.87, .35); s.absarc(1.25, .32, .38, Math.PI, 0, true);
  for (const p of [[2.05, .35], [2.05, .93], [-.75, .93], [-2, .86], [-2.05, .75]]) s.lineTo(...p);
  add(body, new T.ExtrudeGeometry(s, {depth: 1.5, bevelSize: .03, bevelThickness: .05, bevelSegments: 2})
    .rotateY(-Math.PI / 2).translate(.75, 0, 0), paint);
  const beam = (x1, y1, z1, y2, z2) => {
    const o = box(body, .07, Math.hypot(y2 - y1, z2 - z1), .08, paint, x1, (y1 + y2) / 2, (z1 + z2) / 2);
    o.rotation.x = Math.atan2(z2 - z1, y2 - y1);
    return o;
  };
  for (const x of [-.74, .74]) {
    beam(x, .93, -.75, 1.42, -.3); beam(x, .93, .35, 1.42, .35);
    beam(x, .93, 1.2, 1.42, 1.17); beam(x, .93, 2.01, 1.42, 1.83);
    box(body, .04, .04, 1.9, chrome, x * .93, 1.5, .8);
    box(body, .05, .09, 3.4, black, x * 1.08, .66, .05);
    box(body, .16, .12, .09, black, x * 1.17, 1.05, -.62);
    for (const z of [.15, 1.0]) box(body, .03, .04, .16, chrome, x * 1.09, .84, z);
    const side = new T.Shape([[-.75, .93], [-.3, 1.4], [1.82, 1.4], [2, .93]].map(p => new T.Vector2(...p)));
    add(body, new T.ShapeGeometry(side).rotateY(-Math.PI / 2), glass, x, 0, 0);
  }
  box(body, 1.56, .07, 2.17, paint, 0, 1.44, .77);
  for (const [a, b] of [[-.75, -.3], [2.01, 1.83]])
    add(body, new T.PlaneGeometry(1.42, Math.hypot(.49, b - a)), glass, 0, 1.175, (a + b) / 2).rotation.x = Math.atan2(b - a, .49);
  box(body, 1.45, .14, .25, black, 0, .98, -.62);
  add(body, new T.TorusGeometry(.17, .022, 8, 24), black, -.35, 1.06, -.42).rotation.x = -.35;
  box(body, 1.1, .22, .04, black, 0, .7, -2.09);
  for (let i = 0; i < 5; i++) box(body, 1.1, .012, .02, chrome, 0, .62 + i * .042, -2.12);
  for (const x of [-.63, .63]) {
    box(body, .36, .2, .05, chrome, x, .71, -2.09);
    box(body, .3, .15, .06, lamp, x, .71, -2.11);
    box(body, .1, .1, .06, orange, x * 1.27, .55, -2.1);
    box(body, .17, .34, .06, red, x * 1.12, .73, 2.08);
    box(body, .17, .08, .07, orange, x * 1.12, .86, 2.085);
  }
  for (const z of [-2.14, 2.14]) {
    box(body, 1.68, .15, .14, black, 0, .45, z);
    box(body, 1.7, .025, .15, chrome, 0, .48, z);
    box(body, .52, .11, .01, plate, 0, .44, z + Math.sign(z) * .08);
  }
  const wheels = [];
  for (const x of [-.73, .73]) for (const z of [-1.17, 1.25]) {
    const pivot = group(root, x, .3, z), w = group(pivot);
    cyl(w, .3, .2, black, 0, 0, 0, 'x');
    const out = Math.sign(x) * .11;
    cyl(w, .19, .02, steel, out, 0, 0, 'x');
    cyl(w, .09, .05, chrome, out * 1.1, 0, 0, 'x');
    for (let i = 0; i < 4; i++) box(w, .03, .05, .05, black, out * 1.15, Math.cos(i * 1.57) * .13, Math.sin(i * 1.57) * .13);
    wheels.push({pivot, w, front: z < 0});
  }

  // Персонаж: зимняя куртка, ушанка, джинсы, ботинки
  const man = S.children.find(o => o.isGroup && o.children[0]?.geometry?.parameters?.width === .6);
  man.children.forEach(o => o.visible = false);
  const coat = std('#2f4f6f', .9, 0, r => { r(124, 0, 8, 256, '#111'); for (let y = 60; y < 256; y += 60) r(0, y, 256, 4, '#0005'); });
  const jeans = std('#2b3a55', .9), fur = std('#5a4030', 1), skin = std('#d9a27e', .7), glove = std('#222226', .8);
  const face = std('#d9a27e', .7, 0, r => {
    for (const x of [78, 150]) { r(x, 100, 30, 14, '#fff'); r(x + 10, 100, 12, 14, '#345'); r(x - 4, 82, 38, 8, '#432'); }
    r(118, 120, 20, 45, '#c08868'); r(95, 190, 66, 10, '#8a4a40'); r(60, 205, 136, 51, '#6a48');
  });
  const hero = group(man), torso = group(hero, 0, .95, 0);
  add(torso, new T.CapsuleGeometry(.25, .42, 6, 16), coat, 0, .33, 0).scale.z = .7;
  add(torso, new T.BoxGeometry(.3, .32, .3), [skin, skin, skin, skin, skin, face], 0, .85, 0);
  box(torso, .36, .14, .36, fur, 0, 1.05, 0);
  for (const x of [-.18, .18]) box(torso, .06, .24, .2, fur, x, .9, 0);
  box(torso, .38, .08, .24, std('#a02828'), 0, .66, 0);
  const limb = (p, x, y, r, len, m, end) => {
    const top = group(p, x, y, 0);
    add(top, new T.CapsuleGeometry(r, len - r, 4, 10), m, 0, -len / 2, 0);
    const low = group(top, 0, -len, 0);
    add(low, new T.CapsuleGeometry(r * .85, len - r, 4, 10), m, 0, -len / 2, 0);
    end(low, -len);
    return [top, low];
  };
  const legs = [-.13, .13].map(x => limb(hero, x, .95, .11, .45, jeans, (p, y) => box(p, .18, .13, .3, black, 0, y, -.05)));
  const arms = [-.33, .33].map(x => limb(torso, x, .58, .085, .33, coat, (p, y) => add(p, new T.SphereGeometry(.08), glove, 0, y, 0)));

  // Оружие в руках
  const hand = C.children.find(o => o.isMesh);
  hand.material.visible = false;
  const rig = group(C, .32, -.32, -.65);
  const guns = [0, 1, 2, 3].map(() => group(rig));
  const [hammer, shotgun, rocket, dyn] = guns;
  cyl(hammer, .03, .8, wood, 0, .15, -.1, 'y');
  box(hammer, .16, .16, .34, steel, 0, .55, -.1);
  for (const x of [-.035, .035]) cyl(shotgun, .03, .8, steel, x, .04, -.35);
  box(shotgun, .13, .1, .3, black, 0, 0, .1);
  cyl(shotgun, .055, .22, wood, 0, -.03, -.35);
  box(shotgun, .09, .14, .32, wood, 0, -.06, .38).rotation.x = .25;
  cyl(rocket, .09, 1, olive, 0, .05, -.1);
  add(rocket, new T.ConeGeometry(.13, .3, 20).rotateX(-Math.PI / 2), olive, 0, .05, -.75);
  cyl(rocket, .14, .16, black, 0, .05, .45);
  box(rocket, .05, .2, .07, wood, 0, -.1, -.1);
  for (const x of [-.07, 0, .07]) cyl(dyn, .034, .36, tnt, x, 0, 0, 'y');
  cyl(dyn, .115, .05, black, 0, 0, 0, 'y').scale.z = .4;
  cyl(dyn, .006, .12, wood, 0, .23, 0, 'y');
  const spark = add(dyn, new T.SphereGeometry(.022), new T.MeshBasicMaterial({color: 0xffcc44}), 0, .3, 0);
  for (const [x, y, z] of [[0, -.1, .12], [-.08, -.08, -.2]]) {
    add(rig, new T.SphereGeometry(.065), glove, x, y, z);
    cyl(rig, .055, .35, coat, x + .04, y - .08, z + .17).rotation.x = -.45;
  }

  // Взрывы: огненный шар, ударная волна, дым
  const flash = S.children.find(o => o.isPointLight);
  const puff = tex('#fff');
  const fx = [];
  function boom(at, r) {
    const spawn = (color, size, life, rise, additive, geo = new T.IcosahedronGeometry(1, 2)) => {
      const o = new T.Mesh(geo, new T.MeshBasicMaterial({color, map: puff, transparent: true, depthWrite: false,
        blending: additive ? T.AdditiveBlending : T.NormalBlending}));
      o.position.copy(at);
      o.userData = {t: 0, size, life, rise};
      S.add(o);
      fx.push(o);
      return o;
    };
    spawn(0xff8822, r * .8, .35, 0, true);
    spawn(0xffffff, r * 2, .4, 0, true, new T.RingGeometry(.85, 1, 32).rotateX(-Math.PI / 2));
    for (let i = 0; i < 7; i++)
      spawn(0x8b8f96, r * (.3 + Math.random() * .3), 1.5 + Math.random(), 1 + Math.random() * 2, false)
        .position.add(new T.Vector3(Math.random() - .5, Math.random() * .5, Math.random() - .5).multiplyScalar(r));
    shake = Math.min(.4, r * .06 * Math.max(0, 1 - C.position.distanceTo(at) / 60));
  }

  let last = performance.now(), walk = 0, shake = 0, light = 0, spd = 0, yawOld = 0, steer = 0, fov = 70;
  const old = me.clone(), oldCar = car.position.clone();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.max(.001, Math.min((now - last) / 1000, .05));
    last = now;
    const k = Math.min(1, dt * 8);
    // ходьба
    const v = Math.min(8, Math.hypot(me.x - old.x, me.z - old.z) / dt);
    old.copy(me);
    const move = drive() ? 0 : Math.min(1, v / 4);
    walk += v * dt * 2.2;
    const idle = Math.sin(now / 600) * .02;
    legs.forEach(([top, low], i) => {
      const a = walk + i * Math.PI;
      top.rotation.x = Math.sin(a) * .65 * move;
      low.rotation.x = -Math.max(0, Math.cos(a)) * .9 * move;
    });
    arms.forEach(([top, low], i) => {
      top.rotation.x = -Math.sin(walk + i * Math.PI) * .6 * move + idle;
      top.rotation.z = (i ? 1 : -1) * .08;
      low.rotation.x = .25 + .3 * move;
    });
    torso.rotation.x = -.08 * move;
    hero.position.y = Math.abs(Math.cos(walk)) * .05 * move + idle * .3;
    if (!drive() && !man.visible) C.position.y += Math.sin(walk * 2) * .045 * move;
    // оружие
    const id = [.12, .1, .25, .15].findIndex(x => Math.abs(hand.scale.x - x) < .001);
    const max = [.35, .6, 1.2, 1][id];
    const p = Math.max(0, (hand.position.z + .8) / .25) / max;
    guns.forEach((g, i) => g.visible = i === id);
    rig.visible = hand.visible;
    rig.position.set(.32 + Math.cos(walk) * .02 * move, -.32 + Math.sin(walk * 2) * .02 * move + idle * .3, -.65);
    rig.rotation.set(0, 0, 0);
    if (id === 0) rig.rotation.x = -.35 - Math.sin(p * Math.PI) * 1.3;
    else if (id === 3) rig.position.z -= Math.sin(p * Math.PI) * .4;
    else { rig.position.z += p * p * .22; rig.rotation.x = p * p * .35; }
    spark.scale.setScalar(.6 + Math.random());
    // машина
    const a = car.rotation.y;
    const now_v = T.MathUtils.clamp(-((car.position.x - oldCar.x) * Math.sin(a) + (car.position.z - oldCar.z) * Math.cos(a)) / dt, -10, 35);
    oldCar.copy(car.position);
    const turn = Math.atan2(Math.sin(a - yawOld), Math.cos(a - yawOld)) / dt;
    yawOld = a;
    const accel = (now_v - spd) * k;
    spd += accel;
    steer += (T.MathUtils.clamp(turn * .35, -.5, .5) - steer) * k;
    for (const w of wheels) {
      w.w.rotation.x -= spd * dt / .345;
      if (w.front) w.pivot.rotation.y = steer;
    }
    body.rotation.z += (T.MathUtils.clamp(-turn * spd * .0025, -.07, .07) - body.rotation.z) * k;
    body.rotation.x += (T.MathUtils.clamp(accel * .08, -.04, .04) - body.rotation.x) * k;
    body.position.y = drive() ? Math.sin(now / 40) * (.002 + Math.abs(spd) * .0002) : 0;
    if (drive() && !man.visibleBefore) {
      C.position.x += -.35 * Math.cos(a);
      C.position.z += .35 * Math.sin(a);
      C.position.y += body.position.y - .2;
    }
    fov += (70 + (drive() ? Math.abs(spd) * .5 : 0) - fov) * k;
    C.fov = fov;
    C.updateProjectionMatrix();
    // взрывы и тряска камеры
    if (flash.intensity > light + 20) boom(flash.position, flash.intensity / 60);
    light = flash.intensity * .85;
    for (let i = fx.length - 1; i >= 0; i--) {
      const o = fx[i], u = o.userData;
      u.t += dt;
      const q = u.t / u.life;
      o.scale.setScalar(u.size * (.2 + Math.sqrt(q) * .8));
      o.position.y += u.rise * dt;
      o.material.opacity = Math.max(0, 1 - q) * .8;
      if (q >= 1) { S.remove(o); o.geometry.dispose(); o.material.dispose(); fx.splice(i, 1); }
    }
    C.position.x += (Math.random() - .5) * shake;
    C.position.y += (Math.random() - .5) * shake;
    shake *= .9;
    render();
  };
}