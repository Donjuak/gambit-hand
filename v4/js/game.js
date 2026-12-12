// Gambit Hand — view. Reads engine state, sends commands, animates engine events.
{
  'use strict';
  const G = window.GH, DATA = window.GH_DATA, I18N = window.GH_I18N, R = window.GH_RUN;
  const t = (s, v) => I18N.t(s, v), tr = s => I18N.tr(s);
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

  const VERSION = 'version_4';
  const DEF_OPTS = { handSize: 7, dice: 2, pairsLow: false, fogTurn: 9 };
  let OPTS = load('gh-opts', DEF_OPTS);
  let SOUND = load('gh-sound', true);
  let S = null, RUN = null, busy = false, sortBy = 'rank', previewDesc = null, hoverInfo = null;
  let RUN_SNAP = null; // the run as it was when this battle began (for Restart / Retry)
  let demo = false;    // the battle behind the title screen
  const isRun = () => !!(RUN && RUN.mode === 'run');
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
      return `<div style="--c:var(--${k})"><b>${s.sym} ${esc(s.school)}</b> — ${esc(a.name)}: ${esc(a.text)} <br>${esc(t('Tier II'))} ${esc(b.name)}: ${esc(b.text)}</div>`;
    }).join('');
    let h = '';
    for (let y = 5; y >= 0; y--) for (let x = 0; x < 5; x++) {
      const zone = y < 2 ? 'home' : y > 3 ? 'foe' : 'mid';
      h += `<div class="tile ${zone} ${(x + y) % 2 ? 'a' : 'b'}"><span>${G.sqName(x, y)}</span></div>`;
    }
    $('tiles').innerHTML = h;
  }

  // Static page text: swap by element id, with the English original kept in data-en.
  function applyStatic() {
    const txt = (sel, key) => document.querySelectorAll(sel).forEach(el => { el.textContent = t(key); });
    txt('#left .panel:nth-child(1) h3', 'Gambits');
    txt('#left .panel:nth-child(2) h3', 'Card rank → piece');
    txt('#left .panel:nth-child(2) p', 'Dice are wild cards of their face rank (1 = Ace), at most 2 per Gambit. They have no suit, so they never make a flush. Each unused die earns 1 gold.');
    txt('#left .panel:nth-child(3) h3', 'Spells (flush · straight flush)');
    txt('#left .panel:nth-child(3) p', 'Spells ignore Armor.');
    txt('#menuBtn', 'Menu'); txt('#heroLbl', 'Hero'); txt('#end', 'End turn'); txt('#clear', 'Clear');
    txt('#ability .lbl', 'Drain'); txt('#logH', 'Battle log'); txt('#toolsH', 'Playtest tools');
    txt('#testsLink', 'Engine tests and balance simulator');
    txt('#hLeft span', 'Gambits'); txt('#hRight span', 'Run'); txt('#relicH', 'Relics');
    $('heroName').innerHTML = `${esc(DATA.heroes.warlock.name)} <span style="color:var(--S)">♠</span>`;
    $('heroText').textContent = t('Every ♠ card you play in a Gambit adds 1 charge. At 6, Soul Drain destroys any enemy unit and heals your Hero 1. It costs no cards and does not use your Gambit.');
    $('deckL').textContent = t('Deck'); $('discL').textContent = t('Discard'); $('armyL').textContent = t('Army');
    $('keys').innerHTML = `${esc(t('Keys:'))} <b>Enter</b> ${esc(t('play'))} · <b>E</b> ${esc(t('end turn'))} · <b>M</b> ${esc(t('mulligan'))} · <b>Esc</b> ${esc(t('clear'))}.`;
    $('goldbox').title = t('Gold');
    $('board').setAttribute('aria-label', t('Battle board, 5 columns by 6 rows'));
    $('ability').title = t('Soul Drain: destroy any enemy unit; Hero heals 1');
    $('ability').setAttribute('aria-label', DATA.spells.souldrain.name);
    $('scrim').setAttribute('aria-label', t('Close'));
  }

  // ---------- run / battle management ----------
  const randomSeed = () => Math.floor(Math.random() * 899999) + 100000;

  function startRun(mode, enc, seed) {
    if (mode === 'run') {
      RUN = R.newRun({ seed: seed || randomSeed(), opts: Object.assign({}, OPTS) });
      S = null; resetBoard(); saveGame(); showRun();
      return;
    }
    RUN = { mode, list: [enc], stage: 0, seed: seed || randomSeed(), opts: Object.assign({}, OPTS), hp: null, gold: 0, log: [] };
    startBattle();
  }

  function resetBoard() {
    document.body.classList.toggle('offboard', !S);
    sel.cards = []; sel.dice = []; sel.piece = null; sel.info = null; chipSig = '';
    pieceEls.forEach(el => el.remove()); pieceEls.clear();
    cardEls.forEach(el => el.remove()); cardEls.clear();
    $('log').innerHTML = ''; diceSig = '';
  }

  function startBattle() {
    demo = false;
    let enc;
    if (isRun()) {
      RUN_SNAP = JSON.stringify(RUN);
      const cfg = R.battleConfig(RUN);
      enc = cfg.encounter;
      S = G.newBattle(cfg);
    } else {
      enc = RUN.list[RUN.stage];
      RUN.hpAtStart = RUN.hp; RUN.goldAtStart = RUN.gold;
      S = G.newBattle({ encounter: enc, seed: RUN.seed + RUN.stage * 7919, opts: RUN.opts, heroHp: RUN.hp, gold: RUN.gold });
    }
    resetBoard();
    log(DATA.encounters[enc].name + (isRun() ? t(' (stop {a} of {b})', { a: RUN.stage + 1, b: RUN.stops.length }) : ''), 't');
    closeModal();
    render();
    runFx(S.events.splice(0));
    saveGame();
  }

  // ---------- auto-save (every map stop and every turn) ----------
  const SAVE_KEY = 'gh-save';
  function saveGame() {
    if (!isRun()) return;
    if (RUN.at === 'won' || RUN.at === 'lost') { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* storage unavailable */ } return; }
    save(SAVE_KEY, { v: 2, ver: VERSION, RUN, S: RUN.at === 'battle' ? S : null, snap: RUN.at === 'battle' ? RUN_SNAP : null });
  }
  function loadSave() {
    try { const v = JSON.parse(localStorage.getItem(SAVE_KEY)); return v && v.v === 2 && v.RUN ? v : null; } catch (e) { return null; }
  }
  function continueRun() {
    const sv = loadSave();
    if (!sv) { titleScreen(); return; }
    RUN = sv.RUN; RUN_SNAP = sv.snap;
    if (RUN.at === 'battle') {
      if (!sv.S) { startBattle(); return; }
      S = sv.S; S.events = [];
      resetBoard(); closeModal();
      log(DATA.encounters[S.encId].name + t(' (stop {a} of {b})', { a: RUN.stage + 1, b: RUN.stops.length }), 't');
      log(t('Run resumed on turn {n}', { n: S.turn }));
      render();
      if (S.result) showResult();
      else if (S.phase === 'enemy') runEnemy();
      return;
    }
    S = null; resetBoard(); showRun();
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
    return sel.cards.map(id => S.hand.find(c => c.id === id)).filter(Boolean).map(G.cardItem)
      .concat(sel.dice.filter(i => S.dice[i] && !S.dice[i].used).map(i => G.dieItem(S.dice[i])));
  }
  const plural = r => ({ 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces', 6: 'Sixes' })[r] || (r + 's');
  function handLabel(h) {
    const ru = I18N.handLabel(h, SYM, G.rankLabel);
    if (ru) return ru;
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
    if (it.skip) return t('stunned, skips its turn');
    const tg = G.pieceAt(S, it.to.x, it.to.y), sq = G.sqName(it.to.x, it.to.y), v = { p: tg ? nm(tg.type) : '', sq };
    switch (it.kind) {
      case 'attack': return tg ? t('attacks your {p} on {sq}', v) : t('attacks {sq}', v);
      case 'shoot': return tg ? t('shoots your {p} on {sq} (first piece in its column)', v) : t('shoots {sq} (first piece in its column)', v);
      case 'move': return t('moves to {sq}', v);
      case 'armor': return tg ? t('gives Armor to {p} on {sq}', v) : t('gives Armor to an ally');
    }
    return t('holds');
  }
  function pieceInfo(p) {
    const d = G.def(p);
    let h = `<b>${p.side === 'E' ? esc(t('Enemy')) + ' · ' : ''}${esc(d.name)}</b> · ${esc(t('Power'))} ${G.power(S, p)}${p.armor ? ' · ' + esc(t('Armored')) : ''}${p.maxHp ? ` · HP ${Math.max(0, p.hp)}/${p.maxHp}` : ''}. ${esc(d.text)}`;
    const it = S.intents[p.id];
    if (it && p.side === 'E') h += ` <b>${esc(t('Next ({n}):', { n: it.order }))}</b> ${esc(intentText(it))}.`;
    return h;
  }
  function pendingText(st) {
    if (st.k === 'place') return (st.note ? tr(st.note) + '. ' : '') + t(st.armor ? 'Tap a glowing square to place an armored {p}.' : 'Tap a glowing square to place a {p}.', { p: nm(st.type) });
    if (st.k === 'moves') return st.label === 'Charge'
      ? t('Move up to {n} more different pieces, one move each, in any order. Tap a piece, then a square.', { n: st.left })
      : st.relic ? t('Twin Crowns: move one of your pieces once more. Tap a piece, then a square.')
      : t('Move one of your pieces once more. Tap a piece, then a square.');
    if (st.k === 'target') return DATA.spells[st.spell].ask + (st.left > 1 ? t(' ({n} left)', { n: st.left }) : '') + '.';
    return '';
  }
  function hint() {
    if (S.result) return S.result === 'win' ? t('<b>Victory.</b>') : t('<b>Your Hero has fallen.</b>');
    if (S.phase === 'enemy') return t('<b>Enemy turn.</b> Each enemy carries out the move it showed you, in numbered order.');
    const parts = [];
    if (S.freeMove) parts.push(t('1 free move (tap a piece)'));
    if (!S.gambitUsed) parts.push(t('1 Gambit (pick cards)'));
    if (!parts.length) return t('<b>All actions used.</b> End your turn when ready — unused dice become gold.');
    return t("<b>Your turn:</b> {parts}. Arrows show each enemy's next move; tap one to see its reach.", { parts: parts.join(' + ') });
  }

  // ---------- rendering ----------
  function render() {
    if (!S) return;
    renderPreview(); renderTop(); renderHL(); renderPieces(); renderIntents(); renderDice(); renderButtons(); renderHand(); renderSide();
    placeHandles();
  }

  function renderTop() {
    const hero = G.heroOf(S), L = G.leaderOf(S), enc = DATA.encounters[S.encId];
    $('title').innerHTML = `${esc(enc.name)} <small>${esc(enc.kind)}${isRun() ? ` · ${RUN.stage + 1}/${RUN.stops.length}` : ''}</small>`;
    $('gold').textContent = S.gold;
    const hhp = hero ? Math.max(0, hero.hp) : 0;
    $('heroHp').textContent = hhp + '/' + (hero ? hero.maxHp : 0);
    $('heroBar').style.width = (hero ? 100 * hhp / hero.maxHp : 0) + '%';
    if (L) {
      $('foeName').textContent = nm(L.type);
      $('foeHp').textContent = Math.max(0, L.hp) + '/' + L.maxHp;
      $('foeBar').style.width = 100 * Math.max(0, L.hp) / L.maxHp + '%';
    }
    $('turn').textContent = t('Turn {n}', { n: S.turn });
    const f = S.opts.fogTurn - S.turn;
    $('fog').textContent = f > 0 ? t('Fog in {n}', { n: f }) : t('Fog: −1 HP a turn');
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
          const lab = !tg || tg.side !== 'P' ? t('hit') : tg.maxHp ? (tg.armor ? t('armor') : '−' + it.dmg) : tg.armor ? t('armor') : t('kill');
          h += `<rect x="${b.x - 47}" y="${b.y - 47}" width="94" height="94" rx="8" fill="#ff4d3d1c" stroke="#ff4d3d" stroke-width="4"/>`;
          const lw = lab.length * 11 + 16;
          h += `<rect x="${b.x + 44 - lw}" y="${b.y - 44}" width="${lw}" height="26" rx="5" fill="#ff4d3d" stroke="#000" stroke-width="2"/>`;
          h += `<text x="${b.x + 44 - lw / 2}" y="${b.y - 25}" text-anchor="middle" font-size="19" fill="#fff" font-family="Jersey 10, Handjet, monospace">${lab}</text>`;
        }
        if (it.kind === 'move' && !it.skip) h += `<circle cx="${b.x}" cy="${b.y}" r="15" fill="none" stroke="${col}" stroke-width="4" stroke-dasharray="6 5"/>`;
        const bc = it.skip ? '#5a5048' : kind === 'atk' ? '#d8352a' : kind === 'arm' ? '#4c78a8' : '#6b5644';
        h += `<circle cx="${a.x - 33}" cy="${a.y - 33}" r="15" fill="${bc}" stroke="#000" stroke-width="3"/>`;
        h += `<text x="${a.x - 33}" y="${a.y - 26.5}" text-anchor="middle" font-size="19" fill="#fff" font-family="Jersey 10, Handjet, monospace">${it.order}</text>`;
        if (it.skip) h += `<path d="M${a.x - 20} ${a.y - 20} L${a.x + 20} ${a.y + 20} M${a.x + 20} ${a.y - 20} L${a.x - 20} ${a.y + 20}" stroke="#d9b3ff" stroke-width="7" stroke-linecap="round"/>`;
      });
    }
    $('intents').innerHTML = h;
  }

  const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  let diceSig = '';
  function renderDice() {
    const sig = JSON.stringify([S.dice, sel.dice, I18N.lang]);
    if (sig === diceSig) return;
    diceSig = sig;
    $('dice').innerHTML = S.dice.map((d, i) => {
      const pips = d.star ? '<span class="star">★</span>' : [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<i class="${PIPS[d.face].includes(k) ? '' : 'o'}"></i>`).join('');
      const lab = d.star ? '★' : d.face === 1 ? 'A' : d.face;
      const suit = d.suit ? `<span style="color:var(--${d.suit})">${SYM[d.suit]}</span>` : '';
      const name = d.star ? t('a Star (any rank)') : d.face === 1 ? t('Ace') : d.face;
      return `<button class="die ${sel.dice.includes(i) ? 'sel' : ''} ${d.used ? 'used' : ''} ${d.star ? 'is-star' : ''}" data-i="${i}" aria-label="${esc(t('Fate die showing {f}', { f: name }))}${d.suit ? ' ' + esc(DATA.suits[d.suit].name) : ''}${d.used ? esc(t(', used')) : ''}">${pips}<b>${lab}${suit}</b></button>`;
    }).join('');
  }

  function renderButtons() {
    const live = S.phase === 'player' && !S.result && !busy;
    const st = pend();
    const nSel = sel.cards.length;
    const mull = $('mull');
    mull.textContent = nSel ? t('Redraw {n} selected', { n: nSel }) : t('Re-roll dice');
    mull.disabled = !live || !!st || S.gambitUsed || S.mulligans <= 0 || nSel > S.opts.mulliganMax;
    mull.title = S.mulligans <= 0 ? t('Mulligan used this turn') : t('Mulligan, once per turn before your Gambit: redraw the selected cards (up to 5), or with none selected re-roll the dice');
    mull.setAttribute('aria-label', t('Mulligan: {s}', { s: mull.textContent }));
    const hero = DATA.heroes[S.heroType];
    $('pips').innerHTML = Array.from({ length: hero.cost }, (_, i) => `<i class="${i < S.charge ? 'on' : ''}"></i>`).join('');
    const ab = $('ability');
    ab.disabled = !live || !!st || S.charge < hero.cost;
    ab.classList.toggle('ready', !ab.disabled);
    $('end').disabled = !live;
    $('end').classList.toggle('main', live && (!S.freeMove && S.gambitUsed || !!S.result));
    $('sort').textContent = t('Sort: {s}', { s: t(sortBy) });
  }

  function renderChips() {
    const list = chipList;
    if (!list.length) return `<span class="chip" style="cursor:default">${esc(t('No pair yet: play a High card for an extra move, or Mulligan'))}</span>`;
    return list.map((o, i) => `<button class="chip" data-chip="${i}">${esc(handLabel(o.h))} <small>· ${esc(o.h.gambit)}${o.dice.length ? esc(t(' · +{n} die', { n: o.dice.length })) : ''}</small></button>`).join('');
  }
  let chipList = [], chipCache = [], chipSig = '';

  function renderPreview() {
    const st = pend(), pname = $('pname'), ptext = $('ptext'), chips = $('chips'), play = $('play'), skip = $('skip');
    previewDesc = null; pname.className = ''; skip.hidden = true; chips.innerHTML = ''; chipList = [];
    play.disabled = true; play.hidden = true; play.textContent = t('Play Gambit');
    $('clear').hidden = !(sel.cards.length || sel.dice.length) || !!st || S.phase !== 'player' || !!S.result;
    document.querySelectorAll('#gt div').forEach(d => d.classList.remove('on'));
    if (S.result) { pname.textContent = S.result === 'win' ? t('Victory') : t('Defeat'); ptext.textContent = ''; return; }
    if (S.phase === 'enemy') { pname.textContent = t('Enemy turn'); ptext.textContent = t('Enemies act in the numbered order.'); return; }
    if (st) {
      pname.textContent = st.k === 'target' ? DATA.spells[st.spell].name : st.k === 'moves' ? t(st.label) : (st.legend ? t('Legend') : t('Summon'));
      pname.className = 's6';
      ptext.textContent = pendingText(st);
      skip.hidden = false;
      skip.textContent = st.k === 'place' ? t('Skip') : t('Done');
      return;
    }
    const items = selItems();
    if (!items.length) {
      if (S.gambitUsed) { pname.textContent = t('Gambit played'); ptext.textContent = S.freeMove ? t('You still have your free move. Then End turn.') : t('End your turn when ready.'); return; }
      pname.textContent = t('Pick a hand');
      ptext.textContent = t('Tap cards, and dice as wild ranks. You can make:');
      const sig = JSON.stringify([S.hand.map(c => c.id), S.dice, S.opts.flushN, S.opts.straightN]);
      if (sig !== chipSig) { chipSig = sig; chipCache = G.findHands(S).filter(o => o.h.id !== 'high').slice(0, 4); }
      chipList = chipCache;
      chips.innerHTML = renderChips();
      return;
    }
    const h = G.evaluate(items, S.opts);
    if (!h.ok) {
      pname.textContent = t('Not a hand yet'); pname.className = 'bad';
      ptext.innerHTML = `<span class="warn">${esc(tr(h.why))}</span>`;
      return;
    }
    const selCards = sel.cards.map(id => S.hand.find(c => c.id === id)).filter(Boolean);
    previewDesc = G.describeGambit(S, h, selCards);
    document.querySelector(`#gt div[data-h="${h.id}"]`)?.classList.add('on');
    pname.className = 's' + h.strength;
    pname.innerHTML = `${esc(handLabel(h))} <small>· ${esc(h.gambit)}</small>`;
    const hero = DATA.heroes[S.heroType];
    const gain = selCards.filter(c => c.suit === hero.suit || c.enh === 'wild').length;
    const kept = S.dice.filter((d, i) => !d.used && !sel.dice.includes(i)).length;
    const pd = previewDesc;
    let x = pd.tpl ? esc(t(pd.tpl, { a: piecePhrase(pd.vars.a), b: pd.vars.b ? piecePhrase(pd.vars.b) : '' })) + '.' : esc(tr(pd.text.replace(/\.$/, ''))) + '.';
    if (pd.extra === 'crowns') x += ` <span class="plus">${esc(t('Twin Crowns: +1 extra move.'))}</span>`;
    if (gain && S.charge < hero.cost) x += ` <span class="plus">${esc(t('+{n} Soul Drain charge.', { n: Math.min(gain, hero.cost - S.charge) }))}</span>`;
    const g2 = 2 * selCards.filter(c => c.enh === 'gilded').length + (G.hasRelic(S, 'treasury') ? selCards.filter(c => c.suit === 'D' || c.enh === 'wild').length : 0);
    if (g2) x += ` <span class="plus">${esc(t('+{n} gold.', { n: g2 }))}</span>`;
    if (kept) x += ' ' + esc(t('Unused dice: +{n} gold.', { n: kept }));
    previewDesc.warns.forEach(w => { x += ` <span class="warn">${esc(tr(w))}.</span>`; });
    if (S.gambitUsed) x += ` <span class="warn">${esc(t('You already played a Gambit this turn.'))}</span>`;
    ptext.innerHTML = x;
    play.disabled = S.gambitUsed || busy;
    play.hidden = false;
    play.textContent = t('Play {g}', { g: h.gambit });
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
        el.className = 'card deal' + (c.enh ? ' enh-' + c.enh : ''); el.dataset.id = c.id;
        el.setAttribute('aria-label', t('{r} of {s}', { r: G.rankLabel(c.rank), s: DATA.suits[c.suit].name }) + (c.enh ? ', ' + DATA.enhancements[c.enh].name : ''));
        if (c.enh) el.title = DATA.enhancements[c.enh].name + ': ' + DATA.enhancements[c.enh].text;
        el.innerHTML = `<div class="in" style="animation-delay:${k++ * 0.05}s">${cardFace(c)}</div>`;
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
    const rel = (S.relics || []);
    $('relicPanel').hidden = !isRun();
    const sig = rel.join() + I18N.lang;
    if ($('relics').dataset.sig !== sig) {
      $('relics').dataset.sig = sig;
      $('relics').innerHTML = rel.length ? rel.map(relicLine).join('') : `<p class="mut" style="margin:0">${esc(t('No relics yet. Win battles and visit the shop to find them.'))}</p>`;
    }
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
        case 'gambit': stamp(e.name, e.gambit, e.strength, e.suit); sfx.stamp(e.strength); log(t('You play {h} — {g}', { h: e.name, g: e.gambit })); break;
        case 'spell': { const sp = DATA.spells[e.spell]; flash(`var(--${e.suit})`); sfx.spell(); log(t('{s} cast', { s: sp.name })); if (e.spell === 'souldrain') stamp(sp.name, t('Hero ability'), 6, 'S'); break; }
        case 'move': if (!e.push) sfx.move(); break;
        case 'attack': spark(e.x, e.y, e.side === 'P' ? '#f3e6c4' : '#ff6a3d'); sfx.hit(); shake(e.side === 'E' ? 4 : 3); break;
        case 'destroy': spark(e.x, e.y, e.side === 'P' ? '#7fa8ff' : '#ff8c4a'); log(t(e.side === 'P' ? 'Your {p} on {sq} falls' : '{p} on {sq} destroyed', { p: nm(e.type), sq: sqn(e) })); break;
        case 'damage':
          float(e.x, e.y, '−' + e.amount, 'dmg');
          if (e.side === 'P') { sfx.hurt(); flash('#ff2a1a'); }
          log(t('{p} takes {n} ({hp} HP left)', { p: nm(e.type), n: e.amount, hp: Math.max(0, e.hp) })); break;
        case 'heal': float(e.x, e.y, '+' + e.amount + ' HP', 'heal'); log(t('Hero heals {n}', { n: e.amount })); break;
        case 'armorBreak': float(e.x, e.y, t('Armor breaks'), 'arm'); sfx.armor(); log(t("{p}'s armor breaks", { p: nm(e.type) })); break;
        case 'armorUp': float(e.x, e.y, t('+Armor'), 'arm'); sfx.armor(); log(t('{p} gains Armor', { p: nm(e.type) })); break;
        case 'summon': sfx.place(); log(t(e.side === 'P' ? '{p} joins on {sq}' : '{p} arrives on {sq}', { p: nm(e.type), sq: sqn(e) })); break;
        case 'promote': float(e.x, e.y, t('Champion!'), 'gold'); log(t('Footman promoted to Champion')); break;
        case 'fog': float(e.x, e.y, t('Fog'), 'dmg'); flash('#7d4cc9'); log(t('The Fog bites')); break;
        case 'gold': { float(2, 5, t('+{n} gold', { n: e.amount }), 'gold'); sfx.gold(); if (e.why) log(t('+{n} gold ({why})', { n: e.amount, why: tr(e.why) })); break; }
        case 'charge': { const h = G.heroOf(S); if (h) float(h.x, h.y, t('+{n} charge', { n: e.amount }), 'info'); break; }
        case 'fizzle': toast(tr(e.text)); log(tr(e.text)); break;
        case 'float': float(e.x, e.y, tr(e.text), 'info'); break;
        case 'shot': shotFx(e.from, e.to); break;
        case 'zap': zap(e.x, e.y, e.suit); break;
        case 'stone': spark(e.x, e.y, '#bfae8f'); sfx.place(); break;
        case 'quake': shake(9); log(t('Quake: every enemy skips its next intent')); break;
        case 'rally': toast(tr(e.text)); log(tr(e.text)); shake(6); break;
        case 'roll': document.querySelectorAll('.die').forEach(d => { d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll'); }); sfx.dice(); break;
        case 'turn': sfx.turn(); if (e.turn > 1) log(t('Turn {n}', { n: e.turn }), 't'); break;
        case 'mulligan': log(t('Mulligan: redrew {n}', { n: e.n })); break;
        case 'shuffle': log(t('Discard pile shuffled into the deck')); break;
        case 'act': pulse(e.id); break;
        case 'relic': if (e.id === 'bones') log(t('Lucky Bones re-rolls a 1')); else if (e.id === 'bloodstone') log(t('Bloodstone heals your Hero')); break;
        case 'win': sfx.win(); log(t('Victory!'), 't'); break;
        case 'lose': sfx.lose(); log(t('Defeat'), 't'); break;
      }
    }
    if (S && S.result) setTimeout(showResult, 1100);
  }

  // ---------- actions ----------
  function doAct(cmd) {
    if (!S || busy) return false;
    audio();
    const r = G.act(S, cmd);
    if (!r.ok) { toast(tr(r.msg)); sfx.err(); return false; }
    render();
    runFx(S.events.splice(0));
    if (S.phase === 'player') saveGame();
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
    saveGame();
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
      else { sel.piece = p.id; if (!canMove(p)) toast(t(st && st.k === 'moves' ? 'That piece already moved' : 'Free move already used')); else sfx.pick(); }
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
    else { if (sel.cards.length >= 5) { toast(t('A hand is at most 5 cards')); return; } sel.cards.push(id); sfx.pick(); }
    render();
  }
  function toggleDie(i) {
    if (!S || busy || S.result || !S.dice[i] || S.dice[i].used) return;
    audio();
    const k = sel.dice.indexOf(i);
    if (k >= 0) { sel.dice.splice(k, 1); sfx.unpick(); }
    else { if (sel.dice.length >= S.opts.maxDicePerGambit) { toast(t('At most 2 dice per Gambit')); return; } sel.dice.push(i); sfx.pick(); }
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

  // ---------- small shared pieces (cards, dice faces, relics) ----------
  function cardFace(c, extra) {
    const glyph = G.def(DATA.rankPiece.find(([a, b]) => c.rank >= a && c.rank <= b)[2]).glyph;
    return `<div class="face${c.enh ? ' enh-' + c.enh : ''}${extra ? ' ' + extra : ''}" style="--c:var(--${c.suit})"><span class="r">${G.rankLabel(c.rank)}</span><span class="s">${SYM[c.suit]}</span><span class="pc2">${glyph + VS}</span><span class="b">${SYM[c.suit]}</span>${c.enh ? '<i class="en"></i>' : ''}</div>`;
  }
  function piecePhrase(v) {
    if (!v) return '';
    const n = nm(v.type), an = I18N.lang === 'en' && /^[AEIOU]/i.test(n);
    return t(v.armor ? 'an armored {p}' : an ? 'an {p}' : 'a {p}', { p: n });
  }
  const faceLabel = f => (f.star ? '★' : f.v === 1 ? 'A' : String(f.v));
  function miniFace(f, attrs, cls) {
    return `<button class="mf${f.star ? ' star' : ''}${f.suit ? ' suited' : ''}${cls ? ' ' + cls : ''}" ${attrs || 'disabled'} aria-label="${esc(f.star ? t('Star face') : t('Face {v}', { v: faceLabel(f) }))}${f.suit ? ' ' + esc(DATA.suits[f.suit].name) : ''}">${faceLabel(f)}${f.suit ? `<i style="color:var(--${f.suit})">${SYM[f.suit]}</i>` : ''}</button>`;
  }
  const diceFaces = (dice, pick) => dice.map((faces, d) => `<div class="drow"><span class="mut">${esc(t('Die {n}', { n: d + 1 }))}</span>${faces.map((f, k) =>
    miniFace(f, pick ? `data-act="face" data-d="${d}" data-f="${k}"` : null, pick && pickSel.die === d && pickSel.face === k ? 'on' : '')).join('')}</div>`).join('');
  const relicLine = id => { const r = DATA.relics[id]; return `<div class="rl"><span class="ri">${r.glyph + VS}</span><span><b>${esc(r.name)}</b> ${esc(r.text)}</span></div>`; };
  const armyText = army => {
    const n = {};
    army.forEach(p => { n[p] = (n[p] || 0) + 1; });
    return Object.entries(n).map(([p, k]) => `<span class="ag">${G.def(p).glyph + VS}</span>${k > 1 ? '×' + k + ' ' : ''}${esc(nm(p))}`).join(', ');
  };

  // ---------- title, help, menu ----------
  let screen = null; // the open screen's builder, so a language switch can redraw it
  const langRow = () => `<div class="langsw" role="group" aria-label="${esc(t('Language'))}">${['en', 'ru'].map(l =>
    `<button class="${I18N.lang === l ? 'on' : ''}" data-act="lang" data-lang="${l}" aria-pressed="${I18N.lang === l}">${l.toUpperCase()}</button>`).join('')}</div>`;

  function titleScreen() {
    screen = titleScreen;
    $('modal').dataset.from = 'title';
    const fan = ['10', 'J', 'Q', 'K', 'A'].map((r, i) => `<div class="face" style="--i:${i - 2}"><span class="r">${r}</span><span class="s">♠</span><span class="b">♠</span></div>`).join('');
    const o = OPTS, sl = c => c ? 'selected' : '';
    const sv = loadSave();
    const cont = sv ? `<button class="btn main" data-act="continue">${esc(t('Continue run · stop {a} of {b} · {hp} HP', { a: Math.min(sv.RUN.stage + 1, sv.RUN.stops.length), b: sv.RUN.stops.length, hp: sv.S && G.heroOf(sv.S) ? G.heroOf(sv.S).hp : sv.RUN.hp }))}</button>` : '';
    openModal(`<div class="box">
      ${langRow()}
      <div class="fanart">${fan}</div>
      <h1>Gambit Hand</h1>
      <p>${esc(t('Play poker hands to summon and command chess pieces. Bring the goblin Warlord to 0 HP before your Hero falls. Enemies always show their next move.'))}</p>
      <div class="row">${cont}<button class="btn ${sv ? '' : 'main'}" data-act="run">${esc(t('Start a new run — 7 stops'))}</button></div>
      ${sv ? `<p class="mut">${esc(t('A new run replaces your saved one.'))}</p>` : ''}
      <details><summary>${esc(t('Practice one battle'))}</summary>
        <div class="row" style="margin-top:10px">${Object.entries(DATA.encounters).map(([k, e]) => `<button class="btn small" data-act="one" data-enc="${k}">${esc(e.name)}${I18N.EN.encounters[k].kind !== 'Battle' ? ' · ' + esc(e.kind) : ''}</button>`).join('')}</div>
      </details>
      <details><summary>${esc(t('Playtest tuning'))}</summary>
        <div class="opts" style="margin-top:10px">
          <label for="o-seed">${esc(t('Seed (blank = random)'))}<input id="o-seed" inputmode="numeric" placeholder="${esc(t('random'))}"></label>
          <label for="o-hand">${esc(t('Hand size'))}<select id="o-hand">${[7, 8].map(n => `<option value="${n}" ${sl(o.handSize == n)}>${esc(t('{n} cards', { n }))}</option>`).join('')}</select></label>
          <label for="o-dice">${esc(t('Fate dice'))}<select id="o-dice"><option value="2" ${sl(o.dice == 2)}>${esc(t('2 dice'))}</option><option value="3" ${sl(o.dice == 3)}>${esc(t('3 dice (max 2 per Gambit)'))}</option></select></label>
          <label for="o-pairs">${esc(t('Pairs summon'))}<select id="o-pairs"><option value="0" ${sl(!o.pairsLow)}>${esc(t('Any piece (by rank)'))}</option><option value="1" ${sl(o.pairsLow)}>${esc(t('Footmen and Riders only'))}</option></select></label>
          <label for="o-fog">${esc(t('Fog starts'))}<select id="o-fog">${[7, 8, 9, 10, 12].map(n => `<option value="${n}" ${sl(o.fogTurn == n)}>${esc(t('Turn {n}', { n }))}</option>`).join('')}</select></label>
        </div>
        <p class="mut" style="margin-top:8px">${esc(t('These are the open questions from the design doc, so you can feel each option in play.'))}</p>
      </details>
      <div class="row"><button class="btn" data-act="help">${esc(t('How to play'))}</button>${S && !S.result && !demo && !isRun() ? `<button class="btn" data-act="resume">${esc(t('Back to battle'))}</button>` : ''}</div>
      <p class="mut ver">${VERSION}</p>
    </div>`);
  }
  function readOpts() {
    const v = id => $(id) ? $(id).value : null;
    if ($('o-hand')) {
      OPTS = { handSize: +v('o-hand'), dice: +v('o-dice'), pairsLow: v('o-pairs') === '1', fogTurn: +v('o-fog') };
      save('gh-opts', OPTS);
    }
    const sd = parseInt(v('o-seed'), 10);
    return sd > 0 ? sd : null;
  }
  let helpBack = null;
  function helpScreen() {
    screen = helpScreen;
    const items = [
      "<b>Win</b> by bringing the enemy Warlord (top of the board) to 0 HP. Your Hero's HP carries between battles.",
      '<b>Each turn</b> you get 1 free move with any piece, plus 1 Gambit: play a poker hand from your 7 cards.',
      "<b>The hand decides what happens</b>: a Pair summons a piece, Three of a kind an armored one, a Straight moves 5 pieces, a Flush casts its suit's spell. The card rank decides which piece (2–4 Footman, 5–7 Rider, 8–10 Mage, J–K Golem, A Champion).",
      '<b>Fate dice</b> are wild cards of their face rank (1 = Ace). Use up to 2 to finish a hand. Unused dice pay 1 gold each.',
      "<b>Pieces move like chess</b>. Moving onto an enemy attacks it: units die in one hit, Armor absorbs one hit, leaders lose HP equal to the attacker's Power.",
      '<b>Read the arrows.</b> Every enemy shows its next move and its order. Red means an attack. Move your pieces out of the way, block the path, or strike first.',
      "<b>Mulligan</b> once per turn before your Gambit: redraw the cards you selected, or re-roll the dice. Cards you don't play stay in your hand.",
      '<b>The Fog</b> drains 1 Hero HP a turn from turn 9, so press the attack.',
      '<b>A run</b> is 7 stops on the road to the Goblin King: battles, an elite, a shop, and two forks where you pick a battle or an event. After each battle, pick 1 of 3 rewards: a relic, a recruit, an enhanced card or a die upgrade. The game saves at every stop and every turn.'
    ];
    const back = helpBack || (S && !S.result && $('modal').dataset.from === 'battle' ? 'resume' : 'title');
    openModal(`<div class="box">${langRow()}<h2>${esc(t('How to play'))}</h2>
      <ol class="help">${items.map(i => `<li>${t(i)}</li>`).join('')}</ol>
      <div class="row"><button class="btn main" data-act="${back}">${esc(t(back === 'resume' ? 'Back to battle' : back === 'runview' ? 'Back' : 'Got it'))}</button></div></div>`);
  }
  function menuScreen() {
    screen = menuScreen;
    $('modal').dataset.from = 'battle';
    const run = isRun() ? t('Run, stop {a} of {b}', { a: RUN.stage + 1, b: RUN.stops.length }) : t('Single battle');
    openModal(`<div class="box">${langRow()}<h2>${esc(t('Menu'))}</h2>
      <p class="mut">${esc(t('Seed {s}', { s: RUN ? RUN.seed : '—' }))} · ${esc(run)} · ${VERSION}</p>
      ${isRun() ? runBar() : ''}
      <div class="row"><button class="btn main" data-act="resume">${esc(t('Resume'))}</button><button class="btn" data-act="help">${esc(t('How to play'))}</button>${isRun() ? `<button class="btn" data-act="deck">${esc(t('Deck'))}</button>` : ''}</div>
      <div class="row"><button class="btn" data-act="restart">${esc(t('Restart this battle'))}</button><button class="btn" data-act="sound">${esc(t(SOUND ? 'Sound: on' : 'Sound: off'))}</button></div>
      <div class="row"><button class="btn" data-act="title">${esc(t(isRun() ? 'Quit to title (run is saved)' : 'Quit to title'))}</button></div></div>`);
  }

  // ---------- battle result ----------
  function recordBattle() {
    if (S.logged) return;
    S.logged = true;
    const L = load('gh-playlog', { battles: 0, wins: 0, turns: 0, hands: {} });
    L.battles++; if (S.result === 'win') { L.wins++; L.turns += S.turn; }
    Object.entries(S.stats.hands).forEach(([k, n]) => { L.hands[k] = (L.hands[k] || 0) + n; });
    save('gh-playlog', L);
    return L;
  }
  function handBars(obj) {
    const rows = Object.entries(obj).sort((a, b) => DATA.hands[b[0]].strength - DATA.hands[a[0]].strength);
    const max = Math.max(1, ...rows.map(h => h[1]));
    return rows.map(([id, n]) => `<div><span>${esc(DATA.hands[id].name)}</span><i style="width:${100 * n / max}%"></i><span>${n}</span></div>`).join('');
  }
  function playLog() {
    const PL = load('gh-playlog', { battles: 0, wins: 0, turns: 0, hands: {} });
    const avg = PL.wins ? t(' · average {a} turns per win', { a: (PL.turns / PL.wins).toFixed(1) }) : '';
    return `<details><summary>${esc(t('Playtest log — all {n} battles in this browser', { n: PL.battles }))}</summary>
        <p class="mut" style="margin:8px 0">${esc(t('Won {w} of {b}', { w: PL.wins, b: PL.battles }) + avg + t('. The design doc asks which hands get played in M1: this is that log.'))}</p>
        <div class="bars">${handBars(PL.hands)}</div>
        <div class="row" style="margin-top:8px"><button class="btn small" data-act="resetlog">${esc(t('Reset log'))}</button></div></details>`;
  }
  function battleSummary() {
    const hero = G.heroOf(S), win = S.result === 'win';
    return win ? t('Won on turn {t} · Hero {hp}/{max} HP · +{g} gold, +{s} speed bonus', { t: S.turn, hp: hero.hp, max: hero.maxHp, g: S.reward.base, s: S.reward.speed })
      : t('Your Hero fell on turn {t}.', { t: S.turn });
  }
  function showResult(redraw) {
    if (!S || !S.result || (!redraw && !$('modal').hidden)) return;
    recordBattle();
    if (isRun()) {
      if (RUN.at === 'battle') { R.endBattle(RUN, S); saveGame(); }
      showRun();
      return;
    }
    screen = () => showResult(true);
    const win = S.result === 'win';
    const bars = handBars(S.stats.hands) || `<p class="mut">${esc(t('No Gambits played.'))}</p>`;
    openModal(`<div class="box ${win ? 'win' : 'lose'}">
      <h2>${esc(t(win ? 'Victory' : 'Defeat'))}</h2>
      <p class="big">${esc(battleSummary())}</p>
      <p class="mut">${esc(t('Gold {g} · Seed {s}', { g: S.gold, s: RUN.seed }))}</p>
      <h3>${esc(t('Hands played this battle'))}</h3><div class="bars">${bars}</div>
      ${playLog()}
      <div class="row"><button class="btn main" data-act="restart">${esc(t('Replay this battle'))}</button>
        <button class="btn" data-act="title">${esc(t('New game'))}</button></div></div>`);
  }

  // ---------- the run: map, rewards, shop, events ----------
  let pickSel = { die: null, face: null, value: null, card: null };
  function showRun() {
    if (!isRun()) return;
    $('modal').dataset.from = 'run';
    if (RUN.pick) { pickScreen(); return; }
    switch (RUN.at) {
      case 'map': mapScreen(); break;
      case 'reward': rewardScreen(); break;
      case 'shop': shopScreen(); break;
      case 'event': eventScreen(); break;
      case 'won': case 'lost': runEndScreen(); break;
      case 'battle': startBattle(); break;
    }
  }
  function runBar() {
    const hpPct = 100 * RUN.hp / RUN.maxHp;
    return `<div class="runbar">
      <div class="rb1"><span class="hpb you"><span>${esc(t('Hero'))}</span><span class="bar"><i style="width:${hpPct}%"></i></span><span>${RUN.hp}/${RUN.maxHp}</span></span>
        <span class="gold"><span class="coin"></span>${RUN.gold}</span><span>${esc(t('Deck'))} <b>${RUN.deck.length}</b></span></div>
      <div class="mut rb2">${esc(t('Starting Army:'))} ${armyText(RUN.army)}</div>
      ${RUN.relics.length ? `<div class="rlist">${RUN.relics.map(relicLine).join('')}</div>` : ''}
      <div class="dview">${diceFaces(RUN.dice, false)}</div>
    </div>`;
  }
  const NODE = { battle: '♟', fork: '?', elite: '♜', shop: '◎', boss: '♚' };
  function stopLine(st, i) {
    const enc = st.enc ? DATA.encounters[st.enc] : null, ev = st.ev ? DATA.events[st.ev] : null;
    const now = i === RUN.stage, done = i < RUN.stage;
    const h = RUN.history.find(x => x.stage === i);
    let title, body = '';
    switch (st.kind) {
      case 'battle': title = t('Battle'); body = esc(enc.name); break;
      case 'elite': title = t('Elite battle'); body = esc(enc.name) + ` <small>${esc(t('always gives a relic'))}</small>`; break;
      case 'shop': title = t('Shop'); body = esc(t('Relics, die upgrades, healing, card removal')); break;
      case 'boss': title = t('Boss'); body = esc(enc.name); break;
      case 'fork': title = t('Battle or Event'); body = done ? esc(st.pick === 'event' ? ev.name : enc.name) : `${esc(enc.name)} <small>${esc(t('or'))}</small> ${esc(ev.name)}`; break;
    }
    let act = '';
    if (now && RUN.at === 'map') {
      if (st.kind === 'fork') act = `<div class="row"><button class="btn main" data-act="go" data-pick="battle">${esc(t('Fight: {e}', { e: enc.name }))}</button><button class="btn main" data-act="go" data-pick="event">${esc(t('Event: {e}', { e: ev.name }))}</button></div>
        <p class="mut">${esc(t('A battle pays gold and a reward. An event is a short choice, with no fight.'))}</p>`;
      else act = `<div class="row"><button class="btn main" data-act="go">${esc(st.kind === 'shop' ? t('Enter the shop') : st.kind === 'boss' ? t('Face {e}', { e: enc.name }) : t('Fight: {e}', { e: enc.name }))}</button></div>`;
    }
    const mark = done ? `<small class="ok">${h ? esc(t('won on turn {n}', { n: h.turn })) : '✓'}</small>` : '';
    return `<li class="${done ? 'done' : now ? 'now' : ''} k-${st.kind}"><span class="ic">${NODE[st.kind]}${VS}</span><div class="nd"><div><b>${i + 1}. ${esc(title)}</b> · ${body} ${mark}</div>${act}</div></li>`;
  }
  function mapScreen() {
    screen = mapScreen;
    openModal(`<div class="box run">
      <div class="rhead"><h2>${esc(t('The road to the Goblin King'))}</h2>${langRow()}</div>
      ${runBar()}
      <ol class="map">${RUN.stops.map(stopLine).join('')}</ol>
      <div class="row"><button class="btn" data-act="deck">${esc(t('View deck'))}</button><button class="btn" data-act="runhelp">${esc(t('How to play'))}</button><button class="btn" data-act="title">${esc(t('Quit to title (run is saved)'))}</button></div>
      <p class="mut">${esc(t('Seed {s}', { s: RUN.seed }))} · ${VERSION}</p>
    </div>`);
    setTimeout(() => { const n = $('modal').querySelector('.map .now'); if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' }); }, 30);
  }
  function optionHtml(o, attrs, price) {
    let icon = '', title = '', text = '';
    if (o.type === 'relic' || o.kind === 'relic') { const r = DATA.relics[o.id]; icon = `<span class="ri big">${r.glyph + VS}</span>`; title = t('Relic: {r}', { r: r.name }); text = r.text; }
    else if (o.type === 'card') { icon = `<span class="mcard">${cardFace(o.card)}</span>`; const e = DATA.enhancements[o.card.enh]; title = t('{e} card: {c}', { e: e.name, c: G.rankLabel(o.card.rank) + SYM[o.card.suit] }); text = e.text + ' ' + t('Added to your deck.'); }
    else if (o.type === 'recruit') { icon = `<span class="ri big pcg">${G.def(o.piece).glyph + VS}</span>`; title = t('Recruit: {p}', { p: nm(o.piece) }); text = t('Joins your starting Army for every battle.') + ' ' + G.def(o.piece).text; }
    else if (o.type === 'die' || o.kind === 'die') { const u = DATA.dieUps[o.up]; icon = `<span class="ri big">${o.up === 'star' ? '★' : o.up === 'suited' ? `<span style="color:var(--${o.suit})">${SYM[o.suit]}</span>` : '⚅'}</span>`; title = t('Die upgrade: {u}', { u: u.name }) + (o.suit ? ' ' + SYM[o.suit] : ''); text = u.text + ' ' + t('You pick the face.'); }
    else if (o.kind === 'remove') { icon = '<span class="ri big">✕</span>'; title = t('Remove a card'); text = t('Take one card out of your deck for good.'); }
    else if (o.kind === 'heal') { icon = '<span class="ri big hl">♥</span>'; title = t('Heal {n} HP', { n: o.amount }); text = t('Patch up your Hero.'); }
    return `<button class="opt" ${attrs}>${icon}<span class="ot"><b>${esc(title)}</b><span>${esc(text)}</span></span>${price != null ? `<span class="price"><span class="coin"></span>${price}</span>` : ''}</button>`;
  }
  function rewardScreen() {
    screen = rewardScreen;
    const last = RUN.history[RUN.history.length - 1];
    const enc = last ? DATA.encounters[last.enc] : null;
    const head = S && S.result === 'win' && S.encId === (last && last.enc) ? battleSummary() : last ? t('Won on turn {t} · Hero {hp}/{max} HP', { t: last.turn, hp: RUN.hp, max: RUN.maxHp }) : '';
    const bars = S && S.result && S.stats ? handBars(S.stats.hands) : '';
    openModal(`<div class="box win">
      <h2>${esc(t('Victory'))}${enc ? ` <small class="mut">· ${esc(enc.name)}</small>` : ''}</h2>
      <p class="big">${esc(head)}</p>
      <h3>${esc(t(RUN.reward.elite ? 'The elite drops a relic: pick 1 of 3' : 'Pick 1 of 3 rewards'))}</h3>
      <div class="opts2">${RUN.reward.options.map((o, i) => optionHtml(o, `data-act="reward" data-i="${i}"`)).join('')}</div>
      ${runBar()}
      ${bars ? `<details><summary>${esc(t('Hands played this battle'))}</summary><div class="bars" style="margin-top:8px">${bars}</div></details>` : ''}
      ${playLog()}
    </div>`);
  }
  function shopScreen() {
    screen = shopScreen;
    const items = RUN.shop.stock.map((it, i) => {
      const why = R.canBuy(RUN, it);
      const label = it.sold ? t('Sold') : why && why !== 'Not enough gold' ? t(why) : '';
      return optionHtml(it, `data-act="buy" data-i="${i}" ${why ? 'disabled' : ''}${label ? ` title="${esc(label)}"` : ''}`, it.sold ? null : it.price).replace('</button>', label ? `<span class="why">${esc(label)}</span></button>` : '</button>');
    }).join('');
    openModal(`<div class="box run">
      <div class="rhead"><h2>${esc(t('Shop'))}</h2>${langRow()}</div>
      <p>${esc(t('A goblin peddler spreads out his wares. Prices are in gold.'))}</p>
      <div class="rb1 shopline"><span class="gold"><span class="coin"></span>${RUN.gold}</span><span>${esc(t('Hero'))} <b>${RUN.hp}/${RUN.maxHp}</b></span><span>${esc(t('Deck'))} <b>${RUN.deck.length}</b></span></div>
      <div class="opts2">${items}</div>
      <div class="row"><button class="btn" data-act="deck">${esc(t('View deck'))}</button><button class="btn main" data-act="leave">${esc(t('Leave the shop'))}</button></div>
      ${runBar()}
    </div>`);
  }
  function eventScreen() {
    screen = eventScreen;
    const E = DATA.events[RUN.event.id], out = RUN.event.outcome;
    let body;
    if (!out) {
      body = `<div class="opts2">${E.choices.map(c => {
        const why = R.choiceWhy(RUN, c);
        return `<button class="opt ev" data-act="choose" data-c="${c.id}" ${why ? 'disabled' : ''}><span class="ot"><b>${esc(E.ct[c.id])}</b>${why ? `<span class="why">${esc(t(why))}</span>` : ''}</span></button>`;
      }).join('')}</div>`;
    } else {
      const g = out.gained, bits = [];
      if (RUN.event.roll) { const r = RUN.event.roll; bits.push(t('You rolled {v}.', { v: r.star ? t('a Star') : r.v === 1 ? t('an Ace (1)') : r.v }) + (r.bones ? ' ' + t('Lucky Bones re-rolled a 1.') : '')); }
      if (g.relic) bits.push(t('New relic: {r} — {x}', { r: DATA.relics[g.relic].name, x: DATA.relics[g.relic].text }));
      if (g.card) bits.push(t('New card: {c} ({e})', { c: G.rankLabel(g.card.rank) + SYM[g.card.suit], e: DATA.enhancements[g.card.enh].name }));
      if (g.gold) bits.push(t('No relics left to win: +{n} gold instead.', { n: g.gold }));
      body = `<p class="big">${esc(E.out[out.key])}</p>${bits.map(b => `<p>${esc(b)}</p>`).join('')}
        <div class="row"><button class="btn main" data-act="leave">${esc(t('Continue'))}</button></div>`;
    }
    openModal(`<div class="box run">
      <div class="rhead"><h2>${esc(E.name)}</h2>${langRow()}</div>
      <p class="evtext">${esc(E.text)}</p>
      ${body}
      ${runBar()}
    </div>`);
  }
  function pickScreen() {
    screen = pickScreen;
    const p = RUN.pick;
    const canCancel = p.src !== 'event' || true;
    if (p.kind === 'die') {
      const u = DATA.dieUps[p.up];
      const why = pickSel.die != null ? R.dieUpValid(RUN, p.up, p.suit, pickSel) : 'Pick a die face';
      const vals = p.up === 'loaded' && pickSel.face != null ? `<p class="mut">${esc(t('New value for that face:'))}</p><div class="row vals">${[1, 2, 3, 4, 5, 6].map(v =>
        `<button class="mf big ${pickSel.value === v ? 'on' : ''}" data-act="val" data-v="${v}">${v === 1 ? 'A' : v}</button>`).join('')}</div>` : '';
      const hint = p.up === 'loaded' ? t('Tap the face to change, then its new value. 1 counts as an Ace.') : p.up === 'suited' ? t('Tap the face that will carry {s}.', { s: SYM[p.suit] + ' ' + DATA.suits[p.suit].name }) : t('Tap the face that becomes a Star.');
      openModal(`<div class="box run">
        <h2>${esc(u.name)}${p.suit ? ` <span style="color:var(--${p.suit})">${SYM[p.suit]}</span>` : ''}</h2>
        <p>${esc(u.text)} ${esc(hint)}</p>
        <div class="dview pick">${diceFaces(RUN.dice, true)}</div>
        ${vals}
        <div class="row"><button class="btn main" data-act="pickok" ${why ? 'disabled' : ''}>${esc(t('Apply'))}</button>${canCancel ? `<button class="btn" data-act="pickcancel">${esc(t('Back'))}</button>` : ''}</div>
        ${why && pickSel.die != null ? `<p class="mut">${esc(t(why))}</p>` : ''}
      </div>`);
      return;
    }
    // remove a card
    const sel2 = RUN.deck.find(c => c.id === pickSel.card);
    openModal(`<div class="box run wide">
      <h2>${esc(t('Remove a card'))}</h2>
      <p>${esc(t('Tap the card to take out of your deck for good. A thinner deck draws your best cards more often.'))}</p>
      ${deckGrid('rm')}
      <div class="row sticky"><button class="btn main" data-act="pickok" ${sel2 ? '' : 'disabled'}>${esc(sel2 ? t('Remove {c}', { c: G.rankLabel(sel2.rank) + SYM[sel2.suit] }) : t('Pick a card'))}</button><button class="btn" data-act="pickcancel">${esc(t('Back'))}</button></div>
    </div>`);
  }
  function deckGrid(mode) {
    const deck = (RUN.deck || []).slice().sort((a, b) => 'SHDC'.indexOf(a.suit) - 'SHDC'.indexOf(b.suit) || a.rank - b.rank);
    const by = {};
    deck.forEach(c => { (by[c.suit] = by[c.suit] || []).push(c); });
    return `<div class="deckg">${'SHDC'.split('').map(su => by[su] ? `<div class="dsuit"><span class="dh" style="color:var(--${su})">${SYM[su]} ${by[su].length}</span><div class="dcards">${by[su].map(c =>
      `<button class="mcard${pickSel.card === c.id ? ' on' : ''}" ${mode === 'rm' ? `data-act="rmc" data-id="${c.id}"` : 'disabled'} aria-label="${esc(t('{r} of {s}', { r: G.rankLabel(c.rank), s: DATA.suits[c.suit].name }))}${c.enh ? ', ' + esc(DATA.enhancements[c.enh].name) : ''}">${cardFace(c)}</button>`).join('')}</div></div>` : '').join('')}</div>`;
  }
  let deckBack = null;
  function deckScreen() {
    screen = deckScreen;
    const enh = Object.entries(DATA.enhancements).map(([k, e]) => `<div class="rl"><span class="mcard tiny">${cardFace({ rank: 9, suit: 'H', enh: k })}</span><span><b>${esc(e.name)}</b> ${esc(e.text)}</span></div>`).join('');
    openModal(`<div class="box run wide">
      <h2>${esc(t('Your deck'))} <small class="mut">· ${RUN.deck.length}</small></h2>
      ${deckGrid('view')}
      <details><summary>${esc(t('Card enhancements'))}</summary><div class="rlist" style="margin-top:8px">${enh}</div></details>
      <div class="row sticky"><button class="btn main" data-act="${deckBack || 'runview'}">${esc(t('Back'))}</button></div>
    </div>`);
  }
  function runEndScreen() {
    screen = runEndScreen;
    const won = RUN.at === 'won', st = RUN.stats;
    const cleared = RUN.history.filter(h => h.result === 'win').length;
    const last = RUN.history[RUN.history.length - 1];
    const head = won ? t('The Goblin King falls. You finished the run with {hp} HP.', { hp: RUN.hp })
      : t('Your Hero fell at stop {a} of {b}: {e}, turn {t}.', { a: RUN.stage + 1, b: RUN.stops.length, e: last ? DATA.encounters[last.enc].name : '', t: last ? last.turn : 0 });
    openModal(`<div class="box ${won ? 'win' : 'lose'} run">
      <h2>${esc(t(won ? 'Run complete!' : 'Run over'))}</h2>
      <p class="big">${esc(head)}</p>
      <p class="mut">${esc(t('Battles won {w} · average {a} turns · gold earned {g} · seed {s}', { w: cleared, a: st.wins ? (st.turns / st.wins).toFixed(1) : '—', g: st.goldEarned, s: RUN.seed }))}</p>
      ${RUN.relics.length ? `<h3>${esc(t('Relics'))}</h3><div class="rlist">${RUN.relics.map(relicLine).join('')}</div>` : ''}
      <h3>${esc(t('Hands played this run'))}</h3><div class="bars">${handBars(st.hands) || `<p class="mut">${esc(t('No Gambits played.'))}</p>`}</div>
      ${playLog()}
      <div class="row"><button class="btn main" data-act="run">${esc(t('Start a new run'))}</button>${won ? '' : `<button class="btn" data-act="retry">${esc(t('Retry the last battle (playtest)'))}</button>`}<button class="btn" data-act="title">${esc(t('Title screen'))}</button></div>
    </div>`);
  }

  function setLang(l) {
    I18N.set(l);
    applyStatic(); buildReference();
    diceSig = ''; chipSig = '';
    if ($('relics')) $('relics').dataset.sig = '';
    if (S) render();
    if (screen && !$('modal').hidden) screen();
  }

  function runAct(r, then) {
    if (!r.ok) { toast(tr(t(r.msg))); sfx.err(); return; }
    pickSel = { die: null, face: null, value: null, card: null };
    saveGame();
    if (then) then(); else showRun();
  }

  function onModal(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    audio();
    const a = b.dataset.act;
    if (a === 'run') { const seed = readOpts(); startRun('run', null, seed); }
    else if (a === 'one') { const seed = readOpts(); startRun('one', b.dataset.enc, seed); }
    else if (a === 'continue') { readOpts(); continueRun(); }
    else if (a === 'help') { readOpts(); helpBack = null; helpScreen(); }
    else if (a === 'runhelp') { helpBack = 'runview'; helpScreen(); }
    else if (a === 'title') { helpBack = null; deckBack = null; titleScreen(); }
    else if (a === 'resume') { readOpts(); closeModal(); }
    else if (a === 'restart') {
      if (isRun()) { if (RUN_SNAP) RUN = JSON.parse(RUN_SNAP); RUN.at = 'battle'; }
      else { RUN.hp = RUN.hpAtStart; RUN.gold = RUN.goldAtStart; }
      startBattle();
    }
    else if (a === 'retry') { if (RUN_SNAP) { RUN = JSON.parse(RUN_SNAP); RUN.at = 'battle'; startBattle(); } }
    else if (a === 'resetlog') { save('gh-playlog', { battles: 0, wins: 0, turns: 0, hands: {} }); b.textContent = t('Log cleared'); b.disabled = true; }
    else if (a === 'sound') { SOUND = !SOUND; save('gh-sound', SOUND); menuScreen(); }
    else if (a === 'lang') { readOpts(); setLang(b.dataset.lang); }
    // the run
    else if (a === 'runview') { helpBack = null; if (deckBack === 'menu') { deckBack = null; menuScreen(); } else showRun(); }
    else if (a === 'go') runAct(R.enter(RUN, b.dataset.pick || null));
    else if (a === 'reward') { sfx.gold(); runAct(R.pickReward(RUN, +b.dataset.i)); }
    else if (a === 'buy') { const r = R.buy(RUN, +b.dataset.i); if (r.ok && !r.needs) sfx.gold(); runAct(r); }
    else if (a === 'leave') runAct(R.leave(RUN));
    else if (a === 'choose') runAct(R.choose(RUN, b.dataset.c));
    else if (a === 'deck') { deckBack = $('modal').dataset.from === 'battle' ? 'menu' : null; deckScreen(); }
    else if (a === 'face') { pickSel.die = +b.dataset.d; pickSel.face = +b.dataset.f; sfx.pick(); pickScreen(); }
    else if (a === 'val') { pickSel.value = +b.dataset.v; sfx.pick(); pickScreen(); }
    else if (a === 'rmc') { pickSel.card = +b.dataset.id; sfx.pick(); pickScreen(); }
    else if (a === 'pickok') { const p = RUN.pick; const r = R.completePick(RUN, p.kind === 'die' ? { die: pickSel.die, face: pickSel.face, value: pickSel.value } : { card: pickSel.card }); if (r.ok) sfx.place(); runAct(r); }
    else if (a === 'pickcancel') runAct(R.cancelPick(RUN));
  }

  // ---------- side sheets (phones and tablets) ----------
  const SHEET_MQ = matchMedia('(max-width: 1020px)');
  // Keep the edge handles level with rows 4–5 of the board (centred on the A5/A4 line).
  let handleRaf = 0;
  function placeHandles() {
    if (handleRaf || !SHEET_MQ.matches) return;
    handleRaf = requestAnimationFrame(() => {
      handleRaf = 0;
      const r = $('board').getBoundingClientRect(), h = $('hLeft').offsetHeight || 120;
      const top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height * 2 / 6 - h / 2));
      $('hLeft').style.top = $('hRight').style.top = top + 'px';
    });
  }
  function setSheet(side) {
    const open = SHEET_MQ.matches ? side : null;
    document.body.classList.toggle('sheet-left', open === 'left');
    document.body.classList.toggle('sheet-right', open === 'right');
    $('hLeft').setAttribute('aria-expanded', open === 'left');
    $('hRight').setAttribute('aria-expanded', open === 'right');
    ['left', 'right'].forEach(s => { const el = $(s); if (SHEET_MQ.matches) el.toggleAttribute('inert', open !== s); else el.removeAttribute('inert'); });
    $('scrim').hidden = !open;
  }
  const sheetOpen = () => document.body.classList.contains('sheet-left') ? 'left' : document.body.classList.contains('sheet-right') ? 'right' : null;
  function bindSheets() {
    $('hLeft').addEventListener('click', () => { audio(); setSheet(sheetOpen() === 'left' ? null : 'left'); });
    $('hRight').addEventListener('click', () => { audio(); setSheet(sheetOpen() === 'right' ? null : 'right'); });
    $('scrim').addEventListener('click', () => setSheet(null));
    SHEET_MQ.addEventListener('change', () => { setSheet(null); placeHandles(); });
    addEventListener('scroll', placeHandles, { passive: true });
    addEventListener('resize', placeHandles);
    if (window.visualViewport) visualViewport.addEventListener('resize', placeHandles);
    document.fonts?.ready.then(placeHandles);
    // swipe a sheet back toward its edge to close it
    ['left', 'right'].forEach(side => {
      const el = $(side);
      let x0 = null, y0 = 0;
      el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchend', e => {
        if (x0 == null) return;
        const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && (side === 'left' ? dx < 0 : dx > 0)) setSheet(null);
      }, { passive: true });
    });
    setSheet(null);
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
    bindSheets();
    addEventListener('resize', () => { if (S) layoutHand(); });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && sheetOpen()) { setSheet(null); return; }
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
    applyStatic(); buildReference(); bind();
    if (data && data.S && data.RUN) {
      S = data.S; RUN = data.RUN; S.events = [];
      render();
      if (S.result) showResult();
      else if (S.phase === 'enemy') runEnemy();
      return;
    }
    RUN = { mode: 'one', list: ['raid'], stage: 0, seed: 424242, opts: Object.assign({}, OPTS), hp: null, gold: 0 };
    startBattle();
    demo = true;
    titleScreen();
  }
  window.claude?.hot?.snapshot?.(() => ({ S, RUN }));
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
  window.__gh = { get S() { return S; }, get RUN() { return RUN; }, act: doAct, endTurn, onSquare, startRun, render, showResult };
}
