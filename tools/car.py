import os, io, re, base64, zipfile, urllib.request

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'winter-game-build'})
    return urllib.request.urlopen(req, timeout=60).read()
def read(p): return open(p, encoding='utf-8').read()
def write(p, s): open(p, 'w', encoding='utf-8').write(s)

url = os.environ.get('CAR_URL', '')
write('src/carmodel.js', 'export default "' + (base64.b64encode(get(url)).decode() if url else '') + '"')

tex = {}
for name, asset in (('metal', 'Metal032'), ('fabric', 'Fabric030')):
    try:
        z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={asset}_1K-JPG.zip')))
        tex[name] = {k: 'data:image/jpeg;base64,' + base64.b64encode(z.read(next(n for n in z.namelist() if n.endswith(e)))).decode()
                     for k, e in (('c', '_Color.jpg'), ('n', '_NormalGL.jpg'))}
        print('OK', name)
    except Exception as e:
        print('FAIL', name, e)
write('src/wartex.js', 'export default ' + repr(tex))

if os.path.exists('src/war.js') and os.path.exists('src/warfx.js'):
    s = read('src/war.js')
    def sub(old, new):
        global s
        if old not in s: print('НЕ НАЙДЕНО в war.js:', old)
        s = s.replace(old, new, 1)
    sub('const BUDGET = 10000, units = [];', 'const BUDGET = 10000, units = [], fx = warfx({T});')
    s = re.sub(r'const house = \(x, z\) => .*', 'const house = (x, z) => fx.house(x, z);', s)
    s = re.sub(r'const blocked = \(x, z\) => .*', 'const blocked = (x, z) => fx.blocked(x, z);', s)
    sub('model(u);\n', 'model(u); fx.dress(u);\n')
    sub('if (!flying && blocked(u.pos.x - Math.sin(a) * (step + 2.5), u.pos.z - Math.cos(a) * (step + 2.5))) continue;',
        'if (!flying && !blocked(u.pos.x, u.pos.z) && blocked(u.pos.x - Math.sin(a) * (step + .6), u.pos.z - Math.cos(a) * (step + .6))) continue;')
    sub('else move(u, x, z, dt);', 'else { const w = fx.way(u); move(u, w.x - u.pos.x, w.z - u.pos.z, dt); }')
    sub('u.g.traverse(o => { if (o.isMesh) o.material = dark; });', 'fx.undress(u); u.g.traverse(o => { if (o.isMesh) o.material = dark; });')
    sub('function sim(dt) {', 'function sim(dt) { fx.tick(units, C);')
    write('src/war.js', "import {warfx} from './warfx.js';\n" + s)

g = read('src/game.js')
if os.path.exists('src/vehicles.js'):
    g += "\nimport {vehicles} from './vehicles.js'; vehicles({T, S, C, comp, me, drive: () => driving});\n"
if os.path.exists('src/war.js'):
    g += "\nimport {war} from './war.js'; war({T, S, C, comp});\n"
write('src/game.js', g)