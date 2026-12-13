export type Phase = 'menu' | 'playing' | 'won' | 'lost';

export type CardKind = 'attack' | 'skill' | 'power';
export type CardTarget = 'enemy' | 'allEnemies' | 'self' | 'skeleton';
export type CardElement = 'fire' | 'frost' | 'lightning' | 'earth' | 'arcane';
export type CharacterId = 'arcane-mage' | 'necromancer';

export type CardEffect =
  | { type: 'damage'; amount: number }
  | { type: 'block'; amount: number }
  | { type: 'draw'; amount: number }
  | { type: 'drawFromDeck'; amount: number }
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
  | { type: 'damageWithElementMarks'; amount: number }
  | { type: 'resonanceRefund'; amount: number }
  | { type: 'clearElementMarks'; amount: number }
  | { type: 'polymorph'; amount: number }
  | { type: 'exhaustSelf'; amount: number }
  | { type: 'summonSkeleton'; amount: number }
  | { type: 'summonSkeletonPair'; amount: number }
  | { type: 'skeletonDamageBonus'; amount: number }
  | { type: 'stripBlock'; amount: number }
  | { type: 'damageWithSkeletons'; amount: number }
  | { type: 'healOnKill'; amount: number }
  | { type: 'sacrificeSkeleton'; amount: number }
  | { type: 'damageAllEnemies'; amount: number }
  | { type: 'healSkeleton'; amount: number }
  | { type: 'extendSkeleton'; amount: number }
  | { type: 'blockPerSkeleton'; amount: number }
  | { type: 'guardWithSkeleton'; amount: number }
  | { type: 'summonSkeletonIfAlone'; amount: number }
  | { type: 'sealAttack'; amount: number }
  | { type: 'skeletonContract'; amount: number }
  | { type: 'skeletonMarch'; amount: number };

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
  attackReduction?: number;
}

export interface SkeletonState {
  uid: string;
  slot: -2 | -1 | 1 | 2;
  hp: number;
  maxHp: number;
  remainingTurns: number;
  hasAttacked: boolean;
  hitCount?: number;
}

export interface DefeatedSkeletonState extends Pick<SkeletonState, 'uid' | 'slot'> {
  cause: 'attack' | 'sacrifice';
}

export interface PendingEnemyAttack {
  enemyIndex: number;
  enemyUid: string;
  skeletonUid: string | null;
  damage: number;
  landed: boolean;
}

export interface PendingSkeletonMarch {
  enemyUid: string;
  skeletonUids: string[];
  bonus: number;
  landed: boolean;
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
  skeletonDamageBonus?: number;
  skeletonContractBonus?: number;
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
  characterId: CharacterId;
  skeletons: SkeletonState[];
  defeatedSkeletons: DefeatedSkeletonState[];
  pendingSummonReplacementCardUid: string | null;
  skeletonGuardUid?: string;
  lastSkeletonSummonTurn?: number;
  pendingEnemyAttack?: PendingEnemyAttack;
  pendingSkeletonMarch?: PendingSkeletonMarch;
}
