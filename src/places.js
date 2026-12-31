// Пиксели твоего скриншота переводятся в метры игры
const W = ([x, y]) => [924 + (x - 1320) / .547, -441 + (y - 290) / .547];
const SPOTS = {
  school: [[1152,345],[1165,348],[1172,343],[1182,339],[570,720],[581,716],[592,709]],
  clinic: [[1234,368],[1243,367],[1249,365],[1272,357],[1276,368],[1286,384]],
  shop: [[974,205],[1035,192],[1049,188],[1035,201],[1014,354],[725,391],[706,395],[716,401],[737,405],[699,407],[712,413],[724,413],[691,422],[708,420],[701,432]]};
const LIGHTS = [[1204,357],[778,620],[1522,252],[1509,268],[1541,270]].map(W);
const ZEBRAS = [[1524,173],[1025,219],[1272,308],[1271,325],[690,472],[579,738]].map(W);
const ZONES = [
  [[83,85],[412,-10],[461,-10],[487,118],[163,335]],
  [[657,47],[757,19],[785,77],[824,78],[813,146],[856,147],[860,279],[666,280],[627,157]],
  [[924,118],[1052,40],[1186,42],[1308,243],[1280,263],[1152,60],[1055,73],[953,149]],
  [[190,556],[638,262],[765,297],[636,377],[620,364],[392,494],[519,708],[376,770],[355,745],[290,776],[185,566]]
].map(z => z.map(W));

const inside = (x, z, p) => p.reduce((c, a, i) => {
  const b = p[(i + 1) % p.length];
  return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !c : c;
}, false);
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
const polyDist = (x, z, p) => inside(x, z, p) ? 0 : Math.min(...p.map((a, i) => segDist(x, z, a, p[(i + 1) % p.length])));

// Назначаем зданиям роли (ближайшее к каждой точке)
const places = new Map();
for (const type in SPOTS) for (const spot of SPOTS[type]) {
  const [x, z] = W(spot);
  let best = null, d = 30;
  for (const b of MAP.b) {
    if (Math.abs(b[1][0][0] - x) > 150 || Math.abs(b[1][0][1] - z) > 150) continue;
    const q = polyDist(x, z, b[1]);
    if (q < d) { d = q; best = b; }
  }
  if (best && !best[3]) { best[3] = type; places.set(best, type); }
}

// ---------- Отдельные интерьеры ----------
window.placePlan = (o, box, M, {floors, fh, hd}) => {
  const local = p => { const dx = p[0] - o.x, dz = p[1] - o.z; return [dx * o.ux + dz * o.uz, -dx * o.uz + dz * o.ux]; };
  const door = o.doorAt ? local(o.doorAt) : (o.doorAt = window.doorOf?.(o.x, o.z)) ? local(o.doorAt) : [1e9, 1e9];
  const wall = o.type === 'clinic' ? M.white : M.paper[o.type === 'school' ? 1 : 0];
  const floor = o.type === 'school' ? M.floor : M.tile;
  const room = o.type === 'school' ? 8 : o.type === 'clinic' ? 6 : 1e9;
  const clear = (x, z, r) => polyDist(x, z, o.poly) === 0 && Math.hypot(x - door[0], z - door[1]) > r &&
    o.poly.every((a, i) => segDist(x, z, a, o.poly[(i + 1) % o.poly.length]) > 1);
  for (let f = 0; f < Math.min(floors, 3); f++) {
    const y = f * fh;
    const step = o.w * o.d > 1500 ? 4 : 2;
    for (let x = -o.w / 2 + step / 2; x < o.w / 2; x += step)
      for (let z = -hd + step / 2; z < hd; z += step) box(floor, x, y + .02, z, step, .12, step, 'floor');
    o.poly.forEach((a, j) => {
      const b = o.poly[(j + 1) % o.poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 1) return;
      let nx = -dz / l, nz = dx / l;
      if (!inside(a[0] + dx / 2 + nx * .3, a[1] + dz / 2 + nz * .3, o.poly)) { nx = -nx; nz = -nz; }
      const n = Math.ceil(l / 1.6), s = l / n, angle = Math.atan2(-dz, dx);
      for (let k = 0; k < n; k++) {
        const x = a[0] + dx * (k + .5) / n, z = a[1] + dz * (k + .5) / n;
        if (!f && Math.hypot(x - door[0], z - door[1]) < 1.7) continue;
        const at = (m, off, h, w, ht) => box(m, x + nx * off, y + h, z + nz * off, w, ht, .03, 'skin', 'box', angle);
        at(wall, .08, fh / 2, s, fh);
        if (k % 2) { at(M.white, .11, 1.6, 1.25, 1.45); at(M.sky, .14, 1.6, 1.1, 1.3); at(M.white, .17, 1.6, .06, 1.3); }
      }
    });
    const item = (m, x, h, z, w, t, d, kind = 'deco', g = 'box') => box(m, x, y + h, z, w, t, d, kind, g);
    for (let x = -o.w / 2 + 2; x < o.w / 2 - 1; x += 4) if (clear(x, 0, 2)) {
      item(M.metal, x, fh - .2, 0, .05, .3, .05); item(M.lamp, x, fh - .38, 0, 1.3, .08, .3);
    }
    if (o.type === 'shop') {
      if (f) break;
      for (let z = -hd + 2; z < hd - 1.5; z += 3) for (let x = -o.w / 2 + 2; x < o.w / 2 - 1.5; x += 2.2) if (clear(x, z, 4)) {
        item(M.metal, x, .9, z, 2, 1.8, .1, '');
        for (let s = 0; s < 4; s++) {
          item(M.white, x, .25 + s * .45, z, 2, .05, .7);
          for (let k = 0; k < 6; k++) for (const side of [-.22, .22])
            item([M.cloth[0], M.cloth[1], M.cloth[2], M.lamp, M.rug, M.oak][(k + s + (side > 0 ? 3 : 0)) % 6],
              x - .8 + k * .32, .42 + s * .45, z + side, .2, .26, .2, 'deco', k % 2 ? 'cyl' : 'box');
        }
      }
      const cx = door[0] + 2.4, cz = door[1] * .7;
      if (clear(cx, cz, 1.5)) {
        item(M.oak, cx, .5, cz, 1.8, 1, .7, ''); item(M.black, cx + .4, 1.2, cz, .4, .35, .1); item(M.metal, cx - .3, 1.06, cz, .5, .1, .35);
      }
      continue;
    }
    // коридор и кабинеты
    for (let x0 = -o.w / 2; x0 < o.w / 2 - 2; x0 += room) {
      const cx = x0 + room / 2;
      if (x0 > -o.w / 2) for (let z = -hd + .5; z < hd - .5; z += 1) {
        if (Math.abs(z - (hd - 1.8)) > .9 && Math.hypot(x0 - door[0], z - door[1]) > 2) {
          box(wall, x0, y + 1.1, z, .14, 2.2, 1);
          box(wall, x0, y + (fh + 2.2) / 2, z, .14, fh - 2.2, 1);
        }
      }
      if (o.type === 'school') {
        if (clear(x0 + .3, -1, 1)) { item(M.wood, x0 + .12, 1.6, -1, .08, 1.3, 3.2); item(M.cloth[1], x0 + .18, 1.6, -1, .04, 1.15, 3); }
        if (clear(x0 + 1.4, -1, 2)) { item(M.oak, x0 + 1.4, .78, -1, .7, .07, 1.5, ''); item(M.wood, x0 + 1.4, .38, -1, .6, .76, 1.3); }
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          const x = x0 + 3 + r * 1.6, z = -hd + 1.4 + c * 1.8;
          if (z > hd - 2.6 || !clear(x, z, 2)) continue;
          item(M.oak, x, .72, z, .6, .05, 1.2, '');
          for (const s of [-.5, .5]) item(M.metal, x, .36, z + s, .5, .72, .05);
          item(M.cloth[2], x + .55, .45, z, .4, .06, .9); item(M.cloth[2], x + .73, .75, z, .05, .55, .9);
          item(M.white, x, .76, z - .2, .25, .02, .18);
        }
      } else {
        const z = -hd + 1.2;
        if (clear(cx - 1.5, z, 2)) { item(M.white, cx - 1.5, .55, z, 2, .2, .75, ''); item(M.cloth[2], cx - 1.5, .68, z, 1.9, .07, .7); item(M.metal, cx - 1.5, .24, z, 1.7, .48, .5); }
        if (clear(cx + 1.3, z, 2)) {
          item(M.white, cx + 1.3, 1, z - .3, 1, 2, .45, '');
          item(M.rug, cx + 1.3, 1.55, z - .06, .4, .12, .02); item(M.rug, cx + 1.3, 1.55, z - .06, .12, .4, .02);
        }
        if (clear(cx, .2, 2)) { item(M.oak, cx, .75, .2, 1.4, .06, .7, ''); item(M.black, cx + .2, 1.05, .1, .55, .38, .05); item(M.white, cx - .5, .45, -.4, .45, .9, .45); }
      }
      for (let k = -2; k <= 2; k++) { // скамейки в коридоре
        const x = cx + k * .55, z = hd - .8;
        if (!clear(x, z, 2.5) || o.type !== 'clinic') continue;
        item(M.cloth[2], x, .45, z, .48, .08, .48); item(M.cloth[2], x, .8, z + .22, .48, .55, .06); item(M.metal, x, .22, z, .06, .44, .4);
      }
    }
  }
};

export function setup({T, S, C, comp, grid}) {
  const ground = (x, z) => window.G ? window.G(x, z) : 0;
  const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  function canvasMat(w, h, draw, more = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new T.MeshLambertMaterial({map, side: T.DoubleSide, ...more});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const mesh = (geo, m, x, y, z, angle = 0) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.y = angle;
    S.add(o);
    return o;
  };

  // ---------- Входы и вывески ----------
  const roads = MAP.r.flatMap(([w, p]) => p.slice(1).map((b, i) => ({w, a: p[i], b})));
  const near = (x, z, r) => roads.filter(s => Math.abs(s.a[0] - x) < r + 300 && segDist(x, z, s.a, s.b) < r);
  const doorMat = new T.MeshBasicMaterial({color: 0x14120f}), leaf = new T.MeshLambertMaterial({color: 0x6e3b24}), roof = new T.MeshLambertMaterial({color: 0x8d8a84});
  const TITLES = {school: ['ШКОЛА', '#1d6fb8'], clinic: ['ПОЛИКЛИНИКА', '#b22'], shop: ['МАГАЗИН', '#2a7d46']};
  const signs = {};
  for (const type in TITLES) signs[type] = canvasMat(512, 128, g => {
    g.fillStyle = TITLES[type][1]; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112);
    g.font = 'bold 62px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(TITLES[type][0], 256, 68);
  }, {emissive: 0x333333});
  const doors = [], icons = [], solid = [];
  for (const [house, type] of places) {
    const [h, p] = house;
    let best = null;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 2.5) return;
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      const d = Math.min(200, ...near(x, z, 200).map(s => segDist(x, z, s.a, s.b)));
      if (!best || d < best.d) best = {d, x, z, l, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l};
    });
    if (!best) continue;
    let nx = -best.tz, nz = best.tx;
    if (inside(best.x + nx * .3, best.z + nz * .3, p)) { nx = -nx; nz = -nz; }
    const {x, z, tx, tz} = best, angle = Math.atan2(nx, nz), y = ground(x, z);
    const at = (along, out) => [x + tx * along + nx * out, z + tz * along + nz * out];
    const put = (geo, m, along, up, out, turn = 0) => { const q = at(along, out); mesh(geo, m, q[0], y + up, q[1], angle + turn); };
    put(new T.PlaneGeometry(1.8, 2.4), doorMat, 0, 1.2, .3);
    for (const s of [-1, 1]) put(new T.BoxGeometry(.08, 2.4, .9), leaf, s * .95, 1.2, .75, s * .3);
    put(new T.BoxGeometry(2.8, .14, 1.4), roof, 0, 2.6, .9);
    put(new T.PlaneGeometry(Math.min(5, best.l), 1.1), signs[type], 0, Math.max(3.3, Math.min(h - .7, 3.5)), .55);
    doors.push([x, z]);
    icons.push({type, x: p.reduce((s, q) => s + q[0], 0) / p.length, z: p.reduce((s, q) => s + q[1], 0) / p.length});
  }
  window.doorOf = (x, z) => doors.find(d => Math.hypot(d[0] - x, d[1] - z) < 90 &&
    [...places.keys()].some(([, p]) => inside(x, z, p) && polyDist(d[0], d[1], p) < 1));

  // ---------- Значки на карте ----------
  window.mapIcons = b => {
    const shown = [];
    for (const {type, x, z} of icons) {
      if (shown.some(s => s.type === type && Math.hypot(s.x - x, s.z - z) < 70)) continue;
      shown.push({type, x, z});
      b.save(); b.translate(x, z);
      b.fillStyle = '#fff'; b.strokeStyle = TITLES[type][1]; b.lineWidth = 4;
      b.beginPath(); b.arc(0, 0, 19, 0, 7); b.fill(); b.stroke();
      b.fillStyle = TITLES[type][1];
      if (type === 'clinic') { b.fillRect(-4, -12, 8, 24); b.fillRect(-12, -4, 24, 8); }
      else if (type === 'school') {
        b.beginPath(); b.moveTo(0, -7); b.lineTo(-13, -11); b.lineTo(-13, 8); b.lineTo(0, 12); b.lineTo(13, 8); b.lineTo(13, -11); b.closePath(); b.fill();
        b.strokeStyle = '#fff'; b.lineWidth = 2; b.beginPath(); b.moveTo(0, -7); b.lineTo(0, 12); b.stroke();
      } else {
        b.beginPath(); b.moveTo(-13, -2); b.lineTo(13, -2); b.lineTo(8, 11); b.lineTo(-8, 11); b.closePath(); b.fill();
        b.beginPath(); b.arc(0, -2, 8, Math.PI, 0); b.stroke();
      }
      b.restore();
    }
  };

  // ---------- Переходы и светофоры ----------
  const stripe = new T.MeshLambertMaterial({color: 0xf2f2ec, polygonOffset: true, polygonOffsetFactor: -8});
  const stripeGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lamps = [0, 1, 2].map(() => new T.MeshBasicMaterial({color: 0x222222}));
  const pole = new T.MeshLambertMaterial({color: 0x333840});
  const pedestrian = canvasMat(128, 128, g => {
    g.fillStyle = '#1667c4'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.lineTo(116, 108); g.lineTo(12, 108); g.fill();
    g.strokeStyle = g.fillStyle = '#111'; g.lineWidth = 7; g.beginPath(); g.arc(68, 48, 7, 0, 7); g.fill();
    g.beginPath(); g.moveTo(66, 58); g.lineTo(60, 78); g.lineTo(46, 98); g.moveTo(60, 78); g.lineTo(78, 98); g.moveTo(50, 72); g.lineTo(80, 70); g.stroke();
  });
  function crossing(point, lights) {
    const found = near(point[0], point[1], 30).filter(s => s.w >= 4).sort((a, b) => segDist(...point, a.a, a.b) - segDist(...point, b.a, b.b));
    if (!found.length) return;
    const first = segDist(...point, found[0].a, found[0].b), used = [];
    for (const s of found) {
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l;
      const t = Math.max(0, Math.min(l, (point[0] - s.a[0]) * tx + (point[1] - s.a[1]) * tz));
      const x = s.a[0] + tx * t, z = s.a[1] + tz * t;
      if (Math.hypot(x - point[0], z - point[1]) > first + 14 || used.some(u => Math.hypot(u[0] - x, u[1] - z) < 5)) continue;
      used.push([x, z]);
      const angle = Math.atan2(tx, tz), y = ground(x, z);
      for (let off = -s.w / 2 + .6; off < s.w / 2; off += 1.1) mesh(stripeGeo, stripe, x - tz * off, y + .125, z + tx * off, angle).scale.set(.55, 1, 4);
      for (const side of [-1, 1]) {
        const off = side * (s.w / 2 + .8), px = x - tz * off + tx * side * 2.4, pz = z + tx * off + tz * side * 2.4;
        const face = side > 0 ? angle + Math.PI : angle;
        mesh(new T.CylinderGeometry(.07, .09, 3.4, 8), pole, px, y + 1.7, pz);
        mesh(new T.PlaneGeometry(.75, .75), pedestrian, px, y + 2.5, pz, face);
        if (!lights) continue;
        mesh(new T.BoxGeometry(.4, 1.05, .3), pole, px, y + 3.7, pz, angle);
        for (let k = 0; k < 3; k++) for (const front of [-.17, .17])
          mesh(new T.SphereGeometry(.11, 10, 8), lamps[k], px + tx * front, y + 4.02 - k * .32, pz + tz * front);
      }
    }
  }
  LIGHTS.forEach(p => crossing(p, true));
  ZEBRAS.forEach(p => crossing(p, false));

  // ---------- Заборы частного сектора ----------
  const fence = draw => canvasMat(128, 96, draw, {alphaTest: .5});
  const fill = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const picket = color => fence(g => {
    fill(g, '#5a3c22', 0, 30, 128, 7); fill(g, '#5a3c22', 0, 72, 128, 7);
    for (let x = 3; x < 128; x += 16) { fill(g, color, x, 14, 10, 80); g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 5, 3); g.lineTo(x + 10, 14); g.fill(); }
  });
  const sheet = (color, light) => fence(g => {
    fill(g, color, 0, 6, 128, 90);
    for (let x = 0; x < 128; x += 12) { fill(g, light, x, 6, 4, 90); fill(g, '#0004', x + 8, 6, 3, 90); }
    fill(g, '#444', 0, 3, 128, 5);
  });
  const styles = [picket('#8b5e34'), picket('#3f7a4a'), picket('#e8e4d8'), sheet('#2f5a3c', '#4d8a62'), sheet('#6b3226', '#94503f'), sheet('#3d5670', '#5d7d9c'),
    fence(g => { // рабица
      g.strokeStyle = '#8a9096'; g.lineWidth = 2;
      for (let x = -96; x < 224; x += 14) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 88, 96); g.moveTo(x + 88, 8); g.lineTo(x, 96); g.stroke(); }
      fill(g, '#666', 0, 4, 128, 5); fill(g, '#555', 0, 0, 6, 96);
    }),
    fence(g => { // кирпичные столбы и решётка
      for (let x = 24; x < 122; x += 11) fill(g, '#1c1e22', x, 18, 4, 62);
      fill(g, '#1c1e22', 14, 28, 114, 4); fill(g, '#9a4a36', 14, 80, 114, 16); fill(g, '#9a4a36', 0, 6, 18, 90);
      for (let y = 14; y < 96; y += 12) fill(g, '#d8c8b8', 0, y, 18, 2);
      fill(g, '#555', 0, 0, 22, 8);
    }),
    fence(g => { for (let y = 12; y < 92; y += 16) { fill(g, '#a87040', 0, y, 128, 11); fill(g, '#0003', 0, y + 8, 128, 3); } fill(g, '#4a2e1a', 0, 6, 8, 90); })];
  const geo = new T.PlaneGeometry(1, 1.6).translate(0, .8, 0);
  const lots = [], chunks = new Map(), homes = MAP.b;
  const inLot = (x, z) => lots.some(l => {
    if (Math.abs(l.x - x) > 40 || Math.abs(l.z - z) > 40) return false;
    return Math.abs((x - l.x) * l.ux + (z - l.z) * l.uz) < l.w - .4 && Math.abs(-(x - l.x) * l.uz + (z - l.z) * l.ux) < l.d - .4;
  });
  for (const zone of ZONES) for (let n = 0; n < homes.length; n++) {
    const [, p, , type] = homes[n];
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    if (type || !inside(cx, cz, zone)) continue;
    let area = 0, long = 0, ux = 1, uz = 0;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      area += (a[0] * b[1] - b[0] * a[1]) / 2;
      if (l > long) { long = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; }
    });
    if (Math.abs(area) > 300) continue;
    const margin = 3 + hash(n, 1) * 2;
    const w = Math.max(...p.map(q => Math.abs((q[0] - cx) * ux + (q[1] - cz) * uz))) + margin;
    const d = Math.max(...p.map(q => Math.abs(-(q[0] - cx) * uz + (q[1] - cz) * ux))) + margin;
    const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [cx + a * ux - b * uz, cz + a * uz + b * ux]);
    const local = near(cx, cz, w + d + 14);
    const others = homes.filter(o => Math.abs(o[1][0][0] - cx) < 50 && Math.abs(o[1][0][1] - cz) < 50);
    const style = Math.floor(hash(n, 2) * styles.length);
    const gate = corners.map((a, i) => [Math.min(99, ...local.map(s => segDist((a[0] + corners[(i + 1) % 4][0]) / 2, (a[1] + corners[(i + 1) % 4][1]) / 2, s.a, s.b))), i]).sort((a, b) => a[0] - b[0])[0][1];
    corners.forEach((a, side) => {
      const b = corners[(side + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), count = Math.ceil(l / 2.4);
      for (let k = 0; k < count; k++) {
        if (side === gate && k === count >> 1) continue;
        const u = [a[0] + (b[0] - a[0]) * k / count, a[1] + (b[1] - a[1]) * k / count];
        const v = [a[0] + (b[0] - a[0]) * (k + 1) / count, a[1] + (b[1] - a[1]) * (k + 1) / count];
        const x = (u[0] + v[0]) / 2, z = (u[1] + v[1]) / 2;
        if (local.some(s => segDist(x, z, s.a, s.b) < s.w / 2 + 1) || others.some(o => polyDist(x, z, o[1]) < .5) || inLot(x, z)) continue;
        const key = style + ':' + Math.floor(x / 160) + ':' + Math.floor(z / 160);
        if (!chunks.has(key)) chunks.set(key, {style, x, z, list: []});
        chunks.get(key).list.push({x, z, len: l / count, angle: Math.atan2(-(v[1] - u[1]), v[0] - u[0])});
        u.h = v.h = 1.6; // можно перепрыгнуть
        const cell = Math.floor(x / 20) + ',' + Math.floor(z / 20);
        if (!grid.has(cell)) grid.set(cell, []);
        grid.get(cell).push([u, v]);
        solid.push({x, z});
      }
    });
    lots.push({x: cx, z: cz, ux, uz, w, d});
  }
  for (const c of chunks.values()) {
    c.mesh = new T.InstancedMesh(geo, styles[c.style], c.list.length);
    c.list.forEach((f, i) => c.mesh.setMatrixAt(i, M4.compose(P.set(f.x, ground(f.x, f.z), f.z), Q.setFromAxisAngle(Y, f.angle), Z.set(f.len, 1, 1))));
    c.mesh.computeBoundingSphere();
    S.add(c.mesh);
  }

  // проход в двери и разрушение заборов
  setTimeout(() => {
    const holed = window.holed, blast = window.blast;
    window.holed = (x, z, feet) => (feet < .6 && doors.some(d => Math.hypot(d[0] - x, d[1] - z) < 1.1)) || holed?.(x, z, feet);
    window.blast = (at, r) => {
      blast?.(at, r);
      if (at.y > 4) return;
      for (const c of chunks.values()) c.list.forEach((f, i) => {
        if (f.gone || Math.hypot(f.x - at.x, f.z - at.z) > r + .5) return;
        f.gone = true;
        c.mesh.setMatrixAt(i, M4.makeScale(0, 0, 0));
        c.mesh.instanceMatrix.needsUpdate = true;
        const key = Math.floor(f.x / 20) + ',' + Math.floor(f.z / 20);
        if (grid.has(key)) grid.set(key, grid.get(key).filter(([a, b]) => Math.hypot((a[0] + b[0]) / 2 - f.x, (a[1] + b[1]) / 2 - f.z) > 1.3));
      });
    };
  });
  let frame = 0;
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (frame++ % 30 === 0) {
      for (const c of chunks.values()) c.mesh.visible = Math.hypot(c.x - C.position.x, c.z - C.position.z) < 280;
      const t = performance.now() / 1000 % 14, phase = t < 6 ? 0 : t < 7.5 || t > 13 ? 1 : 2;
      lamps.forEach((m, i) => m.color.set(i === phase ? [0xff2222, 0xffcc22, 0x22ff55][i] : 0x222222));
    }
    render();
  };
}