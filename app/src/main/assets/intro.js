(() => {
  const el = id => document.getElementById(id);
  const css = document.head.appendChild(document.createElement('style'));
  css.textContent = `#menu,#gfx,#load{background:transparent!important}
    #mapbg{position:fixed;left:-3%;top:-3%;width:106%;height:106%;z-index:99;filter:blur(3px) brightness(.5);display:none}
    .neon{font-size:74px;font-weight:700;font-style:italic;letter-spacing:6px;background:linear-gradient(#ffd27a,#ff4fa3 55%,#8a4bff);
      -webkit-background-clip:text;color:transparent;filter:drop-shadow(0 0 10px #ff3d9a)}
    .screen{animation:fade .6s}@keyframes fade{from{opacity:0}}`;
  const title = el('menu').children[0];
  title.removeAttribute('style');
  title.className = 'neon';
  title.textContent = 'ДСК';

  // Размытая карта сверху за меню
  const bg = document.body.appendChild(document.createElement('canvas'));
  bg.id = 'mapbg';
  bg.width = 400; bg.height = 200;
  let map = null, asked = false;
  function paintMap() {
    const c = document.createElement('canvas');
    c.width = 1800; c.height = 1440;
    const g = c.getContext('2d');
    g.fillStyle = '#c9d6e4'; g.fillRect(0, 0, 1800, 1440);
    g.setTransform(.6, 0, 0, .6, 900, 720);
    const path = p => { g.beginPath(); p.forEach(q => g.lineTo(q[0], q[1])); };
    g.fillStyle = '#4d7a58'; window.MAP.f.forEach(p => { path(p); g.fill(); });
    g.strokeStyle = '#3f4650'; window.MAP.r.forEach(([w, p]) => { g.lineWidth = w; path(p); g.stroke(); });
    g.fillStyle = '#8c5444'; window.MAP.b.forEach(([, p]) => { path(p); g.fill(); });
    return c;
  }
  const spots = [[900, 700], [620, 820], [1150, 560], [780, 520], [1050, 850]];
  const ease = t => t * t * (3 - 2 * t);
  let tick = 0;
  setInterval(() => {
    const on = ['menu', 'gfx', 'load'].some(id => el(id).style.display === 'flex');
    bg.style.display = on ? 'block' : 'none';
    if (!on) return;
    if (!map) {
      if (window.MAP) map = paintMap();
      else if (!asked) { asked = true; document.body.appendChild(document.createElement('script')).src = 'map.js'; }
      return;
    }
    tick += .04;
    const t = tick / 5, i = Math.floor(t), k = ease(Math.max(0, (t % 1 - .35) / .65));
    const a = spots[i % spots.length], b = spots[(i + 1) % spots.length];
    const zoom = 520 + Math.sin(tick * .3) * 120;
    const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
    bg.getContext('2d').drawImage(map, x - zoom / 2, y - zoom / 4, zoom, zoom / 2, 0, 0, 400, 200);
  }, 40);

  // Кино-заставка
  window.playIntro = async () => {
    const screen = el('intro');
    for (const c of screen.children) c.style.display = 'none';
    const canvas = screen.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    canvas.width = 1280; canvas.height = Math.round(1280 * innerHeight / innerWidth);
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    await Promise.race([document.fonts.load('700 100px Oswald', 'ДСК'), new Promise(r => setTimeout(r, 800))]);

    const line = (pts, w, color) => {
      g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.stroke();
    };
    const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };
    const rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const glow = (x, y, r, color) => {
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, color); f.addColorStop(1, '#0000');
      g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    function head(x, y, dir, hair) {
      dot(x, y, 38, '#c99470'); dot(x - dir * 6, y - 14, 34, hair); dot(x + dir * 16, y + 2, 26, '#c99470');
      dot(x + dir * 20, y - 4, 4, '#1a1210'); line([[x + dir * 14, y + 18], [x + dir * 32, y + 17]], 4, '#6a3528');
    }
    function room(x, wall, floor, light) {
      rect(x - 700, -400, 1400, 800, wall); rect(x - 700, 190, 1400, 400, floor);
      for (let i = -600; i < 700; i += 200) line([[x + i, -400], [x + i, 190]], 3, '#0003');
      glow(x, -160, 520, light);
    }
    function shooter(x, t) {
      room(x, '#1d2530', '#12161c', '#6a86aa55');
      for (let i = 0; i < 6; i++) rect(x - 520 + i * 90, 110 - (i % 3) * 30, 80, 80 + (i % 3) * 30, '#2a2f22');
      const shot = t % .11 < .055, kick = shot ? -9 : 0;
      line([[x - 150, 40], [x - 200, 190]], 46, '#2d3a28'); line([[x - 140, 40], [x - 60, 110], [x - 75, 192]], 46, '#34432e');
      line([[x - 150, 40], [x - 135 + kick, -90]], 88, '#46573a');
      head(x - 120 + kick, -160, 1, '#2a2118');
      const gx = x - 80 + kick;
      line([[gx - 60, -80], [gx, -92]], 34, '#8a4a22'); rect(gx, -112, 130, 34, '#23252a');
      rect(gx + 130, -108, 80, 24, '#8a4a22'); rect(gx + 210, -104, 110, 10, '#15161a'); rect(gx + 300, -122, 8, 20, '#15161a');
      line([[gx + 95, -78], [gx + 105, -30], [gx + 138, 6]], 30, '#33363d'); line([[gx + 40, -80], [gx + 25, -40]], 22, '#5a3018');
      line([[x - 135 + kick, -95], [x - 110, -25], [gx + 30, -62]], 34, '#46573a');
      line([[x - 120 + kick, -95], [x, -45], [gx + 160, -88]], 30, '#3d4d33');
      dot(gx + 32, -62, 17, '#c99470'); dot(gx + 162, -86, 17, '#c99470');
      if (shot) {
        glow(gx + 350, -99, 200, '#ffb03099');
        for (let i = 0; i < 7; i++) line([[gx + 325, -99], [gx + 355 + Math.random() * 90, -99 + (Math.random() - .5) * 110]], 8, i % 2 ? '#ffe070' : '#ff8a20');
      }
      for (let i = 0; i < 5; i++) {
        const k = (t * 2.4 + i * .2) % 1;
        line([[gx + 70 - k * 120, -115 - Math.sin(k * 3.1) * 110 + k * 230], [gx + 82 - k * 120, -110 - Math.sin(k * 3.1) * 110 + k * 230]], 9, '#e0a930');
      }
    }
    function smoker(x, t) {
      room(x, '#3a2a30', '#22161a', '#ffb46a55');
      rect(x + 270, -250, 120, 60, '#ffd79a'); line([[x + 330, -190], [x + 330, 190]], 8, '#1a1214');
      rect(x - 420, -260, 240, 190, '#14203a'); line([[x - 300, -260], [x - 300, -70]], 6, '#caa'); dot(x - 240, -215, 20, '#dfe6ff');
      line([[x - 230, -20], [x + 190, -20]], 120, '#6a2430'); rect(x - 290, 40, 540, 110, '#7c2c3a');
      line([[x - 270, 30], [x - 270, 140]], 70, '#5c1e28'); line([[x + 230, 30], [x + 230, 140]], 70, '#5c1e28');
      line([[x - 240, 150], [x - 245, 192]], 16, '#160c0e'); line([[x + 200, 150], [x + 205, 192]], 16, '#160c0e');
      line([[x - 60, 55], [x + 85, 45], [x + 105, 180]], 50, '#28344a'); line([[x - 60, 60], [x + 30, 80], [x + 25, 190]], 50, '#324160');
      line([[x + 105, 188], [x + 145, 188]], 28, '#111'); line([[x - 75, 50], [x - 95, -75]], 92, '#8c8f96');
      head(x - 88, -145, 1, '#17110d');
      line([[x - 100, -60], [x - 190, -20], [x - 215, 20]], 32, '#7e8188');
      const puff = (Math.sin(t * 2.2) + 1) / 2, hx = x - 10 + (1 - puff) * 40, hy = -108 + (1 - puff) * 90;
      line([[x - 85, -70], [x - 20, 0], [hx, hy]], 32, '#8c8f96'); dot(hx, hy, 17, '#c99470');
      line([[hx - 4, hy - 8], [hx + 40, hy - 16]], 9, '#eee'); dot(hx + 44, hy - 17, 6, '#ff7a20'); glow(hx + 44, hy - 17, 40, '#ff7a2077');
      for (let i = 0; i < 14; i++) {
        const k = (t * .35 + i / 14) % 1;
        dot(x - 20 + Math.sin(k * 9 + i) * 40 * k + k * 90, -150 - k * 230, 8 + k * 40, `rgba(220,220,230,${.22 * (1 - k)})`);
      }
    }
    function bottle(x, y, angle, broken) {
      g.save(); g.translate(x, y); g.rotate(angle);
      rect(-9, -30, 18, 40, '#2f8a4a');
      g.fillStyle = '#48b86acc'; g.beginPath(); g.moveTo(-9, -28); g.lineTo(-23, -58); g.lineTo(-23, broken ? -95 : -120);
      if (broken) { g.lineTo(-8, -122); g.lineTo(0, -92); g.lineTo(12, -128); }
      g.lineTo(23, broken ? -96 : -120); g.lineTo(23, -58); g.lineTo(9, -28); g.fill();
      line([[-12, -62], [-12, -92]], 4, '#dfffe8aa'); g.restore();
    }
    function fighters(x, t) {
      room(x, '#17202a', '#0e1218', '#c03a5a44');
      for (let i = -3; i < 4; i++) rect(x + i * 190 - 40, -300, 80, 130, '#f2c36a22');
      const swing = Math.max(0, Math.sin(t * 3.4)), hit = swing > .93, broken = t > 1.9;
      for (const s of [-1, 1]) {
        const cx = x + s * (190 - swing * 55), coat = s < 0 ? '#2f4f8c' : '#7a2f2f';
        line([[cx, 40], [cx + s * 60, 115], [cx + s * 55, 190]], 46, '#23262e');
        line([[cx, 40], [cx - s * 40, 110], [cx - s * 30, 190]], 46, '#2c303a');
        line([[cx, 40], [cx - s * 25, -85]], 88, coat);
        head(cx - s * 35, -155, -s, s < 0 ? '#5a3a1a' : '#111');
        const hx = cx - s * (45 + swing * 100), hy = -150 + swing * 70;
        line([[cx - s * 10, -80], [cx - s * 75, -50 - swing * 20], [hx, hy]], 32, coat);
        line([[cx - s * 20, -75], [cx + s * 40, -10], [cx - s * 40, -25]], 28, coat);
        bottle(hx, hy, -s * (.25 + swing * .8), broken); dot(hx, hy, 18, '#c99470');
      }
      if (hit) {
        glow(x, -165, 150, '#fff9');
        for (let i = 0; i < 18; i++) { const a = i * .35 + t, r = 30 + (i * 37 % 90); line([[x + Math.cos(a) * r, -165 + Math.sin(a) * r], [x + Math.cos(a) * (r + 18), -165 + Math.sin(a) * (r + 18)]], 5, '#bfffd0'); }
      }
    }
    function neon(t) {
      rect(0, 0, W, H, '#0a0414');
      glow(W / 2, H * .75, W * .55, '#ff4fa344'); glow(W / 2, H * .2, W * .4, '#6a3bff33');
      const size = Math.min(H * .55, 330);
      g.font = `italic 700 ${size}px Oswald, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      [['Д', -1, 0], ['С', 0, 1.3], ['К', 1, .65]].forEach(([letter, slot, at]) => {
        const k = t - at;
        if (k < 0) return;
        const x = W / 2 + slot * size * .66, y = H / 2, on = k > .35 || Math.sin(k * 70) > 0;
        const f = g.createLinearGradient(0, y - size / 2, 0, y + size / 2);
        f.addColorStop(.1, '#ffd27a'); f.addColorStop(.5, '#ff4fa3'); f.addColorStop(.95, '#7a3bff');
        g.save(); g.translate(x, y); const s = 1 + Math.max(0, .35 - k) * 1.5; g.scale(s, s);
        g.globalAlpha = on ? 1 : .15; g.shadowColor = '#ff3d9a'; g.shadowBlur = 45;
        g.fillStyle = f; g.fillText(letter, 0, 0); g.shadowBlur = 12; g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(letter, 0, 0);
        g.restore();
      });
    }

    let skip = false;
    canvas.onpointerdown = () => skip = true;
    const start = performance.now();
    await new Promise(done => {
      (function frame() {
        const t = (performance.now() - start) / 1000;
        if (skip || t > 14.2) return done();
        g.setTransform(1, 0, 0, 1, 0, 0);
        if (t < 10.8) {
          const pan = (from, to) => ease(Math.max(0, Math.min(1, (t - from) / (to - from))));
          const camera = 1500 * (pan(3, 4.1) + pan(6.8, 7.9)), scale = H / 600 * (1.02 + t % 3.6 * .025);
          rect(0, 0, W, H, '#000');
          g.setTransform(scale, 0, 0, scale, W / 2 - camera * scale, H / 2 + 20);
          if (camera < 1400) shooter(0, t);
          if (camera > 100 && camera < 2900) smoker(1500, t);
          if (camera > 1600) fighters(3000, t - 7);
          g.setTransform(1, 0, 0, 1, 0, 0);
          rect(0, 0, W, H * .08, '#000'); rect(0, H * .92, W, H * .08, '#000');
          if (t > 10.4) rect(0, 0, W, H, `rgba(0,0,0,${(t - 10.4) * 2.5})`);
          if (t < .5) rect(0, 0, W, H, `rgba(0,0,0,${1 - t * 2})`);
        } else {
          neon(t - 11);
          if (t > 13.7) rect(0, 0, W, H, `rgba(0,0,0,${(t - 13.7) * 2})`);
        }
        requestAnimationFrame(frame);
      })();
    });
    canvas.remove();
  };
})();