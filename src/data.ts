import {
  GENERATED_CARDS,
  GENERATED_ENCOUNTERS,
  GENERATED_ENEMIES,
  GENERATED_REWARD_POOL,
  GENERATED_STARTER_DECK,
} from './generated/game-data';
import type { CardDef, EncounterDef, EnemyDef, RewardPoolEntry } from './types';

export const CARDS: Readonly<Record<string, CardDef>> = GENERATED_CARDS;
export const STARTER_DECK = [...GENERATED_STARTER_DECK];
export const REWARD_POOL: readonly RewardPoolEntry[] = GENERATED_REWARD_POOL;
export const ENEMIES: Readonly<Record<string, EnemyDef>> = GENERATED_ENEMIES;
export const ENCOUNTERS: readonly EncounterDef[] = GENERATED_ENCOUNTERS;
