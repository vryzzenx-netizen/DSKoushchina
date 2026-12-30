export function war({T, S, C, comp}) {
  // [название, цена, HP, скорость, обзор, дальность, урон, перезарядка, боезапас, броня лоб/борт/корма]
  const TYPES = {
    inf: ['Штурмовики', 300, 100, 4, 120, 90, 8, .6, 120, [0, 0, 0]],
    scout: ['Разведка', 500, 90, 18, 220, 110, 7, .3, 150, [2, 1, 1]],
    ifv: ['БМП', 1100, 220, 11, 140, 150, 22, .5, 90, [14, 8, 5]],
    tank: ['ОБТ', 2200, 400, 9, 130, 200, 130, 4, 30, [70, 30, 15]],
    art: ['САУ', 1800, 180, 6, 80, 600, 120, 8, 16, [10, 7, 5]],
    heli: ['Вертолёт', 2600, 200, 28, 180, 220, 90, 3, 24, [6, 6, 6]]};
  const BUDGET = 10000, units = [], lines = [];
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), tmp = V(), cam = V(), focus = V();
  const lam = color => { const m = new T.MeshLambertMaterial({color}); m.userData = {photo: true, hd: true}; return m; };
  const team = [lam(0x3f6b9c), lam(0x9c4a3f)], dark = lam(0x202224), dirt = lam(0x6b5a45);
  const ground = (x, z) => window.G ? window.G(x, z) : 0;
  const within = (x, z, p) => p.reduce((c, a, i) => {
    const b = p[(i + 1) % p.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const near = MAP.b.filter(([, p]) => Math.hypot(p[0][0], p[0][1]) < 700);
  const house = (x, z) => near.some(([, p]) => Math.abs(p[0][0] - x) < 100 && Math.abs(p[0][1] - z) < 100 && within(x, z, p));
  const blocked = (x, z) => house(x, z) || ground(x, z) < -2;
  function free(x, z) {
    for (let r = 0; r < 200; r += 8) for (let a = 0; a < 6.3; a += .5) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!blocked(px, pz)) return V(px, ground(px, pz), pz);
    }
    return V(x, 0, z);
  }

  // Модели: скошенные плиты с фасками
  function plate(parent, m, pts, w, x = 0, y = 0, z = 0) {
    const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))),
      {depth: w, bevelSize: .06, bevelThickness: .06, bevelSegments: 1}).rotateY(-Math.PI / 2).translate(w / 2, 0, 0);
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  const rod = (parent, m, r, l, x, y, z) => {
    const o = new T.Mesh(new T.CylinderGeometry(r, r, l, 10).rotateX(Math.PI / 2), m);
    o.position.set(x, y, z);
    parent.add(o);
  };
  function model(key, side) {
    const g = new T.Group(), turret = new T.Group(), m = team[side];
    if (key === 'inf') {
      for (let i = 0; i < 6; i++) {
        const man = new T.Mesh(new T.CapsuleGeometry(.28, 1, 3, 8), m);
        man.position.set((i % 3 - 1) * 1.6, .8, Math.floor(i / 3) * 1.8 - .9);
        g.add(man);
        rod(man, dark, .05, .9, .3, .2, -.4);
      }
      return {g, turret};
    }
    if (key === 'heli') {
      plate(g, m, [[-3, -.3], [-2, .8], [.8, .9], [1.8, .2], [6, .3], [6, .6], [6.5, 1.6], [6.6, 0], [1.5, -.7], [-2.2, -.9]], 1.4);
      for (let i = 0; i < 2; i++) plate(turret, dark, [[-6, 0], [6, 0], [6, .06], [-6, .06]], .35, 0, 1.3).rotation.y = i * Math.PI / 2;
      for (const x of [-1.6, 1.6]) rod(g, dark, .28, 1.8, x, -.4, 0);
      g.add(turret);
      return {g, turret};
    }
    const long = key === 'scout' ? .65 : 1;
    plate(g, m, [[-3.3, .6], [-2.3, 1.4], [2.8, 1.4], [3.2, 1], [2.8, .4], [-2.7, .4]].map(([z, y]) => [z * long, y]), 2.4);
    for (const x of [-1.45, 1.45]) for (let i = -2; i <= 2; i++) {
      const w = new T.Mesh(new T.CylinderGeometry(.45, .45, .5, 14).rotateZ(Math.PI / 2), dark);
      w.position.set(x, .45, i * 1.15 * long);
      g.add(w);
    }
    const big = key === 'tank' || key === 'art';
    plate(turret, m, [[-1.4, 0], [-.6, .7], [1.3, .7], [1.6, 0]], big ? 2 : 1.3, 0, 1.45);
    rod(turret, dark, big ? .14 : .08, key === 'art' ? 5 : big ? 4 : 2.4, 0, 1.8, -2.4);
    if (key === 'art') turret.children[1].rotation.x = .25;
    g.add(turret);
    return {g, turret};
  }

  // Юниты
  function spawn(key, side, pos) {
    const t = TYPES[key], {g, turret} = model(key, side);
    const u = {key, side, g, turret, name: t[0], cost: t[1], hp: t[2], max: t[2], speed: t[3], sight: t[4], range: t[5], dmg: t[6],
      rate: t[7], ammo: t[8], ammoMax: t[8], armor: t[9], pos: g.position, cool: 0, goal: null, sup: 0, dig: -1, trench: false, ambush: false};
    u.pos.copy(free(pos.x + Math.random() * 20 - 10, pos.z + Math.random() * 20 - 10));
    u.hidden = () => u.trench || (MAP.f.some(p => within(u.pos.x, u.pos.z, p)) && u.key === 'inf') || (u.ambush && !u.goal);
    S.add(g);
    units.push(u);
    return u;
  }
  function sees(a, b) { return a.pos.distanceTo(b.pos) < a.sight * (b.hidden() ? .35 : 1); }
  function clear(a, b) {
    if (a.key === 'heli' || b.key === 'heli' || a.key === 'art') return true;
    for (let i = 1; i < 10; i++) if (house(a.pos.x + (b.pos.x - a.pos.x) * i / 10, a.pos.z + (b.pos.z - a.pos.z) * i / 10)) return false;
    return true;
  }
  function hurt(u, dmg, from) {
    // зона попадания: лоб, борт или корма
    const fx = -Math.sin(u.g.rotation.y), fz = -Math.cos(u.g.rotation.y);
    const dx = from.x - u.pos.x, dz = from.z - u.pos.z, cos = (fx * dx + fz * dz) / (Math.hypot(dx, dz) || 1);
    const armor = u.armor[cos > .6 ? 0 : cos < -.6 ? 2 : 1];
    u.hp -= Math.max(dmg - armor, dmg * .05) * (u.trench ? .35 : 1);
    u.sup = 3;
  }
  function tracer(a, b) {
    const g = new T.BufferGeometry().setFromPoints([V(a.x, a.y + 1.8, a.z), V(b.x, b.y + 1.2, b.z)]);
    const l = new T.Line(g, new T.LineBasicMaterial({color: 0xffd060}));
    S.add(l);
    lines.push({l, t: .12});
  }
  function fire(u, e) {
    if (u.cool > 0 || u.ammo <= 0) return;
    const sneak = u.ambush ? 1.6 : 1;
    u.ambush = false;
    u.cool = u.rate * (u.sup > 0 ? 1.7 : 1);
    u.ammo--;
    u.turret.rotation.y = u.key === 'heli' ? u.turret.rotation.y : Math.atan2(u.pos.x - e.pos.x, u.pos.z - e.pos.z) - u.g.rotation.y;
    if (u.key === 'art') {
      tmp.set(e.pos.x + Math.random() * 16 - 8, e.pos.y, e.pos.z + Math.random() * 16 - 8);
      window.blast?.(tmp, 4);
      for (const v of units) if (v.pos.distanceTo(tmp) < 14) hurt(v, u.dmg, tmp);
    } else {
      tracer(u.pos, e.pos);
      hurt(e, u.dmg * sneak, u.pos);
    }
  }

  // Захват зон и экономика
  const zones = [[-90, -20], [0, 60], [90, -30]].map(([x, z]) => {
    const p = free(x, z), ring = new T.Mesh(new T.RingGeometry(27, 30, 48).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .7, depthWrite: false}));
    ring.position.copy(p).y += .5;
    ring.visible = false;
    S.add(ring);
    return {p, ring, own: -1, cap: 0};
  });
  const bases = [free(-260, 0), free(260, 0)];
  let points = [3000, 3000], active = false, speed = 1, sandbox = false, unlimited = false, paused = false;
  let pick = 'tank', side = 0, selected = null, direct = false, aiTime = 0, doctrine = '';

  function buy(key, s, pos) {
    const cost = TYPES[key][1];
    if (!unlimited) {
      if (points[s] < cost) return;
      points[s] -= cost;
    }
    return spawn(key, s, pos);
  }
  // ИИ-командир меняет доктрину по обстановке
  function think(s) {
    const mine = units.filter(u => u.side === s), lost = zones.filter(z => z.own === 1 - s).length;
    doctrine = lost >= 2 ? 'кулак' : mine.length < 3 ? 'оборона' : Math.random() < .5 ? 'фланги' : 'кулак';
    if (!sandbox) {
      const keys = ['inf', 'scout', 'ifv', 'tank', 'art', 'heli'].filter(k => TYPES[k][1] <= points[s]);
      if (keys.length && mine.length < 12) buy(keys[Math.floor(Math.random() * keys.length)], s, bases[s]);
    }
    const target = zones.find(z => z.own !== s) || zones[1];
    mine.forEach((u, i) => {
      if (u === selected && direct) return;
      if (u.key === 'art') { u.goal = bases[s].clone(); return; }
      if (doctrine === 'оборона') {
        u.goal = (zones.find(z => z.own === s)?.p || bases[s]).clone();
        u.ambush = u.key === 'inf' || u.key === 'tank';
        if (u.key === 'inf' && !u.trench && u.dig < 0) u.dig = 0;
        return;
      }
      const z = doctrine === 'кулак' ? target : zones[i % 3];
      u.ambush = false;
      u.goal = z.p.clone();
      u.goal.x += Math.random() * 30 - 15;
      u.goal.z += Math.random() * 30 - 15 + (doctrine === 'фланги' ? (i % 2 ? 50 : -50) : 0);
    });
  }

  // ---------- Интерфейс ----------
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = `body.war>button,body.war>div:not(.war),body.war #ui,body.war>canvas[style*="position: fixed"]{display:none!important}
    .war button{padding:9px 10px;font-size:11px}`;
  const el = (tag, parent, css, text = '', fn) => {
    const e = parent.appendChild(document.createElement(tag));
    e.style.cssText = css;
    e.textContent = text;
    if (fn) e.onclick = fn;
    return e;
  };
  const enter = el('button', document.body, 'position:fixed;left:464px;top:30px;width:72px;height:36px;padding:0;font-size:10px', 'Война');
  const ui = el('div', document.body, 'position:fixed;inset:0;z-index:8;display:none;touch-action:none');
  ui.className = 'war';
  const bar = css => el('div', ui, 'position:absolute;display:flex;gap:5px;white-space:nowrap;' + css);
  const info = el('div', ui, 'position:absolute;left:50%;top:54px;transform:translateX(-50%);white-space:nowrap;text-shadow:0 0 4px #000;pointer-events:none');
  const top = bar('left:8px;top:8px'), time = bar('right:8px;top:8px'), deck = bar('left:8px;bottom:8px');
  const orders = bar('right:8px;top:82px;flex-direction:column'), directBar = bar('right:8px;bottom:8px;display:none');
  for (const v of [0, .5, 1, 2, 3]) el('button', time, '', v ? v + 'x' : 'ПАУЗА', () => speed = v);
  const modeButton = el('button', top, '', 'Против ИИ', () => {
    sandbox = !sandbox;
    paused = sandbox;
    refresh();
  });
  const teamButton = el('button', top, '', '', () => { side = 1 - side; refresh(); });
  const moneyButton = el('button', top, '', '', () => { unlimited = !unlimited; refresh(); });
  const startButton = el('button', top, '', '', () => { paused = !paused; refresh(); });
  el('button', top, '', 'Выход', () => toggle(false));
  for (const key in TYPES) el('button', deck, '', `${TYPES[key][0]} ${TYPES[key][1]}`, () => {
    pick = key;
    if (!sandbox) buy(key, 0, bases[0]);
    selected = null;
  });
  el('button', orders, '', 'Окоп', () => { if (selected?.key === 'inf') { selected.goal = null; selected.dig = 0; } });
  el('button', orders, '', 'Засада', () => { if (selected) { selected.ambush = true; selected.goal = null; } });
  el('button', orders, '', 'Вселиться', () => { if (selected) setDirect(!direct); });
  el('button', orders, '', 'Снять выбор', () => { selected = null; setDirect(false); });
  const stick = {x: 0, y: 0};
  el('button', directBar, 'padding:18px 24px;background:#c22', 'ОГОНЬ', () => {
    const e = units.filter(u => u.side !== selected.side && selected.pos.distanceTo(u.pos) < selected.range)
      .sort((a, b) => aim(a) - aim(b))[0];
    if (e && aim(e) < .5) fire(selected, e);
  });
  const aim = e => Math.abs(Math.atan2(Math.sin(Math.atan2(selected.pos.x - e.pos.x, selected.pos.z - e.pos.z) - yaw),
    Math.cos(Math.atan2(selected.pos.x - e.pos.x, selected.pos.z - e.pos.z) - yaw)));
  const joy = el('div', ui, 'position:absolute;left:24px;bottom:60px;width:120px;height:120px;border-radius:50%;border:2px solid #fff8;background:#0005;display:none;touch-action:none');
  joy.onpointerdown = joy.onpointermove = e => {
    if (e.type === 'pointerdown') joy.setPointerCapture(e.pointerId);
    if (!joy.hasPointerCapture(e.pointerId)) return;
    const r = joy.getBoundingClientRect();
    stick.x = T.MathUtils.clamp((e.clientX - r.left - 60) / 50, -1, 1);
    stick.y = T.MathUtils.clamp((e.clientY - r.top - 60) / 50, -1, 1);
  };
  joy.onpointerup = joy.onpointercancel = () => stick.x = stick.y = 0;

  let yaw = 0, dist = 260, oldFog, oldFar;
  function setDirect(on) {
    direct = on && !!selected;
    directBar.style.display = direct ? 'flex' : 'none';
    joy.style.display = direct ? 'block' : 'none';
    deck.style.display = direct ? 'none' : 'flex';
    if (direct) { selected.goal = null; yaw = selected.g.rotation.y; }
  }
  function refresh() {
    modeButton.textContent = sandbox ? 'Песочница' : 'Против ИИ';
    for (const b of [teamButton, moneyButton, startButton]) b.style.display = sandbox ? '' : 'none';
    if (!sandbox) { unlimited = false; paused = false; side = 0; }
    teamButton.textContent = 'Спавн: ' + 'АБ'[side];
    moneyButton.textContent = unlimited ? 'Безлимит' : 'Бюджет';
    startButton.textContent = paused ? '▶ Бой' : '❚❚ Бой';
  }
  function toggle(on) {
    active = on;
    ui.style.display = on ? 'block' : 'none';
    document.body.classList.toggle('war', on);
    for (const z of zones) z.ring.visible = on;
    for (const u of units) u.g.visible = on;
    if (on) {
      oldFog = S.fog; oldFar = C.far;
      S.fog = null; C.far = 4000;
      if (!units.length) points = [BUDGET, BUDGET];
    } else {
      S.fog = oldFog; C.far = oldFar;
      setDirect(false);
    }
    C.updateProjectionMatrix();
  }
  enter.onclick = () => { refresh(); toggle(true); };

  // Камера: палец двигает, два пальца приближают и вращают, касание выбирает и приказывает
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
      const before = Math.hypot(p[0] - o[0], p[1] - o[1]), after = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
      dist = T.MathUtils.clamp(dist * before / (after || 1), 15, 800);
      yaw += Math.atan2(p[1] - o[1], p[0] - o[0]) - Math.atan2(e.clientY - o[1], e.clientX - o[0]);
    } else if (direct) yaw -= dx * .005;
    else {
      const k = dist * .0022;
      focus.x -= (Math.cos(yaw) * dx + Math.sin(yaw) * dy) * k;
      focus.z -= (-Math.sin(yaw) * dx + Math.cos(yaw) * dy) * k;
    }
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  };
  ui.onpointerup = ui.onpointercancel = e => {
    if (!touches.delete(e.pointerId) || moved > 12 || direct) return;
    ray.setFromCamera(ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), C);
    const at = ray.ray.intersectPlane(plane, V());
    if (!at) return;
    const hit = units.find(u => u.g.visible && ray.ray.distanceToPoint(tmp.copy(u.pos).setY(u.pos.y + 1)) < 4);
    if (hit && (sandbox || hit.side === 0)) selected = hit;
    else if (selected) { selected.goal = at; selected.dig = -1; selected.trench = false; }
    else if (sandbox) buy(pick, side, at);
  };

  // ---------- Симуляция ----------
  function move(u, x, z, dt) {
    const want = Math.atan2(-x, -z), air = u.key === 'heli';
    for (const turn of [0, .7, -.7, 1.5, -1.5]) {
      const a = want + turn, step = u.speed * (u.sup > 0 && u.key === 'inf' ? .4 : 1) * dt;
      const nx = u.pos.x - Math.sin(a) * step, nz = u.pos.z - Math.cos(a) * step;
      if (!air && (blocked(nx - Math.sin(a) * 2, nz - Math.cos(a) * 2) || blocked(nx, nz))) continue;
      u.pos.x = nx; u.pos.z = nz;
      u.g.rotation.y += Math.atan2(Math.sin(a - u.g.rotation.y), Math.cos(a - u.g.rotation.y)) * Math.min(1, dt * 4);
      return;
    }
  }
  function sim(dt) {
    if ((aiTime -= dt) <= 0) {
      aiTime = 12;
      think(1);
      if (sandbox) think(0);
    }
    for (const s of [0, 1]) {
      const value = units.reduce((n, u) => n + (u.side === s ? u.cost : 0), 0);
      points[s] += 40 * Math.max(0, 1 - value / (BUDGET * .5)) * dt;
    }
    for (const u of units) {
      u.cool -= dt; u.sup -= dt;
      if (u.key === 'heli') u.turret.rotation.y += dt * 25;
      if (direct && u === selected) {
        if (stick.y || stick.x) {
          yaw -= stick.x * dt * 1.5;
          if (Math.abs(stick.y) > .15) move(u, -Math.sin(yaw) * -stick.y, -Math.cos(yaw) * -stick.y, dt * Math.abs(stick.y));
        }
      } else {
        const e = units.filter(v => v.side !== u.side && sees(u, v) && u.pos.distanceTo(v.pos) < u.range && clear(u, v))
          .sort((a, b) => u.pos.distanceTo(a.pos) - u.pos.distanceTo(b.pos))[0]
          || (u.key === 'art' && units.find(v => v.side !== u.side && u.pos.distanceTo(v.pos) < u.range &&
            units.some(w => w.side === u.side && sees(w, v))));
        if (e && !(u.ambush && u.pos.distanceTo(e.pos) > u.range * .5)) fire(u, e);
        if (u.goal) {
          const x = u.goal.x - u.pos.x, z = u.goal.z - u.pos.z;
          if (x * x + z * z < 16) u.goal = null;
          else move(u, x, z, dt);
        }
      }
      if (u.dig >= 0 && !u.goal && !u.trench && (u.dig += dt) > 6) {
        u.trench = true;
        u.mound = new T.Mesh(new T.TorusGeometry(3.6, .7, 6, 20).rotateX(Math.PI / 2), dirt);
        u.mound.position.copy(u.pos);
        S.add(u.mound);
      }
      // пополнение на своей базе
      if (u.pos.distanceTo(bases[u.side]) < 40) { u.ammo = u.ammoMax; u.hp = Math.min(u.max, u.hp + 15 * dt); }
      u.pos.y = u.key === 'heli' ? ground(u.pos.x, u.pos.z) + 25 : ground(u.pos.x, u.pos.z);
    }
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      if (u.hp > 0) continue;
      window.blast?.(tmp.copy(u.pos).setY(u.pos.y + 1), u.key === 'inf' ? 1 : 2.5);
      if (u === selected) { selected = null; setDirect(false); }
      if (u.key === 'inf' || u.key === 'heli') S.remove(u.g);
      else u.g.traverse(o => { if (o.isMesh) o.material = dark; }); // горелый остов
      units.splice(i, 1);
    }
    for (const z of zones) {
      const inside = [0, 1].map(s => units.some(u => u.side === s && u.key !== 'heli' && u.pos.distanceTo(z.p) < 30));
      if (inside[0] !== inside[1]) {
        z.cap = T.MathUtils.clamp(z.cap + (inside[0] ? 1 : -1) * dt / 8, -1, 1);
        if (Math.abs(z.cap) === 1) z.own = z.cap > 0 ? 0 : 1;
        z.ring.material.color.set([0xffffff, 0x3399ff, 0xff4433][z.own + 1]);
      }
    }
  }

  const ring = new T.Mesh(new T.RingGeometry(4, 4.6, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0x33ff66, depthTest: false}));
  S.add(ring);
  setTimeout(() => {
    const before = S.onBeforeRender, hidden = [];
    S.onBeforeRender = (...args) => {
      before.apply(S, args);
      if (!active) return;
      C.position.copy(cam);
      if (direct) C.lookAt(tmp.copy(selected.pos).setY(selected.pos.y + 3));
      else C.lookAt(focus);
      C.updateMatrixWorld();
      for (const o of C.children) if (o.visible) { hidden.push(o); o.visible = false; }
      for (const o of S.children) if (o.type === 'Mesh' && o.geometry.boundingSphere?.radius > 20) o.visible = true;
    };
    let last = performance.now();
    const render = comp.render.bind(comp);
    comp.render = () => {
      const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
      last = now;
      ring.visible = active && !!selected;
      if (active) {
        if (!paused) for (let i = 0; i < Math.ceil(speed); i++) if (speed) sim(dt * speed / Math.ceil(speed));
        for (let i = lines.length - 1; i >= 0; i--) if ((lines[i].t -= dt) < 0) {
          const {l} = lines.splice(i, 1)[0];
          S.remove(l); l.geometry.dispose(); l.material.dispose();
        }
        for (const u of units) u.g.visible = sandbox || u.side === 0 || units.some(w => w.side === 0 && sees(w, u));
        if (selected) ring.position.copy(selected.pos).y += .4;
        if (direct) {
          cam.set(selected.pos.x + Math.sin(yaw) * 14, selected.pos.y + 6, selected.pos.z + Math.cos(yaw) * 14);
        } else {
          const pitch = .5 + Math.min(1, dist / 400) * .9;
          cam.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, focus.y + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        }
        C.position.copy(cam);
        info.textContent = `Очки ${Math.floor(points[0])} : ${Math.floor(points[1])}   зоны ${zones.filter(z => z.own === 0).length} : ${zones.filter(z => z.own === 1).length}   ИИ: ${doctrine || '—'}`
          + (selected ? `   | ${selected.name} HP ${Math.ceil(selected.hp)} БК ${selected.ammo}` : '');
      }
      render();
      while (hidden.length) hidden.pop().visible = true;
    };
  });
}