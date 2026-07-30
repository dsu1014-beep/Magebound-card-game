import {
  GENERATED_CARDS,
  GENERATED_ENCOUNTERS,
  GENERATED_ENEMIES,
  GENERATED_REWARD_POOL,
  GENERATED_STARTER_DECK,
} from './generated/game-data';
import type { CardDef, EnemyDef } from './types';

export const CARDS = GENERATED_CARDS as unknown as Record<string, CardDef>;
export const STARTER_DECK = [...GENERATED_STARTER_DECK];
export const REWARD_POOL = [...GENERATED_REWARD_POOL];
export const ENEMIES = GENERATED_ENEMIES as unknown as Record<string, EnemyDef>;
export const ENCOUNTERS = GENERATED_ENCOUNTERS;
