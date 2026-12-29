export function perf({T, R, S, C, comp, car, crown, trunk}) {
  const presets = {
    'Низкие': {res: 'авто', dist: 230, shadow: 0, post: 0, pbr: 0, refl: 0, details: 0, tex: 0},
    'Средние': {res: 'авто', dist: 320, shadow: 1, post: 0, pbr: 1, refl: 0, details: 1, tex: 0},
    'Высокие': {res: 1.25, dist: 420, shadow: 1, post: 1, pbr: 1, refl: 1, details: 1, tex: 1}};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('gfx')) || {}; } catch (e) {}
  const cfg = {...presets['Низкие'], ...saved};

  // Применяем настройки
  window.REFL = cfg.refl;
  comp.passes.forEach((p, i) => p.enabled = i === 0 || !!cfg.post);
  if (!cfg.shadow) {
    S.children.find(o => o.isDirectionalLight).castShadow = false;
    R.shadowMap.enabled = false;
  }
  if (!cfg.refl) Object.defineProperty(S, 'environment', {get: () => null, set() {}});
  Object.defineProperty(S.fog, 'near', {get: () => cfg.dist * .2, set() {}});
  Object.defineProperty(S.fog, 'far', {get: () => cfg.dist, set() {}});
  if (!cfg.details) {
    C.far = cfg.dist + 10;
    C.updateProjectionMatrix();
    crown.geometry = new T.ConeGeometry(2.2, 7, 5).translate(0, 4, 0);
    trunk.visible = false;
  }
  const made = new Map();
  function cheap(m) {
    if (!m?.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m;
    if (!made.has(m)) {
      const n = new T.MeshLambertMaterial({color: m.color, map: m.map, emissive: m.emissive,
        emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, side: m.side,
        transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite,
        polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor});
      n.userData = m.userData;
      made.set(m, n);
    }
    return made.get(m);
  }
  function apply() {
    const own = new Set();
    car.traverse(o => own.add(o));
    S.traverse(o => {
      if (o.getRenderTarget) o.visible = !!cfg.refl;
      if (o.isPoints && o.material.isShaderMaterial) o.geometry.setDrawRange(0, cfg.details ? 6000 : 1200);
      if (!cfg.details) {
        if (o.isPointLight || o.isSpotLight) o.visible = false;
        if (o.geometry?.parameters?.radius === 1000) o.visible = false;
        if (o.isInstancedMesh) {
          const n = o.instanceMatrix.count;
          if (n === 1500 || n === 5000) o.visible = false;
          if (o !== crown && o !== trunk && o.geometry.type === 'ConeGeometry' && n === crown.count) o.visible = false;
        }
      }
      if (!cfg.pbr && o.isMesh && !own.has(o) && !Array.isArray(o.material)) o.material = cheap(o.material);
    });
  }
  apply();
  setInterval(apply, 1000);
  setInterval(() => made.forEach((n, m) => n.emissiveIntensity = m.emissiveIntensity), 500);

  // Разрешение и FPS
  const info = document.body.appendChild(document.createElement('div'));
  info.style.cssText = 'position:fixed;left:50%;top:8px;text-shadow:0 0 4px #000';
  let scale = cfg.res === 'авто' ? 1 : Math.min(cfg.res, devicePixelRatio), frames = 0, start = performance.now();
  const resize = () => { R.setPixelRatio(scale); comp.setPixelRatio(scale); };
  resize();
  const render = comp.render.bind(comp);
  comp.render = () => {
    render();
    frames++;
    const now = performance.now();
    if (now - start < 2000) return;
    const fps = frames * 1000 / (now - start);
    frames = 0;
    start = now;
    info.textContent = Math.round(fps) + ' FPS';
    if (cfg.res !== 'авто') return;
    const next = fps < 50 ? Math.max(.5, scale - .1) : fps > 57 ? Math.min(1, scale + .05) : scale;
    if (next !== scale) { scale = next; resize(); }
  };

  // Меню
  const make = (tag, parent, css, text = '') => {
    const e = parent.appendChild(document.createElement(tag));
    e.style.cssText = css;
    e.textContent = text;
    return e;
  };
  const open = make('button', document.body, 'position:fixed;left:12px;top:40px', '⚙ Графика');
  const panel = make('div', document.body, 'position:fixed;inset:5% 20%;z-index:5;background:#000e;border-radius:16px;padding:12px;overflow:auto;display:none');
  const rows = [['res', 'Разрешение', ['авто', .75, 1, 1.25, 1.5]], ['dist', 'Дальность', [230, 320, 420]],
    ['shadow', 'Тени'], ['post', 'Bloom и лучи'], ['pbr', 'PBR-материалы'], ['refl', 'Отражения'],
    ['details', 'Детали и снег'], ['tex', 'Фототекстуры']];
  const top = make('div', panel, 'display:flex;gap:8px;margin-bottom:8px');
  const list = make('div', panel, 'display:grid;grid-template-columns:1fr 1fr;gap:8px');
  const buttons = rows.map(([key, name, values = [0, 1]]) => {
    const b = make('button', list, '');
    b.onclick = () => { cfg[key] = values[(values.indexOf(cfg[key]) + 1) % values.length]; show(); };
    return [b, key, name, values.length === 2];
  });
  function show() {
    for (const [b, key, name, toggle] of buttons) b.textContent = name + ': ' + (toggle ? (cfg[key] ? 'вкл' : 'выкл') : cfg[key]);
  }
  for (const name in presets) make('button', top, 'flex:1', name).onclick = () => { Object.assign(cfg, presets[name]); show(); };
  const bottom = make('div', panel, 'display:flex;gap:8px;margin-top:8px');
  make('button', bottom, 'flex:1;background:#2a7', 'Применить').onclick = () => {
    try { localStorage.setItem('gfx', JSON.stringify(cfg)); } catch (e) {}
    location.reload();
  };
  make('button', bottom, 'flex:1', 'Закрыть').onclick = () => panel.style.display = 'none';
  open.onclick = () => { show(); panel.style.display = 'block'; };
}