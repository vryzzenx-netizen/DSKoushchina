import os, io, re, json, base64, zipfile, urllib.request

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
tex = {}
for name, asset in (('metal', 'Metal032'), ('fabric', 'Fabric030')):
    try:
        z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={asset}_1K-JPG.zip')))
        tex[name] = {k: 'data:image/jpeg;base64,' + base64.b64encode(z.read(next(n for n in z.namelist() if n.endswith(e)))).decode()
                     for k, e in (('c', '_Color.jpg'), ('n', '_NormalGL.jpg'))}
    except Exception as e:
        print('FAIL', name, e)
write('src/wartex.js', 'export default ' + repr(tex))
icons = {}
for n in ('car sun-moon tablet radio settings truck swords log-in log-out chevrons-up feather arrow-up arrow-down '
          'crosshair hammer target rocket bomb eye moon x flame siren shield map-pin locate-fixed arrow-down-to-line thermometer').split():
    try: icons[n] = get(f'https://unpkg.com/lucide-static@0.460.0/icons/{n}.svg').decode()
    except Exception as e: print('FAIL icon', n, e)
write('src/icons.js', 'export default ' + json.dumps(icons))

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

edit('src/city.js', 'const entrance = f === 0 && h >= 9 && len > 14 && i % 5 === 2;',
     'const entrance = f === 0 && window.isDoor?.(p, j, h, i);')
door = '''window.isDoor = (p, j, h, i) => {
    const len = k => Math.hypot(p[(k + 1) % p.length][0] - p[k][0], p[(k + 1) % p.length][1] - p[k][1]);
    const l = len(j);
    if (h >= 9 && p.some((q, k) => len(k) > 14)) return l > 14 && i % 5 === 2;
    return i === Math.max(1, Math.round(l / 3.2)) >> 1 && p.every((q, k) => len(k) <= l);
  };
  function nearest() {
    return houses.find((o, k) => {
      if (!toLocal(o, me, 3)) return false;
      const [h, p] = MAP.b[k];
      return p.some((a, j) => {
        const b = p[(j + 1) % p.length], u = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.2));
        for (let i = 0; i < u; i++)
          if (window.isDoor(p, j, h, i) && Math.hypot(me.x - a[0] - (b[0] - a[0]) * (i + .5) / u, me.z - a[1] - (b[1] - a[1]) * (i + .5) / u) < 2) return true;
        return false;
      });
    });
  }
'''
if os.path.exists('src/podezd.js'):
    s, n = re.subn(r'function nearest\(\) \{.*?(?=  button\.onclick)', lambda m: door, read('src/podezd.js'), flags=re.S)
    if not n: print('НЕ НАЙДЕНО: nearest')
    write('src/podezd.js', s)
edit('src/podezd.js', 'level += (ground - level) * .35;',
     '''const now = performance.now(), dt = Math.min((now - (me.t || now)) / 1000, .05);
      me.t = now;
      if (ground < level - .7) { me.fall = (me.fall || 0) + 16 * dt; level = Math.max(ground, level - me.fall * dt); }
      else { me.fall = 0; level += (ground - level) * .35; }
      me.lv = level;''')
edit('src/game.js', 'if (p.alt > (a.h || 15)) continue;',
     'if (p.alt >= (a.h || 15) - .6 || (p.lv > 2 && p.alt > .2)) continue;')
edit('src/guns.js', 'aiming = 1.2;', 'aiming = 1.2;\n    C.getWorldDirection(dir); window.onShot?.(gun.name, gun.mag, C.position, dir);')

g = read('src/game.js')
for name, args in (('vehicles', '{T, S, C, comp, me, drive: () => driving}'), ('war', '{T, S, C, comp}'),
                   ('city', '{T, S, C, comp}'), ('guns', '{T, S, C, comp, drive: () => driving}'),
                   ('net', '{T, S, C, comp, me, car, drive: () => driving}'), ('hud', '')):
    if os.path.exists(f'src/{name}.js'):
        g += f"\nimport {{{name}}} from './{name}.js'; {name}({args});\n"
write('src/game.js', g)