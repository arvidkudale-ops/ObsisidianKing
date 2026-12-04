/* ==========================================================================
   fx.js — particles, floating text, light map, fog, vignette, crisp shape
   rasterisers (attack telegraphs, sword arcs).
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art;
  const FX = (G.FX = { parts: [], texts: [] });

  /* ---------- particles ---------- */
  FX.spawn = function (p) {
    if (FX.parts.length > 900) return null;
    p.max = p.life;
    p.vx = p.vx || 0; p.vy = p.vy || 0;
    p.size = p.size || 1;
    FX.parts.push(p);
    return p;
  };
  FX.burst = function (x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const a = (o.a0 === undefined ? 0 : o.a0) + Math.random() * (o.spread === undefined ? Math.PI * 2 : o.spread);
      const s = (o.speed || 40) * (0.35 + Math.random() * 0.65);
      FX.spawn({
        x: x + (Math.random() - 0.5) * (o.rad || 0), y: y + (Math.random() - 0.5) * (o.rad || 0),
        vx: Math.cos(a) * s, vy: Math.sin(a) * s + (o.up || 0),
        life: (o.life || 0.4) * (0.6 + Math.random() * 0.6),
        col: Array.isArray(o.col) ? o.col[(Math.random() * o.col.length) | 0] : o.col,
        size: o.size || 1, grav: o.grav || 0, drag: o.drag === undefined ? 3 : o.drag, glow: !!o.glow,
      });
    }
  };
  FX.text = function (x, y, str, col, big) {
    FX.texts.push({ x: x, y: y, str: String(str), col: col || '#fff', life: big ? 1.6 : 0.8, max: big ? 1.6 : 0.8, big: !!big });
  };
  FX.clear = function () { FX.parts.length = 0; FX.texts.length = 0; };

  FX.update = function (dt) {
    const ps = FX.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
      if (p.grav) p.vy += p.grav * dt;
      if (p.wander) {
        p.vx += (Math.random() - 0.5) * p.wander * dt;
        p.vy += (Math.random() - 0.5) * p.wander * dt;
      }
      if (p.sway) p.x += Math.sin(G.time * 3 + p.max * 40) * p.sway * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = FX.texts.length - 1; i >= 0; i--) {
      const t = FX.texts[i];
      t.life -= dt; t.y -= dt * (t.big ? 8 : 18);
      if (t.life <= 0) FX.texts.splice(i, 1);
    }
  };

  FX.draw = function (ctx, cx, cy, glowPass) {
    const ps = FX.parts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!!p.glow !== glowPass) continue;
      const k = p.life / p.max;
      if (p.blink && Math.sin(G.time * p.blink + p.max * 50) < 0) continue;
      if (k < 0.25 && ((G.time * 30) | 0) % 2 && !p.steady) continue; // flicker out
      ctx.fillStyle = p.col2 && k < 0.5 ? p.col2 : p.col;
      const s = p.shrink ? Math.max(1, Math.round(p.size * k)) : p.size;
      ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), s, s);
    }
  };
  FX.drawTexts = function (ctx, cx, cy) {
    for (const t of FX.texts) {
      G.Font.draw(ctx, t.str, t.x - cx, t.y - cy, t.col, { align: 'center', outline: '#120d1c', shadow: false });
    }
  };

  /* ---------- crisp shape rasteriser ----------
     Fills every screen pixel in the box for which inside(wx, wy) is true,
     using horizontal runs so the shapes stay hard-edged pixel art. */
  FX.fillShape = function (ctx, cx, cy, x0, y0, x1, y1, inside, color) {
    const sx0 = Math.max(0, Math.floor(x0 - cx)), sx1 = Math.min(G.W, Math.ceil(x1 - cx));
    const sy0 = Math.max(0, Math.floor(y0 - cy)), sy1 = Math.min(G.H, Math.ceil(y1 - cy));
    ctx.fillStyle = color;
    for (let sy = sy0; sy < sy1; sy++) {
      let run = -1;
      const wy = sy + cy + 0.5;
      for (let sx = sx0; sx <= sx1; sx++) {
        const inx = sx < sx1 && inside(sx + cx + 0.5, wy);
        if (inx && run < 0) run = sx;
        else if (!inx && run >= 0) { ctx.fillRect(run, sy, sx - run, 1); run = -1; }
      }
    }
  };

  /* A telegraph shape -> { box, inside(x,y), prog(x,y) 0..1, edge(x,y) } in world space */
  FX.shape = function (t) {
    if (t.kind === 'circle' || t.kind === 'ring') {
      const r0 = t.kind === 'ring' ? t.r0 : 0;
      const e = (x, y) => Math.hypot(x - t.x, (y - t.y) / 0.8); // squashed for perspective
      return {
        box: [t.x - t.r, t.y - t.r * 0.8, t.x + t.r, t.y + t.r * 0.8],
        inside: (x, y) => { const d = e(x, y); return d <= t.r && d >= r0; },
        prog: (x, y) => (e(x, y) - r0) / (t.r - r0),
        edge: (x, y) => { const d = e(x, y); return d > t.r - 1.6 || (r0 > 0 && d < r0 + 1.6); },
      };
    }
    if (t.kind === 'sector') {
      const da = (x, y) => Math.abs(G.angDiff(Math.atan2(y - t.y, x - t.x), t.ang));
      return {
        box: [t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r],
        inside: (x, y) => Math.hypot(x - t.x, y - t.y) <= t.r && da(x, y) <= t.half,
        prog: (x, y) => Math.hypot(x - t.x, y - t.y) / t.r,
        edge: (x, y) => { const d = Math.hypot(x - t.x, y - t.y); return d > t.r - 1.6 || (t.half - da(x, y)) * d < 1.6; },
      };
    }
    // rect: from (x,y) along ang, length len, width wid
    const ca = Math.cos(t.ang), sa = Math.sin(t.ang), hw = t.wid / 2;
    const ex = t.x + ca * t.len, ey = t.y + sa * t.len;
    const U = (x, y) => (x - t.x) * ca + (y - t.y) * sa, V = (x, y) => Math.abs(-(x - t.x) * sa + (y - t.y) * ca);
    return {
      box: [Math.min(t.x, ex) - hw, Math.min(t.y, ey) - hw, Math.max(t.x, ex) + hw, Math.max(t.y, ey) + hw],
      inside: (x, y) => { const u = U(x, y); return u >= 0 && u <= t.len && V(x, y) <= hw; },
      prog: (x, y) => U(x, y) / t.len,
      edge: (x, y) => { const u = U(x, y); return V(x, y) > hw - 1.6 || u < 1.6 || u > t.len - 1.6; },
    };
  };
  FX.shapeHit = function (t, x, y) {
    return FX.shape(t).inside(x, y);
  };

  FX.drawTelegraph = function (ctx, cx, cy, t) {
    const s = FX.shape(t), b = s.box, k = Math.min(1, t.t / t.dur);
    const c = t.color || [200, 110, 255];
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 18);
    const base = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',';
    FX.fillShape(ctx, cx, cy, b[0], b[1], b[2], b[3], s.inside, base + '0.17)');
    // the brighter fill grows toward the rim: when it is full, the attack lands
    FX.fillShape(ctx, cx, cy, b[0], b[1], b[2], b[3], (x, y) => s.inside(x, y) && s.prog(x, y) <= k, base + '0.2)');
    FX.fillShape(ctx, cx, cy, b[0], b[1], b[2], b[3], (x, y) => s.inside(x, y) && s.edge(x, y), base + (0.5 + pulse * 0.45 * k).toFixed(2) + ')');
  };

  /* Sword arc: a fading crescent between two angles. */
  FX.slash = function (ctx, cx, cy, x, y, a0, a1, r0, r1, col, col2) {
    const lo = Math.min(a0, a1), span = Math.abs(a1 - a0), dir = a1 > a0 ? 1 : -1;
    const test = function (w) {
      return function (px, py) {
        const dx = px - x, dy = py - y, d = Math.hypot(dx, dy);
        if (d < r0 || d > r1) return false;
        let a = Math.atan2(dy, dx) - lo;
        a = ((a % 6.2832) + 6.2832) % 6.2832;
        if (a > span) return false;
        const lead = dir > 0 ? a / span : 1 - a / span; // 1 at the leading edge
        const thick = (d - r0) / (r1 - r0);
        return lead > w && thick > (1 - lead) * 0.9;
      };
    };
    FX.fillShape(ctx, cx, cy, x - r1, y - r1, x + r1, y + r1, test(0.0), col2);
    FX.fillShape(ctx, cx, cy, x - r1, y - r1, x + r1, y + r1, test(0.45), col);
  };

  /* ---------- light map ---------- */
  const L = (FX.Light = { c: null });
  L.resize = function () {
    L.c = G.canvas(G.W, G.H);
  };
  L.begin = function (ambient) {
    const g = L.c.g;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = ambient;
    g.fillRect(0, 0, G.W, G.H);
    g.globalCompositeOperation = 'lighter';
  };
  L.add = function (x, y, r, color, alpha) {
    if (x < -r || y < -r || x > G.W + r || y > G.H + r) return;
    const g = L.c.g, img = Art.light(r, color);
    g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
  };
  L.apply = function (ctx) {
    L.c.g.globalAlpha = 1;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(L.c, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };

  /* ---------- fog (tileable, banded) ---------- */
  function pnoise(x, y, per, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const w = (a) => ((a % per) + per) % per;
    const a = G.hash(w(xi), w(yi), s), b = G.hash(w(xi + 1), w(yi), s), c = G.hash(w(xi), w(yi + 1), s), d = G.hash(w(xi + 1), w(yi + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fogCache = {};
  FX.fogTex = function (color, seed) {
    const key = color + seed;
    if (fogCache[key]) return fogCache[key];
    const W = 256, H = 256, c = G.canvas(W, H), im = c.g.createImageData(W, H), d = im.data, rgb = Art.hex(color);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const n = pnoise(x / 32, y / 32, 8, seed) * 0.6 + pnoise(x / 16, y / 16, 16, seed + 3) * 0.28 + pnoise(x / 8, y / 8, 32, seed + 5) * 0.12;
        const v = (n - 0.44) * 3.2 + (Art.bayer(x, y) - 0.5) * 0.22;
        const lvl = v < 0 ? 0 : v > 1 ? 3 : Math.ceil(v * 3);
        const i = (y * W + x) * 4;
        d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = lvl * 62;
      }
    c.g.putImageData(im, 0, 0);
    return (fogCache[key] = c);
  };
  FX.drawFog = function (ctx, tex, ox, oy, alpha) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    const W = tex.width, H = tex.height;
    let sx = -(((ox % W) + W) % W), sy0 = -(((oy % H) + H) % H);
    for (let x = sx; x < G.W; x += W) for (let y = sy0; y < G.H; y += H) ctx.drawImage(tex, Math.round(x), Math.round(y));
    ctx.globalAlpha = 1;
  };

  /* ---------- vignette ---------- */
  FX.vignette = null;
  FX.makeVignette = function () {
    const W = G.W, H = G.H, c = G.canvas(W, H), im = c.g.createImageData(W, H), d = im.data;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2);
        const v = (Math.sqrt(dx * dx + dy * dy) - 0.72) * 1.7 + (Art.bayer(x, y) - 0.5) * 0.14;
        const lvl = v < 0 ? 0 : v > 1 ? 5 : Math.round(v * 5);
        const i = (y * W + x) * 4;
        d[i] = 6; d[i + 1] = 4; d[i + 2] = 12; d[i + 3] = lvl * 34;
      }
    c.g.putImageData(im, 0, 0);
    FX.vignette = c;
  };

  /* pixel ellipse shadow */
  const shadowCache = {};
  FX.shadow = function (ctx, x, y, rx) {
    rx = Math.max(2, Math.round(rx));
    let c = shadowCache[rx];
    if (!c) {
      const ry = Math.max(1, Math.round(rx * 0.42));
      c = G.canvas(rx * 2 + 1, ry * 2 + 1);
      Art.P(c.g).e('rgba(8,6,16,0.42)', rx, ry, rx, ry);
      shadowCache[rx] = c;
    }
    ctx.drawImage(c, Math.round(x - rx), Math.round(y - c.height / 2));
  };
})();
