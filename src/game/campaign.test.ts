import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_HEAL_AMOUNT,
  CAMPAIGN_STORAGE_KEY,
  GENERAL_STAGES,
  advanceCampaign,
  clearCampaignProgress,
  createCampaignProgress,
  createRewardChoices,
  isFinalCampaignStage,
  loadCampaignProgress,
  parseCampaignProgress,
  saveCampaignProgress,
} from './campaign';
import { CHARACTERS, NECROMANCER_STARTER_DECK, REWARD_POOL } from '../data';

describe('一般模式進度', () => {
  it('建立第一關與起始牌組', () => {
    const progress = createCampaignProgress();

    expect(progress.stageIndex).toBe(0);
    expect(progress.playerHp).toBe(64);
    expect(progress.deckCardIds).toHaveLength(10);
    expect(GENERAL_STAGES[progress.stageIndex].encounterId).toBe('general-1');
    expect(GENERAL_STAGES).toHaveLength(5);
    expect(GENERAL_STAGES.at(-1)?.encounterId).toBe('general-5');
  });

  it('勝利後恢復五點生命、加入獎勵並推進一關', () => {
    const progress = createCampaignProgress();
    const next = advanceCampaign(progress, 47, 'C_004');

    expect(next.stageIndex).toBe(1);
    expect(next.playerHp).toBe(47 + CAMPAIGN_HEAL_AMOUNT);
    expect(next.deckCardIds.at(-1)).toBe('C_004');
  });

  it('治療不超過生命上限', () => {
    const next = advanceCampaign(createCampaignProgress(), 62, 'C_001');
    expect(next.playerHp).toBe(64);
  });

  it('死靈法師進度會保留角色、獎勵牌與 60 點生命上限', () => {
    const progress = createCampaignProgress('necromancer');
    const next = advanceCampaign(progress, 57, 'C_020');

    expect(progress.deckCardIds).toEqual(NECROMANCER_STARTER_DECK);
    expect(next).toMatchObject({ characterId: 'necromancer', stageIndex: 1, playerHp: 60 });
    expect(next.deckCardIds).toEqual([...NECROMANCER_STARTER_DECK, 'C_020']);
    expect(parseCampaignProgress(JSON.stringify(next))).toEqual(next);
  });

  it('死靈法師獎勵從十九張專屬卡等機率抽三張', () => {
    const pool = CHARACTERS.necromancer.rewardPool;
    expect(pool.map(({ cardId }) => cardId)).toEqual(
      Array.from({ length: 19 }, (_, index) => `C_0${20 + index}`),
    );
    expect(pool.every(({ weight }) => weight === 1)).toBe(true);
    expect(createRewardChoices(() => 0, pool)).toEqual(['C_020', 'C_021', 'C_022']);
    expect(createRewardChoices(() => 0.99, pool)).toEqual(['C_038', 'C_037', 'C_036']);
  });

  it('第四關勝利後會推進第五關 BOSS', () => {
    const progress = { ...createCampaignProgress(), stageIndex: 3 };
    const next = advanceCampaign(progress, 40, 'C_007');

    expect(next.stageIndex).toBe(4);
    expect(GENERAL_STAGES[next.stageIndex].name).toBe('史萊姆王座');
    expect(isFinalCampaignStage(next)).toBe(true);
  });

  it('前四關都不是最終關', () => {
    const progress = createCampaignProgress();
    for (const stageIndex of [0, 1, 2, 3]) {
      expect(isFinalCampaignStage({ ...progress, stageIndex })).toBe(false);
    }
  });

  it('獎勵固定提供三張不重複卡牌', () => {
    const choices = createRewardChoices(() => 0.5);
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    expect(choices).not.toContain('C_001');
  });

  it('十二張選卡獎勵的有效出現機率相同', () => {
    expect(REWARD_POOL).toHaveLength(12);
    expect(new Set(REWARD_POOL.map(({ cardId }) => cardId)).size).toBe(REWARD_POOL.length);
    expect(REWARD_POOL.every(({ weight }) => weight === 1)).toBe(true);
  });

  it('選卡獎勵會依權重抽取，並且同一輪不會重複', () => {
    const weightedPool = [
      { cardId: 'C_004', weight: 3 },
      { cardId: 'C_005', weight: 1 },
      { cardId: 'C_006', weight: 1 },
      { cardId: 'C_007', weight: 1 },
    ];

    const heavierChoice = createRewardChoices(() => 0.49, weightedPool);
    const lighterChoice = createRewardChoices(() => 0.51, weightedPool);

    expect(heavierChoice[0]).toBe('C_004');
    expect(lighterChoice[0]).toBe('C_005');
    expect(new Set(heavierChoice).size).toBe(heavierChoice.length);
  });

  it('獎勵排除不存在的牌與無效權重', () => {
    expect(createRewardChoices(() => 0, [
      { cardId: 'unknown', weight: 1 },
      { cardId: 'constructor', weight: 1 },
      { cardId: 'C_001', weight: 0 },
      { cardId: 'C_002', weight: -1 },
      { cardId: 'C_003', weight: Infinity },
      { cardId: 'C_004', weight: 1 },
    ])).toEqual(['C_004']);
  });

  it('只接受有效的本機存檔', () => {
    const progress = createCampaignProgress();
    expect(parseCampaignProgress(JSON.stringify(progress))).toEqual(progress);
    expect(parseCampaignProgress('{"version":2,"stageIndex":9}')).toBeNull();
    expect(parseCampaignProgress(JSON.stringify({ ...progress, version: 1 }))).toBeNull();
    expect(parseCampaignProgress('not-json')).toBeNull();
  });

  it('舊存檔和無效角色欄位會回退到秘法使', () => {
    const legacy = { version: 2, stageIndex: 2, playerHp: 63, deckCardIds: ['C_001', 'C_004'] };
    const migrated = { ...legacy, characterId: 'arcane-mage' };

    expect(parseCampaignProgress(JSON.stringify(legacy))).toEqual(migrated);
    expect(parseCampaignProgress(JSON.stringify({ ...legacy, characterId: 'unknown' }))).toEqual(migrated);
  });

  it.each(['constructor', 'toString', '__proto__'])('拒絕以 %s 作為卡牌 ID 的存檔', (cardId) => {
    const progress = { ...createCampaignProgress(), deckCardIds: ['C_001', cardId] };
    expect(parseCampaignProgress(JSON.stringify(progress))).toBeNull();
  });

  it.each([
    { stageIndex: -1 }, { stageIndex: 5 }, { stageIndex: 1.5 }, { stageIndex: '2' },
    { playerHp: 0 }, { playerHp: 65 }, { playerHp: '30' },
    { deckCardIds: [] }, { deckCardIds: ['C_001', 'unknown'] }, { deckCardIds: ['C_001', 3] },
  ])('單獨拒絕不合法的存檔欄位 %j', (invalidFields) => {
    expect(parseCampaignProgress(JSON.stringify({ ...createCampaignProgress(), ...invalidFields }))).toBeNull();
  });

  it('可以儲存、讀取並清除一般模式進度', () => {
    const values = new Map<string, string>();
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => values.get(key) ?? null,
          setItem: (key: string, value: string) => values.set(key, value),
          removeItem: (key: string) => values.delete(key),
        },
      },
    });

    try {
      const progress = { ...createCampaignProgress(), stageIndex: 2, playerHp: 41 };
      saveCampaignProgress(progress);
      expect(values.has(CAMPAIGN_STORAGE_KEY)).toBe(true);
      expect(loadCampaignProgress()).toEqual(progress);

      clearCampaignProgress();
      expect(loadCampaignProgress()).toBeNull();
    } finally {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }
    }
  });

  it('瀏覽器封鎖 localStorage 時不會讓遊戲崩潰', () => {
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const blockedStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: blockedStorage },
    });

    try {
      expect(loadCampaignProgress()).toBeNull();
      expect(() => saveCampaignProgress(createCampaignProgress())).not.toThrow();
      expect(() => clearCampaignProgress()).not.toThrow();
    } finally {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }
    }
  });
});
