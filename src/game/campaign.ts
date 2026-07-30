import { CARDS, REWARD_POOL, STARTER_DECK } from '../data';

export const CAMPAIGN_STORAGE_KEY = 'cardgame.generalCampaign.v2';
export const CAMPAIGN_HEAL_AMOUNT = 5;
export const PLAYER_MAX_HP = 64;

export const GENERAL_STAGES = [
  { encounterId: 'general-1', label: '第 1 關', name: '林徑前哨' },
  { encounterId: 'general-2', label: '第 2 關', name: '史萊姆伏擊' },
  { encounterId: 'general-3', label: '第 3 關', name: '哥布林岔路' },
  { encounterId: 'general-4', label: '第 4 關', name: '古樹圍攻' },
  { encounterId: 'general-5', label: '第 5 關', name: '史萊姆王座' },
] as const;

export interface CampaignProgress {
  version: 2;
  stageIndex: number;
  playerHp: number;
  deckCardIds: string[];
}

export const createCampaignProgress = (): CampaignProgress => ({
  version: 2,
  stageIndex: 0,
  playerHp: PLAYER_MAX_HP,
  deckCardIds: [...STARTER_DECK],
});

export const isFinalCampaignStage = (progress: CampaignProgress) =>
  progress.stageIndex >= GENERAL_STAGES.length - 1;

export const advanceCampaign = (
  progress: CampaignProgress,
  remainingHp: number,
  rewardCardId: string,
): CampaignProgress => ({
  version: 2,
  stageIndex: Math.min(progress.stageIndex + 1, GENERAL_STAGES.length - 1),
  playerHp: Math.min(PLAYER_MAX_HP, Math.max(0, remainingHp) + CAMPAIGN_HEAL_AMOUNT),
  deckCardIds: [...progress.deckCardIds, rewardCardId],
});

export const createRewardChoices = (random = Math.random) => {
  const shuffled = [...new Set(REWARD_POOL)].filter((cardId) => cardId in CARDS);

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled.slice(0, 3);
};

const isCampaignProgress = (value: unknown): value is CampaignProgress => {
  if (!value || typeof value !== 'object') return false;

  const progress = value as Partial<CampaignProgress>;
  return (
    progress.version === 2
    && Number.isInteger(progress.stageIndex)
    && typeof progress.stageIndex === 'number'
    && progress.stageIndex >= 0
    && progress.stageIndex < GENERAL_STAGES.length
    && Number.isFinite(progress.playerHp)
    && typeof progress.playerHp === 'number'
    && progress.playerHp > 0
    && progress.playerHp <= PLAYER_MAX_HP
    && Array.isArray(progress.deckCardIds)
    && progress.deckCardIds.length > 0
    && progress.deckCardIds.every((cardId) => typeof cardId === 'string' && cardId in CARDS)
  );
};

export const parseCampaignProgress = (raw: string | null): CampaignProgress | null => {
  if (!raw) return null;

  try {
    const value: unknown = JSON.parse(raw);
    return isCampaignProgress(value) ? value : null;
  } catch {
    return null;
  }
};

export const loadCampaignProgress = (): CampaignProgress | null => {
  if (typeof window === 'undefined') return null;

  try {
    return parseCampaignProgress(window.localStorage.getItem(CAMPAIGN_STORAGE_KEY));
  } catch {
    return null;
  }
};

export const saveCampaignProgress = (progress: CampaignProgress) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // 無痕模式或瀏覽器封鎖儲存時，仍允許本次遊戲繼續。
  }
};

export const clearCampaignProgress = () => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(CAMPAIGN_STORAGE_KEY);
  } catch {
    // 儲存不可用時不影響返回主選單。
  }
};
