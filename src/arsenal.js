// [название, пауза, магазин, перезарядка, взрыв, дальность, разброс, авто, урон, прицел, модель]
const GUNS = [
  ['M416', .085, 30, 2.1, .35, 150, .014, 1, 13, 'dot', {mag: 'curve'}],
  ['АКМ', .1, 30, 2.4, .42, 140, .022, 1, 16, 'iron', {mag: 'curve', fur: 'wood'}],
  ['SCAR-L', .095, 30, 2.2, .36, 150, .013, 1, 13, 'holo', {mag: 'straight', body: 'tan', fur: 'tan'}],
  ['M16A4', .08, 30, 2.1, .35, 170, .01, 1, 13, 'x4', {mag: 'straight', end: -.72}],
  ['FAMAS F1', .065, 25, 2.5, .32, 130, .018, 1, 12, 'iron', {bull: 1, mag: 'straight', handle: 1}],
  ['Steyr AUG A3', .085, 30, 2.4, .36, 160, .01, 1, 14, 'x4', {bull: 1, mag: 'curve', body: 'olive'}],
  ['ОЦ-14 «Гроза»', .08, 30, 2.3, .4, 110, .022, 1, 16, 'dot', {bull: 1, mag: 'curve', end: -.45}],
  ['M249 SAW', .075, 100, 4.5, .45, 160, .022, 1, 13, 'holo', {mag: 'box', bipod: 1, end: -.75}],
  ['ДП-28', .11, 47, 4, .45, 150, .02, 1, 16, 'iron', {mag: 'pan', fur: 'wood', bipod: 1, end: -.8}],
  ['MG3', .055, 75, 5, .5, 170, .028, 1, 13, 'iron', {mag: 'box', bipod: 1, end: -.82}],
  ['UMP45', .095, 25, 1.9, .28, 80, .02, 1, 14, 'holo', {mag: 'straight', end: -.4}],
  ['KRISS Vector', .055, 25, 1.8, .24, 60, .022, 1, 10, 'dot', {mag: 'straight', end: -.34}],
  ['FN P90', .065, 50, 2.6, .24, 90, .018, 1, 10, 'dot', {bull: 1, mag: 'top', end: -.36}],
  ['Uzi', .065, 32, 1.7, .22, 55, .03, 1, 9, 'iron', {mag: 'straight', end: -.32, short: 1}],
  ['Kar98k', 1.4, 5, 3.2, .8, 300, .002, 0, 75, 'x8', {fur: 'wood', end: -.95}],
  ['AWM', 1.6, 5, 3.4, 1.1, 350, .001, 0, 100, 'x8', {body: 'olive', fur: 'olive', mag: 'straight', end: -1, bipod: 1}],
  ['M24', 1.4, 5, 3.2, .85, 320, .001, 0, 80, 'x8', {body: 'tan', fur: 'tan', end: -.92}],
  ['СКС', .25, 10, 2.6, .5, 200, .006, 0, 45, 'x4', {fur: 'wood', mag: 'straight', end: -.75}],
  ['Mini-14', .17, 20, 2.5, .4, 200, .006, 0, 30, 'x4', {mag: 'straight', end: -.74}],
  ['Сайга-12', .3, 8, 2.8, .55, 45, .045, 0, 45, 'dot', {mag: 'straight', end: -.6, pellets: 4}],
  ['Desert Eagle', .35, 7, 1.6, .5, 90, .01, 0, 35, 'iron', {pistol: 1}]
];
window.gunDamage = Object.fromEntries(GUNS.map(g => [g[0], [g[8], g[5]]]));
window.gunPower = Object.fromEntries(GUNS.map(g => [g[0], Math.ceil(g[8] / 4)]));

window.moreGuns = (list, {T, model, side, tube, M}) => {
  function material(base, shine, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    draw(g);
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    map.repeat.set(2.5, 2.5);
    const m = new T.MeshPhongMaterial({map, shininess: shine, specular: 0x666a70, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .1});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const dots = (g, n, w, h, colors) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * w + 1, h); } };
  const metal = g => {
    dots(g, 5000, 30, 1, ['#0003', '#ffffff12']);
    dots(g, 90, 22, 1, ['#c8ccd066']); // потёртости
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * 500, y = Math.random() * 500;
      g.fillStyle = '#0009'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      g.strokeStyle = '#aab0b6'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#999'; g.fillRect(x - 4, y - 1, 8, 2);
    }
    g.fillStyle = '#0007'; for (let y = 60; y < 512; y += 128) g.fillRect(0, y, 512, 3);
    g.fillStyle = '#ffffff30'; for (let y = 63; y < 512; y += 128) g.fillRect(0, y, 512, 1);
  };
  const polymer = g => { dots(g, 16000, 1, 2, ['#0005', '#ffffff18']); dots(g, 40, 30, 1, ['#fff3']); };
  const fresh = new Map([
    [M.steel, material('#4b5057', 70, metal)],
    [M.black, material('#1e2024', 25, polymer)],
    [M.olive, material('#4d5535', 20, polymer)],
    [M.wood, material('#7a3f1c', 45, g => {
      for (let i = 0; i < 160; i++) {
        const y = Math.random() * 512;
        g.strokeStyle = i % 3 ? '#2c120688' : '#d2884855'; g.lineWidth = Math.random() * 3 + .5;
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + Math.random() * 30 - 15, 340, y + Math.random() * 30 - 15, 512, y); g.stroke();
      }
      dots(g, 2500, 3, 1, ['#0004']);
    })]
  ]);
  M.tan = material('#9a8259', 20, polymer);

  const bx = (z0, z1, y0, y1, w) => side([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], w);
  const cube = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const Y = {iron: .085, dot: .11, holo: .11, x4: .115, x8: .115};
  function sight(type) {
    const y = Y[type], p = [];
    if (type === 'iron') p.push([M.black, cube(.008, .035, .012, -.01, y - .018, .02)], [M.black, cube(.008, .035, .012, .01, y - .018, .02)],
      [M.black, cube(.004, .06, .006, 0, y - .03, -.3)]);
    else if (type === 'dot') p.push([M.black, new T.TorusGeometry(.03, .0045, 8, 28).translate(0, y, 0)], [M.black, cube(.018, .05, .045, 0, y - .055, 0)]);
    else if (type === 'holo') {
      for (const s of [-1, 1]) p.push([M.black, cube(.006, .052, .02, s * .031, y, 0)], [M.black, cube(.068, .006, .02, 0, y + s * .028, 0)]);
      p.push([M.black, cube(.04, .035, .075, 0, y - .047, .01)]);
    } else {
      p.push([M.black, tube(.022, .1, -.08, 0, y)], [M.black, tube(.032, -.08, -.14, 0, y)], [M.black, tube(.028, .14, .1, 0, y)]);
      p.push([M.black, cube(.016, .06, .03, 0, y - .045, .05)], [M.black, cube(.016, .06, .03, 0, y - .045, -.04)]);
    }
    return p;
  }
  function build(o, type) {
    const body = M[o.body || 'black'], fur = M[o.fur || 'black'], end = o.end ?? -.6, p = [];
    if (o.pistol) {
      p.push([M.steel, side([[-.24, 0], [.07, 0], [.07, .065], [-.2, .07], [-.24, .045]], .042)], [body, bx(-.2, .06, -.035, 0, .038)],
        [M.black, side([[0, -.03], [.065, -.03], [.11, -.17], [.05, -.18]], .04)]);
      return [...p, ...sight(type)];
    }
    const front = o.short ? -.16 : -.2;
    p.push([body, bx(front, .18, -.04, .045, .05)], [M.steel, bx(front + .04, .16, .045, .062, .026)], [M.steel, tube(.012, front, end, 0, .015)],
      [M.black, tube(.019, end + .07, end, 0, .015)]);
    if (end < -.4) p.push([fur, side([[-.4, -.038], [front, -.04], [front, .035], [-.4, .03]], .052)], [M.steel, tube(.008, front, -.45, 0, .05)]);
    for (let i = 0; i < 5; i++) p.push([M.black, cube(.058, .01, .012, 0, -.002, -.37 + i * .032)]);
    if (o.bull) p.push([body, side([[.18, -.09], [.44, -.12], [.46, .04], [.18, .045]], .056)], [M.black, side([[-.06, -.04], [-.01, -.04], [.02, -.15], [-.035, -.155]], .034)],
      [M.black, bx(-.14, -.02, -.085, -.072, .018)]);
    else p.push([fur, side([[.18, -.045], [.46, -.12], [.47, .025], [.4, .035], [.18, .035]], .04)], [M.black, bx(.46, .485, -.12, .028, .044)],
      [M.black, side([[.07, -.04], [.125, -.04], [.17, -.16], [.11, -.17]], .034)]);
    p.push([M.black, bx(-.01, .06, -.075, -.065, .01)], [M.steel, bx(.01, .022, -.065, -.04, .008)]);
    const m = o.bull ? .2 : 0;
    if (o.mag === 'curve') p.push([M.steel, side([[-.12 + m, -.04], [-.04 + m, -.04], [-.07 + m, -.13], [-.14 + m, -.22], [-.21 + m, -.19], [-.15 + m, -.11]], .03)]);
    if (o.mag === 'straight') p.push([M.steel, side([[-.11 + m, -.04], [-.045 + m, -.04], [-.07 + m, -.2], [-.135 + m, -.19]], .03)]);
    if (o.mag === 'box') p.push([M.olive, bx(-.14, .01, -.17, -.045, .12)], [M.steel, cube(.02, .03, .07, -.045, -.03, -.06)]);
    if (o.mag === 'pan') p.push([M.steel, new T.CylinderGeometry(.13, .13, .035, 28).translate(0, .088, -.08)]);
    if (o.mag === 'top') p.push([M.steel, bx(-.16, .2, .048, .072, .045)]);
    if (o.bipod) for (const s of [-1, 1]) p.push([M.steel, new T.CylinderGeometry(.006, .006, .22, 8).rotateZ(s * .45).translate(s * .05, -.09, end + .18)]);
    if (o.handle) p.push([M.black, bx(-.22, .2, .14, .16, .022)], [M.black, bx(-.22, -.19, .045, .14, .018)], [M.black, bx(.17, .2, .045, .14, .018)]);
    return [...p, ...sight(type)];
  }
  for (const [name, delay, mag, reload, r, range, spread, auto, , type, o] of GUNS) {
    const parts = build(o, type), heavy = mag <= 5;
    list.push({name, delay, mag, reload, r, range, spread, auto: !!auto, every: auto ? 3 : 1, pellets: o.pellets,
      sight: type, sightY: Y[type], muzzle: o.pistol ? -.28 : (o.end ?? -.6) - .04, scope: heavy, m: model(parts)});
  }
  // прицелы на старое оружие
  for (const [i, type] of [[1, 'iron'], [2, 'dot'], [3, 'iron'], [4, 'x8']]) {
    Object.assign(list[i], {sight: type, sightY: type === 'x8' ? .11 : Y[type]});
    if (type !== 'x8') list[i].m.add(model(sight(type)));
  }
  for (const g of list) g.m.traverse(o => { if (o.isMesh && fresh.has(o.material)) o.material = fresh.get(o.material); });
};

// ---------- Прицелы на экране ----------
let layer, reticle = '', tankOn = false, seen = 0;
function draw(type) {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none';
    document.querySelector('canvas').after(layer);
  }
  const key = type + innerWidth + 'x' + innerHeight;
  layer.style.display = type ? 'block' : 'none';
  if (!type || key === reticle) return;
  reticle = key;
  const W = layer.width = innerWidth, H = layer.height = innerHeight, g = layer.getContext('2d'), x = W / 2, y = H / 2, R = H * .43;
  const circle = r => { g.beginPath(); g.arc(x, y, r, 0, 7); };
  const line = (a, b, c, d, w = 1.5, color = '#000') => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke(); };
  if (type === 'dot' || type === 'holo') {
    g.shadowColor = '#f22'; g.shadowBlur = 8; g.fillStyle = '#ff3030';
    circle(3); g.fill();
    if (type === 'holo') { g.strokeStyle = '#ff3030'; g.lineWidth = 1.5; circle(H * .045); g.stroke(); }
    return;
  }
  if (type === 'iron') return;
  g.fillStyle = '#000';
  g.beginPath(); g.rect(0, 0, W, H); g.arc(x, y, R, 0, 7, true); g.fill();
  const lens = g.createRadialGradient(x, y, R * .6, x, y, R);
  lens.addColorStop(0, '#0000'); lens.addColorStop(1, '#000c');
  g.fillStyle = lens; circle(R); g.fill();
  g.strokeStyle = '#3a4048'; g.lineWidth = 7; circle(R + 3); g.stroke();
  if (type === 'x4') {
    line(-R, 0, -R * .2, 0, 4); line(R * .2, 0, R, 0, 4); line(0, R * .16, 0, R, 4);
    line(-14, 16, 0, 0, 3, '#e22'); line(0, 0, 14, 16, 3, '#e22');
    for (let i = 1; i < 5; i++) line(-16 + i * 2, i * R * .09 + 16, 16 - i * 2, i * R * .09 + 16);
  } else if (type === 'x8') {
    line(-R, 0, R, 0); line(0, -R, 0, R);
    for (let i = -6; i <= 6; i++) if (i) { g.fillStyle = '#000'; for (const [a, b] of [[i, 0], [0, i]]) { g.beginPath(); g.arc(x + a * R * .09, y + b * R * .09, 2.5, 0, 7); g.fill(); } }
  } else { // танковый: марки падения снаряда
    line(-R, 0, -30, 0, 2); line(30, 0, R, 0, 2);
    line(-14, 12, 0, 0, 2.5, '#6f6'); line(0, 0, 14, 12, 2.5, '#6f6');
    g.fillStyle = '#6f6'; g.font = '11px sans-serif';
    [.0073, .0145, .0218, .029].forEach((angle, i) => {
      const drop = angle / Math.tan(8 * Math.PI / 180) * H / 2;
      line(-10, drop, 10, drop, 1.5, '#6f6'); g.fillText((i + 1) * 100, x + 16, y + drop + 4);
    });
  }
}
window.sightFov = gun => ({iron: 55, dot: 48, holo: 48, x4: 18, x8: 9})[gun.sight];
window.sightOverlay = (gun, view) => {
  if (tankOn) return;
  draw(gun ? gun.sight : '');
  const cross = [...document.querySelectorAll('body>button')].find(b => b.textContent === '+');
  if (cross) cross.style.visibility = gun ? 'hidden' : '';
  if (gun && !gun.sight.startsWith('x')) {
    view.position.set(0, -gun.sightY, -.34 + view.position.z * .1 + .05);
    view.rotation.set(view.rotation.x * .2, 0, 0);
  }
};

// ---------- Прицел наводчика танка ----------
let pos, quat, offset, button;
window.tankView = (v, C) => {
  seen = performance.now();
  if (!v.turret) return;
  if (!button) {
    button = document.body.appendChild(document.createElement('button'));
    button.textContent = 'Оптика';
    button.className = 'keep';
    button.style.cssText = 'position:fixed;right:110px;bottom:190px;z-index:7';
    button.onclick = () => { tankOn = !tankOn; window.tankZoom = tankOn; draw(tankOn ? 'tank' : ''); };
    pos = new v.pos.constructor();
    offset = pos.clone();
    quat = new v.q.constructor();
  }
  button.style.display = 'block';
  if (!tankOn) return;
  v.group.updateMatrixWorld(true);
  v.gun.getWorldPosition(pos);
  v.gun.getWorldQuaternion(quat);
  C.position.copy(pos).add(offset.set(0, .2, -5).applyQuaternion(quat));
  C.quaternion.copy(quat);
  C.fov = 16;
  C.updateProjectionMatrix();
};
setInterval(() => {
  if (!button || performance.now() - seen < 300) return;
  button.style.display = 'none';
  if (tankOn) { tankOn = window.tankZoom = false; draw(''); }
}, 200);

// ---------- Попадание по чужой технике ----------
window.netHit = (p, velocity) => {
  for (const t of window.netTargets?.() || []) {
    if (t.pos.distanceTo(p) > t.size * .7) continue;
    let damage = 110;
    const q = t.kind === 'tank' && t.p.veh[0].model.group.quaternion;
    if (q) { // лоб крепче борта и кормы
      const fx = -2 * (q.x * q.z + q.w * q.y), fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
      const cos = -(velocity.x * fx + velocity.z * fz) / (Math.hypot(velocity.x, velocity.z) || 1);
      damage = cos > .6 ? 60 : cos < -.6 ? 150 : 110;
    }
    window.netSend?.({t: 'vh', to: t.p.id, k: t.kind, d: damage});
    return true;
  }
  return false;
};