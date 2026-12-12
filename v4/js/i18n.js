// Gambit Hand — language layer (EN / RU). View-only: the rules engine stays English.
// Content names are swapped inside GH_DATA; UI strings use their English text as the key.
window.GH_I18N = (() => {
  'use strict';
  const DATA = window.GH_DATA;

  // English originals of every display field, taken before anything is swapped.
  const FIELDS = { pieces: ['name', 'text', 'tag'], hands: ['name', 'gambit', 'text'], suits: ['name', 'school'],
    spells: ['name', 'text', 'ask'], encounters: ['name', 'kind'], heroes: ['name'],
    relics: ['name', 'text'], enhancements: ['name', 'text'], dieUps: ['name', 'text'], events: ['name', 'text', 'ct', 'out'] };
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
      wolves: { name: 'Волчья стая', kind: 'Бой' },
      archers: { name: 'Строй лучников', kind: 'Бой' },
      warcamp: { name: 'Военный лагерь', kind: 'Бой' },
      shamans: { name: 'Круг шаманов', kind: 'Бой' },
      patrol: { name: 'Дозор огра', kind: 'Бой' },
      elite: { name: 'Отряд огра', kind: 'Элита' },
      hunt: { name: 'Охота волчьего вожака', kind: 'Элита' },
      boss: { name: 'Король гоблинов', kind: 'Босс' }
    },
    heroes: { warlock: { name: 'Чернокнижник' } },
    relics: {
      banner: { name: 'Знамя кавалерии', text: 'Призванные тобой всадники появляются в броне.' },
      crowns: { name: 'Две короны', text: 'Две пары дают ещё 1 свободный ход.' },
      coin: { name: 'Монета игрока', text: 'У тебя 2 муллигана за ход.' },
      discipline: { name: 'Железная дисциплина', text: 'Пехотинцы становятся Чемпионами на 5-м ряду, а не на 6-м.' },
      ink: { name: 'Тайные чернила', text: 'Для флеша хватит 4 карт.' },
      road: { name: 'Короткий путь', text: 'Для стрита хватит 4 карт.' },
      bloodstone: { name: 'Кровавый камень', text: 'Твой Герой лечится на 1 за каждого бойца, которого уничтожает сам.' },
      bones: { name: 'Счастливые кости', text: 'Кубик, выпавший на 1, один раз перебрасывается сам.' },
      drums: { name: 'Боевые барабаны', text: 'Фигуры, которые ходят во время Натиска, получают +1 к Силе до конца хода.' },
      treasury: { name: 'Казна', text: '+1 золото за каждую сыгранную карту ♦.' }
    },
    enhancements: {
      gilded: { name: 'Позолоченная', text: '+2 золота, когда её играешь.' },
      steel: { name: 'Стальная', text: 'Фигура, призванная с её помощью, получает броню.' },
      wild: { name: 'Дикая', text: 'Считается картой любой масти.' }
    },
    dieUps: {
      loaded: { name: 'Утяжелённая грань', text: 'Замени значение одной грани на любое.' },
      suited: { name: 'Грань с мастью', text: 'Грань получает масть, и с ней можно собрать флеш.' },
      star: { name: 'Звёздная грань', text: 'Грань считается любым нужным рангом.' }
    },
    events: {
      gambler: { name: 'Игрок', text: 'Ухмыляющийся гоблин трясёт стаканчик. «Брось свой кубик, Чернокнижник. Четыре и выше — приз твой. Меньше — расплатишься кровью».',
        ct: { roll: 'Бросить первый кубик судьбы: реликвия на 4–6 или звезде, −5 HP на 1–3', leave: 'Уйти' },
        out: { ok: 'Кубик ложится высоко. Гоблин ругается и отдаёт реликвию.', bad: 'Низко. Гоблин хохочет, и его нож находит тебя.', leave: 'Ты встаёшь из-за стола. Гоблин пожимает плечами и ищет другого простака.' } },
      shrine: { name: 'Разрушенное святилище', text: 'Старый алтарь зарос мхом. Среди подношений блестят монеты, а воздух всё ещё тёплый.',
        ct: { pray: 'Помолиться: вылечить 6 HP', loot: 'Забрать подношения: +10 золота, −4 HP' },
        out: { pray: 'Тебя наполняет тепло.', loot: 'Монеты жгут руки, но тратятся как обычные.' } },
      deserter: { name: 'Гоблин-дезертир', text: 'Гоблин с мешком добычи умоляет не выдавать его Вождю. Он знает наёмника, который ищет работу.',
        ct: { hire: 'Заплатить 5 золота: Голем вступает в твою армию', rob: 'Отобрать добычу: +6 золота', leave: 'Отпустить его' },
        out: { hire: 'Голем, громыхая, встаёт в твой строй.', rob: 'Он убегает, лишившись кошелька.', leave: 'Он кланяется и скрывается в кустах.' } },
      forge: { name: 'Кузница гнома', text: 'Гном-кузнец предлагает свою наковальню. «Сталь для твоей колоды — или переплавлю ненужную карту».',
        ct: { steel: 'Помочь у горна (−3 HP): добавить стальную карту', melt: 'Переплавить карту: убрать её из колоды', leave: 'Уйти' },
        out: { steel: 'В колоду ложится новая карта со стальной кромкой.', melt: 'Карта сворачивается в пламени.', leave: 'Гном возвращается к своему молоту.' } },
      campfire: { name: 'Тихий костёр', text: 'Безопасное место для отдыха. У огня кто-то оставил точильный камень.',
        ct: { rest: 'Отдохнуть: вылечить 8 HP', carve: 'Подточить кубики: утяжелённая грань' },
        out: { rest: 'Ты спишь, а к утру силы возвращаются.', carve: 'Ты вырезаешь на кости новую грань.' } }
    }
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
    'End your turn when ready.': 'Заверши ход, когда захочешь.', 'Pick a hand': 'Собери комбинацию',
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
    'Reset log': 'Сбросить журнал', 'Log cleared': 'Журнал сброшен', 'Next: {e}': 'Дальше: {e}', 'Replay this battle': 'Переиграть бой', 'New game': 'Новая игра',
    // M2: the run
    'Run': 'Забег', 'Relics': 'Реликвии', ' (stop {a} of {b})': ' (остановка {a} из {b})', 'Run resumed on turn {n}': 'Забег продолжен с хода {n}',
    'Start a new run — 7 stops': 'Новый забег — 7 остановок', 'Start a new run': 'Новый забег', 'A new run replaces your saved one.': 'Новый забег заменит сохранённый.',
    'Continue run · stop {a} of {b} · {hp} HP': 'Продолжить забег · остановка {a} из {b} · {hp} HP', 'Practice one battle': 'Тренировка: один бой',
    'Quit to title (run is saved)': 'В главное меню (забег сохранён)', 'Run, stop {a} of {b}': 'Забег, остановка {a} из {b}', 'Title screen': 'Главное меню',
    '<b>A run</b> is 7 stops on the road to the Goblin King: battles, an elite, a shop, and two forks where you pick a battle or an event. After each battle, pick 1 of 3 rewards: a relic, a recruit, an enhanced card or a die upgrade. The game saves at every stop and every turn.':
      '<b>Забег</b> — 7 остановок на пути к Королю гоблинов: бои, элитный бой, лавка и две развилки, где ты выбираешь бой или событие. После каждого боя выбери 1 награду из 3: реликвию, рекрута, улучшенную карту или улучшение кубика. Игра сохраняется на каждой остановке и каждом ходу.',
    'The road to the Goblin King': 'Путь к Королю гоблинов', 'Starting Army:': 'Стартовая армия:', 'View deck': 'Колода', 'Die {n}': 'Кубик {n}',
    'Battle': 'Бой', 'Elite battle': 'Элитный бой', 'Shop': 'Лавка', 'Boss': 'Босс', 'Battle or Event': 'Бой или событие', 'or': 'или',
    'always gives a relic': 'всегда даёт реликвию', 'Relics, die upgrades, healing, card removal': 'Реликвии, улучшения кубиков, лечение, удаление карт',
    'Fight: {e}': 'В бой: {e}', 'Event: {e}': 'Событие: {e}', 'Enter the shop': 'Зайти в лавку', 'Face {e}': 'Сразиться: {e}', 'won on turn {n}': 'победа на ходу {n}',
    'A battle pays gold and a reward. An event is a short choice, with no fight.': 'Бой приносит золото и награду. Событие — короткий выбор без боя.',
    'Won on turn {t} · Hero {hp}/{max} HP': 'Победа на ходу {t} · Герой {hp}/{max} HP',
    'Pick 1 of 3 rewards': 'Выбери 1 награду из 3', 'The elite drops a relic: pick 1 of 3': 'Элита оставляет реликвию: выбери 1 из 3',
    'Relic: {r}': 'Реликвия: {r}', '{e} card: {c}': '{e} карта: {c}', 'Added to your deck.': 'Добавляется в колоду.',
    'Recruit: {p}': 'Рекрут: {p}', 'Joins your starting Army for every battle.': 'Вступает в стартовую армию на каждый бой.',
    'Die upgrade: {u}': 'Улучшение кубика: {u}', 'You pick the face.': 'Грань выбираешь ты.',
    'Remove a card': 'Убрать карту', 'Take one card out of your deck for good.': 'Навсегда убрать одну карту из колоды.',
    'Heal {n} HP': 'Вылечить {n} HP', 'Patch up your Hero.': 'Подлатать Героя.',
    'A goblin peddler spreads out his wares. Prices are in gold.': 'Гоблин-торговец раскладывает товар. Цены в золоте.',
    'Leave the shop': 'Уйти из лавки', 'Sold': 'Продано', 'Continue': 'Дальше',
    'You rolled {v}.': 'Выпало: {v}.', 'a Star': 'звезда', 'an Ace (1)': 'туз (1)', 'Lucky Bones re-rolled a 1.': 'Счастливые кости перебросили единицу.',
    'New relic: {r} — {x}': 'Новая реликвия: {r} — {x}', 'New card: {c} ({e})': 'Новая карта: {c} ({e})',
    'No relics left to win: +{n} gold instead.': 'Реликвий больше нет: вместо неё +{n} золота.',
    'New value for that face:': 'Новое значение грани:', 'Tap the face to change, then its new value. 1 counts as an Ace.': 'Нажми на грань, затем выбери новое значение. 1 — это туз.',
    'Tap the face that will carry {s}.': 'Нажми на грань, которая получит масть: {s}.', 'Tap the face that becomes a Star.': 'Нажми на грань, которая станет звездой.',
    'Apply': 'Применить', 'Back': 'Назад', 'Star face': 'Звёздная грань', 'Face {v}': 'Грань {v}', 'a Star (any rank)': 'звезда (любой ранг)',
    'Tap the card to take out of your deck for good. A thinner deck draws your best cards more often.': 'Нажми на карту, которую уберёшь навсегда. В тонкой колоде лучшие карты приходят чаще.',
    'Remove {c}': 'Убрать {c}', 'Pick a card': 'Выбери карту', 'Your deck': 'Твоя колода', 'Card enhancements': 'Улучшения карт',
    'The Goblin King falls. You finished the run with {hp} HP.': 'Король гоблинов пал. Забег пройден, у Героя {hp} HP.',
    'Your Hero fell at stop {a} of {b}: {e}, turn {t}.': 'Твой Герой пал на остановке {a} из {b}: {e}, ход {t}.',
    'Run over': 'Забег окончен', 'Battles won {w} · average {a} turns · gold earned {g} · seed {s}': 'Побед в боях {w} · в среднем {a} хода · золота заработано {g} · сид {s}',
    'Hands played this run': 'Комбинации за забег', 'Retry the last battle (playtest)': 'Переиграть последний бой (тест)',
    'No relics yet. Win battles and visit the shop to find them.': 'Реликвий пока нет. Побеждай в боях и загляни в лавку.',
    'Lucky Bones re-rolls a 1': 'Счастливые кости перебрасывают единицу', 'Bloodstone heals your Hero': 'Кровавый камень лечит Героя',
    'Twin Crowns: +1 extra move.': 'Две короны: +1 ход.', '+{n} gold.': '+{n} золота.',
    'Twin Crowns: move one of your pieces once more. Tap a piece, then a square.': 'Две короны: подвинь одну из своих фигур ещё раз. Нажми на фигуру, затем на клетку.',
    'a {p}': '{p}', 'an {p}': '{p}', 'an armored {p}': '{p} в броне',
    'Recruit — summon {a} on your back row': 'Вербовка — призыв на заднюю линию: {a}', 'Muster — summon {a} and {b}': 'Сбор — призыв: {a} и {b}',
    'Elite Recruit — {a} in rows 1–2': 'Элитная вербовка — {a}, ряды 1–2', 'Warband — {a} and {b}': 'Боевой отряд — {a} и {b}',
    'Legend used this battle — {a} instead': 'Легенда уже была в этом бою — вместо неё {a}', 'Legend — summon {a}': 'Легенда — призыв: {a}',
    // run messages
    'Already at full HP': 'HP и так полное', 'Not enough gold': 'Не хватает золота', 'Not enough HP': 'Не хватает HP',
    'Your deck is already at its smallest': 'Колода уже минимального размера', 'Your starting Army is full': 'Стартовая армия заполнена',
    'Pick a die face': 'Выбери грань кубика', 'Pick a new value': 'Выбери новое значение', 'That face already shows this value': 'У этой грани уже такое значение',
    'That face already has this suit': 'У этой грани уже эта масть', 'That face is already a Star': 'Эта грань уже звёздная',
    'Choose Battle or Event': 'Выбери бой или событие', 'Finish your choice first': 'Сначала закончи выбор', 'Not on the map': 'Ты не на карте',
    'No reward to pick': 'Нет награды', 'No such reward': 'Нет такой награды', 'No event choice to make': 'Нечего выбирать', 'No such choice': 'Нет такого варианта',
    'Nothing to leave': 'Нечего покидать', 'Nothing to pick': 'Нечего выбирать', 'The shop is closed': 'Лавка закрыта'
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
    'Unknown command': 'Неизвестная команда', 'unused dice': 'неиспользованные кубики', 'Gilded cards': 'позолоченные карты', 'Treasury': 'Казна'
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
