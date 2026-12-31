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
if os.path.exists('src/podezd.js'):
    s, n = re.subn(r'function nearest\(\) \{.*?(?=  button\.onclick)', lambda m: door, read('src/podezd.js'), flags=re.S)
    if not n: print('НЕ НАЙДЕНО: nearest')
    write('src/podezd.js', s)
p = 'src/podezd.js'
edit(p, "button.style.display = door ? 'block' : 'none';", "button.style.display = 'none';")
edit(p, 'level += (ground - level) * .35;', 'me.floor = ground;')
edit(p, 'const damaged = new Set();', '''const damaged = new Set();
  window.holed = (x, z, feet) => [.5, 1.3].every(h => [...damaged].some(o =>
    o.hits.some(q => Math.hypot(q.x - x, q.y - feet - h, q.z - z) < q.r + .15)));''')
# интерьеры школ, поликлиники и магазинов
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

# карта: без цветных выделений, со значками
edit('src/world.js', "HILLS.forEach(h => line(h.p, h.r * 1.6, '#e8cf4a99'));",
     "HILLS.forEach(h => [[1.6, '#d5dce4'], [1.1, '#c9d2dc'], [.6, '#bcc7d3']].forEach(([k, c]) => line(h.p, h.r * k, c)));")
edit('src/world.js', "line(BR, HALF * 2, '#d22');", "line(BR, 12, '#555');")
edit('app/src/main/assets/index.html', "b.strokeStyle = '#555'; MAP.r.forEach(([w, p]) => { b.lineWidth = w; path(p); b.stroke(); });",
     "b.strokeStyle = '#555'; MAP.r.forEach(([w, p]) => { b.lineWidth = w; path(p); b.stroke(); });\n  window.mapIcons?.(b);")

# оружие
edit('src/guns.js', 'if (oldRig) C.remove(oldRig);', '''setTimeout(() => {
    for (const o of [...C.children]) if (o.isGroup && o.children.filter(c => c.isGroup).length === 4) C.remove(o);
    for (const o of man?.children || []) if (o !== hero) o.visible = false;
  });''')
edit('src/guns.js', 'aiming = 1.2;', 'aiming = 1.2;\n    C.getWorldDirection(dir); window.onShot?.(gun.name, gun.mag, C.position, dir);')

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
                   ('net', '{T, S, C, comp, me, car, drive: () => driving}'), ('netsync', '{T, S, comp}'), ('hud', '')):
    if os.path.exists(f'src/{name}.js'):
        g += f"\nimport {{{name}}} from './{name}.js'; {name}({args});\n"
if os.path.exists('src/places.js'):
    g += "\nimport {setup as places} from './places.js'; places({T, S, C, comp, grid});\n"
write('src/game.js', g)