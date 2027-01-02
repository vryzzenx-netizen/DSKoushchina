export function cull({T, S, C, comp}) {
  const R = comp.renderer;
  const frustum = new T.Frustum(), matrix = new T.Matrix4(), prev = new T.Matrix4(), world = new T.Matrix4();
  const sphere = new T.Sphere(), centre = new T.Vector3();
  const list = [], known = new WeakSet();

  // Для каждого массового объекта создаём видимую копию, оригинал остаётся хранилищем
  function scan() {
    for (const o of [...S.children]) {
      if (!o.isInstancedMesh || o.frustumCulled || known.has(o) || o.instanceMatrix.count < 100) continue;
      const cap = o.instanceMatrix.count, proxy = new T.InstancedMesh(o.geometry, o.material, cap);
      proxy.instanceMatrix.setUsage(T.DynamicDrawUsage);
      proxy.frustumCulled = false;
      proxy.castShadow = o.castShadow;
      proxy.receiveShadow = o.receiveShadow;
      proxy.renderOrder = o.renderOrder;
      if (o.instanceColor) proxy.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      proxy.count = 0;
      known.add(o);
      known.add(proxy);
      o.layers.set(1); // камера его не рисует
      S.add(proxy);
      list.push({o, proxy, spheres: new Float32Array(cap * 4), version: -1, colors: -1, count: -1, geo: null});
    }
  }

  // Сферы экземпляров пересчитываются только при изменении самих объектов
  function measure(e) {
    const {o, spheres} = e, a = o.instanceMatrix.array, geo = o.geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const c = geo.boundingSphere.center, r = geo.boundingSphere.radius;
    o.updateMatrixWorld();
    for (let i = 0; i < o.count; i++) {
      const k = i * 16;
      const scale = Math.sqrt(Math.max(a[k] ** 2 + a[k + 1] ** 2 + a[k + 2] ** 2, a[k + 4] ** 2 + a[k + 5] ** 2 + a[k + 6] ** 2,
        a[k + 8] ** 2 + a[k + 9] ** 2 + a[k + 10] ** 2));
      world.fromArray(a, k).premultiply(o.matrixWorld);
      centre.copy(c).applyMatrix4(world);
      spheres[i * 4] = centre.x;
      spheres[i * 4 + 1] = centre.y;
      spheres[i * 4 + 2] = centre.z;
      spheres[i * 4 + 3] = scale < .001 ? -1 : r * scale;
    }
  }

  let hidden = 0;
  function update(camera) {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const turned = !matrix.equals(prev);
    prev.copy(matrix);
    frustum.setFromProjectionMatrix(matrix);
    const x = camera.position.x, z = camera.position.z;
    hidden = 0;
    for (const e of list) {
      const {o, proxy, spheres} = e;
      proxy.visible = o.visible && !!o.parent;
      if (!proxy.visible) continue;
      proxy.material = o.material;
      proxy.geometry = o.geometry;
      const colorVersion = o.instanceColor ? o.instanceColor.version : 0;
      const changed = e.version !== o.instanceMatrix.version || e.count !== o.count || e.geo !== o.geometry || e.colors !== colorVersion;
      if (changed) {
        measure(e);
        e.version = o.instanceMatrix.version;
        e.colors = colorVersion;
        e.count = o.count;
        e.geo = o.geometry;
      } else if (!turned) { hidden += o.count - proxy.count; continue; }
      const from = o.instanceMatrix.array, to = proxy.instanceMatrix.array;
      const fromColor = o.instanceColor?.array, toColor = proxy.instanceColor?.array;
      let n = 0;
      for (let i = 0; i < o.count; i++) {
        const radius = spheres[i * 4 + 3];
        if (radius < 0) continue;
        sphere.center.set(spheres[i * 4], spheres[i * 4 + 1], spheres[i * 4 + 2]);
        sphere.radius = radius + 1;
        // совсем близкие оставляем всегда, чтобы не пропадали их тени
        if (Math.abs(sphere.center.x - x) + Math.abs(sphere.center.z - z) > 30 && !frustum.intersectsSphere(sphere)) continue;
        for (let k = 0; k < 16; k++) to[n * 16 + k] = from[i * 16 + k];
        if (toColor && fromColor) for (let k = 0; k < 3; k++) toColor[n * 3 + k] = fromColor[i * 3 + k];
        n++;
      }
      proxy.count = n;
      hidden += o.count - n;
      for (const [attr, size] of [[proxy.instanceMatrix, 16], [proxy.instanceColor, 3]]) {
        if (!attr || !n) continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * size);
        attr.needsUpdate = true;
      }
    }
  }

  // Прогрев: один раз отправляем в видеопамять всё, чтобы поворот не вызывал задержек
  function warmup() {
    const saved = [];
    S.traverse(o => {
      for (const m of [].concat(o.material || [])) if (m.map?.image?.width) R.initTexture(m.map);
      if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
      saved.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    const target = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType}), old = R.getRenderTarget();
    R.setRenderTarget(target);
    R.render(S, C);
    R.setRenderTarget(old);
    target.dispose();
    for (const [o, visible, culled] of saved) { o.visible = visible; o.frustumCulled = culled; }
    prev.identity();
  }

  const info = document.body.appendChild(document.createElement('div'));
  info.style.cssText = 'position:fixed;left:160px;top:22px;pointer-events:none;font-size:11px;text-shadow:0 0 4px #000';

  setTimeout(() => {
    scan();
    // отсекаем после того, как все режимы (дрон, танк, самолёт) поставили свою камеру
    const before = S.onBeforeRender;
    S.onBeforeRender = (renderer, scene, camera, target) => {
      before.call(S, renderer, scene, camera, target);
      if (camera === C) update(C);
    };
    setTimeout(warmup, 1200);
    setInterval(scan, 3000);
    setInterval(() => info.textContent = 'отсечено объектов: ' + hidden, 1000);
  }, 3500);
}