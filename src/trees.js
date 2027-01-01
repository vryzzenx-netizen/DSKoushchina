import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function trees({T, S, C, comp, trunk, crown}) {
  let seed = 7;
  const rnd = (a = 1, b = 0) => b + (seed = (seed * 16807) % 2147483647) / 2147483647 * a;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Y = V(0, 1, 0);

  // ---------- Текстуры ----------
  function material(w, h, draw, cutout = true) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    const m = new T.MeshLambertMaterial({map, side: T.DoubleSide, alphaTest: cutout ? .35 : 0,
      emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .1});
    m.userData = {photo: true, hd: true};
    // обе стороны листа освещаются одинаково
    m.onBeforeCompile = s => s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    return m;
  }
  const line = (g, x, y, x2, y2, color, width) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
  };
  const green = () => `hsl(${rnd(30, 130)},${rnd(20, 30)}%,${rnd(16, 13)}%)`;
  const snow = (g, x, y, r) => {
    g.fillStyle = `rgba(238,244,252,${rnd(.3, .7)})`;
    g.beginPath(); g.ellipse(x, y, r, r * .5, rnd(.6, -.3), 0, 7); g.fill();
  };
  function needles(g, x, y, x2, y2, len) { // побег с иголками
    const a = Math.atan2(y2 - y, x2 - x), d = Math.hypot(x2 - x, y2 - y);
    line(g, x, y, x2, y2, '#3a2a1c', 2.5);
    for (let s = 0; s < d; s += 3) for (const side of [-1, 1]) {
      const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s, b = a + side * rnd(.5, .7), l = len * (1 - s / d * .4);
      line(g, px, py, px + Math.cos(b) * l, py + Math.sin(b) * l, green(), 2);
    }
  }
  const spruceBranch = material(512, 256, g => {
    for (let i = 0; i < 15; i++) {
      const x = 15 + i * 31, reach = 118 * (1 - i / 19);
      for (const s of [-1, 1]) needles(g, x, 128, x + reach * .75, 128 + s * reach, 17);
    }
    needles(g, 0, 128, 505, 128, 22);
    for (let i = 0; i < 70; i++) snow(g, rnd(430, 10), 128 + rnd(70, -35), rnd(13, 4));
  });
  const pineTuft = material(256, 256, g => {
    for (let i = 0; i < 70; i++) {
      const a = rnd(6.3), r = rnd(80), x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * .7;
      for (let k = 0; k < 16; k++) { const b = rnd(6.3); line(g, x, y, x + Math.cos(b) * rnd(30, 14), y + Math.sin(b) * rnd(30, 14), green(), 1.6); }
    }
    for (let i = 0; i < 30; i++) snow(g, rnd(170, 43), rnd(70, 55), rnd(15, 5));
  });
  function sprout(g, x, y, a, len, width, color) {
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    line(g, x, y, x2, y2, color, width);
    if (width > 2 && rnd() < .5) snow(g, (x + x2) / 2, (y + y2) / 2 - 2, len * .2);
    if (len > 12) for (let i = 0; i < 3; i++) sprout(g, x + (x2 - x) * rnd(.6, .4), y + (y2 - y) * rnd(.6, .4), a + rnd(1.8, -.9), len * rnd(.2, .55), width * .65, color);
  }
  const twigs = color => material(256, 256, g => {
    for (let i = 0; i < 5; i++) sprout(g, 128, 250, -1.57 + rnd(1.8, -.9), rnd(50, 80), 4, color);
  });
  const birchTwigs = twigs('#4a2e28'), oakTwigs = twigs('#33271e');
  const bark = (base, marks) => material(128, 512, g => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 512);
    marks(g);
  }, false);
  const brown = bark('#4a372a', g => { for (let i = 0; i < 700; i++) { const x = rnd(128), y = rnd(512); line(g, x, y, x + rnd(4, -2), y + rnd(30, 8), rnd() < .5 ? '#22170f' : '#6d5440', rnd(3, 1)); } });
  const orange = bark('#8a5330', g => { for (let i = 0; i < 400; i++) { const x = rnd(128), y = rnd(512); line(g, x, y, x + rnd(14, -7), y + rnd(8), rnd() < .5 ? '#4a2a18' : '#b9794a', rnd(5, 2)); } });
  const white = bark('#dcd9d0', g => {
    for (let i = 0; i < 260; i++) { const x = rnd(128), y = rnd(512); line(g, x, y, x + rnd(22, 3), y + rnd(2, -1), '#2a2a28', rnd(4, 1)); }
    for (let i = 0; i < 14; i++) { g.fillStyle = '#1d1d1bcc'; g.beginPath(); g.ellipse(rnd(128), rnd(512), rnd(16, 6), rnd(28, 8), 0, 0, 7); g.fill(); }
  });

  // ---------- Геометрия ----------
  function normals(geo, y = 1) { // свет сверху и слегка наружу
    const p = geo.attributes.position, n = geo.attributes.normal, v = V();
    for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * .35, y, p.getZ(i) * .35).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return geo;
  }
  function builder() {
    const sets = new Map();
    return {
      add(m, geo) { if (!sets.has(m)) sets.set(m, []); sets.get(m).push(geo); },
      done() { return [...sets].map(([m, list]) => [mergeGeometries(list), m]); }
    };
  }
  function wood(b, m, from, dir, len, r0, r1, sides = 6) {
    const geo = new T.CylinderGeometry(r1, r0, len, sides, 1, true).translate(0, len / 2, 0);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, dir)).translate(from.x, from.y, from.z);
    b.add(m, geo);
  }
  function card(b, m, at, w, h, turn, tilt = 0) {
    b.add(m, normals(new T.PlaneGeometry(w, h).rotateX(tilt).rotateY(turn).translate(at.x, at.y, at.z)));
  }
  function spruce(height, radius) {
    const b = builder();
    wood(b, brown, V(), Y, height, .24, .02);
    const tiers = 13;
    for (let t = 0; t < tiers; t++) {
      const k = t / tiers, y = 1 + k * (height - 1.4), len = radius * (1 - k) + .45, count = t > 9 ? 5 : 7;
      for (let i = 0; i < count; i++) {
        const geo = new T.PlaneGeometry(len, len * .62, 3, 1).rotateX(-Math.PI / 2).translate(len / 2, 0, 0);
        const p = geo.attributes.position;
        for (let j = 0; j < p.count; j++) { const u = p.getX(j) / len; p.setY(j, len * (.16 * u - .42 * u * u) - Math.abs(p.getZ(j)) * .25); }
        geo.rotateY(i / count * 6.283 + t * .9 + rnd(.4)).translate(0, y + rnd(.25, -.12), 0);
        b.add(spruceBranch, normals(geo));
      }
    }
    for (const a of [0, 1.57]) card(b, spruceBranch, V(0, height - .2, 0), 1.3, .6, a, 0);
    for (const a of [0, 1.05, 2.1]) b.add(spruceBranch, normals(new T.PlaneGeometry(1.5, .8).rotateZ(1.57).rotateY(a).translate(0, height - .4, 0)));
    return b.done();
  }
  function pine() {
    const b = builder();
    wood(b, brown, V(), Y, 4, .26, .2);
    wood(b, orange, V(0, 4, 0), Y, 5, .2, .06);
    for (let i = 0; i < 14; i++) {
      const y = 5 + i * .29, a = i * 2.4, len = 2.4 - i * .11, dir = V(Math.cos(a), rnd(.4, .1), Math.sin(a)).normalize();
      wood(b, orange, V(0, y, 0), dir, len, .07, .025, 4);
      const end = V(0, y, 0).addScaledVector(dir, len);
      for (const turn of [0, 1.05, 2.1]) card(b, pineTuft, end, 1.9, 1.3, a + turn);
      card(b, pineTuft, end, 1.9, 1.9, a, -1.57);
    }
    for (const turn of [0, 1.57]) card(b, pineTuft, V(0, 9.1, 0), 1.6, 1.5, turn);
    return b.done();
  }
  function limb(b, m, leaves, from, dir, len, r, depth) {
    wood(b, m, from, dir, len, r, r * .6, depth > 1 ? 6 : 4);
    if (!depth) {
      const end = from.clone().addScaledVector(dir, len);
      for (const turn of [0, 1.57]) card(b, leaves, end, len * 1.7, len * 1.9, turn + rnd(1));
      return;
    }
    for (let i = 0; i < 3; i++) {
      const start = from.clone().addScaledVector(dir, len * rnd(.5, .45));
      const a = i * 2.1 + rnd(1.5);
      const next = dir.clone().add(V(Math.cos(a), rnd(.7, -.1), Math.sin(a))).normalize();
      limb(b, m, leaves, start, next, len * rnd(.2, .6), r * .45, depth - 1);
    }
  }
  function broadleaf(m, leaves, trunkLen, crownLen, thick) {
    const b = builder();
    wood(b, m, V(), Y, trunkLen, thick, thick * .7, 8);
    limb(b, m, leaves, V(0, trunkLen, 0), Y, crownLen, thick * .7, 2);
    for (let i = 0; i < 4; i++) limb(b, m, leaves, V(0, trunkLen * rnd(.35, .65), 0),
      V(Math.cos(i * 1.7), rnd(.5, .7), Math.sin(i * 1.7)).normalize(), crownLen * .75, thick * .4, 1);
    return b.done();
  }
  function bush() {
    const b = builder();
    for (let i = 0; i < 9; i++) card(b, i % 2 ? oakTwigs : birchTwigs, V(rnd(1.4, -.7), rnd(.3, .7), rnd(1.4, -.7)), rnd(.8, 1.4), rnd(.6, 1.2), rnd(3.14), rnd(.3, -.15));
    return b.done();
  }

  // Дальний вид: две скрещённые картинки дерева
  function impostor(kind, w, h) {
    const m = material(256, 512, g => {
      if (kind === 'spruce') {
        line(g, 128, 510, 128, 20, '#3a2a1c', 9);
        for (let y = 40; y < 460; y += 17) {
          const r = 12 + (y - 40) * .26;
          for (const s of [-1, 1]) needles(g, 128, y - 8, 128 + s * r, y + rnd(20, 8), 11);
          for (let i = 0; i < 4; i++) snow(g, 128 + rnd(r * 1.6, -r * .8), y + rnd(8, -2), rnd(9, 4));
        }
      } else if (kind === 'pine') {
        line(g, 128, 510, 128, 60, '#7a4a2c', 12);
        for (let i = 0; i < 170; i++) {
          const x = 128 + rnd(190, -95), y = rnd(190, 30);
          for (let k = 0; k < 9; k++) line(g, x, y, x + rnd(30, -15), y + rnd(24, -12), green(), 2);
          if (i % 5 === 0) snow(g, x, y - 5, rnd(9, 4));
        }
      } else {
        const color = kind === 'birch' ? '#5a4038' : '#3a2c22';
        line(g, 128, 510, 128, 300, kind === 'birch' ? '#d8d5cc' : color, 14);
        for (let i = 0; i < 9; i++) sprout(g, 128, rnd(180, 230), -1.57 + rnd(2, -1), rnd(60, 90), 5, color);
      }
    });
    const parts = [0, 1.57].map(a => normals(new T.PlaneGeometry(w, h).translate(0, h / 2, 0).rotateY(a)));
    return [mergeGeometries(parts), m];
  }

  const species = [
    {near: spruce(8.5, 2.7), far: impostor('spruce', 5.2, 8.8)},
    {near: spruce(10, 2), far: impostor('spruce', 3.8, 10.3)},
    {near: pine(), far: impostor('pine', 5, 10)},
    {near: broadleaf(white, birchTwigs, 3.6, 2.6, .2), far: impostor('birch', 5, 9)},
    {near: broadleaf(brown, oakTwigs, 2.6, 2.8, .34), far: impostor('oak', 7, 8.5)},
    {near: bush(), far: impostor('oak', 2.4, 2.2)}
  ];
  const total = crown.instanceMatrix.count + 7, NEAR = 350;
  function instanced([geo, m], count, shadow) {
    const o = new T.InstancedMesh(geo, m, count);
    o.frustumCulled = false;
    o.castShadow = shadow;
    o.count = 0;
    S.add(o);
    return o;
  }
  for (const s of species) {
    s.nearMesh = s.near.map(part => instanced(part, NEAR, true));
    s.farMesh = instanced(s.far, total, false);
  }

  // ---------- Расстановка вокруг камеры ----------
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem('gfx')) || {}; } catch (e) {}
  const nearRange = cfg.details ? 70 : 38, farRange = cfg.dist || 230;
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = V(), Z = V(), last = V(1e9, 0, 0);
  function rebuild() {
    const a = crown.instanceMatrix.array;
    for (const s of species) s.n = s.f = 0;
    for (let i = 0; i < crown.count; i++) {
      const o = i * 16, size = a[o];
      if (!size) continue; // срублено взрывом
      const x = a[o + 12], z = a[o + 14], d = Math.hypot(x - C.position.x, z - C.position.z);
      if (d > farRange) continue;
      const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      const s = species[h < .28 ? 0 : h < .46 ? 1 : h < .6 ? 2 : h < .76 ? 3 : h < .9 ? 4 : 5];
      const k = .75 + size * .25;
      M.compose(P.set(x, a[o + 13], z), Q.setFromAxisAngle(Y, h * 40), Z.set(k, k, k));
      if (d < nearRange && s.n < NEAR) { for (const m of s.nearMesh) m.setMatrixAt(s.n, M); s.n++; }
      else s.farMesh.setMatrixAt(s.f++, M);
    }
    for (const s of species) {
      for (const m of s.nearMesh) { m.count = s.n; m.instanceMatrix.needsUpdate = true; }
      s.farMesh.count = s.f;
      s.farMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // прячем старые конусы и их снежные шапки
  const old = S.children.filter(o => o.isInstancedMesh && o.geometry.type === 'ConeGeometry' && o.instanceMatrix.count === crown.count);
  let version = -1, frame = 0;
  const render = comp.render.bind(comp);
  comp.render = () => {
    trunk.visible = crown.visible = false;
    for (let i = 0; i < old.length; i++) old[i].visible = false;
    if (frame++ % 10 === 0 && (version !== crown.instanceMatrix.version || Math.hypot(C.position.x - last.x, C.position.z - last.z) > 10)) {
      version = crown.instanceMatrix.version;
      last.copy(C.position);
      rebuild();
    }
    render();
  };
}