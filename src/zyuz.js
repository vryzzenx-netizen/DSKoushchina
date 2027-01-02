const add = window.moreGuns;
window.moreGuns = (list, api) => {
  add?.(list, api);
  const {T, model} = api;
  const mat = (color, more = {}) => {
    const m = new T.MeshPhongMaterial({color, shininess: 60, ...more});
    m.userData = {photo: true, hd: true};
    return m;
  };
  const red = mat(0xd0201a), paper = mat(0xe8d9a8), dark = mat(0x222222);
  const plastic = mat(0xdff4ff, {transparent: true, opacity: .28, shininess: 140, side: T.DoubleSide, depthWrite: false});
  const gas = mat(0x8d9094, {transparent: true, opacity: .55, depthWrite: false});
  const blue = mat(0x2468c8);
  const cyl = (r, h, y) => new T.CylinderGeometry(r, r, h, 16).translate(0, y, 0);
  list.push({name: 'Зюзикен', delay: .8, mag: 5, reload: 2, r: .7, speed: 1, m: model([
    [red, cyl(.022, .11, 0)], [paper, cyl(.023, .018, .02)], [dark, cyl(.023, .008, .058)], [dark, cyl(.004, .05, .085)]])});
  const shape = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 24).rotateX(-Math.PI / 2);
  list.push({name: 'Бутылка после зюзикен', delay: .12, mag: 40, reload: 3, r: 0, speed: 1, auto: true, m: model([
    [gas, shape([[0, -.135], [.045, -.13], [.045, .06], [.018, .11], [0, .115]])],
    [plastic, shape([[0, -.145], [.052, -.135], [.055, -.09], [.049, -.07], [.055, -.05], [.055, .06], [.02, .125], [.018, .16]])],
    [blue, cyl(.021, .025, 0).rotateX(-Math.PI / 2).translate(0, 0, -.17)]])});
};

export function zyuz({T, S, C, comp, me}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const inside = (x, z, p) => p.reduce((c, a, i) => {
    const b = p[(i + 1) % p.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const nearby = p => MAP.b.filter(b => Math.abs(b[1][0][0] - p.x) < 80 && Math.abs(b[1][0][1] - p.z) < 80);
  const wall = (list, p) => list.some(([h, q]) => p.y < h && inside(p.x, p.z, q)) && !window.holed?.(p.x, p.z, p.y - 1);

  // хлопок
  let audio;
  function bang() {
    audio ||= new AudioContext();
    audio.resume();
    const buffer = audio.createBuffer(1, audio.sampleRate * .25, audio.sampleRate), d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const src = audio.createBufferSource();
    src.buffer = buffer;
    src.connect(audio.destination);
    src.start();
  }

  // петарды
  const geo = new T.CylinderGeometry(.04, .04, .2, 10), red = new T.MeshBasicMaterial({color: 0xd0201a});
  const spark = new T.Mesh(new T.IcosahedronGeometry(.04), new T.MeshBasicMaterial({color: 0xffd040}));
  spark.position.y = .13;
  const crackers = [];

  // облачка газа
  const smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({color: 0x808388, transparent: true, opacity: .3, depthWrite: false}), 200);
  smoke.frustumCulled = false;
  const puffs = Array.from({length: 200}, () => ({p: V(), v: V(), t: 2}));
  const M = new T.Matrix4(), Q = new T.Quaternion(), Z = V();
  M.makeScale(0, 0, 0);
  for (let i = 0; i < 200; i++) smoke.setMatrixAt(i, M);
  S.add(smoke);
  let next = 0;
  function spray(o, d) {
    for (let i = 0; i < 4; i++) {
      const q = puffs[next];
      next = (next + 1) % 200;
      q.p.copy(o);
      q.v.copy(d).multiplyScalar(5 + Math.random() * 3);
      q.v.x += Math.random() * 1.6 - .8; q.v.y += Math.random() * 1.2 - .5; q.v.z += Math.random() * 1.6 - .8;
      q.t = 0;
    }
  }

  // другие игроки
  const peers = new Set(), hitAt = new Map();
  const peer = window.netPeer, gone = window.netGone, msg = window.netMsg;
  window.netPeer = (p, e) => { peer?.(p, e); peers.add(p); };
  window.netGone = p => { peers.delete(p); gone?.(p); };

  const black = document.body.appendChild(document.createElement('div'));
  black.style.cssText = 'position:fixed;inset:0;background:#000;z-index:99;pointer-events:none;display:none';
  let timer = 0;
  window.netMsg = d => {
    msg?.(d);
    if (d.t === 'gas' && d.to === window.netId) {
      black.style.display = 'block';
      clearTimeout(timer);
      timer = setTimeout(() => black.style.display = 'none', 5000);
    }
    if (d.t === 'puff' && Array.isArray(d.a) && d.a.length === 6 && d.a.every(Number.isFinite))
      spray(V(d.a[0], d.a[1], d.a[2]), V(d.a[3], d.a[4], d.a[5]).normalize());
  };

  let sent = 0;
  const chest = V(), step = V();
  window.customShot = (gun, from, dir) => {
    const bottle = gun.name === 'Бутылка после зюзикен';
    if (!bottle && gun.name !== 'Зюзикен') return false;
    const o = V(me.x, me.y + 1.5, me.z).addScaledVector(dir, .7), d = dir.clone();
    if (!bottle) {
      const m = new T.Mesh(geo, red);
      m.add(spark.clone());
      m.position.copy(o);
      S.add(m);
      const v = d.multiplyScalar(15);
      v.y += 3;
      crackers.push({m, v, t: 2, houses: nearby(o)});
      return true;
    }
    spray(o, d);
    const now = performance.now();
    if (now - sent > 300) {
      sent = now;
      window.netSend?.({t: 'puff', a: [o.x, o.y, o.z, d.x, d.y, d.z].map(v => Math.round(v * 100) / 100)});
    }
    const houses = nearby(o);
    for (const p of peers) {
      if (p.driving || now - (hitAt.get(p.id) || 0) < 600) continue;
      chest.copy(p.g.position).y += 1.2;
      const dist = o.distanceTo(chest);
      if (dist > 7 || step.copy(chest).sub(o).normalize().dot(d) < .88) continue;
      let blocked = false;
      for (let s = .5; s < dist - .5 && !blocked; s += .5) blocked = wall(houses, step.copy(o).lerp(chest, s / dist));
      if (blocked) continue;
      hitAt.set(p.id, now);
      window.netSend?.({t: 'h', to: p.id, d: 7});
      window.netSend?.({t: 'gas', to: p.id});
    }
    return true;
  };

  let last = performance.now(), busy = false;
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now;
    for (let i = crackers.length - 1; i >= 0; i--) {
      const c = crackers[i], p = c.m.position, floor = (window.G?.(p.x, p.z) || 0) + .06;
      c.t -= dt;
      c.v.y -= 12 * dt;
      step.copy(p).addScaledVector(c.v, dt);
      if (wall(c.houses, step)) c.v.multiplyScalar(-.35);
      else p.copy(step);
      if (p.y < floor) { p.y = floor; c.v.y *= -.35; c.v.x *= .7; c.v.z *= .7; }
      else c.m.rotation.x += dt * c.v.length();
      c.m.children[0].scale.setScalar(.5 + Math.random());
      if (c.t > 0) continue;
      window.blast?.(p.clone(), .7);
      bang();
      S.remove(c.m);
      crackers.splice(i, 1);
    }
    let alive = false;
    for (let i = 0; i < 200; i++) {
      const q = puffs[i];
      if (q.t >= 1.4 && !busy) continue;
      q.t += dt;
      q.v.multiplyScalar(1 - dt * 1.8);
      q.p.addScaledVector(q.v, dt);
      const k = q.t / 1.4, s = k < 1 ? (.06 + k * .6) * (1 - k * k * k) : 0;
      alive ||= k < 1;
      smoke.setMatrixAt(i, M.compose(q.p, Q, Z.set(s, s, s)));
      smoke.instanceMatrix.needsUpdate = true;
    }
    busy = alive;
    render();
  };
}