export function netsync({T, S, comp}) {
  const peers = new Set();
  const r = v => Math.round(v * 1000) / 1000;
  const good = a => Array.isArray(a) && a.every(v => Number.isFinite(v) && Math.abs(v) < 5000);

  // Что отправляем о себе
  window.netExtra = () => {
    const out = {v: []};
    for (const v of window.myVehicles?.() || []) {
      if (!v.group.parent) continue;
      const tank = !!v.turret;
      out.v.push([tank ? 0 : 1, ...v.group.position.toArray().map(r), ...v.group.quaternion.toArray().map(r),
        r(tank ? v.ty : v.load.filter(m => m.visible).length), r(v.elev), r(tank ? 0 : v.deploy), r(v.steer)]);
    }
    const d = window.myDrone?.();
    if (d) {
      const k = window.droneTypes?.().findIndex(t => t[1] === d.constructor);
      if (k >= 0) out.d = [k, ...d.pos.toArray().map(r), ...d.quat.toArray().map(r)];
    }
    return out;
  };

  // Что получаем от других
  function put(o, a) {
    o.to.set(a[1], a[2], a[3]);
    o.turn.set(a[4], a[5], a[6], a[7]).normalize();
  }
  function make(group) {
    S.add(group);
    return {to: new T.Vector3(), turn: new T.Quaternion(), fresh: true};
  }
  window.netPeer = (p, e) => {
    if (!e || !Array.isArray(e.v)) return;
    peers.add(p);
    p.veh ||= {};
    const here = new Set();
    for (const a of e.v.slice(0, 2)) {
      if (!good(a) || a.length < 12) continue;
      const k = a[0] ? 1 : 0;
      here.add(k);
      if (!p.veh[k]) {
        const model = window.makeVehicle?.(k ? 'БМ-13' : 'Танк');
        if (!model) continue;
        p.veh[k] = Object.assign(make(model.group), {model});
      }
      put(p.veh[k], a);
      p.veh[k].data = a;
    }
    for (const k in p.veh) if (!here.has(+k)) { S.remove(p.veh[k].model.group); delete p.veh[k]; }
    const d = good(e.d) && e.d.length === 8 ? e.d : null;
    if (p.drone && (!d || p.drone.k !== d[0])) { S.remove(p.drone.model.group); p.drone = null; }
    if (d && !p.drone) {
      const Type = window.droneTypes?.()[d[0]]?.[1];
      if (Type) {
        const model = new Type();
        p.drone = Object.assign(make(model.group), {model, k: d[0]});
      }
    }
    if (d && p.drone) put(p.drone, d);
  };
  window.netGone = p => {
    for (const k in p.veh || {}) S.remove(p.veh[k].model.group);
    if (p.drone) S.remove(p.drone.model.group);
    peers.delete(p);
  };

  function follow(o, k) {
    const g = o.model.group, dist = g.position.distanceTo(o.to);
    if (o.fresh || dist > 40) { g.position.copy(o.to); g.quaternion.copy(o.turn); o.fresh = false; return 0; }
    g.position.lerp(o.to, k);
    g.quaternion.slerp(o.turn, k);
    return dist * k;
  }
  let last = performance.now();
  const render = comp.render.bind(comp);
  comp.render = () => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, .05), k = Math.min(1, dt * 12);
    last = now;
    for (const p of peers) {
      for (const i in p.veh) {
        const o = p.veh[i], v = o.model, a = o.data, moved = follow(o, k);
        for (const w of v.wheels) {
          w.spin += moved / w.r;
          if (!w.jack) w.len = w.rest - .17;
        }
        v.steer = a[11];
        if (v.turret) {
          v.turret.rotation.y = a[8];
          v.gun.rotation.x = a[9];
        } else {
          v.rack.rotation.x = a[9];
          v.load.forEach((m, n) => m.visible = n >= v.load.length - a[8]);
          for (const j of v.jacks) j.position.y = -.2 - .55 * a[10];
          for (const g of v.shutters) g.rotation.x = 1.9 - 1.71 * a[10];
          for (const w of v.wheels) if (w.jack) w.len = .3 + .55 * a[10];
        }
        v.pose();
      }
      if (p.drone) {
        follow(p.drone, k);
        p.drone.model.spin(.7, dt);
      }
    }
    render();
  };
}