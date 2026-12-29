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