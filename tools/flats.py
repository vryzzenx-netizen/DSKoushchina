import re

def read(p): return open(p, encoding='utf-8').read()
def write(p, s): open(p, 'w', encoding='utf-8').write(s)

create = r'''function create({h, p}) {
    const parts = mats.map(() => []);
    const quad = (k, a, b, y0, y1, u, v) => {
      const A = [a[0], y0, a[1], 0, 0], B = [b[0], y0, b[1], u, 0], c = [b[0], y1, b[1], u, v], D = [a[0], y1, a[1], 0, v];
      parts[k].push([A, B, c], [A, c, D]);
    };
    const floors = Math.max(1, Math.round(h / 3)), fh = h / floors;
    walls(p).forEach((w, wi) => {
      const at = (d, off) => [w.a[0] + w.dx * d - w.nx * off, w.a[1] + w.dz * d - w.nz * off];
      quad(0, at(0, .18), at(w.l, .18), 0, h, w.l / 2, h / 2);
      const count = Math.max(1, Math.round(w.l / 6.4)), size = w.l / count;
      for (let s = 0; s < count; s++) for (let f = 0; f < floors; f++) {
        const seed = p[0][0] * 3.1 + p[0][1] * 7.7 + wi * 13 + s * 5 + f * 17;
        const paint = [1, 4, 5, 6][Math.floor(rnd(seed) * 4)], kind = Math.floor(rnd(seed + 1) * 4);
        const d = s * size, y = f * fh + .15;
        quad(paint, at(d, .36), at(d + size, .36), f * fh, (f + 1) * fh, Math.max(1, Math.round(size / 3.2)), 1);
        if (s && within(...at(d, 4), p)) quad(paint, at(d, .36), at(d, 4), f * fh, (f + 1) * fh, 1.3, 1);
        const item = (k, along, off, sx, sy, sz, up = 0) => {
          const q = at(d + along * size / 6, off);
          if (size < 4 || !within(...q, p)) return;
          const g = new T.BoxGeometry(sx, sy, sz).rotateY(w.ang).translate(q[0], y + up + sy / 2, q[1]).toNonIndexed();
          const v = g.attributes.position.array, uv = g.attributes.uv.array;
          for (let i = 0; i < v.length / 3; i += 3)
            parts[k].push([0, 1, 2].map(j => [v[(i+j)*3], v[(i+j)*3+1], v[(i+j)*3+2], uv[(i+j)*2], uv[(i+j)*2+1]]));
        };
        if (kind === 0) { // кухня
          item(7, 1, .8, .7, 1.8, .7); item(7, 2.2, .8, .7, .9, .6); item(3, 3.4, .8, 1.2, .9, .6);
          item(3, 3, 2.4, 1.2, .08, .8, .7); item(3, 3, 2.4, .1, .7, .1);
        } else if (kind === 1) { // зал
          item(8, 3, .39, 2.6, 1.5, .04, .8); item(5, 3, 1, 2.2, .5, .9); item(5, 3, .65, 2.2, .5, .25, .5);
          item(3, 3, 3.4, 1.4, .5, .4); item(9, 3, 3.4, 1.1, .65, .08, .5);
        } else if (kind === 2) { // спальня
          item(3, 1, .8, 1.1, 2.1, .6); item(7, 4, 1.4, 1.5, .45, 2); item(8, 4, 1.7, 1.55, .08, 1.3, .45);
        } else { // кабинет
          item(3, 2, .9, 1.4, .08, .7, .72); item(9, 2, .8, .6, .4, .05, .8); item(3, 2, .9, 1.3, .72, .05);
          item(3, 4.6, .65, 1.2, 1.9, .35); item(6, 2, 1.7, .5, .5, .5);
        }
      }
    });
    const faces = T.ShapeUtils.triangulateShape(p.map(q => new T.Vector2(q[0], q[1])), []);
    for (let f = 0; f <= floors; f++) {
      const y = f === 0 ? .15 : f * fh - .06;
      for (const face of faces) parts[2].push(face.map(i => [p[i][0], y, p[i][1], p[i][0] / 2, p[i][1] / 2]));
    }
    return parts.map((tris, k) => {
      const mesh = new T.Mesh(new T.BufferGeometry(), mats[k]);
      mesh.receiveShadow = true;
      S.add(mesh);
      return {mesh, tris, k};
    }).filter(part => part.tris.length);
  }
  '''

s = read('src/inside.js')
extra = '''const flat = (color, lines) => mat(tex(color, r => { lines(r); r(63, 60, 130, 155, '#eee'); r(73, 70, 110, 135, '#8fb4d0'); }));
  const solid = color => mat(tex(color, () => {}));
  const mats = [brick, paper, floor, wood,
    flat('#9fb894', r => { for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) r(x, y, 10, 10, '#6f8a66'); }),
    flat('#9db4cc', r => { for (let x = 0; x < 256; x += 32) r(x, 0, 12, 256, '#7f97b3'); }),
    flat('#d3a9a4', r => { for (let y = 0; y < 256; y += 24) r(0, y, 256, 4, '#b5827d'); }),
    solid('#e8ecef'), mat(tex('#8e1f1f', r => { for (let i = 16; i < 112; i += 24) { r(i, i, 256 - 2 * i, 8, '#e0b860'); r(i, 248 - i, 256 - 2 * i, 8, '#e0b860'); r(i, i, 8, 256 - 2 * i, '#e0b860'); r(248 - i, i, 8, 256 - 2 * i, '#e0b860'); } })),
    solid('#16181c')];
  const reach = [.92, .8, .8, 1, .8, .8, .8, 1, 1, 1];'''
old = 'const mats = [brick, paper, floor, wood], reach = [.92, .8, .8, 1];'
assert old in s, 'inside.js: не найдена строка mats'
s = s.replace(old, extra)
s = re.sub(r'function create\(\{h, p\}\) \{.*?(?=function rebuild\(part\))', lambda m: create, s, flags=re.S)
write('src/inside.js', s)

# стены не мешают, когда летишь выше крыши
g = read('src/game.js')
g = g.replace('const x = b[0] - a[0], z = b[1] - a[1];\n      const t = T.MathUtils',
              'if (p.alt > (a.h || 15)) continue;\n      const x = b[0] - a[0], z = b[1] - a[1];\n      const t = T.MathUtils')
write('src/game.js', g)