/* ==========================================================================
   enemies.js — regular enemies and their AI.
     slime        hops, hurts on contact
     goblin       chases, winds up a club swing
     goblinSpear  keeps its distance, then a telegraphed lunge
     goblinSling  ranged; backs away and hurls rocks
     skeleton     fast zig-zag swordsman
     guard        slow, heavy, telegraphed cleave (cursed castle guard)
     oknight      obsidian knight: faster guard with a two-hit combo
     wraith       floats, casts homing orbs, blinks away when struck
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art, FX = G.FX, S = G.Sprites;

  /* ---------- shared steering helpers ---------- */
  function rel(e, g) {
    const p = g.player, dx = p.x - e.x, dy = p.y - e.y;
    return { dx: dx, dy: dy, d: Math.hypot(dx, dy) };
  }
  function step(e, dx, dy, spd, dt, map) {
    const l = Math.hypot(dx, dy) || 1;
    const mx = (dx / l) * spd * dt, my = (dy / l) * spd * dt;
    const ox = e.x, oy = e.y;
    map.move(e, mx, my, 5, 4);
    e.moving = true;
    if (Math.abs(dx) > 3) e.face = dx > 0 ? 1 : -1;
    // slide around obstacles when blocked
    if (Math.hypot(e.x - ox, e.y - oy) < Math.abs(spd * dt) * 0.35) {
      e.stuck = (e.stuck || 0) + dt;
      if (e.stuck > 0.15) {
        e.side = e.side || (Math.random() < 0.5 ? 1 : -1);
        map.move(e, -my * e.side * 1.3, mx * e.side * 1.3, 5, 4);
        if (e.stuck > 1.1) { e.stuck = 0; e.side = -e.side; }
      }
    } else e.stuck = 0;
  }
  function aware(e, g, q) {
    const p = g.player;
    if (p.dead) { e.alert = false; return false; }
    if (!e.alert && q.d < e.d.sight) {
      e.alert = true;
      FX.text(e.x, e.y - 22, '!', '#ffe36e');
      for (const o of g.enemies) if (o !== e && !o.alert && o.group === e.group && Math.hypot(o.x - e.x, o.y - e.y) < 90) { o.alert = true; }
    }
    if (e.alert && !e.group && q.d > 190 && Math.hypot(e.x - e.hx, e.y - e.hy) > 150) e.alert = false;
    return e.alert;
  }
  function wander(e, dt, g) {
    e.wt = (e.wt || 0) - dt;
    if (e.wt <= 0) {
      e.wt = 1.5 + Math.random() * 2.5;
      if (Math.random() < 0.6) { e.wx = e.hx + (Math.random() - 0.5) * 50; e.wy = e.hy + (Math.random() - 0.5) * 40; }
      else e.wx = null;
    }
    if (e.wx != null && Math.hypot(e.wx - e.x, e.wy - e.y) > 4) step(e, e.wx - e.x, e.wy - e.y, e.d.spd * 0.4, dt, g.map);
  }
  function separate(e, g, dt) {
    for (const o of g.enemies) {
      if (o === e || o.dead || o.isBoss) continue;
      const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy);
      if (d < 11 && d > 0.01) g.map.move(e, (dx / d) * 30 * dt, (dy / d) * 30 * dt, 5, 4);
    }
  }

  /* ---------- AI routines ---------- */
  function aiSlime(e, dt, g) {
    const q = rel(e, g), al = aware(e, g, q);
    e.hitCd = Math.max(0, (e.hitCd || 0) - dt);
    e.t -= dt;
    if (e.state === 'jump') {
      g.map.move(e, e.jx * dt, e.jy * dt, 5, 4);
      e.z = Math.sin(Math.max(0, e.t / 0.34) * Math.PI) * 6;
      if (e.t <= 0) { e.state = 'rest'; e.t = al ? 0.45 + Math.random() * 0.3 : 1 + Math.random() * 1.5; e.z = 0; }
    } else if (e.t <= 0) {
      let tx, ty;
      if (al) { tx = q.dx; ty = q.dy; }
      else { tx = e.hx + (Math.random() - 0.5) * 50 - e.x; ty = e.hy + (Math.random() - 0.5) * 40 - e.y; }
      const l = Math.hypot(tx, ty) || 1, sp = al ? 92 : 50;
      e.jx = (tx / l) * sp; e.jy = (ty / l) * sp;
      e.state = 'jump'; e.t = 0.34;
    }
    if (q.d < 11 && e.hitCd <= 0 && !g.player.dead) { if (g.player.hurt(e.d.dmg, e.x, e.y, g)) e.hitCd = 0.9; }
  }

  function aiMelee(e, dt, g) {
    const q = rel(e, g), p = g.player, d = e.d;
    switch (e.state) {
      case 'idle':
        if (aware(e, g, q)) e.state = 'chase'; else wander(e, dt, g);
        break;
      case 'chase': {
        if (!aware(e, g, q)) { e.state = 'idle'; break; }
        e.cd -= dt;
        if (q.d > d.range) {
          let dx = q.dx, dy = q.dy;
          if (d.zigzag) { const s = Math.sin(e.anim * 5 + e.seed) * 0.8; dx += (-q.dy / q.d) * s * q.d; dy += (q.dx / q.d) * s * q.d; }
          step(e, dx, dy, d.spd, dt, g.map);
        } else if (e.cd <= 0) {
          e.state = 'windup'; e.t = d.windup; e.aim = Math.atan2(q.dy, q.dx); e.face = q.dx >= 0 ? 1 : -1;
        }
        break;
      }
      case 'windup':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'strike'; e.t = 0.14; e.struck = false; G.Audio.sfx('swing', 0, 0.5); }
        break;
      case 'strike':
        e.t -= dt;
        g.map.move(e, Math.cos(e.aim) * 75 * dt, Math.sin(e.aim) * 75 * dt, 5, 4);
        if (!e.struck && q.d < d.range + 9 && Math.abs(G.angDiff(Math.atan2(q.dy, q.dx), e.aim)) < 1.25) { e.struck = true; p.hurt(d.dmg, e.x, e.y, g); }
        if (e.t <= 0) { e.state = 'recover'; e.t = d.recover || 0.6; }
        break;
      case 'recover':
        e.t -= dt;
        if (d.hopBack && e.t > (d.recover || 0.6) - 0.2) g.map.move(e, -Math.cos(e.aim) * 90 * dt, -Math.sin(e.aim) * 90 * dt, 5, 4);
        if (e.t <= 0) { e.state = 'chase'; e.cd = 0.25 + Math.random() * 0.45; }
        break;
    }
  }

  function aiSpear(e, dt, g) {
    const q = rel(e, g), p = g.player, d = e.d;
    switch (e.state) {
      case 'idle':
        if (aware(e, g, q)) e.state = 'chase'; else wander(e, dt, g);
        break;
      case 'chase': {
        if (!aware(e, g, q)) { e.state = 'idle'; break; }
        e.cd -= dt;
        if (q.d > 66) step(e, q.dx, q.dy, d.spd, dt, g.map);
        else if (q.d < 38) step(e, -q.dx, -q.dy, d.spd * 0.8, dt, g.map);
        else step(e, -q.dy * (e.seed > 3 ? 1 : -1), q.dx * (e.seed > 3 ? 1 : -1), d.spd * 0.5, dt, g.map);
        e.face = q.dx >= 0 ? 1 : -1;
        if (e.cd <= 0 && q.d < 80) {
          e.state = 'aim'; e.t = 0.62; e.aim = Math.atan2(q.dy - 4, q.dx);
          g.addTelegraph({ kind: 'rect', x: e.x, y: e.y - 4, ang: e.aim, len: 86, wid: 12, dur: 0.62, color: [255, 96, 80], owner: e });
        }
        break;
      }
      case 'aim':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'dash'; e.t = 0.3; e.struck = false; G.Audio.sfx('swing', 0, 0.7); }
        break;
      case 'dash':
        e.t -= dt;
        g.map.move(e, Math.cos(e.aim) * 285 * dt, Math.sin(e.aim) * 285 * dt, 5, 4);
        if (!e.struck && q.d < 13) { e.struck = true; p.hurt(d.dmg, e.x, e.y, g); }
        if (Math.random() < dt * 40) FX.spawn({ x: e.x, y: e.y - 2, life: 0.25, col: '#c9cdd6' });
        if (e.t <= 0) { e.state = 'recover'; e.t = 0.95; }
        break;
      case 'recover':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'chase'; e.cd = 0.8 + Math.random() * 0.8; }
        break;
    }
  }

  function aiRanged(e, dt, g) {
    const q = rel(e, g), p = g.player, d = e.d;
    switch (e.state) {
      case 'idle':
        if (aware(e, g, q)) e.state = 'chase'; else wander(e, dt, g);
        break;
      case 'chase': {
        if (!aware(e, g, q)) { e.state = 'idle'; break; }
        e.cd -= dt;
        if (q.d < 54) step(e, -q.dx, -q.dy, d.spd, dt, g.map);
        else if (q.d > 104) step(e, q.dx, q.dy, d.spd, dt, g.map);
        else step(e, -q.dy * (e.seed > 3 ? 1 : -1), q.dx * (e.seed > 3 ? 1 : -1), d.spd * 0.45, dt, g.map);
        e.face = q.dx >= 0 ? 1 : -1;
        if (e.cd <= 0 && q.d < 150) { e.state = 'windup'; e.t = 0.5; }
        break;
      }
      case 'windup':
        e.t -= dt;
        e.face = q.dx >= 0 ? 1 : -1;
        if (e.t <= 0) {
          const a = Math.atan2(p.y - 7 - (e.y - 9), p.x - e.x);
          g.projectiles.push(new G.Projectile({ x: e.x, y: e.y - 9, vx: Math.cos(a) * 118, vy: Math.sin(a) * 118, dmg: d.dmg, kind: 'rock', r: 3 }));
          G.Audio.sfx('swing', 0, 0.45);
          e.state = 'recover'; e.t = 0.35;
        }
        break;
      case 'recover':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'chase'; e.cd = 1.3 + Math.random() * 0.9; }
        break;
    }
  }

  function aiHeavy(e, dt, g) {
    const q = rel(e, g), p = g.player, d = e.d;
    switch (e.state) {
      case 'idle':
        if (aware(e, g, q)) e.state = 'chase'; else wander(e, dt, g);
        break;
      case 'chase': {
        if (!aware(e, g, q)) { e.state = 'idle'; break; }
        e.cd -= dt;
        if (q.d > 24) step(e, q.dx, q.dy, d.spd, dt, g.map);
        if (e.cd <= 0 && q.d < 30) heavyWindup(e, g, q, d.windup);
        break;
      }
      case 'windup':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'strike'; e.t = 0.16; }
        break;
      case 'strike':
        e.t -= dt;
        if (e.t <= 0) {
          if (d.combo && !e.second && !p.dead) { e.second = true; heavyWindup(e, g, rel(e, g), d.windup * 0.62); }
          else { e.second = false; e.state = 'recover'; e.t = d.recover; }
        }
        break;
      case 'recover':
        e.t -= dt;
        if (e.t <= 0) { e.state = 'chase'; e.cd = 0.5 + Math.random() * 0.5; }
        break;
    }
  }
  function heavyWindup(e, g, q, dur) {
    const d = e.d;
    e.state = 'windup'; e.t = dur; e.aim = Math.atan2(q.dy, q.dx); e.face = q.dx >= 0 ? 1 : -1;
    g.addTelegraph({
      kind: 'sector', x: e.x, y: e.y - 4, r: 36, ang: e.aim, half: 1.05, dur: dur, owner: e,
      color: d.purple ? [190, 110, 255] : [255, 96, 80],
      fire: function (t) {
        G.Audio.sfx('bossSwing', 0, 0.5);
        g.shake(1.5);
        if (FX.shapeHit(t, g.player.x, g.player.y - 4)) g.player.hurt(d.dmg, e.x, e.y, g);
      },
    });
  }

  function aiWraith(e, dt, g) {
    const q = rel(e, g), p = g.player, d = e.d;
    e.z = -5 + Math.sin(e.anim * 3) * 2;
    switch (e.state) {
      case 'idle':
        if (aware(e, g, q)) e.state = 'chase'; else wander(e, dt, g);
        break;
      case 'chase': {
        if (!aware(e, g, q)) { e.state = 'idle'; break; }
        e.cd -= dt;
        if (q.d > 92) step(e, q.dx, q.dy, d.spd, dt, g.map);
        else if (q.d < 58) step(e, -q.dx, -q.dy, d.spd, dt, g.map);
        else step(e, -q.dy * (e.seed > 3 ? 1 : -1), q.dx * (e.seed > 3 ? 1 : -1), d.spd * 0.6, dt, g.map);
        e.face = q.dx >= 0 ? 1 : -1;
        if (e.cd <= 0 && q.d < 150) { e.state = 'cast'; e.t = 0.75; }
        break;
      }
      case 'cast':
        e.t -= dt;
        if (Math.random() < dt * 30) {
          const a = Math.random() * 6.28;
          FX.spawn({ x: e.x + Math.cos(a) * 12, y: e.y - 10 + Math.sin(a) * 12, vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 30, life: 0.35, col: '#ecd0ff', glow: true, drag: 0 });
        }
        if (e.t <= 0) {
          const a = Math.atan2(p.y - 7 - (e.y - 10), p.x - e.x);
          g.projectiles.push(new G.Projectile({ x: e.x, y: e.y - 10, vx: Math.cos(a) * 72, vy: Math.sin(a) * 72, dmg: d.dmg, kind: 'orb', r: 4, homing: 1.1, life: 3.6 }));
          G.Audio.sfx('orb');
          e.state = 'chase'; e.cd = 2.2 + Math.random() * 0.8;
        }
        break;
      case 'blink':
        e.t -= dt;
        e.fade = Math.max(0, e.t / 0.25);
        if (e.t <= 0) {
          for (let i = 0; i < 14; i++) {
            const a = Math.random() * 6.28, r = 60 + Math.random() * 34;
            const nx = p.x + Math.cos(a) * r, ny = p.y + Math.sin(a) * r;
            if (g.map.boxFree(nx, ny - 4, 6, 5)) { e.x = nx; e.y = ny; break; }
          }
          FX.burst(e.x, e.y - 10, 10, { col: ['#b872ff', '#7d42c8'], speed: 40, life: 0.4, glow: true });
          e.state = 'appear'; e.t = 0.3;
        }
        break;
      case 'appear':
        e.t -= dt;
        e.fade = 1 - Math.max(0, e.t / 0.3);
        if (e.t <= 0) { e.fade = 1; e.untouchable = false; e.state = 'chase'; e.cd = Math.min(e.cd, 0.7); }
        break;
    }
  }

  /* ---------- type table ---------- */
  const TYPES = {
    slime:       { hp: 20, spd: 50, sight: 84, dmg: 8, ai: aiSlime, frames: S.slime, col: ['#8ff0c0', '#3fc48f', '#1f8a6a'], hitY: 4, name: 'Jungle Slime' },
    goblin:      { hp: 30, spd: 46, sight: 104, dmg: 9, ai: aiMelee, frames: S.goblin, weapon: 'club', range: 21, windup: 0.4, recover: 0.6, col: ['#9fd155', '#6fa63c', '#e5493f'] },
    goblinSpear: { hp: 34, spd: 42, sight: 110, dmg: 12, ai: aiSpear, frames: S.goblinSpear, weapon: 'spear', col: ['#9fd155', '#6fa63c', '#e5493f'] },
    goblinSling: { hp: 22, spd: 44, sight: 124, dmg: 8, ai: aiRanged, frames: S.goblinSling, col: ['#9fd155', '#6fa63c', '#e5493f'] },
    skeleton:    { hp: 28, spd: 58, sight: 112, dmg: 10, ai: aiMelee, frames: S.skeleton, weapon: 'rusty', range: 20, windup: 0.3, recover: 0.7, zigzag: true, hopBack: true, col: ['#f3eedc', '#cfc6a8', '#958b73'] },
    guard:       { hp: 60, spd: 30, sight: 100, dmg: 18, ai: aiHeavy, frames: S.guard, weapon: 'great', windup: 0.75, recover: 1.0, kb: 0.35, col: ['#5a6074', '#363a4b', '#b872ff'] },
    oknight:     { hp: 72, spd: 38, sight: 120, dmg: 18, ai: aiHeavy, frames: S.oknight, weapon: 'dark', windup: 0.7, recover: 1.0, kb: 0.3, combo: true, purple: true, col: ['#7d42c8', '#3a2466', '#ecd0ff'], light: { r: 28, color: '#4a2e7a' } },
    wraith:      { hp: 30, spd: 34, sight: 130, dmg: 12, ai: aiWraith, frames: S.wraith, float: true, col: ['#b872ff', '#7d42c8', '#4c2a84'], light: { r: 32, color: '#5a3a9a' } },
  };
  G.ENEMY_TYPES = TYPES;

  class Enemy {
    constructor(type, x, y, o) {
      const d = TYPES[type];
      if (!d) throw new Error('Unknown enemy: ' + type);
      Object.assign(this, {
        type: type, d: d, x: x, y: y, hx: x, hy: y, hp: d.hp, maxHp: d.hp, r: 6, hitY: d.hitY || 7,
        state: type === 'slime' ? 'rest' : 'idle', t: Math.random(), cd: 0.4 + Math.random() * 0.6, face: Math.random() < 0.5 ? 1 : -1,
        flash: 0, kbx: 0, kby: 0, anim: Math.random() * 3, seed: Math.random() * 6.28, dead: false, alert: false,
        z: 0, fade: 1, moving: false, group: null,
      }, o || {});
    }
    update(dt, game) {
      this.flash = Math.max(0, this.flash - dt);
      this.anim += dt;
      this.moving = false;
      if (this.kbx || this.kby) {
        game.map.move(this, this.kbx * dt, this.kby * dt, 5, 4);
        const k = Math.max(0, 1 - dt * 10);
        this.kbx *= k; this.kby *= k;
        if (Math.abs(this.kbx) + Math.abs(this.kby) < 4) this.kbx = this.kby = 0;
      }
      this.d.ai(this, dt, game);
      separate(this, game, dt);
    }
    hurt(dmg, fx, fy, game) {
      if (this.dead || this.untouchable) return;
      this.hp -= dmg;
      this.flash = 0.12;
      this.alert = true;
      const a = Math.atan2(this.y - fy, this.x - fx), kb = (this.d.kb === undefined ? 1 : this.d.kb) * 140;
      this.kbx = Math.cos(a) * kb; this.kby = Math.sin(a) * kb;
      game.hitstop(0.05);
      G.Audio.sfx('hit');
      FX.burst(this.x, this.y - 8, 7, { col: ['#ffffff', this.d.col[0]], speed: 70, life: 0.3 });
      FX.text(this.x, this.y - 22, dmg, '#ffffff');
      if (this.state === 'idle') this.state = 'chase';
      if (this.hp <= 0) return this.die(game);
      if (this.type === 'wraith' && this.state !== 'blink') { this.state = 'blink'; this.t = 0.25; this.untouchable = true; }
      else if (kb > 80 && this.state === 'windup') { this.state = 'recover'; this.t = 0.35; }
    }
    die(game) {
      this.dead = true;
      G.Audio.sfx('enemyDie');
      FX.burst(this.x, this.y - 7, 18, { col: this.d.col, speed: 80, life: 0.55, size: 2, grav: 120 });
      FX.burst(this.x, this.y - 7, 8, { col: ['#ffffff'], speed: 40, life: 0.3 });
      if (Math.random() < 0.3) game.pickups.push(new G.Pickup('heart', this.x, this.y));
      game.onEnemyDeath(this);
    }
    draw(ctx, cx, cy) {
      const d = this.d, x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      let fi = 0;
      if (this.type === 'slime') fi = this.state === 'jump' ? 0 : 1;
      else if (this.type === 'wraith') fi = Math.floor(this.anim * 4) % 2;
      else if (this.moving) fi = [1, 0, 2, 0][Math.floor(this.anim * 8) % 4];
      let img = d.frames[fi];
      if (this.face < 0) img = img._flip || (img._flip = Art.flipH(img));
      FX.shadow(ctx, x, y - 1, d.float ? 4 : 6);
      if (this.fade < 1) ctx.globalAlpha = Math.max(0.05, this.fade);
      const shake = this.state === 'windup' || this.state === 'aim' || this.state === 'cast' ? Math.round(Math.sin(this.anim * 50)) : 0;
      const iy = y - img.height + 1 + Math.round(this.z ? (this.type === 'slime' ? -this.z : this.z) : 0);
      ctx.drawImage(this.flash > 0 ? Art.silhouette(img, '#ffffff') : img, x - (img.width >> 1) + shake, iy);
      if (d.weapon) {
        const W = S.weapons[d.weapon], f = this.face;
        let a = f > 0 ? -1.15 : -1.99, hx = x + f * 6, hy = y - 6;
        if (this.state === 'windup') a = f > 0 ? -2.2 : -0.94;
        else if (this.state === 'strike' || this.state === 'recover') {
          const k = this.state === 'strike' ? 1 - Math.max(0, this.t / 0.15) : 1;
          a = this.aim + f * G.lerp(-1.5, 0.8, k);
          hx = x + Math.round(Math.cos(this.aim) * 5); hy = y - 7 + Math.round(Math.sin(this.aim) * 4);
        } else if (this.state === 'aim' || this.state === 'dash') { a = this.aim; hx = x + Math.round(Math.cos(a) * 3); hy = y - 6 + Math.round(Math.sin(a) * 3); }
        else if (d.weapon === 'spear') a = f > 0 ? -1.35 : -1.79;
        Art.drawWeapon(ctx, W, hx + shake, hy, a);
      }
      ctx.globalAlpha = 1;
      if (this.hp < this.maxHp) {
        const w = 14, bx = x - 7, by = y - img.height - 4 + Math.round(this.z < 0 ? this.z : 0);
        ctx.fillStyle = '#120d1c'; ctx.fillRect(bx - 1, by - 1, w + 2, 4);
        ctx.fillStyle = '#6e1c33'; ctx.fillRect(bx, by, w, 2);
        ctx.fillStyle = '#e5493f'; ctx.fillRect(bx, by, Math.max(1, Math.round((w * this.hp) / this.maxHp)), 2);
      }
    }
  }
  G.Enemy = Enemy;
})();
