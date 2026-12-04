/* ==========================================================================
   maps/jungle.js — AREA I: THE FORGOTTEN JUNGLE
     1. Fallen trees   — the road is blocked; a hunter's trail loops north
     2. Goblin camp    — clear the war-camp to unbar its gate
     3. Broken bridge  — gather three planks and mend it
     4. Ancient ruins  — wake the rune stones in the right order
     5. Jungle Guardian — defeat it to open the castle road
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, T = G.T, FX = G.FX, Kit = G.MapKit, UI = G.UI, S = G.Story;

  G.Maps.jungle = function (game) {
    const F = game.flags;
    const map = new G.GameMap('jungle', 'The Forgotten Jungle', 112, 84, 'jungle');
    map.sub = 'AREA I';
    map.ambient = '#9fb09a';
    map.fog = { color: '#d4ecd8', alpha: 0.13, alpha2: 0.09, color2: '#bfe0d0', sx: 5, sy: 1.5, seed: 2 };
    map.particles = 'jungle';
    map.music = 'jungle'; map.musicMix = 1;

    const GR = T.GRASS, DI = T.DIRT, WA = T.WATER, ST = T.STONE, FO = T.FOREST, WL = T.WALL;
    const onGrass = (t) => t === GR;
    map.fill(FO);

    /* ---------------- terrain ---------------- */
    // start glade and the old king's road
    map.ellipse(12, 70, 7, 5, GR, null, 0.5);
    const road = [[12, 71], [20, 72], [27, 70], [34, 70], [42, 68], [50, 66], [56, 64]];
    map.brush(road, 2.5, GR, null, 0.8);
    // the choke point where the storm threw trees across the road
    map.rect(29, 65, 5, 10, FO);
    map.rect(29, 68, 5, 5, GR);
    // hunter's trail around the fallen trees, past a pond
    map.ellipse(33, 53.5, 7, 5, GR, null, 0.5);
    map.brush([[26, 68], [25, 62], [28, 57], [33, 56], [39, 57], [41, 62], [40, 67]], 1.5, GR, null, 0.5);
    map.brush([[28, 51], [24, 48], [21, 46]], 1.2, GR);
    map.ellipse(20, 45, 3.2, 2.6, GR, null, 0.3);
    // goblin camp with a straight northern edge and a gated exit
    map.ellipse(64, 63, 9.5, 7, GR, null, 0.4);
    map.rect(52, 50, 26, 6, FO);
    map.rect(64, 50, 2, 6, GR);
    // road north of the camp to the river
    map.brush([[65, 50], [66.5, 48], [72, 47], [78, 49], [82, 50.5]], 1.8, GR, null, 0.5);
    // river banks (west bank trails lead to the planks)
    map.brush([[81, 48], [81.5, 42], [80, 37], [78, 34]], 1.5, GR, null, 0.4);
    map.ellipse(77, 33, 4.2, 3.2, GR, null, 0.3);
    map.brush([[81, 52], [81.5, 58], [80, 64], [79.5, 67]], 1.5, GR, null, 0.4);
    map.ellipse(79.5, 68, 3.6, 2.8, GR, null, 0.3);
    map.rect(80, 48, 12, 6, GR);
    // east bank and the way to the ruins
    map.brush([[89, 50.5], [94, 51], [99, 52], [101, 50.5]], 1.8, GR, null, 0.5);
    // guardian's court and the castle road
    map.rect(100, 23, 2, 3, GR);
    map.ellipse(101, 17, 8.5, 6.5, GR, null, 0.25);
    map.rect(100, 0, 2, 12, GR);

    // water
    map.ellipse(33, 51.5, 3.6, 2, WA, null, 0.3);
    map.brush([[86, -3], [86, 12], [85.5, 26], [87, 36], [85, 44], [85.5, 50], [87, 58], [86, 68], [87, 86]], 1.7, WA, null, 0.8);
    map.rect(84, 46, 4, 10, WA);
    map.rect(81, 49, 3, 4, GR);
    map.rect(88, 49, 3, 4, GR);

    // dirt
    map.brush(road, 1.0, DI, onGrass, 0.5);
    map.rect(29, 69, 5, 3, DI);
    map.ellipse(64, 63, 5.5, 3.6, DI, onGrass, 0.5);
    map.rect(64, 50, 2, 9, DI);
    map.brush([[65, 50], [66.5, 48], [72, 47], [78, 49], [83, 50.5]], 0.9, DI, onGrass, 0.4);
    map.rect(80, 50, 4, 2, DI);
    map.rect(88, 50, 3, 2, DI);
    map.brush([[90, 50.5], [94, 51], [99, 52], [101, 50.5]], 0.9, DI, onGrass, 0.4);
    map.rect(100, 0, 2, 11, DI);
    map.ellipse(12, 70, 3, 1.6, DI, onGrass, 0.4);

    // ancient ruins
    map.rect(92, 33, 19, 17, WL);
    map.rect(93, 35, 17, 13, ST);
    map.rect(100, 48, 3, 2, ST);   // south entrance
    map.rect(100, 33, 2, 2, ST);   // sealed north door
    map.rect(92, 39, 1, 3, FO);    // the jungle has broken through the west wall
    map.rect(110, 43, 1, 2, FO);
    // passage and antechamber behind the door
    map.rect(100, 31, 2, 2, ST);
    map.rect(97, 26, 8, 5, ST);
    map.ellipse(101, 17, 5, 3.6, ST, null, 0.25);

    // bridge deck (the two middle tiles are the gap)
    const bridgeGap = [[85, 50], [86, 50], [85, 51], [86, 51]];
    [[84, 50], [84, 51], [87, 50], [87, 51]].forEach((p) => { map.pass[p[1] * map.w + p[0]] = 1; });
    if (F.bridge) bridgeGap.forEach((p) => { map.pass[p[1] * map.w + p[0]] = 1; });

    /* ---------------- vegetation ---------------- */
    Kit.forest(map, {
      seed: 7, density: 0.62,
      trees: ['tree0', 'tree1', 'tree2', 'tree3'], dark: ['treeD0', 'treeD1', 'treeD2', 'treeD3'], big: ['treeB0', 'treeB1', 'treeBD0', 'treeBD1'],
      under: ['bush0', 'bush1', 'bush2', 'bush0'], low: ['fern0', 'fern1'],
      skip: (x, y) => (y === 55 && x >= 61 && x <= 68),
    });

    /* ---------------- props ---------------- */
    const add = (t, x, y, o) => map.add(t, x, y, o);
    // start glade
    add('campfire', 10, 68);
    add('stump', 8, 68);
    Kit.reader(map, 'sign', 16, 69, S.sign);
    add('rock0', 6, 72); add('rock1', 17, 73); add('stonehead', 19, 69);
    add('pillarB', 23, 73); add('rock2', 36, 72); add('pillarB', 45, 65); add('rock1', 51, 68);

    // 1. fallen trees
    const log = G.Props.makeLog(5);
    add(log, 31, 72); add(log, 33, 72);
    add('rock2', 32, 68); add('bush1', 32, 72);

    // pond
    [[32, 51], [34, 52], [31, 52]].forEach((p, i) => map.addPx('lily', p[0] * 16 + 6 + i * 3, p[1] * 16 + 10));
    add('reeds', 29, 51, { solid: false }); add('reeds', 37, 52, { solid: false }); add('reeds', 30, 53, { solid: false });
    add('rock0', 37, 50); add('mushroom', 27, 55); add('mushroom', 38, 55);
    Kit.chest(map, game, 'chest', 20, 44, 'chestGlade', { potions: 2 });
    add('mushroomP', 18, 45); add('mushroomP', 22, 44); add('stonehead', 18, 44);

    // 2. goblin camp
    add('palisade', 61, 55); add('palisade', 62, 55); add('palisade', 63, 55);
    add('palisade', 66, 55); add('palisade', 67, 55); add('palisade', 68, 55);
    add('totem', 62, 56); add('totem', 67, 56);
    add('tent', 58, 60); add('tent', 69, 60); add('tent', 57, 66);
    add('campfire', 64, 63);
    add('crate', 70, 66); add('crate', 71, 66); add('barrel', 71, 65); add('barrel', 60, 68); add('crate', 67, 68);
    Kit.chest(map, game, 'chest', 71, 62, 'chestCamp', { potions: 1 });
    let campGate = null;
    if (!F.campClear) campGate = add('campgate', 64, 55);

    // 3. the bridge
    G.Props.makeBridge(6, 2, 4);
    const bridge = map.addPx('bridge', 83 * 16, 52 * 16, { frame: F.bridge ? 1 : 0, ix: 40, iy: -8, reach: 30, ph: 40 });
    add('barrel', 81, 48); add('crate', 80, 48);
    add('reeds', 83, 53, { solid: false }); add('reeds', 88, 48, { solid: false }); add('reeds', 83, 46, { solid: false }); add('reeds', 88, 55, { solid: false });
    add('crate', 81, 69); add('crate', 82, 68); add('campfireOut', 79, 67);
    add('rock0', 74, 32); add('stump', 79, 31); add('mushroom', 76, 35);

    // 4. ruins
    add('pillar', 95, 37); add('pillar', 107, 37); add('pillar', 95, 45); add('pillarB', 107, 45);
    add('pillarB', 98, 46); add('pillar', 104, 46);
    add('stonehead', 94, 36); add('stonehead', 108, 36);
    add('rock1', 108, 47); add('bush0', 93, 40); add('bush2', 109, 44); add('rock0', 94, 47);
    const runes = {
      moon: add('rune_moon', 96, 40), star: add('rune_star', 106, 40), sun: add('rune_sun', 101, 38),
    };
    Kit.reader(map, 'tablet', 101, 44, S.tablet, 'Read tablet');
    let door = null;
    if (!F.ruinsOpen) door = add('stonedoor', 100, 34);
    else for (const k in runes) runes[k].frame = 1;
    Kit.reader(map, 'tablet', 98, 27, S.mural, 'Read mural');
    Kit.chest(map, game, 'chest', 103, 27, 'chestRuins', { potions: 2 });
    add('pillarB', 97, 30); add('pillar', 104, 30);

    // 5. guardian's court
    add('pillar', 95, 15); add('pillar', 107, 15); add('pillarB', 96, 21); add('pillar', 106, 21);
    add('stonehead', 97, 12); add('stonehead', 105, 12);
    const vinesS = [add('vines', 100, 24, { hidden: true, solid: false }), add('vines', 101, 24, { hidden: true, solid: false })];
    const vinesN = F.guardianDead ? [] : [add('vines', 100, 10), add('vines', 101, 10)];

    Kit.scatter(map, { seed: 31, on: [GR], rate: 0.075, types: ['fern0', 'fern1', 'tallgrass', 'tallgrass', 'mushroom', 'pebbles', 'tallgrass'] });

    /* ---------------- light ---------------- */
    const sun = (x, y, r) => map.light(x * 16, y * 16, r, '#4c4a2c');
    sun(12, 70, 130); sun(33, 53, 120); sun(20, 45, 70); sun(64, 62, 150); sun(79, 33, 80); sun(79, 68, 80);
    sun(86, 50, 110); sun(101, 41, 150); sun(101, 28, 80); sun(101, 17, 150);
    for (let i = 0; i < road.length - 1; i++) sun((road[i][0] + road[i + 1][0]) / 2, (road[i][1] + road[i + 1][1]) / 2, 90);
    sun(72, 47, 90); sun(95, 51, 90); sun(101, 5, 90);

    /* ---------------- enemies ---------------- */
    game.spawn('slime', 23, 71); game.spawn('slime', 38, 69); game.spawn('goblin', 47, 66);
    game.spawn('slime', 30, 55); game.spawn('slime', 36, 55); game.spawn('slime', 33, 57);
    if (!F.campClear) {
      const c = { group: 'camp' };
      game.spawn('goblin', 61, 62, c); game.spawn('goblin', 67, 66, c); game.spawn('goblinSpear', 65, 60, c);
      game.spawn('goblinSling', 69, 64, c); game.spawn('goblinSling', 59, 65, c);
    }
    game.spawn('slime', 78, 34); game.spawn('slime', 75, 33); game.spawn('slime', 79, 31);
    game.spawn('goblin', 80, 67, { group: 'stragglers' }); game.spawn('goblinSling', 77, 68, { group: 'stragglers' });
    game.spawn('goblinSpear', 95, 51); game.spawn('goblin', 97, 52);

    /* ---------------- planks ---------------- */
    const plankObjective = (g) => g.setObjective('Find planks to mend the bridge (' + g.inv.planks + '/3)');
    [['plankA', 82, 48], ['plankB', 76, 32], ['plankC', 78, 69]].forEach(function (p) {
      if (F[p[0]] || F.bridge) return;
      game.addPickup('plank', p[1], p[2], {
        onCollect: function (g) {
          g.flags[p[0]] = true;
          g.inv.planks++;
          UI.toast('Ironwood plank  ' + g.inv.planks + '/3', '#ffe36e');
          if (g.inv.planks === 1 && !g.flags.plankTalk) { g.flags.plankTalk = true; g.say(S.plankFirst); }
          if (g.inv.planks >= 3) g.setObjective('Return to the bridge and repair it');
          else plankObjective(g);
          g.checkpoint(true);
        },
      });
    });
    if (!F.bridge) {
      bridge.prompt = (g) => (g.inv.planks >= 3 ? 'Repair bridge' : 'Examine bridge');
      bridge.interact = function (g) {
        if (g.inv.planks < 3) { g.say(g.flags.sawBridge ? S.bridgeNeed : S.bridge); g.flags.sawBridge = true; plankObjective(g); return; }
        g.inv.planks = 0;
        g.flags.bridge = true;
        bridge.frame = 1; bridge.interact = null;
        bridgeGap.forEach((p) => { map.pass[p[1] * map.w + p[0]] = 1; });
        G.Audio.sfx('door', 0, 0.5); G.Audio.sfx('puzzleOk');
        FX.burst(85 * 16 + 16, 51 * 16, 30, { col: ['#d6a268', '#c08a55', '#ffffff'], speed: 60, life: 0.7, size: 2, rad: 24, up: -20 });
        g.shake(3);
        g.say(S.bridgeFixed);
        g.setObjective('Cross the river and explore the ruins');
        g.checkpoint();
      };
    }

    /* ---------------- rune puzzle ---------------- */
    const ORDER = ['moon', 'star', 'sun'];
    let step = 0;
    ORDER.forEach(function (name) {
      const o = runes[name];
      if (F.ruinsOpen) return;
      o.prompt = 'Touch the ' + name + ' rune';
      o.interact = function (g) {
        if (o.frame === 1) return;
        if (ORDER[step] === name) {
          o.frame = 1; step++;
          G.Audio.sfx('puzzle', 0, 1);
          FX.burst(o.x, o.y - 14, 14, { col: ['#8ff7e2', '#33b9a6', '#ffffff'], speed: 45, life: 0.7, glow: true, up: -25 });
          if (step === 3) openRuins(g);
        } else {
          G.Audio.sfx('error');
          g.shake(2);
          for (const k in runes) {
            if (runes[k].frame === 1) FX.burst(runes[k].x, runes[k].y - 14, 10, { col: ['#62677a', '#8a8fa0'], speed: 40, life: 0.5 });
            runes[k].frame = 0;
          }
          step = 0;
          if (!g.flags.runeTalk) { g.flags.runeTalk = true; g.say(S.runeWrong); }
          else UI.toast('The runes fade...', '#c9cdd6');
        }
      };
    });
    function openRuins(g) {
      for (const k in runes) runes[k].interact = null;
      g.flags.ruinsOpen = true;
      g.run(function* () {
        yield 0.5;
        g.focus = { x: door.x + 8, y: door.y - 10 };
        G.Audio.sfx('puzzleOk');
        yield 0.9;
        G.Audio.sfx('door'); g.shake(4);
        for (let i = 0; i < 16; i++) { door.oy = -i * 2; yield 0.05; }
        Kit.breakProp(map, door, ['#989eaa', '#646a79', '#4b7a31']);
        yield 0.5;
        yield S.runeOpen;
        g.focus = null;
        g.setObjective('Enter the passage beyond the ruins');
        g.checkpoint();
      });
    }

    /* ---------------- the guardian ---------------- */
    let guardian = null;
    if (!F.guardianDead) {
      guardian = new G.Guardian(1616, 15 * 16 + 10);
      game.enemies.push(guardian);
      map.trigger(92, 10, 18, 12, function (g) {
        g.run(function* () {
          vinesS.forEach((v) => { v.hidden = false; map.setSolid(v, true); FX.burst(v.x, v.y - 10, 10, { col: ['#226333', '#33853b'], speed: 40, life: 0.5 }); });
          G.Audio.sfx('rumble');
          g.focus = { x: guardian.x, y: guardian.y - 4 };
          yield 0.9;
          yield S.guardianWake;
          guardian.wake(g);
          g.boss = guardian; g.bossLag = guardian.hp;
          yield 1.7;
          g.focus = null;
          g.setObjective('Defeat the Jungle Guardian');
        });
      });
    } else if (!F.relic) dropRelic(1616, 17 * 16);

    function dropRelic(x, y) {
      game.pickups.push(new G.Pickup('relic', x, y, {
        onCollect: function (g) {
          g.flags.relic = true; g.inv.relic = true;
          g.player.maxHp = 125; g.player.hp = 125;
          G.Audio.sfx('puzzleOk');
          UI.toast('Guardian\'s Heartstone: +25 maximum health', '#8ff7e2');
          g.say(S.relic);
          g.checkpoint(true);
        },
      }));
    }

    map.onEnemyDeath = function (g, e) {
      if (e.group === 'camp' && g.groupAlive('camp') === 0 && !g.flags.campClear) {
        g.flags.campClear = true;
        g.run(function* () {
          yield 0.7;
          g.focus = { x: campGate.x + 8, y: campGate.y - 6 };
          yield 0.8;
          G.Audio.sfx('door'); g.shake(3);
          Kit.breakProp(map, campGate);
          yield 0.9;
          yield S.campClear;
          g.focus = null;
          g.setObjective('Take the north gate and follow the road to the river');
          g.checkpoint();
        });
      }
      if (e.type === 'guardian') {
        g.flags.guardianDead = true;
        g.run(function* () {
          yield 1.4;
          yield S.guardianDead;
          G.Audio.sfx('door', 0, 0.6);
          vinesS.concat(vinesN).forEach((v) => Kit.breakProp(map, v, ['#226333', '#33853b', '#17462b']));
          dropRelic(e.x, e.y - 2);
          g.setObjective('Take the north road to the castle');
          g.checkpoint();
        });
      }
    };

    /* ---------------- story triggers ---------------- */
    Kit.once(map, game, 'sawLogs', 26, 66, 3, 8, function (g) { g.say(S.fallen); g.setObjective('Find a way around the fallen trees'); });
    Kit.once(map, game, 'sawTrail', 24, 59, 4, 3, function (g) { g.say(S.detour); });
    Kit.once(map, game, 'pastLogs', 37, 64, 6, 8, function (g) { g.setObjective('Follow the road east'); });
    Kit.once(map, game, 'sawCamp', 53, 60, 3, 8, function (g) { g.say(S.camp); g.setObjective('Clear out the goblin war-camp'); });
    Kit.once(map, game, 'sawBridge', 80, 48, 4, 5, function (g) { g.say(S.bridge); plankObjective(g); });
    Kit.once(map, game, 'sawRuins', 99, 44, 5, 4, function (g) { g.say(S.ruins); g.setObjective('Wake the rune stones to open the sealed door'); });
    map.trigger(100, 0, 2, 2, function (g) { g.travel('gate', 'start', (gg) => gg.setObjective('Approach the castle gate')); });

    map.point('start', 9, 71);
    map.point('camp', 55, 64);
    map.point('bridge', 81, 50);
    map.point('ruins', 101, 46);
    map.point('arena', 100, 25);
    map.point('exit', 100, 6);

    /* opening cutscene */
    map.intro = function (g) {
      g.player.x = 6 * 16 + 8; g.player.dir = 'right';
      g.snapCamera();
      g.run(function* () {
        yield 0.4;
        yield S.intro.slice(0, 3);
        g.fadeTo(0);
        g.auto = { x: 9 * 16 + 8, y: 71 * 16 + 12, dir: 'right', speed: 44 };
        yield () => !g.auto;
        yield 0.4;
        yield S.intro.slice(3);
        UI.banner('THE FORGOTTEN JUNGLE', 'AREA I');
        g.setObjective('Follow the old road east');
        UI.toast('WASD / Arrows: move    Space / Click: attack    Shift: roll');
        g.checkpoint(true);
      });
    };
    return map;
  };
})();
