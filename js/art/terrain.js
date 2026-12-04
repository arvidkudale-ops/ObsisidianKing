/* ==========================================================================
   art/terrain.js — paints every map's ground as original pixel art.
   The ground is generated per pixel from the tile grid: organic path edges,
   noisy grass patches, cobbles and fractured obsidian (Voronoi facets),
   brick walls with visible faces, and an emissive layer for glowing cracks.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art;

  const T = (G.T = {
    VOID: 0, GRASS: 1, FOREST: 2, DIRT: 3, WATER: 4, STONE: 5, WALL: 6,
    COBBLE: 7, OBS: 8, OWALL: 9, CARPET: 10, DAIS: 11, DOOR: 12,
  });
  //                 VOID GRS FOR DIRT WAT STN WALL COB OBS OWALL CARP DAIS DOOR
  G.TILE_SOLID = [1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0];

  const Terrain = (G.Terrain = { cache: {} });

  const I = function (hex) {
    const a = Art.hex(hex);
    return ((255 << 24) | (a[2] << 16) | (a[1] << 8) | a[0]) >>> 0;
  };
  const IA = (arr) => arr.map(I);
  const dark = function (c, f) {
    const r = (c & 255) * f, g = ((c >> 8) & 255) * f, b = ((c >> 16) & 255) * f;
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  };
  const BLACK = I('#07050c');

  const PALS = {
    jungle: {
      grass: IA(['#1f4d2c', '#296232', '#357838', '#458c3e']),
      fgrass: IA(['#0d251b', '#113322', '#164027', '#1c4c2c']),
      tuft: ['#5eaa48', '#8bcc57'], ftuft: ['#226333', '#2f7a3a'],
      dirt: IA(['#6e5236', '#86653f', '#9c7848']), dirtEdge: I('#4c3a26'), dirtDark: I('#5c432e'), pebble: I('#b8a070'),
      water: IA(['#1b4b78', '#246694', '#2f84aa']), foam: I('#a6dde2'), mud: IA(['#3a3828', '#4c4832']),
      stone: IA(['#4d5260', '#646a79', '#7d8391', '#989eaa']), seam: I('#353945'),
      moss: IA(['#2f5229', '#4b7a31', '#6fa63c']), mossAmt: 0.6,
      cobble: IA(['#4d5260', '#646a79', '#7d8391', '#989eaa']), cmortar: I('#353945'),
      wall: { brick: IA(['#5c6272', '#727887', '#888e9c']), mortar: I('#3a3d4a'), top: IA(['#454959', '#4f5364']), hi: I('#a8aebb'), lo: I('#2c2f3a'), faceH: 1 },
      flowers: ['#e5493f', '#f6cf4f', '#f2f2ff', '#c77dff', '#ff9ac2'],
    },
    courtyard: {
      grass: IA(['#1c2c33', '#22363a', '#294242', '#314e48']),
      fgrass: IA(['#0c1119', '#0f161f', '#131c26', '#17222c']),
      tuft: ['#48685c', '#5f8472'], ftuft: ['#1c2c33', '#294242'],
      dirt: IA(['#39333a', '#453e44', '#514a4e']), dirtEdge: I('#231f27'), dirtDark: I('#2d282f'), pebble: I('#77727c'),
      water: IA(['#1c1032', '#2e1a54', '#4c2a84']), foam: I('#7d42c8'), mud: IA(['#1f1b24', '#2a252e']),
      stone: IA(['#454b62', '#565d77', '#69718b', '#7e87a0']), seam: I('#262a3e'),
      moss: IA(['#213f33', '#2f5744', '#417155']), mossAmt: 0.5,
      cobble: IA(['#40465c', '#50576f', '#626a84', '#767f99']), cmortar: I('#24273a'),
      wall: { brick: IA(['#434961', '#525973', '#626a86']), mortar: I('#262a3e'), top: IA(['#2c3046', '#353a52']), hi: I('#8a93b2'), lo: I('#1a1c2c'), faceH: 2 },
      flowers: ['#c77dff', '#8a93b2', '#7d42c8'],
    },
  };
  Terrain.PALS = PALS;

  /* ---------- helpers ---------- */
  function field(map, pred) {
    const f = new Float32Array(map.w * map.h);
    for (let i = 0; i < f.length; i++) f[i] = pred(map.t[i]) ? 1 : 0;
    return f;
  }
  function samp(f, w, h, px, py) {
    const fx = px / 16 - 0.5, fy = py / 16 - 0.5;
    let x0 = Math.floor(fx), y0 = Math.floor(fy);
    const u = fx - x0, v = fy - y0;
    let x1 = x0 + 1, y1 = y0 + 1;
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0;
    if (x1 >= w) x1 = w - 1; if (y1 >= h) y1 = h - 1;
    const a = f[y0 * w + x0], b = f[y0 * w + x1], c = f[y1 * w + x0], d = f[y1 * w + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function Vor(W, H, cs, seed) {
    const cw = Math.ceil(W / cs) + 2, ch = Math.ceil(H / cs) + 2;
    const sx = new Float32Array(cw * ch), sy = new Float32Array(cw * ch);
    for (let cy = 0; cy < ch; cy++)
      for (let cx = 0; cx < cw; cx++) {
        sx[cy * cw + cx] = (cx - 1 + 0.15 + 0.7 * G.hash(cx, cy, seed)) * cs;
        sy[cy * cw + cx] = (cy - 1 + 0.15 + 0.7 * G.hash(cx, cy, seed + 1)) * cs;
      }
    const v = {
      d1: 0, d2: 0, id: 0, id2: 0, dx: 0, dy: 0,
      q(px, py) {
        const cx = Math.floor(px / cs) + 1, cy = Math.floor(py / cs) + 1;
        let d1 = 1e9, d2 = 1e9, id = 0, id2 = 0;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const k = (cy + j) * cw + cx + i;
            const dx = px + 0.5 - sx[k], dy = py + 0.5 - sy[k];
            const d = dx * dx + dy * dy;
            if (d < d1) { d2 = d1; id2 = id; d1 = d; id = k; }
            else if (d < d2) { d2 = d; id2 = k; }
          }
        v.d1 = Math.sqrt(d1); v.d2 = Math.sqrt(d2); v.id = id; v.id2 = id2;
        v.dx = px + 0.5 - sx[id]; v.dy = py + 0.5 - sy[id];
      },
    };
    return v;
  }

  /* ---------- stone brick walls (ruins, castle exterior) ---------- */
  function wallPix(c, px, py) {
    const map = c.map, w = map.w, tx = px >> 4, ty = py >> 4, W = c.pal.wall;
    const isW = (x, y) => x >= 0 && y >= 0 && x < w && y < map.h && map.t[y * w + x] === T.WALL;
    let below = 0;
    while (below < 3 && isW(tx, ty + below + 1)) below++;
    let above = 0;
    while (above < 3 && isW(tx, ty - above - 1)) above++;
    const faceRows = Math.min(W.faceH, Math.max(1, above + below));
    const ly = py & 15, lx = px & 15;
    if (below < faceRows) {
      // visible wall face
      const fy = (faceRows - 1 - below) * 16 + ly, fh = faceRows * 16;
      if (ty + below + 1 >= map.h) return BLACK;
      const row = py >> 3, off = (row & 1) * 8, bx = (px + off) >> 4;
      let col;
      if ((py & 7) === 0 || ((px + off) & 15) === 0) col = W.mortar;
      else {
        col = W.brick[Math.floor(G.hash(bx, row, 3) * 3)];
        if ((py & 7) === 1) col = W.brick[2];
        if (G.hash(px, py, 5) > 0.93) col = W.brick[0];
      }
      if (fy === 0) col = W.hi;
      else if (fy === 1) col = W.brick[2];
      if (fy > fh - 4) col = dark(col, 0.72);
      const m = G.fbm(px / 13, py / 13, 17) + (fy / fh) * 0.12;
      if (m > 1.05 - c.pal.mossAmt * 0.5) col = c.pal.moss[m > 0.92 ? 1 : 0];
      return col;
    }
    // wall top
    let col = W.top[G.hash(px >> 1, py >> 1, 7) > 0.6 ? 1 : 0];
    if (!isW(tx, ty - 1) && ly < 2) col = ly === 0 ? W.lo : W.hi;
    else if (!isW(tx - 1, ty) && lx < 2) col = lx === 0 ? W.lo : W.hi;
    else if (!isW(tx + 1, ty) && lx > 13) col = lx === 15 ? W.lo : W.mortar;
    else if ((lx === 0 || ly === 0) && G.hash(tx, ty, 2) > 0.4) col = W.mortar;
    return col;
  }

  /* ---------- outdoor themes (jungle, courtyard) ---------- */
  function outdoorPix(c, px, py) {
    const map = c.map, w = map.w, h = map.h, pal = c.pal;
    const tx = px >> 4, ty = py >> 4, ti = ty * w + tx, t = map.t[ti], nr = c.near[ti];
    if (t === T.WALL) return wallPix(c, px, py);
    if (t === T.VOID) return BLACK;
    if (t === T.DOOR) return BLACK;
    const n1 = G.noise(px / 6, py / 6, 3), n2 = G.hash(px, py, 9);
    const shade = ty > 0 && map.t[ti - w] === T.WALL && (py & 15) < 6;
    let col = 0, df = 0;

    if (nr & 1) {
      const wf = samp(c.FW, w, h, px, py) + (n1 - 0.5) * 0.24;
      if (wf > 0.5) {
        if (wf < 0.565) return pal.foam;
        const dn = G.noise(px / 15, py / 8, 21);
        return wf > 0.88 ? (dn > 0.62 ? pal.water[1] : pal.water[0]) : wf > 0.7 ? pal.water[1] : pal.water[2];
      }
      if (wf > 0.4) return pal.mud[n2 > 0.6 ? 1 : 0];
    }
    if (!col && nr & 2) {
      const sf = samp(c.FS, w, h, px, py) + (n1 - 0.5) * 0.3;
      if (sf > 0.5) {
        const lx = px & 15, ly = py & 15;
        const tone = Math.floor(G.hash(tx, ty, 4) * 3);
        if (lx === 0 || ly === 0) col = pal.seam;
        else if (lx === 1 || ly === 1) col = pal.stone[tone + 1];
        else if (G.noise(px / 2.2, py / 2.2, 8) > 0.84 && G.hash(tx, ty, 5) > 0.45) col = pal.seam;
        else col = pal.stone[tone];
        const m = G.fbm(px / 14, py / 14, 6);
        if (m > 1.0 - pal.mossAmt * 0.6 || sf < 0.56) col = pal.moss[n2 > 0.8 ? 2 : n2 > 0.4 ? 1 : 0];
      }
    }
    if (!col && nr & 8) {
      const cf = samp(c.FC, w, h, px, py) + (n1 - 0.5) * 0.34;
      if (cf > 0.5) {
        const v = c.vor;
        v.q(px, py);
        if (v.d2 - v.d1 < 1.25) col = pal.cmortar;
        else {
          let tone = Math.floor(G.hash(v.id, 1, 7) * 3);
          if (v.dx + v.dy < -2.2) tone++;
          col = pal.cobble[tone];
        }
        const m = G.fbm(px / 12, py / 12, 26);
        if (m > 1.02 - pal.mossAmt * 0.5 || cf < 0.55) col = pal.moss[n2 > 0.7 ? 1 : 0];
      }
    }
    if (!col && nr & 4) {
      df = samp(c.FD, w, h, px, py) + (n1 - 0.5) * 0.3;
      if (df > 0.5) {
        if (df < 0.57) col = pal.dirtEdge;
        else if (n2 > 0.965) col = pal.pebble;
        else if (n2 < 0.035) col = pal.dirtDark;
        else {
          const nb = G.noise(px / 22, py / 22, 5);
          col = pal.dirt[nb > 0.62 ? 2 : nb > 0.36 ? 1 : 0];
        }
      }
    }
    if (!col) {
      const ff = samp(c.FF, w, h, px, py);
      const nb = G.fbm(px / 38, py / 38, 2);
      let lvl = nb > 0.6 ? 3 : nb > 0.49 ? 2 : nb > 0.38 ? 1 : 0;
      if (df > 0.4) lvl--;
      if (n2 > 0.93) lvl++;
      else if (n2 < 0.07) lvl--;
      lvl = lvl < 0 ? 0 : lvl > 3 ? 3 : lvl;
      col = ff + (n1 - 0.5) * 0.3 > 0.5 ? pal.fgrass[lvl] : pal.grass[lvl];
    }
    return shade ? dark(col, 0.68) : col;
  }

  /* ---------- crying obsidian (castle interior, throne room) ---------- */
  const OB = {
    facet: IA(['#150d26', '#1b1130', '#22153c', '#2a1a4a', '#33205a']),
    dais: IA(['#22153c', '#2a1a4a', '#33205a', '#3e286c', '#4a307e']),
    seam: I('#0a0612'), dseam: I('#0f0a1a'),
    vein: I('#b872ff'), veinHi: I('#ecd0ff'), veinLo: I('#7d42c8'),
    wall: IA(['#1c1032', '#241640', '#2e1a54']), wallHi: I('#3a2466'), lip: I('#5a3498'),
    top: IA(['#0b0713', '#110a1c']), rim: I('#2e1a54'),
    carpet: IA(['#3a1450', '#4a1c66', '#5c2680']), trim: I('#b08a3c'), trimD: I('#7a5a26'),
  };
  function obsPix(c, px, py, ebuf, idx) {
    const map = c.map, w = map.w, tx = px >> 4, ty = py >> 4, ti = ty * w + tx, t = map.t[ti];
    if (t === T.VOID) return BLACK;
    const lx = px & 15, ly = py & 15;
    const isW = (x, y) => x >= 0 && y >= 0 && x < w && y < map.h && map.t[y * w + x] === T.OWALL;
    if (t === T.OWALL) {
      let below = 0;
      while (below < 3 && isW(tx, ty + below + 1)) below++;
      let above = 0;
      while (above < 3 && isW(tx, ty - above - 1)) above++;
      const faceRows = Math.min(2, Math.max(1, above + below));
      const south = ty + below + 1;
      const openS = south < map.h && map.t[south * w + tx] !== T.VOID;
      if (below < faceRows && openS) {
        const rowIdx = faceRows - 1 - below, fy = rowIdx * 16 + ly, fh = faceRows * 16;
        const off = (rowIdx & 1) * 8, bx = (px + off) >> 4;
        let col;
        if (ly === 0 || ((px + off) & 15) === 0) col = OB.seam;
        else {
          col = OB.wall[Math.floor(G.hash(bx, ty, 3) * 3)];
          if (ly === 1) col = OB.wallHi;
          else if ((((px + off) & 15) + ly) % 9 === 0) col = OB.wallHi;
        }
        if (fy === 0) col = OB.lip;
        if (fy > fh - 4) col = dark(col, 0.6);
        // tears of light running down the face
        const key = ty - rowIdx;
        const s = G.hash(px, key, 21);
        if (s < 0.085) {
          const start = 2 + G.hash(px, key, 22) * fh * 0.45;
          const len = 5 + G.hash(px, key, 23) * (fh - start - 5);
          if (fy >= start && fy < start + len) {
            const k = (fy - start) / len;
            col = k > 0.82 ? OB.veinHi : k > 0.4 ? OB.vein : OB.veinLo;
            ebuf[idx] = col;
          }
        }
        return col;
      }
      let col = OB.top[G.hash(px >> 1, py >> 1, 7) > 0.7 ? 1 : 0];
      if (!isW(tx, ty - 1) && ly < 1) col = OB.rim;
      else if (!isW(tx - 1, ty) && lx < 1) col = OB.rim;
      else if (!isW(tx + 1, ty) && lx > 14) col = OB.rim;
      return col;
    }
    // ----- floors -----
    const shade = ty > 0 && map.t[ti - w] === T.OWALL && ly < 7;
    let col;
    if (t === T.DOOR) col = OB.seam;
    else if (t === T.CARPET) {
      const L = tx > 0 && map.t[ti - 1] !== T.CARPET, R = tx < w - 1 && map.t[ti + 1] !== T.CARPET;
      const U = ty > 0 && map.t[ti - w] !== T.CARPET && map.t[ti - w] !== T.DOOR, D = ty < map.h - 1 && map.t[ti + w] !== T.CARPET && map.t[ti + w] !== T.DOOR;
      const e = (L && lx < 3) || (R && lx > 12) || (U && ly < 3) || (D && ly > 12);
      if (e) {
        const edge = (L && lx === 1) || (R && lx === 14) || (U && ly === 1) || (D && ly === 14);
        col = edge ? OB.trim : (L && lx === 0) || (R && lx === 15) || (U && ly === 0) || (D && ly === 15) ? OB.seam : OB.trimD;
      } else {
        const a = (px + py) & 15, b = (px - py) & 15;
        col = a === 0 || b === 0 ? OB.carpet[2] : (a === 8 && b === 8) ? OB.trim : G.hash(px, py, 4) > 0.8 ? OB.carpet[1] : OB.carpet[0];
      }
    } else {
      const v = c.vor;
      v.q(px, py);
      const set = t === T.DAIS ? OB.dais : OB.facet;
      if ((px & 31) === 0 || (py & 31) === 0) col = OB.seam;
      else if (v.d2 - v.d1 < 1.25) {
        const a = Math.min(v.id, v.id2), b = Math.max(v.id, v.id2);
        if (G.hash(a, b, 5) < 0.55 && G.noise(px / 34, py / 34, 11) > 0.57) {
          col = G.hash(px, py, 3) > 0.72 ? OB.veinHi : OB.vein;
          ebuf[idx] = col;
        } else col = OB.dseam;
      } else {
        let tone = Math.floor(G.hash(v.id, 0, 7) * 4);
        if (v.dx + v.dy < -3.2) tone++;
        col = set[tone];
      }
      if (t === T.DAIS) {
        const upD = ty > 0 && map.t[ti - w] !== T.DAIS, dnD = ty < map.h - 1 && map.t[ti + w] !== T.DAIS && map.t[ti + w] !== T.CARPET;
        if (dnD && ly > 11) col = ly === 12 ? OB.lip : dark(set[1], 0.8);
        if (upD && ly === 0) col = OB.seam;
      }
    }
    return shade ? dark(col, 0.62) : col;
  }

  /* ---------- small ground decorations stamped onto the ground ---------- */
  const TUFTS = [['#.#', '.#.'], ['#..#', '.##.'], ['.#.', '#.#'], ['#.#.#', '.#.#.'], ['.#', '#.', '.#']];
  function stamp(g, rows, x, y, col) {
    g.fillStyle = col;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) if (rows[j][i] === '#') g.fillRect(x + i, y + j, 1, 1);
  }
  function stamps(c, g) {
    const map = c.map, pal = c.pal, r = G.rng(map.w * 131 + map.h);
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        const ti = ty * map.w + tx, t = map.t[ti];
        if (t !== T.GRASS && t !== T.FOREST) { r(); continue; }
        if (c.near[ti]) { r(); continue; }
        const forest = t === T.FOREST, x = tx * 16, y = ty * 16;
        const n = forest ? 1 : 2 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          const cols = forest ? pal.ftuft : pal.tuft;
          stamp(g, r.pick(TUFTS), x + r.int(0, 11), y + r.int(1, 12), cols[r() > 0.6 ? 1 : 0]);
        }
        if (forest) continue;
        const f = r();
        if (f < 0.16) {
          const fx = x + r.int(2, 12), fy = y + r.int(2, 12), col = r.pick(pal.flowers);
          g.fillStyle = col;
          g.fillRect(fx - 1, fy, 3, 1); g.fillRect(fx, fy - 1, 1, 3);
          g.fillStyle = '#ffe9a0'; g.fillRect(fx, fy, 1, 1);
          g.fillStyle = pal.tuft[0]; g.fillRect(fx, fy + 2, 1, 2); g.fillRect(fx + 1, fy + 3, 1, 1);
        } else if (f < 0.2) {
          const fx = x + r.int(2, 12), fy = y + r.int(4, 12);
          g.fillStyle = '#8a8fa0'; g.fillRect(fx, fy, 3, 2);
          g.fillStyle = '#b4b9c4'; g.fillRect(fx, fy, 2, 1);
          g.fillStyle = '#3a3d4a'; g.fillRect(fx, fy + 2, 3, 1);
        } else if (f < 0.26 && map.theme === 'jungle') {
          g.fillStyle = r() > 0.5 ? '#c9a23c' : '#b5642e';
          g.fillRect(x + r.int(1, 13), y + r.int(1, 13), 2, 1);
        }
      }
  }

  /* ---------- main entry ---------- */
  Terrain.render = function (map) {
    if (Terrain.cache[map.id]) return Terrain.cache[map.id];
    const W = map.w * 16, H = map.h * 16;
    const ground = G.canvas(W, H), im = ground.g.createImageData(W, H), buf = new Uint32Array(im.data.buffer);
    const obs = map.theme === 'obsidian';
    let em = null, eim = null, ebuf = null;
    const c = { map: map, pal: PALS[map.theme] || PALS.jungle };

    if (obs) {
      em = G.canvas(W, H);
      eim = em.g.createImageData(W, H);
      ebuf = new Uint32Array(eim.data.buffer);
      c.vor = Vor(W, H, 10, 5);
      for (let py = 0, i = 0; py < H; py++) for (let px = 0; px < W; px++, i++) buf[i] = obsPix(c, px, py, ebuf, i);
      // soft halo around glowing pixels
      const HALO = (I('#7d42c8') & 0x00ffffff) | (80 << 24);
      const src = new Uint32Array(ebuf);
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (!src[i] && (src[i - 1] || src[i + 1] || src[i - W] || src[i + W])) ebuf[i] = HALO >>> 0;
        }
      em.g.putImageData(eim, 0, 0);
    } else {
      c.FW = field(map, (t) => t === T.WATER);
      c.FD = field(map, (t) => t === T.DIRT);
      c.FS = field(map, (t) => t === T.STONE);
      c.FC = field(map, (t) => t === T.COBBLE);
      c.FF = field(map, (t) => t === T.FOREST);
      c.vor = Vor(W, H, 7, 3);
      // per-tile "what is nearby" flags so most pixels skip the expensive blends
      const near = (c.near = new Uint8Array(map.w * map.h));
      for (let ty = 0; ty < map.h; ty++)
        for (let tx = 0; tx < map.w; tx++) {
          let f = 0;
          for (let j = -1; j <= 1; j++)
            for (let i = -1; i <= 1; i++) {
              const x = tx + i, y = ty + j;
              if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
              const t = map.t[y * map.w + x];
              if (t === T.WATER) f |= 1; else if (t === T.STONE) f |= 2; else if (t === T.DIRT) f |= 4; else if (t === T.COBBLE) f |= 8;
            }
          near[ty * map.w + tx] = f;
        }
      for (let py = 0, i = 0; py < H; py++) for (let px = 0; px < W; px++, i++) buf[i] = outdoorPix(c, px, py);
    }
    ground.g.putImageData(im, 0, 0);
    if (!obs) stamps(c, ground.g);
    if (map.paint) map.paint(ground.g, em ? em.g : null);
    return (Terrain.cache[map.id] = { ground: ground, emissive: em });
  };

  /* ---------- the castle's towering facade (castle entrance map) ----------
     o: { x0, x1 (px), bottom (px), wallTop (px), towers:[{x0,x1,top,broken}] } */
  Terrain.facade = function (g, o) {
    const pal = PALS.courtyard.wall;
    const toCss = (c) => 'rgb(' + (c & 255) + ',' + ((c >> 8) & 255) + ',' + ((c >> 16) & 255) + ')';
    const bricks = pal.brick.map(toCss), bricksD = pal.brick.map((c) => toCss(dark(c, 0.78))), bricksL = pal.brick.map((c) => toCss(dark(c, 1.14)));
    const mortar = toCss(pal.mortar), hi = toCss(pal.hi);
    const moss = ['#213f33', '#2f5744', '#417155'];
    for (let px = o.x0; px < o.x1; px++) {
      let top = o.wallTop, tw = null;
      for (const t of o.towers) if (px >= t.x0 && px < t.x1) tw = t;
      if (tw) {
        top = tw.top;
        if (tw.broken) top += Math.round(G.noise(px / 7, 3, tw.x0) * 34 + G.noise(px / 2.5, 9, tw.x0) * 8);
      }
      const merlon = ((px - (tw ? tw.x0 : o.x0)) % 12) < 7;
      if (!(tw && tw.broken) && !merlon) top += 6;
      const ivy = G.hash(px, 0, 31) < 0.07 ? 12 + G.hash(px, 1, 31) * 70 : 0;
      for (let py = top; py < o.bottom; py++) {
        const row = py >> 3, off = (row & 1) * 8, bx = (px + off) >> 4;
        let set = bricks;
        if (tw) {
          const f = (px - tw.x0) / (tw.x1 - tw.x0);
          set = f < 0.18 ? bricksL : f > 0.72 ? bricksD : bricks;
        } else if (o.bottom - py > 120) set = bricksD;
        let col;
        if ((py & 7) === 0 || ((px + off) & 15) === 0) col = mortar;
        else {
          col = set[Math.floor(G.hash(bx, row, 3) * 3)];
          if ((py & 7) === 1) col = set[2];
          if (G.hash(px, py, 5) > 0.94) col = set[0];
        }
        if (py - top < 2) col = hi;
        if (tw && (px === tw.x0 || px === tw.x1 - 1)) col = mortar;
        if (o.bottom - py < 4) col = mortar;
        const m = G.fbm(px / 15, py / 15, 44) + (py / o.bottom) * 0.2;
        if (m > 0.86) col = moss[m > 0.93 ? 1 : 0];
        if (ivy && py - top < ivy && py - top > 1) col = moss[(py + px) % 5 === 0 ? 2 : (py % 3 === 0 ? 1 : 0)];
        g.fillStyle = col;
        g.fillRect(px, py, 1, 1);
      }
    }
    // arrow slits glowing faintly violet
    for (const t of o.towers) {
      const cx = Math.round((t.x0 + t.x1) / 2);
      for (let y = t.top + 50; y < o.bottom - 40; y += 44) {
        g.fillStyle = '#0a0612'; g.fillRect(cx - 2, y, 4, 14);
        g.fillStyle = '#4c2a84'; g.fillRect(cx - 1, y + 2, 2, 10);
        g.fillStyle = '#b872ff'; g.fillRect(cx - 1, y + 5, 1, 4);
        g.fillStyle = hi; g.fillRect(cx - 3, y + 14, 6, 1);
      }
    }
  };
})();
