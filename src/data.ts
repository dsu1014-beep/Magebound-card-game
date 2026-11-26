import {
  GENERATED_CARDS,
  GENERATED_ENCOUNTERS,
  GENERATED_ENEMIES,
  GENERATED_REWARD_POOL,
  GENERATED_STARTER_DECK,
  GENERATED_NECROMANCER_STARTER_DECK,
  GENERATED_NECROMANCER_REWARD_POOL,
} from './generated/game-data';
import type { CardDef, CharacterId, EncounterDef, EnemyDef, RewardPoolEntry } from './types';

export const CARDS: Readonly<Record<string, CardDef>> = GENERATED_CARDS;
export const STARTER_DECK = [...GENERATED_STARTER_DECK];
export const NECROMANCER_STARTER_DECK = [...GENERATED_NECROMANCER_STARTER_DECK];
export const REWARD_POOL: readonly RewardPoolEntry[] = GENERATED_REWARD_POOL;
export const NECROMANCER_REWARD_POOL: readonly RewardPoolEntry[] = GENERATED_NECROMANCER_REWARD_POOL;
export const ENEMIES: Readonly<Record<string, EnemyDef>> = GENERATED_ENEMIES;
export const ENCOUNTERS: readonly EncounterDef[] = GENERATED_ENCOUNTERS;

export const CHARACTERS = {
  'arcane-mage': { maxHp: 64, initialMana: 3, starterDeck: STARTER_DECK, rewardPool: REWARD_POOL },
  necromancer: { maxHp: 60, initialMana: 4, starterDeck: NECROMANCER_STARTER_DECK, rewardPool: NECROMANCER_REWARD_POOL },
} as const;

export const resolveCharacterId = (value: unknown): CharacterId =>
  value === 'necromancer' ? 'necromancer' : 'arcane-mage';
