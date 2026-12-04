/* ==========================================================================
   dialogue.js — the dialogue box (portrait, name plate, typewriter text)
   and every line of story text in the game.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Font = G.Font;

  const VOICE = { Knight: 520, 'Obsidian King': 150, 'Mysterious Voice': 210, Narrator: 380, 'Fallen Sentinel': 300, Inscription: 340 };
  const NAME_COL = { Knight: '#cfe3ff', 'Obsidian King': '#d9a8ff', 'Mysterious Voice': '#b872ff', Narrator: '#ffe9b0', 'Fallen Sentinel': '#8ff7e2', Inscription: '#c9cdd6' };

  const D = (G.Dialogue = { active: false, lines: null, i: 0, chars: 0, onDone: null, lock: 0, shown: 0 });

  D.start = function (lines, onDone) {
    D.lines = lines.map((l) => ({ who: l.who || l[0], text: Font.clean(l.text || l[1]) }));
    D.i = 0; D.chars = 0; D.shown = 0;
    D.onDone = onDone || null;
    D.active = true;
    D.lock = 0.18; // swallow the key press that opened the box
    D.wrapW = 0;
  };
  D.stop = function () { D.active = false; D.lines = null; D.onDone = null; };

  D.update = function (dt) {
    if (!D.active) return;
    const I = G.Input, line = D.lines[D.i];
    D.lock = Math.max(0, D.lock - dt);
    const before = Math.floor(D.chars);
    if (D.chars < line.text.length) {
      const ch = line.text[Math.min(line.text.length - 1, before)];
      const slow = ch === '.' || ch === '!' || ch === '?' ? 0.14 : ch === ',' ? 0.35 : 1;
      D.chars = Math.min(line.text.length, D.chars + dt * 42 * slow);
      const now = Math.floor(D.chars);
      if (now !== before && now % 2 === 0 && line.text[now - 1] !== ' ') G.Audio.sfx('blip', (VOICE[line.who] || 400) * (0.94 + Math.random() * 0.12));
    }
    const press = D.lock <= 0 && (I.hit('confirm') || I.hit('interact') || I.mouse.clicked);
    I.consume('confirm'); I.consume('interact'); I.consume('attack');
    I.mouse.clicked = false;
    if (!press) return;
    if (D.chars < line.text.length) { D.chars = line.text.length; return; }
    D.i++; D.chars = 0;
    G.Audio.sfx('ui', 0, 0.6);
    if (D.i >= D.lines.length) {
      const cb = D.onDone;
      D.active = false; D.lines = null; D.onDone = null;
      if (cb) cb();
    }
  };

  /* pixel frame: dark translucent panel with a stepped two-tone border */
  D.panel = function (ctx, x, y, w, h, o) {
    o = o || {};
    ctx.fillStyle = o.fill || 'rgba(12,8,24,0.86)';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    const a = o.border || '#b9a0e8', b = o.border2 || '#4c2a84', k = '#07050c';
    ctx.fillStyle = k;
    ctx.fillRect(x + 2, y, w - 4, 1); ctx.fillRect(x + 2, y + h - 1, w - 4, 1);
    ctx.fillRect(x, y + 2, 1, h - 4); ctx.fillRect(x + w - 1, y + 2, 1, h - 4);
    ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + w - 2, y + 1, 1, 1); ctx.fillRect(x + 1, y + h - 2, 1, 1); ctx.fillRect(x + w - 2, y + h - 2, 1, 1);
    ctx.fillStyle = a;
    ctx.fillRect(x + 2, y + 1, w - 4, 1); ctx.fillRect(x + 1, y + 2, 1, h - 4);
    ctx.fillStyle = b;
    ctx.fillRect(x + 2, y + h - 2, w - 4, 1); ctx.fillRect(x + w - 2, y + 2, 1, h - 4);
    ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + 2, 1, h - 4);
    // corner studs
    ctx.fillStyle = o.stud || '#ffe36e';
    ctx.fillRect(x + 3, y + 3, 2, 2); ctx.fillRect(x + w - 5, y + 3, 2, 2); ctx.fillRect(x + 3, y + h - 5, 2, 2); ctx.fillRect(x + w - 5, y + h - 5, 2, 2);
  };

  D.draw = function (ctx) {
    if (!D.active) return;
    const line = D.lines[D.i];
    const w = Math.min(G.W - 12, 340), h = 54, x = Math.round((G.W - w) / 2), y = G.H - h - 6;
    D.panel(ctx, x, y, w, h);
    // portrait
    const por = G.Portraits[line.who] || G.Portraits.Narrator;
    const px = x + 7, py = y + 8;
    ctx.fillStyle = '#07050c'; ctx.fillRect(px - 1, py - 1, 38, 38);
    ctx.fillStyle = '#4c2a84'; ctx.fillRect(px, py, 36, 36);
    ctx.drawImage(por, px + 1, py + 1);
    // name plate above the box
    const name = line.who, nw = Font.width(name) + 14;
    D.panel(ctx, x + 6, y - 13, nw, 17, { fill: 'rgba(22,14,44,0.96)', stud: 'rgba(0,0,0,0)' });
    Font.draw(ctx, name, x + 13, y - 8, NAME_COL[name] || '#ffffff');
    // text
    const tw = w - 58, lines = Font.wrap(line.text, tw);
    let left = Math.floor(D.chars);
    const ty = y + (lines.length >= 4 ? 6 : lines.length === 3 ? 10 : 13);
    for (let i = 0; i < lines.length && left > 0; i++) {
      const s = lines[i].slice(0, left);
      Font.draw(ctx, s, x + 50, ty + i * 11, '#f3eedc');
      left -= lines[i].length + 1;
    }
    if (D.chars >= line.text.length && Math.floor(G.time * 3) % 2) {
      ctx.fillStyle = '#ffe36e';
      ctx.fillRect(x + w - 14, y + h - 11, 5, 1); ctx.fillRect(x + w - 13, y + h - 10, 3, 1); ctx.fillRect(x + w - 12, y + h - 9, 1, 1);
    }
  };

  /* ====================================================================== */
  /* STORY                                                                   */
  /* ====================================================================== */
  const N = 'Narrator', K = 'Knight', V = 'Mysterious Voice', O = 'Obsidian King', S = 'Fallen Sentinel', X = 'Inscription';
  const L = (who, text) => ({ who: who, text: text });

  G.Story = {
    intro: [
      L(N, 'Long ago, the kingdom of Valdris was ruled by a just and beloved king.'),
      L(N, 'But one night, a darkness fell upon the castle. The stones wept violet light, and the king was never seen again.'),
      L(N, 'A hundred years have passed. The jungle has swallowed the roads... and still, the castle weeps.'),
      L(K, 'So the old maps were true. The Forgotten Jungle.'),
      L(K, 'Somewhere beyond these trees stands the castle of the Obsidian King. I will not turn back now.'),
    ],
    sign: [L(X, 'EAST: the old king\'s road. Travelers, beware - goblins have made camp along it.')],
    fallen: [
      L(K, 'The storm has thrown these great trees across the road. No blade could cut through that.'),
      L(K, 'There must be another way around. The undergrowth looks thinner to the north.'),
    ],
    detour: [L(K, 'An old hunter\'s trail. It should bend back toward the road.')],
    camp: [
      L(K, 'Goblins. A whole war-camp of them, squatting across the king\'s road.'),
      L(K, 'They have barred the far gate. I will have to go through them.'),
    ],
    campClear: [L(K, 'The camp is quiet. The gate bar has fallen away - the road east is open.')],
    bridge: [
      L(K, 'The bridge is broken, and the river runs too deep and fast to wade.'),
      L(K, 'Three stout planks would mend it. The goblins must have dragged timber somewhere nearby.'),
    ],
    bridgeNeed: [L(K, 'Not enough timber yet. I need three planks to span the gap.')],
    bridgeFixed: [L(K, 'There. It will hold. Onward, to the ruins.')],
    plankFirst: [L(K, 'A sound plank of ironwood. This could mend a bridge.')],
    ruins: [
      L(K, 'These markings... They must be older than the kingdom itself.'),
      L(K, 'A sealed door, and three rune stones. Some rite must open the way.'),
    ],
    tablet: [
      L(X, 'When the day is done, the MOON rises first. In her wake, the STAR awakens. Only then may the SUN return.'),
      L(K, 'Moon, then star, then sun. An order for the rune stones.'),
    ],
    runeWrong: [L(K, 'The runes fade. That was not the order of the heavens.')],
    runeOpen: [L(K, 'The door grinds open. Whatever lies beyond has waited a long time.')],
    mural: [
      L(X, 'Here the first king swore his oath: "Should darkness ever come for Valdris, let it take me, and spare my people."'),
      L(K, 'An oath like that is a dangerous thing to be held to.'),
    ],
    guardianWake: [
      L(K, 'That statue... its eyes are burning.'),
      L(K, 'A guardian of stone, still keeping its watch. Then I must earn my passage.'),
    ],
    guardianDead: [
      L(K, 'Rest now, old sentinel. Your watch is ended.'),
      L(K, 'The vines are withering away. Beyond them... the castle road.'),
    ],
    relic: [L(K, 'The guardian\'s heartstone. It hums with a steady warmth. I feel stronger.')],

    gateArrive: [
      L(V, 'You have traveled far, little knight. Yet you know nothing of what awaits you.'),
      L(K, 'Show yourself!'),
      L(V, 'Come closer. Your fate awaits.'),
    ],
    sentinel: [
      L(S, 'Hold, traveler. It has been a hundred years since a living soul stood before these gates.'),
      L(K, 'A spirit? Who are you?'),
      L(S, 'I was captain of the gate, once. I stood here the night the darkness came for Valdris.'),
      L(S, 'Our king, Aldric, could not slay it. So he bound it instead - within the obsidian of his own throne. Within himself.'),
      L(S, 'The kingdom was spared. But the stone began to weep, and the man we loved was hollowed out. Only the Obsidian King remains.'),
      L(K, 'Then it is no tyrant I have come to slay. It is a prisoner.'),
      L(S, 'End his vigil, knight. The gate answers to two ancient mechanisms, in the ruined towers west and east. My old guard will not let you pass easily.'),
    ],
    sentinelAgain: [L(S, 'Two mechanisms, west and east. Wake them both and the gate will rise. Go with courage.')],
    sentinelDone: [L(S, 'The gate stands open. Free him, knight. Free us all.')],
    gateLocked: [L(K, 'The gate will not move. There are two great chains running off to the west and the east towers.')],
    mech1: [L(K, 'The gears are turning. One mechanism is awake - the other must be in the opposite tower.')],
    mech2: [L(K, 'Both mechanisms are turning. The gate is rising!')],
    gateOpen: [
      L(V, 'So. The little knight opens the door to his own grave.'),
      L(K, 'I have heard braver threats from goblins.'),
    ],

    castleEnter: [
      L(K, 'The walls are weeping. Violet light, running down the stone like tears.'),
      L(V, 'Every stone here remembers. Every stone grieves. Soon you will, too.'),
    ],
    sealed: [L(K, 'A seal of violet fire bars the inner door. Its light flows in from the east - from some sanctum of crystals.')],
    sanctumLocked: [L(K, 'Locked fast. The keyhole is shaped like a faceted gem. A key like that would be kept under guard - the armory, perhaps.')],
    sanctumOpen: [L(K, 'The Sanctum Key turns. The door swings wide.')],
    key: [L(K, 'A key of black glass - the Sanctum Key.')],
    sanctum: [
      L(K, 'Five crystals in a ring. Dark, most of them. When I strike one, its neighbours answer.'),
      L(K, 'If all five were made to shine together...'),
    ],
    otablet: [L(X, 'Five tears for five sorrows. Strike one and its neighbours weep with it. When all five shine as one, the seal shall break.')],
    sanctumSolved: [L(K, 'All five are shining. I can hear the seal breaking in the great hall!')],
    guardroom: [L(V, 'My knights never abandoned their posts. Not in life. Not after.')],
    guardroomClear: [L(K, 'They fought as men who had forgotten how to stop. The way to the throne is open.')],
    hallway: [
      L(V, 'I can hear your heart, little knight. It beats so loudly.'),
      L(V, 'Once, mine did too.'),
    ],
    hallway2: [
      L(K, 'You are Aldric. The king who bound the darkness.'),
      L(V, 'Aldric is a name the stones have forgotten. Come. See what remains.'),
    ],
    greatdoor: [L(K, 'The throne room. Whatever he was, whatever he is now - this ends tonight.')],

    preBoss: [
      L(O, 'Another fool dares enter my kingdom?'),
      L(K, 'I have come to end your reign.'),
      L(O, 'Then come. Let the darkness consume you.'),
    ],
    retryBoss: [
      L(O, 'Again you rise. Again you will fall.'),
    ],
    postBoss: [
      L(O, 'Impossible... The kingdom... is finally free...'),
      L(K, 'May your kingdom rest in peace.'),
    ],
    ending: [
      L(N, 'As the Obsidian King fell, the crying stones grew silent. The violet light faded from the walls, and for the first time in a hundred years, the castle slept.'),
      L(N, 'By morning the jungle mist had lifted. Sunlight touched the towers of Valdris once more.'),
      L(N, 'And the knight walked home along the old king\'s road - which was, at last, only a road.'),
    ],
  };

  G.CONTROLS = [
    ['WASD / Arrows', 'Move'],
    ['Space / Left Click', 'Swing sword'],
    ['Shift', 'Dodge roll'],
    ['E', 'Interact'],
    ['Q', 'Drink healing potion'],
    ['Enter / Space', 'Advance dialogue'],
    ['Esc', 'Pause'],
    ['M', 'Mute sound'],
  ];
})();
