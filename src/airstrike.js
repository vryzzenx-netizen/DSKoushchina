export function airstrike({T, S, C, comp, me, drive}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const phys = (color, more = {}) => new T.MeshPhysicalMaterial({color, roughness: .4, metalness: .6, side: T.DoubleSide, fog: false, ...more});
  const glow = (color, opacity = 1) => new T.MeshBasicMaterial({color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false});
  const grey = phys(0x6d757e), dark = phys(0x23272c), glass = phys(0x10304a, {roughness: .05, metalness: .9}), white = phys(0xc8ccc8);
  const lathe = (pts, seg = 24) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg).rotateX(-Math.PI / 2);
  const plate = (pts, d) => new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))),
    {depth: d, bevelSize: d / 3, bevelThickness: d / 3, bevelSegments: 2}).rotateX(-Math.PI / 2);
  const add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };

  // Истребитель
  const jet = new T.Group();
  add(jet, lathe([[0, -7.5], [.75, -7.2], [1, -4], [1.05, 1], [.85, 4], [.5, 6.5], [.2, 8], [0, 9]]), grey);
  add(jet, lathe([[0, -1.6], [.5, -1], [.55, 0], [.35, 1.1], [0, 1.8]]).scale(1, 1.1, 1), glass, 0, .75, -3.6);
  const flames = [];
  for (const s of [-1, 1]) {
    add(jet, plate([[s * .8, 2.5], [s * 6.8, -2.8], [s * 6.8, -4], [s * .8, -3.6]], .14), grey, 0, -.1);
    add(jet, plate([[s * .8, -5], [s * 3.3, -7.3], [s * 3.3, -8], [s * .8, -7.2]], .1), grey);
    add(jet, plate([[0, -4], [2.6, -7], [2.6, -7.8], [0, -7]], .1), dark, s * .9, .6).rotation.z = s > 0 ? 1.35 : Math.PI - 1.35;
    const duct = add(jet, new T.CylinderGeometry(.55, .65, 4.5, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2), dark, s * 1.15, -.25, -.6);
    duct.scale.set(.85, 1, 1);
    add(jet, lathe([[.55, -.5], [.42, .5]]), dark, s * .55, 0, 7.6);
    flames.push(add(jet, new T.ConeGeometry(.42, 4.5, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 2.25), glow(0xff8a30, .9), s * .55, 0, 8.1));
    add(jet, new T.ConeGeometry(.22, 2.4, 12).rotateX(Math.PI / 2).translate(0, 0, 1.2), glow(0x9ac8ff), s * .55, 0, 8.1);
  }

  // Крылатая ракета
  const missile = new T.Group(), wings = [];
  add(missile, lathe([[0, -2.6], [.22, -2.5], [.3, -2], [.3, 1.6], [.2, 2.3], [0, 2.8]]), white);
  add(missile, lathe([[.305, .9], [.305, 1.15]]), phys(0xb02020));
  for (const s of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(s * .2, .2, 0);
    add(pivot, plate([[0, .35], [s * 2, -.15], [s * 2, -.45], [0, -.35]], .04), grey);
    missile.add(pivot);
    wings.push({pivot, s});
  }
  for (let i = 0; i < 4; i++)
    add(missile, plate([[.25, -1.7], [.85, -2.3], [.85, -2.6], [.25, -2.5]], .04), dark).rotation.z = Math.PI / 4 + i * Math.PI / 2;
  const jetFire = add(missile, new T.ConeGeometry(.2, 2, 12).rotateX(Math.PI / 2).translate(0, 0, 1), glow(0xffa040), 0, 0, 2.6);
  jet.visible = missile.visible = false;
  S.add(jet, missile);

  // Частицы: дым, огонь, следы
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = V(), Z = V();
  const puffGeo = new T.IcosahedronGeometry(1, 1);
  function cloud(n, material, life, grow) {
    const mesh = new T.InstancedMesh(puffGeo, material, n);
    mesh.frustumCulled = false;
    S.add(mesh);
    const list = Array.from({length: n}, () => ({p: V(), v: V(), age: life, size: 1}));
    let next = 0;
    M.makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, M);
    return {
      emit(pos, size, vx = 0, vy = 0, vz = 0) {
        const q = list[next];
        next = (next + 1) % n;
        q.p.copy(pos); q.v.set(vx, vy, vz); q.age = 0; q.size = size;
      },
      step(dt) {
        for (let i = 0; i < n; i++) {
          const q = list[i];
          if (q.age >= life) continue;
          q.age += dt;
          q.v.multiplyScalar(1 - dt * 1.5);
          q.p.addScaledVector(q.v, dt);
          const k = q.age / life, s = k < 1 ? q.size * (1 + grow * Math.sqrt(k)) * (1 - k * k * k) : 0;
          mesh.setMatrixAt(i, M.compose(q.p, Q, Z.set(s, s, s)));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
  }
  const soft = (color, opacity) => new T.MeshBasicMaterial({color, opacity, transparent: true, depthWrite: false, fog: false});
  const trail = cloud(401, soft(0xf2f6ff, .45), 3, 3);
  const smoke = cloud(161, soft(0x3b3a3a, .65), 6, 2.5);
  const fire = cloud(91, glow(0xff7a20, .8), 1.1, 2.5);

  // Осколки, ударная волна, свет
  const shards = new T.InstancedMesh(new T.TetrahedronGeometry(.5), dark, 120);
  shards.frustumCulled = false;
  const bits = Array.from({length: 120}, () => ({p: V(), v: V(), a: 0}));
  M.makeScale(0, 0, 0);
  for (let i = 0; i < 120; i++) shards.setMatrixAt(i, M);
  const wave = add(S, new T.RingGeometry(.82, 1, 64).rotateX(-Math.PI / 2), glow(0xffe8c0));
  const dome = add(S, new T.SphereGeometry(1, 32, 12, 0, 7, 0, Math.PI / 2), glow(0xffd090));
  wave.visible = dome.visible = false;
  const light = new T.PointLight(0xffa050, 0, 250, 1.2);
  S.add(shards, light);

  // Звук
  let audio, noise;
  function sound(length, from, to, volume) {
    if (!audio) return;
    const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain(), now = audio.currentTime;
    src.buffer = noise;
    src.loop = true;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + length);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + length * .25);
    gain.gain.exponentialRampToValueAtTime(.001, now + length);
    src.connect(filter).connect(gain).connect(audio.destination);
    src.start();
    src.stop(now + length);
  }

  // Рация и карта
  const el = (tag, parent, css, text = '') => {
    const e = parent.appendChild(document.createElement(tag));
    e.style.cssText = css;
    e.textContent = text;
    return e;
  };
  const body = document.body;
  const radioButton = el('button', body, 'position:fixed;left:12px;top:90px', 'Рация');
  const strikeButton = el('button', body, 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);padding:16px 30px;background:#c22;display:none', 'УДАР');
  const screen = el('div', body, 'position:fixed;inset:0;z-index:9;background:#000d;display:none');
  const map = el('canvas', screen, 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:94vh;width:117.5vh');
  const confirm = el('button', screen, 'position:absolute;right:8px;bottom:20px;background:#c22', 'Подтвердить сброс');
  const close = el('button', screen, 'position:absolute;right:8px;top:12px', 'Отмена');
  const cover = el('div', body, 'position:fixed;inset:0;z-index:8;display:none;touch-action:none');
  const skip = el('button', cover, 'position:absolute;right:12px;top:12px', 'Пропустить ролик');
  map.width = 750; map.height = 600;

  const radio = new T.Group();
  add(radio, new T.ExtrudeGeometry(new T.Shape([[-.045, -.1], [.045, -.1], [.045, .08], [-.045, .08]].map(p => new T.Vector2(...p))),
    {depth: .035, bevelSize: .008, bevelThickness: .008}), dark);
  add(radio, new T.CylinderGeometry(.006, .009, .14, 8), dark, -.025, .16, .018);
  add(radio, new T.CylinderGeometry(.012, .012, .03, 12), grey, .025, .1, .018);
  add(radio, new T.PlaneGeometry(.06, .035), glow(0x30ff80), 0, .035, .045);
  for (let i = 0; i < 4; i++) add(radio, new T.PlaneGeometry(.055, .006), grey, 0, -.02 - i * .016, .045);
  radio.position.set(-.22, -.18, -.45);
  radio.rotation.set(-.2, .35, .1);
  radio.visible = false;
  C.add(radio);

  let point = null;
  function drawMap() {
    const g = map.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#dfe6ee';
    g.fillRect(0, 0, 750, 600);
    g.setTransform(.25, 0, 0, .25, 375, 300);
    const path = p => { g.beginPath(); p.forEach(q => g.lineTo(q[0], q[1])); };
    window.mapExtra?.(g, path);
    g.fillStyle = '#9a6b5a';
    MAP.b.forEach(([, p]) => { path(p); g.fill(); });
    g.strokeStyle = '#555';
    MAP.r.forEach(([w, p]) => { g.lineWidth = w; path(p); g.stroke(); });
    const dot = (x, z, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, z, 28, 0, 7); g.fill(); };
    dot(me.x, me.z, '#06f');
    if (point) { dot(point.x, point.z, '#f00'); g.strokeStyle = '#f00'; g.lineWidth = 6; g.beginPath(); g.arc(point.x, point.z, 70, 0, 7); g.stroke(); }
  }
  radioButton.onclick = () => {
    if (drive()) return;
    radio.visible = !radio.visible;
    strikeButton.style.display = radio.visible ? 'block' : 'none';
  };
  strikeButton.onclick = () => { point = null; drawMap(); screen.style.display = 'block'; };
  close.onclick = () => screen.style.display = 'none';
  map.onclick = e => {
    const r = map.getBoundingClientRect();
    point = V(((e.clientX - r.left) / r.width - .5) * 3000, 0, ((e.clientY - r.top) / r.height - .5) * 2400);
    drawMap();
  };

  // Постановка
  const FWD = V(0, 0, -1), target = V(), dir = V(), side = V(), vel = V(), want = V(), aim = V(), cam = V(), look = V(), tmp = V();
  let active = false, t = 0, released = 0, impact = 0, far = 0;
  confirm.onclick = () => {
    if (!point || active) return;
    if (!audio) {
      audio = new AudioContext();
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    audio.resume();
    target.copy(point);
    target.y = window.G ? window.G(target.x, target.z) : 0;
    dir.set(target.x - me.x, 0, target.z - me.z);
    if (dir.lengthSq() < 1) dir.set(0, 0, -1);
    dir.normalize();
    side.set(-dir.z, 0, dir.x);
    jet.position.copy(target).addScaledVector(dir, -900).y = target.y + 75;
    jet.quaternion.setFromUnitVectors(FWD, dir);
    jet.visible = true;
    active = true;
    t = released = impact = 0;
    far = C.far;
    C.far = 1600;
    C.updateProjectionMatrix();
    screen.style.display = strikeButton.style.display = 'none';
    radio.visible = false;
    cover.style.display = 'block';
    sound(4, 300, 5000, .9);
  };
  function finish() {
    active = false;
    jet.visible = missile.visible = false;
    cover.style.display = 'none';
    C.far = far;
    C.updateProjectionMatrix();
  }
  skip.onclick = () => { if (!impact) explode(); finish(); };

  function explode() {
    impact = .001;
    missile.visible = false;
    tmp.copy(target).y += 1.5;
    window.blast?.(tmp, 9);
    for (let i = 0; i < 90; i++) fire.emit(tmp, 1 + Math.random() * 2.5, (Math.random() - .5) * 45, Math.random() * 35, (Math.random() - .5) * 45);
    for (let i = 0; i < 160; i++) smoke.emit(tmp, 1.5 + Math.random() * 2.5, (Math.random() - .5) * 28, Math.random() * 30, (Math.random() - .5) * 28);
    for (const b of bits) {
      b.p.copy(tmp);
      b.v.set((Math.random() - .5) * 50, 8 + Math.random() * 35, (Math.random() - .5) * 50);
      b.a = Math.random() * 6;
    }
    wave.position.copy(target).y += .4;
    dome.position.copy(target);
    light.position.copy(target).y += 8;
    light.intensity = 3000;
    sound(3.5, 900, 40, 1);
  }

  function step(dt) {
    t += dt;
    if (jet.visible) {
      jet.position.addScaledVector(dir, 300 * dt);
      jet.rotateZ(t > 2 && t < 3.5 ? dt * .9 : 0); // боевой разворот после сброса
      if (t > 2) jet.position.y += (t - 2) * 40 * dt;
      for (let i = 0; i < flames.length; i++) flames[i].scale.z = .85 + Math.random() * .3;
      for (const s of [-6.8, 6.8]) trail.emit(tmp.set(s, 0, 3.4).applyQuaternion(jet.quaternion).add(jet.position), .25);
      if (t > 6) jet.visible = false;
    }
    if (!released && t >= 1.7) {
      released = t;
      missile.position.copy(jet.position).y -= 2;
      vel.copy(dir).multiplyScalar(150);
      missile.visible = true;
    }
    if (released && !impact) {
      const age = t - released, open = T.MathUtils.smoothstep(age, .35, 1);
      for (const w of wings) w.pivot.rotation.y = -w.s * (1 - open) * 1.4;
      jetFire.visible = age > .7;
      aim.copy(target).addScaledVector(dir, -100).y += 65;
      const dive = (missile.position.x - aim.x) * dir.x + (missile.position.z - aim.z) * dir.z > -30 || age > 3;
      if (dive) aim.copy(target);
      if (age < .7) vel.y -= 9.81 * dt; // свободное падение после отцепки
      else {
        want.copy(aim).sub(missile.position).normalize().multiplyScalar(dive ? 130 : 95);
        vel.lerp(want, Math.min(1, dt * (dive ? 4.5 : 2)));
        trail.emit(tmp.set(0, 0, 3).applyQuaternion(missile.quaternion).add(missile.position), .4);
      }
      missile.position.addScaledVector(vel, dt);
      missile.quaternion.setFromUnitVectors(FWD, tmp.copy(vel).normalize());
      jetFire.scale.z = .8 + Math.random() * .4;
      if (missile.position.distanceTo(target) < vel.length() * dt + 2 || missile.position.y <= target.y || age > 9) explode();
    }
    // камера
    if (!released || t - released < .9) {
      cam.copy(target).addScaledVector(dir, -400).addScaledVector(side, 35).y = target.y + 68;
      look.copy(released ? missile.position : jet.position);
    } else if (!impact && missile.position.distanceTo(target) > 130) {
      cam.copy(missile.position).addScaledVector(tmp.copy(vel).normalize(), -13).addScaledVector(side, 4).y += 3;
      look.copy(missile.position);
    } else {
      cam.copy(target).addScaledVector(dir, -55).addScaledVector(side, 60).y += 32;
      look.copy(impact ? target : missile.position);
    }
    if (impact) {
      impact += dt;
      const shake = Math.max(0, 1.2 - impact) * 1.5;
      cam.x += (Math.random() - .5) * shake;
      cam.y += (Math.random() - .5) * shake;
      if (impact > 5) finish();
    }
  }

  function effects(dt) {
    trail.step(dt);
    smoke.step(dt);
    fire.step(dt);
    const k = impact ? impact / 1.2 : 1;
    wave.visible = dome.visible = active && k < 1;
    wave.scale.setScalar(1 + k * 70);
    dome.scale.setScalar(1 + k * 22);
    wave.material.opacity = Math.max(0, 1 - k);
    dome.material.opacity = Math.max(0, .7 - k);
    light.intensity *= Math.max(0, 1 - dt * 2.5);
    for (let i = 0; i < 120; i++) {
      const b = bits[i];
      if (!b.v.lengthSq()) continue;
      b.v.y -= 20 * dt;
      b.p.addScaledVector(b.v, dt);
      b.a += dt * 9;
      if (b.p.y < target.y + .2) { b.p.y = target.y + .2; b.v.y *= -.3; b.v.x *= .7; b.v.z *= .7; if (b.v.lengthSq() < 2) b.v.set(0, 0, 0); }
      shards.setMatrixAt(i, M.compose(b.p, Q.setFromAxisAngle(side, b.a), Z.set(1, 1, 1)));
      shards.instanceMatrix.needsUpdate = true;
    }
    Q.identity();
  }

  const hidden = [];
  const before = S.onBeforeRender;
  S.onBeforeRender = (...args) => {
    before.apply(S, args);
    if (!active) return;
    C.position.copy(cam);
    C.lookAt(look);
    C.updateMatrixWorld();
    for (let i = 0; i < C.children.length; i++) if (C.children[i].visible) { hidden.push(C.children[i]); C.children[i].visible = false; }
  };
  let last = performance.now();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now;
    if (active) { step(dt); if (active) C.position.copy(cam); }
    effects(dt);
    render();
    while (hidden.length) hidden.pop().visible = true;
  };
}