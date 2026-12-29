import TEX from './tex.js';

export function hd({T, R, S, car, comp}) {
  const set = {};
  // [цвет материала, фототекстура, повторы, сила рельефа]
  const table = [
    ['#2f4f6f','fabric',3,1], ['#2b3a55','fabric',4,.8], ['#5a4030','fabric',2,2.5], ['#d9a27e','leather',2,.2],
    ['#222226','leather',3,1], ['#15161a','metal',2,.5], ['#7d848c','metal',2,.8], ['#d8dde2','metal',2,.3],
    ['#4a5a32','metal',2,.8], ['#b81f1a','fabric',2,.5], ['#7a4a24','wood',1,1], ['#57402f','bark',2,1.5],
    ['#a4523a','brick',1,1.5], ['#8a5c36','wood',2,1], ['#5b3a28','wood',1,1],
    ['#c9bd93','plaster',2,.6], ['#9fb894','plaster',2,.6], ['#9db4cc','plaster',2,.6], ['#d3a9a4','plaster',2,.6],
    ['#7a2f28','metal',4,1], ['#3d5a45','metal',4,1], ['#4a4f5c','concrete',3,1.5], ['#e8eef5','snow',2,1]];
  const facades = [['#b9b7ae','concrete'], ['#d9d5c8','brick'], ['#b5654a','brick'], ['#c7d0d6','concrete'],
    ['#d9b25f','plaster'], ['#cf9a82','plaster'], ['#4f7d8c','siding'], ['#5d7a45','siding'], ['#8a5a34','siding']];
  const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), {width: w, height: h});

  function nearest(c, list) {
    const d = c.getContext('2d').getImageData(16, 16, 5, 5).data, s = [0, 0, 0];
    for (let i = 0; i < 100; i++) if (i % 4 < 3) s[i % 4] += d[i] / 25;
    let best, min = 45;
    for (const e of list) {
      const dist = Math.hypot(...[1, 3, 5].map((p, k) => parseInt(e[0].slice(p, p + 2), 16) - s[k]));
      if (dist < min) { min = dist; best = e; }
    }
    return best;
  }
  function use(name, key, x, y) {
    const t = set[name][key].clone();
    t.repeat.set(x, y);
    t.needsUpdate = true;
    return t;
  }
  function relief(m, name, x, y, power) {
    if (!set[name]) return;
    m.normalMap = use(name, 'n', x, y);
    m.normalScale.set(power, power);
    if (!m.emissiveMap) m.roughnessMap = use(name, 'r', x, y);
    m.bumpMap = m.aoMap = m.metalnessMap = null;
    m.needsUpdate = true;
  }
  function grain(m, name, alpha, tile = 512) {
    if (!set[name]) return;
    const c = m.map.image, g = c.getContext('2d'), s = Math.min(c.width, tile);
    g.save();
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = alpha;
    g.filter = 'grayscale(1) contrast(1.2)';
    for (let x = 0; x < c.width; x += s) for (let y = 0; y < c.height; y += s) g.drawImage(set[name].c.image, x, y, s, s);
    g.restore();
    m.map.needsUpdate = true;
  }
  function facade(m, name) {
    const c = m.map.image, g = c.getContext('2d'), copy = canvas(c.width, c.height);
    copy.getContext('2d').drawImage(c, 0, 0);
    grain(m, name, .45, 256);
    const fade = (x0, y0, x1, y1, stops) => {
      const f = g.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(([p, col]) => f.addColorStop(p, col));
      return f;
    };
    for (let x = 0; x < 1024; x += 256) for (let y = 0; y < 1024; y += 256) {
      g.drawImage(copy, x + 40, y + 50, 176, 180, x + 40, y + 50, 176, 180);
      g.fillStyle = fade(x + 78, y + 70, x + 178, y + 200, [[0, '#bed7ff77'], [.45, '#bed7ff00'], [.6, '#ffffff33'], [.75, '#ffffff00']]);
      g.fillRect(x + 78, y + 70, 100, 130);
      g.fillStyle = fade(0, y + 221, 0, y + 256, [[0, '#1e191455'], [1, '#1e191400']]);
      g.fillRect(x + 70, y + 221, 116, 35);
    }
    relief(m, name, 1, 1, 1);
  }
  function face(c) {
    const g = c.getContext('2d');
    const oval = (x, y, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    g.fillStyle = '#c98f6e';
    g.fillRect(0, 0, 256, 256);
    oval(128, 120, 112, 150, '#d9a27e');
    for (const x of [86, 170]) {
      oval(x, 108, 24, 14, '#b97f62'); oval(x, 108, 17, 8, '#eee8e2'); oval(x, 108, 8, 8, '#4a6a80');
      oval(x, 108, 3, 3, '#111'); oval(x + 3, 105, 2, 2, '#fff'); oval(x, 89, 25, 5, '#4a3020');
    }
    oval(128, 140, 11, 34, '#cd9271'); oval(128, 165, 20, 10, '#c4846a');
    g.fillStyle = '#3a281c66';
    for (let i = 0; i < 2500; i++) g.fillRect(40 + Math.random() * 176, 176 + Math.random() * 76, 1.5, 1.5);
    oval(128, 197, 34, 8, '#9a5a50'); oval(128, 197, 32, 1.5, '#5a2a26');
  }
  function scan() {
    S.traverse(o => {
      const all = [].concat(o.material || []);
      all.forEach((m, i) => {
        const c = m.map?.image;
        if (m.userData.hd || !m.isMeshStandardMaterial || !c?.getContext || c.width < 256) return;
        m.userData.hd = true;
        if (all.length === 6 && i === 5 && m !== all[0]) { face(c); m.map.needsUpdate = true; relief(m, 'leather', 2, 2, .15); }
        else if (m.emissiveMap && c.width === 1024) { const e = nearest(c, facades); if (e) facade(m, e[1]); }
        else if (c.height === 1024) { grain(m, 'asphalt', .7); relief(m, 'asphalt', 2, 3, .8); m.roughnessMap = null; m.roughness = .55; }
        else {
          const e = nearest(c, table);
          if (e) { grain(m, e[1], .45); relief(m, e[1], e[2], e[2], e[3]); }
        }
      });
    });
  }
  function paintCar() {
    car.traverse(o => {
      const m = o.material;
      if (!m?.isMeshStandardMaterial || m.userData.hd) return;
      m.userData.hd = true;
      if (m.map) return;
      if (m.isMeshPhysicalMaterial) {
        m.onBeforeCompile = s => { // дорожная грязь и соль внизу кузова
          s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nwp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          s.fragmentShader = 'varying vec3 wp;\n' + s.fragmentShader.replace('#include <color_fragment>',
            `#include <color_fragment>
            float spot = fract(sin(dot(floor(wp.xz * 40.0 + wp.y * 17.0), vec2(12.9, 78.2))) * 43758.5);
            float dirt = (1.0 - smoothstep(.35, .8, wp.y)) * (.45 + .4 * spot);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .18, .17), dirt);`);
        };
        m.needsUpdate = true;
      } else if (m.roughness > .9) relief(m, 'leather', 8, 2, 1.5);
      else if (m.roughness >= .5) relief(m, 'leather', 3, 3, .5);
      else if (m.metalness === 1) relief(m, 'metal', 2, 2, .15);
    });
  }

  // не даём старому photo.js накладывать свои текстуры поверх
  S.traverse(o => [].concat(o.material || []).forEach(m => m.userData.photo = true));
  let ready = false;
  (async () => {
    for (const [name, maps] of Object.entries(TEX)) {
      set[name] = {};
      const size = name === 'snow' || name === 'asphalt' ? 1024 : 512;
      for (const [k, url] of Object.entries(maps)) {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = canvas(size);
        c.getContext('2d').drawImage(img, 0, 0, size, size);
        const t = new T.CanvasTexture(c);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = R.capabilities.getMaxAnisotropy();
        if (k === 'c') t.colorSpace = T.SRGBColorSpace;
        set[name][k] = t;
      }
    }
    paintCar();
    const ground = S.children.find(o => o.geometry?.type === 'PlaneGeometry').material;
    if (set.snow) {
      const n = ground.map.repeat.x;
      ground.map = use('snow', 'c', n, n);
      relief(ground, 'snow', n, n, 1);
      ground.userData.hd = true;
    }
    scan();
    ready = true;
  })();

  // Картинка: сглаживание, резкость, контраст
  const sun = S.children.find(o => o.isDirectionalLight);
  Object.assign(sun.shadow.camera, {left: -40, right: 40, top: 40, bottom: -40});
  sun.shadow.camera.updateProjectionMatrix();
  R.shadowMap.autoUpdate = false;
  const pass = comp.passes.find(p => p.uniforms?.sp);
  pass.material.fragmentShader = `uniform sampler2D tDiffuse; uniform vec2 sp; uniform float power, night; varying vec2 u;
  void main(){
    vec2 px = vec2(dFdx(u.x), dFdy(u.y));
    vec3 c = texture2D(tDiffuse, u).rgb;
    vec3 avg = (texture2D(tDiffuse, u + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, u - vec2(px.x, 0.0)).rgb
      + texture2D(tDiffuse, u + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, u - vec2(0.0, px.y)).rgb) * .25;
    float edge = smoothstep(.08, .3, abs(dot(avg - c, vec3(.333))));
    c = max(mix(c + (c - avg) * .35, (c + avg) * .5, edge), 0.0);
    vec3 ray = vec3(0.0); vec2 p = u, d = (sp - u) / 24.0;
    for (int i = 0; i < 24; i++) { p += d; ray += max(texture2D(tDiffuse, p).rgb - 1.0, 0.0) * (1.0 - float(i) / 24.0); }
    c += min(ray / 12.0, vec3(1.0)) * power;
    c = pow(c / .18, vec3(1.07)) * .18;
    c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.1) * mix(vec3(1.0), vec3(.8, .9, 1.2), night);
    c *= 1.0 - .35 * dot(u - .5, u - .5);
    gl_FragColor = vec4(c, 1.0);
  }`;
  pass.material.needsUpdate = true;

  const render = comp.render.bind(comp);
  let tick = 0;
  comp.render = () => {
    R.shadowMap.needsUpdate = ++tick % 2 === 1;
    if (ready && tick % 60 === 0) scan();
    render();
  };
}