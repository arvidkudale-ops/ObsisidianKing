/* ==========================================================================
   entities.js — the Knight (player), projectiles and collectible pickups.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art, FX = G.FX;

  //            dx  dy  angle
  const DIRV = { right: [1, 0, 0], down: [0, 1, Math.PI / 2], left: [-1, 0, Math.PI], up: [0, -1, -Math.PI / 2] };
  G.DIRV = DIRV;

  const SWING = 0.15;   // seconds the blade takes to sweep
  const ATK_TIME = 0.24; // total attack animation
  const ATK_CD = 0.34;  // time between swings

  class Player {
    constructor() {
      this.maxHp = 100;
      this.damage = 10;
      this.reset(0, 0);
    }
    reset(x, y) {
      this.x = x; this.y = y;
      this.dir = 'down';
      this.hp = this.maxHp;
      this.inv = 0; this.rollInv = 0; this.flash = 0;
      this.atk = 0; this.atkT = 0; this.atkCd = 0; this.swingDir = 1; this.hitSet = null;
      this.rollT = 0; this.rollCd = 0; this.rdx = 0; this.rdy = 0;
      this.kbx = 0; this.kby = 0;
      this.anim = 0; this.moving = false; this.stepT = 0;
      this.dead = false; this.deadT = 0;
      this.trail = [];
      this.hpLag = this.hp;
    }

    update(dt, game) {
      const I = G.Input, map = game.map;
      this.hpLag += G.clamp(this.hp - this.hpLag, -dt * 40, dt * 400);
      if (this.dead) { this.deadT += dt; return; }
      this.inv = Math.max(0, this.inv - dt);
      this.rollInv = Math.max(0, this.rollInv - dt);
      this.flash = Math.max(0, this.flash - dt);
      this.atkCd = Math.max(0, this.atkCd - dt);
      this.rollCd = Math.max(0, this.rollCd - dt);

      const ctl = game.canControl();
      let mx = 0, my = 0;
      if (ctl) {
        mx = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
        my = (I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0);
      }
      if (mx && my) { mx *= 0.7071; my *= 0.7071; }

      // facing (keeps the current facing while it agrees with the movement)
      if (this.atk <= 0 && this.rollT <= 0 && (mx || my)) {
        const v = DIRV[this.dir];
        if (!((v[0] && Math.sign(mx) === v[0]) || (v[1] && Math.sign(my) === v[1]))) {
          this.dir = mx ? (mx > 0 ? 'right' : 'left') : my > 0 ? 'down' : 'up';
        }
      }

      // dodge roll
      if (ctl && I.hit('roll') && this.rollCd <= 0 && this.atk <= 0) {
        const v = DIRV[this.dir];
        const l = Math.hypot(mx, my) || 1;
        this.rdx = mx || my ? mx / l : v[0];
        this.rdy = mx || my ? my / l : v[1];
        this.rollT = 0.26; this.rollCd = 0.7; this.rollInv = 0.3;
        G.Audio.sfx('roll');
        FX.burst(this.x, this.y - 2, 6, { col: ['#c9cdd6', '#8a8fa0'], speed: 30, life: 0.35 });
      }

      // attack (space or left click; a click also turns the knight toward the cursor)
      if (ctl && this.atkCd <= 0 && this.rollT <= 0 && (I.hit('attack') || game.clickAttack)) {
        if (game.clickAttack) {
          const a = Math.atan2(I.mouse.y + game.cam.y - (this.y - 8), I.mouse.x + game.cam.x - this.x);
          this.dir = Math.abs(a) < Math.PI / 4 ? 'right' : Math.abs(a) > (Math.PI * 3) / 4 ? 'left' : a > 0 ? 'down' : 'up';
        }
        this.atk = ATK_TIME; this.atkT = 0; this.atkCd = ATK_CD;
        this.hitSet = new Set();
        this.swingDir = -this.swingDir;
        G.Audio.sfx('swing');
      }

      // potion
      if (ctl && I.hit('potion')) game.usePotion();

      // movement
      let vx, vy;
      if (this.rollT > 0) {
        this.rollT -= dt;
        vx = this.rdx * 190; vy = this.rdy * 190;
        this.trail.push({ x: this.x, y: this.y, t: 0.18 });
      } else {
        const sp = this.atk > 0 ? 34 : 80;
        vx = mx * sp; vy = my * sp;
      }
      this.moving = (mx !== 0 || my !== 0) && this.rollT <= 0;
      vx += this.kbx; vy += this.kby;
      const k = Math.max(0, 1 - dt * 9);
      this.kbx *= k; this.kby *= k;
      if (vx || vy) map.move(this, vx * dt, vy * dt, 5, 4);
      for (let i = this.trail.length - 1; i >= 0; i--) { this.trail[i].t -= dt; if (this.trail[i].t <= 0) this.trail.splice(i, 1); }

      if (this.moving) {
        this.anim += dt;
        this.stepT -= dt;
        if (this.stepT <= 0) {
          this.stepT = 0.29;
          const stone = map.theme !== 'jungle' || map.get(Math.floor(this.x / 16), Math.floor((this.y - 2) / 16)) === G.T.STONE;
          G.Audio.sfx(stone ? 'stepStone' : 'step', 0, 0.8);
          if (!stone) FX.spawn({ x: this.x + (Math.random() - 0.5) * 4, y: this.y - 1, vy: -6, life: 0.3, col: '#8a7a55' });
        }
      } else this.anim = 0;

      // sword hit window
      if (this.atk > 0) {
        this.atk -= dt; this.atkT += dt;
        if (this.atkT > 0.03 && this.atkT < SWING + 0.04) this.strike(game);
      }
    }

    strike(game) {
      const c = DIRV[this.dir][2], px = this.x, py = this.y - 7;
      for (const e of game.enemies) {
        if (e.dead || e.untouchable || this.hitSet.has(e)) continue;
        const ex = e.x, ey = e.y - (e.hitY || 6);
        const d = Math.hypot(ex - px, ey - py);
        if (d > 25 + (e.r || 6)) continue;
        if (d > 11 + (e.r || 6) * 0.6 && Math.abs(G.angDiff(Math.atan2(ey - py, ex - px), c)) > 1.45) continue;
        this.hitSet.add(e);
        e.hurt(this.damage, px, py, game);
      }
      // sword-reactive props (crystals, crates, tall grass)
      const map = game.map, ty = Math.floor(this.y / 16);
      for (let r = ty - 2; r <= ty + 3; r++) {
        const row = map.rows[r];
        if (!row) continue;
        for (let i = row.length - 1; i >= 0; i--) {
          const o = row[i];
          if (!o.onHit || o.hidden || this.hitSet.has(o)) continue;
          const ox = o.x, oy = o.y - 8, d = Math.hypot(ox - px, oy - py);
          if (d > 27) continue;
          if (d > 12 && Math.abs(G.angDiff(Math.atan2(oy - py, ox - px), c)) > 1.4) continue;
          this.hitSet.add(o);
          o.onHit(game, o);
        }
      }
    }

    hurt(dmg, fx, fy, game) {
      if (this.dead || this.inv > 0 || this.rollInv > 0 || game.god || game.cinematic()) return false;
      this.hp -= dmg;
      this.inv = 0.95; this.flash = 0.14;
      const a = Math.atan2(this.y - fy, this.x - fx);
      this.kbx = Math.cos(a) * 150; this.kby = Math.sin(a) * 150;
      game.shake(3.5);
      G.Audio.sfx('hurt');
      FX.burst(this.x, this.y - 8, 8, { col: ['#e5493f', '#ffffff', '#a92a3a'], speed: 60, life: 0.4 });
      FX.text(this.x, this.y - 22, '-' + dmg, '#ff8a80');
      if (this.hp <= 0) {
        this.hp = 0; this.dead = true; this.deadT = 0; this.atk = 0; this.rollT = 0;
        game.onPlayerDeath();
      }
      return true;
    }
    heal(n) {
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + n);
      if (this.hp > before) FX.text(this.x, this.y - 22, '+' + Math.round(this.hp - before), '#8ff7a0');
    }

    draw(ctx, cx, cy) {
      const S = G.Sprites.knight, x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      if (this.dead) {
        const img = S.dead;
        if (this.deadT < 0.5) {
          const f = S[this.dir][0];
          if (Math.floor(this.deadT * 16) % 2) ctx.drawImage(Art.silhouette(f, '#ffffff'), x - (f.width >> 1), y - f.height + 1);
          else ctx.drawImage(f, x - (f.width >> 1), y - f.height + 1);
        } else ctx.drawImage(img, x - (img.width >> 1), y - img.height + 3);
        return;
      }
      FX.shadow(ctx, x, y - 1, 6);
      const frames = S[this.dir];
      let f = 0, bob = 0;
      if (this.moving) { const i = Math.floor(this.anim * 9) % 4; f = S.walkSeq[i]; bob = i % 2 ? -1 : 0; }
      const img = frames[f];
      // roll after-images
      for (const t of this.trail) {
        ctx.globalAlpha = t.t * 2.5;
        ctx.drawImage(Art.silhouette(img, '#9fc8ff'), Math.round(t.x - cx) - (img.width >> 1), Math.round(t.y - cy) - img.height + 1);
      }
      ctx.globalAlpha = 1;
      if (this.inv > 0 && this.rollInv <= 0 && Math.floor(this.inv * 22) % 2) return; // hurt blink

      const W = G.Sprites.weapons.sword, self = this;
      const sword = function () {
        if (self.atk > 0) {
          const v = DIRV[self.dir], k = Math.min(1, self.atkT / SWING);
          const a0 = v[2] - self.swingDir * 1.3, a = v[2] + self.swingDir * G.lerp(-1.3, 1.3, G.ease(k));
          const hx = x + v[0] * 3, hy = y - 8 + v[1] * 3;
          if (self.atkT < SWING + 0.07) FX.slash(ctx, 0, 0, hx, hy, a0, a, 9, 21, 'rgba(255,255,255,0.9)', 'rgba(150,205,255,0.42)');
          Art.drawWeapon(ctx, W, hx + Math.cos(a) * 3, hy + Math.sin(a) * 3, a);
        } else {
          const sway = self.moving ? Math.sin(self.anim * 14) * 0.1 : 0;
          if (self.dir === 'down') Art.drawWeapon(ctx, W, x - 6, y - 6 + bob, -1.75 + sway);
          else if (self.dir === 'up') Art.drawWeapon(ctx, W, x + 6, y - 6 + bob, -1.4 + sway);
          else if (self.dir === 'right') Art.drawWeapon(ctx, W, x + 1, y - 5 + bob, -0.65 + sway);
          else Art.drawWeapon(ctx, W, x - 1, y - 5 + bob, -2.49 - sway);
        }
      };
      if (this.dir === 'up') sword();
      const lunge = this.atk > 0 ? 1 : 0, v = DIRV[this.dir];
      ctx.drawImage(this.flash > 0 ? Art.silhouette(img, '#ffffff') : img, x - (img.width >> 1) + v[0] * lunge, y - img.height + 1 + bob + v[1] * lunge);
      if (this.dir !== 'up') sword();
    }
  }
  G.Player = Player;

  /* ------------------------------------------------------------------ */
  /* projectiles                                                         */
  /* ------------------------------------------------------------------ */
  const ROCK = Art.sprite(['.tT.', 'tTTh', 'thhH', '.hH.'], { name: 'rock' });
  function orbSprite(cols) {
    const c = G.canvas(9, 9), p = Art.P(c.g);
    p.e(cols[0], 4, 4, 4, 4).e(cols[1], 4, 4, 3, 3).e(cols[2], 4, 4, 2, 2).px(cols[3], 3, 3).px(cols[3], 4, 3).px(cols[3], 3, 4);
    return c;
  }
  const ORBS = {
    orb: orbSprite(['#4c2a84', '#7d42c8', '#b872ff', '#ffffff']),
    bolt: orbSprite(['#7d42c8', '#b872ff', '#ecd0ff', '#ffffff']),
  };

  class Projectile {
    constructor(o) {
      Object.assign(this, { x: 0, y: 0, vx: 0, vy: 0, r: 3, dmg: 8, life: 4, kind: 'rock', homing: 0, dead: false, t: 0 }, o);
    }
    update(dt, game) {
      this.t += dt; this.life -= dt;
      const p = game.player;
      if (this.homing && !p.dead) {
        const sp = Math.hypot(this.vx, this.vy), want = Math.atan2(p.y - 7 - this.y, p.x - this.x), cur = Math.atan2(this.vy, this.vx);
        const a = cur + G.clamp(G.angDiff(want, cur), -this.homing * dt, this.homing * dt);
        this.vx = Math.cos(a) * sp; this.vy = Math.sin(a) * sp;
      }
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.kind !== 'rock' && Math.random() < dt * 40) {
        FX.spawn({ x: this.x + (Math.random() - 0.5) * 4, y: this.y + (Math.random() - 0.5) * 4, life: 0.3, col: '#b872ff', col2: '#7d42c8', glow: true });
      }
      if (this.life <= 0 || game.map.opaqueAt(this.x, this.y)) return this.pop();
      if (!p.dead && Math.hypot(p.x - this.x, p.y - 7 - this.y) < this.r + 5) {
        if (p.hurt(this.dmg, this.x - this.vx, this.y - this.vy, game)) this.pop();
        else if (p.rollInv <= 0 && p.inv <= 0) this.pop();
      }
    }
    pop() {
      this.dead = true;
      if (this.kind === 'rock') FX.burst(this.x, this.y, 5, { col: ['#8a8fa0', '#62677a'], speed: 40, life: 0.3 });
      else FX.burst(this.x, this.y, 8, { col: ['#ecd0ff', '#b872ff', '#7d42c8'], speed: 50, life: 0.35, glow: true });
    }
    draw(ctx, cx, cy) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      if (this.kind === 'rock') {
        FX.shadow(ctx, x, y + 8, 2);
        ctx.drawImage(ROCK, x - 3, y - 3);
      } else {
        const img = ORBS[this.kind] || ORBS.orb;
        ctx.drawImage(img, x - 4, y - 4);
      }
    }
  }
  G.Projectile = Projectile;

  /* ------------------------------------------------------------------ */
  /* pickups                                                             */
  /* ------------------------------------------------------------------ */
  class Pickup {
    constructor(kind, x, y, o) {
      Object.assign(this, { kind: kind, x: x, y: y, t: Math.random() * 6, dead: false, vy: -50, z: 0, life: kind === 'heart' ? 14 : Infinity }, o || {});
    }
    update(dt, game) {
      this.t += dt; this.life -= dt;
      // little hop when spawned
      if (this.vy !== null) {
        this.z += this.vy * dt; this.vy += 260 * dt;
        if (this.z >= 0) { this.z = 0; this.vy = null; }
      }
      if (this.life <= 0) { this.dead = true; return; }
      const p = game.player;
      if (p.dead) return;
      const d = Math.hypot(p.x - this.x, p.y - 4 - this.y);
      if (this.kind === 'heart' && d < 30 && d > 1) { this.x += ((p.x - this.x) / d) * 70 * dt; this.y += ((p.y - 4 - this.y) / d) * 70 * dt; }
      if (d < 11 && this.t > 0.25 && game.collect(this) !== false) {
        this.dead = true;
        FX.burst(this.x, this.y - 4, 8, { col: ['#ffffff', '#ffe36e'], speed: 45, life: 0.4, glow: true, up: -20 });
      }
    }
    draw(ctx, cx, cy) {
      if (this.life < 3 && Math.floor(this.life * 8) % 2) return;
      const img = G.Sprites.items[this.kind];
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
      FX.shadow(ctx, x, y, 4);
      ctx.drawImage(img, x - (img.width >> 1), y - img.height + Math.round(this.z + Math.sin(this.t * 4) * 1.5) - 1);
      if (this.kind !== 'heart' && Math.floor(this.t * 3) % 3 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 5 + ((this.t * 7) | 0) % 10, y - 10 + ((this.t * 3) | 0) % 6, 1, 1);
      }
    }
  }
  G.Pickup = Pickup;
})();
