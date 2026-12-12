// Gambit Hand — language layer (EN / RU). View-only: the rules engine stays English.
// Content names are swapped inside GH_DATA; UI strings use their English text as the key.
window.GH_I18N = (() => {
  'use strict';
  const DATA = window.GH_DATA;

  // English originals of every display field, taken before anything is swapped.
  const FIELDS = { pieces: ['name', 'text', 'tag'], hands: ['name', 'gambit', 'text'], suits: ['name', 'school'],
    spells: ['name', 'text', 'ask'], encounters: ['name', 'kind'], heroes: ['name'] };
  const EN = {};
  for (const [grp, keys] of Object.entries(FIELDS)) {
    EN[grp] = {};
    for (const [id, o] of Object.entries(DATA[grp])) { EN[grp][id] = {}; keys.forEach(k => { EN[grp][id][k] = o[k]; }); }
  }

  const RU_DATA = {
    pieces: {
      hero: { name: 'Чернокнижник', text: '1 клетка в любую сторону. Есть HP: если он падёт, забег окончен.' },
      footman: { name: 'Пехотинец', text: '1 вперёд; бьёт на 1 по диагонали вперёд. На 6-м ряду становится Чемпионом.' },
      rider: { name: 'Всадник', text: 'Прыжок буквой Г, через фигуры.' },
      mage: { name: 'Маг', text: 'По диагонали, до 3 клеток.' },
      golem: { name: 'Голем', text: 'По прямой, до 3 клеток.' },
      champion: { name: 'Чемпион', text: 'По любой линии, до 2 клеток.' },
      ironclad: { name: 'Железный страж', tag: 'Страж', text: 'Легенда. 1 клетка в любую сторону. Броня возвращается каждый ход.' },
      gryphon: { name: 'Грифон', text: 'Легенда. Прыжок буквой Г — и может прыгнуть второй раз за тот же ход.' },
      archmage: { name: 'Архимаг', text: 'Легенда. По диагонали до 3; атакует, не сходя с места.' },
      titan: { name: 'Титан', text: 'Легенда. По прямой до 3; уничтожает всех вражеских бойцов на пути.' },
      dragon: { name: 'Дракон', text: 'Легенда. По любой линии до 3, перелетает через фигуры. В броне.' },
      goblin: { name: 'Гоблин', text: 'Ходит на 1 вниз; бьёт на 1 по диагонали вниз.' },
      wolf: { name: 'Наездник на волке', tag: 'Волк', text: 'Прыжок буквой Г.' },
      archer: { name: 'Лучник', tag: 'Лучник', text: 'Стреляет в первую фигуру до 3 клеток прямо вниз, не сходя с места.' },
      shaman: { name: 'Шаман', tag: 'Шаман', text: 'По диагонали до 2. Вместо атаки даёт броню союзнику в пределах 2 клеток.' },
      ogre: { name: 'Огр', tag: 'Огр', text: 'По прямой до 2. Появляется в броне.' },
      warlord: { name: 'Вождь', text: '1 клетка, только по рядам 5–6. Каждые 3 хода призывает гоблина.' },
      goblinking: { name: 'Король гоблинов', text: '1 клетка, только по рядам 5–6. Каждые 2 хода призывает 2 гоблинов. На половине HP все враги один раз получают броню.' }
    },
    hands: {
      high: { name: 'Старшая карта', gambit: 'Приказ', text: 'Одна из твоих фигур ходит ещё раз.' },
      pair: { name: 'Пара', gambit: 'Вербовка', text: 'Призыв 1 фигуры на заднюю линию.' },
      twopair: { name: 'Две пары', gambit: 'Сбор', text: 'Призыв 2 фигур, по одной на пару.' },
      trips: { name: 'Тройка', gambit: 'Элитная вербовка', text: 'Призыв 1 фигуры в броне на ряды 1–2.' },
      straight: { name: 'Стрит', gambit: 'Натиск', text: 'До 5 разных фигур делают по одному ходу.' },
      flush: { name: 'Флеш', gambit: 'Чары', text: 'Заклинание I уровня этой масти.' },
      fullhouse: { name: 'Фулл-хаус', gambit: 'Боевой отряд', text: 'Элитная вербовка за тройку, вербовка за пару.' },
      quads: { name: 'Каре', gambit: 'Легенда', text: 'Призыв Легенды этого ранга.' },
      sflush: { name: 'Стрит-флеш', gambit: 'Катаклизм', text: 'Заклинание II уровня этой масти.' }
    },
    suits: {
      S: { name: 'Пики', school: 'Тень' }, H: { name: 'Червы', school: 'Жизнь' },
      D: { name: 'Бубны', school: 'Земля' }, C: { name: 'Трефы', school: 'Буря' }
    },
    spells: {
      bolt: { name: 'Стрела тьмы', text: 'Уничтожает 1 вражеского бойца или наносит 3 урона вражескому лидеру.', ask: 'Выбери врага для Стрелы тьмы' },
      eclipse: { name: 'Затмение', text: 'Уничтожает всех вражеских бойцов в одном ряду.', ask: 'Выбери ряд для Затмения' },
      ward: { name: 'Оберег', text: 'Даёт броню до 3 твоих фигур; Герой лечится на 2.', ask: 'Выбери до 3 фигур для брони' },
      rebirth: { name: 'Возрождение', text: 'Возвращает 3 последние потерянные фигуры на твои домашние ряды; Герой лечится на 5.' },
      rampart: { name: 'Стена', text: 'Ставит 2 каменных блока; +3 золота.', ask: 'Выбери клетки для каменных блоков' },
      quake: { name: 'Землетрясение', text: 'Все враги пропускают свой следующий ход.' },
      gust: { name: 'Порыв', text: 'Отталкивает всех врагов на 1 ряд назад.' },
      chain: { name: 'Цепная молния', text: 'Бьёт до 4 врагов: бойцы уничтожены, лидеры теряют 1 HP.', ask: 'Выбери до 4 врагов' },
      souldrain: { name: 'Похищение души', text: 'Уничтожает любого вражеского бойца; Герой лечится на 1.', ask: 'Выбери вражеского бойца' }
    },
    encounters: {
      raid: { name: 'Набег гоблинов', kind: 'Бой' },
      elite: { name: 'Отряд огра', kind: 'Элита' },
      boss: { name: 'Король гоблинов', kind: 'Босс' }
    },
    heroes: { warlock: { name: 'Чернокнижник' } }
  };

  // UI strings. Key = the English text in game.js / index.html; {x} are filled in by t().
  const RU = {
    // top bar, board, buttons
    'Hero': 'Герой', 'Gold': 'Золото', 'Menu': 'Меню', 'Turn {n}': 'Ход {n}', 'Fog in {n}': 'Туман через {n}',
    'Fog: −1 HP a turn': 'Туман: −1 HP за ход', 'End turn': 'Конец хода', 'Clear': 'Сброс', 'Done': 'Готово',
    'Skip': 'Пропуск', 'Play Gambit': 'Сыграть', 'Play {g}': 'Сыграть', 'Sort: {s}': 'По {s}', 'rank': 'рангу', 'suit': 'масти',
    'Re-roll dice': 'Переброс', 'Redraw {n} selected': 'Сменить {n}', 'Mulligan: {s}': 'Муллиган: {s}',
    'Mulligan used this turn': 'Муллиган в этом ходу уже использован',
    'Mulligan, once per turn before your Gambit: redraw the selected cards (up to 5), or with none selected re-roll the dice':
      'Муллиган — раз за ход, до гамбита: заменить выбранные карты (до 5), а если ничего не выбрано — перебросить кубики',
    'Drain': 'Душа', 'Soul Drain: destroy any enemy unit; Hero heals 1': 'Похищение души: уничтожает любого вражеского бойца, Герой лечится на 1',
    'Battle board, 5 columns by 6 rows': 'Поле боя, 5 столбцов на 6 рядов',
    'Fate die showing {f}': 'Кубик судьбы: {f}', ', used': ', использован', 'Ace': 'туз', '{r} of {s}': '{r}, {s}',
    'hit': 'удар', 'armor': 'броня', 'kill': 'убьёт',
    // sheets
    'Gambits': 'Гамбиты', 'Log': 'Журнал', 'Close': 'Закрыть',
    // side panels
    'Card rank → piece': 'Ранг карты → фигура',
    'Dice are wild cards of their face rank (1 = Ace), at most 2 per Gambit. They have no suit, so they never make a flush. Each unused die earns 1 gold.':
      'Кубики — джокеры ранга своей грани (1 = туз), не больше 2 на гамбит. Масти у них нет, поэтому флеш с ними не собрать. Каждый неиспользованный кубик приносит 1 золото.',
    'Spells (flush · straight flush)': 'Заклинания (флеш · стрит-флеш)', 'Spells ignore Armor.': 'Заклинания игнорируют броню.',
    'Tier II': 'Ур. II',
    'Every ♠ card you play in a Gambit adds 1 charge. At 6, Soul Drain destroys any enemy unit and heals your Hero 1. It costs no cards and does not use your Gambit.':
      'Каждая карта ♠ в гамбите даёт 1 заряд. На 6 зарядах Похищение души уничтожает любого вражеского бойца и лечит Героя на 1. Оно не тратит карты и не занимает гамбит.',
    'Deck': 'Колода', 'Discard': 'Сброс', 'Army': 'Армия', 'Battle log': 'Журнал боя', 'Playtest tools': 'Инструменты теста',
    'Keys:': 'Клавиши:', 'play': 'сыграть', 'end turn': 'конец хода', 'mulligan': 'муллиган', 'clear': 'сброс',
    'Engine tests and balance simulator': 'Тесты движка и симулятор баланса',
    // info line
    '<b>Victory.</b>': '<b>Победа.</b>', '<b>Your Hero has fallen.</b>': '<b>Твой Герой пал.</b>',
    '<b>Enemy turn.</b> Each enemy carries out the move it showed you, in numbered order.':
      '<b>Ход врага.</b> Каждый враг делает показанный ход, по порядку номеров.',
    '1 free move (tap a piece)': '1 ход фигурой', '1 Gambit (pick cards)': '1 гамбит картами',
    '<b>All actions used.</b> End your turn when ready — unused dice become gold.':
      '<b>Все действия сделаны.</b> Заверши ход — неиспользованные кубики станут золотом.',
    "<b>Your turn:</b> {parts}. Arrows show each enemy's next move; tap one to see its reach.":
      '<b>Твой ход:</b> {parts}. Стрелки — ходы врагов; нажми на врага, чтобы узнать больше.',
    'Enemy': 'Враг', 'Power': 'Сила', 'Armored': 'В броне', 'Next ({n}):': 'Дальше ({n}):',
    'stunned, skips its turn': 'оглушён, пропускает ход', 'attacks your {p} on {sq}': 'атакует: {p} на {sq}',
    'attacks {sq}': 'атакует {sq}', 'shoots your {p} on {sq} (first piece in its column)': 'стреляет: {p} на {sq} (первая фигура в столбце)',
    'shoots {sq} (first piece in its column)': 'стреляет в {sq} (первая фигура в столбце)', 'moves to {sq}': 'идёт на {sq}',
    'gives Armor to {p} on {sq}': 'даёт броню: {p} на {sq}', 'gives Armor to an ally': 'даёт броню союзнику', 'holds': 'стоит на месте',
    // pending steps
    'Tap a glowing square to place a {p}.': 'Нажми на светящуюся клетку, чтобы поставить: {p}.',
    'Tap a glowing square to place an armored {p}.': 'Нажми на светящуюся клетку, чтобы поставить: {p} в броне.',
    'Move up to {n} more different pieces, one move each, in any order. Tap a piece, then a square.':
      'Подвинь ещё до {n} разных фигур, по одному ходу каждой, в любом порядке. Нажми на фигуру, затем на клетку.',
    'Move one of your pieces once more. Tap a piece, then a square.': 'Подвинь одну из своих фигур ещё раз. Нажми на фигуру, затем на клетку.',
    ' ({n} left)': ' (осталось {n})',
    // preview
    'Victory': 'Победа', 'Defeat': 'Поражение', 'Enemy turn': 'Ход врага', 'Enemies act in the numbered order.': 'Враги действуют по порядку номеров.',
    'Order': 'Приказ', 'Charge': 'Натиск', 'Legend': 'Легенда', 'Summon': 'Призыв', 'Gambit played': 'Гамбит сыгран',
    'You still have your free move. Then End turn.': 'Остался свободный ход. Потом — конец хода.',
    'End your turn when ready.': 'Заверши ход, когда будешь готов.', 'Pick a hand': 'Собери комбинацию',
    'Tap cards, and dice as wild ranks. You can make:': 'Выбери карты (кубики — джокеры):',
    'Not a hand yet': 'Пока не комбинация', '+{n} Soul Drain charge.': '+{n} к заряду Похищения души.',
    'Unused dice: +{n} gold.': 'Неиспользованные кубики: +{n} золота.', 'You already played a Gambit this turn.': 'В этом ходу гамбит уже сыгран.',
    'No pair yet: play a High card for an extra move, or Mulligan': 'Пары нет: сыграй старшую карту ради лишнего хода или сделай муллиган',
    ' · +{n} die': ' · +{n} куб.',
    // battle log and effects
    'You play {h} — {g}': 'Ты играешь: {h} — {g}', '{s} cast': 'Заклинание: {s}', 'Hero ability': 'Способность Героя',
    'Your {p} on {sq} falls': 'Потеря: {p} на {sq}', '{p} on {sq} destroyed': 'Уничтожен: {p} на {sq}',
    '{p} takes {n} ({hp} HP left)': '{p}: −{n} HP (осталось {hp})', 'Hero heals {n}': 'Герой лечится на {n}',
    'Armor breaks': 'Броня сломана', "{p}'s armor breaks": '{p}: броня сломана', '+Armor': '+Броня', '{p} gains Armor': '{p}: получает броню',
    '{p} joins on {sq}': '{p} вступает в бой на {sq}', '{p} arrives on {sq}': '{p} появляется на {sq}',
    'Champion!': 'Чемпион!', 'Footman promoted to Champion': 'Пехотинец стал Чемпионом', 'Fog': 'Туман', 'The Fog bites': 'Туман жалит',
    '+{n} gold': '+{n} золота', '+{n} gold ({why})': '+{n} золота ({why})', '+{n} charge': '+{n} заряд',
    'Quake: every enemy skips its next intent': 'Землетрясение: все враги пропускают следующий ход',
    'Mulligan: redrew {n}': 'Муллиган: заменено карт — {n}', 'Discard pile shuffled into the deck': 'Сброс замешан обратно в колоду',
    'Victory!': 'Победа!', ' (battle {a} of {b})': ' (бой {a} из {b})',
    'That piece already moved': 'Эта фигура уже ходила', 'Free move already used': 'Свободный ход уже использован',
    'A hand is at most 5 cards': 'В комбинации не больше 5 карт', 'At most 2 dice per Gambit': 'Не больше 2 кубиков на гамбит',
    // title screen
    'Play poker hands to summon and command chess pieces. Bring the goblin Warlord to 0 HP before your Hero falls. Enemies always show their next move.':
      'Собирай покерные комбинации, чтобы призывать шахматные фигуры и командовать ими. Опусти HP гоблинского Вождя до 0, пока не пал твой Герой. Враги всегда показывают свой следующий ход.',
    'Start a run — 3 battles': 'Начать забег — 3 боя', 'Or play one battle:': 'Или сыграй один бой:', 'Playtest tuning': 'Настройки для теста',
    'Seed (blank = random)': 'Сид (пусто = случайный)', 'random': 'случайный', 'Hand size': 'Размер руки', '{n} cards': '{n} карт',
    'Fate dice': 'Кубики судьбы', '2 dice': '2 кубика', '3 dice (max 2 per Gambit)': '3 кубика (макс. 2 на гамбит)',
    'Pairs summon': 'Пара призывает', 'Any piece (by rank)': 'Любую фигуру (по рангу)', 'Footmen and Riders only': 'Только пехотинцев и всадников',
    'Fog starts': 'Туман начинается',
    'These are the open questions from the design doc, so you can feel each option in play.':
      'Это открытые вопросы из диздока — каждый вариант можно попробовать в игре.',
    'How to play': 'Как играть', 'Back to battle': 'Назад в бой', 'Language': 'Язык', 'Got it': 'Понятно',
    // help
    "<b>Win</b> by bringing the enemy Warlord (top of the board) to 0 HP. Your Hero's HP carries between battles.":
      '<b>Победа</b> — когда HP вражеского Вождя (вверху поля) падает до 0. HP твоего Героя переходит из боя в бой.',
    '<b>Each turn</b> you get 1 free move with any piece, plus 1 Gambit: play a poker hand from your 7 cards.':
      '<b>Каждый ход</b> у тебя есть 1 свободный ход любой фигурой и 1 гамбит: сыграй покерную комбинацию из своих 7 карт.',
    "<b>The hand decides what happens</b>: a Pair summons a piece, Three of a kind an armored one, a Straight moves 5 pieces, a Flush casts its suit's spell. The card rank decides which piece (2–4 Footman, 5–7 Rider, 8–10 Mage, J–K Golem, A Champion).":
      '<b>Комбинация решает, что произойдёт</b>: пара призывает фигуру, тройка — фигуру в броне, стрит двигает 5 фигур, флеш читает заклинание своей масти. Ранг карты определяет фигуру (2–4 пехотинец, 5–7 всадник, 8–10 маг, J–K голем, A чемпион).',
    '<b>Fate dice</b> are wild cards of their face rank (1 = Ace). Use up to 2 to finish a hand. Unused dice pay 1 gold each.':
      '<b>Кубики судьбы</b> — джокеры ранга своей грани (1 = туз). Добавь до 2, чтобы закончить комбинацию. Каждый неиспользованный кубик приносит 1 золото.',
    "<b>Pieces move like chess</b>. Moving onto an enemy attacks it: units die in one hit, Armor absorbs one hit, leaders lose HP equal to the attacker's Power.":
      '<b>Фигуры ходят как в шахматах</b>. Ход на клетку врага — это атака: бойцы гибнут от одного удара, броня поглощает один удар, лидеры теряют столько HP, какова Сила атакующего.',
    '<b>Read the arrows.</b> Every enemy shows its next move and its order. Red means an attack. Move your pieces out of the way, block the path, or strike first.':
      '<b>Читай стрелки.</b> Каждый враг показывает свой следующий ход и его порядок. Красный — атака. Убери фигуры с пути, перекрой путь или ударь первым.',
    "<b>Mulligan</b> once per turn before your Gambit: redraw the cards you selected, or re-roll the dice. Cards you don't play stay in your hand.":
      '<b>Муллиган</b> — раз за ход, до гамбита: замени выбранные карты или перебрось кубики. Несыгранные карты остаются в руке.',
    '<b>The Fog</b> drains 1 Hero HP a turn from turn 9, so press the attack.':
      '<b>Туман</b> с 9-го хода отнимает у Героя 1 HP за ход, так что не медли.',
    // menu
    'Seed {s}': 'Сид {s}', 'Run, battle {a} of {b}': 'Забег, бой {a} из {b}', 'Single battle': 'Одиночный бой', 'Resume': 'Продолжить',
    'Restart this battle': 'Заново этот бой', 'Sound: on': 'Звук: вкл', 'Sound: off': 'Звук: выкл', 'Quit to title': 'В главное меню',
    // result
    'Run complete!': 'Забег пройден!',
    'Won on turn {t} · Hero {hp}/{max} HP · +{g} gold, +{s} speed bonus': 'Победа на ходу {t} · Герой {hp}/{max} HP · +{g} золота, +{s} за скорость',
    'Your Hero fell on turn {t}.': 'Твой Герой пал на ходу {t}.', 'Gold {g} · Seed {s}': 'Золото {g} · Сид {s}', ' · Battle {a} of {b}': ' · Бой {a} из {b}',
    'Hands played this battle': 'Сыгранные комбинации', 'No Gambits played.': 'Гамбитов не было.',
    'Playtest log — all {n} battles in this browser': 'Журнал теста — все бои в этом браузере: {n}',
    'Won {w} of {b}': 'Побед: {w} из {b}', ' · average {a} turns per win': ' · в среднем {a} хода на победу',
    '. The design doc asks which hands get played in M1: this is that log.': '. Диздок спрашивает, какие комбинации играют в M1, — это и есть тот журнал.',
    'Reset log': 'Сбросить журнал', 'Log cleared': 'Журнал сброшен', 'Next: {e}': 'Дальше: {e}', 'Replay this battle': 'Переиграть бой', 'New game': 'Новая игра'
  };

  // Engine messages (fixed English) -> Russian.
  const RU_ENGINE = {
    'Select cards to form a hand': 'Выбери карты для комбинации', 'Play at least one card with your dice': 'К кубикам нужна хотя бы одна карта',
    'At most 2 dice per Gambit': 'Не больше 2 кубиков на гамбит', 'A hand is at most 5 cards and dice': 'В комбинации не больше 5 карт и кубиков',
    'Two cards need the same rank (Pair)': 'Две карты должны быть одного ранга (пара)',
    'Three cards need the same rank (Three of a kind)': 'Три карты должны быть одного ранга (тройка)',
    'Four cards: two pairs, or four of a kind': 'Четыре карты: две пары или каре',
    'Five cards: straight, flush or full house — every card must count': 'Пять карт: стрит, флеш или фулл-хаус — в деле должна быть каждая карта',
    'Every enemy gains Armor!': 'Все враги получают броню!', 'Stunned': 'Оглушён', 'Fizzled': 'Сорвалось', 'Missed': 'Мимо', 'Blocked': 'Путь закрыт',
    'Legend already summoned': 'Легенда уже призвана', 'Army is full: summon fizzles': 'Армия полна: призыв сорвался',
    'No room: summon fizzles': 'Нет места: призыв сорвался', 'No targets: spell fizzles': 'Нет целей: заклинание сорвалось',
    'No empty square: the summon fizzles': 'Нет свободной клетки: призыв сорвётся', 'No valid targets right now': 'Сейчас нет подходящих целей',
    'Order — one of your pieces makes an extra move': 'Приказ — одна из твоих фигур ходит ещё раз',
    'Charge — up to 5 different pieces each make one move': 'Натиск — до 5 разных фигур делают по одному ходу',
    'Not your turn': 'Сейчас не твой ход', 'Pick one of your pieces': 'Выбери свою фигуру', 'Finish the current Gambit first': 'Сначала закончи текущий гамбит',
    'That piece already moved in this Gambit': 'Эта фигура уже ходила в этом гамбите', 'Free move already used': 'Свободный ход уже использован',
    'Illegal move': 'Так ходить нельзя', 'Finish the current action first': 'Сначала закончи текущее действие', 'Only one Gambit per turn': 'Только один гамбит за ход',
    'Card not in hand': 'Этой карты нет в руке', 'Die not available': 'Кубик недоступен', 'Nothing to place': 'Нечего ставить',
    'Not a valid square': 'Сюда нельзя', 'Nothing to target': 'Нет цели', 'Not a valid target': 'Неподходящая цель', 'Nothing to skip': 'Нечего пропускать',
    'Not charged yet': 'Ещё не заряжено', 'No enemy unit to target': 'Нет вражеского бойца для цели',
    'Mulligan comes before your Gambit': 'Муллиган — только до гамбита', 'No Mulligan left this turn': 'Муллиган в этом ходу уже использован',
    'Unknown command': 'Неизвестная команда', 'unused dice': 'неиспользованные кубики'
  };
  const RU_PATTERNS = [
    [/^Pick 1–(\d+) cards to redraw$/, 'Выбери от 1 до $1 карт для замены'],
    [/^Army is full \((\d+)\): the summon fizzles$/, 'Армия полна ($1): призыв сорвётся'],
    [/^Room for only (\d+) more piece$/, 'Свободных мест для фигур: $1'],
    [/^Recruit — summon a (.+) on your back row$/, 'Вербовка — призыв на заднюю линию: $1'],
    [/^Muster — summon a (.+) and a (.+)$/, 'Сбор — призыв: $1 и $2'],
    [/^Elite Recruit — an armored (.+) in rows 1–2$/, 'Элитная вербовка — $1 в броне, ряды 1–2'],
    [/^Warband — an armored (.+) and a (.+)$/, 'Боевой отряд — $1 в броне и $2'],
    [/^Legend used this battle — an armored (.+) instead$/, 'Легенда уже была в этом бою — вместо неё $1 в броне'],
    [/^Legend — summon the (.+)$/, 'Легенда — призыв: $1']
  ];

  // Russian rank words for hand labels: genitive plural ("пара тузов") and nominative plural ("тузы").
  const GEN = { 2: 'двоек', 3: 'троек', 4: 'четвёрок', 5: 'пятёрок', 6: 'шестёрок', 7: 'семёрок', 8: 'восьмёрок', 9: 'девяток', 10: 'десяток', 11: 'валетов', 12: 'дам', 13: 'королей', 14: 'тузов' };
  const NOM = { 2: 'двойки', 3: 'тройки', 4: 'четвёрки', 5: 'пятёрки', 6: 'шестёрки', 7: 'семёрки', 8: 'восьмёрки', 9: 'девятки', 10: 'десятки', 11: 'валеты', 12: 'дамы', 13: 'короли', 14: 'тузы' };

  const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
  const api = {
    lang: 'en', EN,
    t(s, v) { return fill(api.lang === 'ru' && RU[s] != null ? RU[s] : s, v); },
    tr(s) {
      if (api.lang !== 'ru' || s == null) return s;
      if (RU_ENGINE[s] != null) return RU_ENGINE[s];
      for (const [re, out] of RU_PATTERNS) if (re.test(s)) return s.replace(re, out);
      return s;
    },
    // Returns a Russian hand label, or null to use the English one.
    handLabel(h, sym, rankLabel) {
      if (api.lang !== 'ru') return null;
      const g = h.groups;
      switch (h.id) {
        case 'high': return 'Старшая карта ' + rankLabel(g[0].r);
        case 'pair': return 'Пара ' + GEN[g[0].r];
        case 'twopair': return 'Две пары: ' + NOM[g[0].r] + ' и ' + NOM[g[1].r];
        case 'trips': return 'Тройка ' + GEN[g[0].r];
        case 'straight': return 'Стрит до ' + rankLabel(h.top);
        case 'flush': return sym[h.suit] + ' Флеш';
        case 'fullhouse': return 'Фулл-хаус: ' + NOM[g[0].r] + ' и ' + NOM[g[1].r];
        case 'quads': return 'Каре ' + GEN[g[0].r];
        case 'sflush': return sym[h.suit] + ' Стрит-флеш';
      }
      return null;
    },
    set(lang) {
      api.lang = lang === 'ru' ? 'ru' : 'en';
      for (const [grp, keys] of Object.entries(FIELDS)) {
        for (const [id, o] of Object.entries(DATA[grp])) {
          const src = api.lang === 'ru' ? Object.assign({}, EN[grp][id], (RU_DATA[grp] || {})[id]) : EN[grp][id];
          keys.forEach(k => { if (src[k] !== undefined) o[k] = src[k]; else delete o[k]; });
        }
      }
      document.documentElement.lang = api.lang;
      try { localStorage.setItem('gh-lang', JSON.stringify(api.lang)); } catch (e) { /* storage unavailable */ }
    }
  };

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('gh-lang')); } catch (e) { /* none */ }
  api.set(saved || ((navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en'));
  return api;
})();
