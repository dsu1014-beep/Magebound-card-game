import { describe, expect, it, vi } from 'vitest';
import { gameReducer, getEnemyIntent, initialGameState } from './reducer';
import { ENCOUNTERS, ENEMIES, NECROMANCER_STARTER_DECK } from '../data';
import type { CardInstance, EnemyState, GameState, SkeletonState } from '../types';

const card = (cardId: string, uid: string): CardInstance => ({ cardId, uid });
const skeletonSlots = [-1, 1, -2, 2] as const;

const skeleton = (uid: string, overrides: Partial<SkeletonState> = {}): SkeletonState => ({
  uid,
  slot: -1,
  hp: 6,
  maxHp: 6,
  remainingTurns: 3,
  hasAttacked: false,
  ...overrides,
});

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
  characterId: 'arcane-mage',
  skeletons: [],
  defeatedSkeletons: [],
  pendingSummonReplacementCardUid: null,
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

describe('死靈法師新增的獎勵卡', () => {
  const withCard = (cardId: string, overrides: Partial<GameState> = {}) => playingState({
    characterId: 'necromancer',
    hand: [card(cardId, 'spell')],
    ...overrides,
  });

  it.each([[7, 40], [2, 37]])('裂骨矛先移除最多四點護盾（原護盾 %i）', (block, hp) => {
    const state = withCard('C_027', { enemies: [enemy({ block })] });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'spell', enemyUid: 'enemy-1' });
    expect(next.enemies[0]).toMatchObject({ hp, block: 0 });
  });

  it('骨雨對每個敵人造成一次傷害，已攻擊的活骷髏仍計入加成', () => {
    const state = withCard('C_028', {
      skeletons: [skeleton('used', { hasAttacked: true }), skeleton('alive', { slot: 1 })],
      enemies: [enemy({ block: 2 }), enemy({ uid: 'enemy-2' })],
    });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'spell' });
    expect(next.enemies.map(({ hp }) => hp)).toEqual([38, 36]);
  });

  it.each([[9, 60], [10, 57]])('靈魂收割只在擊殺時治療且不超過上限（敵方生命 %i）', (hp, playerHp) => {
    const state = withCard('C_029', {
      player: { ...playingState().player, hp: 57, maxHp: 60 },
      enemies: [enemy({ hp })],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'spell', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(hp - 9);
    expect(next.player.hp).toBe(playerHp);
  });

  it('屍爆術只犧牲選中的骷髏，並對所有活敵人造成六點傷害', () => {
    const state = withCard('C_030', {
      skeletons: [skeleton('keep'), skeleton('sacrifice', { slot: 1 })],
      enemies: [enemy(), enemy({ uid: 'enemy-2', block: 1 })],
    });
    const selecting = gameReducer(state, { type: 'playCard', cardUid: 'spell' });
    expect(selecting.player.mana).toBe(3);
    const next = gameReducer(selecting, { type: 'playSelectedOnSkeleton', skeletonUid: 'sacrifice' });
    expect(next.skeletons.map(({ uid }) => uid)).toEqual(['keep']);
    expect(next.defeatedSkeletons).toEqual([{ uid: 'sacrifice', slot: 1, cause: 'sacrifice' }]);
    expect(next.enemies.map(({ hp }) => hp)).toEqual([36, 37]);
    expect(next.player.mana).toBe(2);
  });

  it.each([[1, 1, 5, 2], [5, 3, 6, 3]])('骸骨修補治療並延長存續（原生命 %i、剩餘 %i 回合）', (hp, turns, healed, remainingTurns) => {
    const state = withCard('C_031', { skeletons: [skeleton('used', { hp, remainingTurns: turns, hasAttacked: true })] });
    const next = gameReducer(state, { type: 'playCardOnSkeleton', cardUid: 'spell', skeletonUid: 'used' });
    expect(next.skeletons[0]).toMatchObject({ hp: healed, remainingTurns, hasAttacked: true });
  });

  it.each([[0, 5], [2, 9]])('骨甲壁壘用存活骷髏數量增加護盾（%i 隻）', (count, block) => {
    const state = withCard('C_032', {
      skeletons: skeletonSlots.slice(0, count).map((slot) => skeleton(String(slot), { slot })),
    });
    expect(gameReducer(state, { type: 'playCard', cardUid: 'spell' }).player.block).toBe(block);
  });

  it('骨衛號令略過防禦行動，把第一個攻擊引向指定骷髏', () => {
    const state = withCard('C_033', {
      skeletons: [skeleton('guard')],
      enemies: [enemy({ intent: { type: 'block', amount: 5 } }), enemy({ uid: 'attacker-1' }), enemy({ uid: 'attacker-2' })],
    });
    const guarded = gameReducer(state, { type: 'playCardOnSkeleton', cardUid: 'spell', skeletonUid: 'guard' });
    const next = gameReducer(guarded, { type: 'endTurn', targetIndex: 1 });
    expect(next.skeletons[0].hp).toBe(2);
    expect(next.player.hp).toBe(60);
    expect(next.skeletonGuardUid).toBeUndefined();
    const noAttack = gameReducer({ ...guarded, enemies: guarded.enemies.slice(0, 1) }, { type: 'endTurn' });
    expect(noAttack.skeletonGuardUid).toBeUndefined();
  });

  it('荒墓呼喚僅可在無骷髏時召喚並抽牌', () => {
    const drawn = card('C_020', 'drawn');
    const empty = withCard('C_034', { deck: [drawn] });
    const occupied = { ...empty, skeletons: [skeleton('alive')] };
    expect(gameReducer(occupied, { type: 'playCard', cardUid: 'spell' })).toBe(occupied);
    const next = gameReducer(empty, { type: 'playCard', cardUid: 'spell' });
    expect(next.skeletons).toHaveLength(1);
    expect(next.hand).toEqual([drawn]);
  });

  it('靈魂交易需要活骷髏，支付後回魔、抽牌並消耗此牌', () => {
    const drawn = card('C_020', 'drawn');
    const empty = withCard('C_035', { deck: [drawn] });
    const trade = { type: 'playCardOnSkeleton', cardUid: 'spell', skeletonUid: 'victim' } as const;
    expect(gameReducer(empty, trade)).toBe(empty);
    const next = gameReducer({ ...empty, skeletons: [skeleton('victim')] }, trade);
    expect(next.skeletons).toEqual([]);
    expect(next.player.mana).toBe(4);
    expect(next.hand).toEqual([drawn]);
    expect(next.discard).toEqual([]);
  });

  it('墓穴封印跨過防禦、不可疊加，第一次攻擊最低為零', () => {
    const state = withCard('C_036', {
      hand: [card('C_036', 'first'), card('C_036', 'second')],
      player: { ...playingState().player, mana: 4 },
      enemies: [enemy({ intentIndex: 1, intent: { type: 'block', amount: 5 } })],
      skeletons: [skeleton('target')],
    });
    const first = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'first', enemyUid: 'enemy-1' });
    const sealed = gameReducer(first, { type: 'playCardOnEnemy', cardUid: 'second', enemyUid: 'enemy-1' });
    expect(sealed.enemies[0].attackReduction).toBe(6);
    const afterBlock = gameReducer(sealed, { type: 'endTurn' });
    expect(getEnemyIntent(afterBlock.enemies[0])).toEqual({ type: 'attack', amount: 0 });
    const afterAttack = gameReducer(afterBlock, { type: 'endTurn', targetIndex: 0 });
    expect(afterAttack.player.hp).toBe(state.player.hp);
    expect(afterAttack.skeletons[0].hp).toBe(6);
    expect(afterAttack.skeletons[0].hitCount).toBeUndefined();
    expect(afterAttack.enemies[0].attackReduction).toBeUndefined();
  });

  it('守墓契約不疊加，每回合只強化第一隻骷髏', () => {
    const state = withCard('C_037', {
      hand: [card('C_037', 'first'), card('C_037', 'second'), card('C_021', 'pair'), card('C_020', 'summon')],
      player: { ...playingState().player, mana: 4 },
    });
    const first = gameReducer(state, { type: 'playCard', cardUid: 'first' });
    const second = gameReducer(first, { type: 'playCard', cardUid: 'second' });
    const nextTurn = gameReducer(second, { type: 'endTurn' });
    const pair = gameReducer(nextTurn, { type: 'playCard', cardUid: 'pair' });
    expect(pair.skeletons.map(({ hp, maxHp }) => [hp, maxHp])).toEqual([[8, 8], [6, 6]]);
    const followingTurn = gameReducer(pair, { type: 'endTurn', targetIndex: 2 });
    const summon = gameReducer(followingTurn, { type: 'playCard', cardUid: 'summon' });
    expect(summon.skeletons.at(-1)).toMatchObject({ hp: 8, maxHp: 8 });
  });

  it.each([[42, 26], [5, 0]])('亡骨行軍只使用尚未攻擊的骷髏，鎖定同一對象（敵方生命 %i）', (hp, remainingHp) => {
    const state = withCard('C_038', {
      skeletons: [skeleton('used', { hasAttacked: true }), skeleton('first', { slot: 1 }), skeleton('second', { slot: -2 })],
      enemies: [enemy({ hp }), enemy({ uid: 'enemy-2' })],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'spell', enemyUid: 'enemy-1' });
    expect(next.enemies.map(({ hp }) => hp)).toEqual([remainingHp, 42]);
    expect(next.skeletons.every(({ hasAttacked }) => hasAttacked)).toBe(true);
  });

  it('亡骨行軍在撞擊時才結算，提前擊倒敵人也會消耗其餘攻擊次數', () => {
    const state = withCard('C_038', {
      skeletons: [skeleton('first'), skeleton('second', { slot: 1 })],
      enemies: [enemy({ hp: 5 })],
    });
    const marching = gameReducer(state, {
      type: 'playCardOnEnemy', cardUid: 'spell', enemyUid: 'enemy-1', animateMarch: true,
    });
    expect(marching.enemies[0].hp).toBe(5);
    expect(marching.player.mana).toBe(0);
    expect(marching.pendingSkeletonMarch?.skeletonUids).toEqual(['first', 'second']);

    const first = { skeletonUid: 'first', enemyUid: 'enemy-1' };
    const landed = gameReducer(marching, { type: 'skeletonMarchLanded', ...first });
    expect(landed.enemies[0].hp).toBe(0);
    expect(landed.skeletons[0].hasAttacked).toBe(true);
    expect(gameReducer(landed, { type: 'skeletonMarchLanded', ...first })).toBe(landed);
    const finished = gameReducer(landed, { type: 'finishSkeletonMarchStrike', ...first });
    expect(finished.pendingSkeletonMarch).toBeUndefined();
    expect(finished.skeletons.every(({ hasAttacked }) => hasAttacked)).toBe(true);
    expect(finished.phase).toBe('won');
  });
});

describe('戰鬥勝負和傷害', () => {
  it('擊倒第一名敵人後繼續戰鬥，擊倒最後一名敵人後才勝利', () => {
    const state = playingState({
      hand: [card('C_001', 'first'), card('C_001', 'second')],
      enemies: [enemy({ hp: 6 }), enemy({ uid: 'enemy-2', hp: 6 })],
    });
    const afterFirst = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'first', enemyUid: 'enemy-1' });
    expect(afterFirst.enemies.map(({ hp }) => hp)).toEqual([0, 6]);
    expect(afterFirst.phase).toBe('playing');
    const afterSecond = gameReducer(afterFirst, { type: 'playCardOnEnemy', cardUid: 'second', enemyUid: 'enemy-2' });
    expect(afterSecond.phase).toBe('won');
  });

  it('敵方回合跳過已陣亡的敵人', () => {
    const state = playingState({
      enemies: [enemy({ hp: 0 }), enemy({ uid: 'alive', intent: { type: 'attack', amount: 6 } })],
    });
    const started = gameReducer(state, { type: 'beginEnemyTurn' });
    expect(started.pendingEnemyAttack?.enemyUid).toBe('alive');
    const landed = gameReducer(started, { type: 'enemyAttackLanded', enemyUid: 'alive', turn: 1 });
    const finished = gameReducer(landed, { type: 'finishEnemyAttack', enemyUid: 'alive', turn: 1 });
    expect(finished.player.hp).toBe(58);
    expect(finished.turn).toBe(2);
  });

  it('魔力引導讓火花從六點傷害增加到八點', () => {
    const state = playingState({ hand: [card('C_006', 'channel'), card('C_001', 'spark')] });
    const powered = gameReducer(state, { type: 'playCard', cardUid: 'channel' });
    const next = gameReducer(powered, { type: 'playCardOnEnemy', cardUid: 'spark', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(34);
  });

  it('元素過載以三點生命換取兩點法力', () => {
    const state = playingState({ hand: [card('C_005', 'overload')] });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'overload' });
    expect(next.player).toMatchObject({ hp: 61, mana: 5 });
  });

  it.each([
    { label: '場上沒有骷髏', skeletons: [] },
    { label: '骷髏已攻擊', skeletons: [skeleton('used', { hasAttacked: true })] },
  ])('$label時無法打出亡骨行軍', ({ skeletons }) => {
    const state = playingState({
      characterId: 'necromancer', hand: [card('C_038', 'march')], skeletons,
    });
    expect(gameReducer(state, { type: 'selectCard', cardUid: 'march' })).toBe(state);
    expect(gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'march', enemyUid: 'enemy-1', animateMarch: true })).toBe(state);
  });

  it('亡者共鳴讓骷髏本回合攻擊增加兩點傷害', () => {
    const state = playingState({
      characterId: 'necromancer', hand: [card('C_026', 'resonance')], skeletons: [skeleton('attacker')],
    });
    const powered = gameReducer(state, { type: 'playCard', cardUid: 'resonance' });
    const next = gameReducer(powered, { type: 'attackWithSkeleton', skeletonUid: 'attacker', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(36);
  });

  it('骷髏擊倒最後一名敵人時判定勝利', () => {
    const state = playingState({
      characterId: 'necromancer', skeletons: [skeleton('attacker')], enemies: [enemy({ hp: 4 })],
    });
    const next = gameReducer(state, { type: 'attackWithSkeleton', skeletonUid: 'attacker', enemyUid: 'enemy-1' });
    expect(next.phase).toBe('won');
  });

  it('替換召喚擊倒最後一名敵人時判定勝利', () => {
    const state = playingState({
      characterId: 'necromancer', hand: [card('C_020', 'summon')], enemies: [enemy({ hp: 3 })],
      skeletons: skeletonSlots.map((slot) => skeleton(String(slot), { slot })),
    });
    const pending = gameReducer(state, { type: 'playCard', cardUid: 'summon' });
    const next = gameReducer(pending, { type: 'confirmSkeletonReplacement', skeletonUid: '-1' });
    expect(next.phase).toBe('won');
  });

  it('手牌達八張後，抽到的額外牌進入棄牌堆', () => {
    const draw = card('C_008', 'draw');
    const overflow = card('C_004', 'overflow');
    const state = playingState({
      hand: [draw, ...Array.from({ length: 7 }, (_, index) => card('C_001', `spark-${index}`))],
      deck: [overflow, card('C_002', 'eighth')],
    });
    const next = gameReducer(state, { type: 'playCard', cardUid: draw.uid });
    expect(next.hand).toHaveLength(8);
    expect(next.hand.map(({ uid }) => uid)).toContain('eighth');
    expect(next.discard).toContainEqual(overflow);
  });

  it('雷電減費保留到下一張雷電牌，消耗一次後恢復原費用', () => {
    const original = playingState({
      hand: [card('C_012', 'mirror'), card('C_002', 'frost'), card('C_004', 'first'), card('C_004', 'second')],
    });
    const state = { ...original, player: { ...original.player, mana: 6, previousElement: 'fire' as const } };
    const combo = gameReducer(state, { type: 'playCard', cardUid: 'mirror' });
    const other = gameReducer(combo, { type: 'playCard', cardUid: 'frost' });
    expect(other.player.mana).toBe(4);
    const first = gameReducer(other, { type: 'playCardOnEnemy', cardUid: 'first', enemyUid: 'enemy-1' });
    expect(first.player.mana).toBe(3);
    const second = gameReducer(first, { type: 'playCardOnEnemy', cardUid: 'second', enemyUid: 'enemy-1' });
    expect(second.player.mana).toBe(1);
  });
});

describe('gameReducer', () => {
  it('敵人撞擊時才傷害已選定的目標，回位後才選擇下一個攻擊目標', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      const initial = playingState({
        characterId: 'necromancer',
        skeletons: [skeleton('guard', { hp: 4 })],
        skeletonGuardUid: 'guard',
        enemies: [enemy(), enemy({ uid: 'enemy-2' })],
        player: { ...playingState().player, block: 2 },
      });
      const first = { enemyUid: 'enemy-1', turn: initial.turn };
      const second = { enemyUid: 'enemy-2', turn: initial.turn };
      const charging = gameReducer(initial, { type: 'beginEnemyTurn' });
      expect(charging.pendingEnemyAttack).toMatchObject({ skeletonUid: 'guard', landed: false });
      expect(charging.skeletonGuardUid).toBe('guard');
      expect(charging.skeletons[0].hp).toBe(4);
      expect(charging.player.hp).toBe(64);
      expect(gameReducer(charging, { type: 'finishEnemyAttack', ...first })).toBe(charging);

      const landed = gameReducer(charging, { type: 'enemyAttackLanded', ...first });
      expect(landed.skeletons).toHaveLength(0);
      expect(landed.pendingEnemyAttack).toMatchObject({ enemyUid: first.enemyUid, landed: true });
      expect(gameReducer(landed, { type: 'enemyAttackLanded', ...first })).toBe(landed);

      const nextAttack = gameReducer(landed, { type: 'finishEnemyAttack', ...first });
      expect(nextAttack.pendingEnemyAttack).toMatchObject({ enemyUid: second.enemyUid, skeletonUid: null });
      expect(nextAttack.player).toMatchObject({ hp: 64, block: 2 });
      const hitPlayer = gameReducer(nextAttack, { type: 'enemyAttackLanded', ...second });
      expect(hitPlayer.player).toMatchObject({ hp: 62, block: 0 });
      expect(hitPlayer.turn).toBe(initial.turn);
      const nextTurn = gameReducer(hitPlayer, { type: 'finishEnemyAttack', ...second });
      expect(nextTurn.pendingEnemyAttack).toBeUndefined();
      expect(nextTurn.turn).toBe(initial.turn + 1);
    } finally {
      random.mockRestore();
    }
  });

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

  it('稜鏡回聲在三相坍縮清空印記後，重新點亮與集齊仍會給獎勵', () => {
    const state = playingState();
    let next = {
      ...state,
      player: { ...state.player, mana: 12 },
      enemies: [enemy({ hp: 150, maxHp: 150 })],
      hand: [
        card('C_014', 'echo'), card('C_018', 'collapse'),
        card('C_001', 'fire-1'), card('C_002', 'frost-1'), card('C_013', 'lightning-1'),
        card('C_001', 'fire-2'), card('C_002', 'frost-2'), card('C_013', 'lightning-2'),
      ],
      deck: [card('C_003', 'draw-2'), card('C_003', 'draw-1')],
    };
    next = gameReducer(next, { type: 'playCard', cardUid: 'echo' });
    for (const cycle of [1, 2]) {
      next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: `fire-${cycle}`, enemyUid: 'enemy-1' });
      next = gameReducer(next, { type: 'playCard', cardUid: `frost-${cycle}` });
      next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: `lightning-${cycle}`, enemyUid: 'enemy-1' });
      expect(next.player.block).toBe(13 * cycle);
      expect(next.hand).toContainEqual(card('C_003', `draw-${cycle}`));
      if (cycle === 1) next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'collapse', enemyUid: 'enemy-1' });
    }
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

  it('延遲施法使天降隕石以 4 費及 150% 傷害返回，打出後恢復原費用', () => {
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
    expect(next.hand).not.toContainEqual(card('C_010', 'delayed-meteor'));

    next = gameReducer(next, { type: 'endTurn' });
    expect(next.hand).toContainEqual({
      ...card('C_010', 'delayed-meteor'),
      temporaryCost: 4,
      effectMultiplier: 1.5,
    });
    expect(next.delayed).toHaveLength(0);

    next = gameReducer(next, { type: 'playCardOnEnemy', cardUid: 'delayed-meteor', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(43);
    expect(next.player.mana).toBe(3);
    expect(next.discard).toContainEqual(card('C_010', 'delayed-meteor'));
  });

  it('手牌滿時保留封存牌，下一回合有空位時先於抽牌返回', () => {
    const filler = Array.from({ length: 8 }, (_, index) => card('C_002', `shield-${index}`));
    const delayed = { ...card('C_010', 'meteor'), temporaryCost: 4, effectMultiplier: 1.5 };
    const state = playingState({
      hand: filler, delayed: [delayed], deck: [card('C_001', 'drawn')],
      enemies: [enemy({ intent: { type: 'block', amount: 0 } })],
    });
    const full = gameReducer(state, { type: 'beginEnemyTurn' });
    expect(full.delayed).toEqual([delayed]);
    expect(full.discard).not.toContainEqual(delayed);
    const freed = gameReducer(full, { type: 'playCard', cardUid: 'shield-0' });
    const waiting = {
      ...freed,
      enemies: [enemy({ intent: { type: 'block', amount: 0 } })],
      deck: [card('C_001', 'second-draw'), card('C_001', 'next-draw')],
    };
    const next = gameReducer(waiting, { type: 'beginEnemyTurn' });
    expect(next.delayed).toHaveLength(0);
    expect(next.hand).toContainEqual(delayed);
    expect(next.hand).toHaveLength(8);
    expect(next.discard).toContainEqual(card('C_001', 'next-draw'));
  });

  it('無法強化的奧術智慧仍可封存，回手為 0 費且沒有強化效果', () => {
    let state = playingState({
      hand: [card('C_016', 'delay'), card('C_008', 'wisdom')],
      enemies: [enemy({ intent: { type: 'block', amount: 0 } })],
    });
    state = gameReducer(state, { type: 'selectCard', cardUid: 'delay' });
    state = gameReducer(state, { type: 'playSelectedOnCard', targetCardUid: 'wisdom' });
    state = gameReducer(state, { type: 'beginEnemyTurn' });
    expect(state.hand.find(({ uid }) => uid === 'wisdom')).toEqual({ ...card('C_008', 'wisdom'), temporaryCost: 0 });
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

  it.each([
    { marks: [] as const, baseDamage: 8 },
    { marks: ['fire', 'frost'] as const, baseDamage: 24 },
  ])('三相坍縮將印記傷害合為一擊，魔力引導只加兩點（基礎 $baseDamage）', ({ marks, baseDamage }) => {
    const initial = playingState({
      hand: [card('C_006', 'channel'), card('C_018', 'collapse')],
      enemies: [enemy({ hp: 100, maxHp: 100 })],
    });
    const state = {
      ...initial,
      player: { ...initial.player, mana: 4, elementMarks: [...marks] },
    };
    const powered = gameReducer(state, { type: 'playCard', cardUid: 'channel' });
    const next = gameReducer(powered, { type: 'playCardOnEnemy', cardUid: 'collapse', enemyUid: 'enemy-1' });
    expect(next.enemies[0].hp).toBe(100 - baseDamage - 2);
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

  it('死靈法師的敵人會隨機目標池包含骷髏並只傷害骷髏', () => {
    const next = gameReducer(playingState({
      characterId: 'necromancer',
      enemies: [enemy({ intent: { type: 'attack', amount: 4 } })],
      skeletons: [skeleton('skeleton-1')],
      player: {
        hp: 60,
        maxHp: 60,
        block: 0,
        mana: 4,
        maxMana: 4,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        turnElementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
        skeletonDamageBonus: 0,
      },
    }), { type: 'endTurn', targetIndex: 0 });

    expect(next.player.hp).toBe(60);
    expect(next.skeletons[0]).toMatchObject({ hp: 2, hitCount: 1 });
    expect(next.defeatedSkeletons).toEqual([]);
  });

  it('死靈法師的敵人可選中主角目標並只傷害主角', () => {
    const next = gameReducer(playingState({
      characterId: 'necromancer',
      enemies: [enemy({ intent: { type: 'attack', amount: 4 } })],
      skeletons: [skeleton('skeleton-1')],
      player: {
        hp: 60,
        maxHp: 60,
        block: 0,
        mana: 4,
        maxMana: 4,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        turnElementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
        skeletonDamageBonus: 0,
      },
    }), { type: 'endTurn', targetIndex: 1 });

    expect(next.player.hp).toBe(56);
    expect(next.skeletons[0].hp).toBe(6);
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

  it('死靈法師開局使用 60 HP、4 法力與固定起始牌組', () => {
    const next = gameReducer(initialGameState, {
      type: 'start',
      encounterId: 'training',
      playerHp: 64,
      characterId: 'necromancer',
    });

    expect(next.characterId).toBe('necromancer');
    expect(next.player.hp).toBe(60);
    expect(next.player.maxHp).toBe(60);
    expect(next.player.mana).toBe(4);
    expect(next.player.maxMana).toBe(4);
    expect(next.deck.length).toBe(5);
    expect([...next.deck, ...next.hand].map((item) => item.cardId).sort()).toEqual([...NECROMANCER_STARTER_DECK].sort());
  });

  it('死靈法師下一關沿用戰役牌組與剩餘生命', () => {
    const deckCardIds = [...NECROMANCER_STARTER_DECK, 'C_022'];
    const next = gameReducer(initialGameState, {
      type: 'start', encounterId: 'general-2', characterId: 'necromancer', playerHp: 51, deckCardIds,
    });

    expect(next.characterId).toBe('necromancer');
    expect(next.player).toMatchObject({ hp: 51, maxHp: 60, mana: 4 });
    expect([...next.deck, ...next.hand].map((item) => item.cardId).sort()).toEqual(deckCardIds.sort());
  });

  it.each([[0, 2], [1, 3], [2, 4], [3, 4]])('集骨陣讓 %i 隻骷髏增加到 %i 隻', (before, after) => {
    const state = playingState({
      characterId: 'necromancer',
      hand: [card('C_021', 'cohort')],
      skeletons: skeletonSlots.slice(0, before).map((slot) => skeleton(`skeleton-${slot}`, { slot })),
    });
    const next = gameReducer(state, { type: 'playCard', cardUid: 'cohort' });

    expect(next.skeletons).toHaveLength(after);
    expect(next.skeletons.map((unit) => unit.slot)).toEqual(skeletonSlots.slice(0, after));
    expect(next.player.mana).toBe(state.player.mana - 2);
  });

  it('跨回合會取消尚未確認的召喚替換', () => {
    const state = playingState({
      characterId: 'necromancer',
      hand: [card('C_020', 'summon')],
      skeletons: [
        skeleton('expiring', { remainingTurns: 1 }),
        skeleton('a', { slot: 1 }),
        skeleton('b', { slot: -2 }),
        skeleton('c', { slot: 2 }),
      ],
    });
    const pending = gameReducer(state, { type: 'playCard', cardUid: 'summon' });
    const next = gameReducer(pending, { type: 'endTurn', targetIndex: 4 });

    expect(next.pendingSummonReplacementCardUid).toBeNull();
    expect(next.skeletons).toHaveLength(3);
    expect(next.hand).toContainEqual(card('C_020', 'summon'));
    expect(gameReducer(next, { type: 'confirmSkeletonReplacement', skeletonUid: 'a' })).toBe(next);
  });

  it('骷髏存續三回合並於新回合恢復可攻擊狀態', () => {
    let state = playingState({
      characterId: 'necromancer',
      skeletons: [skeleton('summoned', { hasAttacked: true })],
    });
    for (const remainingTurns of [2, 1]) {
      state = gameReducer(state, { type: 'endTurn', targetIndex: 1 });
      expect(state.skeletons).toEqual([skeleton('summoned', { remainingTurns })]);
    }
    state = gameReducer(state, { type: 'endTurn', targetIndex: 1 });
    expect(state.skeletons).toHaveLength(0);
    expect(state.defeatedSkeletons).toEqual([]);
    expect(state.enemies[0].hp).toBe(42);
  });

  it.each([60, 1])('骷髏被擊倒後立即離開活體清單並留下原站位（主角生命 %i）', (hp) => {
    const state = playingState({
      characterId: 'necromancer',
      player: { ...playingState().player, hp },
      skeletons: [skeleton('wounded', { hp: 1, slot: 2 })],
      enemies: [enemy(), enemy({ uid: 'enemy-2', intent: { type: 'attack', amount: 2 } })],
    });
    const next = gameReducer(state, { type: 'endTurn', targetIndex: 0 });

    expect(next.skeletons).toHaveLength(0);
    expect(next.player.hp).toBe(Math.max(0, hp - 2));
    expect(next.phase).toBe(hp === 1 ? 'lost' : 'playing');
    expect(next.defeatedSkeletons).toEqual([{ uid: 'wounded', slot: 2, cause: 'attack' }]);

    const cleared = gameReducer(next, { type: 'clearSkeletonDefeat', skeletonUid: 'wounded' });
    expect(cleared.defeatedSkeletons).toEqual([]);
    expect(cleared.phase).toBe(next.phase);
  });

  it.each([true, false])('衰敗氣息只從抽牌堆抽牌（牌堆有牌：%s）', (hasDrawPile) => {
    const drawnCard = card('C_022', 'drawn');
    const discardedCard = card('C_024', 'discarded');
    const state = playingState({
      characterId: 'necromancer',
      hand: [card('C_025', 'fading-breath')],
      deck: hasDrawPile ? [drawnCard] : [],
      discard: [discardedCard],
    });
    const next = gameReducer(state, { type: 'playCardOnEnemy', cardUid: 'fading-breath', enemyUid: 'enemy-1' });

    expect(next.enemies[0].hp).toBe(state.enemies[0].hp - 5);
    expect(next.player.mana).toBe(state.player.mana - 1);
    expect(next.hand).toEqual(hasDrawPile ? [drawnCard] : []);
    expect(next.discard).toContainEqual(discardedCard);
  });

  it('喚起骸骨會召喚 6 HP、存續 3 回合的骷髏', () => {
    let next = playingState({
      characterId: 'necromancer',
      hand: [card('C_020', 'raise-skeleton')],
      player: {
        hp: 60,
        maxHp: 60,
        block: 0,
        mana: 4,
        maxMana: 4,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        turnElementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
        skeletonDamageBonus: 0,
      },
    });

    next = gameReducer(next, { type: 'playCard', cardUid: 'raise-skeleton' });
    expect(next.skeletons).toHaveLength(1);
    expect(next.skeletons[0].hp).toBe(6);
    expect(next.skeletons[0].remainingTurns).toBe(3);
  });

  it('骷髏攻擊會造成 4 傷害且每回合只能攻擊一次', () => {
    let next = playingState({
      characterId: 'necromancer',
      enemies: [enemy({ hp: 20 })],
      skeletons: [skeleton('skeleton-1')],
    });

    next = gameReducer(next, {
      type: 'attackWithSkeleton',
      skeletonUid: 'skeleton-1',
      enemyUid: 'enemy-1',
    });
    expect(next.enemies[0].hp).toBe(16);

    next = gameReducer(next, {
      type: 'attackWithSkeleton',
      skeletonUid: 'skeleton-1',
      enemyUid: 'enemy-1',
    });
    expect(next.enemies[0].hp).toBe(16);
  });

  it('滿格召喚會進入替換流程，確認後造成全體 3 傷害並召喚新骷髏', () => {
    const skeletons = skeletonSlots.map((slot, index) => skeleton(`skeleton-${index + 1}`, { slot }));
    let next = playingState({
      characterId: 'necromancer',
      hand: [card('C_020', 'raise-skeleton')],
      skeletons,
      enemies: [enemy({ hp: 20 }), enemy({ uid: 'enemy-2', hp: 20 })],
      player: {
        hp: 60,
        maxHp: 60,
        block: 0,
        mana: 4,
        maxMana: 4,
        focus: 0,
        previousElement: null,
        elementMarks: [],
        turnElementMarks: [],
        resonanceAttackBonusReady: false,
        nextLightningDiscount: 0,
        prismaticEcho: 0,
        skeletonDamageBonus: 0,
      },
    });

    next = gameReducer(next, { type: 'playCard', cardUid: 'raise-skeleton' });
    expect(next.pendingSummonReplacementCardUid).toBe('raise-skeleton');
    expect(next.player.mana).toBe(4);

    next = gameReducer(next, { type: 'confirmSkeletonReplacement', skeletonUid: 'skeleton-2' });
    expect(next.pendingSummonReplacementCardUid).toBeNull();
    expect(next.player.mana).toBe(3);
    expect(next.hand).toHaveLength(0);
    expect(next.discard).toEqual([card('C_020', 'raise-skeleton')]);
    expect(next.skeletons).toHaveLength(4);
    expect(next.skeletons.map((unit) => unit.slot).sort()).toEqual([...skeletonSlots].sort());
    expect(next.skeletons.find((unit) => unit.slot === 1)?.uid).not.toBe('skeleton-2');
    expect(next.defeatedSkeletons).toEqual([]);
    expect(next.enemies.every((item) => item.hp === 17)).toBe(true);
  });
});
