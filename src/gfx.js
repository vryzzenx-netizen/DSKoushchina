import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function gfx({T, S, comp}) {
  const R = comp.renderer;
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem('gfx')) || {}; } catch (e) {}
  const high = !!cfg.post;

  // ---------- Одна общая текстура износа для всех "плоских" материалов ----------
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ececec';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { // микрозерно
    g.fillStyle = i % 2 ? '#0000001f' : '#ffffff55';
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  for (let i = 0; i < 40; i++) { // пятна
    g.fillStyle = '#3a30200d';
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 28, 0, 7); g.fill();
  }
  g.lineWidth = 1;
  for (let i = 0; i < 70; i++) { // царапины и трещины
    let x = Math.random() * 256, y = Math.random() * 256;
    g.strokeStyle = i % 5 ? '#ffffff77' : '#00000055';
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < (i % 5 ? 1 : 6); k++) { x += Math.random() * 18 - 9; y += Math.random() * 18 - 9; g.lineTo(x, y); }
    g.stroke();
  }
  g.fillStyle = '#fff';
  g.fillRect(0, 252, 4, 4);
  const grain = new T.CanvasTexture(c);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.colorSpace = T.SRGBColorSpace;
  grain.anisotropy = high ? 8 : 2;

  const done = new WeakSet();
  function improve() {
    S.traverse(o => {
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        if (!m || done.has(m)) continue;
        done.add(m);
        if (m.map) { m.map.anisotropy = high ? 8 : 2; m.map.needsUpdate = true; continue; }
        if (!(m.isMeshLambertMaterial || m.isMeshStandardMaterial) || m.transparent || m.isMeshPhysicalMaterial) continue;
        m.map = grain;
        if (high && m.isMeshStandardMaterial && !m.normalMap && !m.bumpMap) { m.bumpMap = grain; m.bumpScale = .5; }
        m.needsUpdate = true;
      }
    });
  }

  // ---------- Объединение мелких статичных мешей ----------
  let saved = 0;
  function batch() {
    const groups = new Map(), plain = T.Object3D.prototype.onBeforeRender;
    for (const o of S.children) {
      if (!o.isMesh || o.isInstancedMesh || !o.visible || o.children.length || o.renderOrder || o.onBeforeRender !== plain) continue;
      if (Array.isArray(o.material) || o.material.transparent || o.geometry.type === 'BufferGeometry' || o.geometry.attributes.position.count > 800) continue;
      const key = o.material.uuid + Math.floor(o.position.x / 200) + ',' + Math.floor(o.position.z / 200);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    for (const list of groups.values()) {
      if (list.length < 4) continue;
      const parts = list.map(o => {
        o.updateMatrix();
        const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        return geo.applyMatrix4(o.matrix);
      });
      const merged = mergeGeometries(parts);
      parts.forEach(p => p.dispose());
      if (!merged) continue;
      const mesh = new T.Mesh(merged, list[0].material);
      mesh.castShadow = list[0].castShadow;
      mesh.receiveShadow = list[0].receiveShadow;
      mesh.matrixAutoUpdate = false;
      for (const o of list) { S.remove(o); o.geometry.dispose(); }
      S.add(mesh);
      saved += list.length - 1;
    }
  }

  // ---------- Свет, виньетка ----------
  const sun = S.children.find(o => o.isDirectionalLight), hemi = S.children.find(o => o.isHemisphereLight);
  hemi.color.set(0xa9c6ff);
  hemi.groundColor.set(0x5a5048);
  const vignette = document.createElement('div'); // не нагружает WebGL отдельным проходом
  vignette.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,#0000 55%,#00081866 100%)';
  R.domElement.after(vignette);

  // ---------- FPS и переключатель качества ----------
  const counter = document.body.appendChild(document.createElement('div'));
  counter.style.cssText = 'position:fixed;left:160px;top:8px;pointer-events:none;text-shadow:0 0 4px #000;font-size:12px';
  const toggle = document.body.appendChild(document.createElement('button'));
  toggle.style.cssText = 'position:fixed;left:616px;top:30px;width:72px;height:36px;padding:0';
  toggle.textContent = high ? 'High' : 'Low';
  toggle.onclick = () => {
    const next = high ? {res: 'авто', dist: 230, shadow: 0, post: 0, pbr: 0, refl: 0, details: 0, tex: 0}
      : {res: 1.25, dist: 420, shadow: 1, post: 1, pbr: 1, refl: 1, details: 1, tex: 0};
    try { localStorage.setItem('gfx', JSON.stringify(next)); } catch (e) {}
    location.reload();
  };

  setTimeout(() => {
    for (const d of document.querySelectorAll('body>div'))
      if (d.style.left === '50%' && d.style.top === '8px') d.style.display = 'none'; // старый счётчик
    improve();
    setInterval(improve, 3000);
    setTimeout(batch, 1500);

    R.info.autoReset = false;
    let frames = 0, from = performance.now();
    const render = comp.render.bind(comp);
    comp.render = () => {
      sun.intensity *= 1.15;
      hemi.intensity *= .88;
      R.info.reset();
      render();
      frames++;
      const now = performance.now();
      if (now - from < 1000) return;
      counter.textContent = Math.round(frames * 1000 / (now - from)) + ' FPS · вызовов ' + R.info.render.calls +
        (saved ? ' · объединено ' + saved : '');
      frames = 0;
      from = now;
    };
  }, 50);
}