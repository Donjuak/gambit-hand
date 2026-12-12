// Gambit Hand — view. Reads engine state, sends commands, animates engine events.
{
  'use strict';
  const G = window.GH, DATA = window.GH_DATA;
  const $ = id => document.getElementById(id);
  const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const VS = '︎';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, RM ? Math.min(ms, 60) : ms));
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nm = t => G.def(t).name;
  const sqn = e => G.sqName(e.x, e.y);
  const pos = (x, y) => `left:${x * 20}%;top:${(5 - y) * 100 / 6}%`;
  const ctr = (x, y) => ({ x: x * 100 + 50, y: (5 - y) * 100 + 50 });

  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : (typeof d === 'object' ? Object.assign({}, d, v) : v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }

  const DEF_OPTS = { handSize: 7, dice: 2, pairsLow: false, fogTurn: 9 };
  let OPTS = load('gh1-opts', DEF_OPTS);
  let SOUND = load('gh1-sound', true);
  let S = null, RUN = null, busy = false, sortBy = 'rank', previewDesc = null, hoverInfo = null;
  const sel = { cards: [], dice: [], piece: null, info: null };
  const pieceEls = new Map(), cardEls = new Map();

  // ---------- sound (tiny synth) ----------
  let AC = null;
  function audio() {
    if (AC === null) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = false; } }
    if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  }
  function tone(f, d, type, v, f2, delay) {
    if (!SOUND || !AC) return;
    const t = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v || 0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v, delay) {
    if (!SOUND || !AC) return;
    const n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = b; g.gain.value = v; src.connect(g); g.connect(AC.destination); src.start(AC.currentTime + (delay || 0));
  }
  const sfx = {
    pick: () => tone(880, .04, 'square', .02),
    unpick: () => tone(560, .04, 'square', .018),
    place: () => tone(300, .09, 'triangle', .06, 560),
    move: () => tone(250, .06, 'triangle', .05, 380),
    hit: () => { noise(.1, .08); tone(150, .12, 'sawtooth', .04, 60); },
    armor: () => tone(1300, .09, 'square', .025, 700),
    dice: () => { for (let i = 0; i < 5; i++) noise(.03, .05, i * .06); tone(720, .03, 'square', .03, null, .36); },
    stamp: st => { tone(100 + st * 45, .2, 'square', .06, 60 + st * 30); noise(.12, .05 + st * .006); },
    spell: () => { tone(400, .32, 'sine', .05, 1400); tone(600, .32, 'triangle', .03, 1800, .05); },
    hurt: () => tone(210, .22, 'sawtooth', .05, 80),
    err: () => tone(150, .1, 'square', .03),
    win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .18, 'square', .04, null, i * .12)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, .26, 'triangle', .05, null, i * .18)),
    gold: () => { tone(1320, .05, 'square', .02); tone(1760, .08, 'square', .02, null, .05); },
    turn: () => tone(660, .06, 'triangle', .03)
  };

  // ---------- static reference panels ----------
  function buildReference() {
    $('gt').innerHTML = Object.entries(DATA.hands).map(([id, h]) =>
      `<div data-h="${id}"><b>${esc(h.name)}</b><span>${esc(h.gambit)} — ${esc(h.text)}</span></div>`).join('');
    $('rk').innerHTML = DATA.rankPiece.map(([a, b, t]) =>
      `<div><span class="g">${G.def(t).glyph + VS}</span>${a === b ? G.rankLabel(a) : G.rankLabel(a) + '–' + G.rankLabel(b)}<br>${esc(nm(t))}</div>`).join('');
    $('sp4').innerHTML = Object.entries(DATA.suits).map(([k, s]) => {
      const a = DATA.spells[s.t1], b = DATA.spells[s.t2];
      return `<div style="--c:var(--${k})"><b>${s.sym} ${esc(s.school)}</b> — ${esc(a.name)}: ${esc(a.text)} <br>Tier II ${esc(b.name)}: ${esc(b.text)}</div>`;
    }).join('');
    let h = '';
    for (let y = 5; y >= 0; y--) for (let x = 0; x < 5; x++) {
      const zone = y < 2 ? 'home' : y > 3 ? 'foe' : 'mid';
      h += `<div class="tile ${zone} ${(x + y) % 2 ? 'a' : 'b'}"><span>${G.sqName(x, y)}</span></div>`;
    }
    $('tiles').innerHTML = h;
  }

  // ---------- run / battle management ----------
  const randomSeed = () => Math.floor(Math.random() * 899999) + 100000;

  function startRun(mode, enc, seed) {
    RUN = { mode, list: mode === 'run' ? DATA.gauntlet.slice() : [enc], stage: 0, seed: seed || randomSeed(), opts: Object.assign({}, OPTS), hp: null, gold: 0, log: [] };
    startBattle();
  }

  function startBattle() {
    const enc = RUN.list[RUN.stage];
    RUN.hpAtStart = RUN.hp; RUN.goldAtStart = RUN.gold;
    S = G.newBattle({ encounter: enc, seed: RUN.seed + RUN.stage * 7919, opts: RUN.opts, heroHp: RUN.hp, gold: RUN.gold });
    sel.cards = []; sel.dice = []; sel.piece = null; sel.info = null;
    pieceEls.forEach(el => el.remove()); pieceEls.clear();
    cardEls.forEach(el => el.remove()); cardEls.clear();
    $('log').innerHTML = '';
    log(DATA.encounters[enc].name + (RUN.list.length > 1 ? ` (battle ${RUN.stage + 1} of ${RUN.list.length})` : ''), 't');
    closeModal();
    render();
    runFx(S.events.splice(0));
  }

  // ---------- helpers for state ----------
  const pend = () => S.pending[0];
  function canMove(p) {
    if (!p || p.side !== 'P' || S.phase !== 'player' || S.result) return false;
    const st = pend();
    if (st) return st.k === 'moves' && !st.used.includes(p.id);
    return S.freeMove;
  }
  function selItems() {
    return sel.cards.map(id => S.hand.find(c => c.id === id)).filter(Boolean).map(c => ({ rank: c.rank, suit: c.suit }))
      .concat(sel.dice.filter(i => S.dice[i] && !S.dice[i].used).map(i => ({ rank: G.faceRank(S.dice[i].face), suit: null, die: true })));
  }
  const plural = r => ({ 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces', 6: 'Sixes' })[r] || (r + 's');
  function handLabel(h) {
    const g = h.groups;
    switch (h.id) {
      case 'high': return 'High card ' + G.rankLabel(g[0].r);
      case 'pair': return 'Pair of ' + plural(g[0].r);
      case 'twopair': return plural(g[0].r) + ' & ' + plural(g[1].r);
      case 'trips': return 'Three ' + plural(g[0].r);
      case 'straight': return 'Straight to ' + G.rankLabel(h.top);
      case 'flush': return SYM[h.suit] + ' Flush';
      case 'fullhouse': return plural(g[0].r) + ' full of ' + plural(g[1].r);
      case 'quads': return 'Four ' + plural(g[0].r);
      case 'sflush': return SYM[h.suit] + ' Straight flush';
    }
    return h.name;
  }
  function intentText(it) {
    if (it.skip) return 'stunned, skips its turn';
    const tg = G.pieceAt(S, it.to.x, it.to.y), sq = G.sqName(it.to.x, it.to.y);
    switch (it.kind) {
      case 'attack': return 'attacks ' + (tg ? 'your ' + nm(tg.type) + ' on ' : '') + sq;
      case 'shoot': return 'shoots ' + (tg ? 'your ' + nm(tg.type) + ' on ' : '') + sq + ' (first piece in its column)';
      case 'move': return 'moves to ' + sq;
      case 'armor': return 'gives Armor to ' + (tg ? nm(tg.type) + ' on ' + sq : 'an ally');
    }
    return 'holds';
  }
  function pieceInfo(p) {
    const d = G.def(p);
    let t = `<b>${p.side === 'E' ? 'Enemy ' : ''}${esc(d.name)}</b> · Power ${G.power(S, p)}${p.armor ? ' · Armored' : ''}${p.maxHp ? ` · HP ${Math.max(0, p.hp)}/${p.maxHp}` : ''}. ${esc(d.text)}`;
    const it = S.intents[p.id];
    if (it && p.side === 'E') t += ` <b>Next (${it.order}):</b> ${esc(intentText(it))}.`;
    return t;
  }
  function pendingText(st) {
    if (st.k === 'place') return (st.note ? st.note + '. ' : '') + 'Tap a glowing square to place ' + (st.armor ? 'an armored ' : 'a ') + nm(st.type) + '.';
    if (st.k === 'moves') return st.label === 'Charge'
      ? `Move up to ${st.left} more different pieces, one move each, in any order. Tap a piece, then a square.`
      : 'Move one of your pieces once more. Tap a piece, then a square.';
    if (st.k === 'target') return DATA.spells[st.spell].ask + (st.left > 1 ? ` (${st.left} left)` : '') + '.';
    return '';
  }
  function hint() {
    if (S.result) return S.result === 'win' ? '<b>Victory.</b>' : '<b>Your Hero has fallen.</b>';
    if (S.phase === 'enemy') return '<b>Enemy turn.</b> Each enemy carries out the move it showed you, in numbered order.';
    const parts = [];
    if (S.freeMove) parts.push('1 free move (tap a piece)');
    if (!S.gambitUsed) parts.push('1 Gambit (pick cards)');
    if (!parts.length) return '<b>All actions used.</b> End your turn when ready — unused dice become gold.';
    return `<b>Your turn:</b> ${parts.join(' + ')}. Arrows show each enemy's next move; tap one to see its reach.`;
  }

  // ---------- rendering ----------
  function render() {
    if (!S) return;
    renderPreview(); renderTop(); renderHL(); renderPieces(); renderIntents(); renderDice(); renderButtons(); renderHand(); renderSide();
  }

  function renderTop() {
    const hero = G.heroOf(S), L = G.leaderOf(S), enc = DATA.encounters[S.encId];
    $('title').innerHTML = `${esc(enc.name)} <small>${esc(enc.kind)}${RUN && RUN.list.length > 1 ? ` · ${RUN.stage + 1}/${RUN.list.length}` : ''}</small>`;
    $('gold').textContent = S.gold;
    const hhp = hero ? Math.max(0, hero.hp) : 0;
    $('heroHp').textContent = hhp + '/' + (hero ? hero.maxHp : 0);
    $('heroBar').style.width = (hero ? 100 * hhp / hero.maxHp : 0) + '%';
    if (L) {
      $('foeName').textContent = nm(L.type);
      $('foeHp').textContent = Math.max(0, L.hp) + '/' + L.maxHp;
      $('foeBar').style.width = 100 * Math.max(0, L.hp) / L.maxHp + '%';
    }
    $('turn').textContent = 'Turn ' + S.turn;
    const f = S.opts.fogTurn - S.turn;
    $('fog').textContent = f > 0 ? `Fog in ${f}` : 'Fog: −1 HP a turn';
    $('fog').classList.toggle('on', f <= 0);
    const ip = hoverInfo != null ? G.byId(S, hoverInfo) : (sel.info != null ? G.byId(S, sel.info) : (sel.piece != null ? G.byId(S, sel.piece) : null));
    $('info').innerHTML = ip ? pieceInfo(ip) : hint();
  }

  function renderHL() {
    const out = [];
    const add = (x, y, cls, inner) => out.push(`<div class="h ${cls}" style="${pos(x, y)}">${inner || ''}</div>`);
    const gl = t => `<span class="gh">${G.def(t).glyph + VS}</span>`;
    if (S.phase === 'player' && !S.result) {
      G.upcomingSpawns(S).forEach(sp => add(sp.x, sp.y, 'sp', gl(sp.type) + '<b>+</b>'));
      const st = pend();
      if (st && st.k === 'place') G.placeSquares(S, st.zone).forEach(q => add(q.x, q.y, 'pl', gl(st.type)));
      else if (st && st.k === 'target') {
        if (st.spell === 'eclipse') {
          const rows = new Set(G.targetSquares(S, st).map(q => q.y));
          rows.forEach(y => { for (let x = 0; x < 5; x++) add(x, y, 'tg'); });
        } else G.targetSquares(S, st).forEach(q => add(q.x, q.y, 'tg'));
      }
      if (!st && previewDesc && previewDesc.squares && previewDesc.ghost) previewDesc.squares.forEach(q => add(q.x, q.y, 'pv', gl(previewDesc.ghost)));
      const ip = sel.info != null ? G.byId(S, sel.info) : null;
      if (ip && ip.side === 'E') {
        G.moves(S, ip).forEach(m => add(m.x, m.y, 'th'));
        if (G.def(ip).shoot) { const t = G.traceShot(S, ip); if (t) add(t.x, t.y, 'th'); }
      }
      const p = sel.piece != null ? G.byId(S, sel.piece) : null;
      if (p && canMove(p)) G.moves(S, p).forEach(m => add(m.x, m.y, m.attack ? 'at' : 'mv'));
    }
    $('hl').innerHTML = out.join('');
  }

  function renderPieces() {
    const box = $('pcs'), seen = new Set(), st = pend();
    S.pieces.forEach(p => {
      seen.add(p.id);
      let el = pieceEls.get(p.id), fresh = false;
      if (!el) {
        el = document.createElement('div');
        el.innerHTML = '<div class="tok"><span class="g"></span></div><i class="sh"></i><b class="hp"></b><em class="tag"></em>';
        box.append(el); pieceEls.set(p.id, el); fresh = true;
      }
      const d = G.def(p);
      const moved = el.dataset.x != null && (+el.dataset.x !== p.x || +el.dataset.y !== p.y);
      const movable = S.phase === 'player' && !S.result && canMove(p) && (st ? st.k === 'moves' : true);
      el.className = `pc ${p.side} t-${p.type}` + (p.armor ? ' armor' : '') + (d.legend ? ' legend' : '') + (d.leader ? ' leader' : '') +
        (sel.piece === p.id ? ' sel' : '') + (st && st.k === 'moves' && st.used.includes(p.id) ? ' used' : '') +
        (st && st.k === 'moves' && movable ? ' can' : '') + (fresh ? ' spawn' : '');
      el.style.left = p.x * 20 + '%'; el.style.top = (5 - p.y) * 100 / 6 + '%';
      el.dataset.x = p.x; el.dataset.y = p.y;
      el.querySelector('.g').textContent = d.glyph + VS;
      el.querySelector('.hp').textContent = d.leader ? Math.max(0, p.hp) : '';
      el.querySelector('.tag').textContent = d.tag || (d.legend ? d.name : '') || '';
      if (fresh) setTimeout(() => el.classList.remove('spawn'), 420);
      if (moved) { const t = el.querySelector('.tok'); t.classList.remove('hop'); void t.offsetWidth; t.classList.add('hop'); }
    });
    for (const [id, el] of pieceEls) if (!seen.has(id)) { pieceEls.delete(id); el.classList.add('dying'); setTimeout(() => el.remove(), 340); }
  }

  const DEFS = `<defs>${[['atk', '#ff4d3d'], ['mv', '#efe4cc'], ['arm', '#8fb6dd'], ['off', '#8a7f70']].map(([k, c]) =>
    `<marker id="ah-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}" stroke="#000" stroke-width="1"/></marker>`).join('')}</defs>`;

  function renderIntents() {
    let h = DEFS;
    if (!S.result) {
      const active = S.phase === 'enemy' ? new Set(S.enemyQueue) : null;
      Object.keys(S.intents).forEach(k => {
        const id = +k, it = S.intents[id];
        if (active && !active.has(id)) return;
        const e = G.byId(S, id);
        if (!e) return;
        const a = ctr(e.x, e.y), b = ctr(it.to.x, it.to.y);
        const kind = it.skip ? 'off' : { attack: 'atk', shoot: 'atk', move: 'mv', armor: 'arm' }[it.kind] || 'off';
        const col = { atk: '#ff4d3d', mv: '#efe4cc', arm: '#8fb6dd', off: '#8a7f70' }[kind];
        if (it.kind !== 'hold' && (a.x !== b.x || a.y !== b.y)) {
          const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
          const end = it.kind === 'move' ? 18 : 34;
          const x1 = a.x + ux * 32, y1 = a.y + uy * 32, x2 = b.x - ux * end, y2 = b.y - uy * end;
          const dash = it.kind === 'move' ? 'stroke-dasharray="14 10"' : it.kind === 'shoot' ? 'stroke-dasharray="4 9"' : '';
          h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="11" stroke-linecap="round" opacity=".45" ${dash}/>`;
          h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="7" stroke-linecap="round" ${dash} marker-end="url(#ah-${kind})"/>`;
        }
        if ((it.kind === 'attack' || it.kind === 'shoot') && !it.skip) {
          const tg = G.pieceAt(S, it.to.x, it.to.y);
          const lab = !tg || tg.side !== 'P' ? 'hit' : tg.maxHp ? (tg.armor ? 'armor' : '−' + it.dmg) : tg.armor ? 'armor' : 'kill';
          h += `<rect x="${b.x - 47}" y="${b.y - 47}" width="94" height="94" rx="8" fill="#ff4d3d1c" stroke="#ff4d3d" stroke-width="4"/>`;
          const lw = lab.length * 11 + 16;
          h += `<rect x="${b.x + 44 - lw}" y="${b.y - 44}" width="${lw}" height="26" rx="5" fill="#ff4d3d" stroke="#000" stroke-width="2"/>`;
          h += `<text x="${b.x + 44 - lw / 2}" y="${b.y - 25}" text-anchor="middle" font-size="19" fill="#fff" font-family="Jersey 10, monospace">${lab}</text>`;
        }
        if (it.kind === 'move' && !it.skip) h += `<circle cx="${b.x}" cy="${b.y}" r="15" fill="none" stroke="${col}" stroke-width="4" stroke-dasharray="6 5"/>`;
        const bc = it.skip ? '#5a5048' : kind === 'atk' ? '#d8352a' : kind === 'arm' ? '#4c78a8' : '#6b5644';
        h += `<circle cx="${a.x - 33}" cy="${a.y - 33}" r="15" fill="${bc}" stroke="#000" stroke-width="3"/>`;
        h += `<text x="${a.x - 33}" y="${a.y - 26.5}" text-anchor="middle" font-size="19" fill="#fff" font-family="Jersey 10, monospace">${it.order}</text>`;
        if (it.skip) h += `<path d="M${a.x - 20} ${a.y - 20} L${a.x + 20} ${a.y + 20} M${a.x + 20} ${a.y - 20} L${a.x - 20} ${a.y + 20}" stroke="#d9b3ff" stroke-width="7" stroke-linecap="round"/>`;
      });
    }
    $('intents').innerHTML = h;
  }

  const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  let diceSig = '';
  function renderDice() {
    const sig = JSON.stringify([S.dice, sel.dice]);
    if (sig === diceSig) return;
    diceSig = sig;
    $('dice').innerHTML = S.dice.map((d, i) => {
      const pips = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<i class="${PIPS[d.face].includes(k) ? '' : 'o'}"></i>`).join('');
      const lab = d.face === 1 ? 'A' : d.face;
      return `<button class="die ${sel.dice.includes(i) ? 'sel' : ''} ${d.used ? 'used' : ''}" data-i="${i}" aria-label="Fate die showing ${d.face === 1 ? 'Ace' : d.face}${d.used ? ', used' : ''}">${pips}<b>${lab}</b></button>`;
    }).join('');
  }

  function renderButtons() {
    const live = S.phase === 'player' && !S.result && !busy;
    const st = pend();
    const nSel = sel.cards.length;
    const mull = $('mull');
    mull.textContent = nSel ? `Redraw ${nSel} selected` : 'Re-roll dice';
    mull.disabled = !live || !!st || S.gambitUsed || S.mulligans <= 0 || nSel > S.opts.mulliganMax;
    mull.title = S.mulligans <= 0 ? 'Mulligan used this turn' : 'Mulligan, once per turn before your Gambit: redraw the selected cards (up to 5), or with none selected re-roll the dice';
    mull.setAttribute('aria-label', 'Mulligan: ' + mull.textContent);
    const hero = DATA.heroes[S.heroType];
    $('pips').innerHTML = Array.from({ length: hero.cost }, (_, i) => `<i class="${i < S.charge ? 'on' : ''}"></i>`).join('');
    const ab = $('ability');
    ab.disabled = !live || !!st || S.charge < hero.cost;
    ab.classList.toggle('ready', !ab.disabled);
    $('end').disabled = !live;
    $('end').classList.toggle('main', live && (!S.freeMove && S.gambitUsed || !!S.result));
    $('sort').textContent = 'Sort: ' + sortBy;
  }

  function renderChips() {
    const list = chipList;
    if (!list.length) return '<span class="chip" style="cursor:default">No pair yet: play a High card for an extra move, or Mulligan</span>';
    return list.map((o, i) => `<button class="chip" data-chip="${i}">${esc(handLabel(o.h))} <small>· ${esc(o.h.gambit)}${o.dice.length ? ' · +' + o.dice.length + ' die' : ''}</small></button>`).join('');
  }
  let chipList = [];

  function renderPreview() {
    const st = pend(), pname = $('pname'), ptext = $('ptext'), chips = $('chips'), play = $('play'), skip = $('skip');
    previewDesc = null; pname.className = ''; skip.hidden = true; chips.innerHTML = ''; chipList = [];
    play.disabled = true; play.hidden = true; play.textContent = 'Play Gambit';
    $('clear').hidden = !(sel.cards.length || sel.dice.length) || !!st || S.phase !== 'player' || !!S.result;
    document.querySelectorAll('#gt div').forEach(d => d.classList.remove('on'));
    if (S.result) { pname.textContent = S.result === 'win' ? 'Victory' : 'Defeat'; ptext.textContent = ''; return; }
    if (S.phase === 'enemy') { pname.textContent = 'Enemy turn'; ptext.textContent = 'Enemies act in the numbered order.'; return; }
    if (st) {
      pname.textContent = st.k === 'target' ? DATA.spells[st.spell].name : st.k === 'moves' ? st.label : (st.legend ? 'Legend' : 'Summon');
      pname.className = 's6';
      ptext.textContent = pendingText(st);
      skip.hidden = false;
      skip.textContent = st.k === 'place' ? 'Skip' : 'Done';
      return;
    }
    const items = selItems();
    if (!items.length) {
      if (S.gambitUsed) { pname.textContent = 'Gambit played'; ptext.textContent = S.freeMove ? 'You still have your free move. Then End turn.' : 'End your turn when ready.'; return; }
      pname.textContent = 'Pick a hand';
      ptext.textContent = 'Tap cards, and dice as wild ranks. You can make:';
      chipList = G.findHands(S).filter(o => o.h.id !== 'high').slice(0, 4);
      chips.innerHTML = renderChips();
      return;
    }
    const h = G.evaluate(items, S.opts);
    if (!h.ok) {
      pname.textContent = 'Not a hand yet'; pname.className = 'bad';
      ptext.innerHTML = `<span class="warn">${esc(h.why)}</span>`;
      return;
    }
    previewDesc = G.describeGambit(S, h);
    document.querySelector(`#gt div[data-h="${h.id}"]`)?.classList.add('on');
    pname.className = 's' + h.strength;
    pname.innerHTML = `${esc(handLabel(h))} <small>· ${esc(h.gambit)}</small>`;
    const hero = DATA.heroes[S.heroType];
    const gain = sel.cards.map(id => S.hand.find(c => c.id === id)).filter(c => c && c.suit === hero.suit).length;
    const kept = S.dice.filter((d, i) => !d.used && !sel.dice.includes(i)).length;
    let t = esc(previewDesc.text.replace(/\.$/, '')) + '.';
    if (gain && S.charge < hero.cost) t += ` <span class="plus">+${Math.min(gain, hero.cost - S.charge)} Soul Drain charge.</span>`;
    if (kept) t += ` Unused dice: +${kept} gold.`;
    previewDesc.warns.forEach(w => { t += ` <span class="warn">${esc(w)}.</span>`; });
    if (S.gambitUsed) t += ' <span class="warn">You already played a Gambit this turn.</span>';
    ptext.innerHTML = t;
    play.disabled = S.gambitUsed || busy;
    play.hidden = false;
    play.textContent = 'Play ' + h.gambit;
  }

  const sortedHand = () => S.hand.slice().sort(sortBy === 'rank'
    ? (a, b) => a.rank - b.rank || a.suit.localeCompare(b.suit)
    : (a, b) => 'SHCD'.indexOf(a.suit) - 'SHCD'.indexOf(b.suit) || a.rank - b.rank);

  function renderHand() {
    const box = $('hand'), ids = new Set(S.hand.map(c => c.id));
    for (const [id, el] of cardEls) if (!ids.has(id)) { el.remove(); cardEls.delete(id); }
    let k = 0;
    sortedHand().forEach(c => {
      let el = cardEls.get(c.id);
      if (!el) {
        el = document.createElement('button');
        el.className = 'card deal'; el.dataset.id = c.id;
        el.setAttribute('aria-label', G.rankLabel(c.rank) + ' of ' + DATA.suits[c.suit].name);
        const t = G.def(DATA.rankPiece.find(([a, b]) => c.rank >= a && c.rank <= b)[2]).glyph;
        el.innerHTML = `<div class="in" style="animation-delay:${k++ * 0.05}s"><div class="face" style="--c:var(--${c.suit})"><span class="r">${G.rankLabel(c.rank)}</span><span class="s">${SYM[c.suit]}</span><span class="pc2">${t + VS}</span><span class="b">${SYM[c.suit]}</span></div></div>`;
        box.append(el); cardEls.set(c.id, el);
        setTimeout(() => el.classList.remove('deal'), 900);
      }
      el.classList.toggle('sel', sel.cards.includes(c.id));
    });
    layoutHand();
  }

  function layoutHand() {
    const box = $('hand'), w = box.clientWidth, cards = sortedHand(), n = cards.length;
    if (!n) return;
    const cw = cardEls.get(cards[0].id).offsetWidth || 60;
    const sp = n > 1 ? Math.min(cw + 8, (w - cw) / (n - 1)) : 0;
    const total = sp * (n - 1) + cw, start = (w - total) / 2, mid = (n - 1) / 2;
    cards.forEach((c, i) => {
      const el = cardEls.get(c.id), off = i - mid;
      el.style.setProperty('--tx', (start + i * sp) + 'px');
      el.style.setProperty('--ty', (off * off * 1.6) + 'px');
      el.style.setProperty('--rot', (off * 3) + 'deg');
      el.style.setProperty('--d', (-i * 0.45) + 's');
      el.style.zIndex = i + 1;
      el.dataset.cx = start + i * sp + cw / 2;
    });
  }

  function renderSide() {
    $('deckN').textContent = S.deck.length;
    $('discN').textContent = S.discard.length;
    $('armyN').textContent = G.armyCount(S);
  }

  // ---------- effects ----------
  function log(text, cls) {
    const li = document.createElement('li');
    li.textContent = text; if (cls) li.className = cls;
    $('log').prepend(li);
    while ($('log').children.length > 80) $('log').lastChild.remove();
  }
  let toastT = 0;
  function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200); }
  function fxAt(x, y, cls, html, ms, style) {
    const el = document.createElement('div');
    el.className = cls; el.innerHTML = html || '';
    const c = ctr(x, y);
    el.style.cssText = `left:${c.x / 5}%;top:${c.y / 6}%;` + (style || '');
    $('fx').append(el); setTimeout(() => el.remove(), ms || 1100);
    return el;
  }
  function spark(x, y, color) {
    if (RM) return;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 34;
      fxAt(x, y, 'spark', '', 520, `--c:${color};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px`);
    }
  }
  const float = (x, y, text, cls) => fxAt(x, y, 'float ' + cls, esc(text), 1150);
  function flash(color) { const el = document.createElement('div'); el.className = 'flash'; el.style.setProperty('--c', color); $('fx').append(el); setTimeout(() => el.remove(), 600); }
  function shake(a) {
    if (RM) return;
    const b = $('board'); b.style.setProperty('--a', a + 'px'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  }
  function stamp(big, small, strength, suit) {
    const el = $('stamp');
    el.innerHTML = `<b style="${suit ? `color:var(--${suit})` : ''}">${esc(big)}</b><span>${esc(small)}</span>`;
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    shake(2 + strength * 1.3);
  }
  function zap(x, y, suit) {
    const c = ctr(x, y);
    const el = document.createElement('div'); el.className = 'bolt';
    el.style.cssText = `left:${x * 20}%;top:${(5 - y) * 100 / 6}%;--c:var(--${suit})`;
    $('fx').append(el); setTimeout(() => el.remove(), 600);
    spark(x, y, `var(--${suit})`);
    void c;
  }
  function shotFx(from, to) {
    const a = ctr(from.x, from.y), b = ctr(to.x, to.y);
    const svg = $('intents');
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y);
    ln.setAttribute('stroke', '#ffd28a'); ln.setAttribute('stroke-width', '5'); ln.setAttribute('stroke-linecap', 'round');
    svg.append(ln); setTimeout(() => ln.remove(), 300);
  }
  function pulse(id) { const el = pieceEls.get(id); if (!el) return; el.classList.remove('act'); void el.offsetWidth; el.classList.add('act'); }

  function runFx(evs) {
    for (const e of evs) {
      switch (e.t) {
        case 'gambit': stamp(e.name, e.gambit, e.strength, e.suit); sfx.stamp(e.strength); log(`You play ${e.name} — ${e.gambit}`); break;
        case 'spell': { const sp = DATA.spells[e.spell]; flash(`var(--${e.suit})`); sfx.spell(); log(sp.name + ' cast'); if (e.spell === 'souldrain') stamp('Soul Drain', 'Hero ability', 6, 'S'); break; }
        case 'move': if (!e.push) sfx.move(); break;
        case 'attack': spark(e.x, e.y, e.side === 'P' ? '#f3e6c4' : '#ff6a3d'); sfx.hit(); shake(e.side === 'E' ? 4 : 3); break;
        case 'destroy': spark(e.x, e.y, e.side === 'P' ? '#7fa8ff' : '#ff8c4a'); log(e.side === 'P' ? `Your ${nm(e.type)} on ${sqn(e)} falls` : `${nm(e.type)} on ${sqn(e)} destroyed`); break;
        case 'damage':
          float(e.x, e.y, '−' + e.amount, 'dmg');
          if (e.side === 'P') { sfx.hurt(); flash('#ff2a1a'); }
          log(`${nm(e.type)} takes ${e.amount} (${Math.max(0, e.hp)} HP left)`); break;
        case 'heal': float(e.x, e.y, '+' + e.amount + ' HP', 'heal'); log(`Hero heals ${e.amount}`); break;
        case 'armorBreak': float(e.x, e.y, 'Armor breaks', 'arm'); sfx.armor(); log(`${nm(e.type)}'s armor breaks`); break;
        case 'armorUp': float(e.x, e.y, '+Armor', 'arm'); sfx.armor(); log(`${nm(e.type)} gains Armor`); break;
        case 'summon': sfx.place(); log(e.side === 'P' ? `${nm(e.type)} joins on ${sqn(e)}` : `${nm(e.type)} arrives on ${sqn(e)}`); break;
        case 'promote': float(e.x, e.y, 'Champion!', 'gold'); log('Footman promoted to Champion'); break;
        case 'fog': float(e.x, e.y, 'Fog', 'dmg'); flash('#7d4cc9'); log('The Fog bites'); break;
        case 'gold': { float(2, 5, '+' + e.amount + ' gold', 'gold'); sfx.gold(); if (e.why) log(`+${e.amount} gold (${e.why})`); break; }
        case 'charge': { const h = G.heroOf(S); if (h) float(h.x, h.y, '+' + e.amount + ' charge', 'info'); break; }
        case 'fizzle': toast(e.text); log(e.text); break;
        case 'float': float(e.x, e.y, e.text, 'info'); break;
        case 'shot': shotFx(e.from, e.to); break;
        case 'zap': zap(e.x, e.y, e.suit); break;
        case 'stone': spark(e.x, e.y, '#bfae8f'); sfx.place(); break;
        case 'quake': shake(9); log('Quake: every enemy skips its next intent'); break;
        case 'rally': toast(e.text); log(e.text); shake(6); break;
        case 'roll': document.querySelectorAll('.die').forEach(d => { d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); }); sfx.dice(); break;
        case 'turn': sfx.turn(); if (e.turn > 1) log('Turn ' + e.turn, 't'); break;
        case 'mulligan': log(`Mulligan: redrew ${e.n}`); break;
        case 'shuffle': log('Discard pile shuffled into the deck'); break;
        case 'act': pulse(e.id); break;
        case 'win': sfx.win(); log('Victory!', 't'); break;
        case 'lose': sfx.lose(); log('Defeat', 't'); break;
      }
    }
    if (S && S.result) setTimeout(showResult, 1100);
  }

  // ---------- actions ----------
  function doAct(cmd) {
    if (!S || busy) return false;
    audio();
    const r = G.act(S, cmd);
    if (!r.ok) { toast(r.msg); sfx.err(); return false; }
    render();
    runFx(S.events.splice(0));
    return true;
  }

  async function endTurn() {
    if (!S || busy || S.phase !== 'player' || S.result) return;
    sel.piece = null; sel.info = null; hoverInfo = null;
    if (!doAct({ type: 'endTurn' })) return;
    await runEnemy();
  }

  async function runEnemy() {
    busy = true; render();
    await sleep(280);
    for (;;) {
      const more = G.enemyStep(S);
      const evs = S.events.splice(0);
      render(); runFx(evs);
      if (!more) break;
      const big = evs.some(e => e.t === 'attack' || e.t === 'destroy' || e.t === 'shot' || e.t === 'damage');
      if (evs.some(e => e.t === 'attack')) await sleep(70); // hit-stop
      await sleep(big ? 560 : 330);
    }
    busy = false;
    sel.dice = []; sel.cards = sel.cards.filter(id => S.hand.some(c => c.id === id));
    render();
  }

  function onSquare(x, y) {
    if (!S || busy || S.phase !== 'player' || S.result) return;
    audio();
    const st = pend();
    if (st && st.k === 'place') { doAct({ type: 'place', x, y }); return; }
    if (st && st.k === 'target') { doAct({ type: 'target', x, y }); return; }
    const p = G.pieceAt(S, x, y);
    if (sel.piece != null) {
      const sp = G.byId(S, sel.piece);
      const m = sp && canMove(sp) ? G.moves(S, sp).find(o => o.x === x && o.y === y) : null;
      if (m) { sel.piece = null; sel.info = null; doAct({ type: 'move', id: sp.id, x, y }); return; }
    }
    if (p && p.side === 'P') {
      sel.info = null;
      if (sel.piece === p.id) sel.piece = null;
      else { sel.piece = p.id; if (!canMove(p)) toast(st && st.k === 'moves' ? 'That piece already moved' : 'Free move already used'); else sfx.pick(); }
    } else if (p) { sel.piece = null; sel.info = sel.info === p.id ? null : p.id; }
    else { sel.piece = null; sel.info = null; }
    render();
  }

  function squareAt(ev) {
    const r = $('board').getBoundingClientRect();
    const x = Math.floor((ev.clientX - r.left) / r.width * 5), y = 5 - Math.floor((ev.clientY - r.top) / r.height * 6);
    return G.inside(x, y) ? { x, y } : null;
  }

  function toggleCard(id) {
    if (!S || busy || S.result) return;
    audio();
    const i = sel.cards.indexOf(id);
    if (i >= 0) { sel.cards.splice(i, 1); sfx.unpick(); }
    else { if (sel.cards.length >= 5) { toast('A hand is at most 5 cards'); return; } sel.cards.push(id); sfx.pick(); }
    render();
  }
  function toggleDie(i) {
    if (!S || busy || S.result || !S.dice[i] || S.dice[i].used) return;
    audio();
    const k = sel.dice.indexOf(i);
    if (k >= 0) { sel.dice.splice(k, 1); sfx.unpick(); }
    else { if (sel.dice.length >= S.opts.maxDicePerGambit) { toast('At most 2 dice per Gambit'); return; } sel.dice.push(i); sfx.pick(); }
    render();
  }
  function play() {
    if (!S || busy) return;
    if (doAct({ type: 'gambit', cards: sel.cards.slice(), dice: sel.dice.slice() })) { sel.cards = []; sel.dice = []; render(); }
  }
  function mulligan() {
    if (!S || busy) return;
    const ok = sel.cards.length ? doAct({ type: 'mulligan', cards: sel.cards.slice() }) : doAct({ type: 'reroll' });
    if (ok) { sel.cards = []; sel.dice = []; render(); }
  }

  // ---------- modals ----------
  function openModal(html) { const m = $('modal'); m.innerHTML = html; m.hidden = false; m.querySelector('button')?.focus(); }
  function closeModal() { $('modal').hidden = true; $('modal').innerHTML = ''; }

  function titleScreen() {
    const fan = ['10', 'J', 'Q', 'K', 'A'].map((r, i) => `<div class="face" style="--i:${i - 2}"><span class="r">${r}</span><span class="s">♠</span><span class="b">♠</span></div>`).join('');
    const o = OPTS;
    openModal(`<div class="box">
      <div class="fanart">${fan}</div>
      <h1>Gambit Hand</h1>
      <p>Play poker hands to summon and command chess pieces. Bring the goblin Warlord to 0 HP before your Hero falls. Enemies always show their next move.</p>
      <div class="row"><button class="btn main" data-act="run">Start a run — 3 battles</button></div>
      <p class="mut">Or play one battle:</p>
      <div class="row">${Object.entries(DATA.encounters).map(([k, e]) => `<button class="btn" data-act="one" data-enc="${k}">${esc(e.name)}${e.kind !== 'Battle' ? ' · ' + esc(e.kind) : ''}</button>`).join('')}</div>
      <details><summary>Playtest tuning</summary>
        <div class="opts" style="margin-top:10px">
          <label for="o-seed">Seed (blank = random)<input id="o-seed" inputmode="numeric" placeholder="random"></label>
          <label for="o-hand">Hand size<select id="o-hand"><option value="7" ${o.handSize == 7 ? 'selected' : ''}>7 cards</option><option value="8" ${o.handSize == 8 ? 'selected' : ''}>8 cards</option></select></label>
          <label for="o-dice">Fate dice<select id="o-dice"><option value="2" ${o.dice == 2 ? 'selected' : ''}>2 dice</option><option value="3" ${o.dice == 3 ? 'selected' : ''}>3 dice (max 2 per Gambit)</option></select></label>
          <label for="o-pairs">Pairs summon<select id="o-pairs"><option value="0" ${!o.pairsLow ? 'selected' : ''}>Any piece (by rank)</option><option value="1" ${o.pairsLow ? 'selected' : ''}>Footmen and Riders only</option></select></label>
          <label for="o-fog">Fog starts<select id="o-fog">${[7, 8, 9, 10, 12].map(t => `<option value="${t}" ${o.fogTurn == t ? 'selected' : ''}>Turn ${t}</option>`).join('')}</select></label>
        </div>
        <p class="mut" style="margin-top:8px">These are the open questions from the design doc, so you can feel each option in play.</p>
      </details>
      <div class="row"><button class="btn" data-act="help">How to play</button>${S && !S.result ? '<button class="btn" data-act="resume">Back to battle</button>' : ''}</div>
    </div>`);
  }
  function readOpts() {
    const v = id => $(id) ? $(id).value : null;
    if ($('o-hand')) {
      OPTS = { handSize: +v('o-hand'), dice: +v('o-dice'), pairsLow: v('o-pairs') === '1', fogTurn: +v('o-fog') };
      save('gh1-opts', OPTS);
    }
    const sd = parseInt(v('o-seed'), 10);
    return sd > 0 ? sd : null;
  }
  function helpScreen() {
    openModal(`<div class="box"><h2>How to play</h2>
      <ol class="help">
        <li><b>Win</b> by bringing the enemy Warlord (top of the board) to 0 HP. Your Hero's HP carries between battles.</li>
        <li><b>Each turn</b> you get 1 free move with any piece, plus 1 Gambit: play a poker hand from your 7 cards.</li>
        <li><b>The hand decides what happens</b>: a Pair summons a piece, Three of a kind an armored one, a Straight moves 5 pieces, a Flush casts its suit's spell. The card rank decides which piece (2–4 Footman, 5–7 Rider, 8–10 Mage, J–K Golem, A Champion).</li>
        <li><b>Fate dice</b> are wild cards of their face rank (1 = Ace). Use up to 2 to finish a hand. Unused dice pay 1 gold each.</li>
        <li><b>Pieces move like chess</b>. Moving onto an enemy attacks it: units die in one hit, Armor absorbs one hit, leaders lose HP equal to the attacker's Power.</li>
        <li><b>Read the arrows.</b> Every enemy shows its next move and its order. Red means an attack. Move your pieces out of the way, block the path, or strike first.</li>
        <li><b>Mulligan</b> once per turn before your Gambit: redraw the cards you selected, or re-roll the dice. Cards you don't play stay in your hand.</li>
        <li><b>The Fog</b> drains 1 Hero HP a turn from turn 9, so press the attack.</li>
      </ol>
      <div class="row"><button class="btn main" data-act="${S && !S.result ? 'resume' : 'title'}">${S && !S.result ? 'Back to battle' : 'Got it'}</button></div></div>`);
  }
  function menuScreen() {
    openModal(`<div class="box"><h2>Menu</h2>
      <p class="mut">Seed ${RUN ? RUN.seed : '—'} · ${RUN && RUN.list.length > 1 ? 'Run, battle ' + (RUN.stage + 1) + ' of ' + RUN.list.length : 'Single battle'}</p>
      <div class="row"><button class="btn main" data-act="resume">Resume</button><button class="btn" data-act="help">How to play</button></div>
      <div class="row"><button class="btn" data-act="restart">Restart this battle</button><button class="btn" data-act="sound">Sound: ${SOUND ? 'on' : 'off'}</button></div>
      <div class="row"><button class="btn" data-act="title">Quit to title</button></div></div>`);
  }
  function recordBattle() {
    if (S.logged) return;
    S.logged = true;
    const L = load('gh1-playlog', { battles: 0, wins: 0, turns: 0, hands: {} });
    L.battles++; if (S.result === 'win') { L.wins++; L.turns += S.turn; }
    Object.entries(S.stats.hands).forEach(([k, n]) => { L.hands[k] = (L.hands[k] || 0) + n; });
    save('gh1-playlog', L);
    return L;
  }
  function handBars(obj) {
    const rows = Object.entries(obj).sort((a, b) => DATA.hands[b[0]].strength - DATA.hands[a[0]].strength);
    const max = Math.max(1, ...rows.map(h => h[1]));
    return rows.map(([id, n]) => `<div><span>${esc(DATA.hands[id].name)}</span><i style="width:${100 * n / max}%"></i><span>${n}</span></div>`).join('');
  }
  function showResult() {
    if (!S || !S.result || !$('modal').hidden) return;
    recordBattle();
    const PL = load('gh1-playlog', { battles: 0, wins: 0, turns: 0, hands: {} });
    const hero = G.heroOf(S), win = S.result === 'win';
    if (win) { RUN.hp = hero.hp; RUN.gold = S.gold; }
    const more = win && RUN.stage < RUN.list.length - 1;
    const bars = handBars(S.stats.hands) || '<p class="mut">No Gambits played.</p>';
    const done = win && !more && RUN.list.length > 1;
    openModal(`<div class="box ${win ? 'win' : 'lose'}">
      <h2>${done ? 'Run complete!' : win ? 'Victory' : 'Defeat'}</h2>
      <p class="big">${win ? `Won on turn ${S.turn} · Hero ${hero.hp}/${hero.maxHp} HP · +${S.reward.base} gold, +${S.reward.speed} speed bonus` : `Your Hero fell on turn ${S.turn}.`}</p>
      <p class="mut">Gold ${S.gold} · Seed ${RUN.seed}${RUN.list.length > 1 ? ` · Battle ${RUN.stage + 1} of ${RUN.list.length}` : ''}</p>
      <h3>Hands played this battle</h3><div class="bars">${bars}</div>
      <details><summary>Playtest log — all ${PL.battles} battles in this browser</summary>
        <p class="mut" style="margin:8px 0">Won ${PL.wins} of ${PL.battles}${PL.wins ? ` · average ${(PL.turns / PL.wins).toFixed(1)} turns per win` : ''}. The design doc asks which hands get played in M1: this is that log.</p>
        <div class="bars">${handBars(PL.hands)}</div>
        <div class="row" style="margin-top:8px"><button class="btn small" data-act="resetlog">Reset log</button></div></details>
      <div class="row">${more ? `<button class="btn main" data-act="next">Next: ${esc(DATA.encounters[RUN.list[RUN.stage + 1]].name)}</button>` : ''}
        <button class="btn ${more ? '' : 'main'}" data-act="restart">Replay this battle</button>
        <button class="btn" data-act="title">New game</button></div></div>`);
  }

  function onModal(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    audio();
    const a = b.dataset.act;
    if (a === 'run' || a === 'one') { const seed = readOpts(); startRun(a, b.dataset.enc, seed); }
    else if (a === 'help') { readOpts(); helpScreen(); }
    else if (a === 'title') titleScreen();
    else if (a === 'resume') { readOpts(); closeModal(); }
    else if (a === 'next') { RUN.stage++; startBattle(); }
    else if (a === 'restart') { RUN.hp = RUN.hpAtStart; RUN.gold = RUN.goldAtStart; startBattle(); }
    else if (a === 'resetlog') { save('gh1-playlog', { battles: 0, wins: 0, turns: 0, hands: {} }); b.textContent = 'Log cleared'; b.disabled = true; }
    else if (a === 'sound') { SOUND = !SOUND; save('gh1-sound', SOUND); menuScreen(); }
  }

  // ---------- input ----------
  function bind() {
    const board = $('board');
    board.addEventListener('click', e => { const q = squareAt(e); if (q) onSquare(q.x, q.y); });
    board.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !S) return;
      const q = squareAt(e), p = q ? G.pieceAt(S, q.x, q.y) : null;
      const id = p ? p.id : null;
      if (id !== hoverInfo) { hoverInfo = id; renderTop(); }
    });
    board.addEventListener('pointerleave', () => { if (hoverInfo != null) { hoverInfo = null; if (S) renderTop(); } });
    $('hand').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) toggleCard(+c.dataset.id); });
    $('hand').addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || RM) return;
      const r = $('hand').getBoundingClientRect(), px = e.clientX - r.left;
      cardEls.forEach(el => { const d = (px - (+el.dataset.cx || 0)) / 60; el.style.setProperty('--lean', Math.max(-4, Math.min(4, d * 2)) + 'deg'); });
    });
    $('hand').addEventListener('pointerleave', () => cardEls.forEach(el => el.style.setProperty('--lean', '0deg')));
    $('dice').addEventListener('click', e => { const d = e.target.closest('.die'); if (d) toggleDie(+d.dataset.i); });
    $('chips').addEventListener('click', e => {
      const c = e.target.closest('[data-chip]'); if (!c) return;
      const o = chipList[+c.dataset.chip]; if (!o) return;
      audio(); sel.cards = o.cards.slice(); sel.dice = o.dice.slice(); sfx.pick(); render();
    });
    $('play').addEventListener('click', play);
    $('clear').addEventListener('click', () => { sel.cards = []; sel.dice = []; sel.piece = null; sel.info = null; if (S) render(); });
    $('sort').addEventListener('click', () => { sortBy = sortBy === 'rank' ? 'suit' : 'rank'; if (S) render(); });
    $('mull').addEventListener('click', mulligan);
    $('ability').addEventListener('click', () => doAct({ type: 'ability' }));
    $('end').addEventListener('click', endTurn);
    $('skip').addEventListener('click', () => doAct({ type: 'skip' }));
    $('menuBtn').addEventListener('click', () => { audio(); menuScreen(); });
    $('modal').addEventListener('click', onModal);
    addEventListener('resize', () => { if (S) layoutHand(); });
    addEventListener('keydown', e => {
      if (!$('modal').hidden || !S || e.target.closest('input,select')) return;
      const k = e.key.toLowerCase();
      if (k === 'enter' && !$('play').disabled) { e.preventDefault(); play(); }
      else if (k === 'e') endTurn();
      else if (k === 'm' && !$('mull').disabled) mulligan();
      else if (k === 'escape') { sel.cards = []; sel.dice = []; sel.piece = null; sel.info = null; render(); }
    });
  }

  // ---------- boot ----------
  function start(data) {
    buildReference(); bind();
    if (data && data.S && data.RUN) {
      S = data.S; RUN = data.RUN; S.events = [];
      render();
      if (S.result) showResult();
      else if (S.phase === 'enemy') runEnemy();
      return;
    }
    RUN = { mode: 'one', list: ['raid'], stage: 0, seed: 424242, opts: Object.assign({}, OPTS), hp: null, gold: 0 };
    startBattle();
    titleScreen();
  }
  window.claude?.hot?.snapshot?.(() => ({ S, RUN }));
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
  window.__gh = { get S() { return S; }, get RUN() { return RUN; }, act: doAct, endTurn, onSquare, startRun, render, showResult };
}
