/* ==========================================================================
   art/props.js — world objects: trees, rocks, ruins, camp, castle dressing,
   obsidian architecture, the throne. Each is painted pixel by pixel here
   and registered as a prop definition:

     { img | frames, ax, ay,          sprite and anchor (default bottom-centre)
       solid: true | [[dx,dy],...],   blocked tiles relative to the base tile
       tall, flat, fps, bob,          render hints
       light: {r,color,dx,dy,flicker} emitted light
       glow | glowFrames              additive (emissive) overlay }
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art, P = Art.P, PAL = Art.PAL;
  const Props = (G.Props = { defs: {} });

  function def(name, d) {
    d.name = name;
    const im = d.img || d.frames[0];
    d.w = im.width; d.h = im.height;
    if (d.ax === undefined) d.ax = d.w >> 1;
    if (d.ay === undefined) d.ay = d.h;
    if (d.solid === true) d.solid = [[0, 0]];
    Props.defs[name] = d;
    return d;
  }

  const FIRE = ['#a82a1c', '#e0582a', '#f29b30', '#ffe36e', '#fff8d0'];
  const VFIRE = ['#3a1c78', '#7d42c8', '#b872ff', '#ecd0ff', '#ffffff'];
  const JR = ['#0f2e22', '#17462b', '#226333', '#33853b', '#56a846', '#8bcc57'];
  const JD = ['#07160f', '#0b2218', '#103021', '#17462b', '#1f5a30'];
  const STONE = ['#3f4354', '#5a6074', '#7b8192', '#a3a9b6', '#c9cdd6'];
  const DSTONE = ['#22243a', '#33364f', '#484c68', '#62678a'];
  const TREE_OUT = '#07140f';

  /* tint opaque pixels with moss where a mask says so */
  function mossify(c, amount, seed, cols) {
    const w = c.width, h = c.height, g = c.g;
    const d = g.getImageData(0, 0, w, h).data;
    cols = cols || ['#2f5229', '#4b7a31', '#6fa63c'];
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] === 0) continue;
        if (d[i] < 40 && d[i + 1] < 40) continue; // keep outlines
        const up = d[((y - 1) * w + x) * 4 + 3] === 0 || (d[((y - 1) * w + x) * 4] < 40 && d[((y - 1) * w + x) * 4 + 1] < 40);
        const n = G.noise(x / 3, y / 3, seed) + (up ? 0.35 : 0) - (y / h) * 0.35;
        if (n > 1 - amount) {
          g.fillStyle = cols[Math.min(2, Math.floor((n - (1 - amount)) * 8))];
          g.fillRect(x, y, 1, 1);
        }
      }
    return c;
  }

  /* place a flame animation on top of a base sprite */
  function withFlame(base, flames, fx, fy) {
    const fw = flames[0].width, fh = flames[0].height;
    const top = Math.max(0, fh - fy);
    return flames.map(function (f) {
      const c = G.canvas(base.width, base.height + top);
      c.g.drawImage(f, fx - (fw >> 1), fy - fh + top);
      c.g.drawImage(base, 0, top);
      return c;
    });
  }

  function crack(g, e, x, y, len, r, cols) {
    for (let i = 0; i < len; i++) {
      g.fillStyle = i % 3 === 0 ? cols[0] : cols[1];
      g.fillRect(x, y, 1, 1);
      if (e) { e.fillStyle = cols[0]; e.fillRect(x, y, 1, 1); }
      y++;
      const k = r();
      if (k < 0.3) x--; else if (k > 0.7) x++;
    }
  }

  /* ====================================================================== */
  /* JUNGLE                                                                  */
  /* ====================================================================== */
  function makeTree(seed, ramp, big) {
    const r = G.rng(seed);
    const W = big ? 54 : 44, H = big ? 70 : 58, cx = W >> 1, base = H - 2, th = big ? 27 : 20;
    const trunk = G.canvas(W, H), tg = trunk.g;
    const dark = ramp === JD;
    const bark = dark ? ['#5c4030', '#44291c', '#2c1a14', '#1e1210'] : ['#b07a48', '#8a5632', '#5c3520', '#432619'];
    for (let y = base - th; y <= base; y++) {
      const flare = y > base - 5 ? (y - (base - 5)) * 0.9 : 0;
      const hw = (big ? 3.6 : 2.8) + flare;
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      for (let x = x0; x <= x1; x++) {
        const f = (x - x0) / (x1 - x0);
        let col = f < 0.22 ? bark[0] : f < 0.6 ? bark[1] : bark[2];
        if (G.hash(x, y >> 2, seed) > 0.78) col = bark[3];
        if (y < base - th + 7) col = bark[3]; // canopy shadow
        tg.fillStyle = col;
        tg.fillRect(x, y, 1, 1);
      }
    }
    Art.outline(trunk, TREE_OUT);
    const ccx = cx, ccy = base - th - (big ? 8 : 6);
    const blobs = [{ x: ccx, y: ccy, r: big ? 15 : 12, ry: big ? 12 : 10 }];
    const n = big ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 0.8, d = r.range(0.5, 1);
      blobs.push({
        x: ccx + Math.cos(a) * d * (big ? 13 : 10),
        y: ccy + Math.sin(a) * d * (big ? 9 : 7),
        r: r.range(big ? 8 : 6.5, big ? 11 : 9),
      });
    }
    blobs.forEach((b) => (b.z = (b.y - ccy) / 60));
    const can = Art.blobs(W, H, blobs, ramp, { seed: seed, tex: 0.6, ts: 2.3, rag: 0.4, outline: TREE_OUT, speckle: 0.2 });
    const out = G.canvas(W, H), g = out.g;
    g.drawImage(trunk, 0, 0);
    g.drawImage(can, 0, 0);
    // hanging vines
    const vines = r.int(1, 3);
    for (let i = 0; i < vines; i++) {
      const vx = ccx + r.int(-(big ? 16 : 12), big ? 16 : 12);
      const vy = ccy + (big ? 9 : 7) + r.int(-2, 2), len = r.int(4, 9);
      for (let k = 0; k < len; k++) {
        g.fillStyle = k % 3 === 2 ? ramp[3] : ramp[1];
        g.fillRect(vx + (k % 4 === 3 ? 1 : 0), vy + k, 1, 1);
      }
    }
    return out;
  }
  for (let i = 0; i < 4; i++) {
    def('tree' + i, { img: makeTree(11 + i * 7, JR, false), ay: 57, tall: true });
    def('treeD' + i, { img: makeTree(11 + i * 7, JD, false), ay: 57, tall: true });
  }
  for (let i = 0; i < 2; i++) {
    def('treeB' + i, { img: makeTree(71 + i * 5, JR, true), ay: 69, tall: true });
    def('treeBD' + i, { img: makeTree(71 + i * 5, JD, true), ay: 69, tall: true });
  }

  function makeBush(seed, deco) {
    const r = G.rng(seed);
    const blobs = [{ x: 9, y: 8, r: 7, ry: 5.5 }, { x: 5 + r() * 2, y: 9, r: 4.5 }, { x: 13 - r() * 2, y: 9, r: 4.5 }, { x: 9, y: 5, r: 4 }];
    const c = Art.blobs(18, 15, blobs, JR.slice(1), { seed: seed, tex: 0.55, ts: 2, rag: 0.3, outline: TREE_OUT, speckle: 0.2 });
    if (deco) {
      for (let i = 0; i < 5; i++) {
        const x = r.int(3, 14), y = r.int(4, 10);
        P(c.g).px(deco, x, y).px('#ffffff', x, y - 1);
      }
    }
    return c;
  }
  def('bush0', { img: makeBush(3), solid: true });
  def('bush1', { img: makeBush(8, '#e5493f'), solid: true });
  def('bush2', { img: makeBush(15, '#f6cf4f'), solid: true });

  function makeRock(seed, w, h, moss) {
    const r = G.rng(seed);
    const cx = w / 2, cy = h * 0.58;
    const blobs = [
      { x: cx, y: cy, r: w * 0.42, ry: h * 0.36 },
      { x: cx - w * 0.16, y: cy - h * 0.12 + r() * 2, r: w * 0.26, ry: h * 0.3, z: 0.05 },
      { x: cx + w * 0.18, y: cy + r() * 2, r: w * 0.24, ry: h * 0.26, z: 0.1 },
    ];
    const c = Art.blobs(w, h, blobs, STONE, { seed: seed, tex: 0.28, ts: 4, rag: 0.05 });
    if (moss) mossify(c, moss, seed);
    return c;
  }
  def('rock0', { img: makeRock(5, 18, 14, 0.5), solid: true });
  def('rock1', { img: makeRock(9, 16, 12, 0.25), solid: true });
  def('rock2', { img: makeRock(21, 22, 18, 0.6), solid: true });
  def('pebbles', { img: makeRock(33, 10, 7, 0.2), flat: true });

  function makeFern(seed) {
    const c = G.canvas(22, 16), p = P(c.g), r = G.rng(seed);
    const ox = 11, oy = 14;
    for (let k = 0; k < 7; k++) {
      const ang = -Math.PI + ((k + 0.5) / 7) * Math.PI, len = r.range(7, 10);
      for (let t = 1; t <= len; t++) {
        const x = Math.round(ox + Math.cos(ang) * t), y = Math.round(oy + Math.sin(ang) * t * 0.95 + t * t * 0.035);
        p.px(k % 2 ? JR[4] : JR[3], x, y);
        if (t > 1 && t < len) p.px(t % 2 ? JR[2] : JR[5], x + (t % 2 ? 1 : -1) * (Math.cos(ang) > 0 ? -1 : 1) * 0, y - 1);
        if (t % 2 === 0 && t < len - 1) p.px(JR[2], x, y + 1);
      }
    }
    return Art.outline(c, TREE_OUT);
  }
  def('fern0', { img: makeFern(2) });
  def('fern1', { img: makeFern(6) });

  def('tallgrass', {
    img: (function () {
      const c = G.canvas(16, 14), p = P(c.g), r = G.rng(44);
      for (let i = 0; i < 9; i++) {
        const x = 2 + i * 1.4 + r() * 1.2, hgt = r.int(6, 10);
        for (let k = 0; k < hgt; k++) p.px(k > hgt - 3 ? JR[5] : k > 2 ? JR[4] : JR[3], Math.round(x + (k > hgt - 3 ? (i % 2 ? 1 : -1) : 0)), 12 - k);
      }
      return Art.outline(c, TREE_OUT);
    })(),
  });

  def('stump', {
    img: Art.sprite([
      '...UUUUUU...',
      '.UUNnNNnUUn.',
      'UNNnNUUNnNNn',
      'UNnNUnnUNnNn',
      'nUNNnUUnNNnu',
      'nNUUNNNNnnuu',
      'nNNnNNnNNnuu',
      'unNnNNnNnnuu',
      '.unnNnnNnuu.',
      'uu.uunuu.uu.',
    ], { name: 'stump', outline: TREE_OUT }),
    solid: true,
  });

  def('mushroom', {
    img: Art.sprite(['.RRRRR.', 'RWRRRWR', 'RRRWRRr', '.rXXXr.', '..XXx..', '..XXx..'], { name: 'mush' }),
  });
  def('mushroomP', {
    img: Art.sprite(['.RRRRR.', 'RWRRRWR', 'RRRWRRr', '.rXXXr.', '..XXx..', '..XXx..'], { name: 'mushP', pal: { R: '#b872ff', r: '#7d42c8' } }),
    light: { r: 20, color: '#5a3a8a', dy: -4 },
  });

  /* fallen tree lying north-south, length in tiles */
  Props.makeLog = function (tiles) {
    const name = 'log' + tiles;
    if (Props.defs[name]) return name;
    const len = tiles * 16, c = G.canvas(24, len + 6), g = c.g, p = P(g), r = G.rng(tiles * 31);
    const cols = ['#6b3d27', '#9a5f38', '#c08a55', '#b07a48', '#9a5f38', '#8a5632', '#8a5632', '#6b3d27', '#6b3d27', '#5c3520', '#432619', '#432619'];
    for (let y = 6; y < len; y++) {
      const wob = Math.round(Math.sin(y / 9) * 0.8);
      for (let i = 0; i < 12; i++) p.px(cols[i], 6 + i + wob, y);
    }
    for (let i = 0; i < len * 0.5; i++) {
      const x = 7 + r.int(0, 9), y = 8 + r.int(0, len - 14), l = r.int(2, 5);
      p.r(r() > 0.5 ? '#432619' : '#b07a48', x, y, 1, l);
    }
    // cut face (north end) and root ball (south end)
    p.e('#c08a55', 12, 6, 6, 3).e('#9a5f38', 12, 6, 4, 2).e('#c08a55', 12, 6, 2, 1).px('#6b3d27', 12, 6);
    for (let i = 0; i < 26; i++) p.px(r() > 0.5 ? '#432619' : '#5c3520', 4 + r.int(0, 15), len - 4 + r.int(0, 7));
    for (let i = 0; i < 5; i++) { const x = 3 + i * 4; p.l('#432619', 12, len - 2, x, len + 4); }
    // snapped branches
    for (let i = 0; i < 3; i++) {
      const y = 14 + r.int(0, len - 30), side = r() > 0.5;
      p.r('#8a5632', side ? 18 : 2, y, 4, 2).r('#5c3520', side ? 18 : 2, y + 2, 4, 1).px('#c08a55', side ? 21 : 2, y);
    }
    Art.outline(c, TREE_OUT);
    mossify(c, 0.42, tiles + 3);
    const solid = [];
    for (let i = 0; i < tiles; i++) solid.push([0, -i]);
    def(name, { img: c, ax: 12, ay: len + 5, solid: solid, flat: true });
    return name;
  };

  def('sign', {
    img: Art.sprite([
      '..nNNNNNNNNn..',
      '.nUUUUUUUUUNn.',
      '.nNnnnNnnnNNn.',
      '.nNNNNNNNNNNn.',
      '.nNnnNnnnnNNn.',
      '.nNNNNNNNNNnn.',
      '..nnnnnnnnnn..',
      '......Nn......',
      '......Nn......',
      '......Nn......',
      '......Nn......',
      '......Nn......',
      '.....eNne.....',
    ], { name: 'sign' }),
    solid: true,
  });

  /* ---------- goblin camp ---------- */
  def('tent', {
    img: (function () {
      const c = G.canvas(34, 30), g = c.g, p = P(g);
      for (let y = 4; y < 28; y++) {
        const hw = Math.round(((y - 3) / 25) * 15);
        for (let x = 17 - hw; x <= 17 + hw; x++) {
          const f = (x - (17 - hw)) / (hw * 2 + 0.01);
          let col = f < 0.3 ? '#c08a55' : f < 0.55 ? '#9a5f38' : '#6b3d27';
          if ((x + y * 3) % 11 === 0) col = '#432619';
          p.px(col, x, y);
        }
      }
      for (let y = 13; y < 28; y++) { const hw = Math.round(((y - 12) / 16) * 5); p.r('#120d1c', 17 - hw, y, hw * 2 + 1, 1); }
      p.l('#432619', 17, 4, 4, 27).l('#432619', 17, 4, 30, 27);
      p.r('#6b3d27', 16, 1, 1, 4).r('#6b3d27', 18, 1, 1, 4).px('#b53b3b', 15, 2).px('#b53b3b', 14, 3).px('#b53b3b', 15, 3);
      for (let i = 0; i < 4; i++) p.px('#efe7d2', 9 + i * 5, 20 + (i % 2) * 3);
      return Art.outline(c);
    })(),
    ax: 9, solid: [[0, 0], [1, 0]],
  });

  const campBase = Art.sprite([
    '..............',
    '...n......n...',
    '.tTnn....nnTt.',
    'tThunNnnNnuhTt',
    'thHnuunnuunHht',
    '.hHhuuuuuuhHh.',
    '..hhHHHHHHhh..',
  ], { name: 'campfire' });
  def('campfire', {
    frames: withFlame(campBase, Art.flames(11, 15, FIRE, 6, 5), 8, 6),
    fps: 9, solid: true,
    light: { r: 72, color: '#ffb060', dy: -8, flicker: 1 },
  });
  def('campfireOut', { img: campBase, solid: true });

  def('palisade', {
    img: (function () {
      const c = G.canvas(18, 28), p = P(c.g);
      for (let i = 0; i < 3; i++) {
        const x = 1 + i * 5 + (i === 2 ? 1 : 0), top = 3 + ((i * 7) % 4);
        p.r('#9a5f38', x, top + 2, 5, 25 - top).r('#c08a55', x, top + 2, 1, 25 - top).r('#5c3520', x + 4, top + 2, 1, 25 - top);
        p.r('#9a5f38', x + 1, top + 1, 3, 1).px('#c08a55', x + 2, top).px('#432619', x + 2, top + 8).px('#432619', x + 3, top + 15);
      }
      p.r('#efe7d2', 1, 14, 16, 1).r('#b9ad94', 1, 15, 16, 1);
      return Art.outline(c);
    })(),
    solid: true,
  });
  def('campgate', {
    img: (function () {
      const c = G.canvas(34, 30), p = P(c.g);
      for (let i = 0; i < 8; i++) {
        const x = 1 + i * 4;
        p.r(i % 2 ? '#8a5632' : '#9a5f38', x, 4, 4, 24).r('#c08a55', x, 4, 1, 24).r('#5c3520', x + 3, 4, 1, 24);
        p.px('#c08a55', x + 1, 3).px('#c08a55', x + 2, 3);
      }
      p.r('#5c3520', 1, 9, 32, 3).r('#6b3d27', 1, 9, 32, 1).r('#5c3520', 1, 20, 32, 3).r('#6b3d27', 1, 20, 32, 1);
      p.r('#363a4b', 14, 12, 6, 8).r('#5a6074', 15, 13, 4, 6).r('#120d1c', 16, 15, 2, 3);
      p.px('#efe7d2', 6, 6).px('#efe7d2', 27, 6).px('#b53b3b', 7, 7).px('#b53b3b', 26, 7);
      return Art.outline(c);
    })(),
    ax: 9, solid: [[0, 0], [1, 0]],
  });

  def('totem', {
    img: Art.sprite([
      '..IIII..',
      '.IIIIIi.',
      '.IkIIki.',
      '.IkIIki.',
      '.iIkkIj.',
      '..IiIi..',
      '..i.i...',
      '...Nn...',
      '.R.Nn.R.',
      '..rNnr..',
      '...Nn...',
      '...Nn...',
      '..rNn...',
      '.R.Nn...',
      '...Nn...',
      '...Nn...',
      '...Nn...',
      '..eNne..',
    ], { name: 'totem' }),
    solid: true,
  });

  def('crate', {
    img: Art.sprite([
      'nnnnnnnnnnnnnn',
      'nUUUUUUUUUUUUn',
      'nUNNNNNNNNNNnn',
      'nUNnNNNNNNnNnn',
      'nUNNnNNNNnNNnn',
      'nUNNNnNNnNNNnn',
      'nUNNNNnnNNNNnn',
      'nUNNNNnnNNNNnn',
      'nUNNNnNNnNNNnn',
      'nUNNnNNNNnNNnn',
      'nUNnNNNNNNnNnn',
      'nUNNNNNNNNNNnn',
      'nnnnnnnnnnnnnn',
      'uuuuuuuuuuuuuu',
    ], { name: 'crate' }),
    solid: true,
  });
  def('barrel', {
    img: Art.sprite([
      '..nNNNNNNn..',
      '.nNUUNNNNnn.',
      'nNUNNNNNNNnn',
      'zzzzzzzzzzzz',
      'nNUNNNNNNNnn',
      'nNUNNnNNNNnn',
      'nNUNNnNNNNnn',
      'nNUNNnNNNNnn',
      'nNUNNNNNNNnn',
      'zzzzzzzzzzzz',
      'nNUNNNNNNNnn',
      '.nNNNNNNNnn.',
      '..nnnnnnnn..',
    ], { name: 'barrel' }),
    solid: true,
  });

  const CHEST_C = [
    '.gGGGGGGGGGGGGg.',
    'gNNUNNNNNNNNUNNg',
    'gNNNNNNNNNNNNNNg',
    'gnnnnnnnnnnnnnng',
    'gGGGGGGYYGGGGGGg',
    'gNNNNNgYYgNNNNNg',
    'gNUNNNNggNNNNUNg',
    'gNNNNNNNNNNNNNNg',
    'gnNNNNNNNNNNNNng',
    'gnnnnnnnnnnnnnng',
    '.gggggggggggggg.',
  ];
  const CHEST_O = [
    '.gGGGGGGGGGGGGg.',
    'gNNNNNNNNNNNNNNg',
    'gnnnnnnnnnnnnnng',
    '.gkkkkkkkkkkkkg.',
    'gGkkkYkkkkYkkkGg',
    'gGGGGGGGGGGGGGGg',
    'gNNNNNgggNNNNNNg',
    'gNUNNNNNNNNNNUNg',
    'gNNNNNNNNNNNNNNg',
    'gnNNNNNNNNNNNNng',
    'gnnnnnnnnnnnnnng',
    '.gggggggggggggg.',
  ];
  def('chest', { frames: [Art.sprite(CHEST_C, { name: 'chest' }), Art.sprite(CHEST_O, { name: 'chestO' })], solid: true });
  const opal = { N: '#3a2466', n: '#22143c', U: '#7d42c8', g: '#7d42c8', G: '#b872ff', Y: '#ecd0ff' };
  def('ochest', {
    frames: [Art.sprite(CHEST_C, { name: 'ochest', pal: opal }), Art.sprite(CHEST_O, { name: 'ochestO', pal: opal })],
    solid: true, light: { r: 24, color: '#4a2e7a', dy: -6 },
  });

  /* ---------- the bridge (drawn as one long decal; frame 0 broken, 1 mended) */
  Props.makeBridge = function (tiles, gapFrom, gapTo) {
    const w = tiles * 16, frames = [];
    for (let f = 0; f < 2; f++) {
      const c = G.canvas(w, 40), g = c.g, p = P(g), r = G.rng(77);
      for (let x = 0; x < w; x += 4) {
        const tx = x / 16, inGap = tx >= gapFrom && tx < gapTo;
        if (inGap && f === 0) {
          // a few dangling splinters at the gap edges
          const edge = Math.min(tx - gapFrom, gapTo - tx - 0.25);
          if (edge < 0.3) { const l = r.int(8, 22), o = r.int(0, 8); p.r('#6b3d27', x, 5 + o, 4, l).r('#9a5f38', x, 5 + o, 1, l); }
          continue;
        }
        const fresh = inGap && f === 1;
        const A = fresh ? '#d6a268' : '#9a5f38', B = fresh ? '#c08a55' : '#8a5632', C = fresh ? '#9a5f38' : '#5c3520';
        const o = r.int(0, 1);
        p.r(B, x, 5 - o, 4, 30 + o * 2).r(A, x, 5 - o, 1, 30 + o * 2).r(C, x + 3, 5 - o, 1, 30 + o * 2);
        p.px(C, x + 1, 9 + r.int(0, 3)).px(C, x + 2, 26 + r.int(0, 4));
        if (r() > 0.6) p.px('#432619', x + 1, 14 + r.int(0, 10));
      }
      // rope rails and posts
      for (let x = 0; x < w; x++) {
        const tx = x / 16, inGap = tx >= gapFrom && tx < gapTo && f === 0;
        if (inGap) continue;
        const sag = Math.round(Math.sin(((x % 32) / 32) * Math.PI) * 2);
        p.px('#efe7d2', x, 2 + sag).px('#b9ad94', x, 3 + sag).px('#efe7d2', x, 34 + sag).px('#b9ad94', x, 35 + sag);
      }
      for (let x = 0; x <= w - 4; x += 32) {
        const tx = x / 16;
        if (tx >= gapFrom && tx < gapTo && f === 0) continue;
        p.r('#6b3d27', x, 0, 4, 8).r('#9a5f38', x, 0, 1, 8).r('#6b3d27', x, 31, 4, 9).r('#9a5f38', x, 31, 1, 9);
      }
      p.r('#6b3d27', w - 4, 0, 4, 8).r('#6b3d27', w - 4, 31, 4, 9);
      frames.push(c);
    }
    return def('bridge', { frames: frames, ax: 0, ay: 36, flat: true });
  };

  /* ---------- ancient ruins ---------- */
  function column(w, h, cols, broken, seed) {
    const c = G.canvas(w + 2, h + 2), g = c.g, p = P(g), r = G.rng(seed);
    const top = broken ? Math.round(h * 0.45) : 0;
    const bw = w - 4;
    for (let y = top + (broken ? 0 : 5); y < h - 5; y++)
      for (let i = 0; i < bw; i++) {
        const f = i / (bw - 1);
        let col = f < 0.15 ? cols[2] : f < 0.35 ? cols[3] : f < 0.7 ? cols[2] : cols[1];
        if (i % 3 === 2 && f > 0.2) col = cols[1];
        if (broken && y < top + 3 + G.hash(i, 0, seed) * 4) continue;
        p.px(col, 3 + i, 1 + y);
      }
    if (!broken) p.box(cols[2], cols[3], cols[1], 1, 1, w, 3).box(cols[2], cols[3], cols[0], 2, 4, w - 2, 2);
    p.box(cols[2], cols[3], cols[0], 2, h - 5, w - 2, 2).box(cols[2], cols[3], cols[0], 1, h - 3, w, 4);
    for (let i = 0; i < 3; i++) crack(g, null, 4 + r.int(0, bw - 2), top + 8 + r.int(0, Math.max(1, h - top - 24)), r.int(4, 8), r, [cols[0], cols[0]]);
    return Art.outline(c);
  }
  def('pillar', { img: mossify(column(12, 34, STONE, false, 3), 0.4, 4), solid: true, tall: true });
  def('pillarB', { img: mossify(column(12, 34, STONE, true, 8), 0.5, 9), solid: true });
  def('pillarC', { img: column(12, 36, DSTONE.concat(['#7c82a6']), false, 5), solid: true, tall: true });
  def('pillarCB', { img: column(12, 36, DSTONE.concat(['#7c82a6']), true, 12), solid: true });

  const RUNES = {
    sun: ['...#...', '.#.#.#.', '..###..', '###.###', '..###..', '.#.#.#.', '...#...'],
    moon: ['..###..', '.##....', '##.....', '##.....', '##.....', '.##....', '..###..'],
    star: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  };
  function runeStone(sym, lit) {
    const c = G.canvas(16, 28), g = c.g, p = P(g);
    for (let y = 1; y < 27; y++) {
      const hw = y < 4 ? 3 + y : y > 22 ? 7 : 6;
      for (let x = 8 - hw; x < 8 + hw; x++) {
        const f = (x - (8 - hw)) / (hw * 2);
        p.px(f < 0.2 ? STONE[3] : f < 0.7 ? STONE[2] : STONE[1], x, y);
      }
    }
    p.r(STONE[1], 1, 23, 14, 1).r(STONE[0], 3, 6, 10, 11).r(STONE[1], 4, 7, 9, 10);
    const rows = RUNES[sym], e = G.canvas(16, 28);
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 7; x++)
        if (rows[y][x] === '#') {
          p.px(lit ? '#8ff7e2' : STONE[0], 5 + x, 8 + y);
          if (lit) P(e.g).px('#8ff7e2', 5 + x, 8 + y);
        }
    Art.outline(c);
    if (!lit) mossify(c, 0.3, sym.length + 2);
    return { img: c, glow: lit ? e : null };
  }
  ['sun', 'moon', 'star'].forEach(function (s) {
    const off = runeStone(s, false), on = runeStone(s, true);
    def('rune_' + s, {
      frames: [off.img, on.img], glowFrames: [null, on.glow], solid: true,
      light: { r: 36, color: '#3fa79a', dy: -14 }, lightIf: (o) => o.frame === 1,
    });
  });

  function tablet(cols, glyph) {
    const c = G.canvas(18, 20), p = P(c.g);
    p.box(cols[2], cols[3], cols[1], 2, 2, 14, 15).r(cols[2], 4, 1, 10, 1).r(cols[1], 1, 17, 16, 2).r(cols[0], 1, 18, 16, 1);
    for (let i = 0; i < 5; i++) p.r(glyph, 4, 5 + i * 2, 4 + ((i * 5) % 6), 1).r(glyph, 10 + ((i * 3) % 3), 5 + i * 2, 3 - (i % 2), 1);
    return Art.outline(c);
  }
  def('tablet', { img: mossify(tablet(STONE, STONE[0]), 0.3, 7), solid: true });
  def('otablet', {
    img: tablet(['#120d1c', '#1c1032', '#2e1a54', '#4c2a84'], '#b872ff'),
    solid: true, light: { r: 24, color: '#4a2e7a', dy: -8 },
  });

  def('stonedoor', {
    img: (function () {
      const c = G.canvas(34, 36), g = c.g, p = P(g), r = G.rng(4);
      p.box(STONE[2], STONE[3], STONE[1], 1, 3, 32, 32).r(STONE[1], 1, 3, 32, 2).r(STONE[3], 1, 1, 32, 2);
      p.r(STONE[0], 16, 5, 2, 30);
      // carved eye emblem
      p.e(STONE[1], 17, 17, 9, 6).e(STONE[2], 17, 17, 7, 4).e(STONE[0], 17, 17, 3, 3).e('#33b9a6', 17, 17, 1, 1);
      for (let i = 0; i < 6; i++) p.r(STONE[1], 4 + i * 5, 28, 3, 1).r(STONE[1], 5 + i * 5, 30, 2, 1);
      for (let i = 0; i < 4; i++) crack(g, null, 5 + r.int(0, 24), 6 + r.int(0, 6), r.int(5, 10), r, [STONE[0], STONE[0]]);
      Art.outline(c);
      return mossify(c, 0.35, 6);
    })(),
    ax: 9, solid: [[0, 0], [1, 0]],
  });

  def('stonehead', {
    img: mossify(Art.sprite([
      '...tTTTTTTt...',
      '..tTTTTTTTTh..',
      '.tTTTTTTTTTTh.',
      '.tTttttttttTh.',
      '.tThHHtthHHth.',
      '.tTtttTTttttH.',
      '.tTTTtTTtTTtH.',
      '.tTTTtTTtTTtH.',
      '.tTTttttttTtH.',
      '.tTThHHHHhTtH.',
      '.tTTttttttTtH.',
      '..tTTTTTTTtH..',
      '..thhhhhhhhH..',
      '.thhhhhhhhhhH.',
    ], { name: 'stonehead' }), 0.45, 13),
    solid: true,
  });

  def('vines', {
    img: (function () {
      const blobs = [{ x: 9, y: 9, r: 8, ry: 7 }, { x: 5, y: 15, r: 5 }, { x: 13, y: 15, r: 5 }, { x: 9, y: 19, r: 6, ry: 4 }];
      const c = Art.blobs(18, 25, blobs, ['#0b2218', '#103021', '#17462b', '#226333', '#33853b'], { seed: 19, tex: 0.7, ts: 1.8, rag: 0.4, outline: TREE_OUT });
      const p = P(c.g), r = G.rng(5);
      for (let i = 0; i < 9; i++) { const x = r.int(2, 15), y = r.int(3, 21); p.px('#c9cdd6', x, y).px('#7b8192', x + 1, y + 1); }
      for (let i = 0; i < 3; i++) { const x = r.int(4, 13), y = r.int(5, 18); p.px('#e5493f', x, y).px('#a92a3a', x + 1, y); }
      return c;
    })(),
    solid: true,
  });

  def('lily', {
    img: Art.sprite(['.aAAa...', 'aAAAAae.', 'aAAAaXe.', '.eaae...'], { name: 'lily', outline: false }),
    flat: true, ax: 4, ay: 10,
  });
  def('reeds', {
    img: (function () {
      const c = G.canvas(10, 16), p = P(c.g);
      [[2, 4], [5, 1], [7, 6]].forEach(function (a) { p.r(JR[3], a[0], a[1] + 3, 1, 14 - a[1] - 3).r('#6b3d27', a[0], a[1], 1, 3).px(JR[4], a[0] + 1, a[1] + 6); });
      return Art.outline(c, TREE_OUT);
    })(),
  });

  /* ====================================================================== */
  /* CASTLE ENTRANCE                                                         */
  /* ====================================================================== */
  function deadTree(seed) {
    const c = G.canvas(46, 56), g = c.g, p = P(g), r = G.rng(seed);
    const cols = ['#4a4358', '#352f44', '#231d30'];
    function branch(x, y, ang, len, w) {
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      for (let i = 0; i <= len; i++) {
        const bx = Math.round(x + ((ex - x) * i) / len), by = Math.round(y + ((ey - y) * i) / len);
        const ww = Math.max(1, Math.round(w * (1 - (i / len) * 0.4)));
        for (let k = 0; k < ww; k++) p.px(k === 0 ? cols[0] : k === ww - 1 ? cols[2] : cols[1], bx + k - (ww >> 1), by);
      }
      if (w > 1.2 && len > 4) {
        branch(ex, ey, ang - r.range(0.35, 0.8), len * r.range(0.55, 0.75), w * 0.6);
        branch(ex, ey, ang + r.range(0.35, 0.8), len * r.range(0.55, 0.75), w * 0.6);
      }
    }
    branch(23, 54, -Math.PI / 2 + r.range(-0.1, 0.1), 17, 6);
    p.r(cols[1], 19, 51, 9, 3).r(cols[0], 19, 51, 2, 3).r(cols[2], 26, 52, 3, 2);
    return Art.outline(c, '#0c0a14');
  }
  def('deadtree0', { img: deadTree(4), ay: 55, solid: true, tall: true });
  def('deadtree1', { img: deadTree(15), ay: 55, solid: true, tall: true });
  def('deadtree2', { img: deadTree(28), ay: 55, solid: true, tall: true });

  // dark, sickly pines framing the courtyard
  function darkTree(seed) {
    return makeTreeRamp(seed, ['#070b14', '#0c1422', '#12202e', '#1a2e3a', '#274048']);
  }
  function makeTreeRamp(seed, ramp) {
    const img = makeTree(seed, JD, false);
    // recolour via a second canopy pass in the cold ramp
    const r = G.rng(seed);
    const W = 44, H = 58, cx = 22, base = 56, th = 20, ccy = base - th - 6;
    const blobs = [{ x: cx, y: ccy, r: 12, ry: 10 }];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283 + r() * 0.8, d = r.range(0.5, 1);
      blobs.push({ x: cx + Math.cos(a) * d * 10, y: ccy + Math.sin(a) * d * 7, r: r.range(6.5, 9) });
    }
    blobs.forEach((b) => (b.z = (b.y - ccy) / 60));
    const can = Art.blobs(W, H, blobs, ramp, { seed: seed, tex: 0.6, ts: 2.3, rag: 0.4, outline: '#04060c', speckle: 0.15 });
    img.g.drawImage(can, 0, 0);
    return img;
  }
  for (let i = 0; i < 3; i++) def('darktree' + i, { img: darkTree(40 + i * 9), ay: 57, tall: true });

  const torchBase = Art.sprite([
    '.zMMMMz.',
    'zMyOOyMz',
    '.zMMMMz.',
    '..zzzz..',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '...Nn...',
    '..nNnn..',
  ], { name: 'torch' });
  def('torch', {
    frames: withFlame(torchBase, Art.flames(9, 12, FIRE, 6, 21), 5, 3),
    fps: 10, solid: true, light: { r: 64, color: '#ffa860', dy: -20, flicker: 1 },
  });
  const sconce = Art.sprite(['zMMMMz', '.zMMz.', '..zz..', '..zz..'], { name: 'sconce' });
  def('walltorch', {
    frames: withFlame(sconce, Art.flames(7, 10, FIRE, 6, 31), 4, 2),
    fps: 10, ay: 22, light: { r: 56, color: '#ff9a50', dy: -24, flicker: 1 },
  });
  def('walltorchP', {
    frames: withFlame(sconce, Art.flames(7, 10, VFIRE, 6, 37), 4, 2),
    fps: 10, ay: 22, light: { r: 56, color: '#9a5cff', dy: -24, flicker: 1 },
  });

  const brazierBase = Art.sprite([
    'zMMMMMMMMMMMMz',
    '.zMttMMMMMMMz.',
    '..zMMMMMMMMz..',
    '...zzMMMMzz...',
    '.....zMMz.....',
    '.....zMMz.....',
    '....zMMMMz....',
    '...zMMttMMz...',
    '..zzzzzzzzzz..',
  ], { name: 'brazier' });
  def('brazier', {
    frames: withFlame(brazierBase, Art.flames(11, 14, FIRE, 6, 41), 8, 3),
    fps: 10, solid: true, light: { r: 72, color: '#ffa860', dy: -14, flicker: 1 },
  });
  const obrazierBase = Art.sprite([
    'zMMMMMMMMMMMMz',
    '.zMttMMMMMMMz.',
    '..zMMMMMMMMz..',
    '...zzMMMMzz...',
    '.....zMMz.....',
    '.....zMMz.....',
    '....zMMMMz....',
    '...zMMttMMz...',
    '..zzzzzzzzzz..',
  ], { name: 'obrazier', pal: { M: '#3a2466', t: '#7d42c8', z: '#1c1032' }, outline: '#0a0612' });
  def('obrazier', {
    frames: [obrazierBase].concat(withFlame(obrazierBase, Art.flames(11, 15, VFIRE, 6, 43), 8, 3)),
    solid: true,
    frameFn: (o, t) => (o.lit === false ? 0 : 1 + (Math.floor(t * 10 + (o.phase || 0)) % 6)),
    ay: 21, light: { r: 76, color: '#a060ff', dy: -14, flicker: 1 }, lightIf: (o) => o.lit !== false,
  });
  // unlit frame is shorter than the flame frames: pad it so anchors match
  (function () {
    const d = Props.defs.obrazier, tall = d.frames[1];
    const c = G.canvas(tall.width, tall.height);
    c.g.drawImage(d.frames[0], 0, tall.height - d.frames[0].height);
    d.frames[0] = c; d.w = tall.width; d.h = tall.height; d.ay = tall.height; d.ax = tall.width >> 1;
  })();

  def('tomb', {
    img: mossify(Art.sprite([
      '...tTTTTt...',
      '..tTTTTTTh..',
      '.tTTTttTTTh.',
      '.tTTtTTtTTh.',
      '.tTTTttTTTh.',
      '.tTTTTTTTTh.',
      '.tTtttttTTh.',
      '.tTTTTTTTTh.',
      '.tTttttTTTh.',
      '.tTTTTTTTTh.',
      '.thhhhhhhhH.',
      'hhhhhhhhhhhH',
    ], { name: 'tomb' }), 0.3, 31),
    solid: true,
  });

  const statuePal = { M: '#8a8fa0', t: '#b4b9c4', z: '#62677a', Z: '#444859', P: '#444859', k: '#444859', q: '#62677a' };
  function statue(broken) {
    const fig = Art.sprite([
      '..z........z..',
      '..zM......Mz..',
      '...zMMMMMMz...',
      '..zMttMMMMMz..',
      '..MtMMMMMMMz..',
      '..MMMMMMMMMz..',
      '..MPPkMMkPPz..',
      '..MMMzMMzMMz..',
      '..zMMzMMzMzZ..',
      '...zzMMMMzZ...',
      '.zMMzZqqZzMMz.',
      'zMtMzMMMMzMtMz',
      'zMMzMMtMMMzMMz',
      '.zz.zqqqqz.zz.',
      '....zMMMMz....',
      '...zMM..MMz...',
      '...zMM..MMz...',
      '...ZZZ..ZZZ...',
    ], { name: 'statue', pal: statuePal, outline: false });
    const c = G.canvas(20, 34), p = P(c.g);
    if (broken) c.g.drawImage(fig, 0, 11, 14, 7, 3, 16, 14, 7);
    else { c.g.drawImage(fig, 3, 5); p.r('#8a8fa0', 9, 2, 1, 22).r('#b4b9c4', 9, 1, 1, 6).r('#62677a', 7, 7, 5, 1); }
    p.box('#8a8fa0', '#b4b9c4', '#62677a', 2, 23, 16, 4).box('#7b8192', '#a3a9b6', '#444859', 1, 27, 18, 6);
    Art.outline(c);
    return mossify(c, 0.3, broken ? 3 : 8);
  }
  def('statue', { img: statue(false), solid: true, tall: true });
  def('statueB', { img: statue(true), solid: true });

  def('fountain', {
    img: (function () {
      const c = G.canvas(52, 40), g = c.g, p = P(g);
      p.e('#444859', 26, 26, 24, 12).e('#7b8192', 26, 25, 24, 11).e('#a3a9b6', 26, 24, 23, 10).e('#62677a', 26, 24, 20, 8);
      p.e('#1c1032', 26, 24, 19, 7).e('#2e1a54', 26, 25, 16, 5).e('#4c2a84', 26, 26, 10, 2);
      p.px('#b872ff', 16, 24).px('#b872ff', 34, 26).px('#ecd0ff', 22, 27).px('#7d42c8', 30, 23).px('#7d42c8', 12, 26);
      p.box('#7b8192', '#a3a9b6', '#444859', 22, 8, 8, 18).box('#8a8fa0', '#b4b9c4', '#62677a', 19, 5, 14, 4).r('#444859', 21, 9, 10, 1);
      p.e('#a3a9b6', 26, 3, 3, 2).px('#b872ff', 26, 8).px('#7d42c8', 26, 12).px('#b872ff', 25, 16).px('#7d42c8', 27, 19);
      Art.outline(c);
      return mossify(c, 0.22, 5);
    })(),
    ax: 26, ay: 38, solid: [[-1, 0], [0, 0], [1, 0], [-1, -1], [0, -1], [1, -1]],
    light: { r: 44, color: '#5a3a9a', dy: -12 },
    glow: (function () {
      const e = G.canvas(52, 40), p = P(e.g);
      p.px('#b872ff', 16, 24).px('#b872ff', 34, 26).px('#ecd0ff', 22, 27).px('#b872ff', 26, 8).px('#b872ff', 25, 16);
      return e;
    })(),
  });

  /* gear mechanism: frame 0 dormant, 1-4 turning */
  function mechanism(on, phase) {
    const c = G.canvas(20, 28), g = c.g, p = P(g);
    p.box('#7b8192', '#a3a9b6', '#444859', 2, 17, 16, 10).box('#8a8fa0', '#b4b9c4', '#62677a', 4, 14, 12, 4);
    p.r(on ? '#8ff7e2' : '#444859', 5, 21, 10, 1).r(on ? '#33b9a6' : '#3f4354', 7, 23, 6, 1);
    const cx = 10, cy = 9, R = 8;
    for (let y = 0; y < 18; y++)
      for (let x = 1; x < 19; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + phase;
        const rr = Math.cos(a * 8) > 0 ? R : R - 2.2;
        if (d < rr) {
          let col = dx + dy < -1 ? (on ? '#f6cf4f' : '#a3a9b6') : on ? '#c2882b' : '#7b8192';
          if (d < R - 3.4 && d > R - 5) col = on ? '#8a5a1c' : '#444859';
          if (d < 2) col = on ? '#8ff7e2' : '#3f4354';
          p.px(col, x, y);
        }
      }
    return Art.outline(c);
  }
  def('mechanism', {
    frames: [mechanism(false, 0), mechanism(true, 0), mechanism(true, 0.2), mechanism(true, 0.4), mechanism(true, 0.6)],
    frameFn: (o, t) => (o.on ? 1 + (Math.floor(t * 8) % 4) : 0),
    solid: true, light: { r: 40, color: '#3fa79a', dy: -14 }, lightIf: (o) => !!o.on,
  });

  /* The great gate: 4 tiles wide. obj.open in 0..1 raises the portcullis. */
  (function () {
    const W = 64, H = 50;
    const door = G.canvas(W, H), p = P(door.g);
    for (let i = 0; i < 8; i++) {
      const x = i * 8;
      p.r(i % 2 ? '#4a3626' : '#57402c', x, 0, 8, H).r('#6b5038', x, 0, 1, H).r('#2c2018', x + 7, 0, 1, H);
      for (let k = 0; k < 4; k++) p.px('#2c2018', x + 2 + ((k * 3) % 4), 6 + k * 11);
    }
    [6, 24, 42].forEach(function (y) {
      p.r('#363a4b', 0, y, W, 4).r('#5a6074', 0, y, W, 1).r('#23252f', 0, y + 3, W, 1);
      for (let x = 3; x < W; x += 8) p.px('#8a8fa0', x, y + 1);
    });
    p.r('#120d1c', 31, 0, 2, H);
    // iron portcullis bars over the wood
    for (let x = 3; x < W; x += 10) p.r('#23252f', x, 0, 2, H).r('#5a6074', x, 0, 1, H);
    for (let y = 14; y < H; y += 16) p.r('#23252f', 0, y, W, 2);
    for (let x = 3; x < W; x += 10) p.px('#5a6074', x, H - 1).px('#23252f', x + 1, H - 1);
    // big ring handles
    p.e('#c2882b', 24, 30, 3, 3).e('#4a3626', 24, 30, 1, 1).e('#c2882b', 39, 30, 3, 3).e('#4a3626', 39, 30, 1, 1);
    const hole = G.canvas(W, H), hp = P(hole.g);
    hp.r('#07050c', 0, 0, W, H);
    for (let i = 0; i < 10; i++) hp.dither('#1c1032', 8 + i, 20 + i * 3, W - 16 - i * 2, 3, i);
    hp.r('#2e1a54', 22, 44, 20, 6).dither('#4c2a84', 26, 46, 12, 4);
    def('castlegate', {
      img: door, ax: 8, ay: H,
      solid: [[0, 0], [1, 0], [2, 0], [3, 0]],
      draw: function (ctx, o, x, y) {
        const open = o.open || 0;
        if (open > 0) ctx.drawImage(hole, x, y);
        const lift = Math.round(open * (H - 6));
        if (lift < H) ctx.drawImage(door, 0, lift, W, H - lift, x, y, W, H - lift);
      },
    });
  })();

  def('banner', {
    img: Art.sprite([
      'gGGGGGGGGg',
      '.qppppppQ.',
      '.qpPppppQ.',
      '.qppVVppQ.',
      '.qpVppVpQ.',
      '.qpVppVpQ.',
      '.qppVVppQ.',
      '.qppppppQ.',
      '.qpPppppQ.',
      '.qppppppQ.',
      '.qppppppQ.',
      '.qpp.pppQ.',
      '.qp..ppQ..',
      '.q...pQ...',
      '.....p....',
    ], { name: 'banner' }),
    ay: 26,
  });
  def('rubble', { img: makeRock(51, 16, 9, 0.15), flat: true });
  def('bones', {
    img: Art.sprite(['.I....iI..', 'IiI..Ii...', '.IiIIi....', '..iIi..Ii.', '.Ii.iI.iI.'], { name: 'bones', outline: false }),
    flat: true,
  });

  /* ====================================================================== */
  /* THE CRYING OBSIDIAN CASTLE                                              */
  /* ====================================================================== */
  function obsidianPillar(w, h, seed) {
    const c = G.canvas(w + 2, h + 2), g = c.g, p = P(g), r = G.rng(seed);
    const e = G.canvas(w + 2, h + 2);
    const capH = Math.max(4, Math.round(h * 0.09)), bw = w - (w > 20 ? 8 : 4), bx = 1 + ((w - bw) >> 1);
    for (let y = capH; y < h - capH; y++)
      for (let i = 0; i < bw; i++) {
        const f = i / (bw - 1);
        let col = f < 0.12 ? '#2e1a54' : f < 0.26 ? '#4c2a84' : f < 0.62 ? '#2e1a54' : f < 0.85 ? '#1c1032' : '#120d1c';
        if (G.hash(i >> 1, (y + i) >> 3, seed) > 0.72) col = f < 0.62 ? '#3a2466' : '#170e28';
        p.px(col, bx + i, 1 + y);
      }
    p.box('#2e1a54', '#4c2a84', '#120d1c', 1, 1, w, capH - 1).box('#1c1032', '#3a2466', '#0a0612', 2, capH, w - 2, 2);
    p.box('#1c1032', '#3a2466', '#0a0612', 2, h - capH - 1, w - 2, 2).box('#2e1a54', '#4c2a84', '#120d1c', 1, h - capH + 1, w, capH);
    const n = w > 20 ? 5 : 2;
    for (let i = 0; i < n; i++)
      crack(g, e.g, bx + 1 + r.int(0, bw - 3), capH + 4 + r.int(0, Math.round(h * 0.5)), r.int(8, Math.round(h * 0.3)), r, ['#ecd0ff', '#b872ff']);
    Art.outline(c, '#0a0612');
    return { img: c, glow: e };
  }
  (function () {
    const a = obsidianPillar(14, 46, 3), b = obsidianPillar(14, 46, 9), big = obsidianPillar(30, 84, 5), big2 = obsidianPillar(30, 84, 14);
    def('opillar0', { img: a.img, glow: a.glow, solid: true, tall: true });
    def('opillar1', { img: b.img, glow: b.glow, solid: true, tall: true });
    def('bigpillar0', { img: big.img, glow: big.glow, ax: 9, solid: [[0, 0], [1, 0]], tall: true, light: { r: 40, color: '#3a2468', dx: 8, dy: -40 } });
    def('bigpillar1', { img: big2.img, glow: big2.glow, ax: 9, solid: [[0, 0], [1, 0]], tall: true, light: { r: 40, color: '#3a2468', dx: 8, dy: -40 } });
  })();

  /* crystals: cols = [dark, mid, light, white] */
  function crystal(w, h, cols, seed) {
    const c = G.canvas(w + 2, h + 2), p = P(c.g);
    const cx = (w + 2) / 2;
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const hw = t < 0.3 ? (t / 0.3) * (w / 2) : t > 0.75 ? ((1 - t) / 0.25) * (w / 2) * 0.9 + 0.5 : w / 2;
      for (let x = Math.ceil(cx - hw); x < cx + hw; x++) {
        const f = (x - (cx - hw)) / (hw * 2 + 0.01);
        let col = f < 0.3 ? cols[2] : f < 0.6 ? cols[1] : cols[0];
        if (f < 0.3 && (y + x) % 5 === 0) col = cols[3];
        if (t > 0.75 && f > 0.4) col = cols[0];
        p.px(col, x, 1 + y);
      }
    }
    p.px(cols[3], Math.floor(cx - w / 4), 1 + Math.floor(h * 0.3)).px(cols[3], Math.floor(cx - w / 4), 2 + Math.floor(h * 0.3));
    return Art.outline(c, '#0a0612');
  }
  const CP = ['#4c2a84', '#7d42c8', '#b872ff', '#ecd0ff'];
  const CDARK = ['#120d1c', '#1c1032', '#2e1a54', '#4c2a84'];
  def('crystal', {
    img: crystal(8, 16, CP, 1), bob: 2, ay: 24, glow: crystal(8, 16, CP, 1),
    light: { r: 44, color: '#8a50e0', dy: -16 }, shadow: true,
  });
  def('crystalBig', {
    img: crystal(14, 28, CP, 2), bob: 2.5, ay: 40, glow: crystal(14, 28, CP, 2),
    light: { r: 72, color: '#9a5cff', dy: -24 }, shadow: true,
  });
  // cluster growing from the floor
  def('crystals', {
    img: (function () {
      const c = G.canvas(22, 22);
      c.g.drawImage(crystal(6, 12, CP, 3), 1, 8);
      c.g.drawImage(crystal(8, 18, CP, 4), 6, 2);
      c.g.drawImage(crystal(6, 10, CP, 5), 14, 10);
      return c;
    })(),
    solid: true, light: { r: 48, color: '#7a48d0', dy: -8 },
  });
  Props.defs.crystals.glow = Props.defs.crystals.img;

  // puzzle crystal on a pedestal: frame 0 dormant, 1 awake
  (function () {
    function mk(lit) {
      const c = G.canvas(18, 30), p = P(c.g);
      c.g.drawImage(crystal(10, 20, lit ? CP : CDARK, 7), 3, 0);
      p.box('#2e1a54', '#4c2a84', '#120d1c', 3, 21, 12, 3).box('#1c1032', '#3a2466', '#0a0612', 1, 24, 16, 5);
      p.r(lit ? '#b872ff' : '#2e1a54', 4, 26, 10, 1);
      return Art.outline(c, '#0a0612');
    }
    const on = mk(true), e = G.canvas(18, 30);
    e.g.drawImage(crystal(10, 20, CP, 7), 3, 0);
    def('pcrystal', {
      frames: [mk(false), on], glowFrames: [null, e], solid: true,
      light: { r: 60, color: '#9a5cff', dy: -16 }, lightIf: (o) => o.frame === 1,
    });
  })();

  /* magical seal: animated curtain of energy, 2 tiles wide */
  def('seal', {
    frames: (function () {
      const out = [];
      for (let f = 0; f < 6; f++) {
        const c = G.canvas(32, 40), p = P(c.g);
        for (let y = 0; y < 40; y++)
          for (let x = 0; x < 32; x++) {
            const v = G.noise(x / 3.2, y / 6 - f * 0.9, 9) * 0.7 + G.noise(x / 1.5, y / 2 + f * 1.3, 4) * 0.3;
            const edge = Math.min(x, 31 - x) < 2;
            p.px(edge ? '#ecd0ff' : v > 0.66 ? '#ecd0ff' : v > 0.52 ? '#b872ff' : v > 0.38 ? '#7d42c8' : '#4c2a84', x, y);
          }
        // rune ring
        for (let a = 0; a < 40; a++) {
          const an = (a / 40) * 6.283 + f * 0.1;
          p.px(a % 4 ? '#ecd0ff' : '#ffffff', Math.round(15.5 + Math.cos(an) * 9), Math.round(18 + Math.sin(an) * 9));
        }
        p.r('#ffffff', 14, 15, 4, 1).r('#ffffff', 15, 13, 2, 9).px('#ffffff', 13, 20).px('#ffffff', 18, 20);
        out.push(c);
      }
      return out;
    })(),
    fps: 8, ax: 8, ay: 40, solid: [[0, 0], [1, 0]], light: { r: 64, color: '#9a5cff', dy: -18, flicker: 1 },
  });
  Props.defs.seal.glowFrames = Props.defs.seal.frames;
  Props.defs.seal.glowAlpha = 0.35;

  /* obsidian doors, 2 tiles wide. Variant: 'lock' (key hole) or 'great' */
  function odoor(great) {
    const W = 32, H = great ? 46 : 40;
    const c = G.canvas(W + 2, H + 2), g = c.g, p = P(g), e = G.canvas(W + 2, H + 2), ep = P(e.g), r = G.rng(great ? 5 : 2);
    p.box('#1c1032', '#3a2466', '#0a0612', 1, 1, W, H);
    for (let y = 3; y < H - 1; y += 9) p.r('#2e1a54', 3, y, W - 4, 1).r('#0a0612', 3, y + 1, W - 4, 1);
    p.r('#0a0612', 16, 2, 2, H - 2).r('#4c2a84', 2, 2, 1, H - 2).r('#4c2a84', 18, 2, 1, H - 2);
    if (great) {
      // horned crown emblem
      p.e('#4c2a84', 17, 20, 9, 9).e('#1c1032', 17, 20, 7, 7);
      const em = ['#ecd0ff', '#b872ff'];
      [[11, 14, 13, 20], [23, 14, 21, 20], [13, 20, 17, 25], [21, 20, 17, 25], [17, 12, 17, 18]].forEach(function (l) {
        p.l(em[1], l[0], l[1], l[2], l[3]); ep.l(em[1], l[0], l[1], l[2], l[3]);
      });
      p.px(em[0], 14, 19).px(em[0], 20, 19); ep.px(em[0], 14, 19).px(em[0], 20, 19);
    } else {
      p.e('#4c2a84', 17, 20, 5, 5).e('#0a0612', 17, 20, 3, 3).r('#b872ff', 16, 18, 2, 3).r('#b872ff', 16, 21, 2, 2).px('#ecd0ff', 16, 18);
      ep.r('#b872ff', 16, 18, 2, 5);
    }
    for (let i = 0; i < (great ? 5 : 3); i++) crack(g, e.g, 4 + r.int(0, W - 8), 3 + r.int(0, 10), r.int(6, 14), r, ['#ecd0ff', '#b872ff']);
    Art.outline(c, '#0a0612');
    return { img: c, glow: e };
  }
  (function () {
    const a = odoor(false), b = odoor(true);
    def('odoor', { img: a.img, glow: a.glow, ax: 9, solid: [[0, 0], [1, 0]], light: { r: 28, color: '#4a2e7a', dy: -18 } });
    def('greatdoor', { img: b.img, glow: b.glow, ax: 9, solid: [[0, 0], [1, 0]], light: { r: 48, color: '#6a3eb0', dy: -22 } });
  })();

  def('ostatue', {
    img: (function () {
      const c = G.canvas(20, 36), p = P(c.g);
      c.g.drawImage(G.Sprites.oknight[0], 2, 4);
      p.r('#2e1a54', 15, 3, 1, 24).r('#b872ff', 15, 2, 1, 7).r('#4c2a84', 13, 9, 5, 1);
      p.box('#2e1a54', '#4c2a84', '#120d1c', 2, 25, 16, 4).box('#1c1032', '#3a2466', '#0a0612', 1, 29, 18, 6);
      return Art.outline(c, '#0a0612');
    })(),
    solid: true, tall: true,
  });

  def('rack', {
    img: Art.sprite([
      'nNNNNNNNNNNNNNNn',
      'n..............n',
      'n.S..z..S..t..Sn',
      'n.S..M..S..t..Sn',
      'n.S..M..S..t..Sn',
      'n.S.zMz.S.ttt.Sn',
      'n.S..M..S..t..Sn',
      'nNgNNNNNgNNNNNgn',
      'n.n..n..n..N..nn',
      'n..............n',
      'nNNNNNNNNNNNNNNn',
      'n..............n',
      'nn............nn',
    ], { name: 'rack', pal: { N: '#3a2466', n: '#22143c' }, outline: '#0a0612' }),
    solid: true,
  });
  def('shelf', {
    img: Art.sprite([
      'nNNNNNNNNNNNNNNn',
      'nRRbBGGqqrRBbppn',
      'nRRbBGGqqrRBbppn',
      'nRRbBGGqqrRBb.pn',
      'nNNNNNNNNNNNNNNn',
      'nqqGgRrBBbXXppqn',
      'nqqGgRrBBbXXppqn',
      'nq.GgRrBBbXXppqn',
      'nNNNNNNNNNNNNNNn',
      'nBbppRRXxqqGGrrn',
      'nBbppRRXxqqGGrrn',
      'nBbp.RRXxqqGGr.n',
      'nNNNNNNNNNNNNNNn',
      'nn............nn',
    ], { name: 'shelf', pal: { N: '#3a2466', n: '#22143c' }, outline: '#0a0612' }),
    solid: true,
  });

  /* ---------- THE THRONE (painted as a mirrored half, 64 x 96) ---------- */
  (function () {
    const W = 64, H = 96;
    const half = G.canvas(32, H), g = half.g, p = P(g);
    const eh = G.canvas(32, H), ep = P(eh.g);
    const r = G.rng(12);
    const slab = function (x, y, w, h) {
      p.r('#1c1032', x, y, w, h).r('#3a2466', x, y, 1, h).r('#2e1a54', x, y, w, 1).r('#0a0612', x, y + h - 1, w, 1);
      for (let i = 0; i < (w * h) / 26; i++) {
        const fx = x + 1 + r.int(0, Math.max(0, w - 4)), fy = y + 1 + r.int(0, Math.max(0, h - 5));
        p.r(r() > 0.5 ? '#2e1a54' : '#150c26', fx, fy, r.int(1, 3), r.int(2, 5));
      }
    };
    // spires (x measured from the left edge; 31 is the centre line)
    const spire = function (x0, x1, top, bottom) {
      for (let y = top; y < bottom; y++) {
        const t = Math.min(1, (y - top) / 16);
        const xs = Math.round(G.lerp((x0 + x1) / 2, x0, t)), xe = Math.round(G.lerp((x0 + x1) / 2, x1, t));
        for (let x = xs; x <= xe; x++) p.px(x === xs ? '#4c2a84' : x < (xs + xe) / 2 ? '#2e1a54' : '#1c1032', x, y);
      }
    };
    spire(4, 13, 24, 62);   // outer wing
    spire(13, 22, 10, 62);  // side spire
    spire(22, 39, 0, 62);   // centre spire (mirrors across the middle)
    slab(8, 34, 24, 30);    // back rest
    p.r('#4c2a84', 14, 38, 18, 22).r('#3a2466', 15, 39, 17, 20); // cushion panel
    p.dither('#4c2a84', 15, 39, 17, 20, 1);
    slab(3, 52, 10, 26);    // arm rest
    p.r('#4c2a84', 3, 50, 10, 3).r('#7d42c8', 3, 50, 10, 1).e('#7d42c8', 7, 49, 3, 2).px('#ecd0ff', 6, 48);
    slab(12, 62, 20, 14);   // seat
    p.r('#4c2a84', 13, 62, 19, 3).r('#7d42c8', 13, 62, 19, 1);
    slab(1, 76, 31, 8);     // steps
    slab(0, 84, 32, 10);
    p.r('#4c2a84', 1, 76, 31, 1).r('#4c2a84', 0, 84, 32, 1);
    // gems
    p.e('#b872ff', 31, 14, 2, 4).px('#ecd0ff', 30, 12); ep.e('#b872ff', 31, 14, 2, 4);
    p.e('#7d42c8', 17, 22, 1, 2).px('#ecd0ff', 17, 21); ep.e('#b872ff', 17, 22, 1, 2);
    p.px('#b872ff', 8, 34).px('#ecd0ff', 8, 33); ep.px('#b872ff', 8, 34).px('#ecd0ff', 8, 33);
    // weeping cracks
    const cr = [[10, 30, 20], [19, 16, 30], [27, 6, 26], [6, 54, 18], [24, 64, 10], [14, 78, 12], [22, 40, 16], [29, 34, 22]];
    cr.forEach((a) => crack(g, eh.g, a[0], a[1], a[2], r, ['#ecd0ff', '#b872ff']));
    const full = G.canvas(W + 2, H + 2), e = G.canvas(W + 2, H + 2);
    [[full, half], [e, eh]].forEach(function (pair) {
      const t = pair[0].g;
      t.drawImage(pair[1], 1, 1);
      t.save(); t.translate(W + 1, 1); t.scale(-1, 1); t.drawImage(pair[1], 0, 0); t.restore();
    });
    Art.outline(full, '#0a0612');
    def('throne', {
      img: full, glow: e, ax: 33, ay: H - 9,
      solid: [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1]],
      light: { r: 96, color: '#7a48d0', dy: -50 },
    });
  })();
})();
