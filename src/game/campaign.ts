import { CARDS, CHARACTERS, REWARD_POOL, resolveCharacterId } from '../data';
import type { CharacterId } from '../types';

export const CAMPAIGN_STORAGE_KEY = 'cardgame.generalCampaign.v2';
export const CAMPAIGN_HEAL_AMOUNT = 5;

export const GENERAL_STAGES = [
  { encounterId: 'general-1', label: '第 1 關', name: '林徑前哨' },
  { encounterId: 'general-2', label: '第 2 關', name: '史萊姆伏擊' },
  { encounterId: 'general-3', label: '第 3 關', name: '哥布林岔路' },
  { encounterId: 'general-4', label: '第 4 關', name: '古樹圍攻' },
  { encounterId: 'general-5', label: '第 5 關', name: '史萊姆王座' },
] as const;

export interface CampaignProgress {
  version: 2;
  characterId: CharacterId;
  stageIndex: number;
  playerHp: number;
  deckCardIds: string[];
}

export const createCampaignProgress = (characterId: CharacterId = 'arcane-mage'): CampaignProgress => ({
  version: 2,
  characterId,
  stageIndex: 0,
  playerHp: CHARACTERS[characterId].maxHp,
  deckCardIds: [...CHARACTERS[characterId].starterDeck],
});

export const isFinalCampaignStage = (progress: CampaignProgress) =>
  progress.stageIndex >= GENERAL_STAGES.length - 1;

export const advanceCampaign = (
  progress: CampaignProgress,
  remainingHp: number,
  rewardCardId: string,
): CampaignProgress => ({
  ...progress,
  stageIndex: Math.min(progress.stageIndex + 1, GENERAL_STAGES.length - 1),
  playerHp: Math.min(CHARACTERS[progress.characterId].maxHp, Math.max(0, remainingHp) + CAMPAIGN_HEAL_AMOUNT),
  deckCardIds: [...progress.deckCardIds, rewardCardId],
});

export const createRewardChoices = (
  random = Math.random,
  rewardPool = REWARD_POOL,
) => {
  const candidates = rewardPool
    .filter(({ cardId, weight }) => Object.hasOwn(CARDS, cardId) && Number.isFinite(weight) && weight > 0)
    .map((entry) => ({ ...entry }));
  const choices: string[] = [];

  while (choices.length < 3 && candidates.length > 0) {
    const totalWeight = candidates.reduce((total, entry) => total + entry.weight, 0);
    const normalizedRandom = Math.min(Math.max(random(), 0), 1 - Number.EPSILON);
    let threshold = normalizedRandom * totalWeight;
    let selectedIndex = candidates.length - 1;

    for (let index = 0; index < candidates.length; index += 1) {
      threshold -= candidates[index].weight;
      if (threshold < 0) {
        selectedIndex = index;
        break;
      }
    }

    const [selected] = candidates.splice(selectedIndex, 1);
    choices.push(selected.cardId);
  }

  return choices;
};

type StoredCampaignProgress = Omit<CampaignProgress, 'characterId'> & { characterId?: unknown };

const isStoredCampaignProgress = (value: unknown): value is StoredCampaignProgress => {
  if (!value || typeof value !== 'object') return false;

  const progress = value as Partial<StoredCampaignProgress>;
  const maxHp = CHARACTERS[resolveCharacterId(progress.characterId)].maxHp;
  return (
    progress.version === 2
    && Number.isInteger(progress.stageIndex)
    && typeof progress.stageIndex === 'number'
    && progress.stageIndex >= 0
    && progress.stageIndex < GENERAL_STAGES.length
    && Number.isFinite(progress.playerHp)
    && typeof progress.playerHp === 'number'
    && progress.playerHp > 0
    && progress.playerHp <= maxHp
    && Array.isArray(progress.deckCardIds)
    && progress.deckCardIds.length > 0
    && progress.deckCardIds.every((cardId) => typeof cardId === 'string' && Object.hasOwn(CARDS, cardId))
  );
};

export const parseCampaignProgress = (raw: string | null): CampaignProgress | null => {
  if (!raw) return null;

  try {
    const value: unknown = JSON.parse(raw);
    return isStoredCampaignProgress(value)
      ? { ...value, characterId: resolveCharacterId(value.characterId) }
      : null;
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
