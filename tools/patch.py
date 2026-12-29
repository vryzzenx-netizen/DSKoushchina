import re

def read(p): return open(p, encoding='utf-8').read()
def write(p, s): open(p, 'w', encoding='utf-8').write(s)

# src/game.js: правильный конец файла
g = read('src/game.js')
g = re.split(r"import \{(?:extra|pbrAll|sng|destroy)\}", g)[0].rstrip()
g += '''

import {extra} from './extra.js';
import {pbrAll} from './pbr.js';
import {sng} from './sng.js';
import {destroy} from './destroy.js';
extra({T, R, S, comp, walls, trunk, crown, car, paint, dark, ice, me,
  drive: () => driving, yaw: () => driving ? car.rotation.y + yaw : yaw});
pbrAll({T, R, S, car});
sng({T, R, S, walls});
destroy({T, S, C, comp, car, me, walls, trunk, crown, grid, drive: () => driving});
'''
write('src/game.js', g)

# src/destroy.js: балконы, подъезды, цвета блоков
details = r'''const list = [];
    const box = (x, y, z, sx, sy, sz, c, a = 0) => {
      if (nb < 40000) { put(boxes, nb, x, y, z, a, sx, sy, sz, c); list.push([boxes, nb++, x, y, z, c]); }
    };
    let long = 0;
    p.forEach((q, j) => {
      const s = p[(j + 1) % p.length], dx = s[0] - q[0], dz = s[1] - q[1], l = Math.hypot(dx, dz) || 1;
      let nx = -dz / l, nz = dx / l;
      if (nx * (q[0] + dx / 2 - cx) + nz * (q[1] + dz / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      const a = Math.atan2(-dz, dx);
      const at = (d, out, y, sx, sy, sz, c) =>
        box(q[0] + dx * d / l + nx * out, y, q[1] + dz * d / l + nz * out, sx, sy, sz, c, a);
      if (h < 12) return;
      at(l / 2, 0, h + .25, l, .5, .4, 0x777a7d);
      if (l < 15) return;
      for (let d = 5; d < l - 3; d += 9.6)
        for (let y = 3.6; y < h - 1; y += 3) {
          at(d, .5, y, 2.8, 1.1, .9, [0xd8d8d0, 0x7fa0b0, 0xb0795a][Math.floor(rnd(i + d) * 3)]);
          at(d, .5, y + 2, 2.9, .1, 1, 0x666666);
        }
      if (l > long && l > 30) long = l;
      if (l === long) for (let d = 9.8; d < l - 4; d += 16) {
        at(d, .08, 1.15, 1.3, 2.3, .12, 0x5a2f22);
        at(d, .8, 2.65, 2.6, .2, 1.6, 0x9a9a95);
        at(d + 2, 1.6, .45, 1.6, .15, .5, 0x6b4a2a);
      }
    });
    if (h >= 12) for (let k = -1; k <= 1; k++) {
      box(cx + k * 6, h + .7, cz, 2, 1.4, 2, 0x8d8d88);
      box(cx + k * 6, h + 2.4, cz, .08, 2, .08, 0x444444);
    } else if (p.length <= 6) box(cx + 1, h + 2, cz, .7, 2.6, .7, 0x8a3b2e);
    '''
d = read('src/destroy.js')
d = d.replace('mat, 9000)', 'mat, 40000)')
d = d.replace('c = colors[Math.floor(rnd(n) * 8)];', 'c = MAP.b[n][2] ?? colors[Math.floor(rnd(n) * 8)];')
d = re.sub(r"const list = \[\], type =.*?(?=extras\.set\(i, list\);)", lambda m: details, d, flags=re.S)
write('src/destroy.js', d)

# tools/map.py: этажность домов
height = '''def height(t, p):
    try:
        if 'height' in t: return float(t['height'])
        if 'building:levels' in t: return float(t['building:levels']) * 3
    except ValueError: pass
    area = abs(sum(a[0]*c[1] - c[0]*a[1] for a, c in zip(p, p[1:]))) / 2
    kind = t.get('building')
    if kind in ('house', 'detached', 'shed', 'garage', 'garages') or area < 150: return 3
    if kind == 'apartments' or (kind == 'yes' and 500 < area < 2000): return 15
    return 6

'''
m = read('tools/map.py')
m = re.sub(r"def height\(t.*?(?=def area)", lambda x: height, m, flags=re.S)
m = m.replace('height(t), p[:-1]', 'height(t, p), p[:-1]')
write('tools/map.py', m)