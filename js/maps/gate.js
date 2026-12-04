/* ==========================================================================
   maps/gate.js — AREA II: THE CASTLE ENTRANCE
   A moonlit courtyard under the weeping walls. Two ancient mechanisms in the
   ruined tower yards raise the great gate. Skeletons and cursed guards patrol.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, T = G.T, FX = G.FX, Kit = G.MapKit, UI = G.UI, S = G.Story, Art = G.Art;

  /* the Fallen Sentinel: a spectral echo of a knight */
  (function () {
    const kn = G.Sprites.knight.down[0];
    const c = G.canvas(kn.width, kn.height);
    c.g.drawImage(kn, 0, 0);
    c.g.globalCompositeOperation = 'source-atop';
    c.g.fillStyle = 'rgba(64,228,204,0.74)';
    c.g.fillRect(0, 0, c.width, c.height);
    G.Props.defs.ghost = {
      name: 'ghost', img: c, w: c.width, h: c.height, ax: c.width >> 1, ay: c.height + 3, bob: 1.5,
      solid: [[0, 0]], light: { r: 48, color: '#2a8a7a', dy: -10 }, glow: c, glowAlpha: 0.45,
      draw: function (ctx, o, x, y, time, img) {
        const a = ctx.globalAlpha;
        ctx.globalAlpha = 0.6 + Math.sin(time * 3 + 1) * 0.14;
        ctx.drawImage(img, x, y);
        ctx.globalAlpha = a;
      },
    };
  })();

  G.Maps.gate = function (game) {
    const F = game.flags;
    const map = new G.GameMap('gate', 'Castle Entrance', 64, 54, 'courtyard');
    map.sub = 'AREA II';
    map.ambient = '#565c92';
    map.fog = { color: '#8f86c0', alpha: 0.12, alpha2: 0.1, color2: '#6a4ea8', sx: 4, sy: 1, seed: 6 };
    map.particles = 'courtyard';
    map.music = 'jungle'; map.musicMix = 0.8;
    map.playerLight = { r: 44, color: '#2c2c3c' };

    const GR = T.GRASS, DI = T.DIRT, CO = T.COBBLE, ST = T.STONE, FO = T.FOREST, WL = T.WALL, WA = T.WATER;
    const onGrass = (t) => t === GR;
    map.fill(FO);

    /* ---------------- terrain ---------------- */
    map.rect(4, 14, 56, 19, GR);                     // the great yard
    map.brush([[32, 54], [31.5, 46], [32.5, 40], [32, 32]], 3.2, GR, null, 0.8);
    map.ellipse(13, 40, 6.5, 4.2, GR, null, 0.4);    // graveyard
    map.brush([[28, 41], [22, 41], [18, 40]], 1.4, GR, null, 0.4);
    map.ellipse(50, 41, 7, 4.5, GR, null, 0.4);      // the violet pond
    map.brush([[36, 42], [42, 42], [45, 41]], 1.4, GR, null, 0.4);
    map.ellipse(50, 41, 3.6, 2.1, WA, null, 0.3);

    map.rect(20, 14, 24, 18, CO);                    // plaza
    map.rect(30, 32, 4, 3, CO);
    map.brush([[32, 54], [31.5, 46], [32.5, 40], [32, 34]], 1.3, DI, onGrass, 0.5);
    map.brush([[20, 23.5], [14, 23.5]], 1.2, CO, onGrass, 0.4);
    map.brush([[44, 23.5], [50, 23.5]], 1.2, CO, onGrass, 0.4);

    // ruined tower yards
    map.rect(6, 15, 11, 14, ST);
    map.rect(47, 15, 11, 14, ST);
    map.rect(4, 31, 15, 2, WL); map.rect(45, 31, 15, 2, WL);
    map.rect(18, 14, 1, 19, WL); map.rect(45, 14, 1, 19, WL);
    map.rect(18, 22, 1, 4, CO); map.rect(45, 22, 1, 4, CO);   // archways
    map.rect(9, 31, 3, 2, GR); map.rect(53, 31, 2, 2, GR);    // collapsed sections
    map.rect(12, 29, 2, 2, FO); map.rect(50, 29, 2, 2, FO);

    // the castle itself
    map.rect(0, 0, 64, 14, T.VOID);
    map.rect(30, 13, 4, 1, T.DOOR);

    map.paint = function (g) {
      // night sky behind the battlements
      const cols = ['#07050f', '#0c0919', '#120d26', '#1a1236', '#241848'];
      for (let y = 0; y < 224; y++)
        for (let x = 0; x < 1024; x += 2) {
          let i = Math.floor((y / 150) * (cols.length - 1) + (Art.bayer(x >> 1, y) - 0.5) * 0.9);
          i = G.clamp(i, 0, cols.length - 1);
          g.fillStyle = cols[i];
          g.fillRect(x, y, 2, 1);
        }
      const r = G.rng(12);
      for (let i = 0; i < 150; i++) { g.fillStyle = r() > 0.7 ? '#ecd0ff' : '#8f86c0'; g.fillRect(r.int(0, 1023), r.int(0, 110), 1, 1); }
      Art.P(g).e('#cfc6e8', 760, 26, 11, 11).e('#f3eeff', 759, 25, 9, 9).e('#cfc6e8', 756, 22, 2, 2).e('#cfc6e8', 762, 28, 3, 2);
      G.Terrain.facade(g, {
        x0: 0, x1: 1024, bottom: 224, wallTop: 84,
        towers: [
          { x0: 64, x1: 176, top: 34, broken: true }, { x0: 848, x1: 960, top: 30, broken: true },
          { x0: 384, x1: 480, top: 14 }, { x0: 544, x1: 640, top: 14 },
          { x0: 240, x1: 304, top: 56 }, { x0: 720, x1: 784, top: 56, broken: true },
        ],
      });
      // gate arch
      const p = Art.P(g);
      p.r('#262a3e', 474, 166, 76, 8).r('#8a93b2', 474, 166, 76, 1).r('#1a1c2c', 474, 173, 76, 1);
      for (let x = 476; x < 548; x += 9) p.r('#626a86', x, 168, 7, 4).r('#8a93b2', x, 168, 7, 1);
      p.r('#262a3e', 474, 166, 6, 58).r('#262a3e', 544, 166, 6, 58).r('#8a93b2', 474, 166, 1, 58).r('#8a93b2', 544, 166, 1, 58);
      // the royal crest above the gate
      p.e('#262a3e', 512, 148, 12, 12).e('#434961', 512, 148, 10, 10).e('#2e1a54', 512, 148, 7, 7).e('#7d42c8', 512, 148, 4, 4).e('#ecd0ff', 512, 147, 1, 1);
      p.r('#c2882b', 505, 136, 15, 2).r('#f6cf4f', 505, 133, 2, 3).r('#f6cf4f', 511, 131, 3, 5).r('#f6cf4f', 518, 133, 2, 3);
    };

    /* ---------------- vegetation ---------------- */
    Kit.forest(map, {
      seed: 19, density: 0.6,
      trees: ['darktree0', 'darktree1', 'darktree2'], dark: ['darktree0', 'darktree1', 'darktree2'],
      under: ['rock1', 'deadtree0', 'rock0'], low: ['fern0', 'fern1'],
    });

    /* ---------------- props ---------------- */
    const add = (t, x, y, o) => map.add(t, x, y, o);
    const gate = add('castlegate', 30, 13, { open: F.gateOpen ? 1 : 0, ix: 24, reach: 40, ph: 60 });
    if (F.gateOpen) map.setSolid(gate, false);
    add('brazier', 28, 14); add('brazier', 35, 14);
    map.addPx('banner', 27 * 16 + 8, 212); map.addPx('banner', 36 * 16 + 8, 212);
    [22, 41, 8, 14, 49, 55].forEach((x) => map.addPx('walltorch', x * 16 + 8, 218));
    add('fountain', 32, 25);
    add('statue', 27, 30); add('statueB', 36, 30); add('statue', 24, 17); add('statue', 39, 17);
    add('torch', 21, 31); add('torch', 42, 31); add('torch', 29, 37); add('torch', 34, 37); add('torch', 29, 45); add('torch', 35, 45);
    add('torch', 16, 21); add('torch', 47, 21);
    // tower yards
    add('pillarC', 7, 16); add('pillarCB', 15, 16); add('pillarCB', 7, 27); add('pillarC', 15, 27);
    add('pillarCB', 48, 16); add('pillarC', 56, 16); add('pillarC', 48, 27); add('pillarCB', 56, 27);
    const mechW = add('mechanism', 11, 18, { on: !!F.mechW }), mechE = add('mechanism', 52, 18, { on: !!F.mechE });
    add('barrel', 8, 20); add('crate', 55, 20); add('crate', 54, 19);
    [[9, 22], [13, 25], [50, 24], [54, 26], [25, 27], [38, 21], [33, 36], [11, 30]].forEach((p, i) => map.addPx(i % 2 ? 'bones' : 'rubble', p[0] * 16 + 8, p[1] * 16 + 10));
    // yard dressing
    add('deadtree0', 22, 34); add('deadtree1', 41, 35); add('deadtree2', 6, 30); add('deadtree0', 58, 30); add('deadtree1', 26, 49); add('deadtree2', 38, 50);
    add('rock2', 23, 38); add('rock0', 40, 39); add('rock1', 27, 44);
    // graveyard
    [[10, 38], [12, 38], [14, 38], [16, 39], [10, 41], [13, 41], [15, 42]].forEach((p) => add('tomb', p[0], p[1]));
    add('deadtree1', 8, 40); add('statueB', 17, 37);
    Kit.chest(map, game, 'chest', 12, 43, 'chestGrave', { potions: 2 });
    // pond
    add('reeds', 46, 40, { solid: false }); add('reeds', 54, 42, { solid: false }); add('rock0', 55, 39); add('mushroomP', 47, 43); add('mushroomP', 53, 38); add('mushroomP', 45, 39);
    Kit.scatter(map, { seed: 41, on: [GR], rate: 0.05, types: ['tallgrass', 'fern0', 'pebbles', 'mushroomP', 'tallgrass'] });

    map.light(512, 196, 84, '#4a2e7a');
    map.light(50 * 16, 41 * 16, 70, '#3a2468');
    map.light(760, 26, 60, '#2a2850');

    /* ---------------- the sentinel ---------------- */
    const ghost = add('ghost', 36, 27);
    ghost.prompt = 'Speak';
    ghost.ph = 40;
    ghost.interact = function (g) {
      if (g.flags.gateOpen) return g.say(S.sentinelDone);
      if (g.flags.metSentinel) return g.say(S.sentinelAgain);
      g.flags.metSentinel = true;
      g.say(S.sentinel, function () { mechObjective(g); });
    };

    /* ---------------- mechanisms and the gate ---------------- */
    function mechObjective(g) {
      const n = (g.flags.mechW ? 1 : 0) + (g.flags.mechE ? 1 : 0);
      g.setObjective('Wake the two gate mechanisms, west and east (' + n + '/2)');
    }
    [[mechW, 'mechW'], [mechE, 'mechE']].forEach(function (m) {
      const o = m[0], flag = m[1];
      if (F[flag]) return;
      o.prompt = 'Turn the mechanism';
      o.interact = function (g) {
        o.on = true; o.interact = null;
        g.flags[flag] = true;
        G.Audio.sfx('gear');
        g.shake(2);
        FX.burst(o.x, o.y - 14, 18, { col: ['#8ff7e2', '#33b9a6', '#ffffff'], speed: 55, life: 0.8, glow: true, up: -25 });
        if (g.flags.mechW && g.flags.mechE) openGate(g);
        else { g.say(S.mech1); mechObjective(g); g.checkpoint(); }
      };
    });
    function openGate(g) {
      g.flags.gateOpen = true;
      g.run(function* () {
        yield 0.8;
        yield S.mech2;
        g.focus = { x: 512, y: 190 };
        yield 1.6;
        G.Audio.sfx('gate');
        for (let i = 0; i <= 44; i++) {
          gate.open = i / 44;
          g.shake(1.6);
          if (i % 3 === 0) FX.burst(480 + Math.random() * 64, 222, 2, { col: ['#8a93b2', '#565d77'], speed: 30, life: 0.6, up: -10 });
          yield 0.05;
        }
        map.setSolid(gate, false);
        gate.interact = null;
        yield 0.6;
        yield S.gateOpen;
        g.focus = null;
        g.setObjective('Enter the castle');
        g.checkpoint();
      });
    }
    if (!F.gateOpen) {
      gate.prompt = 'Examine gate';
      gate.interact = function (g) { g.say(S.gateLocked); if (!g.flags.metSentinel) g.setObjective('Find a way to open the castle gate'); };
    }
    map.trigger(30, 13, 4, 1, function (g) { g.travel('castle', 'start', (gg) => gg.setObjective('Find a way deeper into the castle')); }, { when: (g) => !!g.flags.gateOpen });

    /* ---------------- enemies ---------------- */
    game.spawn('skeleton', 25, 20); game.spawn('skeleton', 38, 21); game.spawn('guard', 32, 19);
    game.spawn('skeleton', 8, 24); game.spawn('skeleton', 14, 25); game.spawn('guard', 11, 21);
    game.spawn('skeleton', 55, 24); game.spawn('skeleton', 49, 25); game.spawn('guard', 52, 21);
    game.spawn('skeleton', 11, 40); game.spawn('skeleton', 15, 40);

    Kit.once(map, game, 'gateArrive', 28, 44, 9, 3, function (g) { g.say(S.gateArrive, function () { g.setObjective('Approach the castle gate'); }); });

    map.point('start', 32, 51);
    map.point('plaza', 32, 29);
    return map;
  };
})();
