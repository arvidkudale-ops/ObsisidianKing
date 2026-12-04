/* ==========================================================================
   THE CURSE OF THE OBSIDIAN KING — game.js
   The game object: main loop, states, camera, rendering pipeline, cutscene
   scripts, telegraphs and hazards, checkpoints, level travel, music routing.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, FX = G.FX, UI = G.UI, D = G.Dialogue, A = G.Audio, I = G.Input, T = G.T, Art = G.Art;

  let canvas, ctx, tele; // main canvas, its context, telegraph layer

  const game = (G.game = {
    state: 'title', stateT: 0, paused: false,
    map: null, player: new G.Player(),
    enemies: [], projectiles: [], pickups: [], telegraphs: [], hazards: [], flashes: [],
    cam: { x: 0, y: 0 }, focus: null, shakeAmt: 0, stop: 0,
    flags: {}, inv: { potions: 0, planks: 0, key: false, relic: false }, objective: '',
    boss: null, bossBar: 0, bossLag: 0,
    scripts: [], fade: 1, fadeTarget: 0, fadeCol: '#07050c', bars: 0,
    ckpt: null, stats: { time: 0, deaths: 0, kills: 0 },
    god: false, clickAttack: false, auto: null, deathT: 0,
  });

  /* ====================================================================== */
  /* state helpers used by entities and maps                                 */
  /* ====================================================================== */
  game.cinematic = function () { return this.scripts.length > 0 || D.active; };
  game.canControl = function () { return this.state === 'play' && !this.paused && !this.cinematic() && !this.player.dead; };
  game.shake = function (n) { this.shakeAmt = Math.max(this.shakeAmt, n); };
  game.hitstop = function (t) { this.stop = Math.max(this.stop, t); };
  game.addTelegraph = function (t) { t.t = 0; this.telegraphs.push(t); return t; };
  game.cancelTelegraphs = function (owner) { this.telegraphs = this.telegraphs.filter((t) => t.owner !== owner); };
  game.flashLight = function (x, y, r, color, life) { this.flashes.push({ x: x, y: y, r: r, color: color, life: life, max: life }); };
  game.setObjective = function (s) { this.objective = s; };
  game.spawn = function (type, tx, ty, o) {
    const e = new G.Enemy(type, tx * 16 + 8, ty * 16 + 12, o);
    this.enemies.push(e);
    return e;
  };
  game.addPickup = function (kind, tx, ty, o) {
    const p = new G.Pickup(kind, tx * 16 + 8, ty * 16 + 12, o);
    this.pickups.push(p);
    return p;
  };
  game.groupAlive = function (group) {
    let n = 0;
    for (const e of this.enemies) if (!e.dead && e.group === group) n++;
    return n;
  };
  game.say = function (lines, cb) { D.start(lines, cb); };

  /* Cutscene scripts are generators. They may yield:
       number   -> wait that many seconds
       array    -> show dialogue lines and wait until the box closes
       function -> wait until it returns true                              */
  game.run = function (genFn) { this.scripts.push({ gen: genFn.call(this, this), wait: 0, until: null }); };
  game.stepScripts = function (dt) {
    const s = this.scripts[0];
    if (!s) return;
    if (D.active) return;
    if (s.wait > 0) { s.wait -= dt; if (s.wait > 0) return; }
    if (s.until) { if (!s.until()) return; s.until = null; }
    for (let guard = 0; guard < 50; guard++) {
      const r = s.gen.next();
      if (r.done) { this.scripts.shift(); return; }
      const v = r.value;
      if (typeof v === 'number') { if (v > 0) { s.wait = v; return; } }
      else if (typeof v === 'function') { if (!v()) { s.until = v; return; } }
      else if (Array.isArray(v)) { D.start(v); return; }
    }
  };
  game.fadeTo = function (v, col) { this.fadeTarget = v; if (col) this.fadeCol = col; };

  /* ---------- inventory ---------- */
  game.usePotion = function () {
    const p = this.player;
    if (this.inv.potions <= 0) { A.sfx('error', 0, 0.6); return; }
    if (p.hp >= p.maxHp) { UI.toast('Health is already full'); return; }
    this.inv.potions--;
    p.heal(50);
    A.sfx('potion');
    FX.burst(p.x, p.y - 8, 16, { col: ['#8ff7a0', '#ffffff', '#e5493f'], speed: 40, life: 0.7, up: -30, glow: true });
  };
  game.collect = function (pk) {
    const p = this.player;
    if (pk.kind === 'heart') {
      if (p.hp >= p.maxHp) return false;
      p.heal(15); A.sfx('heal');
      return true;
    }
    A.sfx('pickup');
    if (pk.kind === 'potion') { this.inv.potions++; UI.toast('Healing potion (press Q to drink)', '#8ff7a0'); }
    if (pk.onCollect) pk.onCollect(this, pk);
    return true;
  };

  /* ---------- checkpoints ---------- */
  game.checkpoint = function (silent, at) {
    const p = this.player;
    this.ckpt = {
      map: this.map.id, x: at ? at.x : p.x, y: at ? at.y : p.y, dir: p.dir,
      flags: Object.assign({}, this.flags), inv: Object.assign({}, this.inv), maxHp: p.maxHp, objective: this.objective,
    };
    if (!silent) UI.toast('Checkpoint reached', '#ffe36e');
  };
  game.respawn = function () {
    const c = this.ckpt;
    if (!c) return this.newGame();
    this.flags = Object.assign({}, c.flags);
    this.inv = Object.assign({}, c.inv);
    this.inv.potions = Math.max(this.inv.potions, c.map === 'throne' ? 3 : 1); // a little mercy
    this.objective = c.objective;
    this.player.maxHp = c.maxHp;
    this.scripts.length = 0; D.stop(); UI.reset();
    this.loadMap(c.map, { x: c.x, y: c.y });
    this.player.dir = c.dir;
    this.state = 'play'; this.stateT = 0; this.paused = false;
    this.fade = 1; this.fadeTo(0, '#07050c');
  };

  /* ---------- maps ---------- */
  game.loadMap = function (id, at) {
    FX.clear();
    this.enemies = []; this.projectiles = []; this.pickups = []; this.telegraphs = []; this.hazards = []; this.flashes = [];
    this.boss = null; this.bossBar = 0; this.focus = null; this.auto = null; this.shakeAmt = 0; this.stop = 0;
    this.map = null;
    const map = G.Maps[id](this);
    this.map = map;
    const pt = typeof at === 'string' ? map.points[at] : at || map.points.start;
    this.player.reset(pt.x, pt.y);
    this.snapCamera();
    A.music(map.music, map.musicMix);
    if (map.onLoad) map.onLoad(this);
    return map;
  };
  /* fade out, switch map, save, fade in */
  game.travel = function (id, at, after) {
    this.run(function* (g) {
      g.fadeTo(1, '#07050c');
      yield 0.6;
      g.loadMap(id, at);
      g.checkpoint(true);
      yield 0.2;
      g.fadeTo(0);
      UI.banner(g.map.name.toUpperCase(), g.map.sub);
      if (after) after(g);
    });
  };

  game.newGame = function () {
    this.flags = {};
    this.inv = { potions: 1, planks: 0, key: false, relic: false };
    this.player.maxHp = 100;
    this.stats = { time: 0, deaths: 0, kills: 0 };
    this.objective = '';
    this.scripts.length = 0; D.stop(); UI.reset(); UI.toasts.length = 0;
    this.state = 'play'; this.stateT = 0; this.paused = false;
    this.fade = 1; this.fadeTarget = 1; this.fadeCol = '#07050c';
    const start = (G.debug && /[?&]map=(\w+)/.exec(location.search)) || null;
    this.loadMap(start ? start[1] : 'jungle', 'start');
    this.checkpoint(true);
    if (start) { this.fadeTo(0); return; }
    if (this.map.intro) this.map.intro(this); else this.fadeTo(0);
  };
  game.toTitle = function () {
    this.state = 'title'; this.stateT = 0; this.paused = false;
    this.scripts.length = 0; D.stop(); UI.reset();
    this.fade = 1; this.fadeTo(0, '#07050c');
    A.music('jungle', 0.7);
  };
  game.pause = function () { if (this.state === 'play' && !this.paused) { this.paused = true; UI.sel = 0; A.sfx('ui'); } };
  game.resume = function () { this.paused = false; UI.reset(); };
  game.win = function () {
    this.state = 'victory'; this.stateT = 0; UI.reset();
    this.fade = 1; this.fadeTo(0, '#fff6dc');
    A.music('jungle', 0.75);
  };

  /* ---------- hooks called by entities ---------- */
  game.onPlayerDeath = function () {
    this.stats.deaths++;
    this.deathT = 0;
    this.telegraphs.length = 0;
    this.shake(6);
  };
  game.onEnemyDeath = function (e) {
    this.stats.kills++;
    this.cancelTelegraphs(e);
    if (this.map.onEnemyDeath) this.map.onEnemyDeath(this, e);
  };
  game.onBossPhase = function (n) { if (this.map.onBossPhase) this.map.onBossPhase(this, n); };
  game.onBossDefeated = function (b) {
    this.telegraphs.length = 0; this.hazards.length = 0; this.projectiles.length = 0;
    if (this.map.onBossDefeated) this.map.onBossDefeated(this, b);
  };

  /* ====================================================================== */
  /* camera                                                                  */
  /* ====================================================================== */
  function camTarget() {
    const p = game.player, f = game.focus, map = game.map;
    let x = (f ? f.x : p.x) - G.W / 2, y = (f ? f.y : p.y - 10) - G.H / 2;
    const mw = map.w * 16, mh = map.h * 16;
    x = mw <= G.W ? (mw - G.W) / 2 : G.clamp(x, 0, mw - G.W);
    y = mh <= G.H ? (mh - G.H) / 2 : G.clamp(y, 0, mh - G.H);
    return { x: x, y: y };
  }
  game.snapCamera = function () { const t = camTarget(); this.cam.x = t.x; this.cam.y = t.y; };

  /* ====================================================================== */
  /* update                                                                  */
  /* ====================================================================== */
  game.step = function (dt) {
    G.time += dt;
    this.stateT += dt;
    A.update(dt);
    if (I.hit('mute')) { A.muted = !A.muted; A.save(); }
    this.fade += G.clamp(this.fadeTarget - this.fade, -dt * 2, dt * 2);

    if (this.state === 'title' || this.state === 'victory') {
      UI.update(dt, this);
    } else if (this.state === 'gameover') {
      FX.update(dt);
      UI.update(dt, this);
    } else if (this.paused) {
      UI.update(dt, this);
    } else {
      this.stepPlay(dt);
    }
    I.endFrame();
  };

  game.stepPlay = function (dt) {
    const p = this.player, map = this.map;
    this.stats.time += dt;
    UI.tick(dt);
    if (I.hit('pause') && !p.dead) { I.consume('pause'); this.pause(); return; }
    if (UI.hudClick(this)) return;
    this.clickAttack = I.mouse.clicked && this.canControl();

    D.update(dt);
    this.stepScripts(dt);
    const frozen = D.active;
    let wdt = dt;
    if (this.stop > 0) { this.stop -= dt; wdt = 0; }

    if (!frozen && wdt > 0) {
      p.update(wdt, this);
      if (this.auto) this.autoWalk(wdt);
      for (const e of this.enemies) if (!e.dead) e.update(wdt, this);
      for (const o of this.projectiles) o.update(wdt, this);
      for (const o of this.pickups) o.update(wdt, this);
      this.enemies = this.enemies.filter((e) => !e.dead);
      this.projectiles = this.projectiles.filter((e) => !e.dead);
      this.pickups = this.pickups.filter((e) => !e.dead);
      this.stepTelegraphs(wdt);
      if (this.canControl()) { this.stepTriggers(); this.stepInteract(); }
      if (map.update) map.update(this, wdt);
    } else if (frozen) {
      p.hpLag += G.clamp(p.hp - p.hpLag, -dt * 40, dt * 400);
      p.moving = false;
    }
    // boss bar
    const b = this.boss;
    if (b && !b.dead && b.state !== 'sleep' && b.state !== 'throne') {
      this.bossBar = Math.min(1, this.bossBar + dt * 2);
      this.bossLag += G.clamp(b.hp - this.bossLag, -dt * 60, 1e9);
    } else this.bossBar = Math.max(0, this.bossBar - dt * 2);

    ambientParticles(this, dt);
    FX.update(dt);
    for (let i = this.flashes.length - 1; i >= 0; i--) { this.flashes[i].life -= dt; if (this.flashes[i].life <= 0) this.flashes.splice(i, 1); }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 14 - this.shakeAmt * dt * 4);
    const t = camTarget(), k = 1 - Math.exp(-dt * (this.focus ? 3.2 : 7));
    this.cam.x += (t.x - this.cam.x) * k; this.cam.y += (t.y - this.cam.y) * k;
    this.bars += G.clamp((this.scripts.length ? 1 : 0) - this.bars, -dt * 4, dt * 4);

    if (p.dead) {
      this.deathT += dt;
      if (this.deathT > 1.5 && this.state === 'play') {
        this.state = 'gameover'; this.stateT = 0; UI.reset(); UI.sel = 0;
        this.scripts.length = 0; D.stop();
        A.sfx('gameover');
      }
    }
  };

  game.autoWalk = function (dt) {
    const a = this.auto, p = this.player;
    const dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
    if (d < 2) { this.auto = null; p.moving = false; p.anim = 0; if (a.dir) p.dir = a.dir; return; }
    const sp = Math.min(d, (a.speed || 56) * dt);
    this.map.move(p, (dx / d) * sp, (dy / d) * sp, 5, 4);
    p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    a.t = (a.t || 0) + dt;
    p.moving = true; p.anim = a.t;
    if (a.t > (a.max || 6)) this.auto = null;
  };

  game.stepTelegraphs = function (dt) {
    const p = this.player;
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      if (t.owner && t.owner.dead) { this.telegraphs.splice(i, 1); continue; }
      t.t += dt;
      if (t.t >= t.dur) {
        this.telegraphs.splice(i, 1);
        if (t.fire) t.fire(t);
      }
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt; h.acc += dt;
      const s = FX.shape(h.shape), b = s.box;
      for (let k = 0; k < 3; k++) {
        const x = b[0] + Math.random() * (b[2] - b[0]), y = b[1] + Math.random() * (b[3] - b[1]);
        if (s.inside(x, y)) FX.spawn({ x: x, y: y, vy: -30 - Math.random() * 50, life: 0.4 + Math.random() * 0.4, col: Math.random() < 0.3 ? '#ffffff' : '#d9a8ff', col2: '#7d42c8', glow: true, drag: 0.5, size: Math.random() < 0.3 ? 2 : 1 });
      }
      if (h.acc >= h.tick) {
        h.acc = 0;
        if (!p.dead && s.inside(p.x, p.y - 2)) p.hurt(h.dmg, p.x + (Math.random() - 0.5), p.y + 4, this);
      }
      if (h.life <= 0) this.hazards.splice(i, 1);
    }
  };

  game.stepTriggers = function () {
    const p = this.player;
    for (const t of this.map.triggers) {
      if (t.done) continue;
      if (p.x < t.x || p.y < t.y || p.x >= t.x + t.w || p.y - 4 >= t.y + t.h) continue;
      if (t.when && !t.when(this)) continue;
      if (t.once) t.done = true;
      t.fn(this, t);
      if (this.cinematic()) break;
    }
  };
  game.stepInteract = function () {
    const p = this.player;
    const o = this.map.interactable(p.x, p.y - 6);
    this.near = o;
    if (o && I.hit('interact')) { I.consume('interact'); o.interact(this, o); }
  };

  /* ---------- ambient particles per theme ---------- */
  function ambientParticles(g, dt) {
    const kind = g.map.particles, cx = g.cam.x, cy = g.cam.y, W = G.W, H = G.H;
    const R = Math.random;
    if (kind === 'jungle') {
      if (R() < dt * 5) FX.spawn({ x: cx - 30 + R() * (W + 30), y: cy - 8 + R() * H * 0.7, vx: 8 + R() * 10, vy: 9 + R() * 9, life: 3 + R() * 2, col: ['#8bcc57', '#56a846', '#d8c060', '#33853b'][(R() * 4) | 0], sway: 16, drag: 0, steady: true });
      if (R() < dt * 5) FX.spawn({ x: cx + R() * W, y: cy + R() * H, vx: (R() - 0.5) * 8, vy: (R() - 0.5) * 8, life: 3 + R() * 3, col: '#e8ff9a', glow: true, wander: 50, blink: 3 + R() * 3, drag: 1.5, steady: true });
      if (R() < dt * 3) FX.spawn({ x: cx + R() * W, y: cy + R() * H, vx: 3, vy: -2 - R() * 3, life: 4, col: '#fff6c8', drag: 0, sway: 6, steady: true, blink: 2 });
    } else if (kind === 'courtyard') {
      if (R() < dt * 7) FX.spawn({ x: cx - 20 + R() * (W + 20), y: cy + R() * H, vx: 10 + R() * 14, vy: -2 + R() * 6, life: 3 + R() * 2, col: R() < 0.5 ? '#8a93b2' : '#5f6788', drag: 0, sway: 8, steady: true });
      if (R() < dt * 3) FX.spawn({ x: cx + R() * W, y: cy + R() * H, vy: -10 - R() * 10, life: 2.5 + R() * 2, col: '#b872ff', col2: '#7d42c8', glow: true, drag: 0, sway: 10, blink: 4, steady: true });
    } else if (kind === 'obsidian') {
      const n = g.map.id === 'throne' ? 16 : 9;
      if (R() < dt * n) FX.spawn({ x: cx + R() * W, y: cy + R() * (H + 20), vy: -8 - R() * 14, vx: (R() - 0.5) * 4, life: 3 + R() * 3, col: R() < 0.25 ? '#ecd0ff' : '#b872ff', col2: '#7d42c8', glow: true, drag: 0, sway: 9, blink: R() < 0.5 ? 3 : 0, steady: true });
    }
  }

  /* ====================================================================== */
  /* render                                                                  */
  /* ====================================================================== */
  function collectVisible(map, cx, cy) {
    const out = [];
    const r0 = Math.max(0, Math.floor(cy / 16) - 6), r1 = Math.min(map.h - 1, Math.floor((cy + G.H) / 16) + 8);
    const x0 = cx - 90, x1 = cx + G.W + 90;
    for (let r = r0; r <= r1; r++) {
      const row = map.rows[r];
      for (let i = 0; i < row.length; i++) { const o = row[i]; if (o.x > x0 && o.x < x1 && !o.hidden) out.push(o); }
    }
    return out;
  }

  function drawWater(map, cx, cy) {
    const pal = G.Terrain.PALS[map.theme];
    if (!pal) return;
    const col = map.theme === 'courtyard' ? '#7d42c8' : '#a6dde2', col2 = map.theme === 'courtyard' ? '#4c2a84' : '#5fb0c4';
    const tx0 = Math.max(0, Math.floor(cx / 16)), tx1 = Math.min(map.w - 1, Math.floor((cx + G.W) / 16));
    const ty0 = Math.max(0, Math.floor(cy / 16)), ty1 = Math.min(map.h - 1, Math.floor((cy + G.H) / 16));
    for (let ty = ty0; ty <= ty1; ty++)
      for (let tx = tx0; tx <= tx1; tx++) {
        if (map.t[ty * map.w + tx] !== T.WATER) continue;
        if (ty > 0 && map.t[(ty - 1) * map.w + tx] !== T.WATER) continue; // keep the bank shading clean
        const h = G.hash(tx, ty, 3), ph = (G.time * 0.5 + h * 9) % 3;
        if (ph > 1.4) continue;
        const x = tx * 16 - cx + 1 + Math.floor(h * 9) + Math.round(ph * 3), y = ty * 16 - cy + 2 + Math.floor(G.hash(tx, ty, 8) * 11);
        const w = ph < 0.3 || ph > 1.1 ? 2 : 4;
        ctx.fillStyle = col2; ctx.fillRect(Math.round(x), Math.round(y), w + 1, 1);
        ctx.fillStyle = col; ctx.fillRect(Math.round(x) + 1, Math.round(y), Math.max(1, w - 1), 1);
      }
  }

  game.renderWorld = function () {
    const map = this.map, p = this.player, W = G.W, H = G.H;
    const sh = this.shakeAmt;
    const cx = Math.round(this.cam.x + (sh ? (Math.random() - 0.5) * 2 * sh : 0)), cy = Math.round(this.cam.y + (sh ? (Math.random() - 0.5) * 2 * sh : 0));
    const time = G.time;
    const ter = G.Terrain.render(map);
    ctx.fillStyle = '#07050c';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(ter.ground, -cx, -cy);
    drawWater(map, cx, cy);

    // flat decals
    for (const o of map.decals) {
      if (o.hidden || o.x < cx - 200 || o.x > cx + W + 200 || o.y < cy - 60 || o.y > cy + H + 260) continue;
      G.drawProp(ctx, o, cx, cy, time);
    }

    // attack telegraphs + lingering hazards go to their own layer
    const tg = tele.g;
    const anyTele = this.telegraphs.length || this.hazards.length;
    if (anyTele) {
      tg.clearRect(0, 0, W, H);
      for (const h of this.hazards) { h.shape.t = h.shape.dur; FX.drawTelegraph(tg, cx, cy, h.shape); }
      for (const t of this.telegraphs) FX.drawTelegraph(tg, cx, cy, t);
      ctx.drawImage(tele, 0, 0);
    }

    // y-sorted props and actors
    const vis = collectVisible(map, cx, cy);
    const list = vis.slice();
    for (const e of this.enemies) list.push(e);
    for (const e of this.pickups) list.push(e);
    for (const e of this.projectiles) if (e.kind === 'rock') list.push(e);
    list.push(p);
    list.sort((a, b) => a.y - b.y);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.def) {
        const d = o.def;
        if (d.shadow) FX.shadow(ctx, o.x - cx, o.y - cy - 1, 5);
        if (d.tall && p.y < o.y - 2 && p.y > o.y - d.ay + 6 && Math.abs(p.x - o.x) < d.w * 0.45) {
          ctx.globalAlpha = 0.42;
          G.drawProp(ctx, o, cx, cy, time);
          ctx.globalAlpha = 1;
        } else G.drawProp(ctx, o, cx, cy, time);
      } else o.draw(ctx, cx, cy);
    }
    for (const t of this.telegraphs) if (t.draw) t.draw(ctx, cx, cy, t);
    if (map.drawOver) map.drawOver(ctx, cx, cy, this);
    FX.draw(ctx, cx, cy, false);

    // ---- lighting ----
    const L = FX.Light;
    L.begin(map.ambient);
    for (const l of map.lights) {
      if (l.off) continue;
      L.add(l.x - cx, l.y - cy, l.r, l.color, l.flicker ? 0.86 + Math.sin(time * 9 + l.phase) * 0.1 + Math.sin(time * 23 + l.phase * 3) * 0.04 : l.alpha);
    }
    for (const o of vis) {
      const d = o.def, l = d.light;
      if (!l || (d.lightIf && !d.lightIf(o))) continue;
      L.add(o.x + (l.dx || 0) - cx, o.y + (l.dy || 0) - cy, l.r, l.color, l.flicker ? 0.86 + Math.sin(time * 9 + o.phase) * 0.1 + Math.sin(time * 23 + o.phase * 3) * 0.04 : 1);
    }
    for (const e of this.enemies) {
      const l = e.light || (e.d && e.d.light);
      if (l) L.add(e.x - cx, e.y + (l.dy || -8) - cy, l.r, l.color, e.alpha === undefined ? 1 : e.alpha);
    }
    for (const e of this.projectiles) if (e.kind !== 'rock') L.add(e.x - cx, e.y - cy, 22, '#5a3a9a');
    for (const f of this.flashes) L.add(f.x - cx, f.y - cy, f.r, f.color, f.life / f.max);
    if (map.playerLight && !p.dead) L.add(p.x - cx, p.y - 8 - cy, map.playerLight.r, map.playerLight.color);
    L.apply(ctx);

    // ---- emissive pass (glows are never darkened) ----
    ctx.globalCompositeOperation = 'lighter';
    if (ter.emissive) {
      ctx.globalAlpha = (map.glowLevel === undefined ? 1 : map.glowLevel) * (0.72 + Math.sin(time * 1.4) * 0.2);
      ctx.drawImage(ter.emissive, -cx, -cy);
    }
    for (const o of vis) {
      const d = o.def;
      if (!d.glow && !d.glowFrames) continue;
      ctx.globalAlpha = (d.glowAlpha || 0.55) * (0.8 + Math.sin(time * 2.2 + o.phase) * 0.2) * (map.glowLevel === undefined ? 1 : map.glowLevel);
      G.drawPropGlow(ctx, o, cx, cy, time);
    }
    if (anyTele) { ctx.globalAlpha = 0.55; ctx.drawImage(tele, 0, 0); }
    ctx.globalAlpha = 1;
    FX.draw(ctx, cx, cy, true);
    ctx.globalCompositeOperation = 'source-over';
    for (const e of this.projectiles) if (e.kind !== 'rock') e.draw(ctx, cx, cy);

    // ---- atmosphere ----
    if (map.fog) {
      const f = map.fog;
      FX.drawFog(ctx, FX.fogTex(f.color, f.seed || 1), cx * 1.0 + time * (f.sx || 6), cy * 1.0 + time * (f.sy || 2), f.alpha);
      if (f.alpha2) FX.drawFog(ctx, FX.fogTex(f.color2 || f.color, (f.seed || 1) + 4), cx * 1.25 - time * (f.sx || 6) * 1.6, cy * 1.25 + 90, f.alpha2);
    }
    if (map.tint) { ctx.fillStyle = map.tint; ctx.fillRect(0, 0, W, H); }
    FX.drawTexts(ctx, cx, cy);
    if (this.near && this.canControl()) {
      const o = this.near, text = typeof o.prompt === 'function' ? o.prompt(this, o) : o.prompt || 'Inspect';
      UI.prompt(ctx, o.x + (o.ix || 0) - cx, o.y - (o.ph || o.def.ay + 16) - cy, text);
    }
    if (FX.vignette) ctx.drawImage(FX.vignette, 0, 0);
    if (map.overlay) map.overlay(ctx, this);
  };

  game.render = function () {
    const W = G.W, H = G.H;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (this.state === 'title') UI.drawTitle(ctx, this);
    else if (this.state === 'victory') UI.drawVictory(ctx, this);
    else {
      this.renderWorld();
      // cinematic bars
      if (this.bars > 0.01) {
        const bh = Math.round(this.bars * 16);
        ctx.fillStyle = '#07050c';
        ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
      }
      if (this.bars < 0.5 && this.state === 'play') UI.drawHUD(ctx, this);
      drawFade();
      D.draw(ctx);
      if (this.state === 'gameover') UI.drawGameOver(ctx, this);
      else if (this.paused) UI.drawOverlayMenu(ctx, this);
      this.debugText();
      return;
    }
    drawFade();
  };
  function drawFade() {
    if (game.fade <= 0.004) return;
    // stepped fade so even the transitions stay pixel art
    ctx.globalAlpha = Math.min(1, Math.round(game.fade * 8) / 8);
    ctx.fillStyle = game.fadeCol;
    ctx.fillRect(0, 0, G.W, G.H);
    ctx.globalAlpha = 1;
  }
  game.debugText = function () {
    if (G.debug && this.map && this.state === 'play') {
      const p = this.player;
      G.Font.draw(ctx, this.map.id + ' ' + Math.floor(p.x / 16) + ',' + Math.floor(p.y / 16) + '  e' + this.enemies.length + ' p' + FX.parts.length + (this.god ? ' GOD' : ''), 4, G.H - 36, '#8ff7a0');
    }
  };

  /* ====================================================================== */
  /* boot                                                                    */
  /* ====================================================================== */
  function resize() {
    const iw = window.innerWidth, ih = window.innerHeight;
    const scale = Math.max(1, Math.floor(Math.min(iw / 400, ih / 225)));
    G.scale = scale;
    G.W = Math.ceil(iw / scale); G.H = Math.ceil(ih / scale);
    canvas.width = G.W; canvas.height = G.H;
    canvas.style.width = G.W * scale + 'px';
    canvas.style.height = G.H * scale + 'px';
    ctx.imageSmoothingEnabled = false;
    tele = G.canvas(G.W, G.H);
    FX.Light.resize();
    FX.makeVignette();
    if (game.map) game.snapCamera();
  }

  let last = 0;
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (!game.manual) {
      try { game.step(dt); game.render(); }
      catch (e) { console.error(e); game.error = String(e && e.stack || e); }
    }
    requestAnimationFrame(loop);
  }

  G.boot = function () {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    game.canvas = canvas;
    A.init();
    I.attach(canvas);
    I.onFirstGesture = function () { A.unlock(); };
    window.addEventListener('resize', resize);
    resize();
    A.music('jungle', 0.7);
    game.fade = 1; game.fadeTo(0);
    const ld = document.getElementById('loading');
    if (ld) ld.remove();
    requestAnimationFrame(loop);
  };

  /* ---------- debug helpers (open the page with ?debug) ---------- */
  game.dbg = {
    tp: function (tx, ty) { game.player.x = tx * 16 + 8; game.player.y = ty * 16 + 12; game.snapCamera(); },
    go: function (id, at, flags) {
      if (game.state !== 'play') { game.newGame(); game.scripts.length = 0; D.stop(); }
      Object.assign(game.flags, flags || {});
      game.loadMap(id, at || 'start'); game.checkpoint(true); game.fade = 0; game.fadeTarget = 0;
    },
    run: function (sec, fps) { const n = Math.round(sec * (fps || 60)); for (let i = 0; i < n; i++) game.step(1 / (fps || 60)); game.render(); },
    skip: function () { for (let i = 0; i < 4000 && game.cinematic(); i++) { if (D.active) { D.chars = 999; D.lock = 0; I.pressed.Enter = true; } game.step(1 / 30); } game.render(); },
    key: function (code, on) { I.keys[code] = on !== false; if (on !== false) I.pressed[code] = true; },
  };
})();
