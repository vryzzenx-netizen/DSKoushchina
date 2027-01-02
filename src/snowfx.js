export function snowfx({T, S, C, comp, me, car, drive}) {
  const R = comp.renderer;
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem('gfx')) || {}; } catch (e) {}
  const high = !!cfg.details;
  const CELL = 8, N = 7, SPAN = CELL * N, PX = high ? 216 : 108, SIZE = PX * N, DEPTH = .16;
  const ground = (x, z) => window.G ? window.G(x, z) : 0;

  // ---------- Где лежит снег и на какой высоте ----------
  const X0 = -1600, Z0 = -1300, W = 3200, H = 2600;
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1664;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(c.width / W, 0, 0, c.height / H, -X0 * c.width / W, -Z0 * c.height / H);
  g.strokeStyle = g.fillStyle = '#000';
  g.lineCap = g.lineJoin = 'round';
  const path = p => { g.beginPath(); p.forEach(q => g.lineTo(q[0], q[1])); };
  for (const [w, p] of MAP.r) { g.lineWidth = w + .4; path(p); g.stroke(); }
  g.lineWidth = 1;
  for (const [, p] of MAP.b) { path(p); g.closePath(); g.fill(); g.stroke(); }
  const mask = new T.CanvasTexture(c);
  mask.flipY = false;
  mask.generateMipmaps = false;
  mask.minFilter = T.LinearFilter;

  const HW = 800, HH = 650, heights = new Uint16Array(HW * HH);
  const heightTex = new T.DataTexture(heights, HW, HH, T.RedFormat, T.HalfFloatType);
  heightTex.magFilter = heightTex.minFilter = T.LinearFilter;
  let row = 0;

  // ---------- Текстура вмятин: R глубина, G земля, B вал вокруг воронки ----------
  const target = new T.WebGLRenderTarget(SIZE, SIZE, {depthBuffer: false});
  target.texture.wrapS = target.texture.wrapT = T.RepeatWrapping;
  const MAXS = 256, sa = new Float32Array(MAXS * 4), sb = new Float32Array(MAXS * 2);
  const quad = new T.InstancedBufferGeometry();
  const base = new T.PlaneGeometry(2, 2);
  quad.index = base.index;
  quad.setAttribute('position', base.attributes.position);
  quad.setAttribute('a', new T.InstancedBufferAttribute(sa, 4).setUsage(T.DynamicDrawUsage));
  quad.setAttribute('b', new T.InstancedBufferAttribute(sb, 2).setUsage(T.DynamicDrawUsage));
  const stampMat = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide,
    blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    vertexShader: `attribute vec4 a; attribute vec2 b; varying vec2 p; varying vec2 s; varying float kind;
      void main(){ p = position.xy; kind = b.y; s = a.zw;
        vec2 q = position.xy * a.zw; float co = cos(b.x), si = sin(b.x);
        vec2 w = a.xy + vec2(q.x * co + q.y * si, -q.x * si + q.y * co);
        gl_Position = vec4(w / ${SPAN}.0 * 2.0 - 1.0, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 p; varying vec2 s; varying float kind;
      void main(){ vec3 c = vec3(0.0);
        if (kind < 0.5) { // подошва
          float narrow = 1.0 - 0.28 * exp(-pow((p.y + 0.15) * 3.5, 2.0));
          float d = length(vec2(p.x / narrow, p.y));
          float tread = step(0.55, fract(p.y * 4.5));
          c.r = (1.0 - smoothstep(0.7, 1.0, d)) * (0.86 - tread * 0.16);
        } else if (kind < 1.5) { // колесо и гусеница
          float tread = step(0.5, fract(p.y * s.y * 3.2 + abs(p.x) * 0.9));
          c.r = (1.0 - smoothstep(0.72, 1.0, abs(p.x))) * (0.78 - tread * 0.22);
        } else { // воронка
          float ang = atan(p.y, p.x);
          float d = length(p) * 1.4 * (1.0 + 0.09 * sin(ang * 7.0) + 0.06 * sin(ang * 13.0 + 2.0));
          c = vec3(1.0 - smoothstep(0.65, 1.02, d), 1.0 - smoothstep(0.35, 0.95, d), exp(-pow((d - 1.12) / 0.13, 2.0)));
        }
        gl_FragColor = vec4(c, 1.0); }`
  });
  const stampScene = new T.Scene(), stampCam = new T.Camera();
  const stampMesh = new T.Mesh(quad, stampMat);
  stampMesh.frustumCulled = false;
  stampScene.add(stampMesh);

  const store = new Map(), slots = new Array(N * N).fill(null), queue = [];
  const mod = v => ((v % SPAN) + SPAN) % SPAN;
  function stamp(x, z, rx, rz, angle, kind) {
    const s = [x, z, rx, rz, angle, kind], r = Math.max(rx, rz);
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        const k = i + ',' + j;
        if (!store.has(k)) {
          store.set(k, []);
          if (store.size > 400) store.delete(store.keys().next().value);
        }
        const list = store.get(k);
        list.push(s);
        if (list.length > 700) list.shift();
      }
    queue.push(s);
  }
  let first = true;
  const oldColor = new T.Color();
  function paint(px, pz) {
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL), fresh = [];
    for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) {
      const sx = ((i % N) + N) % N, sz = ((j % N) + N) % N, k = i + ',' + j;
      if (slots[sz * N + sx] !== k) { slots[sz * N + sx] = k; fresh.push([sx, sz, k]); }
    }
    if (!fresh.length && !queue.length) return;
    const old = R.getRenderTarget(), auto = R.autoClear, alpha = R.getClearAlpha();
    R.getClearColor(oldColor);
    R.setClearColor(0x000000, 1);
    R.autoClear = false;
    if (first) { R.setRenderTarget(target); R.clear(true, false, false); first = false; }
    for (const [sx, sz, k] of fresh) { // участок вошёл в окно: чистим и восстанавливаем следы
      target.scissorTest = true;
      target.scissor.set(sx * PX, sz * PX, PX, PX);
      R.setRenderTarget(target);
      R.clear(true, false, false);
      target.scissorTest = false;
      for (const s of store.get(k) || []) queue.push(s);
    }
    R.setRenderTarget(target);
    let n = 0;
    const add = (x, z, s) => {
      sa.set([x, z, s[2], s[3]], n * 4);
      sb.set([s[4], s[5]], n * 2);
      if (++n === MAXS) flush();
    };
    function flush() {
      if (!n) return;
      quad.instanceCount = n;
      quad.attributes.a.needsUpdate = quad.attributes.b.needsUpdate = true;
      R.render(stampScene, stampCam);
      n = 0;
    }
    for (const s of queue.splice(0, 768)) {
      const x = mod(s[0]), z = mod(s[1]), r = Math.max(s[2], s[3]);
      const xs = [x], zs = [z];
      if (x < r) xs.push(x + SPAN); if (x > SPAN - r) xs.push(x - SPAN);
      if (z < r) zs.push(z + SPAN); if (z > SPAN - r) zs.push(z - SPAN);
      for (const a of xs) for (const b of zs) add(a, b, s);
    }
    flush();
    R.setRenderTarget(old);
    R.setClearColor(oldColor, alpha);
    R.autoClear = auto;
  }

  // ---------- Снежный покров: частая сетка рядом, редкая вдали ----------
  const fine = high ? .125 : .25, coarse = high ? .5 : 1, axis = [];
  for (let v = -24; v < -8; v += coarse) axis.push(v);
  for (let v = -8; v < 8; v += fine) axis.push(v);
  for (let v = 8; v <= 24.001; v += coarse) axis.push(v);
  const n = axis.length, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), index = new Uint32Array((n - 1) * (n - 1) * 6);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { pos.set([axis[i], 0, axis[j]], (j * n + i) * 3); nor[(j * n + i) * 3 + 1] = 1; }
  for (let j = 0, k = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++, k += 6) {
    const a = j * n + i;
    index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], k);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * n * 2), 2));
  geo.setIndex(new T.BufferAttribute(index, 1));
  const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  white.needsUpdate = true;
  const U = {tDef: {value: target.texture}, tMask: {value: mask}, tH: {value: heightTex}, centre: {value: new T.Vector2()}};
  const mat = new T.MeshLambertMaterial({color: 0xe9eef6, map: white, emissive: 0x0b111c});
  mat.userData = {photo: true, hd: true};
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform sampler2D tDef, tMask, tH; uniform vec2 centre; varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vW = position.xz + modelMatrix[3].xz;
      vec2 uvm = (vW - vec2(${X0}.0, ${Z0}.0)) / vec2(${W}.0, ${H}.0);
      float gnd = texture2D(tH, uvm).r;
      float cover = texture2D(tMask, uvm).r * step(-1.5, gnd);
      cover *= 1.0 - smoothstep(19.0, 23.5, max(abs(vW.x - centre.x), abs(vW.y - centre.y)));
      vec3 d = texture2D(tDef, vW / ${SPAN}.0).rgb;
      transformed.y = gnd + mix(-0.05, max(${DEPTH} * (1.0 - d.r) + d.b * 0.14, 0.012), cover);`);
    s.fragmentShader = `uniform sampler2D tDef; varying vec2 vW;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float hAt(vec2 p){ vec3 d = texture2D(tDef, p / ${SPAN}.0).rgb; return -${DEPTH} * d.r + d.b * 0.14; }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 dd = texture2D(tDef, vW / ${SPAN}.0).rgb;
        vec3 dirt = vec3(0.13, 0.09, 0.06) * (0.7 + 0.6 * hs(floor(vW * 22.0)));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.8, 0.93), dd.r);
        diffuseColor.rgb *= 0.95 + 0.07 * hs(floor(vW * 55.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, dirt, smoothstep(0.25, 0.8, dd.g));`)
      .replace('#include <normal_fragment_maps>', `
        float e = ${(1.3 * SPAN / SIZE).toFixed(4)};
        vec2 slope = vec2(hAt(vW + vec2(e, 0.0)) - hAt(vW - vec2(e, 0.0)), hAt(vW + vec2(0.0, e)) - hAt(vW - vec2(0.0, e))) / (2.0 * e);
        slope += (vec2(hs(floor(vW * 40.0)), hs(floor(vW * 40.0) + 7.0)) - 0.5) * 0.22;
        normal = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);`);
  };
  const snow = new T.Mesh(geo, mat);
  snow.frustumCulled = false;
  snow.receiveShadow = true;
  snow.visible = false;
  S.add(snow);

  // ---------- Снежные брызги: 30 000 частиц целиком на видеокарте ----------
  const MAXP = 30000, start = new Float32Array(MAXP * 3), vel = new Float32Array(MAXP * 3), born = new Float32Array(MAXP * 2).fill(-99);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(start, 3));
  pg.setAttribute('vel', new T.BufferAttribute(vel, 3));
  pg.setAttribute('born', new T.BufferAttribute(born, 2));
  const PU = {now: {value: 0}, scale: {value: 500}, light: {value: 1}};
  const points = new T.Points(pg, new T.ShaderMaterial({uniforms: PU, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 vel; attribute vec2 born; uniform float now, scale; varying float a;
      void main(){ float t = now - born.x, k = 1.7, e = (1.0 - exp(-k * t)) / k;
        vec3 p = position + vel * e; p.y -= 9.8 / k * (t - e); p.y = max(p.y, position.y - 0.15);
        a = t < 0.0 ? 0.0 : 1.0 - smoothstep(1.8, 3.0, t);
        vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
        gl_PointSize = a > 0.0 ? clamp(born.y * scale / -v.z, 1.0, 14.0) : 0.0; }`,
    fragmentShader: `uniform float light; varying float a;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5 || a <= 0.0) discard;
        gl_FragColor = vec4(vec3(0.94, 0.96, 1.0) * light, a * (1.0 - smoothstep(0.2, 0.5, d))); }`}));
  points.frustumCulled = false;
  points.visible = false;
  S.add(points);
  let next = 0, alive = 0;
  const clock0 = performance.now(), clock = () => (performance.now() - clock0) / 1000;
  function burst(p, r) {
    const count = Math.round(r < 1 ? r * 220 : Math.min(10000, r * r * 650) * (high ? 1 : .4));
    const t = clock(), y = ground(p.x, p.z) + DEPTH;
    for (let i = 0; i < count; i++) {
      const k = next, a = Math.random() * 6.283, out = Math.sqrt(Math.random()) * r * 4.2, up = Math.random() ** 2 * r * 4.5 + 1;
      start.set([p.x + Math.cos(a) * r * .3 * Math.random(), y, p.z + Math.sin(a) * r * .3 * Math.random()], k * 3);
      vel.set([Math.cos(a) * out, up, Math.sin(a) * out], k * 3);
      born.set([t, .02 + Math.random() ** 3 * .07], k * 2);
      next = (next + 1) % MAXP;
    }
    for (const name of ['position', 'vel', 'born']) pg.attributes[name].needsUpdate = true;
    alive = t + 3.1;
    points.visible = true;
  }
  const blast = window.blast;
  window.blast = (p, r) => {
    blast?.(p, r);
    if (p.y - ground(p.x, p.z) > r + .8) return;
    stamp(p.x, p.z, r * 1.15, r * 1.15, Math.random() * 6, 2);
    burst(p, r);
  };

  // ---------- Следы ----------
  const last = new WeakMap(), peers = new Set();
  const peer = window.netPeer, gone = window.netGone;
  window.netPeer = (p, e) => { peer?.(p, e); peers.add(p); };
  window.netGone = p => { peers.delete(p); gone?.(p); };
  function trail(obj, pos, type, tracks, width) {
    let o = last.get(obj);
    if (!o) { last.set(obj, o = {x: pos.x, z: pos.z, side: 1}); return; }
    const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz);
    if (d < (type ? .3 : .68)) return;
    const onGround = pos.y - ground(pos.x, pos.z) < (type ? 2.5 : .45);
    if (d < 6 && onGround) {
      const angle = Math.atan2(dx, dz), rx = dz / d, rz = -dx / d;
      if (type) for (const side of [-tracks, tracks]) stamp(o.x + dx / 2 + rx * side, o.z + dz / 2 + rz * side, width, d / 2 + .06, angle, 1);
      else { o.side = -o.side; stamp(pos.x + rx * .13 * o.side, pos.z + rz * .13 * o.side, .095, .18, angle, 0); }
    }
    o.x = pos.x; o.z = pos.z;
  }
  function follow() {
    if (!drive() && !document.body.classList.contains('veh')) trail(me, me, 0);
    if (car.visible) trail(car, car.position, 1, 1.06, .21);
    for (const v of window.myVehicles?.() || []) if (v.group.parent) trail(v, v.pos, 1, v.turret ? 1.45 : .98, v.turret ? .28 : .22);
    for (const p of peers) {
      if (!p.driving) trail(p, p.g.position, 0);
      if (p.car?.visible) trail(p.car, p.car.position, 1, 1.06, .21);
      for (const k in p.veh || {}) trail(p.veh[k], p.veh[k].model.group.position, 1, +k ? .98 : 1.45, +k ? .22 : .28);
    }
    for (const u of window.warUnits || []) {
      if (!u.g.visible || u.f.includes('h') || u.f.includes('p')) continue;
      if (u.f.includes('i')) trail(u, u.pos, 0);
      else trail(u, u.pos, 1, u.f.includes('t') ? 1.45 : 1.3, .25);
    }
  }

  const size = new T.Vector2(), hemi = S.children.find(o => o.isHemisphereLight);
  const render = comp.render.bind(comp);
  comp.render = () => {
    if (row < HH) { // карта высот строится по кусочкам
      const end = Math.min(HH, row + 13);
      for (; row < end; row++) for (let i = 0; i < HW; i++) heights[row * HW + i] = T.DataUtils.toHalfFloat(ground(X0 + (i + .5) * W / HW, Z0 + (row + .5) * H / HH));
      if (row === HH) { heightTex.needsUpdate = true; snow.visible = true; }
    } else {
      const focus = window.myCraft?.() ? C.position : drive() ? car.position : me;
      follow();
      snow.position.set(Math.round(focus.x / coarse) * coarse, 0, Math.round(focus.z / coarse) * coarse);
      U.centre.value.set(snow.position.x, snow.position.z);
      paint(focus.x, focus.z);
    }
    if (points.visible) {
      PU.now.value = clock();
      PU.scale.value = R.getDrawingBufferSize(size).y * C.projectionMatrix.elements[5] * .5;
      PU.light.value = Math.min(1, .25 + hemi.intensity * .75);
      if (PU.now.value > alive) points.visible = false;
    }
    render();
  };
}