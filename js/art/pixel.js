/* ==========================================================================
   art/pixel.js — the pixel-art toolkit.
   Every sprite in the game is original art authored either as character
   grids (one char = one pixel of the shared palette) or painted pixel by
   pixel with the small procedural helpers below.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G;
  const Art = (G.Art = {});

  /* Shared 16-bit style palette. One character = one colour. */
  Art.PAL = {
    o: '#1a1426', // universal dark outline
    // steel / silver
    W: '#ffffff', S: '#d5dbe6', s: '#9aa5b8', d: '#687388', D: '#434b60',
    // reds
    R: '#e5493f', r: '#a92a3a', m: '#6e1c33',
    // skin
    F: '#f2c79a', f: '#c98f68',
    // gold
    G: '#f6cf4f', g: '#c2882b',
    // browns
    N: '#9a5f38', n: '#6b3d27', u: '#432619', U: '#c08a55',
    // blues
    B: '#3f76d6', b: '#274a94', L: '#7fb8f5',
    // near blacks
    k: '#231b33', K: '#120d1c',
    // greens
    A: '#9fd155', a: '#6fa63c', e: '#4b7a31', E: '#2f5229', J: '#1d3a26',
    // bone
    I: '#f3eedc', i: '#cfc6a8', j: '#958b73',
    // purples (obsidian)
    V: '#ecd0ff', P: '#b872ff', p: '#7d42c8', q: '#4c2a84', Q: '#2e1a54', v: '#1c1032',
    // fire
    Y: '#ffe36e', y: '#f29b30', O: '#d85a2a',
    // stone
    T: '#b4b9c4', t: '#8a8fa0', h: '#62677a', H: '#444859',
    // teal glow
    C: '#8ff7e2', c: '#33b9a6', l: '#1c7f78',
    // cloth / parchment
    X: '#efe7d2', x: '#b9ad94',
    // dark metal
    M: '#5a6074', z: '#363a4b', Z: '#23252f',
  };

  Art.hex = function (h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  Art.rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  Art.mix = function (a, b, t) {
    const A = Art.hex(a), B = Art.hex(b);
    return Art.rgb([Math.round(G.lerp(A[0], B[0], t)), Math.round(G.lerp(A[1], B[1], t)), Math.round(G.lerp(A[2], B[2], t))]);
  };

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  Art.bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  /* Add a 1px outline around opaque pixels (canvas must have a 1px margin). */
  Art.outline = function (c, color) {
    const w = c.width, h = c.height, g = c.g;
    const d = g.getImageData(0, 0, w, h).data;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
    g.fillStyle = color || Art.PAL.o;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) g.fillRect(x, y, 1, 1);
    return c;
  };

  /* Build a sprite from character rows.
     o.mirror  : rows describe the left half; the right half is mirrored
     o.pal     : palette overrides (palette swaps)
     o.outline : outline colour, or false for none */
  Art.sprite = function (rows, o) {
    o = o || {};
    if (o.mirror) rows = rows.map((r) => r + r.split('').reverse().join(''));
    const h = rows.length;
    let w = 0;
    for (const r of rows) w = Math.max(w, r.length);
    for (let i = 0; i < h; i++)
      if (rows[i].length !== w) console.warn('[art] row width mismatch', o.name || '', 'row', i, rows[i].length, 'expected', w);
    const pad = o.outline === false ? 0 : 1;
    const c = G.canvas(w + pad * 2, h + pad * 2), g = c.g;
    const pal = o.pal ? Object.assign({}, Art.PAL, o.pal) : Art.PAL;
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) { console.warn('[art] unknown palette char', ch, o.name || ''); continue; }
        g.fillStyle = col;
        g.fillRect(x + pad, y + pad, 1, 1);
      }
    }
    if (pad) Art.outline(c, typeof o.outline === 'string' ? o.outline : Art.PAL.o);
    return c;
  };

  Art.flipH = function (c) {
    const o = G.canvas(c.width, c.height);
    o.g.translate(c.width, 0);
    o.g.scale(-1, 1);
    o.g.drawImage(c, 0, 0);
    o.g.setTransform(1, 0, 0, 1, 0, 0);
    return o;
  };
  Art.flipV = function (c) {
    const o = G.canvas(c.width, c.height);
    o.g.translate(0, c.height);
    o.g.scale(1, -1);
    o.g.drawImage(c, 0, 0);
    o.g.setTransform(1, 0, 0, 1, 0, 0);
    return o;
  };
  Art.rot90 = function (c) {
    const o = G.canvas(c.height, c.width);
    o.g.translate(c.height, 0);
    o.g.rotate(Math.PI / 2);
    o.g.drawImage(c, 0, 0);
    o.g.setTransform(1, 0, 0, 1, 0, 0);
    return o;
  };

  /* Flat-colour silhouette of a sprite (hit flashes, after-images). Cached. */
  Art.silhouette = function (c, color) {
    c._sil = c._sil || {};
    let s = c._sil[color];
    if (!s) {
      s = G.canvas(c.width, c.height);
      s.g.drawImage(c, 0, 0);
      s.g.globalCompositeOperation = 'source-in';
      s.g.fillStyle = color;
      s.g.fillRect(0, 0, c.width, c.height);
      c._sil[color] = s;
    }
    return s;
  };

  /* Weapons are rasterised per angle so swings stay crisp pixel art.
     fn(u, v) returns a colour for a point u px along the blade and v px
     across it (pivot at the hand), or null. */
  Art.weapon = function (R, fn, o) {
    o = o || {};
    const N = o.steps || 24, size = R * 2 + 1, frames = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const c = G.canvas(size, size), g = c.g;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const dx = x - R, dy = y - R;
          const col = fn(dx * ca + dy * sa, -dx * sa + dy * ca);
          if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
        }
      if (o.outline !== false) Art.outline(c, o.outline);
      frames.push(c);
    }
    return { frames: frames, R: R, N: N };
  };
  Art.drawWeapon = function (ctx, w, x, y, ang) {
    let i = Math.round((ang / (Math.PI * 2)) * w.N) % w.N;
    if (i < 0) i += w.N;
    ctx.drawImage(w.frames[i], Math.round(x) - w.R, Math.round(y) - w.R);
  };

  /* Dithered, banded radial light used by the light map. Cached. */
  const lightCache = {};
  Art.light = function (r, color) {
    r = Math.max(8, Math.round(r / 4) * 4);
    const key = r + color;
    if (lightCache[key]) return lightCache[key];
    const c = G.canvas(r * 2, r * 2);
    const im = c.g.createImageData(r * 2, r * 2), d = im.data;
    const rgb = Art.hex(color), steps = 6;
    for (let y = 0; y < r * 2; y++)
      for (let x = 0; x < r * 2; x++) {
        const dd = Math.hypot(x - r + 0.5, y - r + 0.5) / r;
        if (dd >= 1) continue;
        let v = 1 - dd;
        v = v * v * (3 - 2 * v);
        const q = Math.min(1, Math.floor(v * steps + Art.bayer(x, y)) / steps);
        const i = (y * r * 2 + x) * 4;
        d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = Math.round(q * 255);
      }
    c.g.putImageData(im, 0, 0);
    return (lightCache[key] = c);
  };

  /* Shaded "blob" volumes — the basis for tree canopies, bushes and rocks.
     blobs: [{x, y, r, ry, z}]   ramp: colours dark -> light
     Light comes from the upper left. */
  Art.blobs = function (w, h, blobs, ramp, o) {
    o = o || {};
    const seed = o.seed || 1, n = ramp.length;
    const c = G.canvas(w, h), g = c.g;
    const rag = o.rag === undefined ? 0.18 : o.rag;
    const tex = o.tex === undefined ? 0.5 : o.tex;
    const ts = o.ts || 3;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let best = -9, second = -9, bdx = 0, bdy = 0, bi = -1;
        for (let k = 0; k < blobs.length; k++) {
          const b = blobs[k];
          const dx = (x + 0.5 - b.x) / b.r, dy = (y + 0.5 - b.y) / (b.ry || b.r);
          const inside = 1 - Math.sqrt(dx * dx + dy * dy);
          if (inside + (G.hash(x, y, seed) - 0.5) * rag <= 0) continue;
          const hgt = inside * 0.4 + (b.z || 0) + k * 0.001;
          if (hgt > best) { second = best; best = hgt; bdx = dx; bdy = dy; bi = k; }
          else if (hgt > second) second = hgt;
        }
        if (bi < 0) continue;
        let l = -(bdx * 0.62 + bdy * 0.78) * 0.5 + 0.5;
        l += (G.noise(x / ts, y / ts, seed + 5) - 0.5) * tex;
        if (o.speckle && G.hash(x, y, seed + 9) > 0.86) l += o.speckle;
        if (best - second < 0.035 && second > -5) l -= 0.3;
        let i = Math.floor(l * n);
        i = i < 0 ? 0 : i >= n ? n - 1 : i;
        g.fillStyle = ramp[i];
        g.fillRect(x, y, 1, 1);
      }
    if (o.outline !== false) Art.outline(c, o.outline || Art.PAL.o);
    return c;
  };

  /* Animated flame frames (procedural). colors: dark -> hot */
  Art.flames = function (w, h, colors, frames, seed) {
    const out = [];
    for (let f = 0; f < frames; f++) {
      const c = G.canvas(w, h), g = c.g;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const ty = 1 - y / h; // 0 at base, 1 at tip
          const half = (w / 2) * (1 - ty * ty * 0.85) * (ty < 0.12 ? 0.75 + ty * 2 : 1);
          const wob = (G.noise(y / 2.5 + f * 1.7, f * 0.9, seed) - 0.5) * 2.2 * ty;
          const dx = Math.abs(x + 0.5 - w / 2 - wob) / half;
          if (dx >= 1) continue;
          let v = (1 - dx) * (1 - ty * 0.9) + (G.noise(x / 1.6, y / 1.6 + f * 2.3, seed + 3) - 0.5) * 0.5;
          if (v < 0.12) continue;
          const i = Math.min(colors.length - 1, Math.floor(v * colors.length * 1.15));
          g.fillStyle = colors[i];
          g.fillRect(x, y, 1, 1);
        }
      out.push(c);
    }
    return out;
  };

  /* Tiny painter helpers used by the procedural props. */
  Art.P = function (g) {
    const p = {
      r(c, x, y, w, h) { g.fillStyle = Art.PAL[c] || c; g.fillRect(x, y, w, h); return p; },
      px(c, x, y) { g.fillStyle = Art.PAL[c] || c; g.fillRect(x, y, 1, 1); return p; },
      // filled ellipse (crisp)
      e(c, cx, cy, rx, ry) {
        g.fillStyle = Art.PAL[c] || c;
        for (let y = -ry; y <= ry; y++) {
          const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))) + 0.5);
          g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
        }
        return p;
      },
      // pixel line
      l(c, x0, y0, x1, y1) {
        g.fillStyle = Art.PAL[c] || c;
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
        for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
        return p;
      },
      // checker dither of colour c over a rect
      dither(c, x, y, w, h, phase) {
        g.fillStyle = Art.PAL[c] || c;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((x + i + y + j + (phase || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1);
        return p;
      },
      // beveled block: light top/left, dark bottom/right
      box(fill, hi, lo, x, y, w, h) {
        p.r(fill, x, y, w, h);
        p.r(hi, x, y, w, 1).r(hi, x, y, 1, h);
        p.r(lo, x, y + h - 1, w, 1).r(lo, x + w - 1, y, 1, h);
        return p;
      },
    };
    return p;
  };
})();
