/* ==========================================================================
   maps/throne.js — THE THRONE ROOM and the battle with the Obsidian King.
   The boss theme begins the moment the knight steps inside.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, T = G.T, FX = G.FX, Kit = G.MapKit, UI = G.UI, S = G.Story, Art = G.Art;

  G.Maps.throne = function (game) {
    const map = new G.GameMap('throne', 'The Obsidian Throne', 34, 34, 'obsidian');
    map.sub = 'THE FINAL CHAMBER';
    const AMB = ['', '#4a3c74', '#41326c', '#2c2150'];
    map.ambient = AMB[1];
    map.fog = { color: '#7d42c8', alpha: 0.08, sx: 3, sy: 1, seed: 11 };
    map.particles = 'obsidian';
    map.music = 'boss'; map.musicMix = 1;
    map.playerLight = { r: 64, color: '#3c3658' };
    map.glowLevel = 1;

    map.fill(T.VOID);
    map.rect(3, 6, 28, 23, T.OBS);
    map.rect(16, 29, 2, 4, T.OBS);
    map.rect(11, 6, 12, 4, T.DAIS);
    map.rect(12, 10, 10, 1, T.DAIS);
    map.rect(16, 11, 2, 22, T.CARPET);
    Kit.autoWalls(map);
    map.arena = { x0: 3 * 16 + 6, x1: 31 * 16 - 6, y0: 11 * 16 + 6, y1: 29 * 16 - 6, cx: 272, cy: 20 * 16 };

    const add = (t, x, y, o) => map.add(t, x, y, o);
    // the throne (its footprint is set by hand so it stays symmetrical)
    map.addPx('throne', 272, 9 * 16, { solid: false });
    for (let y = 7; y <= 8; y++) for (let x = 15; x <= 18; x++) map.block[y * map.w + x]++;
    // colonnades
    [12, 17, 22, 27].forEach(function (y, i) { add(i % 2 ? 'bigpillar1' : 'bigpillar0', 6, y); add(i % 2 ? 'bigpillar0' : 'bigpillar1', 26, y); });
    // crystals: floating giants beside the dais, clusters in the corners
    map.addPx('crystalBig', 9 * 16 + 8, 9 * 16); map.addPx('crystalBig', 24 * 16 + 8, 9 * 16);
    map.addPx('crystalBig', 4 * 16 + 8, 20 * 16); map.addPx('crystalBig', 29 * 16 + 8, 20 * 16);
    add('crystals', 3, 6); add('crystals', 30, 6); add('crystals', 3, 28); add('crystals', 30, 28);
    add('crystals', 4, 14); add('crystals', 29, 14); add('crystals', 13, 6); add('crystals', 20, 6);
    map.addPx('crystal', 12 * 16, 8 * 16); map.addPx('crystal', 22 * 16, 8 * 16);
    map.addPx('crystal', 4 * 16 + 8, 25 * 16); map.addPx('crystal', 29 * 16 + 8, 25 * 16);
    // purple fire
    add('obrazier', 11, 11); add('obrazier', 22, 11); add('obrazier', 14, 28); add('obrazier', 19, 28);
    [5, 8, 25, 28].forEach((x) => map.addPx('walltorchP', x * 16 + 8, 6 * 16 - 6));
    map.addPx('banner', 11 * 16 + 8, 6 * 16 - 3); map.addPx('banner', 22 * 16 + 8, 6 * 16 - 3);
    add('ostatue', 9, 12); add('ostatue', 24, 12); add('ostatue', 9, 27); add('ostatue', 24, 27);
    const seal = add('seal', 16, 30, { hidden: true, solid: false });
    const throneLight = map.light(272, 100, 150, '#5a34a0');
    map.light(272, 20 * 16, 120, '#2a1c50');

    /* ---------------- the king ---------------- */
    const king = new G.King(272, 10 * 16 + 4, map);
    game.enemies.push(king);
    game.boss = king;
    game.bossLag = king.hp;
    let ending = 0;   // 0 fight, 1 dissolving, 2 dawn

    map.trigger(3, 6, 28, 19, function (g) {
      g.run(function* () {
        seal.hidden = false; map.setSolid(seal, true);
        G.Audio.sfx('bossSlam', 0, 0.7);
        g.shake(3);
        g.focus = { x: 272, y: 9 * 16 };
        yield 1.3;
        yield g.seenKing ? S.retryBoss : S.preBoss;
        g.seenKing = true;
        king.begin();
        G.Audio.sfx('bossRoar');
        g.shake(6);
        yield 1.4;
        g.focus = null;
        g.setObjective('Defeat the Obsidian King');
        UI.banner('THE OBSIDIAN KING', 'PHASE I - THE AWAKENING');
      });
    });

    map.onBossPhase = function (g, n) {
      map.ambTarget = AMB[n];
      UI.banner(n === 2 ? 'THE CORRUPTION' : 'THE FINAL STAND', n === 2 ? 'PHASE II' : 'PHASE III');
      if (n === 3) g.flashLight(272, 20 * 16, 300, '#b070ff', 1.2);
    };

    let amb = AMB[1], ambK = 1;
    map.update = function (g, dt) {
      if (map.ambTarget && map.ambTarget !== amb) {
        ambK = 0; map.ambFrom = map.ambient; amb = map.ambTarget;
      }
      if (ambK < 1) {
        ambK = Math.min(1, ambK + dt * 0.5);
        const c = Art.mix(map.ambFrom, amb, ambK).match(/\d+/g).map(Number);
        map.ambient = '#' + c.map((v) => (v < 16 ? '0' : '') + v.toString(16)).join('');
      }
      if (king.phase === 3 && !ending) map.glowLevel = 1.25;
    };

    map.onBossDefeated = function (g) {
      ending = 1;
      g.stats.kills++;
      G.Audio.music(null);
      G.Audio.sfx('bossRoar'); G.Audio.sfx('enemyDie');
      g.hitstop(0.35);
      g.shake(10);
      FX.burst(king.x, king.y - 20, 60, { col: ['#ecd0ff', '#b872ff', '#7d42c8', '#ffffff'], speed: 160, life: 1, glow: true, size: 2 });
      g.run(function* () {
        g.focus = { x: king.x, y: king.y - 14 };
        yield 1.8;
        yield [S.postBoss[0]];
        yield 0.3;
        yield [S.postBoss[1]];
        // the curse leaves him
        G.Audio.sfx('bossCharge');
        for (let i = 0; i <= 60; i++) {
          king.alpha = 1 - i / 60;
          map.glowLevel = Math.max(0.12, 1 - i / 55);
          for (let k = 0; k < 4; k++) FX.spawn({ x: king.x + (Math.random() - 0.5) * 30, y: king.y - Math.random() * 44, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 60, life: 0.8 + Math.random() * 0.8, col: '#ffffff', col2: '#d9a8ff', glow: true, drag: 0.4, size: Math.random() < 0.3 ? 2 : 1 });
          g.shake(1.2);
          yield 0.05;
        }
        king.dead = true;
        G.Audio.sfx('victory');
        g.flashLight(king.x, king.y - 20, 320, '#fff0d0', 2.2);
        g.shake(7);
        FX.burst(king.x, king.y - 20, 90, { col: ['#ffffff', '#fff0b0', '#ecd0ff'], speed: 190, life: 1.4, glow: true, size: 2, drag: 1.5 });
        // dawn breaks through the weeping stone
        ending = 2;
        map.ambTarget = '#b9a8b4';
        throneLight.color = '#6a5430';
        map.particles = null;
        if (!seal.removed) map.remove(seal);
        g.setObjective('');
        yield 3.2;
        g.focus = null;
        yield S.ending;
        g.fadeTo(1, '#fff6dc');
        yield 1.3;
        g.win();
      });
    };

    map.point('start', 16, 32);
    map.points.start.x += 8;
    return map;
  };
})();
