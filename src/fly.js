export function fly({C, comp, me, drive}) {
  MAP.b.forEach(([h, p]) => p.forEach(q => q.h = h));
  const inside = (x, z, p) => p.reduce((c, a, i) => {
    const q = p[(i + 1) % p.length];
    return (a[1] > z) !== (q[1] > z) && x < (q[0] - a[0]) * (z - a[1]) / (q[1] - a[1]) + a[0] ? !c : c;
  }, false);
  const boxes = MAP.b.map(([h, p]) => ({h, p, x: p[0][0], z: p[0][1]}));
  let alt = 0, vy = 0, flying = false, up = 0, last = performance.now(), px = me.x, pz = me.z;
  const button = (text, css, down, release) => {
    const b = document.body.appendChild(document.createElement('button'));
    b.textContent = text;
    b.style.cssText = 'position:fixed;touch-action:none;' + css;
    b.onpointerdown = down;
    b.onpointerup = b.onpointercancel = b.onpointerleave = release || null;
  };
  button('Прыжок', 'right:185px;bottom:120px', () => { if (!flying && vy === 0) vy = 6; });
  button('Полёт', 'right:290px;bottom:30px', () => { flying = !flying; vy = 0; });
  button('▲', 'right:12px;bottom:210px', () => up = 1, () => up = 0);
  button('▼', 'right:12px;bottom:150px', () => up = -1, () => up = 0);

  // ===== Управление дронами =====
  let mode = 'real';
  try { mode = localStorage.getItem('drone') || 'real'; } catch (e) {}
  const solidAt = p => boxes.some(b => p.y < b.h && Math.abs(b.x - p.x) < 150 && Math.abs(b.z - p.z) < 150 && inside(p.x, p.z, b.p));

  function arcade(d) {
    if (d.arcade) return;
    d.arcade = true;
    const original = d.update;
    const refill = () => d.battery = d.boom ? 0 : d.max || 240;
    if (d.speed) { // разведчик и бомбардировщик: быстрее и не разбиваются о стены
      d.speed *= 1.6;
      d.climb *= 1.5;
      d.response = 6;
      d.turn = 2;
      d.update = function (dt, s, floor) {
        const x = this.pos.x, z = this.pos.z;
        original.call(this, dt, s, floor);
        if (solidAt(this.pos)) { this.pos.x = x; this.pos.z = z; this.pos.y += 8 * dt; }
        if (this.pos.y < floor + this.rest) this.pos.y = floor + this.rest;
        refill();
      };
      return;
    }
    // камикадзе: зависают сами, летят туда, куда отклонён правый стик
    d.spring = true;
    d.camTilt = -.25;
    d.buttons = [...(d.buttons || []), ['ВЗРЫВ', () => d.boom = true]];
    if (d.lock) {
      const lock = d.lock;
      d.lock = function () {
        const level = this.quat.clone();
        this.quat.multiply(level.clone().set(Math.sin(-.2), 0, 0, Math.cos(-.2)));
        lock.call(this);
        this.quat.copy(level);
      };
    }
    d.update = function (dt, s, floor) {
      refill();
      if (this.target) return original.call(this, dt, s, floor);
      this.ay ??= Math.atan2(2 * (this.quat.w * this.quat.y + this.quat.x * this.quat.z),
        1 - 2 * (this.quat.y * this.quat.y + this.quat.x * this.quat.x));
      this.ay -= s.yaw * 2 * dt;
      if (s.throttle > .02) this.moved = true;
      const sin = Math.sin(this.ay), cos = Math.cos(this.ay), v = this.cruise ? 30 : 20, k = Math.min(1, dt * 5);
      this.vel.x += ((-sin * s.pitch + cos * s.roll) * v - this.vel.x) * k;
      this.vel.z += ((-cos * s.pitch - sin * s.roll) * v - this.vel.z) * k;
      this.vel.y += ((this.moved ? (s.throttle * 2 - 1) * 8 : 0) - this.vel.y) * k;
      this.pos.addScaledVector(this.vel, dt);
      const dive = this.moved && s.throttle < .15; // газ до упора вниз - удар в землю
      if (!(dive && this.airborne) && this.pos.y < floor + this.rest) {
        this.pos.y = floor + this.rest;
        this.vel.y = Math.max(0, this.vel.y);
      }
      if (this.pos.y > floor + 1) this.airborne = true;
      this.quat.set(0, Math.sin(this.ay / 2), 0, Math.cos(this.ay / 2));
      this.spin(.7, dt);
    };
  }

  // Во время полёта убираем лишние кнопки
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = `body.drone>button:not(.top), body.drone #ui>button:not(.top), body.drone #joy {display:none!important}
    body.drone .top {z-index:6!important}`;
  const find = text => [...document.querySelectorAll('button')].find(b => b.textContent === text);
  setTimeout(() => {
    const show = window.droneButtons;
    window.droneButtons = d => {
      document.body.classList.toggle('drone', !!d);
      if (d && mode === 'arcade') arcade(d);
      show?.(d);
      for (const c of document.querySelectorAll('body>canvas'))
        if (c.style.right === '10px') c.style.zIndex = d ? 6 : '';
      if (!d) return;
      const night = find('Ночное зрение'), exit = find('Выход');
      if (night) { night.style.top = '140px'; night.style.right = '10px'; }
      if (exit) {
        exit.style.top = '78px';
        const info = exit.parentElement.querySelector('div');
        info.style.top = '82px';
      }
      const bar = find('ВЗРЫВ')?.parentElement || find('Зум')?.parentElement || find('СБРОС')?.parentElement || find('АТАКА')?.parentElement;
      if (bar) bar.style.top = '188px';
    };
    // переключатель в меню графики
    const apply = find('Применить');
    if (!apply) return;
    const row = apply.parentElement, toggle = document.createElement('button');
    const label = () => toggle.textContent = 'Дроны: ' + (mode === 'arcade' ? 'аркада' : 'реалистично');
    toggle.style.cssText = 'width:100%;margin-top:8px';
    toggle.onclick = () => {
      mode = mode === 'arcade' ? 'real' : 'arcade';
      try { localStorage.setItem('drone', mode); } catch (e) {}
      label();
    };
    label();
    row.parentElement.insertBefore(toggle, row);
  });

  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
    last = now;
    if (drive()) { alt = vy = 0; flying = false; }
    else {
      let floor = 0;
      for (const b of boxes)
        if (alt >= b.h - .5 && Math.abs(b.x - me.x) < 150 && Math.abs(b.z - me.z) < 150 && inside(me.x, me.z, b.p))
          floor = Math.max(floor, b.h);
      if (flying) {
        alt = Math.min(150, Math.max(floor, alt + up * 12 * dt));
        const dx = me.x - px, dz = me.z - pz; // в полёте быстрее
        if (Math.hypot(dx, dz) < 1) { me.x += dx * 2; me.z += dz * 2; C.position.x += dx * 2; C.position.z += dz * 2; }
      } else if (alt > floor || vy > 0) {
        vy -= 16 * dt;
        alt += vy * dt;
        if (alt <= floor) { alt = floor; vy = 0; }
      } else vy = 0;
      me.y += alt;
      C.position.y += alt;
    }
    me.alt = alt;
    px = me.x; pz = me.z;
    render();
  };
}