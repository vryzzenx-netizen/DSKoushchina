export function net({T, S, C, comp, me, car, drive}) {
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const id = Math.random().toString(36).slice(2, 10), peers = new Map();
  const enc = new TextEncoder(), dec = new TextDecoder();
  let ws = null, topic = '', joined = false, name = 'Игрок', server = 0, hp = 100, spawn = null;

  // ---------- Мини-клиент MQTT ----------
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function packet(type, body) {
    const len = [];
    let n = body.length;
    do { len.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
    if (ws?.readyState === 1) ws.send(new Uint8Array([type, ...len, ...body]));
  }
  const send = data => { if (joined) packet(0x30, [...str(topic), ...enc.encode(JSON.stringify({...data, id, n: name}))]); };
  function connect() {
    let buffer = [];
    const socket = ws = new WebSocket(BROKERS[server], ['mqtt']);
    socket.binaryType = 'arraybuffer';
    status('Подключение…');
    socket.onopen = () => packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('dsk' + id)]);
    socket.onmessage = e => {
      buffer = buffer.concat([...new Uint8Array(e.data)]);
      while (buffer.length > 1) {
        let len = 0, mult = 1, i = 1, byte;
        do { if (i >= buffer.length) return; byte = buffer[i++]; len += (byte & 127) * mult; mult *= 128; } while (byte & 128);
        if (buffer.length < i + len) return;
        const type = buffer[0] >> 4, body = buffer.slice(i, i + len);
        buffer = buffer.slice(i + len);
        if (type === 2) { packet(0x82, [0, 1, ...str(topic), 0]); joined = true; status('В комнате'); say(name + ' в игре', true); }
        if (type === 3) {
          const t = (body[0] << 8) + body[1];
          try { receive(JSON.parse(dec.decode(new Uint8Array(body.slice(2 + t))))); } catch (err) {}
        }
      }
    };
    socket.onclose = () => {
      if (ws !== socket) return;
      joined = false;
      status('Нет соединения, повтор…');
      setTimeout(() => { if (ws === socket) connect(); }, 3000);
    };
  }
  setInterval(() => packet(0xc0, []), 20000);

  // ---------- Другие игроки ----------
  const lam = color => new T.MeshLambertMaterial({color});
  const skin = lam(0xd09a76), jeans = lam(0x32486a), black = lam(0x222222);
  function label(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.lineWidth = 6;
    g.strokeText(text, 128, 44); g.fillStyle = '#6f6'; g.fillText(text, 128, 44);
    const s = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(c), depthTest: false, sizeAttenuation: false}));
    s.scale.set(.18, .045, 1);
    return s;
  }
  function avatar(pid, nick) {
    const g = new T.Group(), man = new T.Group(), jacket = lam(new T.Color().setHSL(parseInt(pid, 36) % 100 / 100, .6, .4));
    const add = (parent, geo, m, x, y, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
    add(man, new T.CapsuleGeometry(.24, .4, 3, 10), jacket, 0, 1.28);
    add(man, new T.SphereGeometry(.15, 12, 10), skin, 0, 1.8);
    add(man, new T.CylinderGeometry(.04, .04, .8, 8).rotateX(Math.PI / 2), black, .22, 1.25, -.4);
    for (const x of [-.32, .32]) add(man, new T.CapsuleGeometry(.075, .45, 2, 8), jacket, x, 1.25);
    const legs = [-.12, .12].map(x => {
      const leg = new T.Group();
      leg.position.set(x, .9, 0);
      add(leg, new T.CapsuleGeometry(.1, .65, 2, 8), jeans, 0, -.45);
      man.add(leg);
      return leg;
    });
    const tag = label(nick);
    tag.position.y = 2.4;
    g.add(man, tag);
    S.add(g);
    return {g, man, legs, nick, car: null, to: new T.Vector3(), yaw: 0, driving: false, walk: 0, seen: 0};
  }
  function copyCar() {
    const c = car.clone(), lights = [];
    c.visible = true;
    c.traverse(o => { if (o.isLight) lights.push(o); });
    lights.forEach(l => l.parent.remove(l));
    S.add(c);
    return c;
  }
  function remove(pid) {
    const p = peers.get(pid);
    S.remove(p.g);
    if (p.car) S.remove(p.car);
    peers.delete(pid);
  }
  const ok = (...v) => v.every(x => Number.isFinite(x) && Math.abs(x) < 5000);
  let boom = null;
  function hurt(damage, by) {
    hp -= damage;
    if (hp > 0) return;
    hp = 100;
    send({t: 'c', m: `${by} выбил игрока ${name}`});
    say(`${by} выбил тебя`, false);
    if (spawn) (drive() ? car.position : me).copy(spawn);
  }
  function receive(d) {
    if (d.id === id || typeof d.id !== 'string') return;
    const nick = String(d.n || 'Игрок').slice(0, 14);
    if (d.t === 's' && ok(d.x, d.y, d.z, d.a)) {
      let p = peers.get(d.id);
      if (!p) {
        if (peers.size >= 8) return;
        p = avatar(d.id, nick);
        p.g.position.set(d.x, d.y, d.z);
        peers.set(d.id, p);
      }
      p.to.set(d.x, d.y, d.z);
      p.yaw = d.a;
      p.driving = !!d.d;
      p.carAt = Array.isArray(d.c) && ok(...d.c) ? d.c : null;
      p.seen = performance.now();
    } else if (d.t === 'b' && ok(d.x, d.y, d.z, d.r)) {
      const at = new T.Vector3(d.x, d.y, d.z), r = Math.min(9, d.r);
      boom?.(at, r);
      const dist = at.distanceTo(me);
      if (dist < r + 1.5) hurt(Math.round(r * 22 * (1 - dist / (r + 2))), nick);
    } else if (d.t === 'h' && d.to === id && ok(d.d)) hurt(Math.min(80, d.d), nick);
    else if (d.t === 'c') say(String(d.m).slice(0, 60), false);
  }

  // ---------- Стрельба по игрокам ----------
  const inside = (x, z, p) => p.reduce((c, a, i) => {
    const b = p[(i + 1) % p.length];
    return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const DAMAGE = {'Кувалда': [35, 4], 'Пистолет': [20, 80], 'Автомат': [12, 130], 'Дробовик': [40, 35],
    'Снайперская винтовка': [80, 300], 'Миниган': [7, 110]};
  const ray = new T.Ray(), chest = new T.Vector3(), step = new T.Vector3();
  window.onShot = (gun, mag, from, dir) => {
    const stat = DAMAGE[gun];
    if (!joined || !stat) return;
    ray.set(from, dir);
    for (const [pid, p] of peers) {
      chest.copy(p.g.position).y += 1.2;
      const dist = from.distanceTo(chest);
      if (dist > stat[1] + 5 || ray.distanceToPoint(chest) > .7 || chest.clone().sub(from).dot(dir) < 0) continue;
      const near = MAP.b.filter(([h, q]) => Math.hypot(q[0][0] - p.g.position.x, q[0][1] - p.g.position.z) < dist + 80);
      let wall = false;
      for (let s = 1; s < dist - 1 && !wall; s += 1) {
        ray.at(s, step);
        wall = near.some(([h, q]) => step.y < h && inside(step.x, step.z, q));
      }
      if (wall) continue;
      send({t: 'h', to: pid, d: stat[0]});
      say('Попадание по ' + p.nick, false);
    }
  };

  // ---------- Интерфейс ----------
  const el = (tag, parent, css, text = '') => { const e = parent.appendChild(document.createElement(tag)); e.style.cssText = css; e.textContent = text; return e; };
  const open = el('button', document.body, 'position:fixed;left:540px;top:30px;width:72px;height:36px;padding:0', 'Сеть');
  const panel = el('div', document.body, 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;display:none;flex-direction:column;gap:6px;width:260px;background:#0b0f18f2;padding:12px;border-radius:16px');
  const info = el('div', document.body, 'position:fixed;left:12px;top:72px;z-index:7;pointer-events:none;text-shadow:0 0 4px #000;white-space:pre-line');
  const state = el('div', panel, '', 'Не подключено');
  const input = (value, hint) => {
    const i = el('input', panel, 'padding:9px;border-radius:8px;border:0;user-select:text;font-size:15px');
    i.value = value; i.placeholder = hint; i.maxLength = 14;
    return i;
  };
  let saved = '';
  try { saved = localStorage.getItem('nick') || ''; } catch (e) {}
  const nickInput = input(saved || 'Игрок' + Math.floor(Math.random() * 90 + 10), 'Твоё имя');
  const roomInput = input(String(Math.floor(Math.random() * 900000 + 100000)), 'Код комнаты');
  const serverButton = el('button', panel, '', 'Сервер 1');
  serverButton.onclick = () => serverButton.textContent = 'Сервер ' + ((server = 1 - server) + 1);
  const status = t => state.textContent = t;
  const log = [];
  function say(text, share) {
    if (share) send({t: 'c', m: text});
    log.push({text, until: performance.now() + 6000});
    if (log.length > 4) log.shift();
  }
  el('button', panel, 'background:#2a7', 'Играть').onclick = () => {
    const room = roomInput.value.replace(/[^a-z0-9а-яё]/gi, '').toLowerCase();
    if (!room) return status('Введи код комнаты');
    name = nickInput.value.trim() || 'Игрок';
    try { localStorage.setItem('nick', name); } catch (e) {}
    leave();
    topic = 'dskoushchyna/v1/' + room;
    spawn = me.clone();
    connect();
    panel.style.display = 'none';
  };
  function leave() {
    const socket = ws;
    ws = null;
    joined = false;
    socket?.close();
    for (const pid of [...peers.keys()]) remove(pid);
  }
  const chat = el('div', panel, 'display:flex;gap:4px;flex-wrap:wrap');
  for (const text of ['Привет!', 'Ко мне', 'Помоги', 'Отлично'])
    el('button', chat, 'flex:1', text).onclick = () => { say(name + ': ' + text, true); panel.style.display = 'none'; };
  el('button', panel, '', 'Отключиться').onclick = () => { leave(); status('Не подключено'); };
  el('button', panel, '', 'Назад').onclick = () => panel.style.display = 'none';
  open.onclick = () => panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex';

  // Взрывы отправляем друзьям
  setTimeout(() => {
    boom = window.blast;
    window.blast = (p, r) => {
      boom?.(p, r);
      send({t: 'b', x: p.x, y: p.y, z: p.z, r});
    };
  });

  const dir = new T.Vector3();
  let last = performance.now(), sendIn = 0;
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05), k = Math.min(1, dt * 12);
    last = now;
    for (const [pid, p] of peers) {
      if (now - p.seen > 8000) { remove(pid); continue; }
      const moved = Math.hypot(p.to.x - p.g.position.x, p.to.z - p.g.position.z);
      if (moved > 30) p.g.position.copy(p.to);
      else p.g.position.lerp(p.to, k);
      p.man.rotation.y += Math.atan2(Math.sin(p.yaw - p.man.rotation.y), Math.cos(p.yaw - p.man.rotation.y)) * k;
      p.walk += Math.min(8, moved * 8) * dt * 2;
      p.legs.forEach((l, i) => l.rotation.x = moved > .08 ? Math.sin(p.walk + i * Math.PI) * .7 : 0);
      p.man.visible = !p.driving;
      if (p.carAt) {
        p.car ||= copyCar();
        const [x, y, z, a] = p.carAt;
        p.car.position.lerp(dir.set(x, y, z), k);
        p.car.rotation.y += Math.atan2(Math.sin(a - p.car.rotation.y), Math.cos(a - p.car.rotation.y)) * k;
      }
      if (p.car) p.car.visible = !!p.carAt;
    }
    render();
    hp = Math.min(100, hp + dt * 3);
    info.textContent = !joined ? (ws ? state.textContent : '') :
      `Здоровье ${Math.ceil(hp)} · игроков ${peers.size + 1}\n` + log.filter(l => l.until > now).map(l => l.text).join('\n');
    if (joined && (sendIn -= dt) <= 0) {
      sendIn = .1;
      C.getWorldDirection(dir);
      const r = v => Math.round(v * 100) / 100;
      send({t: 's', x: r(me.x), y: r(me.y), z: r(me.z), a: r(Math.atan2(-dir.x, -dir.z)), d: drive() ? 1 : 0,
        c: car.visible ? [r(car.position.x), r(car.position.y), r(car.position.z), r(car.rotation.y)] : null});
    }
  };
}