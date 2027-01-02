import os, re, json, base64, urllib.request

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'winter-game-build'})
    return urllib.request.urlopen(req, timeout=60).read()
def read(p): return open(p, encoding='utf-8').read()
def write(p, s): open(p, 'w', encoding='utf-8').write(s)
def edit(path, old, new):
    if not os.path.exists(path): return
    s = read(path)
    if old not in s: print('НЕ НАЙДЕНО в', path, ':', old)
    write(path, s.replace(old, new, 1))
def cut(path, pattern, new):
    if not os.path.exists(path): return
    s, n = re.subn(pattern, lambda m: new, read(path), count=1, flags=re.S)
    if not n: print('НЕ НАЙДЕНО в', path, ':', pattern)
    write(path, s)

url = os.environ.get('CAR_URL', '')
write('src/carmodel.js', 'export default "' + (base64.b64encode(get(url)).decode() if url else '') + '"')
write('src/tex.js', 'export default {}')
write('src/wartex.js', 'export default {}')
icons = {}
for n in ('car sun-moon tablet radio settings truck swords log-in log-out chevrons-up feather arrow-up arrow-down '
          'crosshair hammer target rocket bomb eye moon x flame siren shield map-pin locate-fixed arrow-down-to-line thermometer').split():
    try: icons[n] = get(f'https://unpkg.com/lucide-static@0.460.0/icons/{n}.svg').decode()
    except Exception as e: print('FAIL icon', n, e)
write('src/icons.js', 'export default ' + json.dumps(icons))

# режим "Война"
if os.path.exists('src/war.js') and os.path.exists('src/warfx.js'):
    w = 'src/war.js'
    edit(w, 'const BUDGET = 10000, units = [];', 'const BUDGET = 10000, units = [], fx = warfx({T});')
    s = read(w)
    s = re.sub(r'const house = \(x, z\) => .*', 'const house = (x, z) => fx.house(x, z);', s)
    s = re.sub(r'const blocked = \(x, z\) => .*', 'const blocked = (x, z) => fx.blocked(x, z);', s)
    write(w, "import {warfx} from './warfx.js';\n" + s)
    edit(w, 'model(u);\n', 'model(u); fx.dress(u);\n')
    edit(w, 'if (!flying && blocked(u.pos.x - Math.sin(a) * (step + 2.5), u.pos.z - Math.cos(a) * (step + 2.5))) continue;',
         'if (!flying && !blocked(u.pos.x, u.pos.z) && blocked(u.pos.x - Math.sin(a) * (step + .6), u.pos.z - Math.cos(a) * (step + .6))) continue;')
    edit(w, 'else move(u, x, z, dt);', 'else { const w = fx.way(u); move(u, w.x - u.pos.x, w.z - u.pos.z, dt); }')
    edit(w, 'u.g.traverse(o => { if (o.isMesh) o.material = dark; });', 'fx.undress(u); u.g.traverse(o => { if (o.isMesh) o.material = dark; });')
    edit(w, 'function sim(dt) {', 'function sim(dt) { fx.tick(units, C);')

# двери и проход через пробоины
edit('src/city.js', 'const entrance = f === 0 && h >= 9 && len > 14 && i % 5 === 2;',
     'const entrance = f === 0 && window.isDoor?.(p, j, h, i);')
door = '''window.isDoor = (p, j, h, i) => {
    const len = k => Math.hypot(p[(k + 1) % p.length][0] - p[k][0], p[(k + 1) % p.length][1] - p[k][1]);
    const l = len(j);
    if (h >= 9 && p.some((q, k) => len(k) > 14)) return l > 14 && i % 5 === 2;
    return i === Math.max(1, Math.round(l / 3.2)) >> 1 && p.every((q, k) => len(k) <= l);
  };
  function nearest() { return null; }
'''
p = 'src/podezd.js'
cut(p, r'function nearest\(\) \{.*?(?=  button\.onclick)', door)
edit(p, "button.style.display = door ? 'block' : 'none';", "button.style.display = 'none';")
edit(p, 'level += (ground - level) * .35;', 'me.floor = ground;')
edit(p, 'const damaged = new Set();', '''const damaged = new Set();
  window.holed = (x, z, feet) => [.5, 1.3].every(h => [...damaged].some(o =>
    o.hits.some(q => Math.hypot(q.x - x, q.y - feet - h, q.z - z) < q.r + .15)));''')
edit(p, 'const houses = MAP.b.map(([h, p]) => {', 'const houses = MAP.b.map(([h, p, , type]) => {')
edit(p, 'hits: [], built: null};', 'hits: [], built: null, type};')
edit(p, 'const cell = o.w * o.d > 1500 ? 4 : 2, doorZ = Math.min(3.6, hd - .8);',
     'const cell = o.w * o.d > 1500 ? 4 : 2, doorZ = Math.min(3.6, hd - .8);\n    if (o.type && window.placePlan) { window.placePlan(o, box, M, {floors, fh, hd}); return parts; }')
edit(p, 'const next = [...damaged].filter(o => o !== entered && far(o) < 100).sort((a, b) => far(a) - far(b)).slice(0, 4);',
     'const next = [...new Set([...damaged, ...houses.filter(o => o.type)])].filter(o => o !== entered && far(o) < (o.type ? 45 : 100)).sort((a, b) => far(a) - far(b)).slice(0, 4);')
edit('src/fly.js', 'let floor = 0;', 'let floor = me.floor || 0;')
edit('src/fly.js', '} else vy = 0;', '} else { vy = 0; alt = floor; }')
edit('src/game.js', 'if (p.alt > (a.h || 15)) continue;', 'if (p.alt >= (a.h || 15) - .6) continue;')
edit('src/game.js', 'if (d < r && d > 0) {',
     'if (d < r && d > 0 && !(p === me && window.holed?.(a[0] + x * t, a[1] + z * t, p.alt || 0))) {')

# одна школа и перенос магазина
moves = r'''{
  const mid = b => [b[1].reduce((s, q) => s + q[0], 0) / b[1].length, b[1].reduce((s, q) => s + q[1], 0) / b[1].length];
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const size = b => Math.abs(b[1].reduce((s, q, i) => { const n = b[1][(i + 1) % b[1].length]; return s + q[0] * n[1] - n[0] * q[1]; }, 0));
  const drop = b => { b[3] = undefined; places.delete(b); };
  const schools = [...places.keys()].filter(b => b[3] === 'school' && mid(b)[0] > W([1000, 0])[0]);
  schools.sort((a, b) => mid(a)[0] - mid(b)[0]);
  for (const b of schools.slice(1)) if (gap(mid(b), mid(schools[0])) > 60) drop(b);
  const old = [...places.keys()].find(b => b[3] === 'shop' && gap(mid(b), W([1014, 354])) < 70);
  if (old) {
    const c = mid(old), t = [c[0] - 19, c[1] - 45];
    const next = MAP.b.filter(b => !b[3] && b !== old && gap(mid(b), t) < 60 && polyDist(t[0], t[1], b[1]) < 14).sort((a, b) => size(b) - size(a))[0];
    if (next) { drop(old); next[3] = 'shop'; places.set(next, 'shop'); }
  }
}

// ---------- Отдельные интерьеры ----------'''
edit('src/places.js', '// ---------- Отдельные интерьеры ----------', moves)

# по одному переходу с двумя столбами по краям дороги
cross = r'''function crossing(point, lights) {
    const list = near(point[0], point[1], 30).filter(s => s.w >= 4).sort((a, b) => segDist(...point, a.a, a.b) - segDist(...point, b.a, b.b));
    if (!list.length) return;
    const dirOf = s => { const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1; return [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l, l]; };
    const closest = (s, p) => {
      const [dx, dz, l] = dirOf(s), t = Math.max(0, Math.min(l, (p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dz));
      return [s.a[0] + dx * t, s.a[1] + dz * t];
    };
    const main = list[0], [tx, tz] = dirOf(main), c = closest(main, point);
    let lo = -main.w / 2, hi = main.w / 2;
    for (const s of list) { // вторая проезжая часть той же дороги
      const [dx, dz] = dirOf(s), q = closest(s, c);
      if (Math.abs(dx * tx + dz * tz) < .9 || Math.hypot(q[0] - c[0], q[1] - c[1]) > 22) continue;
      const off = -(q[0] - c[0]) * tz + (q[1] - c[1]) * tx;
      lo = Math.min(lo, off - s.w / 2);
      hi = Math.max(hi, off + s.w / 2);
    }
    const angle = Math.atan2(tx, tz), y = ground(c[0], c[1]);
    for (let off = lo + .6; off < hi; off += 1.1) mesh(stripeGeo, stripe, c[0] - tz * off, y + .125, c[1] + tx * off, angle).scale.set(.55, 1, 4);
    for (const off of [lo - .8, hi + .8]) {
      const x = c[0] - tz * off, z = c[1] + tx * off;
      mesh(new T.CylinderGeometry(.07, .09, 3.4, 8), pole, x, y + 1.7, z);
      if (lights) {
        mesh(new T.BoxGeometry(.4, 1.05, .3), pole, x, y + 3.7, z, angle);
        for (let k = 0; k < 3; k++) for (const front of [-.17, .17])
          mesh(new T.SphereGeometry(.11, 10, 8), lamps[k], x + tx * front, y + 4.02 - k * .32, z + tz * front);
      } else mesh(new T.PlaneGeometry(.8, .8), pedestrian, x, y + 2.9, z, angle);
    }
  }
  const single = pts => pts.filter((p, i) => !pts.slice(0, i).some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 110));
  single(LIGHTS).forEach(p => crossing(p, true));
  single(ZEBRAS).forEach(p => crossing(p, false));'''
cut('src/places.js', r'function crossing\(point, lights\) \{.*?ZEBRAS\.forEach\(p => crossing\(p, false\)\);', cross)

# карта
edit('src/world.js', "HILLS.forEach(h => line(h.p, h.r * 1.6, '#e8cf4a99'));",
     "HILLS.forEach(h => [[1.6, '#d5dce4'], [1.1, '#c9d2dc'], [.6, '#bcc7d3']].forEach(([k, c]) => line(h.p, h.r * k, c)));")
edit('src/world.js', "line(BR, HALF * 2, '#d22');", "line(BR, 12, '#555');")
edit('app/src/main/assets/index.html', "b.strokeStyle = '#555'; MAP.r.forEach(([w, p]) => { b.lineWidth = w; path(p); b.stroke(); });",
     "b.strokeStyle = '#555'; MAP.r.forEach(([w, p]) => { b.lineWidth = w; path(p); b.stroke(); });\n  window.mapIcons?.(b);")

# оружие
g_ = 'src/guns.js'
edit(g_, 'if (oldRig) C.remove(oldRig);', '''setTimeout(() => {
    for (const o of [...C.children]) if (o.isGroup && o.children.filter(c => c.isGroup).length === 4) C.remove(o);
  });''')
edit(g_, 'aiming = 1.2;', 'aiming = 1.2;\n    C.getWorldDirection(dir); window.onShot?.(gun.name, gun.mag, C.position, dir);')
edit(g_, 'arsenal.onclick = ', '''window.gunState = () => ({name: gun.name, aiming, kick, two: hands[1].visible});
  window.gunModel = n => { const found = list.find(o => o.name === n); if (!found) return null; const c = found.m.clone(); c.visible = true; return c; };
  arsenal.onclick = ''')

# онлайн: техника и дроны
edit('src/vehicles.js', 'const made = {}, cam = V(), look = V();', '''const made = {}, cam = V(), look = V();
  window.myVehicles = () => Object.values(made);
  window.makeVehicle = n => n === 'Танк' ? new Tank() : new Katyusha();''')
edit('src/drones.js', '// Дома для столкновений', 'window.droneTypes = () => list;\n  // Дома для столкновений')
edit('src/drones.js', 'night = false, deadTime = 0, timer = 0;', '''night = false, deadTime = 0, timer = 0;
  window.myDrone = () => drone && state !== 'hand' && !drone.dead ? drone : null;''')
edit('src/net.js', "send({t: 's', x:", "send({t: 's', e: window.netExtra?.(), x:")
edit('src/net.js', 'p.seen = performance.now();', 'p.seen = performance.now();\n      window.netPeer?.(p, d.e);')
edit('src/net.js', 'S.remove(p.g);', 'S.remove(p.g);\n    window.netGone?.(p);')
edit('src/net.js', 'd: drive() ? 1 : 0,', "d: drive() || document.body.classList.contains('veh') ? 1 : 0,")

g = read('src/game.js')
for name, args in (('vehicles', '{T, S, C, comp, me, drive: () => driving}'), ('war', '{T, S, C, comp}'),
                   ('city', '{T, S, C, comp}'), ('guns', '{T, S, C, comp, drive: () => driving}'),
                   ('net', '{T, S, C, comp, me, car, drive: () => driving}'), ('netsync', '{T, S, comp}'),
                   ('hero', '{T, S, C, comp, me, drive: () => driving}'), ('hud', '')):
    if os.path.exists(f'src/{name}.js'):
        g += f"\nimport {{{name}}} from './{name}.js'; {name}({args});\n"
if os.path.exists('src/places.js'):
    g += "\nimport {setup as places} from './places.js'; places({T, S, C, comp, grid});\n"
write('src/game.js', g)
if os.path.exists('src/gfx.js'):
    for color in ('0x9bbbdd', '0xe08860', '0xff8840'):
        edit('src/game.js', f'new T.Color({color})', f'(window.c{color} ||= new T.Color({color}))')
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {gfx} from './gfx.js'; gfx({T, S, comp});\n")
if os.path.exists('src/trees.js'):
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {trees as forest} from './trees.js'; setTimeout(() => forest({T, S, C, comp, trunk, crown}), 100);\n")
if os.path.exists('src/interior.js'):
    write('src/podezd.js', read('src/interior.js'))
# убираем фризы: интерьер строится порциями
p = 'src/podezd.js'
edit(p, 'function plan(o) {', 'function* plan(o) {')
edit(p, 'const x0 = -o.w / 2 + i * size, well = stairs(i), seed', 'yield;\n        const x0 = -o.w / 2 + i * size, well = stairs(i), seed')
edit(p, 'const x0 = -o.w / 2 + i * size, cx = x0 + size / 2, well', 'yield;\n        const x0 = -o.w / 2 + i * size, cx = x0 + size / 2, well')
edit(p, 'o.poly.forEach((a, j) => {', 'for (const [j, a] of o.poly.entries()) { yield;')
edit(p, 'if (l < .3) return;', 'if (l < .3) continue;')
edit(p, '    });\n    // перегородки, мебель', '    }\n    // перегородки, мебель')
cut(p, r'function build\(o\) \{.*?(?=  function unload)', '''let job = null;
  function build(o) { job = {o, steps: plan(o)}; }
  function work() {
    if (!job) return;
    if (job.steps) {
      const from = performance.now();
      let step;
      do step = job.steps.next(); while (!step.done && performance.now() - from < 4);
      if (!step.done) return;
      job.built = {group: new T.Group(), parts: step.value, map: new Map()};
      job.todo = [...new Set(step.value.map(q => q.m))];
      job.steps = null;
      return;
    }
    if (job.todo.length) { rebuild(job.built, job.todo.pop()); return; }
    const o = job.o, built = o.built = job.built;
    built.group.position.set(o.x, 0, o.z);
    built.group.rotation.y = Math.atan2(-o.uz, o.ux);
    S.add(built.group);
    built.group.updateMatrixWorld(true);
    for (const hit of o.hits) damage(o, hit);
    job = null;
  }
''')
edit(p, 'queue = next.filter(o => !o.built);', 'queue = next.filter(o => !o.built && o !== job?.o);')
edit(p, 'if (queue.length) build(queue.shift());', 'if (!job && queue.length) build(queue.shift());\n    work();')
# реже обходим всю сцену
edit('src/perf.js', 'setInterval(apply, 1000);', 'setInterval(apply, 5000);')
edit('src/photo.js', '      upgrade();\n      if (version', '      if (tick % 600 === 1) upgrade();\n      if (version')
edit('src/hd.js', 'if (ready && tick % 60 === 0) scan();', 'if (ready && tick % 600 === 0) scan();')
edit('src/gfx.js', 'setInterval(improve, 3000);', 'setInterval(improve, 15000);')
# сеть: урон по технике и меню
edit('src/net.js', 'setInterval(() => packet(0xc0, []), 20000);', 'setInterval(() => packet(0xc0, []), 20000);\n  window.netSend = send; window.netId = id;')
edit('src/net.js', "else if (d.t === 'c') say(String(d.m).slice(0, 60), false);",
     "else if (d.t === 'c') say(String(d.m).slice(0, 60), false);\n    else window.netMsg?.(d);")
edit('src/net.js', 'window.netPeer?.(p, d.e);', 'p.id = d.id; window.netPeer?.(p, d.e);')
edit('src/vehicles.js', 'if (b.parentElement === row) continue;', "if (b.parentElement === row || b.closest('#mainmenu')) continue;")
if os.path.exists('src/air.js'):
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {air} from './air.js'; setTimeout(() => air({T, S, C, comp, me, car, drive: () => driving}), 200);\n")
# арсенал и прицелы
p = 'src/guns.js'
edit(p, 'for (const g of list) g.ammo = g.mag;', 'window.moreGuns?.(list, {T, model, side, tube, M});\n  for (const g of list) g.ammo = g.mag;')
edit(p, 'choose(gun);', "Object.assign(menu.style, {gridTemplateColumns: 'repeat(4,1fr)', maxHeight: '80vh', overflow: 'auto', width: '80vw'});\n  choose(gun);")
edit(p, "!['Кувалда', 'Пистолет', 'Динамит']", "!['Кувалда', 'Пистолет', 'Desert Eagle', 'Динамит']")
edit(p, "aim.style.display = g.scope ? 'block' : 'none';", "aim.style.display = g.sight ? 'block' : 'none';")
edit(p, "aim.style.display = onFoot && gun.scope ? 'block' : 'none';", "aim.style.display = onFoot && gun.sight ? 'block' : 'none';")
edit(p, 'if (scoped && C.fov !== 16) { C.fov = 16; C.updateProjectionMatrix(); }',
     'const fov = scoped && window.sightFov?.(gun);\n    if (fov && C.fov !== fov) { C.fov = fov; C.updateProjectionMatrix(); }')
edit(p, '!man?.visible && !scoped;', "!man?.visible && !(scoped && gun.sight?.startsWith('x'));")
edit(p, "scope.style.display = scoped && onFoot ? 'block' : 'none';", "scope.style.display = 'none';\n    window.sightOverlay?.(scoped && onFoot ? gun : null, view);")
edit(p, 'flash.position.set(0, .02, ', 'flash.position.set(0, .02, gun.muzzle ? gun.muzzle : ')
edit('src/net.js', 'const DAMAGE = {', 'const DAMAGE = {...window.gunDamage, ')
edit('src/air.js', "{'Пистолет': 2,", "{...window.gunPower, 'Пистолет': 2,")
edit('src/air.js', 'window.boardAir = board;', 'window.boardAir = board;\n  window.netTargets = targets;')
# танк: оптика и попадания по игрокам
p = 'src/vehicles.js'
edit(p, 'C.lookAt(look);', 'C.lookAt(look); window.tankView?.(current, C);')
edit(p, '(e.clientX - lx) * .005', '(e.clientX - lx) * (window.tankZoom ? .0012 : .005)')
edit(p, '(e.clientY - ly) * .004', '(e.clientY - ly) * (window.tankZoom ? .0008 : .004)')
edit(p, 'const wall = wallAt(p), floor = p.y <= ground(p.x, p.z, p.y);',
     'const wall = wallAt(p), floor = p.y <= ground(p.x, p.z, p.y);\n      if (window.netHit?.(p, o.v, rocket)) { o.mesh.visible = false; window.blast?.(p, rocket ? 4 : 1.5); return; }')
if os.path.exists('src/arsenal.js'):
    open('src/game.js', 'a', encoding='utf-8').write("\nimport './arsenal.js';\n")
# новая модель персонажа
if os.path.exists('src/skin.js'):
    cut('src/hero.js', r'const group = new T\.Group\(\);\s*const hips = bone.*?(?=// ---------- Анимация)',
        'const {group, hips, chest, neck, head, arms, legs} = window.heroBody(T, {jacket, jeans, skin, face, hair, dark, shoe, sole});\n    ')
    open('src/game.js', 'a', encoding='utf-8').write("\nimport './skin.js';\n")
# чёрный клин в прицеле
edit('src/arsenal.js', 'g.arc(x, y, R, 0, 7, true)', 'g.arc(x, y, R, 0, Math.PI * 2, true)')
# фикс фризов
p = 'src/podezd.js'
# строим интерьер мелкими шагами и облегчаем скругления
edit(p, 'const y = f * fh, m = M.paper[(o.index + j + f) % 3]', 'yield; const y = f * fh, m = M.paper[(o.index + j + f) % 3]')
edit(p, 'new RoundedBoxGeometry(w, h, d, 2,', 'new RoundedBoxGeometry(w, h, d, 1,')
# попадание прячет только задетые детали, без пересборки
edit(p, 'for (const q of list) { p.set(q.p, at * 3); n.set(q.n, at * 3); col.set(q.col, at * 3); uv.set(q.uv, at * 2); at += q.p.length / 3; }',
     'for (const q of list) { q.at = at; q.len = q.p.length / 3; p.set(q.p, at * 3); n.set(q.n, at * 3); col.set(q.col, at * 3); uv.set(q.uv, at * 2); at += q.len; q.p = q.n = q.uv = q.col = null; }')
edit(p, 'geo.computeBoundingSphere();\n    let mesh', 'geo.computeBoundingSphere();\n    for (const q of list) q.geo = geo;\n    let mesh')
cut(p, r'function damage\(o, hit\) \{.*?(?=let job = null;)', '''function damage(o, hit) {
    toLocal(o, hit);
    const dirty = new Set();
    for (const q of o.built.parts) {
      if (!q.alive || (q.kind === 'floor' && q.y < .3)) continue;
      if (Math.hypot(Math.max(0, Math.abs(local.x - q.x) - q.w / 2), Math.max(0, Math.abs(local.y - q.y) - q.h / 2),
        Math.max(0, Math.abs(local.z - q.z) - q.d / 2)) >= hit.r * .8) continue;
      q.alive = false;
      q.geo.attributes.position.array.fill(0, q.at * 3, (q.at + q.len) * 3);
      dirty.add(q.geo);
    }
    for (const g of dirty) g.attributes.position.needsUpdate = true;
  }
  ''')
# фасадные детали: прячем только те, в которые попали
edit('src/city.js', 'last.x = 1e9;', '''for (const o of [detail, dishes]) {
      const a = o.instanceMatrix.array;
      for (let i = 0; i < o.count; i++) {
        const k = i * 16;
        if (Math.hypot(a[k + 12] - at.x, a[k + 13] - at.y, a[k + 14] - at.z) < r + .4) a.fill(0, k, k + 11);
      }
      o.instanceMatrix.needsUpdate = true;
    }''')
# очереди разрушают стены чуть реже
edit('src/guns.js', 'count % (gun.every || 1) === 0', 'count % (gun.auto ? 5 : 1) === 0')
if os.path.exists('src/cine.js'):
    edit('src/air.js', 'window.boardAir = board;', 'window.boardAir = board;\n  window.myCraft = () => craft;')
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {cine} from './cine.js'; setTimeout(() => cine({T, S, C, comp}), 900);\n")
# выбор режима графики из 4 вариантов
cut('src/cine.js', r"b\.textContent = 'Качество: ' \+ LEVELS\[q\];", "b.textContent = 'Режим графики';")
cut('src/cine.js', r"b\.onclick = \(\) => \{.*?location\.reload\(\);\s*\};", '''b.onclick = () => {
      document.getElementById('mainmenu')?.classList.remove('open');
      const box = document.body.appendChild(document.createElement('div'));
      box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;display:flex;flex-direction:column;gap:8px;width:240px;background:#0b0f18f2;padding:14px;border-radius:16px';
      const add = (text, fn, on) => {
        const e = box.appendChild(document.createElement('button'));
        e.textContent = text;
        if (on) e.style.background = '#2a7';
        e.onclick = fn;
      };
      LEVELS.forEach((name, n) => add(name, () => {
        try { localStorage.setItem('cine', name); localStorage.setItem('gfx', JSON.stringify(PRESETS[n])); } catch (e) {}
        location.reload();
      }, n === q));
      add('Закрыть', () => box.remove());
    };''')

# двери свободны, лестницы во всю ширину
p = 'src/podezd.js'
edit(p, 'const doorZ = Math.min(3.6, hd - .9);',
     'const doorZ = Math.min(3.6, hd - .9);\n    const doorAt = k => stairs(k) || stairs(k - 1) ? doorZ : Math.min(2.1, hd - .9);')
edit(p, 'a + .08, b - .08, doorZ);', 'a + .08, b - .08, doorAt(i));')
edit(p, 'y + 1.1, doorZ + s,', 'y + 1.1, doorAt(i) + s,')
edit(p, 'y + 2.2, doorZ,', 'y + 2.2, doorAt(i),')
edit(p, 'y + 1.12, doorZ + .62,', 'y + 1.12, doorAt(i) + .62,')
edit(p, 'item(M.metal, -size / 2 + .16, 1.5, 3.4, .14, .8, .6);', 'item(M.metal, -size / 2 + .55, 1.5, hd - .22, .6, .8, .14);')
edit(p, 'item(M.paint, size / 2 - .18, .9 + b * .25, 3.1 + a * .32, .14, .22, .29);', 'item(M.paint, .68 + a * .3, .9 + b * .25, hd - .22, .28, .22, .14);')
edit(p, 'item(M.books, .9, 1.75, .09, .55, .42, .03);', '')
edit(p, 'if (fits(R - .45, hd - 1.5, .6, 1.6)) {', 'if ((i === count - 1 || Math.abs(doorAt(i + 1) - (hd - 1.5)) > 1.5) && fits(R - .45, hd - 1.5, .6, 1.6)) {')
edit(p, 'if (fits(L + .3, hd - 1.5, .4, 1.2)) {', 'if ((i === 0 || Math.abs(doorAt(i) - (hd - 1.5)) > 1.3) && fits(L + .3, hd - 1.5, .4, 1.2)) {')
edit(p, 'box(M.stair, cx - .75, low - .09, z, 1.4,', 'box(M.stair, cx - size / 4, low - .09, z, size / 2 + .02,')
edit(p, 'box(M.stair, cx + .75, low + fh / 2 - .09, -z, 1.4,', 'box(M.stair, cx + size / 4, low + fh / 2 - .09, -z, size / 2 + .02,')
edit(p, "box(M.metal, cx - .06, low + .48, z, .03, .96, .03, 'deco', 'cyl');", '')
edit(p, 'box(M.wood, cx - .06, low + .98, z, .08, .06, .57);', '')
edit(p, '(-2.75 - hd) / 2, size - .1, .18,', '(-2.75 - hd) / 2, size, .18,')

# деревья в зелёных зонах
if os.path.exists('src/green.js') and os.path.exists('src/trees.js'):
    t = 'src/trees.js'
    edit(t, 'const total = crown.instanceMatrix.count + 7, NEAR = 350;', 'const total = 14000, NEAR = 450;')
    edit(t, 'const a = crown.instanceMatrix.array;', 'const a = window.greenMatrices(crown, C, farRange);')
    edit(t, 'for (let i = 0; i < crown.count; i++) {', 'for (let i = 0; i < a.length / 16; i++) {')
    edit(t, '(version !== crown.instanceMatrix.version ||', '(version !== crown.instanceMatrix.version + (window.treeCut || 0) ||')
    edit(t, 'version = crown.instanceMatrix.version;', 'version = crown.instanceMatrix.version + (window.treeCut || 0);')
    open('src/game.js', 'a', encoding='utf-8').write("\nimport './green.js';\n")
if os.path.exists('src/zyuz.js'):
    p = 'src/guns.js'
    edit(p, 'from.copy(C.position);', 'from.copy(C.position);\n    if (window.customShot?.(gun, from, dir)) return;')
    edit(p, "'Desert Eagle', 'Динамит']", "'Desert Eagle', 'Динамит', 'Зюзикен', 'Бутылка после зюзикен']")
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {zyuz} from './zyuz.js'; setTimeout(() => zyuz({T, S, C, comp, me}), 1200);\n")
if os.path.exists('src/cull.js'):
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {cull} from './cull.js'; cull({T, S, C, comp});\n")
if os.path.exists('src/drifts.js'):
    edit('src/photo.js', 'drifts.count = n;', 'drifts.count = 0;')
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {drifts} from './drifts.js'; setTimeout(() => drifts({T, S, C, comp}), 1500);\n")
if os.path.exists('src/swat.js'):
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {swat as swatCar} from './swat.js'; setTimeout(() => swatCar({T, S, C, comp, car, drive: () => driving}), 2000);\n")
# иконка
if os.path.exists('tools/icon.py'):
    exec(open('tools/icon.py', encoding='utf-8').read())
    edit('app/src/main/AndroidManifest.xml', '<application android:label=', '<application android:icon="@mipmap/ic_launcher" android:label=')

# шрифт
faces = ''
for subset, rng in (('cyrillic', 'U+0400-045F,U+0490-0491'), ('latin', 'U+0000-00FF,U+2000-206F')):
    for weight in (500, 700):
        try:
            data = get(f'https://cdn.jsdelivr.net/npm/@fontsource/oswald@5.0.8/files/oswald-{subset}-{weight}-normal.woff2')
            faces += f"@font-face{{font-family:Oswald;font-weight:{weight};unicode-range:{rng};src:url(data:font/woff2;base64,{base64.b64encode(data).decode()})}}\n"
        except Exception as e:
            print('FAIL font', e)
write('app/src/main/assets/font.css', faces)
h = 'app/src/main/assets/index.html'
edit(h, 'https://fonts.googleapis.com/css2?family=Montserrat:wght@600;900&display=swap', 'font.css')
edit(h, 'font-family:Montserrat,sans-serif!important', "font-family:Oswald,'Roboto Condensed',sans-serif!important")

# заставка и меню
if os.path.exists('app/src/main/assets/intro.js'):
    edit(h, '<div id="ui">', '<script src="intro.js"></script>\n<div id="ui">')
    cut(h, r'// Заставка.*?(?=</script>)', "// Заставка\nif (store(window.sessionStorage, 'run')) start(); else window.playIntro().then(() => show('menu'));\n")

# жёлтый конус фар и второе солнце
edit('src/game.js', 'car.add(head, head.target, beam);', 'car.add(head, head.target);')
edit('src/game.js', 'orb.material.color.copy(sun.color).multiplyScalar(5);', 'orb.material.color.copy(sun.color).multiplyScalar(5); orb.visible = !window.cineOn;')
edit('src/cine.js', 'if (!q) return;', 'if (!q) return; window.cineOn = true;')
cut('src/cine.js', r'// блики объектива.*?(?=// цветокоррекция)', '')

# овал вокруг прицела
cut('src/arsenal.js', r"const lens = g\.createRadialGradient.*?(?=if \(type === 'x4'\))", '')
edit('src/arsenal.js', '[M.black, new T.TorusGeometry(.03, .0045, 8, 28).translate(0, y, 0)], ', '')

# лишняя площадка посреди пролёта
p = 'src/podezd.js'
edit(p, 'if (!hole || !f) slab(m,', 'const rear = well && zs[k + 1] <= -2.7;\n            if ((!hole && !rear) || !f) slab(m,')
edit(p, 'if (!hole || f === floors - 1) slab(M.ceil,', 'if ((!hole && !rear) || f === floors - 1) slab(M.ceil,')

# лаги у магазинов
edit(p, 'floors = Math.min(o.w * o.d > 900 ? 3 : 9,', "floors = o.type === 'shop' ? 1 : Math.min(o.w * o.d > 900 ? 3 : 9,")
edit(p, 'for (let b = 0; b < stepsZ; b++) {', 'for (let b = 0; b < stepsZ; b++) { if (!b) yield;')
edit(p, '(o.type && far(o) < 45)', '(o.type && far(o) < 30)')
cut('src/places.js', r'for \(let z = -hd \+ 2; z < hd - 1\.5;.*?(?=const cx = door\[0\] \+ 2\.4)', '''let shelves = 0;
      for (let z = -hd + 2; z < hd - 1.5; z += 3) for (let x = -o.w / 2 + 2; x < o.w / 2 - 1.5; x += 2.4)
        if (shelves < 24 && clear(x, z, 4)) {
          shelves++;
          item(M.books, x, .95, z, 2.2, 1.8, .6, '');
          item(M.metal, x, 1.9, z, 2.3, .06, .7);
        }
      ''')
if os.path.exists('src/snowfx.js'):
    # старые плоские полоски от колёс заменяются настоящими вмятинами
    edit('src/photo.js', 'tracks.count = Math.min(2000, tracks.count + 1);', 'tracks.count = 0;')
    edit('src/war.js', 'function sim(dt) {', 'function sim(dt) { window.warUnits = units;')
    open('src/game.js', 'a', encoding='utf-8').write("\nimport {snowfx} from './snowfx.js'; setTimeout(() => snowfx({T, S, C, comp, me, car, drive: () => driving}), 3000);\n")