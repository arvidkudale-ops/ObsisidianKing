/* ==========================================================================
   maps/kit.js — shared helpers for the map builders: forest planting, ground
   scatter, automatic castle walls, chests, readable objects, one-shot triggers.
   Every map is a function (game) -> GameMap that rebuilds itself from
   game.flags, which is how checkpoints restore the world.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, T = G.T, FX = G.FX;
  G.Maps = {};
  const Kit = (G.MapKit = {});

  const walk = (t) => t !== T.FOREST && t !== T.VOID && t !== T.WALL && t !== T.OWALL;

  /* distance (in tiles, capped) from every tile to the nearest open tile */
  Kit.openDist = function (map, cap) {
    const w = map.w, h = map.h, d = new Uint8Array(w * h).fill(cap);
    let q = [];
    for (let i = 0; i < w * h; i++) if (walk(map.t[i])) { d[i] = 0; q.push(i); }
    for (let step = 1; step < cap && q.length; step++) {
      const nq = [];
      for (const i of q) {
        const x = i % w, y = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            if (d[j] > step) { d[j] = step; nq.push(j); }
          }
      }
      q = nq;
    }
    return d;
  };

  /* Plant every FOREST tile. Tall trees only stand where their canopy will
     not hide walkable ground; the southern rims of clearings get undergrowth. */
  Kit.forest = function (map, o) {
    const w = map.w, h = map.h, seed = o.seed || 1;
    const dist = Kit.openDist(map, 8);
    const F = (x, y) => map.get(x, y) === T.FOREST;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (map.t[y * w + x] !== T.FOREST) continue;
        if (o.skip && o.skip(x, y)) continue;
        const d = dist[y * w + x];
        const r = G.hash(x, y, seed), r2 = G.hash(x, y, seed + 11), r3 = G.hash(x, y, seed + 23);
        const clear = F(x, y - 1) && F(x, y - 2) && F(x - 1, y - 1) && F(x + 1, y - 1) && F(x - 1, y - 2) && F(x + 1, y - 2);
        const px = x * 16 + 8 + Math.round((r2 - 0.5) * 8), py = y * 16 + 16 - Math.round(r3 * 5);
        if (clear) {
          if (d > 6 && r > 0.34) continue;       // deep interior: sparser, never seen up close
          if (r < (o.density || 0.62)) {
            let type;
            if (d >= 3 && r2 < 0.22 && o.big) type = o.big[(r3 * o.big.length) | 0];
            else if (d >= 2 && r3 < 0.5 && o.dark) type = o.dark[(r2 * o.dark.length) | 0];
            else type = o.trees[(r2 * o.trees.length) | 0];
            map.addPx(type, px, py, { solid: false });
          } else if (r < 0.8 && o.under) map.addPx(o.under[(r3 * o.under.length) | 0], px, py, { solid: false });
        } else if (o.under) {
          if (r < 0.5) map.addPx(o.under[(r2 * o.under.length) | 0], px, py - 2, { solid: false });
          else if (r < 0.72 && o.low) map.addPx(o.low[(r3 * o.low.length) | 0], px, py - 3, { solid: false });
        }
      }
  };

  /* sprinkle non-blocking decoration over open ground */
  Kit.scatter = function (map, o) {
    const seed = o.seed || 5;
    for (let y = 1; y < map.h - 1; y++)
      for (let x = 1; x < map.w - 1; x++) {
        const t = map.t[y * map.w + x];
        if (o.on.indexOf(t) < 0 || map.block[y * map.w + x]) continue;
        if (o.skip && o.skip(x, y)) continue;
        const r = G.hash(x, y, seed);
        if (r > o.rate) continue;
        const type = o.types[(G.hash(x, y, seed + 3) * o.types.length) | 0];
        map.addPx(type, x * 16 + 3 + Math.round(G.hash(x, y, seed + 5) * 10), y * 16 + 8 + Math.round(G.hash(x, y, seed + 7) * 8), { solid: false });
      }
  };

  /* Castle interiors: wrap every floor in obsidian walls. North walls are
     three tiles thick so they show a tall face under the wall top. */
  Kit.autoWalls = function (map) {
    const w = map.w, h = map.h, t = map.t;
    const floor = (x, y) => { const v = map.get(x, y); return v !== T.VOID && v !== T.OWALL; };
    const mark = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (t[y * w + x] !== T.VOID) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (floor(x + dx, y + dy)) { near = true; break; }
        if (near) mark.push(y * w + x);
      }
    for (const i of mark) t[i] = T.OWALL;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!floor(x, y) || map.get(x, y - 1) !== T.OWALL) continue;
        for (let k = 2; k <= 3; k++) for (let dx = -1; dx <= 1; dx++) if (map.get(x + dx, y - k) === T.VOID && map.inb(x + dx, y - k)) t[(y - k) * w + x + dx] = T.OWALL;
      }
  };

  /* a treasure chest that remembers being opened */
  Kit.chest = function (map, game, type, tx, ty, flag, loot) {
    const o = map.add(type, tx, ty, { frame: game.flags[flag] ? 1 : 0 });
    if (game.flags[flag]) return o;
    o.prompt = 'Open chest';
    o.interact = function (g) {
      o.frame = 1; o.interact = null;
      g.flags[flag] = true;
      G.Audio.sfx('chest');
      FX.burst(o.x, o.y - 10, 14, { col: ['#ffe36e', '#ffffff'], speed: 50, life: 0.6, up: -30, glow: true });
      if (loot.potions) { g.inv.potions += loot.potions; G.UI.toast('Found ' + loot.potions + ' healing potion' + (loot.potions > 1 ? 's' : ''), '#8ff7a0'); }
      if (loot.fn) loot.fn(g);
      g.checkpoint(true);
    };
    return o;
  };

  /* an object the knight can read / examine */
  Kit.reader = function (map, type, tx, ty, lines, prompt, extra) {
    const o = map.add(type, tx, ty, extra);
    o.prompt = prompt || 'Read';
    o.interact = function (g) { g.say(typeof lines === 'function' ? lines(g) : lines); };
    return o;
  };

  /* a trigger that fires once per playthrough (remembered in flags) */
  Kit.once = function (map, game, flag, x, y, w, h, fn) {
    if (game.flags[flag]) return null;
    return map.trigger(x, y, w, h, function (g) { g.flags[flag] = true; fn(g); });
  };

  /* open a blocking prop with dust and remove it */
  Kit.breakProp = function (map, o, cols) {
    if (!o || o.removed) return;
    FX.burst(o.x + (o.def.w > 20 ? 8 : 0), o.y - 12, 26, { col: cols || ['#9c7848', '#6e5236', '#c9cdd6'], speed: 70, life: 0.7, size: 2, grav: 140, rad: 14 });
    map.remove(o);
  };
})();
