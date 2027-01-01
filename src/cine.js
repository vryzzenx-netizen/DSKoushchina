import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export function cine({T, S, C, comp}) {
  const R = comp.renderer, LEVELS = ['Low', 'Medium', 'High', 'Ultra'];
  let level = 'Medium';
  try { level = localStorage.getItem('cine') || 'Medium'; } catch (e) {}
  const q = Math.max(0, LEVELS.indexOf(level));

  // ---------- Кнопка качества ----------
  const PRESETS = [
    {res: 'авто', dist: 230, shadow: 0, post: 0, pbr: 0, refl: 0, details: 0, tex: 0},
    {res: 'авто', dist: 320, shadow: 1, post: 0, pbr: 0, refl: 0, details: 1, tex: 0},
    {res: 1, dist: 420, shadow: 1, post: 1, pbr: 1, refl: 0, details: 1, tex: 0},
    {res: 1.25, dist: 420, shadow: 1, post: 1, pbr: 1, refl: 1, details: 1, tex: 0}];
  setTimeout(() => {
    for (const b of document.querySelectorAll('button')) if (b.textContent === 'High' || b.textContent === 'Low') b.remove();
    const b = (document.getElementById('mainmenu') || document.body).appendChild(document.createElement('button'));
    b.textContent = 'Качество: ' + LEVELS[q];
    if (!b.parentElement.id) b.style.cssText = 'position:fixed;left:60px;top:30px;z-index:12';
    b.onclick = () => {
      const n = (q + 1) % 4;
      try { localStorage.setItem('cine', LEVELS[n]); localStorage.setItem('gfx', JSON.stringify(PRESETS[n])); } catch (e) {}
      location.reload();
    };
  }, 2500);
  if (!q) return; // Low: исходный рендер без эффектов

  const sun = S.children.find(o => o.isDirectionalLight), hemi = S.children.find(o => o.isHemisphereLight);
  if (q > 1) { // мягкие тени
    R.shadowMap.enabled = true;
    R.shadowMap.type = T.PCFSoftShadowMap;
    sun.castShadow = true;
    sun.shadow.bias = -.0003;
    S.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; });
  }

  // ---------- Шум для облаков и тумана ----------
  const N = 256, data = new Uint8Array(N * N * 4);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function value(x, y, p) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    const a = hash(i % p, j % p), b = hash((i + 1) % p, j % p), c = hash(i % p, (j + 1) % p), d = hash((i + 1) % p, (j + 1) % p);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0;
    for (let o = 0, p = 4, a = .5; o < 5; o++, p *= 2, a *= .5) s += value(x / N * p, y / N * p, p) * a;
    data.set([s * 255, s * 255, s * 255, 255], (y * N + x) * 4);
  }
  const noise = new T.DataTexture(data, N, N);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.magFilter = noise.minFilter = T.LinearFilter;
  noise.needsUpdate = true;

  // ---------- Шейдеры ----------
  const U = {
    tC: {value: null}, tD: {value: null}, tA: {value: null}, tB: {value: null}, tN: {value: noise}, tS: {value: null},
    px: {value: new T.Vector2()}, invProj: {value: new T.Matrix4()}, camW: {value: new T.Matrix4()}, reproj: {value: new T.Matrix4()},
    sunUv: {value: new T.Vector2()}, sunDir: {value: new T.Vector3()}, fogCol: {value: new T.Color()},
    sunVis: {value: 0}, day: {value: 1}, time: {value: 0}, blur: {value: 0}, speed: {value: 0}, first: {value: 0}
  };
  const vertexShader = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const head = `varying vec2 u; uniform sampler2D tC, tD, tA, tB, tN, tS; uniform vec2 px, sunUv; uniform mat4 invProj, camW, reproj;
    uniform vec3 sunDir, fogCol; uniform float sunVis, day, time, blur, speed, first;
    vec3 viewAt(vec2 p){ vec4 v = invProj * vec4(p * 2.0 - 1.0, texture2D(tD, p).x * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;
  const make = (body, defines = {}, extra = {}) => new T.ShaderMaterial({uniforms: U, defines, vertexShader,
    fragmentShader: head + body, depthTest: false, depthWrite: false, ...extra});

  // половинное разрешение: затенение углов (R) и лучи солнца (G)
  const aoMat = make(`void main(){
    float ao = 1.0, ray = 0.0;
    #if AO > 0
    vec3 p = viewAt(u);
    if (texture2D(tD, u).x < 0.9999 && -p.z > 1.6 && -p.z < 90.0) {
      vec3 n = normalize(cross(dFdx(p), dFdy(p)));
      float a = rnd(u * 913.0) * 6.283, occ = 0.0, rad = clamp(0.7 / -p.z, 0.006, 0.12);
      for (int i = 0; i < AO; i++) {
        a += 2.4;
        vec2 o = vec2(cos(a), sin(a) * px.y / px.x) * rad * (float(i) + 1.0) / float(AO);
        vec3 d = viewAt(u + o) - p;
        float l = length(d);
        occ += max(dot(n, d / (l + 1e-4)) - 0.12, 0.0) * (1.0 - smoothstep(0.8, 2.2, l));
      }
      ao = clamp(1.0 - occ / float(AO) * 1.7, 0.35, 1.0);
    }
    #endif
    if (sunVis > 0.0) {
      vec2 d = (sunUv - u) / 24.0, s = u + d * rnd(u * 377.0);
      for (int i = 0; i < 24; i++) {
        s += d;
        float sky = step(0.9999, texture2D(tD, s).x);
        ray += sky * smoothstep(0.35, 0.0, length((s - sunUv) * vec2(px.y / px.x, 1.0))) * (1.0 - float(i) / 30.0);
      }
    }
    gl_FragColor = vec4(ao, ray / 14.0 * sunVis, 0.0, 1.0);
  }`, {AO: q > 2 ? 12 : q > 1 ? 8 : 0});

  const down = make(`uniform float cut; void main(){
    vec3 c = (texture2D(tS, u + px).rgb + texture2D(tS, u - px).rgb + texture2D(tS, u + vec2(px.x, -px.y)).rgb + texture2D(tS, u + vec2(-px.x, px.y)).rgb) * 0.25;
    float l = max(c.r, max(c.g, c.b));
    if (cut > 0.0) c *= max(l - cut, 0.0) / (l + 1e-3);
    gl_FragColor = vec4(min(c, vec3(8.0)), 1.0);
  }`);
  down.uniforms = {...U, px: {value: new T.Vector2()}, tS: {value: null}, cut: {value: 0}};
  const up = make('void main(){ gl_FragColor = vec4(texture2D(tS, u).rgb, 1.0); }', {}, {blending: T.AdditiveBlending, transparent: true});
  up.uniforms = {...U, tS: {value: null}};

  const final = make(`
    vec3 aces(vec3 x){ return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main(){
      vec2 c2 = u - 0.5;
      vec3 p = viewAt(u);
      float depth = texture2D(tD, u).x, dist = length(p);
      bool sky = depth > 0.99999;
      vec3 dir = normalize(mat3(camW) * p);
      vec3 col = texture2D(tC, u).rgb;
      // сглаживание краёв
      vec3 nb = (texture2D(tC, u + vec2(px.x, 0.0)).rgb + texture2D(tC, u - vec2(px.x, 0.0)).rgb + texture2D(tC, u + vec2(0.0, px.y)).rgb + texture2D(tC, u - vec2(0.0, px.y)).rgb) * 0.25;
      col = mix(col, nb, smoothstep(0.1, 0.4, length(col - nb)) * 0.5);
      // размытие движения
      #ifdef BLUR
      if (blur > 0.0 && dist > 2.0) {
        vec4 old = reproj * vec4(p, 1.0);
        vec2 vel = (u - (old.xy / old.w * 0.5 + 0.5)) * 0.45;
        vel += c2 * speed * dot(c2, c2) * 0.12;
        vel *= min(1.0, 0.025 / (length(vel) + 1e-5));
        vec3 sum = col;
        for (int i = 1; i < 6; i++) sum += texture2D(tC, u - vel * (float(i) / 6.0)).rgb;
        col = sum / 6.0;
      }
      #endif
      col.r = mix(col.r, texture2D(tC, u - c2 * 0.004 * dot(c2, c2)).r, 0.6);
      vec4 fx = (texture2D(tA, u + px) + texture2D(tA, u - px) + texture2D(tA, u + vec2(px.x, -px.y)) + texture2D(tA, u + vec2(-px.x, px.y))) * 0.25;
      float sd = max(dot(dir, sunDir), 0.0);
      vec3 warm = vec3(1.35, 0.82, 0.48);
      if (sky) {
        if (dir.y > 0.015) { // слоистые облака
          vec2 cp = dir.xz / (dir.y + 0.08) * 0.11 + vec2(time * 0.0025, time * 0.001);
          float d = texture2D(tN, cp).r * 0.7 + texture2D(tN, cp * 3.1 - time * 0.004).r * 0.3;
          float lit = texture2D(tN, cp + sunDir.xz * 0.025).r * 0.7 + texture2D(tN, (cp + sunDir.xz * 0.025) * 3.1).r * 0.3;
          float cover = smoothstep(0.46, 0.68, d) * smoothstep(0.015, 0.16, dir.y);
          vec3 cloud = mix(vec3(0.36, 0.44, 0.6), vec3(1.15, 1.02, 0.9), clamp(0.55 + (d - lit) * 4.0, 0.0, 1.0)) * (0.06 + day * 0.9);
          cloud += warm * pow(sd, 10.0) * (1.0 - d) * day * 1.6;
          col = mix(col, cloud, cover * 0.9);
        }
        col += warm * (pow(sd, 900.0) * 6.0 + pow(sd, 12.0) * 0.22) * day;
      } else {
        col *= mix(1.0, fx.r, dist < 90.0 ? 1.0 : 0.0);
        vec3 world = (camW * vec4(p, 1.0)).xyz, cam = camW[3].xyz;
        // высотный туман с плывущими клочьями и воздушная перспектива
        float k = 0.06, dy = dir.y * dist * k;
        float integ = abs(dy) > 0.01 ? (1.0 - exp(-dy)) / dy : 1.0;
        float banks = 0.55 + texture2D(tN, world.xz * 0.0045 + time * 0.006).r * 0.9;
        float fog = 1.0 - exp(-(0.0045 * exp(-max(cam.y, 0.0) * k) * integ * banks + 0.0006) * max(dist - 12.0, 0.0));
        vec3 air = mix(fogCol * vec3(0.9, 0.98, 1.12), warm * (0.25 + day * 0.6), pow(sd, 6.0) * day);
        col = mix(col, air, min(fog, 0.82));
        // искры на снегу
        vec3 n = normalize(cross(dFdx(world), dFdy(world)));
        if (dist < 26.0 && dist > 1.8 && abs(n.y) > 0.92 && dot(col, vec3(0.333)) > 0.35) {
          float h = rnd(floor(world.xz * 30.0));
          if (h > 0.985) col += pow(max(sin(h * 900.0 + dot(dir, vec3(41.0, 23.0, 31.0))), 0.0), 24.0) * day * 1.4;
        }
        #ifdef DOF
        col = mix(col, texture2D(tB, u).rgb, smoothstep(140.0, 380.0, dist) * 0.25);
        #endif
      }
      col += texture2D(tB, u).rgb * 0.06 + max(texture2D(tB, u).rgb - 0.85, 0.0) * 0.4;
      col += warm * fx.g * day * 0.55;
      // блики объектива
      if (sunVis > 0.0) {
        float open = step(0.9999, texture2D(tD, sunUv).x) * sunVis * day;
        for (int i = 1; i < 5; i++) {
          vec2 g = mix(sunUv, 1.0 - sunUv, float(i) * 0.38);
          float r = length((u - g) * vec2(px.y / px.x, 1.0));
          col += vec3(0.5, 0.35 + 0.1 * float(i), 0.9 - 0.15 * float(i)) * smoothstep(0.018 * float(i), 0.0, r) * 0.07 * open;
        }
        col += warm * smoothstep(0.012, 0.0, abs(u.y - sunUv.y)) * smoothstep(0.5, 0.0, abs(u.x - sunUv.x)) * 0.12 * open;
      }
      // цветокоррекция
      col = aces(col * 1.08);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col *= mix(vec3(0.9, 1.0, 1.12), vec3(1.07, 1.0, 0.91), smoothstep(0.08, 0.7, lum));
      col = mix(vec3(lum), col, 1.1) * mix(vec3(0.82, 0.92, 1.18), vec3(1.0), day);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
      col *= 1.0 - dot(c2, c2) * 0.42;
      col += (rnd(u + fract(time)) - 0.5) * 0.018;
      gl_FragColor = vec4(col, 1.0);
    }`, {...(q > 1 && {BLUR: 1}), ...(q > 2 && {DOF: 1})});

  // ---------- Проход ----------
  const rt = (depth) => new T.WebGLRenderTarget(2, 2, {type: T.HalfFloatType, depthTexture: depth ? new T.DepthTexture(2, 2) : null});
  const scene = rt(true), half = rt(), mips = [rt(), rt(), rt(), rt()].slice(0, q > 1 ? 4 : 3);
  const size = new T.Vector2(), quad = new FullScreenQuad(), prevVP = new T.Matrix4(), vp = new T.Matrix4();
  const sunPos = new T.Vector3(), fwd = new T.Vector3(), lastCam = new T.Vector3();
  let W = 0, H = 0, scale = 1, frames = 0, from = performance.now(), last = from;
  function resize(w, h) {
    W = w; H = h;
    scene.setSize(w, h);
    half.setSize(w >> 1, h >> 1);
    mips.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  }
  const draw = (material, target) => { quad.material = material; R.setRenderTarget(target); quad.render(R); };

  class Cinema extends Pass {
    render(renderer, writeBuffer) {
      const now = performance.now(), dt = Math.max(.001, (now - last) / 1000);
      last = now;
      if (++frames === 90) { // адаптивное разрешение
        const fps = 90000 / (now - from);
        frames = 0; from = now;
        scale = fps < 32 ? Math.max(.6, scale - .1) : fps > 52 ? Math.min(1, scale + .05) : scale;
      }
      R.getDrawingBufferSize(size);
      const w = Math.round(size.x * scale), h = Math.round(size.y * scale);
      if (w !== W || h !== H) resize(w, h);

      // тёплое солнце и прохладные тени
      sun.color.r *= 1.06; sun.color.b *= .86;
      sun.intensity *= 1.12;
      hemi.intensity *= .88;
      R.setRenderTarget(scene);
      R.clear();
      R.render(S, C);

      const day = Math.min(1, sun.intensity / 2.4);
      U.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
      C.getWorldDirection(fwd);
      sunPos.copy(C.position).addScaledVector(U.sunDir.value, 100).project(C);
      U.sunUv.value.set(sunPos.x * .5 + .5, sunPos.y * .5 + .5);
      U.sunVis.value = Math.max(0, Math.min(1, (fwd.dot(U.sunDir.value) - .25) * 2.5)) * (U.sunDir.value.y > 0 ? 1 : 0);
      U.day.value = day;
      U.time.value = (now / 1000) % 600;
      U.fogCol.value.copy(S.fog ? S.fog.color : S.background);
      U.invProj.value.copy(C.projectionMatrixInverse);
      U.camW.value.copy(C.matrixWorld);
      vp.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse);
      U.reproj.value.multiplyMatrices(prevVP, C.matrixWorld);
      prevVP.copy(vp);
      const moved = lastCam.distanceTo(C.position);
      lastCam.copy(C.position);
      U.blur.value = moved < 12 ? 1 : 0;
      U.speed.value += (Math.max(0, Math.min(1, (moved / dt - 18) / 60)) - U.speed.value) * .1;
      U.tC.value = scene.texture;
      U.tD.value = scene.depthTexture;
      U.px.value.set(1 / W, 1 / H);
      draw(aoMat, half);

      const auto = R.autoClear;
      let src = scene;
      for (let i = 0; i < mips.length; i++) {
        down.uniforms.tS.value = src.texture;
        down.uniforms.px.value.set(1 / src.width, 1 / src.height);
        down.uniforms.cut.value = i ? 0 : .35;
        draw(down, mips[i]);
        src = mips[i];
      }
      R.autoClear = false;
      for (let i = mips.length - 1; i > 0; i--) { up.uniforms.tS.value = mips[i].texture; draw(up, mips[i - 1]); }
      R.autoClear = auto;

      U.tA.value = half.texture;
      U.tB.value = mips[0].texture;
      draw(final, this.renderToScreen ? null : writeBuffer);
    }
  }
  for (const p of comp.passes) p.enabled = false;
  comp.addPass(new Cinema());

  // ---------- GPU-искры и следы ----------
  function particles(count, colorA, colorB, gravity, life, sizeK, additive) {
    const start = new Float32Array(count * 3), vel = new Float32Array(count * 3), born = new Float32Array(count).fill(-99);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(start, 3));
    geo.setAttribute('vel', new T.BufferAttribute(vel, 3));
    geo.setAttribute('born', new T.BufferAttribute(born, 1));
    const mat = new T.ShaderMaterial({transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      uniforms: {now: {value: 0}, a: {value: colorA}, b: {value: colorB}},
      vertexShader: `attribute vec3 vel; attribute float born; uniform float now; varying float k;
        void main(){ float t = now - born; k = t / ${life.toFixed(2)};
          vec3 p = position + vel * t + vec3(0.0, ${gravity.toFixed(2)} * t * t, 0.0);
          vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
          gl_PointSize = k > 0.0 && k < 1.0 ? min(${sizeK.toFixed(1)} * (0.4 + k) / -v.z, 64.0) : 0.0; }`,
      fragmentShader: `uniform vec3 a, b; varying float k;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
          gl_FragColor = vec4(mix(a, b, k), (1.0 - d) * (1.0 - k)); }`});
    const points = new T.Points(geo, mat);
    points.frustumCulled = false;
    S.add(points);
    let next = 0, dirty = false;
    return {
      emit(p, vx, vy, vz) {
        start[next * 3] = p.x; start[next * 3 + 1] = p.y; start[next * 3 + 2] = p.z;
        vel[next * 3] = vx; vel[next * 3 + 1] = vy; vel[next * 3 + 2] = vz;
        born[next] = mat.uniforms.now.value;
        next = (next + 1) % count;
        dirty = true;
      },
      step(t) {
        mat.uniforms.now.value = t;
        if (!dirty) return;
        for (const n in geo.attributes) geo.attributes[n].needsUpdate = true;
        dirty = false;
      }
    };
  }
  const sparks = particles(q > 1 ? 500 : 250, new T.Color(7, 4, 1.2), new T.Color(2, .3, .05), -7, 1.4, 60, true);
  const trail = particles(500, new T.Color(.95, .97, 1), new T.Color(.6, .68, .8), .1, 2.2, 420, false);
  const blast = window.blast, tip = new T.Vector3();
  window.blast = (p, r) => {
    blast?.(p, r);
    for (let i = Math.min(80, r * 18); i > 0; i--)
      sparks.emit(p, (Math.random() - .5) * r * 7, Math.random() * r * 5, (Math.random() - .5) * r * 7);
  };
  const clock0 = performance.now(), render = comp.render.bind(comp);
  comp.render = () => {
    const t = (performance.now() - clock0) / 1000, craft = window.myCraft?.();
    if (craft) {
      const g = craft.model.group, jet = craft.model.type;
      if (jet) for (let s = -1; s <= 1; s += 2) trail.emit(tip.set(s * 6.6, 0, 3.8).applyQuaternion(g.quaternion).add(g.position), 0, 0, 0);
      else if (g.position.y < (window.G?.(g.position.x, g.position.z) || 0) + 8) // снежный вихрь от винта
        trail.emit(tip.set(g.position.x, g.position.y - 1.8, g.position.z), (Math.random() - .5) * 16, .5, (Math.random() - .5) * 16);
    }
    sparks.step(t);
    trail.step(t);
    render();
  };
}