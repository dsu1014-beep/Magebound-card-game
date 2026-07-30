import { describe, expect, it } from 'vitest';
import { gameReducer, initialGameState } from './reducer';
import { ENCOUNTERS, ENEMIES } from '../data';
import type { CardInstance, EnemyState, GameState } from '../types';

const card = (cardId: string, uid = cardId): CardInstance => ({ cardId, uid });

const enemy = (overrides: Partial<EnemyState> = {}): EnemyState => ({
  uid: 'enemy-1',
  defId: 'SLIME',
  name: '木樁史萊姆',
  image: '/slime.png',
  deathImage: '/slime-defeated-v1.png',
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
    expect(next.enemies[0].deathImage).toBe('/slime-defeated-v1.png');
  });

  it('魔力不足時不消耗卡牌或資源', () => {
    const state = playingState({ hand: [card('C_010')] });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'C_010', enemyUid: 'enemy-1' });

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
      hand: [card('C_001')],
      enemies: [enemy({ hp: 6 })],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'C_001', enemyUid: 'enemy-1' });

    expect(next.enemies[0].hp).toBe(0);
    expect(next.phase).toBe('won');
  });

  it('結束回合後保留手牌、執行敵人意圖並補滿成長後的魔力', () => {
    const state = playingState({
      hand: [card('C_001')],
      deck: [card('C_002'), card('C_003')],
      enemies: [enemy({ intent: { type: 'block', amount: 5 } })],
    });
    const next = gameReducer(state, { type: 'endTurn' });

    expect(next.turn).toBe(2);
    expect(next.player.maxMana).toBe(4);
    expect(next.player.mana).toBe(4);
    expect(next.hand).toHaveLength(3);
    expect(next.hand).toContainEqual(card('C_001'));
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
      hand: [card('C_009')],
      enemies: [enemy({ uid: 'enemy-1', hp: 20 }), enemy({ uid: 'enemy-2', hp: 20 })],
    });
    const next = gameReducer(state, { type: 'selectCard', cardUid: 'C_009' });

    expect(next.enemies.map((item) => item.hp)).toEqual([8, 8]);
    expect(next.player.block).toBe(8);
    expect(next.player.mana).toBe(0);
  });

  it('能力卡離開手牌且不進入棄牌堆', () => {
    const state = playingState({ hand: [card('C_006')] });
    const next = gameReducer(state, { type: 'selectCard', cardUid: 'C_006' });

    expect(next.player.focus).toBe(2);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toHaveLength(0);
  });

  it('依序施放火焰、冰霜與雷電會觸發轉相連段', () => {
    let next = playingState({
      deck: [card('C_002', 'drawn-card')],
      hand: [card('C_011'), card('C_012'), card('C_013')],
    });

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_011', enemyUid: 'enemy-1' });
    next = gameReducer(next, { type: 'selectCard', cardUid: 'C_012' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_013', enemyUid: 'enemy-1' });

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
      hand: [card('C_014'), card('C_001'), card('C_002'), card('C_013')],
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    next = gameReducer(next, { type: 'selectCard', cardUid: 'C_014' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_001', enemyUid: 'enemy-1' });
    next = gameReducer(next, { type: 'selectCard', cardUid: 'C_002' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_013', enemyUid: 'enemy-1' });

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
      hand: [card('C_015'), card('C_010')],
    });

    next = gameReducer(next, { type: 'selectCard', cardUid: 'C_015' });
    next = gameReducer(next, { type: 'playSelectedOnCard', targetCardUid: 'C_010' });

    expect(next.player.mana).toBe(2);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toContainEqual(card('C_015'));
    expect(next.discard).not.toContainEqual(card('C_010'));
  });

  it('延遲施法會讓指定手牌在下回合以原費用及 150% 效果返回', () => {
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
      hand: [card('C_016'), card('C_010'), card('C_001')],
      enemies: [enemy({ hp: 100, maxHp: 100, intent: { type: 'attack', amount: 1 } })],
    });

    next = gameReducer(next, { type: 'selectCard', cardUid: 'C_016' });
    next = gameReducer(next, { type: 'playSelectedOnCard', targetCardUid: 'C_010' });
    expect(next.delayed).toContainEqual({ ...card('C_010'), effectMultiplier: 1.5 });

    next = gameReducer(next, { type: 'endTurn' });
    expect(next.hand).toContainEqual({ ...card('C_010'), effectMultiplier: 1.5 });
    expect(next.delayed).toHaveLength(0);

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_010', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(43);
    expect(next.discard).toContainEqual(card('C_010'));
  });

  it('奧術保險會把剩餘法力全部換成護盾並消耗自身', () => {
    const state = playingState({ hand: [card('C_017')] });
    const next = gameReducer(state, { type: 'selectCard', cardUid: 'C_017' });

    expect(next.player.mana).toBe(0);
    expect(next.player.block).toBe(15);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toHaveLength(0);
  });

  it('三相坍縮依元素印記與三相共鳴追加傷害並返還法力', () => {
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
      hand: [card('C_001'), card('C_002'), card('C_013'), card('C_018')],
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_001', enemyUid: 'enemy-1' });
    next = gameReducer(next, { type: 'selectCard', cardUid: 'C_002' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_013', enemyUid: 'enemy-1' });
    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_018', enemyUid: 'enemy-1' });

    expect(next.enemies[0].hp).toBe(40);
    expect(next.player.mana).toBe(1);
    expect(next.player.elementMarks).toEqual([]);
  });

  it('變形術會讓敵人變成綿羊並跳過下一個行動', () => {
    let next = playingState({
      hand: [card('C_019')],
      enemies: [enemy({ intent: { type: 'attack', amount: 10 } })],
    });

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'C_019', enemyUid: 'enemy-1' });
    expect(next.enemies[0].polymorphTurns).toBe(1);

    next = gameReducer(next, { type: 'endTurn' });
    expect(next.player.hp).toBe(64);
    expect(next.enemies[0].polymorphTurns).toBe(0);
    expect(next.enemies[0].intentIndex).toBe(0);
    expect(next.turn).toBe(2);
  });

  it('無效目標不消耗單體卡牌或魔力', () => {
    const state = playingState({
      hand: [card('C_001')],
      enemies: [enemy({ hp: 0 })],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'C_001', enemyUid: 'enemy-1' });

    expect(next.hand).toHaveLength(1);
    expect(next.player.mana).toBe(3);
    expect(next.selectedCardUid).toBe('C_001');
  });

  it('離開戰鬥會回到乾淨的主選單狀態', () => {
    const next = gameReducer(playingState({ turn: 4 }), { type: 'returnToMenu' });

    expect(next).toEqual(initialGameState);
  });
});
