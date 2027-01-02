// Деревья во всех зелёных зонах карты
let cells = null;
const out = new Float32Array(14000 * 16);
const key = (x, z, s) => Math.floor(x / s) * 10000 + Math.floor(z / s);

function plant(crown) {
  cells = new Map();
  const busy = new Set();
  for (const [w, p] of MAP.r) for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0; s <= l; s += 2) {
      const x = a[0] + (b[0] - a[0]) * s / (l || 1), z = a[1] + (b[1] - a[1]) * s / (l || 1), r = w / 2 + 1.5;
      for (let dx = -r; dx <= r; dx += 2) for (let dz = -r; dz <= r; dz += 2) busy.add(key(x + dx, z + dz, 3));
    }
  }
  for (const [, p] of MAP.b) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let x = Math.min(...xs) - 2; x <= Math.max(...xs) + 2; x += 2)
      for (let z = Math.min(...zs) - 2; z <= Math.max(...zs) + 2; z += 2) busy.add(key(x, z, 3));
  }
  const taken = new Set(), old = crown.instanceMatrix.array;
  for (let i = 0; i < crown.count; i++) taken.add(key(old[i * 16 + 12], old[i * 16 + 14], 6));
  for (const p of MAP.f) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let gx = Math.floor(Math.max(-1600, Math.min(...xs)) / 7); gx * 7 < Math.min(1600, Math.max(...xs)); gx++)
      for (let gz = Math.floor(Math.max(-1300, Math.min(...zs)) / 7); gz * 7 < Math.min(1300, Math.max(...zs)); gz++) {
        const h = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453) % 1;
        const x = gx * 7 + h * 5, z = gz * 7 + (h * 13 % 1) * 5;
        let inside = false;
        for (let i = 0, j = p.length - 1; i < p.length; j = i++)
          if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
        const y = window.G ? window.G(x, z) : 0;
        if (!inside || y < -1 || busy.has(key(x, z, 3)) || taken.has(key(x, z, 6))) continue;
        taken.add(key(x, z, 6));
        const c = key(x, z, 50);
        if (!cells.has(c)) cells.set(c, []);
        cells.get(c).push({x, y, z, s: .7 + h, live: true});
      }
  }
  const blast = window.blast;
  window.blast = (at, r) => {
    blast?.(at, r);
    if (at.y > 12) return;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const t of cells.get(key(at.x + i * 50, at.z + j * 50, 50)) || [])
        if (t.live && Math.hypot(t.x - at.x, t.z - at.z) < r + .8) { t.live = false; window.treeCut = (window.treeCut || 0) + 1; }
  };
}

window.greenMatrices = (crown, C, range) => {
  if (!cells) plant(crown);
  const old = crown.instanceMatrix.array, px = C.position.x, pz = C.position.z;
  out.set(old.subarray(0, Math.min(crown.count, 14000) * 16));
  let n = Math.min(crown.count, 14000);
  for (let cx = Math.floor((px - range) / 50); cx <= Math.floor((px + range) / 50); cx++)
    for (let cz = Math.floor((pz - range) / 50); cz <= Math.floor((pz + range) / 50); cz++)
      for (const t of cells.get(cx * 10000 + cz) || []) {
        if (!t.live || n >= 14000) continue;
        const o = n++ * 16;
        out[o] = t.s; out[o + 12] = t.x; out[o + 13] = t.y; out[o + 14] = t.z;
      }
  return out.subarray(0, n * 16);
};