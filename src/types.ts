export type Phase = 'menu' | 'playing' | 'won' | 'lost';

export type CardKind = 'attack' | 'skill' | 'power';
export type CardTarget = 'enemy' | 'allEnemies' | 'self';
export type CardElement = 'fire' | 'frost' | 'lightning' | 'earth' | 'arcane';

export type CardEffect =
  | { type: 'damage'; amount: number }
  | { type: 'block'; amount: number }
  | { type: 'draw'; amount: number }
  | { type: 'mana'; amount: number }
  | { type: 'selfDamage'; amount: number }
  | { type: 'focus'; amount: number }
  | { type: 'drawIfFirstElement'; amount: number }
  | { type: 'discountLightningIfPreviousFire'; amount: number }
  | { type: 'damageIfPreviousFrost'; amount: number }
  | { type: 'prismaticEcho'; amount: number }
  | { type: 'dismantle'; amount: number }
  | { type: 'delay'; amount: number }
  | { type: 'spendManaBlock'; amount: number }
  | { type: 'damagePerElement'; amount: number }
  | { type: 'resonanceRefund'; amount: number }
  | { type: 'clearElementMarks'; amount: number }
  | { type: 'polymorph'; amount: number }
  | { type: 'exhaustSelf'; amount: number };

export interface CardDef {
  id: string;
  name: string;
  cost: number;
  kind: CardKind;
  target: CardTarget;
  element: CardElement;
  soundSlot: string | null;
  text: string;
  effects: readonly CardEffect[];
  image: string;
}

export interface CardInstance {
  uid: string;
  cardId: string;
  temporaryCost?: number;
  effectMultiplier?: number;
}

export type Intent =
  | { type: 'attack'; amount: number }
  | { type: 'block'; amount: number };

export interface EnemyDef {
  id: string;
  name: string;
  maxHp: number;
  image: string;
  images: readonly string[];
  deathImage: string | null;
  pattern: readonly Intent[];
}

export interface RewardPoolEntry {
  cardId: string;
  weight: number;
}

export interface EncounterDef {
  id: string;
  name: string;
  subtitle: string;
  enemyIds: readonly string[];
}

export interface EnemyState {
  uid: string;
  defId: string;
  name: string;
  image: string;
  deathImage: string | null;
  hp: number;
  maxHp: number;
  block: number;
  intentIndex: number;
  intent: Intent;
  polymorphTurns: number;
}

export interface PlayerState {
  hp: number;
  maxHp: number;
  block: number;
  mana: number;
  maxMana: number;
  focus: number;
  previousElement: CardElement | null;
  elementMarks: CardElement[];
  turnElementMarks?: CardElement[];
  resonanceAttackBonusReady: boolean;
  nextLightningDiscount: number;
  prismaticEcho: number;
}

export interface GameState {
  phase: Phase;
  encounterId: string | null;
  turn: number;
  player: PlayerState;
  enemies: EnemyState[];
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  delayed: CardInstance[];
  selectedCardUid: string | null;
}
