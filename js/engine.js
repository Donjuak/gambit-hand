// Gambit Hand — rules engine. Pure logic, no DOM. Deterministic: one seeded RNG in state.
// State is plain JSON. Player actions are commands passed to act(); the engine pushes
// events to s.events for the view to animate.
(function (root) {
  'use strict';
  const W = 5, H = 6;
  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ALL8 = ORTH.concat(DIAG);
  const D = () => root.GH_DATA;

  const inside = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const sqName = (x, y) => 'ABCDE'[x] + (y + 1);
  const parseSq = n => ({ x: 'ABCDE'.indexOf(n[0]), y: +n.slice(1) - 1 });
  const rankLabel = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 1: 'A' })[r] || String(r);
  const faceRank = f => (f === 1 ? 14 : f);
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const dist = (a, b) => cheb(a, b) * 10 + Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  // ---------- RNG (mulberry32, state kept in s.rng) ----------
  function rand(s) {
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rint = (s, n) => Math.floor(rand(s) * n);
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = rint(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- helpers ----------
  const def = p => D().pieces[p.type || p];
  const isLeader = p => !!def(p).leader;
  const byId = (s, id) => s.pieces.find(p => p.id === id);
  const pieceAt = (s, x, y) => s.pieces.find(p => p.x === x && p.y === y);
  const stoneAt = (s, x, y) => s.stones.some(t => t.x === x && t.y === y);
  const blocked = (s, x, y) => stoneAt(s, x, y) || !!pieceAt(s, x, y);
  const heroOf = s => s.pieces.find(p => p.type === 'hero');
  const leaderOf = s => s.pieces.find(p => p.side === 'E' && isLeader(p));
  const armyCount = s => s.pieces.filter(p => p.side === 'P').length;
  const ev = (s, t, o) => { s.events.push(Object.assign({ t }, o || {})); };
  const power = (s, p) => def(p).power + (p.buff || 0);
  const hasRelic = (s, id) => !!(s.relics && s.relics.includes(id));
  const cardItem = c => ({ rank: c.rank, suit: c.suit, wild: c.enh === 'wild' });
  const dieItem = d => ({ rank: d.star ? null : faceRank(d.face), suit: d.suit || null, die: true, star: !!d.star });
  const DEFAULT_FACES = () => [1, 2, 3, 4, 5, 6].map(v => ({ v }));

  function pieceValue(p) {
    const v = { hero: 100, footman: 1, rider: 3, mage: 3, golem: 4, champion: 5, ironclad: 6, gryphon: 6, archmage: 6, titan: 7, dragon: 8,
      goblin: 1, wolf: 2, archer: 2, shaman: 2, ogre: 4, warlord: 10, goblinking: 10 }[p.type] || 1;
    return v + (p.armor ? 0.5 : 0);
  }

  // ---------- hand evaluation ----------
  // items: [{rank, suit|null, die?, wild? (any suit), star? (any rank, rank null)}]
  function flushSuit(items) {
    if (!items.every(i => i.suit)) return null;
    const fixed = items.filter(i => !i.wild).map(i => i.suit);
    const s0 = fixed.length ? fixed[0] : items[0].suit;
    return fixed.every(x => x === s0) ? s0 : null;
  }
  const rankScore = h => h.groups.reduce((a, g) => a + g.r * g.c, 0) + (h.top || 0);
  function evaluate(items, opts) {
    opts = opts || {};
    const n = items.length;
    const nd = items.filter(i => i.die).length;
    if (!n) return { ok: false, why: 'Select cards to form a hand' };
    if (n === nd) return { ok: false, why: 'Play at least one card with your dice' };
    if (nd > (opts.maxDicePerGambit || 2)) return { ok: false, why: 'At most 2 dice per Gambit' };
    if (n > 5) return { ok: false, why: 'A hand is at most 5 cards and dice' };
    const stars = [];
    items.forEach((it, k) => { if (it.star) stars.push(k); });
    if (!stars.length) return classify(items, opts);
    // a Star face counts as any rank you need: try them all, keep the strongest hand
    let best = null, first = null;
    const arr = items.slice();
    const rec = j => {
      if (j === stars.length) {
        const h = classify(arr, opts);
        if (!first) first = h;
        if (h.ok && (!best || h.strength > best.strength || (h.strength === best.strength && rankScore(h) > rankScore(best)))) best = h;
        return;
      }
      // two Star faces with the same suit are interchangeable: try each rank pair once
      const lo = j > 0 && items[stars[j]].suit === items[stars[j - 1]].suit ? arr[stars[j - 1]].rank : 0;
      for (const r of cand) { if (r < lo) continue; arr[stars[j]] = Object.assign({}, items[stars[j]], { rank: r }); rec(j + 1); }
    };
    // ranks worth trying: the ranks already in the hand (pairs, trips, full house), plus, when the
    // hand is long enough to be a straight, the ranks within 4 of them (Ace counts low too)
    const fixedR = [...new Set(items.filter(i => !i.star).map(i => i.rank))];
    let cand = fixedR;
    if (n >= (opts.straightN || 5)) {
      const lowR = fixedR.map(r => (r === 14 ? 1 : r));
      cand = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].filter(r => fixedR.concat(lowR).some(f => Math.abs(f - r) <= 4) || (r === 14 && lowR.some(f => f <= 5)));
    }
    rec(0);
    return best || first;
  }
  function classify(items, opts) {
    const H_ = D().hands;
    const n = items.length;
    const nd = items.filter(i => i.die).length;
    const cnt = {};
    items.forEach(i => { cnt[i.rank] = (cnt[i.rank] || 0) + 1; });
    const groups = Object.keys(cnt).map(r => ({ r: +r, c: cnt[r] })).sort((a, b) => b.c - a.c || b.r - a.r);
    const shape = groups.map(g => g.c).join('');
    const suit0 = flushSuit(items);
    const flushN = opts.flushN || 5, straightN = opts.straightN || 5;
    const flush = n >= flushN && !!suit0;
    let straight = false, top = 0;
    if (n >= straightN && groups.length === n) {
      const rs = items.map(i => i.rank).sort((a, b) => a - b);
      const run = arr => arr.every((r, k) => k === 0 || r === arr[k - 1] + 1);
      if (run(rs)) { straight = true; top = rs[rs.length - 1]; }
      else if (rs.includes(14)) {
        const lo = rs.map(r => (r === 14 ? 1 : r)).sort((a, b) => a - b);
        if (run(lo)) { straight = true; top = lo[lo.length - 1]; }
      }
    }
    let id = null;
    if (straight && flush) id = 'sflush';
    else if (shape === '4') id = 'quads';
    else if (shape === '32') id = 'fullhouse';
    else if (flush) id = 'flush';
    else if (straight) id = 'straight';
    else if (shape === '3') id = 'trips';
    else if (shape === '22') id = 'twopair';
    else if (shape === '2') id = 'pair';
    else if (n === 1) id = 'high';
    if (!id) {
      const why = {
        2: 'Two cards need the same rank (Pair)',
        3: 'Three cards need the same rank (Three of a kind)',
        4: 'Four cards: two pairs, or four of a kind',
        5: 'Five cards: straight, flush or full house — every card must count'
      }[n];
      return { ok: false, why };
    }
    const h = H_[id];
    return { ok: true, id, name: h.name, gambit: h.gambit, strength: h.strength, groups, suit: flush ? suit0 : null, top, dice: nd };
  }

  // All hands you could make now (best per type), for the hint chips and the bot.
  function findHands(s) {
    const cards = s.hand, dice = s.dice.map((d, i) => ({ d, i })).filter(o => !o.d.used);
    const diceSets = [[]];
    dice.forEach((a, i) => { diceSets.push([a]); dice.slice(i + 1).forEach(b => diceSets.push([a, b])); });
    const best = {};
    const n = cards.length;
    const opts = s.opts;
    for (let mask = 1; mask < (1 << n); mask++) {
      let bits = 0; for (let m = mask; m; m &= m - 1) bits++;
      if (bits > 5) continue;
      const cs = cards.filter((c, k) => mask & (1 << k));
      for (const ds of diceSets) {
        if (cs.length + ds.length > 5) continue;
        const items = cs.map(cardItem).concat(ds.map(o => dieItem(o.d)));
        const h = evaluate(items, opts);
        if (!h.ok) continue;
        const score = h.groups.reduce((a, g) => a + g.r * g.c, 0) * 0.01 + (h.top || 0) * 0.01 - ds.length * 0.5;
        if (!best[h.id] || score > best[h.id].score) best[h.id] = { h, cards: cs.map(c => c.id), dice: ds.map(o => o.i), score };
      }
    }
    return Object.values(best).sort((a, b) => b.h.strength - a.h.strength || b.score - a.score);
  }

  // ---------- movement ----------
  function moves(s, p) {
    const d = def(p), out = [], f = p.side === 'P' ? 1 : -1;
    const foe = q => q && q.side !== p.side;
    const add = (x, y, extra) => {
      if (!inside(x, y) || stoneAt(s, x, y)) return;
      if (out.some(o => o.x === x && o.y === y)) return;
      const q = pieceAt(s, x, y);
      if (!q) out.push(Object.assign({ x, y, attack: false }, extra));
      else if (foe(q)) out.push(Object.assign({ x, y, attack: true, target: q.id }, extra));
    };
    const m = d.move;
    if (m === 'king') ALL8.forEach(([dx, dy]) => add(p.x + dx, p.y + dy));
    else if (m === 'pawn') {
      const y = p.y + f;
      if (inside(p.x, y) && !blocked(s, p.x, y)) out.push({ x: p.x, y, attack: false });
      [-1, 1].forEach(dx => {
        const q = inside(p.x + dx, y) ? pieceAt(s, p.x + dx, y) : null;
        if (foe(q)) out.push({ x: p.x + dx, y, attack: true, target: q.id });
      });
    } else if (m === 'knight' || m === 'knight2') {
      KN.forEach(([dx, dy]) => add(p.x + dx, p.y + dy));
      if (m === 'knight2') {
        out.filter(o => !o.attack).forEach(o => {
          KN.forEach(([dx, dy]) => {
            const x2 = o.x + dx, y2 = o.y + dy;
            if (x2 === p.x && y2 === p.y) return;
            add(x2, y2, { via: { x: o.x, y: o.y } });
          });
        });
      }
    } else {
      const dirs = m === 'rook' ? ORTH : m === 'bishop' ? DIAG : ALL8;
      dirs.forEach(([dx, dy]) => {
        const passed = [];
        for (let k = 1; k <= (d.range || 1); k++) {
          const x = p.x + dx * k, y = p.y + dy * k;
          if (!inside(x, y) || stoneAt(s, x, y)) break;
          const q = pieceAt(s, x, y);
          const extra = passed.length ? { pierce: passed.slice() } : {};
          if (!q) { if (!out.some(o => o.x === x && o.y === y)) out.push(Object.assign({ x, y, attack: false }, extra)); continue; }
          if (foe(q)) {
            if (!out.some(o => o.x === x && o.y === y)) out.push(Object.assign({ x, y, attack: true, target: q.id }, extra));
            if (d.pierce && !isLeader(q)) { passed.push(q.id); continue; }
            if (d.fly) continue;
            break;
          }
          if (d.fly) continue;
          break;
        }
      });
    }
    if (d.rows) return out.filter(o => d.rows.includes(o.y + 1));
    return out;
  }

  function traceShot(s, e) {
    const f = e.side === 'P' ? 1 : -1;
    for (let k = 1; k <= (def(e).shoot || 0); k++) {
      const x = e.x, y = e.y + f * k;
      if (!inside(x, y) || stoneAt(s, x, y)) return null;
      const q = pieceAt(s, x, y);
      if (q) return q;
    }
    return null;
  }

  // ---------- combat ----------
  function destroy(s, q, by) {
    s.pieces = s.pieces.filter(p => p !== q);
    delete s.intents[q.id];
    if (q.side === 'P' && q.type !== 'hero') s.lost.push(q.type);
    ev(s, 'destroy', { id: q.id, type: q.type, side: q.side, x: q.x, y: q.y, by: by ? by.type : null });
    if (by && by.type === 'hero' && by.side === 'P' && q.side === 'E' && hasRelic(s, 'bloodstone')) { ev(s, 'relic', { id: 'bloodstone' }); heal(s, by, 1); }
  }

  function damage(s, q, n, by) {
    q.hp -= n;
    ev(s, 'damage', { id: q.id, type: q.type, side: q.side, x: q.x, y: q.y, amount: n, hp: q.hp, by: by ? by.type : null });
    if (q.side === 'E' && def(q).halfArmor && !s.bossArmored && q.hp > 0 && q.hp <= q.maxHp / 2) {
      s.bossArmored = true;
      s.pieces.filter(p => p.side === 'E').forEach(p => { p.armor = true; });
      ev(s, 'rally', { x: q.x, y: q.y, text: 'Every enemy gains Armor!' });
    }
    if (q.hp <= 0) endBattle(s, q.side === 'E' ? 'win' : 'lose');
  }

  function heal(s, q, n) {
    if (!q || !q.maxHp) return;
    const before = q.hp;
    q.hp = Math.min(q.maxHp, q.hp + n);
    if (q.hp > before) ev(s, 'heal', { id: q.id, x: q.x, y: q.y, amount: q.hp - before });
  }

  // returns true if the target's square is now free
  function hit(s, att, q, opt) {
    opt = opt || {};
    const dmg = opt.dmg != null ? opt.dmg : power(s, att);
    ev(s, 'attack', { id: att.id, type: att.type, side: att.side, from: { x: att.x, y: att.y }, x: q.x, y: q.y, target: q.type });
    if (isLeader(q)) {
      if (q.armor && !opt.ignoreArmor) { q.armor = false; ev(s, 'armorBreak', { id: q.id, type: q.type, x: q.x, y: q.y }); return false; }
      damage(s, q, dmg, att);
      return false;
    }
    if (q.armor && !opt.ignoreArmor) { q.armor = false; ev(s, 'armorBreak', { id: q.id, type: q.type, x: q.x, y: q.y }); return false; }
    destroy(s, q, att);
    return true;
  }

  function doMove(s, p, m) {
    const from = { x: p.x, y: p.y };
    const d = def(p);
    if (m.pierce) m.pierce.forEach(id => { const q = byId(s, id); if (q && !s.result) destroy(s, q, p); });
    if (s.result) return;
    if (m.attack) {
      const q = byId(s, m.target) || pieceAt(s, m.x, m.y);
      const free = q ? hit(s, p, q, { ignoreArmor: !!d.pierce }) : true;
      if (free && !d.ranged && !s.result) { p.x = m.x; p.y = m.y; ev(s, 'move', { id: p.id, from, x: p.x, y: p.y }); }
    } else {
      p.x = m.x; p.y = m.y;
      ev(s, 'move', { id: p.id, from, x: p.x, y: p.y });
    }
    if (p.side === 'P' && p.type === 'footman' && p.y + 1 >= s.opts.promoteRow) {
      p.type = 'champion';
      ev(s, 'promote', { id: p.id, x: p.x, y: p.y });
    }
  }

  function endBattle(s, result) {
    if (s.result) return;
    s.result = result; s.phase = 'over'; s.pending = [];
    if (result === 'win') {
      const bonus = Math.max(0, s.opts.speedTurn - s.turn);
      s.reward = { base: s.opts.winGold, speed: bonus };
      s.gold += s.opts.winGold + bonus;
    }
    ev(s, result, { turn: s.turn });
  }

  // ---------- battle setup & turn flow ----------
  function newBattle(cfg) {
    const data = D();
    const enc = data.encounters[cfg.encounter];
    const relics = (cfg.relics || []).slice();
    const opts = Object.assign({}, data.rules, cfg.opts || {}, ...relics.map(id => (data.relics[id] && data.relics[id].opts) || {}));
    const seed = (cfg.seed >>> 0) || 1;
    const s = {
      v: 1, seed, rng: seed, opts, encId: cfg.encounter, heroType: cfg.hero || 'warlock',
      turn: 1, phase: 'player', result: null, reward: null,
      pieces: [], stones: [], nextId: 1, deck: [], hand: [], discard: [], dice: [],
      freeMove: true, gambitUsed: false, mulligans: opts.mulligans, charge: 0, pending: [],
      intents: {}, lost: [], legendsUsed: {}, gold: cfg.gold || 0, events: [],
      stats: { hands: {}, dmgTaken: 0 }, bossArmored: false, enemyQueue: [], cmds: [], relics,
      diceFaces: cfg.dice ? cfg.dice.map(f => f.map(x => Object.assign({}, x))) : Array.from({ length: opts.dice }, DEFAULT_FACES)
    };
    const hero = data.heroes[s.heroType];
    const add = (type, side, at, extra) => {
      const q = parseSq(at), dd = data.pieces[type];
      const p = Object.assign({ id: s.nextId++, type, side, x: q.x, y: q.y, armor: !!dd.armor }, extra || {});
      s.pieces.push(p); return p;
    };
    add('hero', 'P', 'C1', { hp: cfg.heroHp != null ? cfg.heroHp : hero.hp, maxHp: hero.hp });
    const spots = ['B2', 'D2', 'C2', 'A2', 'E2', 'B1', 'D1', 'A1', 'E1'];
    (cfg.army || ['footman', 'footman']).forEach((t, i) => add(t, 'P', spots[i]));
    add(enc.leader[0], 'E', enc.leader[1], { hp: enc.leaderHp, maxHp: enc.leaderHp });
    enc.enemies.forEach(([t, at]) => add(t, 'E', at));
    if (cfg.deck) s.deck = cfg.deck.map(c => Object.assign({}, c));
    else {
      let cid = 1;
      'SHDC'.split('').forEach(suit => { for (let r = 2; r <= 14; r++) s.deck.push({ id: cid++, rank: r, suit }); });
      for (let i = 0; i < (hero.extraSuitCards || 0); i++) s.deck.push({ id: cid++, rank: 2 + rint(s, 13), suit: hero.suit });
    }
    shuffle(s, s.deck);
    startTurn(s, true);
    return s;
  }

  function draw(s, n) {
    for (let i = 0; i < n; i++) {
      if (!s.deck.length) {
        if (!s.discard.length) break;
        s.deck = shuffle(s, s.discard); s.discard = [];
        ev(s, 'shuffle', {});
      }
      s.hand.push(s.deck.pop());
    }
  }

  function rollDie(s, i) {
    const faces = s.diceFaces[i];
    let f = faces[rint(s, faces.length)];
    if (f.v === 1 && !f.star && hasRelic(s, 'bones')) { ev(s, 'relic', { id: 'bones' }); f = faces[rint(s, faces.length)]; }
    return { face: f.v, suit: f.suit || null, star: !!f.star, used: false };
  }
  function roll(s) {
    s.dice = s.diceFaces.map((f, i) => rollDie(s, i));
    ev(s, 'roll', {});
  }

  function startTurn(s, first) {
    s.phase = 'player'; s.freeMove = true; s.gambitUsed = false; s.mulligans = s.opts.mulligans; s.pending = [];
    s.pieces.forEach(p => { if (p.side === 'P' && def(p).regen) p.armor = true; if (p.buff) p.buff = 0; });
    if (!first && s.turn >= s.opts.fogTurn) {
      const h = heroOf(s);
      ev(s, 'fog', { x: h.x, y: h.y });
      damage(s, h, 1, null);
      if (s.result) return;
    }
    draw(s, s.opts.handSize - s.hand.length);
    roll(s);
    planIntents(s);
    ev(s, 'turn', { turn: s.turn });
  }

  // ---------- enemy AI ----------
  function threatAt(s, e, x, y) {
    const ox = e.x, oy = e.y; e.x = x; e.y = y;
    let n = 0;
    s.pieces.forEach(p => { if (p.side === 'P' && moves(s, p).some(m => m.attack && m.target === e.id)) n++; });
    e.x = ox; e.y = oy;
    return n;
  }

  function chooseIntent(s, e, reserved) {
    const d = def(e), hero = heroOf(s);
    const ms = moves(s, e);
    // 1. attack something it can reach: Hero first, then the strongest piece
    if (d.power > 0) {
      const atk = [];
      ms.forEach(m => { if (m.attack) atk.push({ kind: 'attack', to: { x: m.x, y: m.y }, targetId: m.target }); });
      if (d.shoot) { const t = traceShot(s, e); if (t && t.side === 'P') atk.push({ kind: 'shoot', to: { x: t.x, y: t.y }, targetId: t.id }); }
      if (atk.length) {
        atk.forEach(a => { const t = byId(s, a.targetId); a.score = (t.type === 'hero' ? 1000 : pieceValue(t)) + (a.kind === 'shoot' ? 0.1 : 0) + rand(s) * 0.01; });
        atk.sort((a, b) => b.score - a.score);
        const a = atk[0]; delete a.score; a.dmg = d.power;
        return a;
      }
    }
    // 2. special action
    if (d.armorAlly) {
      const allies = s.pieces.filter(q => q.side === 'E' && q !== e && !q.armor && cheb(q, e) <= d.armorAlly);
      if (allies.length) {
        allies.sort((a, b) => pieceValue(b) - pieceValue(a) || a.id - b.id);
        const t = allies[0];
        return { kind: 'armor', to: { x: t.x, y: t.y }, targetId: t.id };
      }
    }
    const free = ms.filter(m => !m.attack && !reserved.has(m.x + ',' + m.y));
    // leaders hang back and step out of reach
    if (d.leader) {
      const spots = [{ x: e.x, y: e.y, stay: true }].concat(free.map(m => ({ x: m.x, y: m.y })));
      spots.forEach(p => { p.score = threatAt(s, e, p.x, p.y) * 10 + (p.stay ? 0 : 0.5) + rand(s) * 0.1; });
      spots.sort((a, b) => a.score - b.score);
      const b = spots[0];
      return b.stay ? { kind: 'hold', to: { x: e.x, y: e.y } } : { kind: 'move', to: { x: b.x, y: b.y } };
    }
    // 3. move toward the Hero
    if (!free.length || !hero) return { kind: 'hold', to: { x: e.x, y: e.y } };
    const cur = dist(e, hero);
    free.forEach(m => { m.score = dist(m, hero) + rand(s) * 0.5; });
    free.sort((a, b) => a.score - b.score);
    const b = free[0];
    if (d.move !== 'pawn' && dist(b, hero) > cur) return { kind: 'hold', to: { x: e.x, y: e.y } };
    return { kind: 'move', to: { x: b.x, y: b.y } };
  }

  function planIntents(s) {
    s.intents = {};
    const hero = heroOf(s);
    const es = s.pieces.filter(p => p.side === 'E').sort((a, b) =>
      (isLeader(a) ? 1 : 0) - (isLeader(b) ? 1 : 0) || dist(a, hero) - dist(b, hero) || a.id - b.id);
    const reserved = new Set();
    es.forEach((e, i) => {
      const it = chooseIntent(s, e, reserved);
      it.order = i + 1;
      s.intents[e.id] = it;
      if (it.kind === 'move') reserved.add(it.to.x + ',' + it.to.y);
    });
  }

  function execIntent(s, e) {
    const it = s.intents[e.id];
    if (!it) return;
    const d = def(e);
    ev(s, 'act', { id: e.id, x: e.x, y: e.y });
    if (it.skip) { ev(s, 'float', { x: e.x, y: e.y, text: 'Stunned' }); return; }
    if (it.kind === 'hold') return;
    if (it.kind === 'armor') {
      const t = byId(s, it.targetId);
      if (t && cheb(t, e) <= d.armorAlly) { t.armor = true; ev(s, 'armorUp', { id: t.id, type: t.type, x: t.x, y: t.y, from: { x: e.x, y: e.y } }); }
      else ev(s, 'float', { x: e.x, y: e.y, text: 'Fizzled' });
      return;
    }
    if (it.kind === 'shoot') {
      const t = traceShot(s, e);
      ev(s, 'shot', { from: { x: e.x, y: e.y }, to: t ? { x: t.x, y: t.y } : { x: e.x, y: Math.max(0, e.y - 3) } });
      if (t && t.side === 'P') hit(s, e, t);
      else ev(s, 'float', { x: e.x, y: e.y, text: 'Missed' });
      return;
    }
    const m = moves(s, e).find(o => o.x === it.to.x && o.y === it.to.y);
    if (!m) { ev(s, 'float', { x: e.x, y: e.y, text: 'Blocked' }); return; }
    doMove(s, e, m);
  }

  function upcomingSpawns(s) {
    const enc = D().encounters[s.encId];
    const out = [], taken = new Set();
    const free = (x, y) => inside(x, y) && !blocked(s, x, y) && !taken.has(x + ',' + y);
    const near = (x, y) => {
      if (free(x, y) && y >= 4) return { x, y };
      let best = null, bd = 99;
      [5, 4].forEach(y2 => { for (let x2 = 0; x2 < W; x2++) if (free(x2, y2)) { const dd = dist({ x: x2, y: y2 }, { x, y }); if (dd < bd) { bd = dd; best = { x: x2, y: y2 }; } } });
      return best;
    };
    enc.reinforce.forEach(([t, type, at]) => {
      if (t !== s.turn) return;
      const q = parseSq(at), p = near(q.x, q.y);
      if (p) { taken.add(p.x + ',' + p.y); out.push({ type, x: p.x, y: p.y }); }
    });
    const L = leaderOf(s);
    const sm = L && def(L).summon;
    if (sm && s.turn % sm.every === 0) {
      for (let i = 0; i < sm.count; i++) {
        const p = near(L.x, L.y - 1);
        if (p) { taken.add(p.x + ',' + p.y); out.push({ type: sm.type, x: p.x, y: p.y, summoned: true }); }
      }
    }
    return out;
  }

  function finishEnemyPhase(s) {
    upcomingSpawns(s).forEach(sp => {
      const p = { id: s.nextId++, type: sp.type, side: 'E', x: sp.x, y: sp.y, armor: !!def(sp.type).armor };
      if (s.bossArmored) p.armor = p.armor || false;
      s.pieces.push(p);
      ev(s, 'summon', { id: p.id, type: p.type, side: 'E', x: p.x, y: p.y });
    });
    s.turn++;
    startTurn(s);
  }

  // Advance the enemy phase by one enemy. Returns true while there is more to animate.
  function enemyStep(s) {
    if (s.phase !== 'enemy') return false;
    while (s.enemyQueue.length) {
      const e = byId(s, s.enemyQueue.shift());
      if (!e) continue;
      execIntent(s, e);
      return !s.result;
    }
    finishEnemyPhase(s);
    return false;
  }

  // ---------- gambits ----------
  function rankType(s, r, fromPair) {
    let t = D().rankPiece.find(([a, b]) => r >= a && r <= b)[2];
    if (fromPair && s.opts.pairsLow && t !== 'footman' && t !== 'rider') t = 'rider';
    return t;
  }

  function placeSquares(s, zone) {
    const row = y => [0, 1, 2, 3, 4].map(x => ({ x, y })).filter(q => !blocked(s, q.x, q.y));
    if (zone === 'back') { const r = row(0); return r.length ? r : row(1); }
    return row(0).concat(row(1));
  }

  // Steel cards armor the piece summoned for their rank's group.
  const steelRanks = cards => new Set((cards || []).filter(k => k.enh === 'steel').map(k => k.rank));
  function gambitSteps(s, h, cards) {
    const g = h.groups, steel = steelRanks(cards);
    const place = (r, armor, zone, fromPair) => ({ k: 'place', type: rankType(s, r, fromPair), armor: armor || steel.has(r), zone });
    switch (h.id) {
      case 'high': return [{ k: 'moves', left: 1, used: [], label: 'Order' }];
      case 'pair': return [place(g[0].r, false, 'back', true)];
      case 'twopair': return [place(g[0].r, false, 'back', true), place(g[1].r, false, 'back', true)]
        .concat(hasRelic(s, 'crowns') ? [{ k: 'moves', left: 1, used: [], label: 'Order', relic: 'crowns' }] : []);
      case 'trips': return [place(g[0].r, true, 'home')];
      case 'straight': return [{ k: 'moves', left: 5, used: [], label: 'Charge' }];
      case 'fullhouse': return [place(g[0].r, true, 'home'), place(g[1].r, false, 'back')];
      case 'quads': {
        const L = D().legends[rankType(s, g[0].r)];
        if (s.legendsUsed[L]) return [Object.assign(place(g[0].r, true, 'home'), { note: 'Legend already summoned' })];
        return [{ k: 'place', type: L, armor: !!def(L).armor || steel.has(g[0].r), zone: 'home', legend: true }];
      }
      case 'flush': return castSpell(s, D().suits[h.suit].t1);
      case 'sflush': return castSpell(s, D().suits[h.suit].t2);
    }
    return [];
  }

  function castSpell(s, id) {
    const hero = heroOf(s);
    ev(s, 'spell', { spell: id, suit: D().spells[id].suit });
    switch (id) {
      case 'bolt': case 'eclipse': case 'souldrain':
        return [{ k: 'target', spell: id, left: 1, picked: [] }];
      case 'chain': return [{ k: 'target', spell: id, left: 4, picked: [] }];
      case 'ward': heal(s, hero, 2); return [{ k: 'target', spell: id, left: 3, picked: [] }];
      case 'rampart': s.gold += 3; ev(s, 'gold', { amount: 3 }); return [{ k: 'target', spell: id, left: 2, picked: [] }];
      case 'rebirth': {
        heal(s, hero, 5);
        for (let i = 0; i < 3 && s.lost.length && armyCount(s) < s.opts.maxArmy; i++) {
          const sqs = placeSquares(s, 'home');
          if (!sqs.length) break;
          sqs.sort((a, b) => a.y - b.y || Math.abs(a.x - 2) - Math.abs(b.x - 2));
          const t = s.lost.pop();
          const p = { id: s.nextId++, type: t, side: 'P', x: sqs[0].x, y: sqs[0].y, armor: !!def(t).armor };
          s.pieces.push(p);
          ev(s, 'summon', { id: p.id, type: t, side: 'P', x: p.x, y: p.y });
        }
        return [];
      }
      case 'quake':
        Object.values(s.intents).forEach(i => { i.skip = true; });
        ev(s, 'quake', {});
        return [];
      case 'gust': {
        const es = s.pieces.filter(p => p.side === 'E').sort((a, b) => b.y - a.y);
        es.forEach(e => {
          const y = e.y + 1, d = def(e);
          if (!inside(e.x, y) || blocked(s, e.x, y)) return;
          if (d.rows && !d.rows.includes(y + 1)) return;
          const from = { x: e.x, y: e.y };
          e.y = y;
          ev(s, 'move', { id: e.id, from, x: e.x, y: e.y, push: true });
        });
        return [];
      }
    }
    return [];
  }

  function targetValid(s, st, x, y) {
    const q = pieceAt(s, x, y);
    switch (st.spell) {
      case 'bolt': return !!q && q.side === 'E';
      case 'souldrain': return !!q && q.side === 'E' && !isLeader(q);
      case 'chain': return !!q && q.side === 'E';
      case 'eclipse': return s.pieces.some(p => p.side === 'E' && !isLeader(p) && p.y === y);
      case 'ward': return !!q && q.side === 'P' && !q.armor;
      case 'rampart': return inside(x, y) && !blocked(s, x, y);
    }
    return false;
  }
  function targetSquares(s, st) {
    const out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (targetValid(s, st, x, y)) out.push({ x, y });
    return out;
  }

  function normalize(s) {
    while (s.pending.length && !s.result) {
      const st = s.pending[0];
      if (st.k === 'place') {
        if (armyCount(s) >= s.opts.maxArmy) { ev(s, 'fizzle', { text: 'Army is full: summon fizzles' }); s.pending.shift(); continue; }
        if (!placeSquares(s, st.zone).length) { ev(s, 'fizzle', { text: 'No room: summon fizzles' }); s.pending.shift(); continue; }
        break;
      }
      if (st.k === 'moves') {
        const any = s.pieces.some(p => p.side === 'P' && !st.used.includes(p.id) && moves(s, p).length);
        if (!any || st.left <= 0) { s.pending.shift(); continue; }
        break;
      }
      if (st.k === 'target') {
        if (st.left <= 0 || !targetSquares(s, st).length) {
          if (!st.picked.length) ev(s, 'fizzle', { text: 'No targets: spell fizzles' });
          s.pending.shift(); continue;
        }
        break;
      }
      break;
    }
  }

  // What a Gambit would do, for the combo preview (no side effects).
  function describeGambit(s, h, cards) {
    const N = t => def(t).name;
    const g = h.groups, warns = [], steel = steelRanks(cards);
    let text = '', squares = [], ghost = null, armor = false, tpl = null;
    const pc = (type, arm) => ({ type, armor: !!arm || !!def(type).armor || (type === 'rider' && hasRelic(s, 'banner')) });
    const vars = {};
    const room = s.opts.maxArmy - armyCount(s);
    const roomCheck = (n, zone) => {
      squares = placeSquares(s, zone);
      if (room <= 0) warns.push('Army is full (' + s.opts.maxArmy + '): the summon fizzles');
      else if (!squares.length) warns.push('No empty square: the summon fizzles');
      else if (n > room) warns.push('Room for only ' + room + ' more piece');
    };
    switch (h.id) {
      case 'high': text = 'Order — one of your pieces makes an extra move'; break;
      case 'pair': ghost = rankType(s, g[0].r, true); vars.a = pc(ghost, steel.has(g[0].r)); tpl = 'Recruit — summon {a} on your back row';
        text = 'Recruit — summon a ' + N(ghost) + ' on your back row'; roomCheck(1, 'back'); break;
      case 'twopair': ghost = rankType(s, g[0].r, true); vars.a = pc(ghost, steel.has(g[0].r)); vars.b = pc(rankType(s, g[1].r, true), steel.has(g[1].r));
        tpl = 'Muster — summon {a} and {b}'; text = 'Muster — summon a ' + N(ghost) + ' and a ' + N(vars.b.type); roomCheck(2, 'back'); break;
      case 'trips': ghost = rankType(s, g[0].r); armor = true; vars.a = pc(ghost, true); tpl = 'Elite Recruit — {a} in rows 1–2';
        text = 'Elite Recruit — an armored ' + N(ghost) + ' in rows 1–2'; roomCheck(1, 'home'); break;
      case 'straight': text = 'Charge — up to 5 different pieces each make one move'; break;
      case 'fullhouse': ghost = rankType(s, g[0].r); armor = true; vars.a = pc(ghost, true); vars.b = pc(rankType(s, g[1].r), steel.has(g[1].r));
        tpl = 'Warband — {a} and {b}'; text = 'Warband — an armored ' + N(ghost) + ' and a ' + N(vars.b.type); roomCheck(2, 'home'); break;
      case 'quads': {
        const base = rankType(s, g[0].r), L = D().legends[base];
        if (s.legendsUsed[L]) { ghost = base; armor = true; vars.a = pc(base, true); tpl = 'Legend used this battle — {a} instead'; text = 'Legend used this battle — an armored ' + N(base) + ' instead'; }
        else { ghost = L; vars.a = pc(L, steel.has(g[0].r)); tpl = 'Legend — summon {a}'; text = 'Legend — summon the ' + N(L); }
        roomCheck(1, 'home'); break;
      }
      case 'flush': case 'sflush': {
        const id = D().suits[h.suit][h.id === 'flush' ? 't1' : 't2'], sp = D().spells[id];
        text = sp.name + ' — ' + sp.text;
        if (sp.ask && !targetSquares(s, { spell: id, picked: [] }).length) warns.push('No valid targets right now');
        break;
      }
    }
    if (vars.a) armor = vars.a.armor;
    const extra = h.id === 'twopair' && hasRelic(s, 'crowns') ? 'crowns' : null;
    return { text, tpl, vars, warns, squares, ghost, armor, extra };
  }

  // ---------- commands ----------
  const fail = msg => ({ ok: false, msg });
  const OK = { ok: true };

  function act(s, c) {
    if (s.phase !== 'player' || s.result) return fail('Not your turn');
    s.cmds.push(c);
    const r = run(s, c);
    if (r.ok) normalize(s); else s.cmds.pop();
    return r;
  }

  function run(s, c) {
    const st = s.pending[0];
    switch (c.type) {
      case 'move': {
        const p = byId(s, c.id);
        if (!p || p.side !== 'P') return fail('Pick one of your pieces');
        if (st && st.k !== 'moves') return fail('Finish the current Gambit first');
        if (st && st.used.includes(p.id)) return fail('That piece already moved in this Gambit');
        if (!st && !s.freeMove) return fail('Free move already used');
        const m = moves(s, p).find(o => o.x === c.x && o.y === c.y);
        if (!m) return fail('Illegal move');
        if (st && st.label === 'Charge' && hasRelic(s, 'drums')) p.buff = 1;
        doMove(s, p, m);
        if (st) { st.used.push(p.id); st.left--; } else s.freeMove = false;
        return OK;
      }
      case 'gambit': {
        if (st) return fail('Finish the current action first');
        if (s.gambitUsed) return fail('Only one Gambit per turn');
        const cards = (c.cards || []).map(id => s.hand.find(k => k.id === id));
        if (cards.some(k => !k)) return fail('Card not in hand');
        const dice = (c.dice || []).map(i => s.dice[i]);
        if (dice.some(d => !d || d.used)) return fail('Die not available');
        const items = cards.map(cardItem).concat(dice.map(dieItem));
        const h = evaluate(items, s.opts);
        if (!h.ok) return fail(h.why);
        s.gambitUsed = true;
        s.hand = s.hand.filter(k => !cards.includes(k));
        s.discard.push(...cards);
        dice.forEach(d => { d.used = true; });
        const hero = D().heroes[s.heroType];
        const gain = cards.filter(k => k.suit === hero.suit || k.enh === 'wild').length;
        if (gain) { const before = s.charge; s.charge = Math.min(hero.cost, s.charge + gain); if (s.charge > before) ev(s, 'charge', { amount: s.charge - before }); }
        s.stats.hands[h.id] = (s.stats.hands[h.id] || 0) + 1;
        ev(s, 'gambit', { hand: h.id, name: h.name, gambit: h.gambit, strength: h.strength, suit: h.suit });
        const gild = 2 * cards.filter(k => k.enh === 'gilded').length;
        if (gild) { s.gold += gild; ev(s, 'gold', { amount: gild, why: 'Gilded cards' }); }
        const tre = hasRelic(s, 'treasury') ? cards.filter(k => k.suit === 'D' || k.enh === 'wild').length : 0;
        if (tre) { s.gold += tre; ev(s, 'gold', { amount: tre, why: 'Treasury' }); }
        s.pending.push(...gambitSteps(s, h, cards));
        return OK;
      }
      case 'place': {
        if (!st || st.k !== 'place') return fail('Nothing to place');
        if (!placeSquares(s, st.zone).some(q => q.x === c.x && q.y === c.y)) return fail('Not a valid square');
        const p = { id: s.nextId++, type: st.type, side: 'P', x: c.x, y: c.y, armor: !!st.armor || !!def(st.type).armor || (st.type === 'rider' && hasRelic(s, 'banner')) };
        s.pieces.push(p);
        if (st.legend) s.legendsUsed[st.type] = true;
        ev(s, 'summon', { id: p.id, type: p.type, side: 'P', x: p.x, y: p.y, armor: p.armor });
        s.pending.shift();
        return OK;
      }
      case 'target': {
        if (!st || st.k !== 'target') return fail('Nothing to target');
        if (!targetValid(s, st, c.x, c.y)) return fail('Not a valid target');
        const q = pieceAt(s, c.x, c.y), hero = heroOf(s);
        const sfx = { x: c.x, y: c.y, spell: st.spell, suit: D().spells[st.spell].suit };
        switch (st.spell) {
          case 'bolt': ev(s, 'zap', sfx); if (isLeader(q)) damage(s, q, 3, null); else destroy(s, q, null); break;
          case 'souldrain': ev(s, 'zap', sfx); destroy(s, q, null); heal(s, hero, 1); break;
          case 'chain': ev(s, 'zap', sfx); if (isLeader(q)) damage(s, q, 1, null); else destroy(s, q, null); break;
          case 'eclipse':
            s.pieces.filter(p => p.side === 'E' && !isLeader(p) && p.y === c.y).forEach(p => { ev(s, 'zap', Object.assign({}, sfx, { x: p.x })); destroy(s, p, null); });
            break;
          case 'ward': q.armor = true; ev(s, 'armorUp', { id: q.id, type: q.type, x: q.x, y: q.y }); break;
          case 'rampart': s.stones.push({ x: c.x, y: c.y }); ev(s, 'stone', { x: c.x, y: c.y }); break;
        }
        st.picked.push(q ? q.id : c.x + ',' + c.y);
        st.left--;
        return OK;
      }
      case 'skip': {
        if (!st) return fail('Nothing to skip');
        s.pending.shift();
        return OK;
      }
      case 'ability': {
        const hero = D().heroes[s.heroType];
        if (st) return fail('Finish the current action first');
        if (s.charge < hero.cost) return fail('Not charged yet');
        const steps = castSpell(s, hero.ability);
        if (!steps.length || !targetSquares(s, steps[0]).length) { s.events.pop(); return fail('No enemy unit to target'); }
        s.charge = 0;
        s.pending.push(...steps);
        return OK;
      }
      case 'mulligan': {
        if (st) return fail('Finish the current action first');
        if (s.gambitUsed) return fail('Mulligan comes before your Gambit');
        if (s.mulligans <= 0) return fail('No Mulligan left this turn');
        const ids = c.cards || [];
        if (!ids.length || ids.length > s.opts.mulliganMax) return fail('Pick 1–' + s.opts.mulliganMax + ' cards to redraw');
        const cards = ids.map(id => s.hand.find(k => k.id === id));
        if (cards.some(k => !k)) return fail('Card not in hand');
        s.hand = s.hand.filter(k => !cards.includes(k));
        s.discard.push(...cards);
        draw(s, cards.length);
        s.mulligans--;
        ev(s, 'mulligan', { n: cards.length });
        return OK;
      }
      case 'reroll': {
        if (st) return fail('Finish the current action first');
        if (s.gambitUsed) return fail('Mulligan comes before your Gambit');
        if (s.mulligans <= 0) return fail('No Mulligan left this turn');
        s.dice = s.dice.map((d, i) => rollDie(s, i));
        s.mulligans--;
        ev(s, 'roll', { reroll: true });
        return OK;
      }
      case 'endTurn': {
        s.pending = [];
        const unused = s.dice.filter(d => !d.used).length;
        if (unused) { s.gold += unused; ev(s, 'gold', { amount: unused, why: 'unused dice' }); }
        s.phase = 'enemy';
        s.enemyQueue = Object.keys(s.intents).map(Number).sort((a, b) => s.intents[a].order - s.intents[b].order);
        return OK;
      }
    }
    return fail('Unknown command');
  }

  root.GH = {
    W, H, inside, sqName, parseSq, rankLabel, faceRank, cheb,
    newBattle, act, enemyStep, evaluate, findHands, moves, describeGambit,
    placeSquares, targetSquares, upcomingSpawns, traceShot, heroOf, leaderOf, byId, pieceAt,
    def, isLeader, armyCount, power, pieceValue, cardItem, dieItem, hasRelic, rand, rint, shuffle, DEFAULT_FACES
  };
})(typeof window !== 'undefined' ? window : globalThis);
