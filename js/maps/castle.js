/* ==========================================================================
   maps/castle.js — AREA III: THE CRYING OBSIDIAN CASTLE
     entrance hall  ->  armory (west, holds the Sanctum Key)
                    ->  crystal sanctum (east, the five-crystal puzzle)
     sealed door    ->  guard room  ->  the long hallway  ->  the throne room
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, T = G.T, FX = G.FX, Kit = G.MapKit, UI = G.UI, S = G.Story;

  G.Maps.castle = function (game) {
    const F = game.flags;
    const map = new G.GameMap('castle', 'The Crying Obsidian Castle', 72, 66, 'obsidian');
    map.sub = 'AREA III';
    map.ambient = '#4b3d72';
    map.fog = { color: '#7d42c8', alpha: 0.07, sx: 3, sy: 1, seed: 9 };
    map.particles = 'obsidian';
    map.music = 'jungle'; map.musicMix = 0.55;
    map.playerLight = { r: 60, color: '#3a3454' };

    const OB = T.OBS, CA = T.CARPET;
    map.fill(T.VOID);

    /* ---------------- rooms ---------------- */
    map.rect(26, 46, 20, 16, OB);        // entrance hall
    map.rect(35, 62, 2, 2, OB);          // threshold
    map.rect(35, 43, 2, 3, OB);          // sealed north door
    map.rect(27, 30, 18, 13, OB);        // guard room
    map.rect(35, 27, 2, 3, OB);
    map.rect(32, 8, 8, 19, OB);          // the long hallway
    map.rect(35, 5, 2, 3, OB);           // throne door
    map.rect(8, 46, 15, 15, OB);         // armory
    map.rect(23, 53, 3, 2, OB);
    map.rect(46, 54, 5, 2, OB);          // passage to the vestibule
    map.rect(51, 52, 8, 6, OB);          // vestibule
    map.rect(54, 48, 2, 4, OB);          // sanctum door
    map.rect(48, 33, 15, 15, OB);        // crystal sanctum
    // carpets
    map.rect(35, 43, 2, 21, CA);
    map.rect(35, 5, 2, 25, CA);
    map.rect(33, 35, 6, 4, CA);
    map.rect(53, 38, 5, 5, T.DAIS);
    Kit.autoWalls(map);

    const add = (t, x, y, o) => map.add(t, x, y, o);
    const wallTorch = (x, row) => map.addPx('walltorchP', x * 16 + 8, row * 16 - 6);
    const banner = (x, row) => map.addPx('banner', x * 16 + 8, row * 16 - 3);

    /* ---------------- entrance hall ---------------- */
    [49, 53, 57].forEach(function (y, i) { add(i % 2 ? 'opillar1' : 'opillar0', 30, y); add(i % 2 ? 'opillar0' : 'opillar1', 41, y); });
    [28, 32, 39, 43].forEach((x) => wallTorch(x, 46));
    banner(30, 46); banner(41, 46);
    add('ostatue', 33, 47); add('ostatue', 38, 47);
    add('crystals', 27, 47); add('crystals', 44, 47); add('crystals', 27, 60); add('crystals', 44, 60);
    add('crystal', 28, 55); add('crystal', 43, 51);
    map.addPx('bones', 31 * 16, 58 * 16); map.addPx('rubble', 40 * 16, 55 * 16);
    let seal = null;
    if (!F.sanctumSolved) {
      seal = add('seal', 35, 45, { ph: 50, ix: 8, reach: 30 });
      seal.prompt = 'Examine the seal';
      seal.interact = function (g) { g.say(S.sealed); if (!g.inv.key && !g.flags.sanctumOpen) g.setObjective('Find a way to break the seal'); };
    }

    /* ---------------- armory ---------------- */
    [9, 11, 13].forEach((x) => add('rack', x, 46)); [17, 19, 21].forEach((x) => add('shelf', x, 46));
    add('rack', 8, 50); add('rack', 8, 56); add('barrel', 22, 46); add('crate', 22, 60); add('crate', 21, 60); add('barrel', 8, 60);
    add('opillar0', 11, 51); add('opillar1', 19, 51); add('opillar1', 11, 57); add('opillar0', 19, 57);
    [10, 15, 20].forEach((x) => wallTorch(x, 46));
    add('crystals', 15, 60);
    Kit.chest(map, game, 'ochest', 15, 47, 'chestKey', {
      potions: 1,
      fn: function (g) { g.inv.key = true; g.say(S.key); g.setObjective('Unlock the crystal sanctum, east of the hall'); },
    });

    /* ---------------- vestibule and sanctum ---------------- */
    add('crystals', 51, 52); add('crystals', 58, 57); add('ostatue', 52, 52); add('ostatue', 57, 52);
    wallTorch(53, 52); wallTorch(56, 52);
    if (!F.sanctumOpen) {
      const d = add('odoor', 54, 51, { ph: 44, ix: 8, reach: 28 });
      d.prompt = (g) => (g.inv.key ? 'Unlock the door' : 'Examine the door');
      d.interact = function (g) {
        if (!g.inv.key) { g.say(S.sanctumLocked); if (!g.flags.chestKey) g.setObjective('Find the Sanctum Key'); return; }
        g.inv.key = false;
        g.flags.sanctumOpen = true;
        G.Audio.sfx('door');
        g.shake(2);
        FX.burst(d.x + 8, d.y - 12, 24, { col: ['#b872ff', '#4c2a84', '#ecd0ff'], speed: 60, life: 0.7, size: 2, glow: true });
        map.remove(d);
        g.say(S.sanctumOpen);
        g.setObjective('Solve the riddle of the five crystals');
        g.checkpoint(true);
      };
    }
    // the five weeping crystals
    const ring = [[55, 36], [58, 39], [57, 43], [53, 43], [52, 39]];
    let state = F.sanctumSolved ? 31 : 0b01001;   // crystals 0 and 3 start lit
    const crystals = ring.map((p, i) => add('pcrystal', p[0], p[1], { frame: (state >> i) & 1 }));
    const heart = map.addPx('crystalBig', 55 * 16 + 8, 41 * 16 + 4);
    const heartLight = map.light(55 * 16 + 8, 40 * 16, 110, '#6a3eb0', { off: !F.sanctumSolved });
    [49, 61].forEach((x) => { wallTorch(x, 33); add('crystals', x, 47); });
    wallTorch(52, 33); wallTorch(58, 33);
    add('ostatue', 49, 34); add('ostatue', 61, 34);
    Kit.reader(map, 'otablet', 57, 46, S.otablet, 'Read inscription');
    if (!F.sanctumSolved) {
      crystals.forEach(function (o, i) {
        o.onHit = function (g) {
          if (g.flags.sanctumSolved) return;
          [i, (i + 1) % 5, (i + 4) % 5].forEach(function (k) {
            state ^= 1 << k;
            const c = crystals[k], on = (state >> k) & 1;
            c.frame = on;
            FX.burst(c.x, c.y - 16, on ? 12 : 6, { col: on ? ['#ecd0ff', '#b872ff', '#ffffff'] : ['#4c2a84', '#2e1a54'], speed: 50, life: 0.6, glow: !!on, up: -20 });
          });
          G.Audio.sfx((state >> i) & 1 ? 'crystal' : 'crystalOff');
          if (state === 31) solved(g);
        };
      });
    }
    function solved(g) {
      g.flags.sanctumSolved = true;
      g.run(function* () {
        yield 0.5;
        G.Audio.sfx('puzzleOk');
        heartLight.off = false;
        FX.burst(heart.x, heart.y - 24, 50, { col: ['#ecd0ff', '#b872ff', '#ffffff'], speed: 120, life: 1, glow: true, size: 2 });
        g.shake(3);
        yield 1.0;
        g.focus = { x: seal.x + 8, y: seal.y - 6 };
        yield 2.2;
        G.Audio.sfx('bossSlam'); G.Audio.sfx('crystalOff');
        g.shake(6);
        FX.burst(seal.x + 8, seal.y - 16, 60, { col: ['#ecd0ff', '#b872ff', '#7d42c8', '#ffffff'], speed: 130, life: 0.9, glow: true, size: 2 });
        map.remove(seal);
        yield 1.2;
        g.focus = null;
        yield 1.4;
        yield S.sanctumSolved;
        g.setObjective('Pass through the unsealed door in the great hall');
        g.checkpoint();
      });
    }

    /* ---------------- guard room ---------------- */
    [28, 43].forEach((x) => { add('opillar0', x, 32); add('opillar1', x, 41); });
    add('opillar1', 32, 36); add('opillar0', 39, 36);
    [29, 33, 38, 42].forEach((x) => wallTorch(x, 30));
    banner(31, 30); banner(40, 30);
    add('ostatue', 34, 31); add('ostatue', 37, 31); add('crystals', 27, 42); add('crystals', 44, 42);
    let guardDoor = null;
    if (!F.guardClear) {
      guardDoor = add('odoor', 35, 29, { ph: 44, ix: 8, reach: 28 });
      guardDoor.prompt = 'Examine the door';
      guardDoor.interact = function (g) { g.say([{ who: 'Knight', text: 'Barred from the far side by some will. It will not open while the guards still stand.' }]); };
      const c = { group: 'guardroom' };
      game.spawn('oknight', 31, 35, c); game.spawn('oknight', 40, 35, c);
      game.spawn('wraith', 33, 32, c); game.spawn('wraith', 38, 32, c);
    }

    /* ---------------- the long hallway ---------------- */
    const braziers = [];
    [25, 22, 19, 16, 13, 10].forEach(function (y) { braziers.push(add('obrazier', 32, y, { lit: false })); braziers.push(add('obrazier', 39, y, { lit: false })); });
    add('ostatue', 33, 8); add('ostatue', 38, 8);
    Kit.chest(map, game, 'ochest', 33, 11, 'chestHall', { potions: 2 });
    add('crystals', 38, 11);
    wallTorch(33, 8); wallTorch(38, 8);
    const great = add('greatdoor', 35, 7, { ph: 52, ix: 8, reach: 30 });
    great.prompt = 'Enter the throne room';
    great.interact = function (g) {
      g.run(function* () {
        yield S.greatdoor;
        G.Audio.sfx('gate', 0, 0.7);
        g.shake(3);
        yield 0.5;
        g.travel('throne', 'start');
      });
    };

    map.update = function (g) {
      const p = g.player;
      for (const b of braziers) {
        if (b.lit || p.y > b.y + 34 || p.y < 6 * 16 || p.x < 31 * 16 || p.x > 41 * 16) continue;
        b.lit = true;
        G.Audio.sfx('bossMagic', 0, 0.35);
        FX.burst(b.x, b.y - 16, 12, { col: ['#ecd0ff', '#b872ff'], speed: 50, life: 0.6, glow: true, up: -30 });
      }
    };

    map.onEnemyDeath = function (g, e) {
      if (e.group === 'guardroom' && g.groupAlive('guardroom') === 0 && !g.flags.guardClear) {
        g.flags.guardClear = true;
        g.run(function* () {
          yield 0.8;
          g.focus = { x: guardDoor.x + 8, y: guardDoor.y };
          yield 1.0;
          G.Audio.sfx('door'); g.shake(3);
          FX.burst(guardDoor.x + 8, guardDoor.y - 12, 26, { col: ['#b872ff', '#4c2a84', '#ecd0ff'], speed: 60, life: 0.7, size: 2, glow: true });
          map.remove(guardDoor);
          yield 0.9;
          yield S.guardroomClear;
          g.focus = null;
          g.setObjective('Walk the long hallway to the throne room');
          g.checkpoint();
        });
      }
    };

    /* ---------------- other enemies ---------------- */
    game.spawn('skeleton', 29, 51); game.spawn('skeleton', 42, 52); game.spawn('oknight', 35, 49);
    game.spawn('oknight', 12, 53, { group: 'armory' }); game.spawn('oknight', 18, 56, { group: 'armory' }); game.spawn('wraith', 15, 50, { group: 'armory' });
    game.spawn('wraith', 56, 55); game.spawn('skeleton', 53, 56);

    /* ---------------- story ---------------- */
    Kit.once(map, game, 'castleEnter', 30, 57, 12, 3, function (g) { g.say(S.castleEnter); });
    Kit.once(map, game, 'sawSanctum', 53, 45, 4, 3, function (g) { g.say(S.sanctum); });
    Kit.once(map, game, 'sawGuardroom', 34, 40, 4, 3, function (g) { g.say(S.guardroom, function () { g.setObjective('Defeat the throne guard'); }); });
    Kit.once(map, game, 'hall1', 32, 21, 8, 2, function (g) { g.say(S.hallway); });
    Kit.once(map, game, 'hall2', 32, 13, 8, 2, function (g) { g.say(S.hallway2); });

    map.point('start', 35, 61);
    map.points.start.x += 8;
    map.point('sanctum', 55, 46);
    map.point('guard', 35, 44);
    map.point('hallway', 35, 26);
    return map;
  };
})();
