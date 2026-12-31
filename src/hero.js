import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function hero({T, S, C, comp, me, drive}) {
  const clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- Материалы ----------
  function mat(color, w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 25; i++) {
      g.fillStyle = i % 2 ? '#00000014' : '#ffffff10';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    draw?.(g);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new T.MeshLambertMaterial({map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .1});
    m.userData = {photo: true, hd: true};
    return m;
  }
  const oval = (g, x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const face = mat('#d29a76', 512, 256, g => { // лицо в центре на u = 0.75
    g.fillStyle = '#33231a'; g.fillRect(0, 0, 512, 56); g.fillRect(0, 0, 270, 150);
    for (const x of [362, 406]) {
      oval(g, x, 116, 13, 8, '#b98062'); oval(g, x, 117, 10, 5.5, '#f1ece6'); oval(g, x, 117, 5, 5.5, '#4d6478');
      oval(g, x, 117, 2.2, 2.2, '#111'); oval(g, x, 102, 15, 3.2, '#3a2618');
    }
    oval(g, 384, 140, 7, 15, '#c78d6a'); oval(g, 384, 152, 12, 5, '#b87c5c');
    g.fillStyle = '#4a342455';
    for (let i = 0; i < 700; i++) g.fillRect(348 + Math.random() * 72, 156 + Math.random() * 40, 1.4, 1.4);
    oval(g, 384, 170, 19, 4.5, '#99574c'); oval(g, 384, 169, 18, 1.2, '#5e2c28');
  });
  const skin = mat('#d29a76', 64, 64), hair = mat('#33231a', 64, 64), dark = mat('#1d1f24', 64, 64), sole = mat('#e9e7e0', 64, 64);
  const shoe = mat('#2c2f36', 64, 64, g => { g.fillStyle = '#ddd'; for (let y = 8; y < 40; y += 8) g.fillRect(16, y, 32, 3); });
  const jeans = mat('#38506f', 256, 256, g => {
    for (let i = 0; i < 1800; i++) { g.fillStyle = '#ffffff14'; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 7); }
    g.fillStyle = '#c9a35a'; for (const x of [62, 66, 190, 194]) for (let y = 0; y < 256; y += 8) g.fillRect(x, y, 1.5, 5);
  });
  const jacketMat = color => mat(color, 256, 256, g => {
    g.fillStyle = '#0004';
    for (let y = 60; y < 256; y += 62) g.fillRect(0, y, 256, 4);
    g.fillStyle = '#ffffff22';
    for (let y = 65; y < 256; y += 62) g.fillRect(0, y, 256, 3);
    g.fillStyle = '#ddd'; g.fillRect(190, 0, 5, 256); // молния спереди (u = 0.75)
    g.fillStyle = '#0006'; g.fillRect(150, 150, 26, 4); g.fillRect(210, 150, 26, 4);
  });

  // ---------- Скелет и модель ----------
  const lathe = (pts, seg = 18) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  const ball = (r, w = 12, h = 10) => new T.SphereGeometry(r, w, h);
  const limbGeo = (a, b, len) => lathe([[0, -len - b * .5], [b, -len], [b * 1.04, -len * .72], [a * 1.06, -len * .25], [a, 0], [0, a * .6]], 14);
  function makeHero(color) {
    const jacket = jacketMat(color), bones = [];
    const bone = (parent, x, y, z = 0) => { const b = new T.Group(); b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
    const add = (b, geo, m, x = 0, y = 0, z = 0) => { geo.translate(x, y, z); b.userData.parts ||= []; b.userData.parts.push([m, geo]); };
    const group = new T.Group();
    const hips = bone(group, 0, .95);
    add(hips, lathe([[0, -.1], [.13, -.08], [.165, .02], [.15, .1], [0, .11]]).scale(1, 1, .72), jeans);
    add(hips, lathe([[.155, .06], [.157, .11]]).scale(1, 1, .74), dark);
    const chest = bone(hips, 0, .09);
    add(chest, lathe([[0, -.01], [.158, 0], [.152, .12], [.19, .28], [.215, .4], [.2, .47], [.11, .53], [0, .54]], 24).scale(1, 1, .68), jacket);
    add(chest, new T.TorusGeometry(.085, .032, 8, 18).rotateX(Math.PI / 2), jacket, 0, .52);
    add(chest, ball(.11).scale(1.1, .8, .65), jacket, 0, .42, .11); // капюшон
    const neck = bone(chest, 0, .52);
    add(neck, new T.CylinderGeometry(.052, .06, .1, 12), skin, 0, .04);
    const head = bone(neck, 0, .09);
    add(head, ball(.125, 28, 20).scale(1, 1.14, 1.02), face, 0, .085);
    add(head, new T.SphereGeometry(.134, 22, 10, 0, 6.29, 0, 1.15).scale(1, 1.14, 1.04).rotateX(.28), hair, 0, .09, .006);
    add(head, ball(.022, 8, 6).scale(.8, 1.1, 1.2), skin, 0, .065, -.127);
    for (const x of [-.128, .128]) add(head, ball(.028, 8, 8).scale(.5, 1.1, .8), skin, x, .08, .005);
    const arms = [-1, 1].map(s => {
      const top = bone(chest, s * .235, .43);
      add(top, ball(.078), jacket);
      add(top, limbGeo(.07, .052, .28), jacket);
      const low = bone(top, 0, -.29);
      add(low, limbGeo(.054, .041, .24), jacket);
      add(low, new T.CylinderGeometry(.046, .046, .04, 12), dark, 0, -.245);
      const hand = bone(low, 0, -.27);
      add(hand, ball(.045).scale(.8, 1.25, 1), skin, 0, -.035);
      add(hand, new T.CapsuleGeometry(.014, .035, 3, 6).rotateX(.7), skin, -s * .032, -.025, -.028);
      return {top, low, hand, s};
    });
    const legs = [-1, 1].map(s => {
      const top = bone(hips, s * .092, -.04);
      add(top, limbGeo(.097, .066, .41), jeans);
      const low = bone(top, 0, -.42);
      add(low, ball(.067), jeans);
      add(low, limbGeo(.067, .05, .39), jeans);
      const foot = bone(low, 0, -.41);
      add(foot, new T.CapsuleGeometry(.062, .13, 4, 12).rotateX(Math.PI / 2).scale(1, .82, 1), shoe, 0, -.022, -.05);
      add(foot, new T.CapsuleGeometry(.064, .14, 3, 10).rotateX(Math.PI / 2).scale(1.06, .32, 1.04), sole, 0, -.063, -.05);
      return {top, low, foot};
    });
    for (const b of bones) { // по одному мешу на кость и материал
      const sets = new Map();
      for (const [m, g] of b.userData.parts || []) {
        if (!sets.has(m)) sets.set(m, []);
        sets.get(m).push(g.index ? g.toNonIndexed() : g);
      }
      for (const [m, list] of sets) {
        const o = new T.Mesh(mergeGeometries(list), m);
        o.castShadow = true;
        b.add(o);
      }
    }

    // ---------- Анимация ----------
    let phase = 0, air = 0, land = 0, wasAir = false, speed = 0, held = null, gunName = '';
    const turn = (o, x, y, z, k) => {
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.y += wrap(y - o.rotation.y) * k;
      o.rotation.z += (z - o.rotation.z) * k;
    };
    function animate(dt, s) {
      const k = Math.min(1, dt * 14), now = performance.now() / 1000;
      speed = lerp(speed, s.speed, Math.min(1, dt * 8));
      const move = clamp(speed / 1.2, 0, 1) * (s.air ? 0 : 1), run = clamp((speed - 2.6) / 2.6, 0, 1);
      phase += dt * speed * lerp(4.2, 2.3, run) * (s.back ? -1 : 1);
      if (wasAir && !s.air) land = 1;
      wasAir = s.air;
      land = Math.max(0, land - dt * 3.5);
      air = lerp(air, s.air ? 1 : 0, Math.min(1, dt * 10));
      const rising = s.vy > 0, bend = Math.sin(land * Math.PI) * .9 + land * .2;

      legs.forEach((l, i) => {
        const a = phase + i * Math.PI;
        let hip = Math.sin(a) * lerp(.48, .9, run) * move + run * .12;
        let knee = -(Math.max(0, Math.cos(a)) * lerp(.85, 1.75, run) + .06) * move - .03;
        const jHip = rising ? (i ? .25 : .95) : (i ? -.05 : .4), jKnee = rising ? (i ? -.9 : -1.45) : (i ? -.35 : -.6);
        hip = lerp(hip, jHip, air) + bend * .7;
        knee = lerp(knee, jKnee, air) - bend * 1.35;
        turn(l.top, hip, 0, 0, k);
        turn(l.low, knee, 0, 0, k);
        turn(l.foot, clamp(-(hip + knee) * .7, -.7, .7), 0, 0, k);
      });
      const breathe = Math.sin(now * 1.8);
      hips.position.y = .95 + (Math.abs(Math.cos(phase)) - .5) * lerp(.05, .11, run) * move - bend * .2;
      turn(hips, 0, -Math.sin(phase) * .09 * move, 0, k);
      turn(chest, -move * .06 - run * .2 - bend * .35 + breathe * .012 * (1 - move), Math.sin(phase) * lerp(.14, .24, run) * move, 0, k);
      turn(head, s.aim ? s.pitch * .5 : run * .12 + bend * .2, s.aim ? 0 : -Math.sin(phase) * .1 * move + Math.sin(now * .5) * .18 * (1 - move), 0, k);
      arms.forEach((a, i) => {
        const swing = -Math.sin(phase + i * Math.PI);
        let x = swing * lerp(.42, 1, run) * move, z = a.s * (.09 + breathe * .012), elbow = .14 + move * lerp(.22, 1.35, run) + Math.max(0, swing) * .25 * move;
        x = lerp(x, rising ? .9 : .35, air);
        z = lerp(z, a.s * (rising ? .35 : .95), air);
        elbow = lerp(elbow, .55, air);
        if (s.aim && (a.s > 0 || s.two)) {
          x = 1.22 + s.pitch + s.kick * 3 + run * .2;
          elbow = .34 + s.kick * 2;
          z = a.s > 0 ? -.08 : .55;
        }
        turn(a.top, x, 0, z, k);
        turn(a.low, elbow, 0, 0, k);
      });
    }
    function weapon(name) {
      if (name === gunName) return;
      const model = name && window.gunModel?.(name);
      if (name && !model) return;
      gunName = name;
      if (held) arms[1].hand.remove(held);
      held = model || null;
      if (held) {
        held.visible = true;
        held.position.set(0, -.1, -.08);
        held.rotation.set(-Math.PI / 2, 0, 0);
        arms[1].hand.add(held);
      }
    }
    return {group, animate, weapon};
  }

  // Поворот в сторону движения
  function drivePose(h, dt, baseYaw, vx, vz, s) {
    let rel = 0;
    s.back = false;
    if (s.speed > .6) {
      rel = wrap(Math.atan2(-vx, -vz) - baseYaw);
      if (Math.abs(rel) > 2.1) { s.back = true; rel = wrap(rel + Math.PI); }
    }
    if (s.aim) rel = clamp(rel, -.35, .35);
    h.group.rotation.y += wrap(rel - h.group.rotation.y) * Math.min(1, dt * 12);
    h.animate(dt, s);
  }

  // ---------- Свой персонаж ----------
  const man = S.children.find(o => o.isGroup && o.children[0]?.geometry?.parameters?.width === .6);
  const own = makeHero('#2f5d43');
  man?.add(own.group);
  const prev = me.clone(), dir = new T.Vector3();

  // ---------- Онлайн ----------
  const peers = new Set();
  const extra = window.netExtra, peer = window.netPeer, gone = window.netGone;
  let mine = [0, '', 0, 0];
  window.netExtra = () => ({...(extra?.() || {v: []}), h: mine});
  window.netPeer = (p, e) => {
    peer?.(p, e);
    if (!p.hero) {
      const n = [...p.nick].reduce((s, c) => s + c.charCodeAt(0), 0);
      p.hero = makeHero(['#8c2f2f', '#2f4f8c', '#8c6a1f', '#5a2f7a', '#1f6f73', '#444a52'][n % 6]);
      for (const c of p.man.children) c.visible = false;
      p.man.add(p.hero.group);
      p.last = p.g.position.clone();
      peers.add(p);
    }
    if (Array.isArray(e?.h)) p.heroState = e.h;
  };
  window.netGone = p => { peers.delete(p); gone?.(p); };

  setTimeout(() => {
    const before = S.onBeforeRender;
    let last = performance.now();
    S.onBeforeRender = (...args) => {
      before.apply(S, args);
      const now = performance.now(), dt = Math.min((now - last) / 1000, .05);
      if (dt < .004) return;
      last = now;
      if (man) {
        for (const c of man.children) c.visible = c === own.group;
        const vx = (me.x - prev.x) / dt, vz = (me.z - prev.z) / dt, vy = (me.y - prev.y) / dt;
        prev.copy(me);
        const g = window.gunState?.() || {};
        const s = {speed: Math.min(8, Math.hypot(vx, vz)), vy, air: (me.alt || 0) - (me.floor || 0) > .12, aim: g.aiming > 0,
          two: g.two, kick: g.kick || 0, pitch: 0};
        C.getWorldDirection(dir);
        s.pitch = clamp(Math.asin(dir.y) + .1, -.7, .7);
        mine = [s.air ? 1 : 0, g.name || '', s.aim ? 1 : 0, g.two ? 1 : 0];
        if (man.visible && !drive()) {
          own.weapon(g.name || '');
          drivePose(own, dt, man.rotation.y, vx, vz, s);
          man.updateMatrixWorld(true);
        }
      }
      for (const p of peers) {
        const vx = (p.g.position.x - p.last.x) / dt, vz = (p.g.position.z - p.last.z) / dt, vy = (p.g.position.y - p.last.y) / dt;
        p.last.copy(p.g.position);
        const [air, name, aim, two] = p.heroState || [];
        p.hero.weapon(String(name || ''));
        drivePose(p.hero, dt, p.man.rotation.y, vx, vz, {speed: Math.min(8, Math.hypot(vx, vz)), vy, air: !!air, aim: !!aim, two: !!two, kick: 0, pitch: 0});
        p.g.updateMatrixWorld(true);
      }
    };
  }, 10);
}