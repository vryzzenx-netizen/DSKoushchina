window.heroBody = (T, m) => {
  const group = new T.Group(), bones = [];
  const bone = (parent, x, y) => { const b = new T.Group(); b.position.set(x, y, 0); parent.add(b); bones.push(b); return b; };
  // тот же скелет, что и раньше, поэтому анимации не меняются
  const hips = bone(group, 0, .95), chest = bone(hips, 0, .09), neck = bone(chest, 0, .52), head = bone(neck, 0, .09);
  const arms = [-1, 1].map(s => {
    const top = bone(chest, s * .235, .43), low = bone(top, 0, -.29), hand = bone(low, 0, -.27);
    return {top, low, hand, s};
  });
  const legs = [-1, 1].map(s => {
    const top = bone(hips, s * .092, -.04), low = bone(top, 0, -.42), foot = bone(low, 0, -.41);
    return {top, low, foot};
  });
  const id = b => bones.indexOf(b);

  const pos = [], nor = [], uv = [], si = [], sw = [], faces = new Map(), SEG = 32;
  function vertex(p, n, u, v, a, b, w) {
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v);
    si.push(id(a), id(b), 0, 0); sw.push(1 - w, w, 0, 0);
  }
  const indices = mat => { if (!faces.has(mat)) faces.set(mat, []); return faces.get(mat); };
  function append(geo, mat, weights) {
    const start = pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal, t = geo.attributes.uv;
    const P = new T.Vector3(), N = new T.Vector3();
    for (let i = 0; i < p.count; i++) vertex(P.fromBufferAttribute(p, i), N.fromBufferAttribute(n, i), t.getX(i), t.getY(i), ...weights(i));
    const list = indices(mat);
    if (geo.index) for (const i of geo.index.array) list.push(start + i);
    else for (let i = 0; i < p.count; i++) list.push(start + i);
    geo.dispose();
  }
  // гладкая оболочка по кольцам: [y, ширина, глубина, x, z, кость1, кость2, доля2]
  function loft(rings, mat, v0 = 0, v1 = 1) {
    const p = [], t = [], index = [], n = SEG + 1;
    rings.forEach(([y, rx, rz, x, z], j) => {
      for (let i = 0; i <= SEG; i++) {
        const a = i / SEG * Math.PI * 2;
        p.push(x - Math.cos(a) * rx, y, z + Math.sin(a) * rz);
        t.push(i / SEG, v0 + (v1 - v0) * j / (rings.length - 1));
      }
    });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < SEG; i++) {
      const a = j * n + i;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(t, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const nor_ = geo.attributes.normal, A = new T.Vector3(), B = new T.Vector3();
    for (let j = 0; j < rings.length; j++) { // убираем шов
      A.fromBufferAttribute(nor_, j * n).add(B.fromBufferAttribute(nor_, j * n + SEG)).normalize();
      nor_.setXYZ(j * n, A.x, A.y, A.z);
      nor_.setXYZ(j * n + SEG, A.x, A.y, A.z);
    }
    append(geo, mat, i => rings[Math.floor(i / n)].slice(5));
  }
  const rigid = (geo, mat, b) => append(geo, mat, () => [b, b, 0]);
  const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z);
  const H = hips, C = chest, N = neck, D = head;

  // ноги в джинсах вместе с тазом
  loft([[.84, .02, .02, 0, 0, H, H, 0], [.86, .1, .085, 0, 0, H, H, 0], [.9, .15, .11, 0, 0, H, H, 0], [.96, .167, .12, 0, 0, H, H, 0],
    [1.02, .156, .113, 0, 0, H, C, .25], [1.08, .152, .11, 0, 0, H, C, .6]], m.jeans);
  loft([[1.035, .166, .122, 0, 0, H, C, .3], [1.075, .163, .119, 0, 0, H, C, .55]], m.dark);
  // куртка
  loft([[1.06, .17, .125, 0, 0, H, C, .45], [1.12, .162, .116, 0, 0, H, C, .8], [1.2, .17, .118, 0, 0, C, C, 0], [1.27, .185, .127, 0, 0, C, C, 0],
    [1.34, .203, .136, 0, 0, C, C, 0], [1.42, .222, .14, 0, 0, C, C, 0], [1.48, .222, .132, 0, 0, C, C, 0], [1.53, .17, .112, 0, 0, C, C, 0],
    [1.56, .11, .09, 0, 0, C, C, 0], [1.58, .072, .07, 0, 0, C, N, .35]], m.jacket);
  rigid(new T.TorusGeometry(.078, .028, 10, 28).rotateX(Math.PI / 2).translate(0, 1.565, .004), m.jacket, C);
  rigid(ball(.11, 0, 1.45, .105, 1.15, .85, .62), m.jacket, C);
  loft([[1.54, .062, .062, 0, 0, N, N, 0], [1.6, .052, .054, 0, 0, N, N, 0], [1.66, .056, .06, 0, 0, N, D, .6]], m.skin);

  // голова с подбородком и скулами
  const skull = [];
  for (let k = 0; k <= 24; k++) {
    const a = k / 24 * Math.PI, r = Math.max(.002, Math.sin(a)), jaw = k < 10 ? .8 + k * .02 : 1;
    skull.push([1.735 - Math.cos(a) * .143, r * .124 * jaw, r * .128 * (k < 7 ? .92 : 1), 0, k < 8 ? -.008 : 0, D, D, 0]);
  }
  loft(skull, m.face);
  rigid(new T.SphereGeometry(.132, 32, 14, 0, Math.PI * 2, 0, 1.2).scale(1, 1.14, 1.05).rotateX(.3).translate(0, 1.74, .007), m.hair, D);
  rigid(ball(.02, 0, 1.718, -.128, .8, 1.2, 1.1), m.skin, D);
  for (const s of [-1, 1]) rigid(ball(.027, s * .124, 1.73, .008, .45, 1.15, .8), m.skin, D);

  arms.forEach(({top, low, hand, s}) => {
    const x = s * .235, T_ = top, L = low;
    // рукав: запястье, локоть, плечо, уходящее внутрь куртки
    loft([[.915, .041, .041, x, 0, L, L, 0], [.96, .046, .046, x, 0, L, L, 0], [1.05, .053, .054, x, 0, L, L, 0], [1.11, .057, .058, x, 0, L, L, 0],
      [1.15, .059, .061, x, 0, L, T_, .2], [1.18, .061, .064, x, 0, L, T_, .5], [1.21, .063, .065, x, 0, L, T_, .8], [1.26, .065, .067, x, 0, T_, T_, 0],
      [1.34, .071, .073, x, 0, T_, T_, 0], [1.42, .078, .08, x, 0, T_, T_, 0], [1.475, .077, .082, s * .226, 0, T_, C, .3],
      [1.515, .062, .07, s * .205, 0, T_, C, .6], [1.545, .02, .03, s * .18, 0, C, C, 0]], m.jacket);
    loft([[.915, .044, .044, x, 0, L, L, 0], [.95, .048, .048, x, 0, L, L, 0]], m.dark);
    // кисть с пальцами
    loft([[.826, .004, .012, x, -.006, hand, hand, 0], [.845, .018, .03, x, -.008, hand, hand, 0], [.875, .024, .038, x, -.004, hand, hand, 0],
      [.905, .025, .033, x, 0, hand, hand, 0], [.93, .03, .032, x, 0, L, L, 0]], m.skin);
    rigid(new T.CapsuleGeometry(.014, .035, 4, 8).rotateX(.7).translate(x - s * .012, .885, -.04), m.skin, hand);
  });
  legs.forEach(({top, low, foot}, i) => {
    const x = (i ? 1 : -1) * .092, U = top, L = low;
    loft([[.085, .053, .055, x, 0, L, foot, .3], [.14, .056, .058, x, 0, L, L, 0], [.24, .064, .068, x, .004, L, L, 0], [.35, .07, .074, x, .006, L, L, 0],
      [.43, .067, .069, x, 0, L, U, .1], [.46, .069, .071, x, 0, L, U, .3], [.49, .072, .074, x, -.002, L, U, .5], [.52, .075, .077, x, 0, L, U, .7],
      [.56, .078, .08, x, 0, U, U, 0], [.68, .088, .09, x, 0, U, U, 0], [.8, .099, .1, x, 0, U, U, 0], [.89, .097, .103, x, 0, U, H, .4],
      [.945, .078, .095, x, 0, U, H, .75], [.975, .02, .04, x, 0, H, H, 0]], m.jeans);
    rigid(new T.CapsuleGeometry(.062, .13, 6, 16).rotateX(Math.PI / 2).scale(1, .82, 1).translate(x, .058, -.05), m.shoe, foot);
    rigid(new T.CapsuleGeometry(.065, .14, 4, 16).rotateX(Math.PI / 2).scale(1.06, .32, 1.04).translate(x, .018, -.05), m.sole, foot);
  });

  // всё в один скелетный меш
  const geo = new T.BufferGeometry(), index = [], mats = [];
  for (const [mat, list] of faces) {
    geo.addGroup(index.length, list.length, mats.length);
    mats.push(mat);
    for (const i of list) index.push(i);
  }
  geo.setIndex(index);
  for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['skinWeight', sw, 4]])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, n));
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
  const mesh = new T.SkinnedMesh(geo, mats);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  group.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  return {group, hips, chest, neck, head, arms, legs};
};