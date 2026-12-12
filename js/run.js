// Gambit Hand — the run (milestone M2): map, rewards, shop, events, relics, dice upgrades.
// Pure logic, no DOM, plain JSON state with its own seeded RNG, so a run can be saved and resumed
// at any point. run.at says where the player is: map, battle, reward, shop, event, won, lost.
// run.pick, when set, is a choice the player still has to make (a die face, or a card to remove).
(function (root) {
  'use strict';
  const G = root.GH, D = () => root.GH_DATA;
  const pickOne = (r, a) => a[G.rint(r, a.length)];
  const fail = msg => ({ ok: false, msg });
  const OK = { ok: true };

  function newRun(cfg) {
    const data = D(), hero = data.heroes[cfg.hero || 'warlock'];
    const seed = (cfg.seed >>> 0) || 1;
    const opts = Object.assign({}, cfg.opts || {});
    const r = {
      v: 2, mode: 'run', seed, rng: seed ^ 0x5bd1e995, hero: cfg.hero || 'warlock', opts,
      hp: hero.hp, maxHp: hero.hp, gold: 0, deck: [], nextCard: 1,
      army: data.run.startArmy.slice(), dice: [], relics: [],
      stops: [], stage: 0, at: 'map', reward: null, shop: null, event: null, pick: null,
      history: [], stats: { battles: 0, wins: 0, turns: 0, hands: {}, goldEarned: 0 }
    };
    'SHDC'.split('').forEach(suit => { for (let k = 2; k <= 14; k++) r.deck.push({ id: r.nextCard++, rank: k, suit }); });
    for (let i = 0; i < (hero.extraSuitCards || 0); i++) r.deck.push({ id: r.nextCard++, rank: 2 + G.rint(r, 13), suit: hero.suit });
    const nd = Math.max(1, opts.dice || data.rules.dice);
    for (let i = 0; i < nd; i++) r.dice.push(G.DEFAULT_FACES());
    // the map: encounters drawn from pools without repeats
    const used = new Set(), evUsed = new Set();
    const fromPool = pool => {
      const left = data.pools[pool].filter(e => !used.has(e));
      const e = pickOne(r, left.length ? left : data.pools[pool]);
      used.add(e); return e;
    };
    const evIds = Object.keys(data.events);
    data.runMap.forEach(m => {
      const st = { kind: m.kind };
      if (m.pool) st.enc = fromPool(m.pool);
      if (m.kind === 'fork') {
        const left = evIds.filter(e => !evUsed.has(e));
        st.ev = pickOne(r, left); evUsed.add(st.ev);
      }
      r.stops.push(st);
    });
    return r;
  }

  const stop = r => r.stops[r.stage];
  const unownedRelics = r => Object.keys(D().relics).filter(id => !r.relics.includes(id));
  const canRecruit = r => r.army.length < D().run.maxStartArmy;
  const canRemove = r => r.deck.length > D().run.minDeck;

  function battleConfig(r) {
    const st = stop(r);
    return { encounter: st.enc, seed: (r.seed + r.stage * 7919) >>> 0, opts: r.opts, hero: r.hero, heroHp: r.hp,
      gold: r.gold, deck: r.deck, dice: r.dice, relics: r.relics, army: r.army };
  }

  // Enter the current stop. pick is 'battle' or 'event' at a fork.
  function enter(r, pick) {
    if (r.at !== 'map') return fail('Not on the map');
    const st = stop(r);
    if (st.kind === 'fork') {
      if (pick !== 'battle' && pick !== 'event') return fail('Choose Battle or Event');
      st.pick = pick;
      if (pick === 'event') { r.event = { id: st.ev, outcome: null, roll: null }; r.at = 'event'; return OK; }
    }
    if (st.kind === 'shop') { r.shop = makeShop(r); r.at = 'shop'; return OK; }
    r.at = 'battle';
    return OK;
  }

  function advance(r) {
    r.reward = null; r.shop = null; r.event = null; r.pick = null;
    r.stage++;
    r.at = r.stage >= r.stops.length ? 'won' : 'map';
  }

  // ---------- battles ----------
  function endBattle(r, s) {
    const st = stop(r), hero = G.heroOf(s), win = s.result === 'win';
    r.stats.battles++;
    Object.entries(s.stats.hands).forEach(([k, n]) => { r.stats.hands[k] = (r.stats.hands[k] || 0) + n; });
    r.history.push({ stage: r.stage, enc: st.enc, result: s.result, turn: s.turn, hp: hero ? Math.max(0, hero.hp) : 0, gold: s.gold - r.gold });
    if (!win) { r.hp = 0; r.at = 'lost'; return; }
    r.stats.wins++; r.stats.turns += s.turn; r.stats.goldEarned += Math.max(0, s.gold - r.gold);
    r.hp = hero.hp; r.gold = s.gold;
    if (st.kind === 'boss') { r.stage++; r.at = 'won'; return; }
    r.reward = { options: rewardOptions(r, st.kind === 'elite'), elite: st.kind === 'elite' };
    r.at = 'reward';
  }

  function randomCard(r, enh) {
    return { rank: 2 + G.rint(r, 13), suit: pickOne(r, 'SHDC'.split('')), enh: enh || pickOne(r, Object.keys(D().enhancements)) };
  }
  function randomDieUp(r, up) {
    const u = up || pickOne(r, Object.keys(D().dieUps));
    return u === 'suited' ? { up: u, suit: pickOne(r, 'SHDC'.split('')) } : { up: u };
  }
  function rewardOptions(r, elite) {
    const out = [];
    const relics = G.shuffle(r, unownedRelics(r));
    if (elite) {
      // the elite battle always gives a relic: pick 1 of 3
      relics.slice(0, 3).forEach(id => out.push({ type: 'relic', id }));
    }
    const types = G.shuffle(r, ['card', 'relic', 'recruit', 'die'].filter(k =>
      (k !== 'relic' || relics.length > out.length) && (k !== 'recruit' || canRecruit(r))));
    for (const k of types) {
      if (out.length >= 3) break;
      if (k === 'card') out.push({ type: 'card', card: randomCard(r) });
      else if (k === 'relic') out.push({ type: 'relic', id: relics[out.filter(o => o.type === 'relic').length] });
      else if (k === 'recruit') out.push({ type: 'recruit', piece: pickOne(r, D().recruitPool) });
      else out.push(Object.assign({ type: 'die' }, randomDieUp(r)));
    }
    return out;
  }

  function addCard(r, c) { const card = { id: r.nextCard++, rank: c.rank, suit: c.suit, enh: c.enh }; r.deck.push(card); return card; }

  function pickReward(r, i) {
    if (r.at !== 'reward' || r.pick) return fail('No reward to pick');
    const o = r.reward.options[i];
    if (!o) return fail('No such reward');
    if (o.type === 'die') { r.pick = { kind: 'die', up: o.up, suit: o.suit, src: 'reward', ref: i }; return { ok: true, needs: 'die' }; }
    applyOption(r, o);
    advance(r);
    return OK;
  }
  function applyOption(r, o) {
    if (o.type === 'card') addCard(r, o.card);
    else if (o.type === 'relic') { if (!r.relics.includes(o.id)) r.relics.push(o.id); }
    else if (o.type === 'recruit') r.army.push(o.piece);
  }

  // ---------- dice and deck picks ----------
  function dieUpValid(r, up, suit, a) {
    const f = r.dice[a.die] && r.dice[a.die][a.face];
    if (!f) return 'Pick a die face';
    if (up === 'loaded') { if (!(a.value >= 1 && a.value <= 6)) return 'Pick a new value'; if (!f.star && f.v === a.value) return 'That face already shows this value'; }
    if (up === 'suited' && f.suit === suit) return 'That face already has this suit';
    if (up === 'star' && f.star) return 'That face is already a Star';
    return null;
  }
  function applyDieUp(r, up, suit, a) {
    const f = r.dice[a.die][a.face];
    if (up === 'loaded') { f.v = a.value; delete f.star; }
    else if (up === 'suited') f.suit = suit;
    else if (up === 'star') f.star = true;
  }
  function removeCard(r, id) {
    const k = r.deck.findIndex(c => c.id === id);
    if (k < 0) return null;
    return r.deck.splice(k, 1)[0];
  }

  // Finish the open pick. args: {die, face, value} for a die upgrade, {card} to remove a card.
  function completePick(r, args) {
    const p = r.pick;
    if (!p) return fail('Nothing to pick');
    if (p.kind === 'die') { const why = dieUpValid(r, p.up, p.suit, args); if (why) return fail(why); }
    if (p.kind === 'remove') { if (!r.deck.some(c => c.id === args.card)) return fail('Pick a card'); if (!canRemove(r)) return fail('Your deck is already at its smallest'); }
    if (p.src === 'shop') {
      const it = r.shop.stock[p.ref];
      if (r.gold < it.price) return fail('Not enough gold');
      r.gold -= it.price;
      if (!it.repeat) it.sold = true;
    }
    if (p.kind === 'die') applyDieUp(r, p.up, p.suit, args);
    else removeCard(r, args.card);
    r.pick = null;
    if (p.src === 'reward') advance(r);
    else if (p.src === 'event') finishChoice(r, p.ref, true);
    return OK;
  }
  function cancelPick(r) { r.pick = null; return OK; }

  // ---------- shop ----------
  function makeShop(r) {
    const S = D().shop, stock = [];
    G.shuffle(r, unownedRelics(r)).slice(0, S.relics).forEach(id => stock.push({ kind: 'relic', id, price: D().relics[id].price }));
    stock.push(Object.assign({ kind: 'die', price: S.die }, randomDieUp(r)));
    stock.push({ kind: 'remove', price: S.remove, repeat: true });
    stock.push({ kind: 'heal', price: S.heal, amount: S.healAmount, repeat: true });
    return { stock };
  }
  function canBuy(r, it) {
    if (!it || it.sold) return 'Sold';
    if (r.gold < it.price) return 'Not enough gold';
    if (it.kind === 'heal' && r.hp >= r.maxHp) return 'Already at full HP';
    if (it.kind === 'remove' && !canRemove(r)) return 'Your deck is already at its smallest';
    if (it.kind === 'relic' && r.relics.includes(it.id)) return 'Sold';
    return null;
  }
  function buy(r, i) {
    if (r.at !== 'shop' || r.pick) return fail('The shop is closed');
    const it = r.shop.stock[i], why = canBuy(r, it);
    if (why) return fail(why);
    if (it.kind === 'die') { r.pick = { kind: 'die', up: it.up, suit: it.suit, src: 'shop', ref: i }; return { ok: true, needs: 'die' }; }
    if (it.kind === 'remove') { r.pick = { kind: 'remove', src: 'shop', ref: i }; return { ok: true, needs: 'remove' }; }
    r.gold -= it.price;
    if (it.kind === 'relic') { r.relics.push(it.id); it.sold = true; }
    if (it.kind === 'heal') r.hp = Math.min(r.maxHp, r.hp + it.amount);
    return OK;
  }
  function leave(r) {
    if (r.pick) return fail('Finish your choice first');
    if (r.at === 'shop' || (r.at === 'event' && r.event.outcome)) { advance(r); return OK; }
    return fail('Nothing to leave');
  }

  // ---------- events ----------
  const evDef = r => D().events[r.event.id];
  function choiceWhy(r, c) {
    const fx = c.fx;
    if (fx.gold < 0 && r.gold < -fx.gold) return 'Not enough gold';
    if (fx.hp < 0 && r.hp <= -fx.hp) return 'Not enough HP';
    if (fx.roll && fx.roll.bad.hp < 0 && r.hp <= -fx.roll.bad.hp) return 'Not enough HP';
    if (fx.recruit && !canRecruit(r)) return 'Your starting Army is full';
    if (fx.remove && !canRemove(r)) return 'Your deck is already at its smallest';
    return null;
  }
  function rollRunDie(r, i) {
    const faces = r.dice[i];
    let f = faces[G.rint(r, faces.length)];
    let bones = false;
    if (f.v === 1 && !f.star && r.relics.includes('bones')) { bones = true; f = faces[G.rint(r, faces.length)]; }
    return { v: f.v, suit: f.suit || null, star: !!f.star, bones };
  }
  function applyFx(r, fx, gained) {
    if (fx.gold) r.gold = Math.max(0, r.gold + fx.gold);
    if (fx.hp) r.hp = Math.max(1, Math.min(r.maxHp, r.hp + fx.hp));
    if (fx.relic) {
      const left = unownedRelics(r);
      if (left.length) { const id = pickOne(r, left); r.relics.push(id); gained.relic = id; }
      else { r.gold += 8; gained.gold = 8; }
    }
    if (fx.card) gained.card = addCard(r, randomCard(r, fx.card));
    if (fx.recruit) r.army.push(fx.recruit);
  }
  function choose(r, cid) {
    if (r.at !== 'event' || r.pick || r.event.outcome) return fail('No event choice to make');
    const c = evDef(r).choices.find(x => x.id === cid);
    if (!c) return fail('No such choice');
    const why = choiceWhy(r, c);
    if (why) return fail(why);
    if (c.fx.remove) { r.pick = { kind: 'remove', src: 'event', ref: cid }; return { ok: true, needs: 'remove' }; }
    if (c.fx.die) { r.pick = Object.assign({ kind: 'die', src: 'event', ref: cid }, randomDieUp(r, c.fx.die)); return { ok: true, needs: 'die' }; }
    finishChoice(r, cid, false);
    return OK;
  }
  function finishChoice(r, cid, picked) {
    const c = evDef(r).choices.find(x => x.id === cid), fx = c.fx, gained = {};
    let key = cid;
    if (fx.roll) {
      const roll = rollRunDie(r, 0);
      r.event.roll = roll;
      const win = roll.star || fx.roll.win.includes(roll.v);
      key = win ? 'ok' : 'bad';
      applyFx(r, win ? fx.roll.ok : fx.roll.bad, gained);
    } else applyFx(r, fx, gained);
    void picked;
    r.event.outcome = { choice: cid, key, gained };
  }

  root.GH_RUN = {
    newRun, battleConfig, enter, advance, endBattle, pickReward, completePick, cancelPick,
    buy, canBuy, leave, choose, choiceWhy, dieUpValid, canRemove, canRecruit, stop
  };
})(typeof window !== 'undefined' ? window : globalThis);
