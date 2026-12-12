// Gambit Hand — unit tests and a greedy bot for balance simulation.
(function (root) {
  'use strict';
  const G = root.GH, D = root.GH_DATA;

  // ---------------- tests ----------------
  function runTests() {
    const res = [];
    const t = (name, fn) => { try { const r = fn(); res.push({ name, ok: r !== false }); } catch (e) { res.push({ name, ok: false, err: String(e && e.stack || e) }); } };
    const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); return true; };
    const C = (r, s) => ({ rank: r, suit: s });
    const Dd = r => ({ rank: r, suit: null, die: true });
    const ev = items => G.evaluate(items, {});
    // hand evaluation
    t('pair', () => eq(ev([C(7, 'S'), C(7, 'H')]).id, 'pair'));
    t('high card', () => eq(ev([C(9, 'S')]).id, 'high'));
    t('kicker not allowed', () => eq(ev([C(7, 'S'), C(7, 'H'), C(2, 'D')]).ok, false));
    t('two pair', () => eq(ev([C(5, 'S'), C(5, 'H'), C(13, 'D'), C(13, 'H')]).id, 'twopair'));
    t('trips', () => eq(ev([C(9, 'S'), C(9, 'H'), C(9, 'D')]).id, 'trips'));
    t('quads', () => eq(ev([C(9, 'S'), C(9, 'H'), C(9, 'D'), C(9, 'C')]).id, 'quads'));
    t('straight ace low', () => { const h = ev([C(14, 'S'), C(2, 'H'), C(3, 'D'), C(4, 'C'), C(5, 'S')]); return eq([h.id, h.top], ['straight', 5]); });
    t('straight ace high', () => { const h = ev([C(10, 'S'), C(11, 'H'), C(12, 'D'), C(13, 'C'), C(14, 'S')]); return eq([h.id, h.top], ['straight', 14]); });
    t('no wraparound straight', () => eq(ev([C(12, 'S'), C(13, 'H'), C(14, 'D'), C(2, 'C'), C(3, 'S')]).ok, false));
    t('flush', () => eq(ev([C(2, 'H'), C(5, 'H'), C(9, 'H'), C(11, 'H'), C(13, 'H')]).id, 'flush'));
    t('flush suit', () => eq(ev([C(2, 'H'), C(5, 'H'), C(9, 'H'), C(11, 'H'), C(13, 'H')]).suit, 'H'));
    t('die breaks flush', () => eq(ev([C(2, 'H'), C(5, 'H'), C(9, 'H'), C(11, 'H'), Dd(6)]).ok, false));
    t('straight flush', () => eq(ev([C(5, 'S'), C(6, 'S'), C(7, 'S'), C(8, 'S'), C(9, 'S')]).id, 'sflush'));
    t('die completes straight (not flush)', () => eq(ev([C(5, 'S'), C(6, 'S'), C(7, 'S'), C(8, 'S'), Dd(4)]).id, 'straight'));
    t('full house with die', () => eq(ev([C(5, 'H'), C(5, 'C'), Dd(5), C(13, 'D'), C(13, 'H')]).id, 'fullhouse'));
    t('full house groups', () => eq(ev([C(5, 'H'), C(5, 'C'), Dd(5), C(13, 'D'), C(13, 'H')]).groups.map(g => g.r), [5, 13]));
    t('dice-only invalid', () => eq(ev([Dd(3), Dd(3)]).ok, false));
    t('3 dice invalid', () => eq(ev([C(3, 'S'), Dd(3), Dd(3), Dd(3)]).ok, false));
    t('6 items invalid', () => eq(ev([C(2, 'S'), C(3, 'S'), C(4, 'S'), C(5, 'S'), C(6, 'S'), C(7, 'S')]).ok, false));
    t('die ace counts as A', () => eq(ev([C(14, 'S'), Dd(G.faceRank(1))]).id, 'pair'));

    // movement
    const blank = () => { const s = G.newBattle({ encounter: 'raid', seed: 5 }); s.pieces = []; s.stones = []; s.intents = {}; return s; };
    const put = (s, type, side, at, extra) => { const q = G.parseSq(at); const p = Object.assign({ id: s.nextId++, type, side, x: q.x, y: q.y, armor: !!G.def(type).armor }, extra || {}); s.pieces.push(p); return p; };
    const sqs = (s, p) => G.moves(s, p).map(m => G.sqName(m.x, m.y) + (m.attack ? 'x' : '')).sort();
    t('footman forward only', () => { const s = blank(); const p = put(s, 'footman', 'P', 'B2'); return eq(sqs(s, p), ['B3']); });
    t('footman diagonal attack', () => { const s = blank(); const p = put(s, 'footman', 'P', 'B2'); put(s, 'goblin', 'E', 'C3'); put(s, 'goblin', 'E', 'B3'); return eq(sqs(s, p), ['C3x']); });
    t('goblin moves down', () => { const s = blank(); const p = put(s, 'goblin', 'E', 'C5'); return eq(sqs(s, p), ['C4']); });
    t('rider from A1', () => { const s = blank(); const p = put(s, 'rider', 'P', 'A1'); return eq(sqs(s, p), ['B3', 'C2']); });
    t('golem blocked by own piece', () => { const s = blank(); const p = put(s, 'golem', 'P', 'A1'); put(s, 'footman', 'P', 'A2'); return eq(sqs(s, p), ['B1', 'C1', 'D1']); });
    t('mage range 3 stops at enemy', () => { const s = blank(); const p = put(s, 'mage', 'P', 'A1'); put(s, 'goblin', 'E', 'C3'); return eq(sqs(s, p), ['B2', 'C3x']); });
    t('stone blocks slide', () => { const s = blank(); const p = put(s, 'golem', 'P', 'C1'); s.stones.push({ x: 2, y: 2 }); return eq(sqs(s, p).filter(q => q[0] === 'C'), ['C2']); });
    t('warlord stays in rows 5-6', () => { const s = blank(); const p = put(s, 'warlord', 'E', 'C5', { hp: 5, maxHp: 5 }); return eq(G.moves(s, p).every(m => m.y >= 4), true); });
    t('titan pierces units', () => { const s = blank(); const p = put(s, 'titan', 'P', 'C1'); const g = put(s, 'goblin', 'E', 'C2', { armor: true }); const m = G.moves(s, p).find(o => G.sqName(o.x, o.y) === 'C3'); return eq([!!m, m && m.pierce], [true, [g.id]]); });
    t('dragon flies over', () => { const s = blank(); const p = put(s, 'dragon', 'P', 'C1'); put(s, 'footman', 'P', 'C2'); return eq(sqs(s, p).includes('C3'), true); });
    t('gryphon double jump reaches more', () => { const s = blank(); const r = put(s, 'rider', 'P', 'A1'); const n1 = G.moves(s, r).length; s.pieces = []; const g = put(s, 'gryphon', 'P', 'A1'); return G.moves(s, g).length > n1; });
    t('archer shoots first piece', () => { const s = blank(); const a = put(s, 'archer', 'E', 'C6'); const f = put(s, 'footman', 'P', 'C3'); put(s, 'golem', 'P', 'C2'); return eq(G.traceShot(s, a).id, f.id); });

    // combat via commands
    const battle = () => { const s = G.newBattle({ encounter: 'raid', seed: 11 }); return s; };
    t('armor absorbs one hit', () => {
      const s = blank(); s.phase = 'player'; s.freeMove = true;
      put(s, 'hero', 'P', 'A1', { hp: 20, maxHp: 20 }); put(s, 'warlord', 'E', 'E6', { hp: 5, maxHp: 5 });
      const r = put(s, 'golem', 'P', 'C1'); const o = put(s, 'ogre', 'E', 'C3');
      const ok = G.act(s, { type: 'move', id: r.id, x: 2, y: 2 }).ok;
      return eq([ok, !!G.byId(s, o.id), o.armor, r.y], [true, true, false, 0]);
    });
    t('leader takes power damage, attacker stays', () => {
      const s = blank(); s.phase = 'player'; s.freeMove = true;
      put(s, 'hero', 'P', 'A1', { hp: 20, maxHp: 20 }); const L = put(s, 'warlord', 'E', 'C6', { hp: 5, maxHp: 5 });
      const g = put(s, 'golem', 'P', 'C4');
      G.act(s, { type: 'move', id: g.id, x: 2, y: 5 });
      return eq([L.hp, g.y], [3, 3]);
    });
    t('footman promotes on row 6', () => {
      const s = blank(); s.phase = 'player'; s.freeMove = true;
      put(s, 'hero', 'P', 'A1', { hp: 20, maxHp: 20 }); put(s, 'warlord', 'E', 'E6', { hp: 5, maxHp: 5 });
      const f = put(s, 'footman', 'P', 'B5');
      G.act(s, { type: 'move', id: f.id, x: 1, y: 5 });
      return eq(f.type, 'champion');
    });
    t('killing the Warlord wins', () => {
      const s = blank(); s.phase = 'player'; s.freeMove = true;
      put(s, 'hero', 'P', 'A1', { hp: 20, maxHp: 20 }); put(s, 'warlord', 'E', 'C6', { hp: 2, maxHp: 5 });
      const g = put(s, 'golem', 'P', 'C4');
      G.act(s, { type: 'move', id: g.id, x: 2, y: 5 });
      return eq(s.result, 'win');
    });
    t('pair gambit summons on back row', () => {
      const s = battle();
      s.hand = [{ id: 901, rank: 6, suit: 'S' }, { id: 902, rank: 6, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      const st = s.pending[0];
      const q = G.placeSquares(s, st.zone)[0];
      G.act(s, { type: 'place', x: q.x, y: q.y });
      return eq([st.type, q.y, s.pieces.filter(p => p.type === 'rider').length], ['rider', 0, 1]);
    });
    t('one gambit per turn', () => {
      const s = battle();
      s.hand = [{ id: 901, rank: 9, suit: 'S' }, { id: 902, rank: 3, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901], dice: [] }); G.act(s, { type: 'skip' });
      return eq(G.act(s, { type: 'gambit', cards: [902], dice: [] }).ok, false);
    });
    t('army cap fizzles summon', () => {
      const s = battle();
      ['A1', 'B1', 'D1', 'E1', 'A2'].forEach(a => put(s, 'footman', 'P', a));
      s.hand = [{ id: 901, rank: 6, suit: 'S' }, { id: 902, rank: 6, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      return eq([G.armyCount(s), s.pending.length], [8, 0]);
    });
    t('spade cards charge the Warlock', () => {
      const s = battle();
      s.hand = [{ id: 901, rank: 6, suit: 'S' }, { id: 902, rank: 6, suit: 'C' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      return eq(s.charge, 1);
    });
    t('unused dice pay gold', () => { const s = battle(); const g = s.gold; G.act(s, { type: 'endTurn' }); return eq(s.gold - g, s.opts.dice); });
    t('deterministic replay', () => {
      const a = G.newBattle({ encounter: 'elite', seed: 77 }), b = G.newBattle({ encounter: 'elite', seed: 77 });
      botBattle(a, 12); botBattle(b, 12);
      a.events = []; b.events = [];
      return eq(JSON.stringify(a) === JSON.stringify(b), true);
    });
    t('fog drains hero from turn 9', () => {
      const s = G.newBattle({ encounter: 'raid', seed: 3, opts: { fogTurn: 2 } });
      const h = G.heroOf(s), hp = h.hp;
      s.intents = {};
      G.act(s, { type: 'endTurn' });
      while (G.enemyStep(s));
      return eq(h.hp <= hp - 1, true);
    });

    // ---------- M2: dice upgrades, card enhancements, relics ----------
    const St = () => ({ rank: null, suit: null, die: true, star: true });
    const W = (r, s) => ({ rank: r, suit: s, wild: true });
    t('star die completes a pair', () => { const h = ev([C(9, 'S'), St()]); return eq([h.id, h.groups[0].r], ['pair', 9]); });
    t('star die picks the best straight', () => { const h = ev([C(5, 'S'), C(6, 'H'), C(7, 'D'), C(8, 'C'), St()]); return eq([h.id, h.top], ['straight', 9]); });
    t('two star dice make trips', () => eq(ev([C(12, 'S'), St(), St()]).id, 'trips'));
    t('suited die completes a flush', () => eq(ev([C(2, 'H'), C(5, 'H'), C(9, 'H'), C(11, 'H'), { rank: 6, suit: 'H', die: true }]).id, 'flush'));
    t('wild card counts as any suit', () => { const h = ev([C(2, 'H'), C(5, 'H'), C(9, 'H'), C(11, 'H'), W(13, 'S')]); return eq([h.id, h.suit], ['flush', 'H']); });
    t('two suits never flush, even with a wild', () => eq(ev([C(2, 'H'), C(5, 'S'), C(9, 'H'), C(11, 'H'), W(13, 'S')]).ok, false));
    t('Arcane Ink: 4-card flush', () => eq(G.evaluate([C(2, 'C'), C(6, 'C'), C(9, 'C'), C(12, 'C')], { flushN: 4 }).id, 'flush'));
    t('Short Road: 4-card straight', () => eq(G.evaluate([C(3, 'C'), C(4, 'D'), C(5, 'H'), C(6, 'S')], { straightN: 4 }).id, 'straight'));
    const relicBattle = (relics, extra) => G.newBattle(Object.assign({ encounter: 'raid', seed: 11, relics }, extra || {}));
    t('relic opts merge into rules', () => { const s = relicBattle(['coin', 'discipline', 'ink', 'road']); return eq([s.opts.mulligans, s.opts.promoteRow, s.opts.flushN, s.opts.straightN, s.mulligans], [2, 5, 4, 4, 2]); });
    t('Twin Crowns: two pair adds a move', () => {
      const s = relicBattle(['crowns']);
      s.hand = [{ id: 901, rank: 5, suit: 'S' }, { id: 902, rank: 5, suit: 'H' }, { id: 903, rank: 9, suit: 'S' }, { id: 904, rank: 9, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901, 902, 903, 904], dice: [] });
      return eq(s.pending.map(p => p.k), ['place', 'place', 'moves']);
    });
    t('Cavalry Banner: summoned Riders are armored', () => {
      const s = relicBattle(['banner']);
      s.hand = [{ id: 901, rank: 6, suit: 'S' }, { id: 902, rank: 6, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      const q = G.placeSquares(s, 'back')[0]; G.act(s, { type: 'place', x: q.x, y: q.y });
      return eq(G.pieceAt(s, q.x, q.y).armor, true);
    });
    t('Steel card armors its summon', () => {
      const s = relicBattle([]);
      s.hand = [{ id: 901, rank: 9, suit: 'S', enh: 'steel' }, { id: 902, rank: 9, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      const q = G.placeSquares(s, 'back')[0]; G.act(s, { type: 'place', x: q.x, y: q.y });
      return eq([G.pieceAt(s, q.x, q.y).type, G.pieceAt(s, q.x, q.y).armor], ['mage', true]);
    });
    t('Gilded and Treasury pay gold', () => {
      const s = relicBattle(['treasury']); const g = s.gold;
      s.hand = [{ id: 901, rank: 9, suit: 'D', enh: 'gilded' }, { id: 902, rank: 9, suit: 'D' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      return eq(s.gold - g, 4);
    });
    t('Wild card charges the Warlock', () => {
      const s = relicBattle([]);
      s.hand = [{ id: 901, rank: 9, suit: 'D', enh: 'wild' }, { id: 902, rank: 9, suit: 'H' }];
      G.act(s, { type: 'gambit', cards: [901, 902], dice: [] });
      return eq(s.charge, 1);
    });
    t('War Drums: +1 Power during a Charge', () => {
      const s = relicBattle(['drums']); s.pieces = []; s.intents = {};
      put(s, 'hero', 'P', 'A1', { hp: 20, maxHp: 20 }); const L = put(s, 'warlord', 'E', 'C6', { hp: 5, maxHp: 5 });
      const g = put(s, 'golem', 'P', 'C4');
      s.pending = [{ k: 'moves', left: 5, used: [], label: 'Charge' }];
      G.act(s, { type: 'move', id: g.id, x: 2, y: 5 });
      return eq(L.hp, 2);
    });
    t('Bloodstone: Hero heals on a kill', () => {
      const s = relicBattle(['bloodstone']); s.pieces = []; s.intents = {};
      const h = put(s, 'hero', 'P', 'C2', { hp: 10, maxHp: 20 }); put(s, 'warlord', 'E', 'C6', { hp: 5, maxHp: 5 }); put(s, 'goblin', 'E', 'C3');
      G.act(s, { type: 'move', id: h.id, x: 2, y: 2 });
      return eq(h.hp, 11);
    });
    t('Lucky Bones re-rolls a 1 once', () => {
      const faces = [[1, 1, 1, 1, 1, 1].map(v => ({ v })), [1, 1, 1, 1, 1, 1].map(v => ({ v }))];
      const s = relicBattle(['bones'], { dice: faces });
      return eq(s.events.filter(e => e.t === 'relic' && e.id === 'bones').length, 2);
    });
    t('Iron Discipline: promote on row 5', () => {
      const s = relicBattle(['discipline']); s.pieces = []; s.intents = {};
      put(s, 'hero', 'P', 'A1', { hp: 20, maxHp: 20 }); put(s, 'warlord', 'E', 'E6', { hp: 5, maxHp: 5 });
      const f = put(s, 'footman', 'P', 'B4');
      G.act(s, { type: 'move', id: f.id, x: 1, y: 4 });
      return eq(f.type, 'champion');
    });
    t('Star and suited faces roll as set', () => {
      const s = relicBattle([], { dice: [[{ v: 3, star: true }], [{ v: 6, suit: 'H' }]] });
      return eq([s.dice[0].star, s.dice[1].face, s.dice[1].suit], [true, 6, 'H']);
    });

    // ---------- M2: the run ----------
    const R = root.GH_RUN;
    t('run map: 7 stops, forks have events, no repeats', () => {
      const r = R.newRun({ seed: 42 });
      const encs = r.stops.filter(x => x.enc).map(x => x.enc);
      return eq([r.stops.length, r.stops.map(x => x.kind).join(), r.stops.filter(x => x.kind === 'fork').every(x => x.ev), new Set(encs).size === encs.length, r.deck.length],
        [7, 'battle,fork,elite,shop,fork,battle,boss', true, true, 54]);
    });
    t('run is deterministic by seed', () => eq(JSON.stringify(R.newRun({ seed: 9 })), JSON.stringify(R.newRun({ seed: 9 }))));
    const winNow = (r) => { R.enter(r, 'battle'); const s = G.newBattle(R.battleConfig(r)); s.result = 'win'; s.gold += 5; R.endBattle(r, s); return s; };
    t('battle win gives 3 reward options', () => { const r = R.newRun({ seed: 3 }); winNow(r); return eq([r.at, r.reward.options.length, r.gold], ['reward', 3, 5]); });
    t('elite rewards are all relics', () => {
      const r = R.newRun({ seed: 3 }); r.stage = 2; winNow(r);
      return eq(r.reward.options.map(o => o.type), ['relic', 'relic', 'relic']);
    });
    t('recruit joins the starting Army', () => {
      const r = R.newRun({ seed: 3 }); winNow(r);
      r.reward.options[0] = { type: 'recruit', piece: 'golem' };
      R.pickReward(r, 0);
      const s = G.newBattle(R.battleConfig(r));
      return eq([r.army, r.stage, r.at, s.pieces.filter(p => p.side === 'P').length], [['footman', 'footman', 'golem'], 1, 'map', 4]);
    });
    t('die upgrade: pick a face, then it rolls', () => {
      const r = R.newRun({ seed: 3 }); winNow(r);
      r.reward.options[0] = { type: 'die', up: 'loaded' };
      const a = R.pickReward(r, 0);
      const bad = R.completePick(r, { die: 0, face: 5, value: 6 }).ok;
      R.completePick(r, { die: 0, face: 0, value: 6 });
      return eq([a.needs, bad, r.dice[0][0].v, r.pick, r.at], ['die', false, 6, null, 'map']);
    });
    t('shop: heal, relic, remove a card', () => {
      const r = R.newRun({ seed: 5 }); r.stage = 3; r.gold = 30; r.hp = 10;
      R.enter(r, null);
      const st = r.shop.stock, hi = st.findIndex(x => x.kind === 'heal'), ri = st.findIndex(x => x.kind === 'relic'), mi = st.findIndex(x => x.kind === 'remove');
      R.buy(r, hi); R.buy(r, ri); R.buy(r, mi);
      const id = r.deck[0].id; R.completePick(r, { card: id });
      const spent = 30 - r.gold;
      R.leave(r);
      return eq([r.hp, r.relics.length, r.deck.length, spent, r.stage, r.at], [15, 1, 53, 4 + st[ri].price + 5, 4, 'map']);
    });
    t('event: choose, outcome, leave', () => {
      const r = R.newRun({ seed: 5 }); r.stage = 1; r.stops[1].ev = 'shrine'; r.hp = 10;
      R.enter(r, 'event'); R.choose(r, 'pray');
      const o = r.event.outcome.key; R.leave(r);
      return eq([r.hp, o, r.stage], [16, 'pray', 2]);
    });
    t('event costs are checked', () => { const r = R.newRun({ seed: 5 }); r.stage = 1; r.stops[1].ev = 'deserter'; R.enter(r, 'event'); return eq(R.choose(r, 'hire').ok, false); });
    t('loss ends the run', () => { const r = R.newRun({ seed: 3 }); R.enter(r, 'battle'); const s = G.newBattle(R.battleConfig(r)); s.result = 'lose'; R.endBattle(r, s); return eq(r.at, 'lost'); });
    t('saved run resumes the same', () => {
      const r = R.newRun({ seed: 8 }); R.enter(r, 'battle');
      const s = G.newBattle(R.battleConfig(r)); botBattle(s, 4);
      const r2 = JSON.parse(JSON.stringify(r)), s2 = JSON.parse(JSON.stringify(s));
      botBattle(s, 8); botBattle(s2, 8); s.events = []; s2.events = [];
      return eq(JSON.stringify(s) === JSON.stringify(s2) && JSON.stringify(r) === JSON.stringify(r2), true);
    });
    return res;
  }

  // ---------------- greedy bot ----------------
  const val = p => G.pieceValue(p);
  function threatened(s) {
    const set = new Set();
    Object.values(s.intents).forEach(it => { if ((it.kind === 'attack' || it.kind === 'shoot') && !it.skip) set.add(it.to.x + ',' + it.to.y); });
    return set;
  }
  function moveScore(s, p, m) {
    const L = G.leaderOf(s), thr = threatened(s), d = G.def(p);
    const here = thr.has(p.x + ',' + p.y), there = thr.has(m.x + ',' + m.y);
    if (m.attack) {
      const q = G.byId(s, m.target);
      if (!q) return 0;
      if (G.isLeader(q)) return q.armor ? 40 : 100 + G.power(s, p) * 10;
      return (q.armor ? 6 : 20 + val(q) * 4) - (p.type === 'hero' ? 8 : 0);
    }
    if (p.type === 'hero') return here && !there ? 30 : -50;
    let sc = 0;
    if (here && !there) sc += 8 + val(p);
    if (there && !here) sc -= 6 + val(p);
    if (L) sc += (G.cheb(p, L) - G.cheb(m, L)) * 3 + (m.y - p.y);
    return sc + (d.move === 'pawn' ? 0.5 : 0);
  }
  function bestMove(s, ids, exclude) {
    let best = null;
    s.pieces.forEach(p => {
      if (p.side !== 'P' || (exclude && exclude.includes(p.id))) return;
      if (ids && !ids.includes(p.id)) return;
      G.moves(s, p).forEach(m => { const sc = moveScore(s, p, m); if (!best || sc > best.sc) best = { p, m, sc }; });
    });
    return best;
  }
  function handScore(s, o) {
    const h = o.h, L = G.leaderOf(s);
    const room = s.opts.maxArmy - G.armyCount(s);
    const sum = n => (room >= n ? 1 : room > 0 ? 0.5 : 0.05);
    let sc;
    switch (h.id) {
      case 'sflush': sc = 95; break;
      case 'quads': sc = 85 * sum(1); break;
      case 'fullhouse': sc = 70 * sum(2); break;
      case 'flush': { const sp = D.suits[h.suit].t1; sc = sp === 'bolt' ? (L && L.hp <= 3 ? 200 : 60) : sp === 'ward' ? 40 : sp === 'gust' ? 35 : 30; break; }
      case 'straight': sc = 55; break;
      case 'trips': sc = 42 * sum(1); break;
      case 'twopair': sc = 36 * sum(2); break;
      case 'pair': sc = 22 * sum(1); break;
      default: { const b = bestMove(s); sc = b && b.sc > 50 ? 60 : 4; }
    }
    return sc - o.dice.length * 1.5 + o.score;
  }
  function pickTarget(s, st) {
    const sqs = G.targetSquares(s, st);
    if (!sqs.length) return null;
    const L = G.leaderOf(s), thr = threatened(s), hero = G.heroOf(s);
    const score = q => {
      const p = G.pieceAt(s, q.x, q.y);
      switch (st.spell) {
        case 'bolt': case 'chain': case 'souldrain':
          if (p && G.isLeader(p)) return st.spell === 'bolt' ? (p.hp <= 3 ? 999 : 15) : 12;
          return val(p) * 5 + (s.intents[p.id] && s.intents[p.id].kind !== 'move' ? 20 : 0) - G.cheb(p, hero);
        case 'eclipse': return s.pieces.filter(e => e.side === 'E' && !G.isLeader(e) && e.y === q.y).length;
        case 'ward': return (thr.has(q.x + ',' + q.y) ? 50 : 0) + val(p);
        case 'rampart': return Object.values(s.intents).some(it => it.to.x === q.x && it.to.y === q.y && it.kind === 'move') ? 30 : -G.cheb(q, hero);
      }
      return 0;
    };
    sqs.sort((a, b) => score(b) - score(a));
    if ((st.spell === 'chain' || st.spell === 'ward') && score(sqs[0]) <= 0 && st.picked.length) return null;
    return sqs[0];
  }
  function resolvePending(s) {
    let guard = 0;
    while (s.pending.length && !s.result && guard++ < 20) {
      const st = s.pending[0];
      if (st.k === 'place') {
        const L = G.leaderOf(s);
        const sqs = G.placeSquares(s, st.zone).sort((a, b) => b.y - a.y || Math.abs(a.x - (L ? L.x : 2)) - Math.abs(b.x - (L ? L.x : 2)));
        G.act(s, { type: 'place', x: sqs[0].x, y: sqs[0].y });
      } else if (st.k === 'target') {
        const q = pickTarget(s, st);
        if (!q) G.act(s, { type: 'skip' }); else G.act(s, { type: 'target', x: q.x, y: q.y });
      } else if (st.k === 'moves') {
        const b = bestMove(s, null, st.used);
        if (!b || b.sc <= 0) G.act(s, { type: 'skip' }); else G.act(s, { type: 'move', id: b.p.id, x: b.m.x, y: b.m.y });
      }
    }
  }
  function botTurn(s, stats) {
    const hero = D.heroes[s.heroType];
    if (s.charge >= hero.cost && G.act(s, { type: 'ability' }).ok) resolvePending(s);
    if (s.result) return;
    // pre-move: an attack worth taking first
    let b = bestMove(s);
    if (b && b.sc >= 50) { G.act(s, { type: 'move', id: b.p.id, x: b.m.x, y: b.m.y }); if (s.result) return; }
    let opts = G.findHands(s);
    if (stats) { const top = opts[0] ? opts[0].h.id : 'high'; stats.bestAvail[top] = (stats.bestAvail[top] || 0) + 1; }
    if (opts.length && opts[0].h.strength <= 2 && s.mulligans > 0 && !s.gambitUsed) {
      // weak hand: mulligan the cards that are not in a pair
      const keep = new Set(opts[0].h.id === 'pair' ? opts[0].cards : []);
      const toss = s.hand.filter(c => !keep.has(c.id)).sort((a, c) => a.rank - c.rank).slice(0, 5).map(c => c.id);
      if (toss.length && G.act(s, { type: 'mulligan', cards: toss }).ok) opts = G.findHands(s);
    }
    if (opts.length) {
      opts.sort((a, c) => handScore(s, c) - handScore(s, a));
      const o = opts[0];
      if (G.act(s, { type: 'gambit', cards: o.cards, dice: o.dice }).ok) resolvePending(s);
    }
    if (s.result) return;
    if (s.freeMove) { b = bestMove(s); if (b && b.sc > 0) G.act(s, { type: 'move', id: b.p.id, x: b.m.x, y: b.m.y }); }
  }
  function botBattle(s, maxTurns, stats) {
    maxTurns = maxTurns || 30;
    while (!s.result && s.turn <= maxTurns) {
      botTurn(s, stats);
      if (s.result) break;
      G.act(s, { type: 'endTurn' });
      while (G.enemyStep(s));
      s.events.length = 0;
    }
    return s;
  }

  function simulate(cfg) {
    const out = { battles: 0, wins: 0, turns: [], hpLost: [], gold: [], hands: {}, bestAvail: {}, timeouts: 0, errors: [] };
    for (let i = 0; i < cfg.n; i++) {
      const seed = 1000 + i * 31;
      try {
        const s = G.newBattle({ encounter: cfg.encounter, seed, opts: cfg.opts, heroHp: cfg.heroHp });
        const hp0 = G.heroOf(s).hp;
        botBattle(s, 30, out);
        out.battles++;
        if (s.result === 'win') { out.wins++; out.turns.push(s.turn); out.hpLost.push(hp0 - G.heroOf(s).hp); out.gold.push(s.gold); }
        else if (!s.result) out.timeouts++;
        Object.entries(s.stats.hands).forEach(([k, n]) => { out.hands[k] = (out.hands[k] || 0) + n; });
      } catch (e) { out.errors.push(seed + ': ' + (e && e.stack || e)); }
    }
    return out;
  }
  function simulateRun(n, opts) {
    let wins = 0; const reached = [0, 0, 0]; const hpEnd = [];
    for (let i = 0; i < n; i++) {
      let hp = null, gold = 0, ok = true;
      for (let k = 0; k < D.gauntlet.length && ok; k++) {
        const s = G.newBattle({ encounter: D.gauntlet[k], seed: 5000 + i * 97 + k * 7919, heroHp: hp, gold, opts });
        reached[k]++;
        botBattle(s, 30);
        if (s.result !== 'win') ok = false; else { hp = G.heroOf(s).hp; gold = s.gold; }
      }
      if (ok) { wins++; hpEnd.push(hp); }
    }
    return { n, wins, reached, hpEnd };
  }

  // ---------------- full M2 run with a simple bot ----------------
  const R = () => root.GH_RUN;
  function botRewardScore(r, o) {
    if (o.type === 'relic') return 50 + ({ road: 12, ink: 10, coin: 9, crowns: 8, drums: 6, bloodstone: 7, banner: 5 }[o.id] || 3);
    if (o.type === 'recruit') return { champion: 48, golem: 45, mage: 40, rider: 35, footman: 20 }[o.piece];
    if (o.type === 'card') return { wild: 30, steel: 28, gilded: 22 }[o.card.enh];
    return { star: 42, suited: 25, loaded: 24 }[o.up];
  }
  function botDiePick(r, p) {
    for (let d = 0; d < r.dice.length; d++) for (let f = 0; f < 6; f++) {
      const face = r.dice[d][f];
      const a = p.up === 'loaded' ? { die: d, face: f, value: 6 } : { die: d, face: f };
      if (p.up === 'loaded' && (face.v > 3 || face.v === 1 || face.star)) continue;
      if (p.up === 'star' && face.v === 1) continue;
      if (!R().dieUpValid(r, p.up, p.suit, a)) return a;
    }
    return { die: 0, face: 0, value: 2 };
  }
  function botPick(r) {
    const p = r.pick;
    if (p.kind === 'die') return R().completePick(r, botDiePick(r, p));
    // remove the lowest plain card that is not of the Hero's suit
    const c = r.deck.filter(k => !k.enh && k.suit !== 'S').sort((a, b) => a.rank - b.rank)[0] || r.deck[0];
    return R().completePick(r, { card: c.id });
  }
  function botRun(seed, opts, out) {
    const r = R().newRun({ seed, opts });
    let guard = 0;
    while (r.at !== 'won' && r.at !== 'lost' && guard++ < 60) {
      if (r.pick) { if (!botPick(r).ok) R().cancelPick(r); continue; }
      if (r.at === 'map') { const st = R().stop(r); R().enter(r, st.kind === 'fork' ? (r.hp >= 13 ? 'battle' : 'event') : null); continue; }
      if (r.at === 'battle') {
        const s = G.newBattle(R().battleConfig(r));
        out.reached[r.stage] = (out.reached[r.stage] || 0) + 1;
        out.hpIn[r.stage] = (out.hpIn[r.stage] || 0) + r.hp;
        botBattle(s, 30);
        if (!s.result) s.result = 'lose';
        R().endBattle(r, s);
        if (r.at === 'lost') out.diedAt[r.stage] = (out.diedAt[r.stage] || 0) + 1;
        continue;
      }
      if (r.at === 'reward') {
        const o = r.reward.options.map((x, i) => ({ i, sc: botRewardScore(r, x) })).sort((a, b) => b.sc - a.sc)[0];
        R().pickReward(r, o.i); continue;
      }
      if (r.at === 'shop') {
        let bought = true;
        while (bought) {
          bought = false;
          const st = r.shop.stock;
          const order = st.map((x, i) => i).sort((a, b) => ({ heal: 0, relic: 1, die: 2, remove: 3 }[st[a].kind] - { heal: 0, relic: 1, die: 2, remove: 3 }[st[b].kind]));
          for (const i of order) {
            const it = st[i];
            if (it.kind === 'heal' && r.hp > r.maxHp - 4) continue;
            if (it.kind === 'remove') continue;
            if (!R().canBuy(r, it) && R().buy(r, i).ok) { if (r.pick) botPick(r); bought = true; out.bought[it.kind] = (out.bought[it.kind] || 0) + 1; break; }
          }
        }
        R().leave(r); continue;
      }
      if (r.at === 'event') {
        if (r.event.outcome) { R().leave(r); continue; }
        const cs = D.events[r.event.id].choices.filter(c => !R().choiceWhy(r, c));
        const heal = cs.find(c => c.fx.hp > 0);
        const c = (r.hp < 14 && heal) || cs.find(c => c.id !== 'leave' && !(c.fx.hp < 0 && r.hp < 12)) || cs[cs.length - 1];
        out.events[r.event.id + ':' + c.id] = (out.events[r.event.id + ':' + c.id] || 0) + 1;
        R().choose(r, c.id);
        continue;
      }
    }
    return r;
  }
  function simulateM2(n, opts) {
    const out = { n, wins: 0, reached: {}, hpIn: {}, diedAt: {}, hpEnd: [], relics: {}, bought: {}, events: {}, battles: [], gold: [] };
    for (let i = 0; i < n; i++) {
      const r = botRun(7000 + i * 131, opts, out);
      out.battles.push(r.stats.battles);
      r.relics.forEach(id => { out.relics[id] = (out.relics[id] || 0) + 1; });
      if (r.at === 'won') { out.wins++; out.hpEnd.push(r.hp); }
      out.gold.push(r.stats.goldEarned);
    }
    return out;
  }

  root.GH_SIM = { runTests, simulate, simulateRun, simulateM2, botRun, botBattle, botTurn };
})(typeof window !== 'undefined' ? window : globalThis);
