/* ==========================================================================
   ui.js — HUD, inventory, boss bar, banners, toasts, and every menu screen
   (title, pause, settings, controls, credits, game over, victory) plus the
   animated pixel-art backdrop used behind the title and victory screens.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art, Font = G.Font, FX = G.FX, P = Art.P;
  const UI = (G.UI = { stack: [], sel: 0, toasts: [], ban: null, mx: -1, my: -1, t: 0, drag: null });
  const panel = (ctx, x, y, w, h, o) => G.Dialogue.panel(ctx, x, y, w, h, o);

  /* ====================================================================== */
  /* BACKDROP (title = night, victory = dawn)                                */
  /* ====================================================================== */
  const SKY = {
    night: ['#0a0718', '#110c2a', '#1a1240', '#261a58', '#362372', '#4a2f8c', '#6a40a8', '#9058c0'],
    dawn: ['#27335e', '#3d4580', '#6a5796', '#a2688f', '#d87f78', '#f2a65a', '#ffcf7a', '#ffeeb0'],
  };
  const skyCache = {};
  function sky(mode) {
    const key = mode + G.W + 'x' + G.H;
    if (skyCache[key]) return skyCache[key];
    const W = G.W, H = G.H, c = G.canvas(W, H), im = c.g.createImageData(W, H), d = im.data;
    const cols = SKY[mode].map(Art.hex), n = cols.length;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const f = Math.pow(y / (H * 0.8), 1.25) * (n - 1);
        let i = Math.floor(f + (Art.bayer(x, y) - 0.5) * 0.9);
        i = i < 0 ? 0 : i >= n ? n - 1 : i;
        const k = (y * W + x) * 4;
        d[k] = cols[i][0]; d[k + 1] = cols[i][1]; d[k + 2] = cols[i][2]; d[k + 3] = 255;
      }
    c.g.putImageData(im, 0, 0);
    return (skyCache[key] = c);
  }

  function tower(p, x, w, top, bottom, o) {
    const B = o.body, R = o.rim, cx = x + (w >> 1);
    p.r(B, x, top, w, bottom - top);
    p.r(R, x, top, 1, bottom - top);
    if (o.broken) {
      for (let i = 0; i < w; i++) { const hgt = Math.round(G.noise(i / 2.2, 1, x) * 9); p.r(B, x + i, top - hgt, 1, hgt); if (i === 0) p.r(R, x, top - hgt, 1, hgt); }
    } else if (o.roof) {
      for (let i = 0; i < o.roof; i++) {
        const hw = Math.ceil(((w / 2 + 2) * (i + 1)) / o.roof);
        p.r(B, cx - hw, top - o.roof + i, hw * 2 + (w % 2), 1);
        p.px(R, cx - hw, top - o.roof + i);
      }
      p.r(B, cx, top - o.roof - 5, 1, 5); p.r(o.flag, cx + 1, top - o.roof - 5, 3, 2);
    } else {
      for (let i = -1; i < w + 1; i += 4) p.r(B, x + i, top - 3, 2, 3);
      p.r(B, x - 1, top, w + 2, 2);
    }
    (o.win || []).forEach(function (wy, i) { p.r(o.glow, cx - 1 + ((i % 2) * 2 - 1) * (w > 14 ? 3 : 0), top + wy, 2, 4).px(o.glow2, cx - 1 + ((i % 2) * 2 - 1) * (w > 14 ? 3 : 0), top + wy); });
  }
  const castleCache = {};
  function castle(mode) {
    if (castleCache[mode]) return castleCache[mode];
    const night = mode === 'night';
    const c = G.canvas(260, 170), p = P(c.g);
    const o = night
      ? { body: '#0d0820', rim: '#4a2e8a', glow: '#c88aff', glow2: '#ffffff', flag: '#9a5cff' }
      : { body: '#2a2440', rim: '#f2a65a', glow: '#ffcf7a', glow2: '#fff0b0', flag: '#e5493f' };
    const T = (x, w, top, bottom, e) => tower(p, x, w, top, bottom, Object.assign({}, o, e));
    // the hill
    for (let x = 0; x < 260; x++) {
      const h = Math.round(46 * Math.pow(Math.sin((x / 260) * Math.PI), 0.8) + G.noise(x / 9, 2, 4) * 5);
      p.r(o.body, x, 170 - h, 1, h);
      if (!night || x < 130) p.px(o.rim, x, 170 - h);
    }
    // curtain walls
    T(58, 144, 112, 140, {});
    T(40, 14, 92, 142, { roof: 12, win: [8, 24] });
    T(206, 14, 98, 142, { broken: true, win: [10] });
    T(76, 18, 70, 130, { roof: 18, win: [10, 26, 40] });
    T(166, 18, 78, 130, { broken: true, win: [12, 30] });
    T(98, 12, 84, 130, { win: [8] });
    T(150, 12, 88, 130, { win: [8] });
    // the great keep
    T(112, 36, 46, 130, { roof: 30, win: [12, 12, 34, 34] });
    T(124, 12, 24, 60, { roof: 14, win: [6] });
    // throne-room window
    p.r(o.glow, 126, 76, 8, 14).r(o.glow2, 128, 78, 4, 10).r(o.body, 129, 76, 2, 14).r(o.body, 126, 82, 8, 1).px(o.body, 126, 76).px(o.body, 133, 76);
    // gate
    p.r(night ? '#1c1032' : '#151226', 124, 122, 12, 14).px(o.body, 124, 122).px(o.body, 135, 122);
    // ivy and battlements detail
    for (let i = 0; i < 40; i++) { const x = 60 + ((i * 37) % 140), y = 114 + ((i * 13) % 24); p.px(night ? '#150f2a' : '#3a3458', x, y); }
    return (castleCache[mode] = c);
  }
  const hillCache = {};
  function hills(seed, col, rim, amp, trees) {
    const key = seed + col;
    if (hillCache[key]) return hillCache[key];
    const W = 512, H = 90, c = G.canvas(W, H), p = P(c.g);
    for (let x = 0; x < W; x++) {
      const a = (x / W) * Math.PI * 2;
      let h = 30 + Math.sin(a + seed) * amp + Math.sin(a * 3 + seed * 2) * amp * 0.5 + Math.sin(a * 7 + seed * 5) * amp * 0.22;
      if (trees) h += Math.abs(Math.sin(a * 41 + seed)) * 5 + Math.abs(Math.sin(a * 67 + seed * 3)) * 3;
      h = Math.round(h);
      p.r(col, x, H - h, 1, h);
      if (rim) p.px(rim, x, H - h);
    }
    return (hillCache[key] = c);
  }
  function strip(ctx, img, ox, y) {
    const W = img.width;
    for (let x = -(((ox % W) + W) % W); x < G.W; x += W) ctx.drawImage(img, Math.round(x), Math.round(y));
  }
  let moonImg = null, sunImg = null;
  function moon() {
    if (moonImg) return moonImg;
    const c = G.canvas(31, 31), p = P(c.g);
    p.e('#cfc6e8', 15, 15, 14, 14).e('#f3eeff', 14, 14, 12, 12);
    p.e('#cfc6e8', 10, 10, 3, 2).e('#cfc6e8', 18, 17, 4, 3).e('#b9aed8', 19, 18, 2, 1).e('#cfc6e8', 9, 20, 2, 2).px('#b9aed8', 20, 8).px('#b9aed8', 21, 9);
    return (moonImg = c);
  }
  function sun() {
    if (sunImg) return sunImg;
    const c = G.canvas(41, 41), p = P(c.g);
    p.e('#ffcf7a', 20, 20, 20, 20).e('#ffeeb0', 20, 20, 16, 16).e('#fffbe0', 20, 20, 11, 11);
    return (sunImg = c);
  }
  const STARS = [];
  (function () { const r = G.rng(99); for (let i = 0; i < 110; i++) STARS.push([r(), r() * 0.62, r() * 6.28, r() > 0.86 ? 1 : 0]); })();

  UI.backdrop = function (ctx, mode, t) {
    const W = G.W, H = G.H, night = mode === 'night';
    ctx.drawImage(sky(mode), 0, 0);
    const horizon = Math.round(H * 0.76);
    if (night) {
      for (const s of STARS) {
        const tw = Math.sin(t * (1 + s[3]) + s[2]);
        if (tw < -0.55) continue;
        ctx.fillStyle = tw > 0.6 ? '#ffffff' : s[3] ? '#d9c8ff' : '#8f86c0';
        const x = Math.round(s[0] * W), y = Math.round(s[1] * H);
        ctx.fillRect(x, y, 1, 1);
        if (s[3] && tw > 0.75) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      }
      const mx = Math.round(W * 0.2), my = Math.round(H * 0.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(Art.light(64, '#2a2058'), mx - 64, my - 64);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(moon(), mx - 15, my - 15);
    } else {
      const sx = Math.round(W * 0.26), sy = horizon - 30 - Math.round(Math.min(1, t / 14) * 26);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(Art.light(120, '#5a3418'), sx - 120, sy - 120);
      ctx.drawImage(Art.light(60, '#6a4a20'), sx - 60, sy - 60);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(sun(), sx - 20, sy - 20);
      // long thin clouds
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 173 + t * (3 + i)) % (W + 160)) - 80, cy = Math.round(H * (0.14 + i * 0.085));
        ctx.fillStyle = i % 2 ? '#ffd9a8' : '#f2a0a0';
        ctx.fillRect(Math.round(cx), cy, 54 + i * 9, 2); ctx.fillRect(Math.round(cx) + 8, cy - 1, 30 + i * 5, 1); ctx.fillRect(Math.round(cx) + 14, cy + 2, 26, 1);
      }
      // birds
      for (let i = 0; i < 6; i++) {
        const bx = Math.round(((t * 9 + i * 71) % (W + 60)) - 30), by = Math.round(H * 0.26 + Math.sin(t * 0.7 + i * 1.9) * 9 + i * 6);
        const up = Math.floor(t * 4 + i) % 2;
        ctx.fillStyle = '#2a2440';
        ctx.fillRect(bx - 2, by + (up ? 0 : -1), 2, 1); ctx.fillRect(bx, by + (up ? -1 : 0), 1, 1); ctx.fillRect(bx + 1, by + (up ? 0 : -1), 2, 1);
      }
    }
    // far ridge, castle on its hill, near ridges
    strip(ctx, hills(1, night ? '#2a1c58' : '#6a5796', night ? '#4a3090' : '#a2688f', 9, false), t * 1.2, horizon - 82);
    const cx = Math.round(W * 0.68), cimg = castle(mode);
    if (night) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8 + Math.sin(t * 1.3) * 0.2;
      ctx.drawImage(Art.light(120, '#5a2a9a'), cx - 120, horizon - 206);
      ctx.drawImage(Art.light(56, '#6a3ab0'), cx - 56, horizon - 150);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(cimg, cx - 130, horizon - 150);
    if (night) {
      // motes rising from the weeping keep
      for (let i = 0; i < 26; i++) {
        const life = ((t * (8 + (i % 5) * 3) + i * 23) % 70) / 70;
        const x = cx + Math.round(Math.sin(i * 12.9) * 26 + Math.sin(t * 0.8 + i) * 4), y = horizon - 96 - Math.round(life * 70);
        if (life > 0.85 && i % 2) continue;
        ctx.fillStyle = life < 0.4 ? '#ecd0ff' : life < 0.7 ? '#b872ff' : '#7d42c8';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    strip(ctx, hills(4, night ? '#1a1238' : '#3d3566', night ? '#33226a' : '#8a5f95', 12, true), t * 2.6 + 90, horizon - 62);
    if (night) FX.drawFog(ctx, FX.fogTex('#8a62d0', 3), t * 5, -horizon + 30, 0.34);
    else FX.drawFog(ctx, FX.fogTex('#ffd9a8', 3), t * 4, -horizon + 30, 0.22);
    strip(ctx, hills(9, night ? '#0e0a20' : '#1f1c38', night ? '#1e1642' : null, 10, true), t * 5 + 200, horizon - 34);
    ctx.fillStyle = night ? '#0e0a20' : '#1f1c38';
    ctx.fillRect(0, horizon + 50, W, H);
    if (night) FX.drawFog(ctx, FX.fogTex('#5a40a0', 8), -t * 8, -horizon - 10, 0.3);
    // foreground: framing trees and the knight on a rise
    const tcol = night ? '#04030a' : '#0e0d1c';
    const defs = G.Props.defs, tr = [defs.treeB0.img, defs.tree1.img, defs.treeB1.img, defs.tree2.img, defs.tree0.img, defs.tree3.img];
    const sway = (i) => Math.round(Math.sin(t * 0.9 + i * 1.7) * 1);
    const put = function (img, x, y, i) { const s = Art.silhouette(img, tcol); ctx.drawImage(s, Math.round(x - s.width / 2) + sway(i), Math.round(y - s.height)); };
    ctx.fillStyle = tcol;
    for (let x = 0; x < W; x++) {
      const h = 14 + Math.round(Math.sin(x / 47) * 4 + Math.sin(x / 13 + 2) * 2 + 26 * Math.pow(Math.max(0, 1 - x / (W * 0.36)), 1.6) + 20 * Math.pow(Math.max(0, (x - W * 0.72) / (W * 0.28)), 2));
      ctx.fillRect(x, H - h, 1, h);
    }
    put(tr[0], 10, H - 22, 0); put(tr[1], 46, H - 30, 1); put(tr[2], W - 14, H - 16, 2); put(tr[3], W - 52, H - 10, 3); put(tr[4], W - 88, H - 6, 4);
    put(tr[5], -8, H + 6, 5); put(tr[1], W + 4, H + 10, 6);
    const kx = Math.round(W * 0.3), ky = H - 15 - Math.round(Math.sin(kx / 47) * 4 + Math.sin(kx / 13 + 2) * 2 + 26 * Math.pow(Math.max(0, 1 - kx / (W * 0.36)), 1.6));
    const kn = G.Sprites.knight[night ? 'up' : 'right'][0];
    ctx.drawImage(kn, kx - 8, ky - kn.height + 3);
    ctx.globalAlpha = night ? 0.55 : 0.3;
    ctx.drawImage(Art.silhouette(kn, night ? '#120d2c' : '#3a2440'), kx - 8, ky - kn.height + 3);
    ctx.globalAlpha = 1;
    if (night) {
      for (let i = 0; i < 16; i++) {
        if (Math.sin(t * 2 + i * 2.4) < 0) continue;
        const x = Math.round(G.hash(i, 3, 1) * W + Math.sin(t * 0.4 + i) * 14), y = Math.round(H * 0.72 + G.hash(i, 7, 2) * H * 0.24 + Math.cos(t * 0.5 + i * 2) * 6);
        ctx.fillStyle = '#d8ff8a';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  };

  /* ---------- logo ---------- */
  function gradText(text, scale, bands, outline) {
    const w = Font.width(text, scale) + 4, h = 9 * scale + 4;
    const c = G.canvas(w, h);
    Font.draw(c.g, text, 2, 2, '#ffffff', { scale: scale, shadow: false });
    c.g.globalCompositeOperation = 'source-atop';
    const bh = (7 * scale) / bands.length;
    for (let i = 0; i < bands.length; i++) { c.g.fillStyle = bands[i]; c.g.fillRect(0, 2 + Math.round(i * bh), w, Math.ceil(bh) + (i === bands.length - 1 ? 9 : 0)); }
    c.g.globalCompositeOperation = 'source-over';
    const out = G.canvas(w, h + scale);
    out.g.drawImage(Art.silhouette(c, outline), 0, scale);
    out.g.drawImage(Art.silhouette(c, outline), 0, scale - 1);
    out.g.drawImage(c, 0, 0);
    return Art.outline(out, outline);
  }
  const textCache = {};
  UI.bigText = function (ctx, text, x, y, scale, bands, outline) {
    const key = text + scale + bands[0];
    const img = textCache[key] || (textCache[key] = gradText(text, scale, bands, outline));
    ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y));
    return img;
  };
  const LILAC = ['#ffffff', '#ecd0ff', '#d9a8ff', '#b872ff', '#9a5cff', '#7d42c8', '#5a2f9a'];
  const GOLD = ['#fffbe0', '#ffeeb0', '#ffe36e', '#f6cf4f', '#f2a65a', '#c2882b', '#8a5a1c'];
  const BLOOD = ['#ffb0a8', '#ff8a80', '#e5493f', '#c0392f', '#a92a3a', '#7a1c2c', '#57122a'];

  /* ====================================================================== */
  /* MENUS                                                                   */
  /* ====================================================================== */
  const A = G.Audio;
  const slider = (get, set) => ({ get: get, set: function (v) { set(G.clamp(Math.round(v * 10) / 10, 0, 1)); A.save(); } });
  const MENUS = {
    title: {
      items: () => [
        { label: 'Start Game', act: (g) => g.newGame() },
        { label: 'Controls', act: () => UI.push('controls') },
        { label: 'Credits', act: () => UI.push('credits') },
      ],
    },
    pause: {
      title: 'PAUSED', panel: true, w: 176,
      items: () => [
        { label: 'Resume', act: (g) => g.resume() },
        { label: 'Restart from checkpoint', act: (g) => { g.resume(); g.respawn(); } },
        { label: 'Settings', act: () => UI.push('settings') },
        { label: 'Controls', act: () => UI.push('controls') },
        { label: 'Main Menu', act: (g) => g.toTitle() },
      ],
    },
    settings: {
      title: 'SETTINGS', panel: true, w: 196,
      items: () => [
        { label: 'Music', slider: slider(() => A.musicVol, (v) => { A.musicVol = v; }) },
        { label: 'Sound FX', slider: slider(() => A.sfxVol, (v) => { A.sfxVol = v; A.sfx('pickup'); }) },
        { label: 'Mute all', toggle: () => A.muted, act: () => { A.muted = !A.muted; A.save(); } },
        { label: 'Back', act: () => UI.pop() },
      ],
    },
    controls: {
      title: 'CONTROLS', panel: true, w: 236, bodyH: G.CONTROLS.length * 11 + 6,
      body: function (ctx, x, y, w) {
        G.CONTROLS.forEach(function (c, i) {
          Font.draw(ctx, c[0], x + 14, y + i * 11, '#ffe36e');
          Font.draw(ctx, c[1], x + 118, y + i * 11, '#f3eedc');
        });
      },
      items: () => [{ label: 'Back', act: () => UI.pop() }],
    },
    credits: {
      title: 'CREDITS', panel: true, w: 250, bodyH: 92,
      body: function (ctx, x, y, w) {
        const rows = [
          ['#ffe36e', 'THE CURSE OF THE OBSIDIAN KING'],
          ['#f3eedc', 'A pixel-art adventure for the browser.'],
          ['', ''],
          ['#b9a0e8', 'Music'],
          ['#f3eedc', '"v3" - the jungle and the castle'],
          ['#f3eedc', '"BeepBox-Villain" - the Obsidian King'],
          ['#b9a0e8', 'Art, code and sound effects'],
          ['#f3eedc', 'All sprites, tiles and effects are original,'],
          ['#f3eedc', 'drawn pixel by pixel in code. No libraries.'],
        ];
        rows.forEach((r, i) => r[1] && Font.draw(ctx, r[1], x + w / 2, y + i * 10, r[0], { align: 'center' }));
      },
      items: () => [{ label: 'Back', act: () => UI.pop() }],
    },
    gameover: {
      items: () => [
        { label: 'Retry', act: (g) => g.respawn() },
        { label: 'Return to main menu', act: (g) => g.toTitle() },
      ],
    },
    victory: {
      items: () => [
        { label: 'Play Again', act: (g) => g.newGame() },
        { label: 'Main Menu', act: (g) => g.toTitle() },
      ],
    },
  };
  UI.MENUS = MENUS;

  UI.root = function (game) {
    if (game.state === 'title') return 'title';
    if (game.state === 'gameover') return game.stateT > 1.6 ? 'gameover' : null;
    if (game.state === 'victory') return game.stateT > 9 ? 'victory' : null;
    if (game.paused) return 'pause';
    return null;
  };
  UI.current = function (game) { return UI.stack.length ? UI.stack[UI.stack.length - 1] : UI.root(game); };
  UI.push = function (name) { UI.stack.push(name); UI.sel = 0; };
  UI.pop = function () { UI.stack.pop(); UI.sel = 0; };
  UI.reset = function () { UI.stack.length = 0; UI.sel = 0; };

  function layout(name, game) {
    const m = MENUS[name], items = m.items(game), W = G.W, H = G.H;
    const L = { m: m, items: items, rects: [] };
    if (m.panel) {
      L.w = m.w; L.h = 26 + (m.bodyH || 0) + items.length * 15 + 8;
      L.x = Math.round((W - L.w) / 2); L.y = Math.round((H - L.h) / 2);
      let y = L.y + 26 + (m.bodyH || 0);
      for (let i = 0; i < items.length; i++) { L.rects.push({ x: L.x + 8, y: y, w: L.w - 16, h: 14 }); y += 15; }
    } else {
      let y = name === 'title' ? Math.round(H * 0.56) : name === 'victory' ? H - 44 : Math.round(H * 0.6);
      for (let i = 0; i < items.length; i++) { L.rects.push({ x: Math.round(W / 2) - 70, y: y, w: 140, h: 14 }); y += 16; }
    }
    return L;
  }
  const inside = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  const sliderRect = (r) => ({ x: r.x + r.w - 76, y: r.y + 3, w: 70, h: 8 });

  UI.update = function (dt, game) {
    UI.t += dt;
    const name = UI.current(game), I = G.Input;
    if (!name) return;
    const L = layout(name, game), n = L.items.length;
    UI.sel = G.clamp(UI.sel, 0, n - 1);
    const moved = I.mouse.x !== UI.mx || I.mouse.y !== UI.my;
    UI.mx = I.mouse.x; UI.my = I.mouse.y;
    let hover = -1;
    for (let i = 0; i < n; i++) if (inside(L.rects[i], I.mouse.x, I.mouse.y)) hover = i;
    if (hover >= 0 && (moved || I.mouse.clicked) && hover !== UI.sel) { UI.sel = hover; A.sfx('ui', 0, 0.5); }
    if (I.hit('up')) { UI.sel = (UI.sel + n - 1) % n; A.sfx('ui', 0, 0.6); }
    if (I.hit('down')) { UI.sel = (UI.sel + 1) % n; A.sfx('ui', 0, 0.6); }
    const it = L.items[UI.sel], r = L.rects[UI.sel];
    if (it.slider) {
      if (I.hit('left')) it.slider.set(it.slider.get() - 0.1);
      if (I.hit('right')) it.slider.set(it.slider.get() + 0.1);
      const sr = sliderRect(r);
      if (I.mouse.clicked && inside({ x: sr.x - 4, y: r.y, w: sr.w + 8, h: r.h }, I.mouse.x, I.mouse.y)) UI.drag = it.label;
      if (UI.drag === it.label && I.mouse.down) {
        const v = G.clamp((I.mouse.x - sr.x) / sr.w, 0, 1);
        if (Math.abs(v - it.slider.get()) >= 0.05) it.slider.set(v);
      }
    }
    if (!I.mouse.down) UI.drag = null;
    const click = I.mouse.clicked && hover === UI.sel;
    if (it.act && (I.hit('confirm') || click)) {
      A.sfx('uiOk');
      I.consume('confirm'); I.consume('attack'); I.mouse.clicked = false;
      it.act(game);
    } else if (I.hit('pause')) {
      I.consume('pause');
      if (UI.stack.length) { UI.pop(); A.sfx('ui'); }
      else if (name === 'pause') game.resume();
    }
    I.mouse.clicked = false;
  };

  function drawItems(ctx, L) {
    for (let i = 0; i < L.items.length; i++) {
      const it = L.items[i], r = L.rects[i], sel = i === UI.sel;
      const col = sel ? '#ffe36e' : '#cfc6dc';
      if (it.slider || it.toggle) {
        Font.draw(ctx, it.label, r.x + 12, r.y + 3, col);
        if (sel) arrow(ctx, r.x + 3, r.y + 4, 1);
        if (it.slider) {
          const s = sliderRect(r), v = it.slider.get();
          ctx.fillStyle = '#07050c'; ctx.fillRect(s.x - 1, s.y - 1, s.w + 2, s.h + 2);
          ctx.fillStyle = '#2e1a54'; ctx.fillRect(s.x, s.y, s.w, s.h);
          for (let k = 0; k < 10; k++) {
            ctx.fillStyle = k < Math.round(v * 10) ? (sel ? '#ffe36e' : '#b872ff') : '#1c1032';
            ctx.fillRect(s.x + 1 + k * 7, s.y + 1, 5, s.h - 2);
          }
        } else {
          const on = it.toggle();
          const bx = r.x + r.w - 76;
          ctx.fillStyle = '#07050c'; ctx.fillRect(bx - 1, r.y + 2, 12, 10);
          ctx.fillStyle = on ? '#e5493f' : '#2e1a54'; ctx.fillRect(bx, r.y + 3, 10, 8);
          Font.draw(ctx, on ? 'MUTED' : 'Sound on', bx + 16, r.y + 3, on ? '#ff8a80' : '#8ff7a0');
        }
      } else {
        const cx = r.x + r.w / 2, w = Font.width(it.label);
        Font.draw(ctx, it.label, cx, r.y + 3, col, { align: 'center', outline: L.m.panel ? null : '#120d1c' });
        if (sel) {
          const b = Math.round(Math.sin(UI.t * 6) * 1.2);
          arrow(ctx, Math.round(cx - w / 2) - 11 - b, r.y + 4, 1);
          arrow(ctx, Math.round(cx + w / 2) + 6 + b, r.y + 4, -1);
        }
      }
    }
  }
  function arrow(ctx, x, y, dir) {
    ctx.fillStyle = '#120d1c';
    for (let i = 0; i < 4; i++) ctx.fillRect(dir > 0 ? x + i : x + 4 - i, y - 1 + i, 2, 9 - i * 2);
    ctx.fillStyle = '#ffe36e';
    for (let i = 0; i < 4; i++) ctx.fillRect(dir > 0 ? x + i : x + 4 - i, y + i, 1, 7 - i * 2);
  }

  function drawMenu(ctx, name, game) {
    const L = layout(name, game), m = L.m;
    if (m.panel) {
      ctx.fillStyle = 'rgba(6,4,14,0.62)';
      ctx.fillRect(0, 0, G.W, G.H);
      panel(ctx, L.x, L.y, L.w, L.h);
      Font.draw(ctx, m.title, L.x + L.w / 2, L.y + 9, '#ecd0ff', { align: 'center' });
      ctx.fillStyle = '#4c2a84'; ctx.fillRect(L.x + 10, L.y + 20, L.w - 20, 1);
      if (m.body) m.body(ctx, L.x, L.y + 27, L.w);
    }
    drawItems(ctx, L);
  }

  /* ---------- full-screen states ---------- */
  UI.drawTitle = function (ctx, game) {
    const W = G.W, H = G.H, t = UI.t;
    UI.backdrop(ctx, 'night', t);
    const top = UI.stack.length ? null : 'title';
    const y0 = Math.round(H * 0.13);
    Font.draw(ctx, 'T H E   C U R S E   O F   T H E', W / 2, y0, '#d9c8ff', { align: 'center', outline: '#120d1c' });
    UI.bigText(ctx, 'OBSIDIAN KING', W / 2, y0 + 13 + Math.round(Math.sin(t * 1.4) * 1), 3, LILAC, '#1c1032');
    ctx.fillStyle = '#7d42c8';
    ctx.fillRect(Math.round(W / 2) - 70, y0 + 50, 140, 1);
    ctx.fillStyle = '#ecd0ff';
    ctx.fillRect(Math.round(W / 2) - 2, y0 + 49, 4, 3);
    if (top) {
      drawMenu(ctx, 'title', game);
      if (!G.Audio.unlocked && Math.floor(t * 2) % 2) Font.draw(ctx, 'Press any key or click', W / 2, H - 14, '#8f86c0', { align: 'center' });
      else Font.draw(ctx, 'Arrows / mouse to choose - Enter to confirm', W / 2, H - 14, '#5f5890', { align: 'center' });
    } else drawMenu(ctx, UI.current(game), game);
  };

  UI.drawGameOver = function (ctx, game) {
    const W = G.W, H = G.H, t = game.stateT, k = Math.min(1, t / 1.4);
    ctx.fillStyle = 'rgba(10,2,8,' + (k * 0.74).toFixed(2) + ')';
    ctx.fillRect(0, 0, W, H);
    // closing blood-red vignette bars
    ctx.fillStyle = 'rgba(90,10,26,' + (k * 0.35).toFixed(2) + ')';
    ctx.fillRect(0, 0, W, Math.round(k * 22)); ctx.fillRect(0, H - Math.round(k * 22), W, Math.round(k * 22));
    if (t > 0.5) {
      ctx.globalAlpha = Math.min(1, (t - 0.5) / 0.8);
      const sc = W >= 440 ? 3 : 2;
      UI.bigText(ctx, 'YOU HAVE FALLEN', W / 2, Math.round(H * 0.3), sc, BLOOD, '#1a0508');
      Font.draw(ctx, 'The curse endures... for now.', W / 2, Math.round(H * 0.3) + 12 * sc, '#c9a0a8', { align: 'center' });
      ctx.globalAlpha = 1;
    }
    if (UI.current(game)) drawMenu(ctx, UI.current(game), game);
  };

  UI.drawVictory = function (ctx, game) {
    const W = G.W, H = G.H, t = game.stateT;
    UI.backdrop(ctx, 'dawn', t);
    const sc = W >= 460 ? 3 : 2;
    ctx.globalAlpha = Math.min(1, t / 1.5);
    UI.bigText(ctx, 'THE KINGDOM IS FREE', W / 2, Math.round(H * 0.1), sc, GOLD, '#3a2010');
    ctx.globalAlpha = 1;
    const lines = [
      'The crying stones have fallen silent.',
      'Sunlight touches the towers of Valdris once more,',
      'and the old king sleeps at last.',
    ];
    const y0 = Math.round(H * 0.1) + 12 * sc + 8;
    lines.forEach(function (s, i) {
      const a = G.clamp((t - 2 - i * 1.8) / 1.2, 0, 1);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      Font.draw(ctx, s, W / 2, y0 + i * 12, '#fff6dc', { align: 'center', outline: '#3a2440' });
    });
    if (t > 7.6) {
      ctx.globalAlpha = G.clamp((t - 7.6) / 1.2, 0, 1);
      const s = game.stats, mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
      Font.draw(ctx, 'Time ' + mm + ':' + (ss < 10 ? '0' : '') + ss + '    Falls ' + s.deaths + '    Foes slain ' + s.kills, W / 2, y0 + 44, '#ffe36e', { align: 'center', outline: '#3a2440' });
    }
    ctx.globalAlpha = 1;
    if (UI.current(game)) drawMenu(ctx, UI.current(game), game);
  };

  UI.drawOverlayMenu = function (ctx, game) {
    const name = UI.current(game);
    if (name) drawMenu(ctx, name, game);
  };

  /* ====================================================================== */
  /* HUD                                                                     */
  /* ====================================================================== */
  UI.toast = function (text, col) { UI.toasts.push({ text: text, t: 0, col: col || '#f3eedc' }); if (UI.toasts.length > 3) UI.toasts.shift(); };
  UI.banner = function (title, sub) { UI.ban = { title: title, sub: sub || '', t: 0 }; };

  const ICONS = {};
  function icon(name) {
    if (ICONS[name]) return ICONS[name];
    const rows = {
      sound: ['...#....', '..##.#..', '####..#.', '####.#.#', '####.#.#', '####..#.', '..##.#..', '...#....'],
      mute: ['...#....', '..##....', '####.#.#', '####..#.', '####..#.', '####.#.#', '..##....', '...#....'],
      pause: ['........', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '........'],
    }[name];
    const c = G.canvas(8, 8);
    c.g.fillStyle = '#ecd0ff';
    rows.forEach((r, y) => { for (let x = 0; x < 8; x++) if (r[x] === '#') c.g.fillRect(x, y, 1, 1); });
    return (ICONS[name] = c);
  }
  UI.buttons = function () {
    return [
      { id: 'sound', x: G.W - 36, y: 5, w: 14, h: 14 },
      { id: 'pause', x: G.W - 19, y: 5, w: 14, h: 14 },
    ];
  };
  /* returns true when a HUD button swallowed the click */
  UI.hudClick = function (game) {
    const I = G.Input;
    if (!I.mouse.clicked) return false;
    for (const b of UI.buttons()) {
      if (!inside(b, I.mouse.x, I.mouse.y)) continue;
      I.mouse.clicked = false;
      A.sfx('ui');
      game.pause();
      if (b.id === 'sound') UI.push('settings');
      return true;
    }
    return false;
  };

  function slot(ctx, x, y, img, label, dim) {
    ctx.fillStyle = '#07050c'; ctx.fillRect(x, y, 19, 19);
    ctx.fillStyle = 'rgba(28,16,50,0.92)'; ctx.fillRect(x + 1, y + 1, 17, 17);
    ctx.fillStyle = '#4c2a84'; ctx.fillRect(x + 1, y + 1, 17, 1); ctx.fillRect(x + 1, y + 1, 1, 17);
    ctx.fillStyle = '#1c1032'; ctx.fillRect(x + 1, y + 17, 17, 1); ctx.fillRect(x + 17, y + 1, 1, 17);
    if (dim) ctx.globalAlpha = 0.35;
    ctx.drawImage(img, x + 9 - (img.width >> 1), y + 9 - (img.height >> 1));
    ctx.globalAlpha = 1;
    if (label) Font.draw(ctx, label, x + 18, y + 11, '#ffffff', { align: 'right', outline: '#07050c', shadow: false });
  }

  UI.drawHUD = function (ctx, game) {
    const W = G.W, H = G.H, p = game.player, inv = game.inv, S = G.Sprites;
    // portrait
    ctx.fillStyle = '#07050c'; ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = '#b9a0e8'; ctx.fillRect(5, 5, 22, 22);
    ctx.fillStyle = '#2e1a54'; ctx.fillRect(6, 6, 20, 20);
    ctx.fillStyle = '#4c2a84'; ctx.fillRect(6, 18, 20, 8);
    const kn = S.knight.down[0];
    ctx.drawImage(kn, 0, 0, kn.width, 17, 16 - (kn.width >> 1), 8, kn.width, 17);
    if (p.flash > 0 || (p.hp / p.maxHp < 0.3 && Math.floor(G.time * 5) % 2)) { ctx.fillStyle = 'rgba(229,73,63,0.4)'; ctx.fillRect(6, 6, 20, 20); }
    // health bar
    const bw = Math.round(p.maxHp * 0.84), bx = 31, by = 6;
    ctx.fillStyle = '#07050c'; ctx.fillRect(bx - 1, by - 1, bw + 4, 11);
    ctx.fillStyle = '#b9a0e8'; ctx.fillRect(bx, by, bw + 2, 9);
    ctx.fillStyle = '#3a1220'; ctx.fillRect(bx + 1, by + 1, bw, 7);
    const lag = Math.round((bw * Math.max(0, p.hpLag)) / p.maxHp), cur = Math.round((bw * Math.max(0, p.hp)) / p.maxHp);
    if (lag > cur) { ctx.fillStyle = '#f6cf4f'; ctx.fillRect(bx + 1, by + 1, lag, 7); }
    if (cur > 0) {
      const low = p.hp / p.maxHp < 0.3 && Math.floor(G.time * 5) % 2;
      ctx.fillStyle = low ? '#ff8a80' : '#e5493f'; ctx.fillRect(bx + 1, by + 1, cur, 7);
      ctx.fillStyle = low ? '#ffffff' : '#ff8a80'; ctx.fillRect(bx + 1, by + 2, cur, 1);
      ctx.fillStyle = '#a92a3a'; ctx.fillRect(bx + 1, by + 6, cur, 2);
    }
    for (let x = 25; x < p.maxHp; x += 25) { ctx.fillStyle = 'rgba(7,5,12,0.5)'; ctx.fillRect(bx + Math.round(x * 0.84), by + 1, 1, 7); }
    Font.draw(ctx, Math.ceil(Math.max(0, p.hp)) + '/' + p.maxHp, bx + bw + 7, by + 1, '#f3eedc', { outline: '#07050c', shadow: false });
    // area + objective
    Font.draw(ctx, game.map.name, bx, 19, '#d9a8ff', { outline: '#07050c', shadow: false });
    if (game.objective) {
      ctx.fillStyle = '#ffe36e'; ctx.fillRect(6, 35, 3, 3); ctx.fillStyle = '#07050c'; ctx.fillRect(5, 34, 5, 1); ctx.fillRect(5, 38, 5, 1); ctx.fillRect(5, 35, 1, 3); ctx.fillRect(9, 35, 1, 3);
      Font.draw(ctx, game.objective, 13, 33, '#f3eedc', { outline: '#07050c', shadow: false });
    }
    // buttons
    for (const b of UI.buttons()) {
      const hov = inside(b, G.Input.mouse.x, G.Input.mouse.y);
      ctx.fillStyle = '#07050c'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = hov ? '#7d42c8' : '#2e1a54'; ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      ctx.fillStyle = hov ? '#b872ff' : '#4c2a84'; ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, 1);
      ctx.drawImage(icon(b.id === 'pause' ? 'pause' : A.muted ? 'mute' : 'sound'), b.x + 3, b.y + 3);
    }
    // inventory
    let x = 5;
    const y = H - 24;
    slot(ctx, x, y, S.items.sword); x += 20;
    slot(ctx, x, y, S.items.shield); x += 20;
    slot(ctx, x, y, S.items.potion, String(inv.potions), inv.potions <= 0); 
    Font.draw(ctx, 'Q', x + 2, y + 2, '#ffe36e', { outline: '#07050c', shadow: false });
    x += 20;
    if (inv.planks > 0) { slot(ctx, x, y, S.items.plank, inv.planks + '/3'); x += 20; }
    if (inv.key) { slot(ctx, x, y, S.items.key); x += 20; }
    if (inv.relic) { slot(ctx, x, y, S.items.relic); x += 20; }
    // boss bar
    const b = game.boss;
    if (b && !b.dead && game.bossBar > 0 && !G.Dialogue.active) {
      const w = Math.min(230, W - 250), bx2 = Math.round((W - w) / 2), by2 = H - 17;
      ctx.globalAlpha = Math.min(1, game.bossBar);
      Font.draw(ctx, b.name, W / 2, by2 - 11, b.type === 'king' ? '#ecd0ff' : '#8ff7e2', { align: 'center', outline: '#07050c', shadow: false });
      ctx.fillStyle = '#07050c'; ctx.fillRect(bx2 - 2, by2 - 2, w + 4, 10);
      ctx.fillStyle = b.type === 'king' ? '#b9a0e8' : '#8ad0c0'; ctx.fillRect(bx2 - 1, by2 - 1, w + 2, 8);
      ctx.fillStyle = '#1c1032'; ctx.fillRect(bx2, by2, w, 6);
      const lag2 = Math.round((w * Math.max(0, game.bossLag)) / b.maxHp), cur2 = Math.round((w * Math.max(0, b.hp)) / b.maxHp);
      if (lag2 > cur2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx2, by2, lag2, 6); }
      const cols = b.type === 'king' ? (b.phase === 3 ? ['#ff6ad0', '#ffb0e8', '#a02a80'] : b.phase === 2 ? ['#b872ff', '#ecd0ff', '#5a2f9a'] : ['#9a5cff', '#d9a8ff', '#4c2a84']) : ['#33b9a6', '#8ff7e2', '#1f7a6e'];
      ctx.fillStyle = cols[0]; ctx.fillRect(bx2, by2, cur2, 6);
      ctx.fillStyle = cols[1]; ctx.fillRect(bx2, by2 + 1, cur2, 1);
      ctx.fillStyle = cols[2]; ctx.fillRect(bx2, by2 + 4, cur2, 2);
      if (b.type === 'king') {
        [0.6, 0.25].forEach(function (f) { ctx.fillStyle = '#07050c'; ctx.fillRect(bx2 + Math.round(w * f), by2 - 1, 1, 8); ctx.fillStyle = '#ffe36e'; ctx.fillRect(bx2 + Math.round(w * f) - 1, by2 - 3, 3, 2); });
        const names = ['', 'I - THE AWAKENING', 'II - THE CORRUPTION', 'III - THE FINAL STAND'];
        Font.draw(ctx, names[b.phase], bx2 + w + 6 > W - 96 ? W / 2 : W / 2, by2 - 21, '#8f86c0', { align: 'center', outline: '#07050c', shadow: false });
      }
      ctx.globalAlpha = 1;
    }
    // toasts
    let ty = 26;
    for (const t of UI.toasts) {
      const a = Math.min(1, t.t / 0.25, (3 - t.t) / 0.5);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      const tw = Font.width(t.text) + 16;
      panel(ctx, Math.round((W - tw) / 2), ty, tw, 17, { stud: 'rgba(0,0,0,0)' });
      Font.draw(ctx, t.text, W / 2, ty + 5, t.col, { align: 'center' });
      ty += 19;
    }
    ctx.globalAlpha = 1;
    // area banner
    const ban = UI.ban;
    if (ban && !G.Dialogue.active) {
      const a = Math.min(1, ban.t / 0.6, (4 - ban.t) / 0.8);
      if (a > 0) {
        ctx.globalAlpha = a;
        const cy = Math.round(H * 0.24), sc = W >= 430 ? 2 : 1;
        const img = UI.bigText(ctx, ban.title, W / 2, cy, sc, ['#ffffff', '#f3eedc', '#ecd0ff', '#d9a8ff'], '#120d1c');
        const hw = Math.round((img.width / 2 + 8) * Math.min(1, ban.t / 0.9));
        ctx.fillStyle = '#120d1c'; ctx.fillRect(Math.round(W / 2) - hw, cy + img.height + 1, hw * 2, 3);
        ctx.fillStyle = '#ffe36e'; ctx.fillRect(Math.round(W / 2) - hw + 1, cy + img.height + 2, hw * 2 - 2, 1);
        if (ban.sub) Font.draw(ctx, ban.sub, W / 2, cy - 12, '#ffe36e', { align: 'center', outline: '#120d1c' });
        ctx.globalAlpha = 1;
      }
    }
  };
  UI.tick = function (dt) {
    for (let i = UI.toasts.length - 1; i >= 0; i--) { UI.toasts[i].t += dt; if (UI.toasts[i].t > 3) UI.toasts.splice(i, 1); }
    if (UI.ban) { UI.ban.t += dt; if (UI.ban.t > 4) UI.ban = null; }
  };

  /* "[E] Open" prompt floating over an interactable */
  UI.prompt = function (ctx, x, y, text) {
    const w = Font.width(text) + 22;
    x = G.clamp(Math.round(x - w / 2), 2, G.W - w - 2); y = Math.max(2, Math.round(y + Math.sin(G.time * 4) * 1.2));
    ctx.fillStyle = '#07050c'; ctx.fillRect(x, y, w, 13);
    ctx.fillStyle = 'rgba(28,16,50,0.95)'; ctx.fillRect(x + 1, y + 1, w - 2, 11);
    ctx.fillStyle = '#ffe36e'; ctx.fillRect(x + 2, y + 2, 9, 9);
    ctx.fillStyle = '#c2882b'; ctx.fillRect(x + 2, y + 10, 9, 1);
    Font.draw(ctx, 'E', x + 4, y + 3, '#1c1032', { shadow: false });
    Font.draw(ctx, text, x + 15, y + 3, '#f3eedc', { shadow: false });
  };
})();
