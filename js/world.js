/* ==========================================================================
   world.js — GameMap: tile grid, collision, props, lights, triggers, plus
   the small carving toolkit the map files use to sculpt each area.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, T = G.T;

  class GameMap {
    constructor(id, name, w, h, theme) {
      this.id = id; this.name = name; this.w = w; this.h = h; this.theme = theme;
      this.t = new Uint8Array(w * h);     // ground tile types
      this.pass = new Uint8Array(w * h);  // force-walkable (bridges)
      this.block = new Uint8Array(w * h); // solid prop footprint counters
      this.objects = [];
      this.decals = [];
      this.rows = [];
      for (let i = 0; i < h; i++) this.rows.push([]);
      this.lights = [];
      this.triggers = [];
      this.spawns = [];
      this.points = {};
      this.ambient = '#ffffff';
      this.fog = null;
      this.music = 'jungle';
      this.musicMix = 1;
      this.particles = null;
    }

    /* ---------- tiles ---------- */
    inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    get(x, y) { return this.inb(x, y) ? this.t[y * this.w + x] : T.VOID; }
    set(x, y, v) { if (this.inb(x, y)) this.t[y * this.w + x] = v; }
    fill(v) { this.t.fill(v); }
    rect(x, y, w, h, v, cond) {
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) if (this.inb(i, j) && (!cond || cond(this.t[j * this.w + i]))) this.t[j * this.w + i] = v;
    }
    ellipse(cx, cy, rx, ry, v, cond, wob) {
      for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
        for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
          if (!this.inb(x, y)) continue;
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          const d = dx * dx + dy * dy + (wob ? (G.noise(x / 2.5, y / 2.5, 17) - 0.5) * wob : 0);
          if (d <= 1 && (!cond || cond(this.t[y * this.w + x]))) this.t[y * this.w + x] = v;
        }
    }
    /* stroke a polyline (tile coords) with a round brush */
    brush(pts, rad, v, cond, wob) {
      for (let s = 0; s < pts.length - 1; s++) {
        const x0 = pts[s][0], y0 = pts[s][1], x1 = pts[s + 1][0], y1 = pts[s + 1][1];
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
        for (let i = 0; i <= n; i++) {
          const cx = x0 + ((x1 - x0) * i) / n, cy = y0 + ((y1 - y0) * i) / n;
          const r = rad + (wob ? (G.noise(cx / 3, cy / 3, 7) - 0.5) * wob : 0);
          for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
              if (!this.inb(x, y)) continue;
              const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
              if (dx * dx + dy * dy <= r * r && (!cond || cond(this.t[y * this.w + x]))) this.t[y * this.w + x] = v;
            }
        }
      }
    }

    /* ---------- collision ---------- */
    solid(tx, ty) {
      if (!this.inb(tx, ty)) return true;
      const i = ty * this.w + tx;
      if (this.block[i] > 0) return true;
      return G.TILE_SOLID[this.t[i]] === 1 && !this.pass[i];
    }
    solidAt(px, py) { return this.solid(Math.floor(px / 16), Math.floor(py / 16)); }
    /* blocks projectiles (trees and walls, not water or low props) */
    opaqueAt(px, py) {
      const t = this.get(Math.floor(px / 16), Math.floor(py / 16));
      return t === T.FOREST || t === T.WALL || t === T.OWALL || t === T.VOID;
    }
    boxFree(x, y, hw, hh) {
      const x0 = Math.floor((x - hw) / 16), x1 = Math.floor((x + hw - 0.01) / 16);
      const y0 = Math.floor((y - hh) / 16), y1 = Math.floor((y + hh - 0.01) / 16);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solid(tx, ty)) return false;
      return true;
    }
    /* Move a body (x,y = feet centre) with axis-separated collision. */
    move(e, dx, dy, hw, hh) {
      hw = hw || 5; hh = hh || 4;
      const cy = () => e.y - hh;
      let moved = false;
      if (dx) {
        const steps = Math.ceil(Math.abs(dx) / 6);
        for (let i = 0; i < steps; i++) {
          const nx = e.x + dx / steps;
          if (this.boxFree(nx, cy(), hw, hh)) { e.x = nx; moved = true; }
          else {
            // nudge around tile corners so movement feels smooth
            if (!dy) {
              if (this.boxFree(nx, cy() - 5, hw, hh) && this.boxFree(e.x, cy() - 1, hw, hh)) e.y -= Math.min(1, Math.abs(dx));
              else if (this.boxFree(nx, cy() + 5, hw, hh) && this.boxFree(e.x, cy() + 1, hw, hh)) e.y += Math.min(1, Math.abs(dx));
            }
            break;
          }
        }
      }
      if (dy) {
        const steps = Math.ceil(Math.abs(dy) / 6);
        for (let i = 0; i < steps; i++) {
          const ny = e.y + dy / steps;
          if (this.boxFree(e.x, ny - hh, hw, hh)) { e.y = ny; moved = true; }
          else {
            if (!dx) {
              if (this.boxFree(e.x - 5, ny - hh, hw, hh) && this.boxFree(e.x - 1, cy(), hw, hh)) e.x -= Math.min(1, Math.abs(dy));
              else if (this.boxFree(e.x + 5, ny - hh, hw, hh) && this.boxFree(e.x + 1, cy(), hw, hh)) e.x += Math.min(1, Math.abs(dy));
            }
            break;
          }
        }
      }
      return moved;
    }

    /* ---------- props ---------- */
    add(type, tx, ty, props) { return this.addPx(type, tx * 16 + 8, ty * 16 + 16, props); }
    addPx(type, x, y, props) {
      const def = G.Props.defs[type];
      if (!def) throw new Error('Unknown prop: ' + type);
      const o = Object.assign({ type: type, def: def, x: x, y: y, frame: 0, phase: G.hash(x | 0, y | 0, 5) * 6.28 }, props || {});
      o.tx = Math.floor(x / 16);
      o.ty = Math.floor((y - 1) / 16);
      if (def.flat) this.decals.push(o);
      else this.rows[G.clamp(o.ty, 0, this.h - 1)].push(o);
      this.objects.push(o);
      if (def.solid && o.solid !== false) this.setSolid(o, true);
      return o;
    }
    setSolid(o, on) {
      if (!o.def.solid || !!o._solid === on) return;
      o._solid = on;
      for (const s of o.def.solid) {
        const x = o.tx + s[0], y = o.ty + s[1];
        if (this.inb(x, y)) this.block[y * this.w + x] += on ? 1 : -1;
      }
    }
    remove(o) {
      if (o.removed) return;
      this.setSolid(o, false);
      o.removed = true;
      let i = this.objects.indexOf(o);
      if (i >= 0) this.objects.splice(i, 1);
      const list = o.def.flat ? this.decals : this.rows[G.clamp(o.ty, 0, this.h - 1)];
      i = list.indexOf(o);
      if (i >= 0) list.splice(i, 1);
    }

    /* ---------- lights, triggers ---------- */
    light(x, y, r, color, o) {
      const l = Object.assign({ x: x, y: y, r: r, color: color, phase: Math.random() * 6 }, o || {});
      this.lights.push(l);
      return l;
    }
    /* region in tiles; fn(game) runs when the player steps inside */
    trigger(x, y, w, h, fn, o) {
      const t = Object.assign({ x: x * 16, y: y * 16, w: w * 16, h: h * 16, fn: fn, once: true, done: false }, o || {});
      this.triggers.push(t);
      return t;
    }
    point(name, tx, ty) { this.points[name] = { x: tx * 16 + 8, y: ty * 16 + 12 }; }

    /* nearest interactable prop to a position */
    interactable(x, y) {
      let best = null, bs = 0;
      for (const o of this.objects) {
        if (!o.interact || o.hidden) continue;
        const reach = o.reach || 22;
        const d = Math.hypot(o.x + (o.ix || 0) - x, o.y - 8 + (o.iy || 0) - y);
        if (d < reach && (!best || d - reach < bs)) { best = o; bs = d - reach; }
      }
      return best;
    }

    /* flood fill reachability from a tile (used by the self-test) */
    reach(tx, ty) {
      const seen = new Uint8Array(this.w * this.h), q = [[tx, ty]];
      if (this.solid(tx, ty)) return seen;
      seen[ty * this.w + tx] = 1;
      while (q.length) {
        const p = q.pop();
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => {
          const x = p[0] + d[0], y = p[1] + d[1];
          if (!this.inb(x, y) || seen[y * this.w + x] || this.solid(x, y)) return;
          seen[y * this.w + x] = 1;
          q.push([x, y]);
        });
      }
      return seen;
    }
  }
  G.GameMap = GameMap;

  /* ---------- prop drawing ---------- */
  function propFrame(o, time) {
    const d = o.def;
    if (!d.frames) return -1;
    if (d.frameFn) return d.frameFn(o, time);
    if (d.fps) return Math.floor(time * d.fps + o.phase) % d.frames.length;
    return o.frame || 0;
  }
  G.drawProp = function (ctx, o, cx, cy, time) {
    if (o.hidden) return;
    const d = o.def, fi = propFrame(o, time);
    const img = fi < 0 ? d.img : d.frames[fi];
    const x = Math.round(o.x - d.ax - cx);
    const y = Math.round(o.y - d.ay - cy + (d.bob ? Math.sin(time * 1.8 + o.phase) * d.bob : 0) + (o.oy || 0));
    if (d.draw) d.draw(ctx, o, x, y, time, img);
    else ctx.drawImage(img, x, y);
  };
  G.drawPropGlow = function (ctx, o, cx, cy, time) {
    if (o.hidden) return;
    const d = o.def;
    let img = d.glow;
    if (d.glowFrames) img = d.glowFrames[Math.max(0, propFrame(o, time))];
    if (!img) return;
    const x = Math.round(o.x - d.ax - cx);
    const y = Math.round(o.y - d.ay - cy + (d.bob ? Math.sin(time * 1.8 + o.phase) * d.bob : 0) + (o.oy || 0));
    ctx.drawImage(img, x, y);
  };
})();
