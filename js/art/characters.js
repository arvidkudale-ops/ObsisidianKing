/* ==========================================================================
   art/characters.js — hand-pixelled character sprites.
   Knight (4 directions, walk cycle), goblins, slime, skeleton, cursed guard,
   wraith, the Jungle Guardian and the Obsidian King, plus their weapons.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.G, Art = G.Art;
  const S = (G.Sprites = {});

  const build = (body, legs, o) => legs.map((l) => Art.sprite(body.concat(l), o));

  /* ------------------------------------------------------------------ */
  /* THE KNIGHT                                                          */
  /* ------------------------------------------------------------------ */
  const KD = [
    '......Rr......',
    '.....RRRr.....',
    '...dsSRrSsd...',
    '..dSWWSSSSsd..',
    '..sWSSSSSSSd..',
    '..sSSSSSSSsd..',
    '..skkkSSkkkd..',
    '..sSSsSSsSsd..',
    '..dsSsSSsSdD..',
    '...ddssssdD...',
    '.DsdDDggDDBBb.',
    '.sSdsSSSSdBLBb',
    '.sdDsSSSsdBLBb',
    '..FDnnGnnDBBBb',
    '...DsSddSsDBb.',
  ];
  const KD_L = [
    ['...dSs..sSd...', '...dSs..sSd...', '...zMM..MMz...', '...zzz..zzz...'],
    ['...dSs..sSd...', '...dSs..zMM...', '...zMM..zzz...', '...zzz........'],
    ['...dSs..sSd...', '...MMz..sSd...', '...zzz..MMz...', '........zzz...'],
  ];
  const KU = [
    '......rR......',
    '.....rRRR.....',
    '...dsSrRSsd...',
    '..dSSSSSSSsd..',
    '..sSSSSSSSSd..',
    '..sSSSSSSSsd..',
    '..sSSSSSSSsd..',
    '..sSsSSSSsSd..',
    '..dssSSSSssD..',
    '...dddssdDD...',
    '.bBBRRRRRRDsD.',
    'bBLBRRRRRRrSs.',
    'bBLBRRRRRrrds.',
    'bBBBrRRRRrrDF.',
    '.bBrrRRRrrmD..',
  ];
  const KU_L = [
    ['...dSrrrmSd...', '...dSs..sSd...', '...zMM..MMz...', '...zzz..zzz...'],
    ['...dSrrrmSd...', '...dSs..zMM...', '...zMM..zzz...', '...zzz........'],
    ['...dSrrrmSd...', '...MMz..sSd...', '...zzz..MMz...', '........zzz...'],
  ];
  const KR = [
    '...rR.......',
    '..rRRR......',
    '..rdsSSSd...',
    '.rdSWWSSSd..',
    '..sWSSSSSSd.',
    '..sSSSSSSSd.',
    '..sSSSSkkkd.',
    '..sSSSsSSSd.',
    '..dsSSsSsdD.',
    '...ddsssdD..',
    '..rDsSSdD...',
    '.rRdSWSsBBb.',
    '.rRdsSsBLLBb',
    '.rrDnnGBLLBb',
    '..rdsSdBBBb.',
  ];
  const KR_L = [
    ['...dSsSd....', '...dSsSd....', '...zMMMz....', '...zzzzzz...'],
    ['...dSsSd....', '..dSs.sSd...', '..zMz..MMz..', '.zzz...zzzz.'],
    ['...dSsSd....', '....dSs.....', '....zMM.....', '....zzzz....'],
  ];

  S.knight = {
    down: build(KD, KD_L, { name: 'knight-d' }),
    up: build(KU, KU_L, { name: 'knight-u' }),
    right: build(KR, KR_L, { name: 'knight-r' }),
  };
  S.knight.left = S.knight.right.map(Art.flipH);
  S.knight.dead = Art.rot90(S.knight.right[0]);
  S.knight.walkSeq = [1, 0, 2, 0];

  /* ------------------------------------------------------------------ */
  /* WEAPONS (rasterised per angle)                                      */
  /* ------------------------------------------------------------------ */
  const P = Art.PAL;
  S.weapons = {
    sword: Art.weapon(17, function (u, v) {
      const a = Math.abs(v);
      if (u >= -4.2 && u < -3 && a < 1.3) return P.G;
      if (u >= -3 && u < 0 && a < 0.9) return P.n;
      if (u >= 0 && u < 1.6 && a < 3.3) return a > 2 ? P.g : P.G;
      if (u >= 1.6 && u < 14) {
        const hw = u > 11.5 ? (14 - u) * 0.62 : 1.55;
        if (a < hw) return v < -0.35 ? P.W : v > 0.6 ? P.s : P.S;
      }
      return null;
    }),
    club: Art.weapon(13, function (u, v) {
      const a = Math.abs(v);
      if (u >= -2 && u < 4 && a < 0.9) return P.n;
      if (u >= 4 && u < 10) {
        const hw = 1.2 + (u - 4) * 0.28;
        if (a < hw) return v < -0.4 ? P.U : v > 0.9 ? P.n : P.N;
      }
      if (u >= 6.5 && u < 7.5 && a < 3.4 && a > 2) return P.i; // spike
      return null;
    }),
    spear: Art.weapon(20, function (u, v) {
      const a = Math.abs(v);
      if (u >= -6 && u < 12 && a < 0.8) return u % 5 < 1 ? P.n : P.N;
      if (u >= 11 && u < 12.5 && a < 1.8) return P.r;
      if (u >= 12.5 && u < 18) {
        const hw = u < 14 ? 2.2 : (18 - u) * 0.55;
        if (a < hw) return v < 0 ? P.S : P.s;
      }
      return null;
    }),
    rusty: Art.weapon(15, function (u, v) {
      const a = Math.abs(v);
      if (u >= -3 && u < 0 && a < 0.9) return P.u;
      if (u >= 0 && u < 1.4 && a < 2.6) return P.h;
      if (u >= 1.4 && u < 12) {
        const hw = u > 10 ? (12 - u) * 0.7 : 1.4;
        if (a < hw) return G.hash(Math.floor(u), 3, 1) > 0.7 ? P.N : v < 0 ? P.T : P.t;
      }
      return null;
    }),
    great: Art.weapon(22, function (u, v) {
      const a = Math.abs(v);
      if (u >= -5 && u < 0 && a < 1) return P.Z;
      if (u >= -6.4 && u < -5 && a < 1.6) return P.q;
      if (u >= 0 && u < 2 && a < 4.6) return a > 3 ? P.z : P.M;
      if (u >= 2 && u < 19) {
        const hw = u > 15.5 ? (19 - u) * 0.66 : 2.4;
        if (a < hw) return a < 0.6 ? P.z : v < 0 ? P.t : P.M;
      }
      return null;
    }),
    dark: Art.weapon(22, function (u, v) {
      const a = Math.abs(v);
      if (u >= -5 && u < 0 && a < 1) return P.K;
      if (u >= -6.4 && u < -5 && a < 1.6) return P.P;
      if (u >= 0 && u < 2 && a < 4.6) return a > 3 ? P.Q : P.q;
      if (u >= 2 && u < 19) {
        const hw = u > 15.5 ? (19 - u) * 0.66 : 2.4;
        if (a < hw) return a < 0.6 ? P.P : v < 0 ? P.q : P.Q;
      }
      return null;
    }, { outline: '#120d1c' }),
    // The Obsidian King's greatsword
    king: Art.weapon(46, function (u, v) {
      const a = Math.abs(v);
      if (u >= -9 && u < -7 && a < 2.4) return a < 1 ? P.V : P.P; // pommel gem
      if (u >= -7 && u < 0 && a < 1.3) return u % 2 < 1 ? P.Q : P.v;
      if (u >= 0 && u < 3) {
        const hw = 8.5 - Math.abs(u - 1.5) * 1.2;
        if (a < hw) return a > 6 ? P.p : a < 1.5 ? P.P : P.Q;
      }
      if (u >= 3 && u < 42) {
        const hw = u > 35 ? (42 - u) * 0.5 : 3.5 - (u > 6 ? 0 : (6 - u) * 0.3);
        if (a < hw) {
          if (a < 0.7) return (u * 0.5) % 4 < 3 ? P.V : P.P; // glowing core
          if (a < 1.6) return P.p;
          return v < 0 ? P.q : P.Q;
        }
      }
      return null;
    }, { outline: '#5a2f9a', steps: 32 }),
  };

  /* ------------------------------------------------------------------ */
  /* SLIME                                                               */
  /* ------------------------------------------------------------------ */
  const slimePal = { A: '#8ff0c0', a: '#3fc48f', e: '#1f8a6a', W: '#eafff5' };
  S.slime = [
    Art.sprite([
      '....AAAA....',
      '..AAAAAAAa..',
      '.AAWAAAAAAa.',
      '.AWAAAAAAAae',
      'aAAAkAAkAAae',
      'aAAAkAAkAaae',
      'aaAAAAAAaaae',
      '.eaaaaaaaee.',
      '..eeeeeeee..',
    ], { pal: slimePal, name: 'slime0' }),
    Art.sprite([
      '............',
      '............',
      '...AAAAAA...',
      '.AAWAAAAAAa.',
      'aAWAAAAAAAae',
      'aAAAkAAkAaae',
      'aaAAkAAkaaae',
      'eaaaaaaaaaee',
      '.eeeeeeeeee.',
    ], { pal: slimePal, name: 'slime1' }),
  ];

  /* ------------------------------------------------------------------ */
  /* GOBLINS (grunt / spear / slinger share a body, different garb)      */
  /* ------------------------------------------------------------------ */
  const GOB = [
    '....eaaaae....',
    'A..eaAAAAae..A',
    'aAeaAAAAAAaeAa',
    'eaaaAAAAAAaaae',
    '.eeaYkAAYkaee.',
    '...aaAaaAaae..',
    '...eakIkIkae..',
    '....eaaaaee...',
    '...nNNaaNNn...',
    '..anNNNNNNna..',
    '..aenNNNNnea..',
    '..A.nuuuun.A..',
  ];
  const GOB_L = [
    ['....ae..ae....', '....ae..ae....', '...eee..eee...'],
    ['....ae..ae....', '....ae..eee...', '...eee........'],
    ['....ae..ae....', '...eee..ae....', '........eee...'],
  ];
  S.goblin = build(GOB, GOB_L, { name: 'goblin' });
  S.goblinSpear = build(GOB, GOB_L, { name: 'goblinS', pal: { N: '#b53b3b', n: '#7a2430', u: '#f6cf4f' } });
  S.goblinSling = build(GOB, GOB_L, { name: 'goblinR', pal: { N: '#5f6f9a', n: '#3d4870', u: '#2a2f4a' } });

  /* ------------------------------------------------------------------ */
  /* SKELETON                                                            */
  /* ------------------------------------------------------------------ */
  const SK = [
    '...IIIIII...',
    '..IIIIIIIi..',
    '..IIIIIIIi..',
    '..IkkIIkki..',
    '..IkPIIPki..',
    '..iIIkkIIj..',
    '...iIIIIj...',
    '...IkIkIj...',
    '....jiij....',
    '.iIiIIIIiIi.',
    '.I.jIkkIj.I.',
    '.i.iIIIIi.i.',
    '.I..jkkj..I.',
    '....iIIi....',
  ];
  const SK_L = [
    ['....I..I....', '....i..i....', '...jI..Ij...'],
    ['....I..I....', '....i..Ij...', '...jI.......'],
    ['....I..I....', '...jI..i....', '.......Ij...'],
  ];
  S.skeleton = build(SK, SK_L, { name: 'skeleton' });

  /* ------------------------------------------------------------------ */
  /* CURSED GUARD / OBSIDIAN KNIGHT                                      */
  /* ------------------------------------------------------------------ */
  const GD = [
    '..z........z..',
    '..zM......Mz..',
    '...zMMMMMMz...',
    '..zMttMMMMMz..',
    '..MtMMMMMMMz..',
    '..MMMMMMMMMz..',
    '..MPPkMMkPPz..',
    '..MMMzMMzMMz..',
    '..zMMzMMzMzZ..',
    '...zzMMMMzZ...',
    '.zMMzZqqZzMMz.',
    'zMtMzMMMMzMtMz',
    'zMMzMMtMMMzMMz',
    '.zz.zqqqqz.zz.',
    '....zMMMMz....',
  ];
  const GD_L = [
    ['...zMM..MMz...', '...zMM..MMz...', '...ZZZ..ZZZ...', '...ZZZ..ZZZ...'],
    ['...zMM..MMz...', '...zMM..ZZZ...', '...ZZZ..ZZZ...', '...ZZZ........'],
    ['...zMM..MMz...', '...ZZZ..MMz...', '...ZZZ..ZZZ...', '........ZZZ...'],
  ];
  S.guard = build(GD, GD_L, { name: 'guard' });
  S.oknight = build(GD, GD_L, {
    name: 'oknight',
    pal: { M: '#3a2466', t: '#7d42c8', z: '#22143c', Z: '#120d1c', q: '#b872ff', P: '#ecd0ff' },
    outline: '#0a0612',
  });

  /* ------------------------------------------------------------------ */
  /* WRAITH                                                              */
  /* ------------------------------------------------------------------ */
  const WR_TOP = [
    '....qqqq....',
    '...qppppq...',
    '..qppqqppq..',
    '..qpQvvQpq..',
    '..qQvVvVvq..',
    '..qQvvvvQq..',
    '..qpQvvQpq..',
    '.qppqQQqppq.',
    'qppqqppqqppq',
    'qpq.qppq.qpq',
    'Qq..qppq..qQ',
  ];
  S.wraith = [
    Art.sprite(WR_TOP.concat(['....qppq....', '...qpppq....', '...qppqq....', '...QqpqQ....', '....qqQ.....', '....Qq......', '.....Q......']), { name: 'wraith0', outline: '#0a0612' }),
    Art.sprite(WR_TOP.concat(['....qppq....', '....qpppq...', '....qqppq...', '....QqpqQ...', '.....Qqq....', '......qQ....', '......Q.....']), { name: 'wraith1', outline: '#0a0612' }),
  ];

  /* ------------------------------------------------------------------ */
  /* THE JUNGLE GUARDIAN — moss-eaten stone colossus (mirrored halves)   */
  /* ------------------------------------------------------------------ */
  const GUARD_HALF = [
    '...........eaaAAa',
    '..........eaAAaTT',
    '..........hTTTTTt',
    '..........hTtttTt',
    '..........hTCCktT',
    '..........htCCktT',
    '..........HhttttT',
    '...........Hhkkkk',
    '....eaae...Hhhttt',
    '..eaaAAaaehHHhhhh',
    '.eaAaaTTTTthHHHHH',
    '.hTTTTTTTtthtTTTT',
    'hTTtTTTTtthhTTTtT',
    'hTTtTTTTtthtTTTTt',
    'hTttTTTtthhtTTtcC',
    'hTtttTtthhHtTtcCC',
    'hhttttthhH.htTtcC',
    'hhttttthhH.htTtcc',
    '.hhtttthH..htTttc',
    '.hTtttthH..hhtTtt',
    '.hTTttthH...hhttt',
    '.hTTttthH...hhttt',
    'hTTtttthH..HhhhhH',
    'hTtttthhH.hTTTth.',
    'hTaetthH..hTTtth.',
    'hTTaethH..hTtttH.',
    'hTTTtthH..hTtttH.',
    'hTTTtthH..hTttth.',
    'hTtTtthH.hTTttth.',
    'HhTtthH.hTTTtthH.',
    '.HhhhH..HhhhhhhH.',
  ];
  S.guardian = {
    awake: Art.sprite(GUARD_HALF, { mirror: true, name: 'guardian' }),
    asleep: Art.sprite(GUARD_HALF, { mirror: true, name: 'guardian-s', pal: { C: '#444859', c: '#62677a' } }),
    rage: Art.sprite(GUARD_HALF, { mirror: true, name: 'guardian-r', pal: { C: '#ffe36e', c: '#f29b30' } }),
  };

  /* ------------------------------------------------------------------ */
  /* THE OBSIDIAN KING (mirrored halves, 48 x 49)                        */
  /* ------------------------------------------------------------------ */
  const KING_HALF = [
    '............q...........',
    '............qq..........',
    '............qpq.......qq',
    '.............qpq......qp',
    '.............qppq....qpP',
    '..............qppq...qpV',
    '..............vqppqqqppV',
    '...............vqpppqppp',
    '...............vqqqqqqqq',
    '...............vQQQQQQQQ',
    '..............vQQQvvvvQQ',
    '..............vQQvVVPvvQ',
    '..............vQQvvPPvvQ',
    '..............vqQQvvvvQq',
    '...............vqQQQQQqp',
    '.....q...q.....vvQQQvQqp',
    '....qpq.qpq.....vvQQvQQq',
    '....qppqqppq..qqqvvvvvvv',
    '...vqpppppppqqppqqQQQQQQ',
    '..vqpPPpppppqqqqQqQQQQQq',
    '.vqpPVPppppqqqQQQQqQQQqp',
    '.vqpPPppppqqqQQQvvQQqQpP',
    '.vqqppppqqqQQQQvvvQQQqpV',
    '..vqqqqqqQQQQvvvKvQQQqPV',
    '...vvQQQQQvvvvKKvQQQQqpV',
    '....vqqqQQvKKK.vQQQQQQqp',
    '....vqppqQQvK..vqQQQQQQq',
    '....vqpPpqQvK..vvQQQQQQQ',
    '....vqppqqQvK...vqqqqqqq',
    '....vqqqqQQvK...vqpPpqpP',
    '....vQqqQQvKK...vvqqqqqq',
    '.....vQQQvvKK...vQQQvvQQ',
    '.....vqpqqvKK..vQQQQvvQQ',
    '.....vqppqvKK..vQQqQQvvQ',
    '......vqqvKKK..vQQqqQQvv',
    '.......vvKKKK.KvQQQqQQQv',
    '........KKKKKKvvqQQQqQQv',
    '.......KKvvKKKvvqQQQqQv.',
    '......KKvvvKKKvqQQpQqQv.',
    '.....KKvvQvvKKvqQpPpQqv.',
    '....KKvvQQvvKKvqQQpQQqv.',
    '....KvvQQvvvKK.vqQQQQv..',
    '...KKvvQQvvKKK.vqQQQQv..',
    '...KvvQQvvvKK..vqQQQQv..',
    '..KKvvQvvvKKK..vQQQQQv..',
    '..KvvQvvvKKK..vqQQQQQv..',
    '.KKvvvvvKKK...vqqQQQqqv.',
    '.KvKvvKvKK...vqpqqQQQqv.',
    '.K.K.KK.K....vvvvvvvvvv.',
  ];
  S.king = {
    body: Art.sprite(KING_HALF, { mirror: true, name: 'king', outline: '#5a2f9a' }),
    // weakened: eyes and core dim
    dim: Art.sprite(KING_HALF, { mirror: true, name: 'king-dim', outline: '#2e1a54', pal: { V: '#7d42c8', P: '#4c2a84', p: '#3a2466' } }),
  };

  /* ------------------------------------------------------------------ */
  /* ITEMS & ICONS                                                       */
  /* ------------------------------------------------------------------ */
  S.items = {
    potion: Art.sprite([
      '...UU...',
      '..sSSs..',
      '...SS...',
      '..sRRs..',
      '.sRRRRs.',
      'sRWRRRrs',
      'sRWRRRrs',
      'sRRRRrrs',
      '.srrrrs.',
      '..ssss..',
    ], { name: 'potion' }),
    plank: Art.sprite([
      '..UUUUUUUUUU..',
      '.UNNNNNNNNNNn.',
      'UNnNNNNnNNNNNn',
      'UNNNNnNNNNnNNn',
      'UNNnNNNNNNNNNn',
      '.nnnnnnnnnnnn.',
    ], { name: 'plank' }),
    key: Art.sprite([
      '..VPP..',
      '.V...p.',
      '.P...p.',
      '.P...p.',
      '..Ppp..',
      '...P...',
      '...P...',
      '...Pp..',
      '...P...',
      '...Pp..',
    ], { name: 'key' }),
    heart: Art.sprite([
      '.RR.RR.',
      'RWRRRRr',
      'RRRRRRr',
      '.RRRRr.',
      '..RRr..',
      '...r...',
    ], { name: 'heart' }),
    sword: Art.sprite([
      '.......SW.',
      '......SWS.',
      '.....SWS..',
      '....SWS...',
      '...SWS....',
      '.g.SS.....',
      '..gg......',
      '.Ngg......',
      'N..g......',
    ], { name: 'isword' }),
    shield: Art.sprite([
      'bBBBBBBBBb',
      'BLLBGGBBBb',
      'BLBBGGBBBb',
      'BBGGGGGGBb',
      'BBGGGGGGBb',
      'BBBBGGBBBb',
      '.BBBGGBBb.',
      '.bBBGGBb..',
      '..bBBBb...',
      '...bbb....',
    ], { name: 'ishield' }),
    relic: Art.sprite([
      '...CC...',
      '..CWCc..',
      '.CWCCcc.',
      'CCCCcccl',
      '.cCccll.',
      '..ccll..',
      '...ll...',
    ], { name: 'relic' }),
  };
})();
