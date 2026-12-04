/* ==========================================================================
   THE CURSE OF THE OBSIDIAN KING — core.js
   Global namespace, math helpers, seeded noise, canvas helpers and input.
   ========================================================================== */
(function () {
  'use strict';

  const G = (window.G = {
    TILE: 16,
    W: 480, // internal (pixel-art) resolution, recomputed on resize
    H: 270,
    scale: 3,
    time: 0,
    debug: /[?&]debug/.test(location.search),
  });

  /* ---------- math ---------- */
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  G.angDiff = (a, b) => {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  G.ease = (t) => t * t * (3 - 2 * t);

  /* ---------- seeded randomness ---------- */
  G.rng = function (seed) {
    let s = seed >>> 0;
    const f = function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + f() * (b - a);
    f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    return f;
  };

  // Stateless integer hash -> [0,1)
  G.hash = function (x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  // Smooth value noise
  G.noise = function (x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = G.hash(xi, yi, s), b = G.hash(xi + 1, yi, s);
    const c = G.hash(xi, yi + 1, s), d = G.hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  G.fbm = (x, y, s) =>
    G.noise(x, y, s) * 0.6 + G.noise(x * 2.1, y * 2.1, s + 7) * 0.28 + G.noise(x * 4.3, y * 4.3, s + 13) * 0.12;

  /* ---------- canvas ---------- */
  G.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0);
    c.height = Math.max(1, h | 0);
    c.g = c.getContext('2d');
    c.g.imageSmoothingEnabled = false;
    return c;
  };

  /* ---------- input ---------- */
  const ACTIONS = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    attack: ['Space'],
    interact: ['KeyE'],
    confirm: ['Enter', 'Space'],
    pause: ['Escape'],
    potion: ['KeyQ'],
    roll: ['ShiftLeft', 'ShiftRight'],
    mute: ['KeyM'],
  };

  const Input = (G.Input = {
    keys: {},
    pressed: {},
    mouse: { x: 0, y: 0, down: false, clicked: false },
    anyPressed: false,
    onFirstGesture: null,
    _gestured: false,

    down(action) {
      const list = ACTIONS[action];
      for (let i = 0; i < list.length; i++) if (this.keys[list[i]]) return true;
      return false;
    },
    hit(action) {
      const list = ACTIONS[action];
      for (let i = 0; i < list.length; i++) if (this.pressed[list[i]]) return true;
      return false;
    },
    consume(action) {
      const list = ACTIONS[action];
      for (let i = 0; i < list.length; i++) this.pressed[list[i]] = false;
    },
    endFrame() {
      this.pressed = {};
      this.mouse.clicked = false;
      this.anyPressed = false;
    },
    _gesture() {
      if (!this._gestured) {
        this._gestured = true;
        if (this.onFirstGesture) this.onFirstGesture();
      }
    },
    attach(canvas) {
      const self = this;
      window.addEventListener('keydown', function (e) {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].indexOf(e.code) >= 0) e.preventDefault();
        if (!e.repeat) {
          self.pressed[e.code] = true;
          self.anyPressed = true;
        }
        self.keys[e.code] = true;
        self._gesture();
      });
      window.addEventListener('keyup', function (e) {
        self.keys[e.code] = false;
      });
      window.addEventListener('blur', function () {
        self.keys = {};
        self.mouse.down = false;
      });
      const pos = function (e) {
        const r = canvas.getBoundingClientRect();
        self.mouse.x = ((e.clientX - r.left) / r.width) * G.W;
        self.mouse.y = ((e.clientY - r.top) / r.height) * G.H;
      };
      window.addEventListener('mousemove', pos);
      canvas.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        pos(e);
        self.mouse.down = true;
        self.mouse.clicked = true;
        self._gesture();
        e.preventDefault();
      });
      window.addEventListener('mouseup', function () {
        self.mouse.down = false;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    },
  });
})();
