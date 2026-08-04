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
import { REWARD_POOL } from '../data';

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

  it('第四關勝利後會推進第五關 BOSS', () => {
    const progress = { ...createCampaignProgress(), stageIndex: 3 };
    const next = advanceCampaign(progress, 40, 'C_007');

    expect(next.stageIndex).toBe(4);
    expect(GENERAL_STAGES[next.stageIndex].name).toBe('史萊姆王座');
    expect(isFinalCampaignStage(next)).toBe(true);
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

  it('只接受有效的本機存檔', () => {
    const progress = createCampaignProgress();
    expect(parseCampaignProgress(JSON.stringify(progress))).toEqual(progress);
    expect(parseCampaignProgress('{"version":2,"stageIndex":9}')).toBeNull();
    expect(parseCampaignProgress(JSON.stringify({ ...progress, version: 1 }))).toBeNull();
    expect(parseCampaignProgress('not-json')).toBeNull();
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
