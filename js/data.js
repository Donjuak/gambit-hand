// Gambit Hand — content as data. Balancing needs no code changes.
window.GH_DATA = {
  rules: {
    handSize: 7, dice: 2, maxDicePerGambit: 2, maxArmy: 8, fogTurn: 9,
    mulligans: 1, mulliganMax: 5, promoteRow: 6, winGold: 5, speedTurn: 6,
    pairsLow: false
  },

  pieces: {
    hero:      { name: 'Warlock', glyph: '♚', move: 'king', power: 2, leader: true, text: '1 square, any direction. Has HP: if it falls, the run ends.' },
    footman:   { name: 'Footman', glyph: '♟', move: 'pawn', power: 1, text: '1 forward; attacks 1 diagonally forward. Becomes a Champion on row 6.' },
    rider:     { name: 'Rider', glyph: '♞', move: 'knight', power: 1, text: 'L-shaped jump, over pieces.' },
    mage:      { name: 'Mage', glyph: '♝', move: 'bishop', range: 3, power: 1, text: 'Diagonal, up to 3 squares.' },
    golem:     { name: 'Golem', glyph: '♜', move: 'rook', range: 3, power: 2, text: 'Straight line, up to 3 squares.' },
    champion:  { name: 'Champion', glyph: '♛', move: 'queen', range: 2, power: 2, text: 'Any line, up to 2 squares.' },
    ironclad:  { name: 'Ironclad', glyph: '♚', move: 'king', power: 3, legend: true, armor: true, regen: true, text: 'Legend. 1 square any direction. Armor returns every turn.' },
    gryphon:   { name: 'Gryphon', glyph: '♞', move: 'knight2', power: 2, legend: true, text: 'Legend. L-jump, and may jump a second time in the same move.' },
    archmage:  { name: 'Archmage', glyph: '♝', move: 'bishop', range: 3, power: 2, legend: true, ranged: true, text: 'Legend. Diagonal up to 3; attacks without moving.' },
    titan:     { name: 'Titan', glyph: '♜', move: 'rook', range: 3, power: 3, legend: true, pierce: true, text: 'Legend. Straight up to 3; destroys every enemy unit in its path.' },
    dragon:    { name: 'Dragon', glyph: '♛', move: 'queen', range: 3, power: 3, legend: true, fly: true, armor: true, text: 'Legend. Any line up to 3, flies over pieces. Armored.' },

    goblin:    { name: 'Goblin', glyph: '♟', move: 'pawn', power: 1, text: 'Moves 1 down; attacks 1 diagonally down.' },
    wolf:      { name: 'Wolf Rider', glyph: '♞', move: 'knight', power: 1, tag: 'Wolf', text: 'L-shaped jump.' },
    archer:    { name: 'Archer', glyph: '♟', move: 'pawn', power: 1, shoot: 3, tag: 'Archer', text: 'Shoots the first piece up to 3 squares straight down, without moving.' },
    shaman:    { name: 'Shaman', glyph: '♝', move: 'bishop', range: 2, power: 0, armorAlly: 2, tag: 'Shaman', text: 'Diagonal up to 2. Gives Armor to an ally within 2 squares instead of attacking.' },
    ogre:      { name: 'Ogre', glyph: '♜', move: 'rook', range: 2, power: 2, armor: true, tag: 'Ogre', text: 'Straight up to 2. Spawns with Armor.' },
    warlord:   { name: 'Warlord', glyph: '♚', move: 'king', power: 2, leader: true, rows: [5, 6], summon: { every: 3, count: 1, type: 'goblin' }, text: '1 square, rows 5–6 only. Summons a Goblin every 3 turns.' },
    goblinking:{ name: 'Goblin King', glyph: '♚', move: 'king', power: 3, leader: true, rows: [5, 6], summon: { every: 2, count: 2, type: 'goblin' }, halfArmor: true, text: '1 square, rows 5–6 only. Summons 2 Goblins every 2 turns. At half HP every enemy gains Armor once.' }
  },

  // rank range -> piece
  rankPiece: [[2, 4, 'footman'], [5, 7, 'rider'], [8, 10, 'mage'], [11, 13, 'golem'], [14, 14, 'champion']],
  legends: { footman: 'ironclad', rider: 'gryphon', mage: 'archmage', golem: 'titan', champion: 'dragon' },

  hands: {
    high:      { name: 'High card', gambit: 'Order', cards: 1, strength: 1, text: 'One of your pieces makes an extra move.' },
    pair:      { name: 'Pair', gambit: 'Recruit', cards: 2, strength: 2, text: 'Summon 1 piece on your back row.' },
    twopair:   { name: 'Two pair', gambit: 'Muster', cards: 4, strength: 3, text: 'Summon 2 pieces, one per pair.' },
    trips:     { name: 'Three of a kind', gambit: 'Elite Recruit', cards: 3, strength: 4, text: 'Summon 1 armored piece in rows 1–2.' },
    straight:  { name: 'Straight', gambit: 'Charge', cards: 5, strength: 5, text: 'Up to 5 different pieces each make one move.' },
    flush:     { name: 'Flush', gambit: 'Cast', cards: 5, strength: 6, text: "Cast the suit's Tier I spell." },
    fullhouse: { name: 'Full house', gambit: 'Warband', cards: 5, strength: 7, text: 'Elite Recruit for the three, Recruit for the pair.' },
    quads:     { name: 'Four of a kind', gambit: 'Legend', cards: 4, strength: 8, text: "Summon that rank's Legend." },
    sflush:    { name: 'Straight flush', gambit: 'Cataclysm', cards: 5, strength: 9, text: "Cast the suit's Tier II spell." }
  },

  suits: {
    S: { name: 'Spades', school: 'Shadow', sym: '♠', t1: 'bolt', t2: 'eclipse' },
    H: { name: 'Hearts', school: 'Life', sym: '♥', t1: 'ward', t2: 'rebirth' },
    D: { name: 'Diamonds', school: 'Earth', sym: '♦', t1: 'rampart', t2: 'quake' },
    C: { name: 'Clubs', school: 'Storm', sym: '♣', t1: 'gust', t2: 'chain' }
  },

  spells: {
    bolt:     { name: 'Bolt', suit: 'S', text: 'Destroy 1 enemy unit, or deal 3 damage to the Warlord.', ask: 'Pick an enemy to Bolt' },
    eclipse:  { name: 'Eclipse', suit: 'S', text: 'Destroy every enemy unit in one row.', ask: 'Pick a row to Eclipse' },
    ward:     { name: 'Ward', suit: 'H', text: 'Give Armor to up to 3 of your pieces; Hero heals 2.', ask: 'Pick up to 3 pieces to armor' },
    rebirth:  { name: 'Rebirth', suit: 'H', text: 'Bring back your last 3 lost pieces to your home rows; Hero heals 5.' },
    rampart:  { name: 'Rampart', suit: 'D', text: 'Place 2 Stone Blocks; gain 3 gold.', ask: 'Pick squares for Stone Blocks' },
    quake:    { name: 'Quake', suit: 'D', text: 'Every enemy skips its next intent.' },
    gust:     { name: 'Gust', suit: 'C', text: 'Push every enemy back 1 row.' },
    chain:    { name: 'Chain Lightning', suit: 'C', text: 'Hit up to 4 enemies: units destroyed, leaders take 1 damage.', ask: 'Pick up to 4 enemies' },
    souldrain:{ name: 'Soul Drain', suit: 'S', text: 'Destroy any enemy unit; Hero heals 1.', ask: 'Pick an enemy unit to drain' }
  },

  heroes: {
    warlock: { name: 'Warlock', suit: 'S', hp: 20, extraSuitCards: 2, ability: 'souldrain', cost: 6 }
  },

  // Encounter templates: leader, starting enemies, reinforcements [turn, type, square]
  encounters: {
    raid:  { name: 'Goblin raid', kind: 'Battle', leader: ['warlord', 'C6'], leaderHp: 5,
             enemies: [['goblin', 'B5'], ['goblin', 'D5'], ['wolf', 'E6']],
             reinforce: [[3, 'archer', 'A6'], [5, 'goblin', 'E5']] },
    elite: { name: 'Ogre warband', kind: 'Elite', leader: ['warlord', 'C6'], leaderHp: 8,
             enemies: [['goblin', 'A5'], ['ogre', 'C5'], ['goblin', 'E5'], ['shaman', 'B6'], ['archer', 'D6']],
             reinforce: [[3, 'wolf', 'A6'], [6, 'goblin', 'E6']] },
    boss:  { name: 'The Goblin King', kind: 'Boss', leader: ['goblinking', 'C6'], leaderHp: 12,
             enemies: [['goblin', 'B5'], ['goblin', 'D5'], ['archer', 'A6'], ['shaman', 'E6'], ['wolf', 'E5']],
             reinforce: [[4, 'ogre', 'A5']] }
  },
  gauntlet: ['raid', 'elite', 'boss']
};
