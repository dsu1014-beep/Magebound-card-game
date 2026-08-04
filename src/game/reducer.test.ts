import { describe, expect, it, vi } from 'vitest';
import { gameReducer, initialGameState } from './reducer';
import { ENCOUNTERS, ENEMIES } from '../data';
import type { CardInstance, EnemyState, GameState } from '../types';

const card = (cardId: string, uid: string): CardInstance => ({ cardId, uid });

const enemy = (overrides: Partial<EnemyState> = {}): EnemyState => ({
  uid: 'enemy-1',
  defId: 'SLIME',
  name: '木樁史萊姆',
  image: '/forest-slime-concept-v1.webp',
  deathImage: '/slime-defeated-v1.webp',
  hp: 42,
  maxHp: 42,
  block: 0,
  intentIndex: 0,
  intent: { type: 'attack', amount: 4 },
  polymorphTurns: 0,
  ...overrides,
});

const playingState = (overrides: Partial<GameState> = {}): GameState => ({
  phase: 'playing',
  encounterId: 'training',
  turn: 1,
  player: {
    hp: 64,
    maxHp: 64,
    block: 0,
    mana: 3,
    maxMana: 3,
    focus: 0,
    previousElement: null,
    elementMarks: [],
    resonanceAttackBonusReady: false,
    nextLightningDiscount: 0,
    prismaticEcho: 0,
  },
  enemies: [enemy()],
  deck: [],
  hand: [],
  discard: [],
  delayed: [],
  selectedCardUid: null,
  ...overrides,
});

describe('gameReducer', () => {
  it('內容資料提供訓練戰與五關一般模式', () => {
    expect(ENCOUNTERS.map((encounter) => encounter.id)).toEqual([
      'training',
      'general-1',
      'general-2',
      'general-3',
      'general-4',
      'general-5',
    ]);
  });

  it('一般模式沿用上一關生命與獎勵後牌組', () => {
    const next = gameReducer(initialGameState, {
      type: 'start',
      encounterId: 'general-2',
      playerHp: 41,
      deckCardIds: ['C_001', 'C_002', 'C_004'],
    });

    expect(next.encounterId).toBe('general-2');
    expect(next.player.hp).toBe(41);
    expect(next.enemies).toHaveLength(2);
    expect([...next.deck, ...next.hand]).toHaveLength(3);
  });

  it('開始指定關卡並抽出五張牌', () => {
    const next = gameReducer(initialGameState, { type: 'start', encounterId: 'training' });

    expect(next.phase).toBe('playing');
    expect(next.encounterId).toBe('training');
    expect(next.enemies).toHaveLength(1);
    expect(next.hand).toHaveLength(5);
    expect(next.deck).toHaveLength(5);
    expect(ENEMIES.SLIME.images).toContain(next.enemies[0].image);
    expect(next.enemies[0].deathImage).toBe('/slime-defeated-v1.webp');
  });

  it('即使亂數相同，每張牌與每個敵人仍有唯一識別碼', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);

    try {
      const next = gameReducer(initialGameState, { type: 'start', encounterId: 'training' });
      const uids = [
        ...next.deck.map((item) => item.uid),
        ...next.hand.map((item) => item.uid),
        ...next.enemies.map((item) => item.uid),
      ];

      expect(new Set(uids).size).toBe(uids.length);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('魔力不足時不消耗卡牌或資源', () => {
    const state = playingState({ hand: [card('C_010', 'expensive-meteor')] });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'expensive-meteor', enemyUid: 'enemy-1' });

    expect(next.hand).toEqual(state.hand);
    expect(next.player.mana).toBe(3);
    expect(next.enemies[0].hp).toBe(42);
  });

  it('護盾先吸收敵人傷害', () => {
    const state = playingState({
      player: {
        hp: 5,
        maxHp: 64,
        block: 6,
        mana: 3,
        maxMana: 3,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      enemies: [enemy({ intent: { type: 'attack', amount: 10 } })],
    });
    const next = gameReducer(state, { type: 'endTurn' });

    expect(next.player.hp).toBe(1);
    expect(next.phase).toBe('playing');
  });

  it('玩家生命歸零時判定戰敗並停止回合', () => {
    const state = playingState({
      player: {
        hp: 4,
        maxHp: 64,
        block: 0,
        mana: 3,
        maxMana: 3,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      enemies: [enemy({ intent: { type: 'attack', amount: 4 } })],
    });
    const next = gameReducer(state, { type: 'endTurn' });

    expect(next.player.hp).toBe(0);
    expect(next.phase).toBe('lost');
    expect(next.turn).toBe(1);
  });

  it('最後一名敵人生命歸零時判定勝利', () => {
    const state = playingState({
      hand: [card('C_001', 'finisher-spark')],
      enemies: [enemy({ hp: 6 })],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'finisher-spark', enemyUid: 'enemy-1' });

    expect(next.enemies[0].hp).toBe(0);
    expect(next.phase).toBe('won');
  });

  it('結束回合後保留手牌、執行敵人意圖並補滿成長後的魔力', () => {
    const state = playingState({
      hand: [card('C_001', 'kept-spark')],
      deck: [card('C_002', 'deck-shield'), card('C_003', 'deck-rock')],
      enemies: [enemy({ intent: { type: 'block', amount: 5 } })],
    });
    const next = gameReducer(state, { type: 'endTurn' });

    expect(next.turn).toBe(2);
    expect(next.player.maxMana).toBe(4);
    expect(next.player.mana).toBe(4);
    expect(next.hand).toHaveLength(3);
    expect(next.hand).toContainEqual(card('C_001', 'kept-spark'));
    expect(next.discard).toHaveLength(0);
    expect(next.enemies[0].block).toBe(5);
    expect(next.enemies[0].intentIndex).toBe(1);
  });

  it('結束回合後保留已點亮的元素印記', () => {
    const state = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 1,
        maxMana: 3,
        focus: 0,
        previousElement: 'fire',
        elementMarks: ['fire', 'frost'],
        turnElementMarks: ['fire', 'frost'],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      enemies: [enemy({ intent: { type: 'block', amount: 5 } })],
    });

    const next = gameReducer(state, { type: 'endTurn' });

    expect(next.player.elementMarks).toEqual(['fire', 'frost']);
    expect(next.player.turnElementMarks).toEqual([]);
    expect(next.player.previousElement).toBeNull();
  });

  it('全體攻擊傷害所有存活敵人並套用自身護盾', () => {
    const state = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 4,
        maxMana: 4,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      hand: [card('C_009', 'blizzard')],
      enemies: [enemy({ uid: 'enemy-1', hp: 20 }), enemy({ uid: 'enemy-2', hp: 20 })],
    });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'blizzard' });

    expect(next.enemies.map((item) => item.hp)).toEqual([8, 8]);
    expect(next.player.block).toBe(8);
    expect(next.player.mana).toBe(0);
  });

  it('能力卡離開手牌且不進入棄牌堆', () => {
    const state = playingState({ hand: [card('C_006', 'mana-channel')] });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'mana-channel' });

    expect(next.player.focus).toBe(2);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toHaveLength(0);
  });

  it('選取卡牌本身不會直接施放', () => {
    const state = playingState({ hand: [card('C_002', 'ice-shield')] });
    const selected = gameReducer(state, { type: 'selectCard', cardUid: 'ice-shield' });

    expect(selected.selectedCardUid).toBe('ice-shield');
    expect(selected.hand).toEqual(state.hand);
    expect(selected.player.mana).toBe(3);
    expect(selected.player.block).toBe(0);

    const played = gameReducer(selected, { type: 'playCard', cardUid: 'ice-shield' });
    expect(played.selectedCardUid).toBeNull();
    expect(played.hand).toHaveLength(0);
    expect(played.player.mana).toBe(2);
    expect(played.player.block).toBe(7);
  });

  it('抽牌效果結算時不會抽回正在打出的牌', () => {
    const state = playingState({
      hand: [card('C_008', 'arcane-wisdom')],
      deck: [],
      discard: [card('C_001', 'old-spark'), card('C_002', 'old-shield')],
    });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'arcane-wisdom' });

    expect(next.hand.map(({ uid }) => uid).sort()).toEqual(['old-shield', 'old-spark']);
    expect(next.hand.some(({ uid }) => uid === 'arcane-wisdom')).toBe(false);
    expect(next.discard).toContainEqual(card('C_008', 'arcane-wisdom'));
  });

  it('依序施放火焰、冰霜與雷電會觸發轉相連段', () => {
    let next = playingState({
      deck: [card('C_002', 'drawn-card')],
      hand: [
        card('C_011', 'ember-probe'),
        card('C_012', 'ice-mirror'),
        card('C_013', 'call-lightning'),
      ],
    });

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'ember-probe', enemyUid: 'enemy-1' });
    next = gameReducer(next, { type: 'playCard', cardUid: 'ice-mirror' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'call-lightning', enemyUid: 'enemy-1' });

    expect(next.enemies[0].hp).toBe(27);
    expect(next.player.block).toBe(7);
    expect(next.player.mana).toBe(2);
    expect(next.player.elementMarks).toEqual(['fire', 'frost', 'lightning']);
    expect(next.hand).toContainEqual(card('C_002', 'drawn-card'));
  });

  it('稜鏡回聲會獎勵首次點亮的三種元素', () => {
    let next = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 6,
        maxMana: 6,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      deck: [card('C_003', 'resonance-draw')],
      hand: [
        card('C_014', 'prismatic-echo'),
        card('C_001', 'echo-spark'),
        card('C_002', 'echo-shield'),
        card('C_013', 'echo-lightning'),
      ],
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    next = gameReducer(next, { type: 'playCard', cardUid: 'prismatic-echo' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'echo-spark', enemyUid: 'enemy-1' });
    next = gameReducer(next, { type: 'playCard', cardUid: 'echo-shield' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'echo-lightning', enemyUid: 'enemy-1' });

    expect(next.player.prismaticEcho).toBe(2);
    expect(next.player.block).toBe(13);
    expect(next.hand).toContainEqual(card('C_003', 'resonance-draw'));
  });

  it('逆相拆解會消耗指定手牌並取得最多兩點法力', () => {
    let next = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 0,
        maxMana: 3,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      hand: [card('C_015', 'dismantle'), card('C_010', 'dismantle-target')],
    });

    next = gameReducer(next, { type: 'selectCard', cardUid: 'dismantle' });
    next = gameReducer(next, { type: 'playSelectedOnCard', targetCardUid: 'dismantle-target' });

    expect(next.player.mana).toBe(2);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toContainEqual(card('C_015', 'dismantle'));
    expect(next.discard).not.toContainEqual(card('C_010', 'dismantle-target'));
  });

  it('延遲施法會讓指定手牌在下回合以 0 費及 150% 效果返回，打出後恢復原費用', () => {
    let next = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 7,
        maxMana: 6,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      hand: [
        card('C_016', 'delay-spell'),
        card('C_010', 'delayed-meteor'),
        card('C_001', 'spare-spark'),
      ],
      enemies: [enemy({ hp: 100, maxHp: 100, intent: { type: 'attack', amount: 1 } })],
    });

    next = gameReducer(next, { type: 'selectCard', cardUid: 'delay-spell' });
    next = gameReducer(next, { type: 'playSelectedOnCard', targetCardUid: 'delayed-meteor' });
    expect(next.delayed).toContainEqual({ ...card('C_010', 'delayed-meteor'), effectMultiplier: 1.5 });

    next = gameReducer(next, { type: 'endTurn' });
    expect(next.hand).toContainEqual({
      ...card('C_010', 'delayed-meteor'),
      temporaryCost: 0,
      effectMultiplier: 1.5,
    });
    expect(next.delayed).toHaveLength(0);

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'delayed-meteor', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(43);
    expect(next.discard).toContainEqual(card('C_010', 'delayed-meteor'));
  });

  it('使用者提供空牌組或不存在的卡牌時會明確報錯', () => {
    expect(() => gameReducer(initialGameState, {
      type: 'start',
      encounterId: 'training',
      deckCardIds: [],
    })).toThrow('牌組不能是空的');

    expect(() => gameReducer(initialGameState, {
      type: 'start',
      encounterId: 'training',
      deckCardIds: ['C_001', 'NOT_A_CARD'],
    })).toThrow('牌組包含不存在的卡牌：NOT_A_CARD');
  });

  it('不存在的關卡會明確報錯', () => {
    expect(() => gameReducer(initialGameState, {
      type: 'start',
      encounterId: 'missing-encounter',
    })).toThrow('找不到關卡資料：missing-encounter');
  });

  it('延遲施法只強化直接傷害與固定護盾，不放大法力換盾倍率', () => {
    let next = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 7,
        maxMana: 6,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      hand: [card('C_016', 'delay'), card('C_017', 'insurance')],
      enemies: [enemy({ intent: { type: 'block', amount: 0 } })],
    });

    next = gameReducer(next, { type: 'selectCard', cardUid: 'delay' });
    next = gameReducer(next, { type: 'playSelectedOnCard', targetCardUid: 'insurance' });
    next = gameReducer(next, { type: 'endTurn' });
    next = gameReducer(next, { type: 'playCard', cardUid: 'insurance' });

    expect(next.player.mana).toBe(0);
    expect(next.player.block).toBe(35);
    expect(next.discard.some(({ uid }) => uid === 'insurance')).toBe(false);
  });

  it('奧術保險會把剩餘法力全部換成護盾並消耗自身', () => {
    const state = playingState({ hand: [card('C_017', 'arcane-insurance')] });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'arcane-insurance' });

    expect(next.player.mana).toBe(0);
    expect(next.player.block).toBe(15);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toHaveLength(0);
  });

  it('集齊火焰、冰霜與雷電會準備下一張攻擊的共鳴加成', () => {
    const state = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 3,
        maxMana: 3,
        focus: 0,
        previousElement: 'frost',
        elementMarks: ['fire', 'frost'],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      hand: [card('C_013', 'resonance-lightning')],
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    const next = gameReducer(state, {
      type: 'playCardOnEnemy',
      cardUid: 'resonance-lightning',
      enemyUid: 'enemy-1',
    });

    expect(next.player.resonanceAttackBonusReady).toBe(true);
  });

  it('共鳴加成只讓下一張攻擊增加 10 點傷害', () => {
    let next = playingState({
      player: {
        hp: 64,
        maxHp: 64,
        block: 0,
        mana: 2,
        maxMana: 3,
        focus: 0,
        previousElement: null,
        elementMarks: ['fire', 'frost', 'lightning'],
        resonanceAttackBonusReady: true,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
      },
      hand: [
        card('C_001', 'boosted-spark'),
        card('C_001', 'normal-spark'),
      ],
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'boosted-spark', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(84);
    expect(next.player.resonanceAttackBonusReady).toBe(false);

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'normal-spark', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(78);
  });

  it('三相坍縮會依施放前已有的元素印記增加傷害', () => {
    const state = playingState({
      hand: [card('C_018', 'tri-collapse-damage')],
      player: {
        ...playingState().player,
        mana: 3,
        elementMarks: ['fire', 'frost'],
      },
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    const next = gameReducer(state, {
      type: 'playCardOnEnemy',
      cardUid: 'tri-collapse-damage',
      enemyUid: 'enemy-1',
    });

    expect(next.enemies[0].hp).toBe(76);
  });

  it('三相坍縮在三相齊全時返還 1 點法力', () => {
    const state = playingState({
      hand: [card('C_018', 'tri-collapse-refund')],
      player: {
        ...playingState().player,
        mana: 3,
        elementMarks: ['fire', 'frost', 'lightning'],
      },
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    const next = gameReducer(state, {
      type: 'playCardOnEnemy',
      cardUid: 'tri-collapse-refund',
      enemyUid: 'enemy-1',
    });

    expect(next.player.mana).toBe(1);
  });

  it('三相坍縮施放後會清空元素印記與待用共鳴', () => {
    const state = playingState({
      hand: [card('C_018', 'tri-collapse-clear')],
      player: {
        ...playingState().player,
        mana: 3,
        elementMarks: ['fire', 'frost', 'lightning'],
        resonanceAttackBonusReady: true,
      },
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    const next = gameReducer(state, {
      type: 'playCardOnEnemy',
      cardUid: 'tri-collapse-clear',
      enemyUid: 'enemy-1',
    });

    expect(next.player.elementMarks).toEqual([]);
    expect(next.player.resonanceAttackBonusReady).toBe(false);
  });

  it('變形術會讓敵人變成綿羊並跳過下一個行動', () => {
    let next = playingState({
      hand: [card('C_019', 'polymorph')],
      enemies: [enemy({ intent: { type: 'attack', amount: 10 } })],
    });

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'polymorph', enemyUid: 'enemy-1' });
    expect(next.enemies[0].polymorphTurns).toBe(1);

    next = gameReducer(next, { type: 'endTurn' });
    expect(next.player.hp).toBe(64);
    expect(next.enemies[0].polymorphTurns).toBe(0);
    expect(next.enemies[0].intentIndex).toBe(0);
    expect(next.turn).toBe(2);
  });

  it('無效目標不消耗單體卡牌或魔力', () => {
    const state = playingState({
      hand: [card('C_001', 'invalid-target-spark')],
      enemies: [enemy({ hp: 0 })],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'invalid-target-spark', enemyUid: 'enemy-1' });

    expect(next.hand).toHaveLength(1);
    expect(next.player.mana).toBe(3);
    expect(next.selectedCardUid).toBe('invalid-target-spark');
  });

  it('離開戰鬥會回到乾淨的主選單狀態', () => {
    const next = gameReducer(playingState({ turn: 4 }), { type: 'returnToMenu' });

    expect(next).toEqual(initialGameState);
  });
});
