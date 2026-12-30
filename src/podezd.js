export function podezd({T, S, C, comp, me, drive}) {
  const tex = (color, draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    r(0, 0, 64, 64, color);
    for (let i = 0; i < 400; i++) r(Math.random() * 64, Math.random() * 64, 1, 1, i % 2 ? '#0003' : '#fff3');
    draw?.(r);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const mat = (color, draw) => {
    const map = tex(color, draw);
    return new T.MeshLambertMaterial({map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .22});
  };
  const boards = r => { for (let y = 0; y < 64; y += 8) r(0, y, 64, 1, '#0007'); };
  const stripes = r => { for (let x = 0; x < 64; x += 8) r(x, 0, 2, 64, '#0001'); };
  const M = {stair: mat('#8d8a84'), paint: mat('#5f8a72'), paper: mat('#d4c49c', stripes), floor: mat('#8a5c36', boards),
    wood: mat('#5b3824', boards), metal: mat('#4a4f55'), fabric: mat('#7a2e38', stripes), green: mat('#3f5c48'),
    white: mat('#e8e8e2'), black: mat('#141518'), lamp: mat('#fff2c8')};
  const geo = new T.BoxGeometry(1, 1, 1), zero = new T.Matrix4().makeScale(0, 0, 0), matrix = new T.Matrix4();
  const P = new T.Vector3(), Q = new T.Quaternion(), Z = new T.Vector3();

  // Положение и оси каждого дома
  const houses = MAP.b.map(([h, p]) => {
    let best = 0, ux = 1, uz = 0;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l > best) { best = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; }
    });
    const pts = p.map(q => [q[0] * ux + q[1] * uz, -q[0] * uz + q[1] * ux]);
    const xs = pts.map(q => q[0]), zs = pts.map(q => q[1]);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    return {h, ux, uz, x: mx * ux - mz * uz, z: mx * uz + mz * ux,
      w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs),
      poly: pts.map(q => [q[0] - mx, q[1] - mz]), hits: [], built: null};
  });

  const local = {x: 0, y: 0, z: 0};
  function toLocal(o, p, pad = 0) {
    const dx = p.x - o.x, dz = p.z - o.z;
    local.x = dx * o.ux + dz * o.uz;
    local.z = -dx * o.uz + dz * o.ux;
    local.y = p.y;
    return Math.abs(local.x) < o.w / 2 + pad && Math.abs(local.z) < o.d / 2 + pad && p.y < o.h + pad;
  }
  function within(poly, x, z) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  function plan(o) {
    const parts = [];
    const box = (m, x, y, z, w, h, d, kind = '') => {
      if (within(o.poly, x, z)) parts.push({m, x, y, z, w, h, d, kind, alive: true});
    };
    const floors = Math.min(9, Math.max(1, Math.round(o.h / 3))), fh = o.h / floors;
    const count = Math.max(1, Math.round(o.w / 4.5)), size = o.w / count, hd = o.d / 2;
    const cell = o.w * o.d > 1500 ? 4 : 2;
    const stairs = i => floors > 1 && o.d >= 9 && size >= 3.2 && i % 3 === Math.min(1, count - 1);
    const doorZ = Math.min(3.6, hd - .8);
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      for (let i = 0; i < count; i++) {
        const x0 = -o.w / 2 + i * size, cx = x0 + size / 2, well = stairs(i);
        // пол
        if (!well || f === 0) {
          const nx = Math.ceil(size / cell), nz = Math.ceil(o.d / cell);
          for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++)
            box(f ? M.floor : M.stair, x0 + (a + .5) * size / nx, y + .02, -hd + (b + .5) * o.d / nz,
              size / nx, .12, o.d / nz, 'floor');
        }
        // стена между секциями с дверным проёмом
        if (i) {
          const n = Math.ceil(o.d - .6);
          for (let k = 0; k < n; k++) {
            const d = (o.d - .6) / n, z = -hd + .3 + (k + .5) * d, m = well || stairs(i - 1) ? M.paint : M.paper;
            if (Math.abs(z - doorZ) > .75) box(m, x0, y + 1.05, z, .14, 2.1, d);
            box(m, x0, y + (fh + 2.1) / 2, z, .14, fh - 2.1, d);
          }
        }
        if (well) {
          box(M.stair, cx, y + .02, (2.75 + hd) / 2, size, .12, hd - 2.75, 'floor');
          if (f < floors - 1) {
            box(M.stair, cx, y + fh / 2 - .06, (-2.75 - hd) / 2, size, .12, hd - 2.75, 'floor');
            for (let s = 0; s < 10; s++) {
              const rise = fh / 20, low = y + (s + 1) * rise, z = 2.475 - s * .55;
              box(M.stair, cx - .75, low - .08, z, 1.4, .16, .57, 'floor');
              box(M.stair, cx + .75, low + fh / 2 - .08, -z, 1.4, .16, .57, 'floor');
              box(M.metal, cx, low + .5, z, .05, 1, .05, 'deco');
            }
          }
          continue;
        }
        // перегородка: комната и кухня
        const n = Math.ceil(size);
        for (let k = 0; k < n; k++) {
          const x = x0 + (k + .5) * size / n;
          if (Math.abs(x - cx - size * .25) > .7) box(M.paper, x, y + 1.05, 0, size / n, 2.1, .12);
          box(M.paper, x, y + (fh + 2.1) / 2, 0, size / n, fh - 2.1, .12);
        }
        if (hd < 2 || size < 3) continue;
        const item = (m, x, h, z, w, t, d, kind = '') => box(m, cx + x, y + h, z, w, t, d, kind);
        const table = (x, z, h) => {
          item(M.wood, x, h, z, 1.1, .08, .7);
          for (const a of [-.45, .45]) item(M.wood, x + a, h / 2, z, .08, h, .5, 'deco');
        };
        const sofa = (i + f) % 2 ? M.green : M.fabric;
        item(sofa, -.4, .28, .55, 2, .45, .8); item(sofa, -.4, .72, .25, 2, .55, .2);
        item(M.wood, -.4, .28, hd - .7, 1.6, .5, .45); item(M.black, -.4, .95, hd - .65, 1.2, .7, .07);
        table(-.4, Math.min(1.7, hd - 1.3), .45);
        item(M.fabric, -.4, .09, Math.min(1.6, hd - 1.3), 2.2, .02, 1.5, 'deco');
        item(M.wood, size / 2 - .4, 1.1, hd - 1.2, .55, 2.2, 1.1);
        item(M.metal, -.4, fh - .3, hd / 2, .04, .5, .04, 'deco');
        item(M.lamp, -.4, fh - .6, hd / 2, .55, .14, .55, 'deco');
        if ((i + f) % 3 === 2) { // спальня
          item(M.wood, -size / 2 + .9, .25, -hd + 1.4, 1.4, .4, 2); item(M.white, -size / 2 + .9, .55, -hd + 1.4, 1.35, .2, 1.9);
          item(sofa, -size / 2 + .9, .7, -hd + 1.7, 1.4, .12, 1.3, 'deco');
          item(M.wood, size / 2 - .5, 1.05, -hd + .7, .7, 2.1, 1);
        } else { // кухня
          item(M.white, -size / 2 + .5, .95, -hd + .65, .7, 1.9, .7);
          item(M.white, -size / 2 + 1.3, .45, -hd + .65, .7, .9, .65);
          item(M.black, -size / 2 + 1.3, .92, -hd + .65, .55, .03, .5, 'deco');
          item(M.wood, -size / 2 + 2.3, .45, -hd + .65, 1.2, .9, .65);
          item(M.wood, -size / 2 + 2, 2, -hd + .5, 1.8, .7, .4);
          table(.3, -1.3, .76);
          for (const a of [-.55, 1.15]) item(M.wood, a, .45, -1.3, .42, .08, .42);
        }
      }
    }
    return parts;
  }

  const meshes = window.extraMeshes = [];
  const hide = p => { p.alive = false; p.mesh.setMatrixAt(p.i, zero); p.mesh.instanceMatrix.needsUpdate = true; };
  function damage(o, hit) {
    toLocal(o, hit);
    for (const p of o.built.parts) {
      if (!p.alive || (p.kind === 'floor' && p.y < .5)) continue;
      const d = Math.hypot(Math.max(0, Math.abs(local.x - p.x) - p.w / 2), Math.max(0, Math.abs(local.y - p.y) - p.h / 2),
        Math.max(0, Math.abs(local.z - p.z) - p.d / 2));
      if (d < hit.r * .8) hide(p);
    }
  }
  function build(o) {
    const group = new T.Group(), parts = plan(o), list = [];
    group.position.set(o.x, 0, o.z);
    group.rotation.y = Math.atan2(-o.uz, o.ux);
    for (const m of Object.values(M)) {
      const same = parts.filter(p => p.m === m);
      if (!same.length) continue;
      const mesh = new T.InstancedMesh(geo, m, same.length);
      same.forEach((p, i) => {
        p.mesh = mesh;
        p.i = i;
        mesh.setMatrixAt(i, matrix.compose(P.set(p.x, p.y, p.z), Q, Z.set(p.w, p.h, p.d)));
      });
      mesh.computeBoundingSphere();
      group.add(mesh);
      list.push(mesh);
    }
    S.add(group);
    group.updateMatrixWorld(true);
    meshes.push(...list);
    o.built = {group, parts, list};
    for (const hit of o.hits) damage(o, hit);
  }
  function unload(o) {
    S.remove(o.built.group);
    for (const m of o.built.list) { meshes.splice(meshes.indexOf(m), 1); m.dispose(); }
    o.built = null;
  }

  const damaged = new Set();
  let active = [], queue = [];
  window.podBlast = (at, r) => {
    for (const o of houses) {
      if (!toLocal(o, at, r)) continue;
      const hit = {x: at.x, y: at.y, z: at.z, r};
      o.hits.push(hit);
      if (o.hits.length > 60) o.hits.shift();
      damaged.add(o);
      if (o.built) damage(o, hit);
    }
    frame = 0;
  };
  window.solid = pos => active.some(o => o.built && toLocal(o, pos) && o.built.parts.some(p =>
    p.alive && p.kind !== 'deco' && Math.abs(local.x - p.x) < p.w / 2 + .1 &&
    Math.abs(local.y - p.y) < p.h / 2 + .1 && Math.abs(local.z - p.z) < p.d / 2 + .1));

  let level = 0, frame = 0;
  const far = o => Math.hypot(o.x - C.position.x, o.z - C.position.z) - o.w / 2;
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (frame++ % 20 === 0) {
      const next = [...damaged].filter(o => far(o) < 120).sort((a, b) => far(a) - far(b)).slice(0, 8);
      for (const o of active) if (o.built && !next.includes(o)) unload(o);
      active = next;
      queue = next.filter(o => !o.built);
    }
    if (queue.length) build(queue.shift()); // по одному дому за кадр
    if (!drive()) {
      let ground = 0, inside = null;
      for (const o of active) if (o.built && toLocal(o, me, .5)) { inside = o; break; }
      if (inside) {
        const feet = level + (me.alt || 0);
        for (const p of inside.built.parts) {
          if (!p.alive || p.kind === 'deco') continue;
          const dx = local.x - p.x, dz = local.z - p.z;
          if (p.kind === 'floor') {
            const top = p.y + p.h / 2;
            if (Math.abs(dx) <= p.w / 2 && Math.abs(dz) <= p.d / 2 && top <= feet + .5 && top > ground) ground = top;
            continue;
          }
          if (p.y - p.h / 2 > feet + 1.7 || p.y + p.h / 2 < feet + .35) continue;
          const ox = p.w / 2 + .25 - Math.abs(dx), oz = p.d / 2 + .25 - Math.abs(dz);
          if (ox <= 0 || oz <= 0) continue;
          if (ox < oz) local.x += Math.sign(dx || 1) * ox;
          else local.z += Math.sign(dz || 1) * oz;
        }
        const x = inside.x + local.x * inside.ux - local.z * inside.uz;
        const z = inside.z + local.x * inside.uz + local.z * inside.ux;
        C.position.x += x - me.x;
        C.position.z += z - me.z;
        me.x = x;
        me.z = z;
      }
      level += (ground - level) * .35;
      me.y += level;
      C.position.y += level;
    } else level = 0;
    render();
  };
}