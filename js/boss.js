/* ==========================================================================
   boss.js — the Jungle Guardian (mini-boss) and the Obsidian King.
   Every dangerous attack is announced by a ground telegraph whose fill
   grows until the moment it lands, so fights stay readable and fair.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art, FX = G.FX, S = G.Sprites;

  const TEAL = [120, 255, 200], AMBER = [255, 170, 90], VIOLET = [200, 120, 255], HOT = [255, 110, 200];

  function pushOut(e, game, rad) {
    const p = game.player;
    if (p.dead || e.untouchable) return;
    const dx = p.x - e.x, dy = p.y - (e.y - 2), d = Math.hypot(dx, dy);
    if (d < rad && d > 0.01) game.map.move(p, (dx / d) * (rad - d) * 0.5, (dy / d) * (rad - d) * 0.5, 5, 4);
  }

  /* ====================================================================== */
  /* THE JUNGLE GUARDIAN                                                     */
  /* ====================================================================== */
  class Guardian {
    constructor(x, y) {
      Object.assign(this, {
        type: 'guardian', name: 'JUNGLE GUARDIAN', isBoss: true, x: x, y: y, hp: 240, maxHp: 240, r: 15, hitY: 14,
        state: 'sleep', t: 0, cd: 1.2, flash: 0, dead: false, untouchable: true, anim: 0, rage: false, face: 1, aim: 0,
        light: { r: 56, color: '#2a7a6a', dy: -18 },
      });
    }
    wake(game) {
      if (this.state !== 'sleep') return;
      this.state = 'wake'; this.t = 1.7;
      G.Audio.sfx('rumble');
      game.shake(5);
    }
    update(dt, game) {
      this.flash = Math.max(0, this.flash - dt);
      this.anim += dt;
      const p = game.player, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      this.moving = false;
      switch (this.state) {
        case 'sleep': break;
        case 'wake':
          this.t -= dt;
          if (Math.random() < dt * 30) FX.spawn({ x: this.x + (Math.random() - 0.5) * 30, y: this.y - Math.random() * 28, vy: 30, life: 0.5, col: '#8a8fa0', grav: 100 });
          if (this.t <= 0) { this.state = 'idle'; this.untouchable = false; this.cd = 0.9; G.Audio.sfx('bossRoar'); game.shake(6); }
          break;
        case 'idle':
          if (!this.rage && this.hp <= this.maxHp * 0.5) {
            this.rage = true; this.state = 'roar'; this.t = 1.1;
            G.Audio.sfx('bossRoar'); game.shake(7);
            FX.burst(this.x, this.y - 16, 30, { col: ['#ffe36e', '#f29b30', '#8a8fa0'], speed: 110, life: 0.7, glow: true });
            break;
          }
          this.cd -= dt;
          this.face = dx >= 0 ? 1 : -1;
          if (d > 30 && !p.dead) { game.map.move(this, (dx / d) * (this.rage ? 40 : 28) * dt, (dy / d) * (this.rage ? 40 : 28) * dt, 9, 6); this.moving = true; }
          if (this.cd <= 0 && !p.dead) this.choose(game, d);
          break;
        case 'roar':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'idle'; this.cd = 0.4; }
          break;
        case 'slam_w':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'recover'; this.t = this.rage ? 1.0 : 1.1; }
          break;
        case 'throw_w':
          this.t -= dt;
          if (this.t <= 0) { this.throwRocks(game); this.state = 'recover'; this.t = 0.9; }
          break;
        case 'charge_w':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'charge'; this.t = 0.6; this.struck = false; G.Audio.sfx('bossSwing'); }
          break;
        case 'charge': {
          this.t -= dt;
          const ox = this.x, oy = this.y;
          game.map.move(this, Math.cos(this.aim) * 255 * dt, Math.sin(this.aim) * 255 * dt, 9, 6);
          if (Math.random() < dt * 60) FX.spawn({ x: this.x + (Math.random() - 0.5) * 16, y: this.y, vy: -20, life: 0.4, col: '#9c7848' });
          if (!this.struck && d < 22) { this.struck = true; p.hurt(20, this.x, this.y, game); }
          const blocked = Math.hypot(this.x - ox, this.y - oy) < 255 * dt * 0.4;
          if (this.t <= 0 || blocked) {
            this.state = 'stagger'; this.t = 1.5;
            if (blocked) { game.shake(6); G.Audio.sfx('guardian'); FX.burst(this.x, this.y - 10, 16, { col: ['#8a8fa0', '#62677a'], speed: 80, life: 0.5 }); }
          }
          break;
        }
        case 'stagger':
        case 'recover':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'idle'; this.cd = this.rage ? 0.55 : 1.0; }
          break;
      }
      if (this.state !== 'sleep' && this.state !== 'charge') pushOut(this, game, 17);
    }
    choose(game, d) {
      const r = Math.random();
      if (d < 56) (r < 0.75 ? this.slam : this.throwStart).call(this, game);
      else if (d > 100 && r < 0.55) this.chargeStart(game);
      else if (r < 0.8) this.throwStart(game);
      else this.slam(game);
    }
    slam(game) {
      const self = this, p = game.player, dur = this.rage ? 0.75 : 0.9;
      this.state = 'slam_w'; this.t = dur;
      const hit = function (t) {
        G.Audio.sfx('guardian'); game.shake(6);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * 6.283, rr = t.kind === 'ring' ? t.r : t.r;
          FX.spawn({ x: t.x + Math.cos(a) * rr * 0.9, y: t.y + Math.sin(a) * rr * 0.72, vx: Math.cos(a) * 30, vy: Math.sin(a) * 24 - 20, life: 0.5, col: i % 2 ? '#9c7848' : '#c9cdd6', size: 2, grav: 80 });
        }
        if (FX.shapeHit(t, p.x, p.y - 2)) p.hurt(18, self.x, self.y, game);
      };
      game.addTelegraph({ kind: 'circle', x: this.x, y: this.y - 2, r: 48, dur: dur, color: TEAL, owner: this, fire: hit });
      if (this.rage) game.addTelegraph({ kind: 'ring', x: this.x, y: this.y - 2, r0: 48, r: 96, dur: dur + 0.6, color: AMBER, owner: this, fire: hit });
    }
    throwStart(game) {
      this.state = 'throw_w'; this.t = 0.55;
    }
    throwRocks(game) {
      const p = game.player, self = this, n = this.rage ? 3 : 1;
      const rockImg = G.Props.defs.rock1.img;
      for (let i = 0; i < n; i++) {
        const tx = p.x + (i ? (Math.random() - 0.5) * 90 : 0), ty = p.y - 2 + (i ? (Math.random() - 0.5) * 70 : 0);
        const sx = this.x, sy = this.y - 26;
        game.addTelegraph({
          kind: 'circle', x: tx, y: ty, r: 19, dur: 0.95 + i * 0.2, color: AMBER, owner: this,
          draw: function (ctx, cx, cy, t) {
            const k = Math.min(1, t.t / t.dur);
            const bx = G.lerp(sx, tx, k), by = G.lerp(sy, ty, k) - Math.sin(k * Math.PI) * 46;
            ctx.drawImage(rockImg, Math.round(bx - cx - 8), Math.round(by - cy - 8));
          },
          fire: function (t) {
            G.Audio.sfx('erupt', 0, 0.8); game.shake(3);
            FX.burst(t.x, t.y, 14, { col: ['#a3a9b6', '#62677a', '#4b7a31'], speed: 90, life: 0.5, size: 2, grav: 160, up: -30 });
            if (FX.shapeHit(t, p.x, p.y - 2)) p.hurt(14, t.x, t.y, game);
          },
        });
      }
      G.Audio.sfx('swing', 0, 0.8);
    }
    chargeStart(game) {
      const p = game.player;
      this.aim = Math.atan2(p.y - this.y, p.x - this.x);
      this.face = Math.cos(this.aim) >= 0 ? 1 : -1;
      this.state = 'charge_w'; this.t = 0.85;
      game.addTelegraph({ kind: 'rect', x: this.x, y: this.y - 4, ang: this.aim, len: 160, wid: 30, dur: 0.85, color: TEAL, owner: this });
    }
    hurt(dmg, fx, fy, game) {
      if (this.dead || this.untouchable) return;
      if (this.state === 'stagger') dmg = Math.round(dmg * 1.5);
      this.hp -= dmg; this.flash = 0.1;
      game.hitstop(0.04);
      G.Audio.sfx('hit');
      FX.burst(this.x + (fx - this.x) * 0.4, this.y - 14, 7, { col: ['#c9cdd6', '#8a8fa0', '#6fa63c'], speed: 70, life: 0.35, grav: 120 });
      FX.text(this.x, this.y - 36, dmg, this.state === 'stagger' ? '#ffe36e' : '#ffffff');
      if (this.hp <= 0) {
        this.hp = 0; this.dead = true;
        G.Audio.sfx('guardian'); G.Audio.sfx('enemyDie');
        game.shake(9);
        FX.burst(this.x, this.y - 14, 50, { col: ['#b4b9c4', '#8a8fa0', '#62677a', '#6fa63c'], speed: 130, life: 0.9, size: 2, grav: 200, rad: 20 });
        FX.burst(this.x, this.y - 14, 20, { col: ['#8ff7e2', '#33b9a6'], speed: 60, life: 1.1, glow: true, up: -30 });
        game.onEnemyDeath(this);
      }
    }
    draw(ctx, cx, cy) {
      let img = this.state === 'sleep' ? S.guardian.asleep : this.rage ? S.guardian.rage : S.guardian.awake;
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      FX.shadow(ctx, x, y - 1, 15);
      let ox = 0, oy = 0;
      if (this.state === 'wake' || this.state === 'roar' || this.state === 'slam_w' || this.state === 'charge_w') ox = Math.round(Math.sin(this.anim * 60));
      if (this.moving) oy = -Math.abs(Math.round(Math.sin(this.anim * 5) * 2));
      if (this.state === 'slam_w' || this.state === 'throw_w') oy = -3;
      if (this.state === 'stagger') oy = 2;
      ctx.drawImage(this.flash > 0 ? Art.silhouette(img, '#ffffff') : img, x - (img.width >> 1) + ox, y - img.height + 1 + oy);
      if (this.state === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = this.anim * 6 + i * 2.1;
          ctx.fillStyle = '#ffe36e';
          ctx.fillRect(x + Math.round(Math.cos(a) * 9), y - img.height - 2 + Math.round(Math.sin(a) * 3), 2, 2);
        }
      }
    }
  }
  G.Guardian = Guardian;

  /* ====================================================================== */
  /* THE OBSIDIAN KING                                                       */
  /* ====================================================================== */
  const CLEAVE_W = [0, 0.82, 0.64, 0.54], SLAM_W = [0, 0.98, 0.82, 0.72], SPEED = [0, 26, 40, 52];
  const CLEAVE_DMG = [0, 20, 22, 24];

  class King {
    constructor(x, y, map) {
      Object.assign(this, {
        type: 'king', name: 'THE OBSIDIAN KING', isBoss: true, x: x, y: y, hp: 520, maxHp: 520, r: 13, hitY: 18,
        state: 'throne', phase: 1, t: 0, wd: 1, cd: 1, aim: Math.PI / 2, face: 1, flash: 0, anim: 0, dead: false, untouchable: true,
        alpha: 1, sit: 20, combo: 0, last: '', cataT: 5, poolT: 4, eruptQ: 0, eruptT: 0, volleys: 0, waves: 0, slashT: 0,
        A: map.arena, light: { r: 84, color: '#6a3eb0', dy: -24 },
      });
    }
    begin() {
      this.state = 'rise'; this.t = 1.3;
    }
    recover(t) { this.state = 'recover'; this.t = t; }

    update(dt, game) {
      this.anim += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.slashT = Math.max(0, this.slashT - dt);
      const p = game.player, P = this.phase;
      const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      this.moving = false;
      if (this.state === 'throne' || this.state === 'dying') return;

      // aura of rising violet motes
      if (Math.random() < dt * (8 + P * 10)) {
        FX.spawn({ x: this.x + (Math.random() - 0.5) * 34, y: this.y - Math.random() * 40, vy: -18 - Math.random() * 20, life: 0.9, col: P === 3 ? '#ecd0ff' : '#b872ff', col2: '#7d42c8', glow: true, drag: 0 });
      }
      // chained eruptions that chase the knight
      if (this.eruptQ > 0) {
        this.eruptT -= dt;
        if (this.eruptT <= 0) { this.eruptT = P === 3 ? 0.2 : 0.26; this.eruptQ--; this.eruption(game, this.eruptQ % 2 ? 26 : 0); }
      }

      switch (this.state) {
        case 'rise':
          this.t -= dt;
          this.sit = Math.max(0, this.sit - dt * 18);
          if (this.t <= 0) { this.sit = 0; this.state = 'idle'; this.untouchable = false; this.cd = 0.9; }
          break;
        case 'idle':
          if (this.checkPhase(game)) break;
          this.cd -= dt; this.cataT -= dt; this.poolT -= dt;
          this.face = dx >= 0 ? 1 : -1;
          if (d > 38 && !p.dead) { game.map.move(this, (dx / d) * SPEED[P] * dt, (dy / d) * SPEED[P] * dt, 9, 6); this.moving = true; }
          if (this.cd <= 0 && !p.dead) this.choose(game, d);
          break;
        case 'cleave_w':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'cleave_s'; this.t = 0.2; }
          break;
        case 'cleave_s':
          this.t -= dt;
          if (this.t <= 0) {
            if (this.combo > 0 && !p.dead) { this.combo--; this.cleave(game, 0.72); }
            else this.recover(P === 1 ? 1.05 : P === 2 ? 0.8 : 0.62);
          }
          break;
        case 'slam_w':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'slam_s'; this.t = 0.28; }
          break;
        case 'slam_s':
          this.t -= dt;
          if (this.t <= 0) this.recover(P === 1 ? 1.25 : 0.9);
          break;
        case 'bolt_w':
          this.t -= dt;
          this.face = dx >= 0 ? 1 : -1;
          if (this.t <= 0) {
            this.fireBolts(game);
            if (--this.volleys > 0) this.t = 0.5; else this.recover(0.65);
          }
          break;
        case 'cast_w':
          this.t -= dt;
          if (this.t <= 0) this.recover(0.55);
          break;
        case 'step_out':
        case 'cata_out':
          this.t -= dt;
          this.alpha = Math.max(0, this.t / 0.3);
          if (this.t <= 0) {
            FX.burst(this.x, this.y - 20, 16, { col: ['#b872ff', '#4c2a84'], speed: 60, life: 0.5, glow: true });
            if (this.state === 'cata_out') {
              this.x = this.A.cx; this.y = this.A.cy - 8;
              this.state = 'cata_in'; this.t = 0.3;
            } else {
              for (let i = 0; i < 16; i++) {
                const a = Math.random() * 6.283, nx = p.x + Math.cos(a) * 34, ny = p.y + Math.sin(a) * 30;
                if (game.map.boxFree(nx, ny - 6, 9, 6)) { this.x = nx; this.y = ny; break; }
              }
              this.state = 'step_in'; this.t = 0.3;
            }
            G.Audio.sfx('orb');
          }
          break;
        case 'step_in':
        case 'cata_in':
          this.t -= dt;
          this.alpha = 1 - Math.max(0, this.t / 0.3);
          if (this.t <= 0) {
            this.alpha = 1; this.untouchable = false;
            if (this.state === 'step_in') this.cleave(game, 0.95);
            else this.cataclysm(game);
          }
          break;
        case 'cata_w':
          this.t -= dt;
          game.shake(1.2);
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * 6.283, rr = 60 + Math.random() * 50;
            FX.spawn({ x: this.x + Math.cos(a) * rr, y: this.y - 20 + Math.sin(a) * rr * 0.8, vx: -Math.cos(a) * rr * 1.6, vy: -Math.sin(a) * rr * 1.3, life: 0.55, col: '#ecd0ff', col2: '#b872ff', glow: true, drag: 0 });
          }
          if (this.t <= 0) { this.state = 'cata_s'; this.t = 0; this.waves = 0; }
          break;
        case 'cata_s':
          this.t += dt;
          if (this.waves < 4 && this.t >= this.waves * 0.6) {
            const n = 16, off = (this.waves % 2) * (Math.PI / n) + this.waves * 0.07;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * 6.283 + off;
              game.projectiles.push(new G.Projectile({ x: this.x + Math.cos(a) * 14, y: this.y - 14 + Math.sin(a) * 12, vx: Math.cos(a) * 78, vy: Math.sin(a) * 78, dmg: 14, kind: 'bolt', r: 4, life: 4.2 }));
            }
            this.waves++;
            G.Audio.sfx('bossMagic'); G.Audio.sfx('bossSlam', 0, 0.6);
            game.shake(5);
          }
          if (this.t > 2.7) { this.state = 'exhaust'; this.t = 2.8; FX.text(this.x, this.y - 58, 'The King falters!', '#ffe36e', true); }
          break;
        case 'exhaust':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'idle'; this.cd = 0.5; }
          break;
        case 'recover':
          this.t -= dt;
          if (this.t <= 0) { this.state = 'idle'; this.cd = [0, 0.85, 0.55, 0.38][P] * (0.7 + Math.random() * 0.6); }
          break;
        case 'phase':
          this.t -= dt;
          game.shake(2);
          if (Math.random() < dt * 60) {
            const a = Math.random() * 6.283;
            FX.spawn({ x: this.x, y: this.y - 20, vx: Math.cos(a) * 140, vy: Math.sin(a) * 110, life: 0.6, col: '#ecd0ff', col2: '#7d42c8', glow: true, size: 2, drag: 2 });
          }
          if (this.t <= 0) { this.state = 'idle'; this.untouchable = false; this.cd = 0.5; }
          break;
      }
      pushOut(this, game, 15);
    }

    checkPhase(game) {
      const f = this.hp / this.maxHp;
      const next = this.phase === 1 && f <= 0.6 ? 2 : this.phase === 2 && f <= 0.25 ? 3 : 0;
      if (!next) return false;
      this.phase = next;
      this.state = 'phase'; this.t = 2.1; this.untouchable = true; this.combo = 0; this.eruptQ = 0;
      game.cancelTelegraphs(this);
      G.Audio.sfx('bossRoar'); G.Audio.sfx('bossSlam');
      game.shake(9);
      const p = game.player, a = Math.atan2(p.y - this.y, p.x - this.x);
      if (Math.hypot(p.x - this.x, p.y - this.y) < 90) { p.kbx = Math.cos(a) * 300; p.kby = Math.sin(a) * 300; }
      FX.text(this.x, this.y - 62, next === 2 ? 'THE CORRUPTION' : 'THE FINAL STAND', '#ecd0ff', true);
      if (next === 3) { this.cataT = 3.5; this.poolT = 7; }
      game.onBossPhase(next);
      return true;
    }

    choose(game, d) {
      const P = this.phase, opts = [];
      if (P >= 3 && this.cataT <= 0) return this.startCata(game);
      if (d < 64) opts.push(['cleave', 5]);
      if (d < 150) opts.push(['slam', d < 64 ? 2 : 4]);
      if (P >= 2) { if (d > 48) opts.push(['bolt', 3]); opts.push(['erupt', 3]); }
      if (P >= 3) {
        if (d > 70) opts.push(['step', 4]);
        if (this.poolT <= 0 && !game.hazards.length) opts.push(['pool', 6]);
      }
      if (!opts.length) { this.cd = 0.25; return; }
      let total = 0;
      for (const o of opts) { if (o[0] === this.last) o[1] *= 0.4; total += o[1]; }
      let r = Math.random() * total, pick = opts[0][0];
      for (const o of opts) { r -= o[1]; if (r <= 0) { pick = o[0]; break; } }
      this.last = pick;
      if (pick === 'cleave') { this.combo = P === 3 ? 1 : P === 2 && Math.random() < 0.5 ? 1 : 0; this.cleave(game, 1); }
      else if (pick === 'slam') this.slam(game);
      else if (pick === 'bolt') { this.state = 'bolt_w'; this.t = 0.6; this.volleys = P === 3 ? 2 : 1; G.Audio.sfx('bossMagic', 0, 0.6); }
      else if (pick === 'erupt') { this.state = 'cast_w'; this.t = 0.6; this.eruptQ = P === 3 ? 7 : 5; this.eruptT = 0.15; G.Audio.sfx('bossMagic', 0, 0.6); }
      else if (pick === 'step') { this.state = 'step_out'; this.t = 0.3; this.untouchable = true; G.Audio.sfx('orb'); }
      else if (pick === 'pool') this.pools(game);
    }

    aimAt(p) {
      this.aim = Math.atan2(p.y - 4 - (this.y - 6), p.x - this.x);
      this.face = Math.cos(this.aim) >= 0 ? 1 : -1;
    }

    /* PHASE 1+: wide sword cleave */
    cleave(game, mult) {
      const self = this, p = game.player, P = this.phase, dur = CLEAVE_W[P] * mult;
      this.aimAt(p);
      this.state = 'cleave_w'; this.t = dur; this.wd = dur;
      game.addTelegraph({
        kind: 'sector', x: this.x, y: this.y - 6, r: 54, ang: this.aim, half: 1.2, dur: dur, color: VIOLET, owner: this,
        fire: function (t) {
          G.Audio.sfx('bossSwing'); game.shake(4);
          self.slashT = 0.22;
          if (FX.shapeHit(t, p.x, p.y - 4)) p.hurt(CLEAVE_DMG[P], self.x, self.y, game);
        },
      });
    }

    /* PHASE 1+: overhead slam along a line (a fan of three in the final phase) */
    slam(game) {
      const self = this, p = game.player, P = this.phase, dur = SLAM_W[P];
      this.aimAt(p);
      this.state = 'slam_w'; this.t = dur; this.wd = dur;
      const angs = P === 3 ? [0, -0.5, 0.5] : [0];
      angs.forEach(function (off, i) {
        game.addTelegraph({
          kind: 'rect', x: self.x, y: self.y - 6, ang: self.aim + off, len: 136, wid: i ? 22 : 30, dur: dur, color: VIOLET, owner: self,
          fire: function (t) {
            if (!i) { G.Audio.sfx('bossSlam'); game.shake(7); }
            for (let k = 0; k < 14; k++) {
              const u = (k / 14) * t.len;
              FX.burst(t.x + Math.cos(t.ang) * u, t.y + Math.sin(t.ang) * u, 2, { col: ['#ecd0ff', '#b872ff', '#4c2a84'], speed: 60, life: 0.5, glow: true, up: -40 });
            }
            if (FX.shapeHit(t, p.x, p.y - 4)) p.hurt(24, self.x, self.y, game);
          },
        });
      });
    }

    /* PHASE 2+: fan of violet bolts */
    fireBolts(game) {
      const p = game.player, P = this.phase, n = P === 3 ? 5 : 3;
      this.aimAt(p);
      for (let i = 0; i < n; i++) {
        const a = this.aim + (i - (n - 1) / 2) * 0.24;
        game.projectiles.push(new G.Projectile({ x: this.x + Math.cos(a) * 16, y: this.y - 16 + Math.sin(a) * 12, vx: Math.cos(a) * (P === 3 ? 122 : 106), vy: Math.sin(a) * (P === 3 ? 122 : 106), dmg: 12, kind: 'bolt', r: 4, life: 3.4 }));
      }
      G.Audio.sfx('bossMagic');
    }

    /* PHASE 2+: eruptions from the floor */
    eruption(game, jitter) {
      const self = this, p = game.player, A = this.A;
      const a = Math.random() * 6.283;
      const x = G.clamp(p.x + Math.cos(a) * jitter, A.x0 + 12, A.x1 - 12), y = G.clamp(p.y - 2 + Math.sin(a) * jitter, A.y0 + 12, A.y1 - 8);
      game.addTelegraph({
        kind: 'circle', x: x, y: y, r: 19, dur: 0.86, color: HOT, owner: this,
        fire: function (t) {
          G.Audio.sfx('erupt', 0, 0.7);
          for (let k = 0; k < 16; k++) {
            FX.spawn({ x: t.x + (Math.random() - 0.5) * 22, y: t.y + (Math.random() - 0.5) * 12, vy: -70 - Math.random() * 120, life: 0.5 + Math.random() * 0.3, col: k % 3 ? '#b872ff' : '#ffffff', col2: '#7d42c8', size: 2, glow: true, drag: 1 });
          }
          game.flashLight(t.x, t.y, 60, '#b070ff', 0.3);
          if (FX.shapeHit(t, p.x, p.y - 2)) p.hurt(16, t.x, t.y + 6, game);
        },
      });
    }

    /* PHASE 3: violet fire floods part of the arena */
    pools(game) {
      const A = this.A, w = A.x1 - A.x0, h = A.y1 - A.y0;
      const pats = ['left', 'right', 'top', 'bottom', 'ring'].filter((n) => n !== this.lastPool);
      const pat = pats[(Math.random() * pats.length) | 0];
      this.lastPool = pat;
      let sh;
      if (pat === 'left') sh = { kind: 'rect', x: A.x0, y: A.cy, ang: 0, len: w / 2 - 10, wid: h };
      else if (pat === 'right') sh = { kind: 'rect', x: A.x1, y: A.cy, ang: Math.PI, len: w / 2 - 10, wid: h };
      else if (pat === 'top') sh = { kind: 'rect', x: A.cx, y: A.y0, ang: Math.PI / 2, len: h / 2 - 10, wid: w };
      else if (pat === 'bottom') sh = { kind: 'rect', x: A.cx, y: A.y1, ang: -Math.PI / 2, len: h / 2 - 10, wid: w };
      else sh = { kind: 'ring', x: A.cx, y: A.cy, r0: 92, r: 330 };
      this.state = 'cast_w'; this.t = 0.7; this.poolT = 11;
      G.Audio.sfx('bossCharge', 0, 0.7);
      game.addTelegraph(Object.assign({
        dur: 1.6, color: VIOLET, owner: this,
        fire: function (t) {
          G.Audio.sfx('bossSlam', 0, 0.8); game.shake(4);
          game.hazards.push({ shape: t, life: 3.4, dmg: 8, tick: 0.45, acc: 0.2 });
        },
      }, sh));
    }

    /* PHASE 3: the final attack */
    startCata(game) {
      this.cataT = 21;
      this.state = 'cata_out'; this.t = 0.3; this.untouchable = true;
      game.cancelTelegraphs(this); this.eruptQ = 0;
    }
    cataclysm(game) {
      const self = this, p = game.player;
      this.state = 'cata_w'; this.t = 1.8;
      G.Audio.sfx('bossCharge');
      FX.text(this.x, this.y - 62, 'CATACLYSM', '#ff9ae0', true);
      game.addTelegraph({
        kind: 'circle', x: this.x, y: this.y - 6, r: 44, dur: 1.8, color: HOT, owner: this,
        fire: function (t) {
          game.flashLight(t.x, t.y, 120, '#d0a0ff', 0.5);
          if (FX.shapeHit(t, p.x, p.y - 2)) p.hurt(24, self.x, self.y, game);
        },
      });
    }

    hurt(dmg, fx, fy, game) {
      if (this.dead || this.untouchable || this.state === 'dying') return;
      const weak = this.state === 'exhaust';
      if (weak) dmg = Math.round(dmg * 1.5);
      this.hp -= dmg; this.flash = 0.1;
      game.hitstop(0.04);
      G.Audio.sfx('hit');
      FX.burst(this.x + (fx - this.x) * 0.4, this.y - 18, 8, { col: ['#ecd0ff', '#b872ff', '#4c2a84'], speed: 80, life: 0.4, glow: true });
      FX.text(this.x + (Math.random() - 0.5) * 10, this.y - 52, dmg, weak ? '#ffe36e' : '#ffffff');
      if (this.hp <= 0) {
        this.hp = 0; this.state = 'dying'; this.untouchable = true; this.alpha = 1;
        game.onBossDefeated(this);
      }
    }

    pose() {
      const f = this.face, st = this.state;
      let a = f > 0 ? 1.12 : 2.02, px = this.x + f * 17, py = this.y - 20, behind = false;
      if (st === 'cleave_w') {
        const k = G.ease(1 - Math.max(0, this.t / this.wd));
        a = this.aim - f * (1.3 + 0.9 * k); px = this.x + Math.cos(this.aim) * 6 - f * 4; py = this.y - 24;
      } else if (st === 'cleave_s') {
        const k = G.ease(1 - Math.max(0, this.t / 0.2));
        a = this.aim + f * G.lerp(-1.7, 1.5, k); px = this.x + Math.cos(this.aim) * 9; py = this.y - 18 + Math.sin(this.aim) * 6;
      } else if (st === 'slam_w') { a = -Math.PI / 2 + f * 0.18 + Math.sin(this.anim * 44) * 0.03; px = this.x + f * 8; py = this.y - 32; }
      else if (st === 'slam_s') { a = this.aim; px = this.x + Math.cos(a) * 10; py = this.y - 18 + Math.sin(a) * 8; }
      else if (st === 'bolt_w' || st === 'cast_w' || st === 'cata_w' || st === 'cata_s' || st === 'phase') { a = -Math.PI / 2 - f * 0.12; px = this.x + f * 16; py = this.y - 28; }
      else if (st === 'exhaust' || st === 'dying') { a = f > 0 ? 1.42 : 1.72; px = this.x + f * 15; py = this.y - 12; }
      else if (st === 'throne') { a = Math.PI / 2; px = this.x + 19; py = this.y - 30; }
      behind = Math.sin(a) < -0.35;
      return { a: a, x: px, y: py, behind: behind };
    }

    draw(ctx, cx, cy) {
      const st = this.state, low = st === 'exhaust' || st === 'dying';
      const img = low ? S.king.dim : S.king.body;
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy - this.sit);
      FX.shadow(ctx, x, Math.round(this.y - cy) - 1, 17);
      let oy = 0, ox = 0;
      if (this.moving) oy = -Math.abs(Math.round(Math.sin(this.anim * 6) * 2));
      else oy = Math.round(Math.sin(this.anim * 2) * 0.8);
      if (low) oy = 4;
      if (st === 'phase' || st === 'cata_w' || st === 'cleave_w' || st === 'slam_w') ox = Math.round(Math.sin(this.anim * 55));
      if (this.alpha < 1) ctx.globalAlpha = Math.max(0.02, this.alpha);
      const ps = this.pose(), W = S.weapons.king;
      const sx = ps.x - cx, sy = ps.y - cy - this.sit + oy;
      if (ps.behind) Art.drawWeapon(ctx, W, sx, sy, ps.a);
      ctx.drawImage(this.flash > 0 ? Art.silhouette(img, '#ecd0ff') : img, x - (img.width >> 1) + ox, y - img.height + 1 + oy);
      if (!ps.behind) Art.drawWeapon(ctx, W, sx, sy, ps.a);
      if (this.slashT > 0 || st === 'cleave_s') {
        const f = this.face, k = st === 'cleave_s' ? G.ease(1 - Math.max(0, this.t / 0.2)) : 1;
        FX.slash(ctx, cx, cy, this.x + Math.cos(this.aim) * 9, this.y - 18 + Math.sin(this.aim) * 6, this.aim - f * 1.7, this.aim + f * G.lerp(-1.7, 1.5, k), 20, 52,
          'rgba(236,208,255,' + (0.3 + this.slashT * 2.5).toFixed(2) + ')', 'rgba(150,80,255,0.35)');
      }
      ctx.globalAlpha = 1;
    }
  }
  G.King = King;
})();
