import { produce } from 'immer';
import { CARDS, CHARACTERS, ENCOUNTERS, ENEMIES, resolveCharacterId } from '../data';
import type {
  CardDef,
  CardElement,
  CardEffect,
  CardInstance,
  DefeatedSkeletonState,
  EnemyState,
  GameState,
  Intent,
  PendingEnemyAttack,
  CharacterId,
  SkeletonState,
} from '../types';
// UI回報使用者行為(定義reducer可以接收的遊戲操作指令)
type GameAction =
  | { type: 'start'; encounterId: string; playerHp?: number; deckCardIds?: string[]; characterId?: CharacterId }
  | { type: 'selectCard'; cardUid: string }
  | { type: 'playCard'; cardUid: string }
  | { type: 'cancelSelection' }
  | { type: 'playSelectedOnEnemy'; enemyUid: string }
  | { type: 'playSelectedOnCard'; targetCardUid: string }
  | { type: 'playSelectedOnSkeleton'; skeletonUid: string }
  | { type: 'playCardOnEnemy'; cardUid: string; enemyUid: string; animateMarch?: boolean }
  | { type: 'playCardOnSkeleton'; cardUid: string; skeletonUid: string }
  | { type: 'attackWithSkeleton'; skeletonUid: string; enemyUid: string }
  | { type: 'skeletonMarchLanded'; skeletonUid: string; enemyUid: string }
  | { type: 'finishSkeletonMarchStrike'; skeletonUid: string; enemyUid: string }
  | { type: 'clearSkeletonDefeat'; skeletonUid: string }
  | { type: 'confirmSkeletonReplacement'; skeletonUid: string }
  | { type: 'cancelSkeletonReplacement' }
  | { type: 'endTurn'; targetIndex?: number }
  | { type: 'beginEnemyTurn' }
  | { type: 'enemyAttackLanded'; enemyUid: string; turn: number }
  | { type: 'finishEnemyAttack'; enemyUid: string; turn: number }
  | { type: 'returnToMenu' };
// 戰鬥的固定限制與規則
const HAND_LIMIT = 8;
const STARTING_HAND = 5;
const RESONANCE_ELEMENTS: CardElement[] = ['fire', 'frost', 'lightning'];
const RESONANCE_ATTACK_BONUS = 10;
const SKELETON_SLOTS = [-1, 1, -2, 2] as const;
const SKELETON_LIMIT = SKELETON_SLOTS.length;
const SKELETON_MAX_HP = 6;
const SKELETON_LIFETIME = 3;
const SKELETON_DAMAGE = 4;
// 可以套用效果倍率的卡牌效果種類
const SCALABLE_EFFECT_TYPES: ReadonlySet<CardEffect['type']> = new Set([
  'damage',
  'block',
  'damageIfPreviousFrost',
  'damagePerElement',
  'damageAllEnemies',
  'damageWithSkeletons',
]);
// 確保所有 CardEffect 類型都有對應的處理邏輯 沒有就報錯
const assertNever = (value: never): never => {
  throw new Error(`未處理的卡牌效果：${JSON.stringify(value)}`);
};
// UID命名
let uidSequence = 0;

const makeUid = (prefix: string) => {
  uidSequence += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidSequence.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
};
// 洗牌演算法
const shuffle = <T,>(items: T[]) => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
};
// 建立玩家英雄狀態(開局數值)
const freshPlayer = (characterId: CharacterId, hp?: number) => {
  const { maxHp, initialMana } = CHARACTERS[characterId];
  return {
    hp: Math.max(1, Math.min(maxHp, hp ?? maxHp)),
    maxHp,
    block: 0,
    mana: initialMana,
    maxMana: initialMana,
    focus: 0,
    previousElement: null,
    elementMarks: [],
    turnElementMarks: [],
    resonanceAttackBonusReady: false,
    nextLightningDiscount: 0,
    prismaticEcho: 0,
    skeletonDamageBonus: 0,
  };
};
// 遊戲初始狀態之定義
export const initialGameState: GameState = {
  phase: 'menu',
  encounterId: null,
  turn: 1,
  player: freshPlayer('arcane-mage'),
  enemies: [],
  deck: [],
  hand: [],
  discard: [],
  delayed: [],
  selectedCardUid: null,
  characterId: 'arcane-mage',
  skeletons: [],
  defeatedSkeletons: [],
  pendingSummonReplacementCardUid: null,
};
// 檢查卡牌是否合法 如若整組傳入之卡牌都合法就轉化成物件 賦予各自UID並洗牌(有套用到上面的洗牌演算法)
const buildDeck = (source: readonly string[]): CardInstance[] => {
  const invalidCardIds = [...new Set(source.filter((cardId) => !(cardId in CARDS)))];

  if (source.length === 0) {
    throw new Error('牌組不能是空的。');
  }

  if (invalidCardIds.length > 0) {
    throw new Error(`牌組包含不存在的卡牌：${invalidCardIds.join(', ')}`);
  }

  return shuffle(source.map((cardId) => ({ uid: makeUid('card'), cardId })));
};
// 建立敵人資料狀態(類似玩家開局狀態)
const buildEnemy = (defId: string): EnemyState => {
  const def = ENEMIES[defId];
  if (!def) {
    throw new Error(`找不到敵人資料：${defId}`);
  }

  if (def.pattern.length === 0) {
    throw new Error(`敵人 ${defId} 沒有任何行動模式。`);
  }

  const intent = def.pattern[0];
    // 敵人只有一張圖片就用那張 兩張以上就用隨機選取的演算法
  const images = def.images.length > 0 ? def.images : [def.image];
  const image = images[Math.floor(Math.random() * images.length)];

  return {
    uid: makeUid(defId.toLowerCase()),
    defId,
    name: def.name,
    image,
    deathImage: def.deathImage,
    hp: def.maxHp,
    maxHp: def.maxHp,
    block: 0,
    intentIndex: 0,
    intent,
    polymorphTurns: 0,
  };
};
// 計算卡牌套用臨時費用與雷電減費後的實際魔力消耗
const calculateCardCost = (
  player: { readonly nextLightningDiscount: number },
  card: CardInstance,
  def: CardDef,
) => {
  const baseCost = card.temporaryCost ?? def.cost;
  const lightningDiscount = def.element === 'lightning' ? player.nextLightningDiscount : 0;
  return Math.max(0, baseCost - lightningDiscount);
};

export const getCardCost = (
  state: { readonly player: { readonly nextLightningDiscount: number } },
  card: CardInstance,
) =>
  calculateCardCost(state.player, card, CARDS[card.cardId]);

export const cardNeedsHandTarget = (def: CardDef) =>
  def.effects.some((effect) => effect.type === 'dismantle' || effect.type === 'delay');

export const getReadySkeletons = (state: Pick<GameState, 'skeletons'>) =>
  state.skeletons.filter((skeleton) => skeleton.hp > 0 && !skeleton.hasAttacked);

export const canPlayCard = (state: GameState, card: CardInstance) => {
  const def = CARDS[card.cardId];
  if (state.phase !== 'playing' || state.player.mana < getCardCost(state, card)) return false;

  const hasLivingSkeleton = state.skeletons.some((skeleton) => skeleton.hp > 0);
  if (def.target === 'skeleton') return hasLivingSkeleton;
  return !hasLivingSkeleton || !def.effects.some((effect) => effect.type === 'summonSkeletonIfAlone');
};

const drawCards = (draft: GameState, amount: number, reshuffleDiscard = true) => {
  for (let drawn = 0; drawn < amount; drawn += 1) {
    if (draft.deck.length === 0) {
      if (!reshuffleDiscard || draft.discard.length === 0) return;
      draft.deck = shuffle(draft.discard);
      draft.discard = [];
    }

    const card = draft.deck.pop();
    if (!card) return;

    if (draft.hand.length >= HAND_LIMIT) {
      draft.discard.push(card);
    } else {
      draft.hand.push(card);
    }
  }
};

const takeBlockedDamage = (block: number, damage: number) => {
  const absorbed = Math.min(block, damage);
  return {
    block: block - absorbed,
    hpLoss: damage - absorbed,
  };
};

const damagePlayer = (draft: GameState, damage: number) => {
  const result = takeBlockedDamage(draft.player.block, damage);
  draft.player.block = result.block;
  draft.player.hp = Math.max(0, draft.player.hp - result.hpLoss);

  if (draft.player.hp === 0) {
    draft.phase = 'lost';
    draft.pendingSummonReplacementCardUid = null;
  }
};

const damageEnemy = (draft: GameState, enemy: EnemyState, rawDamage: number) => {
  const damage = rawDamage + draft.player.focus;
  const result = takeBlockedDamage(enemy.block, damage);
  enemy.block = result.block;
  enemy.hp = Math.max(0, enemy.hp - result.hpLoss);
};

const summonSkeleton = (draft: GameState) => {
  const slot = SKELETON_SLOTS.find((candidate) => !draft.skeletons.some((skeleton) => skeleton.slot === candidate));
  if (slot === undefined) return;

  const contractBonus = draft.lastSkeletonSummonTurn === draft.turn ? 0 : (draft.player.skeletonContractBonus ?? 0);
  const hp = SKELETON_MAX_HP + contractBonus;
  draft.lastSkeletonSummonTurn = draft.turn;
  draft.defeatedSkeletons = draft.defeatedSkeletons.filter((skeleton) => skeleton.slot !== slot);
  draft.skeletons.push({
    uid: makeUid('skeleton'),
    slot,
    hp,
    maxHp: hp,
    remainingTurns: SKELETON_LIFETIME,
    hasAttacked: false,
  });
};

const defeatSkeleton = (draft: GameState, skeleton: SkeletonState, cause: DefeatedSkeletonState['cause']) => {
  const { uid, slot } = skeleton;
  draft.skeletons = draft.skeletons.filter((unit) => unit.uid !== uid);
  draft.defeatedSkeletons.push({ uid, slot, cause });
  if (draft.skeletonGuardUid === uid) delete draft.skeletonGuardUid;
};

const damageSkeleton = (draft: GameState, skeleton: SkeletonState, damage: number) => {
  if (damage <= 0) return;

  skeleton.hp = Math.max(0, skeleton.hp - damage);
  if (skeleton.hp > 0) {
    skeleton.hitCount = (skeleton.hitCount ?? 0) + 1;
  } else {
    defeatSkeleton(draft, skeleton, 'attack');
  }
};

const attackWithSkeleton = (draft: GameState, skeleton: SkeletonState, enemy: EnemyState, bonus = 0) => {
  skeleton.hasAttacked = true;
  if (enemy.hp > 0) {
    damageEnemy(draft, enemy, SKELETON_DAMAGE + (draft.player.skeletonDamageBonus ?? 0) + bonus);
  }
};

export const getEnemyIntent = (enemy: EnemyState): Intent => {
  if (enemy.intent.type !== 'attack' || !enemy.attackReduction) return enemy.intent;
  return { type: 'attack', amount: Math.max(0, enemy.intent.amount - enemy.attackReduction) };
};

const nextIntent = (enemy: EnemyState): Intent => {
  const def = ENEMIES[enemy.defId];
  enemy.intentIndex = (enemy.intentIndex + 1) % def.pattern.length;
  return def.pattern[enemy.intentIndex];
};

const checkBattleEnd = (draft: GameState) => {
  if (draft.enemies.every((enemy) => enemy.hp <= 0)) {
    draft.phase = 'won';
    draft.selectedCardUid = null;
    draft.pendingSummonReplacementCardUid = null;
  }
};

interface CardPlayContext {
  previousElement: CardElement | null;
  isFirstElement: boolean;
  distinctElementCount: number;
  isResonant: boolean;
}

const registerElementCast = (draft: GameState, def: CardDef): CardPlayContext => {
  const previousElement = draft.player.previousElement;
  const isResonanceElement = RESONANCE_ELEMENTS.includes(def.element);
  const turnElementMarks = draft.player.turnElementMarks ?? [];
  const isFirstElement = isResonanceElement && !turnElementMarks.includes(def.element);
  const isNewElementMark = isResonanceElement && !draft.player.elementMarks.includes(def.element);

  if (isFirstElement) {
    draft.player.turnElementMarks = [...turnElementMarks, def.element];
  }

  if (isNewElementMark) {
    draft.player.elementMarks.push(def.element);
    if (draft.player.prismaticEcho > 0) {
      draft.player.block += draft.player.prismaticEcho;
    }
  }

  const isResonant = RESONANCE_ELEMENTS.every((element) =>
    draft.player.elementMarks.includes(element)
  );
  if (isNewElementMark && isResonant && draft.player.prismaticEcho > 0) {
    drawCards(draft, 1);
  }
  if (isNewElementMark && isResonant) {
    draft.player.resonanceAttackBonusReady = true;
  }

  draft.player.previousElement = def.element;
  return {
    previousElement,
    isFirstElement,
    distinctElementCount: draft.player.elementMarks.length,
    isResonant,
  };
};

const playCard = (
  draft: GameState,
  cardUid: string,
  { enemyUid, targetCardUid, skeletonUid, animateMarch }: {
    enemyUid?: string;
    targetCardUid?: string;
    skeletonUid?: string;
    animateMarch?: boolean;
  } = {},
) => {
  if (draft.phase !== 'playing') return;

  const handIndex = draft.hand.findIndex((card) => card.uid === cardUid);
  if (handIndex < 0) return;

  const card = draft.hand[handIndex];
  if (!canPlayCard(draft, card)) return;

  const def = CARDS[card.cardId];
  if (skeletonUid !== undefined && def.target !== 'skeleton') return;
  const targetEnemy = enemyUid ? draft.enemies.find((enemy) => enemy.uid === enemyUid && enemy.hp > 0) : undefined;
  const targetCard = targetCardUid
    ? draft.hand.find((item) => item.uid === targetCardUid && item.uid !== cardUid)
    : undefined;
  const cost = calculateCardCost(draft.player, card, def);
  const targetSkeleton = draft.skeletons.find((skeleton) => skeleton.uid === skeletonUid && skeleton.hp > 0);

  if (def.target === 'enemy' && !targetEnemy) {
    draft.selectedCardUid = card.uid;
    return;
  }

  if (cardNeedsHandTarget(def) && !targetCard) {
    draft.selectedCardUid = card.uid;
    return;
  }

  if (def.target === 'skeleton' && !targetSkeleton) {
    draft.selectedCardUid = card.uid;
    return;
  }

  const hasSkeletonSummon = def.effects.some((effect) =>
    effect.type === 'summonSkeleton' || effect.type === 'summonSkeletonPair'
  );
  if (hasSkeletonSummon && draft.skeletons.length >= SKELETON_LIMIT) {
    draft.pendingSummonReplacementCardUid = card.uid;
    draft.selectedCardUid = null;
    return;
  }

  draft.hand.splice(handIndex, 1);
  draft.player.mana -= cost;
  if (def.element === 'lightning' && draft.player.nextLightningDiscount > 0) {
    draft.player.nextLightningDiscount = 0;
  }
  draft.selectedCardUid = null;
  const exhaustSelf = def.effects.some((effect) => effect.type === 'exhaustSelf');

  const useResonanceAttackBonus =
    def.kind === 'attack' && draft.player.resonanceAttackBonusReady;
  const context = registerElementCast(draft, def);
  applyCardEffects(
    draft,
    card,
    def,
    context,
    { targetEnemy, targetCardUid, targetSkeleton, useResonanceAttackBonus, animateMarch },
  );

  // The played card cannot be drawn by its own effects. It only enters the
  // discard pile after all effects have finished resolving.
  if (def.kind !== 'power' && !exhaustSelf) {
    const discardedCard = { ...card };
    delete discardedCard.temporaryCost;
    delete discardedCard.effectMultiplier;
    draft.discard.push(discardedCard);
  }
  checkBattleEnd(draft);
};

const getEnhancedEffectAmount = (
  card: CardInstance,
  effect: CardDef['effects'][number],
) => {
  const multiplier = card.effectMultiplier ?? 1;
  return SCALABLE_EFFECT_TYPES.has(effect.type)
    ? Math.ceil(effect.amount * multiplier)
    : effect.amount;
};

const applyCardEffects = (
  draft: GameState,
  card: CardInstance,
  def: CardDef,
  context: CardPlayContext,
  { targetEnemy, targetCardUid, targetSkeleton, useResonanceAttackBonus, animateMarch }: {
    targetEnemy?: EnemyState;
    targetCardUid?: string;
    targetSkeleton?: SkeletonState;
    useResonanceAttackBonus: boolean;
    animateMarch?: boolean;
  },
) => {
  let resonanceAttackBonusAvailable = useResonanceAttackBonus;
  const addResonanceAttackBonus = (amount: number) => {
    if (!resonanceAttackBonusAvailable) return amount;

    resonanceAttackBonusAvailable = false;
    draft.player.resonanceAttackBonusReady = false;
    return amount + RESONANCE_ATTACK_BONUS;
  };

  for (const effect of def.effects) {
    const amount = getEnhancedEffectAmount(card, effect);

    switch (effect.type) {
      case 'damage':
      case 'damageAllEnemies':
      case 'damageWithSkeletons': {
        const skeletonBonus = effect.type === 'damageWithSkeletons'
          ? draft.skeletons.filter((skeleton) => skeleton.hp > 0).length
          : 0;
        const damage = addResonanceAttackBonus(amount + skeletonBonus);
        if (def.target === 'allEnemies' || effect.type === 'damageAllEnemies') {
          draft.enemies.filter((enemy) => enemy.hp > 0).forEach((enemy) => damageEnemy(draft, enemy, damage));
        } else if (targetEnemy) {
          damageEnemy(draft, targetEnemy, damage);
        }
        break;
      }
      case 'block':
        draft.player.block += amount;
        break;
      case 'draw':
        drawCards(draft, amount);
        break;
      case 'drawFromDeck':
        drawCards(draft, amount, false);
        break;
      case 'mana':
        draft.player.mana += amount;
        break;
      case 'selfDamage':
        damagePlayer(draft, amount);
        break;
      case 'focus':
        draft.player.focus += amount;
        break;
      case 'drawIfFirstElement':
        if (context.isFirstElement) drawCards(draft, amount);
        break;
      case 'discountLightningIfPreviousFire':
        if (context.previousElement === 'fire') {
          draft.player.nextLightningDiscount = Math.max(
            draft.player.nextLightningDiscount,
            amount,
          );
        }
        break;
      case 'damageIfPreviousFrost':
        if (context.previousElement === 'frost' && targetEnemy) {
          damageEnemy(draft, targetEnemy, addResonanceAttackBonus(amount));
        }
        break;
      case 'prismaticEcho':
        draft.player.prismaticEcho += amount;
        break;
      case 'dismantle': {
        if (targetCardUid) {
          const targetIndex = draft.hand.findIndex((item) => item.uid === targetCardUid);
          if (targetIndex >= 0) {
            const [consumedCard] = draft.hand.splice(targetIndex, 1);
            const consumedDef = CARDS[consumedCard.cardId];
            draft.player.mana += Math.min(
              amount,
              calculateCardCost(draft.player, consumedCard, consumedDef),
            );
          }
        }
        break;
      }
      case 'delay': {
        if (targetCardUid) {
          const targetIndex = draft.hand.findIndex((item) => item.uid === targetCardUid);
          if (targetIndex >= 0) {
            const [delayedCard] = draft.hand.splice(targetIndex, 1);
            const enhancedCard = {
              ...delayedCard,
              effectMultiplier: Math.max(delayedCard.effectMultiplier ?? 1, 1.5),
            };
            delete enhancedCard.temporaryCost;
            draft.delayed.push(enhancedCard);
          }
        }
        break;
      }
      case 'spendManaBlock':
        draft.player.block += draft.player.mana * amount;
        draft.player.mana = 0;
        break;
      case 'damagePerElement':
        if (targetEnemy) {
          damageEnemy(
            draft,
            targetEnemy,
            addResonanceAttackBonus(amount * context.distinctElementCount),
          );
        }
        break;
      case 'resonanceRefund':
        if (context.isResonant) draft.player.mana += amount;
        break;
      case 'clearElementMarks':
        draft.player.elementMarks = [];
        draft.player.resonanceAttackBonusReady = false;
        break;
      case 'polymorph':
        if (targetEnemy) {
          targetEnemy.polymorphTurns = Math.max(targetEnemy.polymorphTurns, amount);
        }
        break;
      case 'exhaustSelf':
        break;
      case 'summonSkeleton':
      case 'summonSkeletonIfAlone':
        summonSkeleton(draft);
        break;
      case 'summonSkeletonPair': {
        const summonCount = Math.min(amount, SKELETON_LIMIT - draft.skeletons.length);
        for (let index = 0; index < summonCount; index += 1) {
          summonSkeleton(draft);
        }
        break;
      }
      case 'skeletonDamageBonus':
        draft.player.skeletonDamageBonus =
          (draft.player.skeletonDamageBonus ?? 0) + amount;
        break;
      case 'stripBlock':
        if (targetEnemy) targetEnemy.block = Math.max(0, targetEnemy.block - amount);
        break;
      case 'healOnKill':
        if (targetEnemy?.hp === 0) {
          draft.player.hp = Math.min(draft.player.maxHp, draft.player.hp + amount);
        }
        break;
      case 'sacrificeSkeleton':
        if (targetSkeleton) defeatSkeleton(draft, targetSkeleton, 'sacrifice');
        break;
      case 'healSkeleton':
        if (targetSkeleton) targetSkeleton.hp = Math.min(targetSkeleton.maxHp, targetSkeleton.hp + amount);
        break;
      case 'extendSkeleton':
        if (targetSkeleton) {
          targetSkeleton.remainingTurns = Math.min(SKELETON_LIFETIME, targetSkeleton.remainingTurns + amount);
        }
        break;
      case 'blockPerSkeleton':
        draft.player.block += amount * draft.skeletons.filter((skeleton) => skeleton.hp > 0).length;
        break;
      case 'guardWithSkeleton':
        if (targetSkeleton) draft.skeletonGuardUid = targetSkeleton.uid;
        break;
      case 'sealAttack':
        if (targetEnemy) targetEnemy.attackReduction = Math.max(targetEnemy.attackReduction ?? 0, amount);
        break;
      case 'skeletonContract':
        draft.player.skeletonContractBonus = Math.max(draft.player.skeletonContractBonus ?? 0, amount);
        break;
      case 'skeletonMarch': {
        if (!targetEnemy) break;
        const attackers = getReadySkeletons(draft);
        if (animateMarch && attackers.length > 0) {
          draft.pendingSkeletonMarch = {
            enemyUid: targetEnemy.uid,
            skeletonUids: attackers.map(({ uid }) => uid),
            bonus: amount,
            landed: false,
          };
        } else {
          attackers.forEach((skeleton) => attackWithSkeleton(draft, skeleton, targetEnemy, amount));
        }
        break;
      }
      default:
        assertNever(effect);
    }
  }
};

const returnDelayedCards = (draft: GameState) => {
  const returning = draft.delayed;
  draft.delayed = [];

  for (const card of returning) {
    if (draft.hand.length >= HAND_LIMIT) {
      const discardedCard = { ...card };
      delete discardedCard.temporaryCost;
      delete discardedCard.effectMultiplier;
      draft.discard.push(discardedCard);
    } else {
      draft.hand.push({ ...card, temporaryCost: 0 });
    }
  }
};

const chooseEnemyAttackTarget = (draft: GameState, targetIndex?: number) => {
  if (draft.characterId !== 'necromancer') return null;

  const livingSkeletons = draft.skeletons.filter((skeleton) => skeleton.hp > 0);
  const guard = livingSkeletons.find((skeleton) => skeleton.uid === draft.skeletonGuardUid);
  const targets = [...livingSkeletons, null];
  const target = guard ?? targets[targetIndex !== undefined
    ? Math.min(Math.max(0, targetIndex), targets.length - 1)
    : Math.floor(Math.random() * targets.length)];
  return target?.uid ?? null;
};

const resolveEnemyAttack = (draft: GameState, attack: PendingEnemyAttack) => {
  const enemy = draft.enemies[attack.enemyIndex];
  delete enemy.attackReduction;
  delete draft.skeletonGuardUid;
  if (attack.skeletonUid === null) {
    damagePlayer(draft, attack.damage);
  } else {
    const skeleton = draft.skeletons.find((unit) => unit.uid === attack.skeletonUid);
    if (skeleton) damageSkeleton(draft, skeleton, attack.damage);
  }
  enemy.intent = nextIntent(enemy);
  attack.landed = true;
};

const runEnemyTurn = (draft: GameState, startIndex: number, animate: boolean, targetIndex?: number) => {
  for (let index = startIndex; index < draft.enemies.length && draft.phase === 'playing'; index += 1) {
    const enemy = draft.enemies[index];
    if (enemy.hp <= 0) continue;

    enemy.block = 0;
    if (enemy.polymorphTurns > 0) {
      enemy.polymorphTurns -= 1;
      continue;
    }

    const intent = getEnemyIntent(enemy);
    if (intent.type === 'attack') {
      const attack: PendingEnemyAttack = {
        enemyIndex: index,
        enemyUid: enemy.uid,
        skeletonUid: chooseEnemyAttackTarget(draft, targetIndex),
        damage: intent.amount,
        landed: false,
      };
      if (animate) {
        draft.pendingEnemyAttack = attack;
        return;
      }
      resolveEnemyAttack(draft, attack);
    } else {
      enemy.block += intent.amount;
      enemy.intent = nextIntent(enemy);
    }
  }

  delete draft.skeletonGuardUid;
  if (draft.phase !== 'playing') return;

  if (draft.characterId === 'necromancer') {
    draft.skeletons = draft.skeletons
      .filter((skeleton) => skeleton.hp > 0)
      .map((skeleton) => ({
        ...skeleton,
        remainingTurns: skeleton.remainingTurns - 1,
        hasAttacked: false,
      }))
      .filter((skeleton) => skeleton.remainingTurns > 0);
    draft.player.skeletonDamageBonus = 0;
  }

  draft.player.block = 0;
  draft.turn += 1;
  draft.player.maxMana =
    draft.characterId === 'necromancer'
      ? CHARACTERS.necromancer.initialMana
      : Math.min(7, draft.player.maxMana + 1);
  draft.player.mana = draft.player.maxMana;
  draft.player.previousElement = null;
  draft.player.turnElementMarks = [];
  returnDelayedCards(draft);
  drawCards(draft, 2);
};

export const gameReducer = produce((draft: GameState, action: GameAction) => {
  if (action.type === 'returnToMenu') {
    return initialGameState;
  }

  if (action.type === 'start') {
    const encounter = ENCOUNTERS.find((item) => item.id === action.encounterId);
    if (!encounter) {
      throw new Error(`找不到關卡資料：${action.encounterId}`);
    }
    draft.phase = 'playing';
    draft.encounterId = encounter.id;
    draft.turn = 1;
    draft.characterId = resolveCharacterId(action.characterId);
    draft.player = freshPlayer(draft.characterId, action.playerHp);
    draft.enemies = encounter.enemyIds.map(buildEnemy);
    draft.deck = buildDeck(action.deckCardIds ?? CHARACTERS[draft.characterId].starterDeck);
    draft.hand = [];
    draft.discard = [];
    draft.delayed = [];
    draft.selectedCardUid = null;
    draft.skeletons = [];
    draft.defeatedSkeletons = [];
    draft.pendingSummonReplacementCardUid = null;
    delete draft.skeletonGuardUid;
    delete draft.lastSkeletonSummonTurn;
    delete draft.pendingEnemyAttack;
    delete draft.pendingSkeletonMarch;
    drawCards(draft, STARTING_HAND);
    return;
  }

  if (action.type === 'clearSkeletonDefeat') {
    draft.defeatedSkeletons = draft.defeatedSkeletons.filter((unit) => unit.uid !== action.skeletonUid);
    return;
  }

  if (action.type === 'enemyAttackLanded' || action.type === 'finishEnemyAttack') {
    const attack = draft.pendingEnemyAttack;
    if (!attack || attack.enemyUid !== action.enemyUid || draft.turn !== action.turn) return;

    if (action.type === 'enemyAttackLanded' && !attack.landed) resolveEnemyAttack(draft, attack);
    if (action.type === 'finishEnemyAttack' && attack.landed) {
      delete draft.pendingEnemyAttack;
      runEnemyTurn(draft, attack.enemyIndex + 1, true);
    }
    return;
  }

  if (action.type === 'skeletonMarchLanded' || action.type === 'finishSkeletonMarchStrike') {
    const march = draft.pendingSkeletonMarch;
    if (!march || march.enemyUid !== action.enemyUid || march.skeletonUids[0] !== action.skeletonUid) return;
    const enemy = draft.enemies.find(({ uid }) => uid === march.enemyUid);
    if (!enemy) return;

    if (action.type === 'skeletonMarchLanded' && !march.landed) {
      const skeleton = draft.skeletons.find(({ uid }) => uid === action.skeletonUid);
      if (skeleton) attackWithSkeleton(draft, skeleton, enemy, march.bonus);
      march.landed = true;
    }
    if (action.type === 'finishSkeletonMarchStrike' && march.landed) {
      march.skeletonUids.shift();
      if (enemy.hp > 0 && march.skeletonUids.length > 0) {
        march.landed = false;
        return;
      }
      // An early kill still spends every skeleton attack reserved by the card.
      draft.skeletons.forEach((skeleton) => {
        if (march.skeletonUids.includes(skeleton.uid)) skeleton.hasAttacked = true;
      });
      delete draft.pendingSkeletonMarch;
      checkBattleEnd(draft);
    }
    return;
  }

  if (draft.phase !== 'playing' || draft.pendingEnemyAttack || draft.pendingSkeletonMarch) return;

  if (action.type === 'selectCard') {
    const card = draft.hand.find((item) => item.uid === action.cardUid);
    if (!card) return;

    if (!canPlayCard(draft, card)) return;

    draft.selectedCardUid = action.cardUid;
  }

  if (action.type === 'playCard') {
    playCard(draft, action.cardUid);
  }

  if (action.type === 'cancelSelection') {
    draft.selectedCardUid = null;
  }

  if (action.type === 'playSelectedOnEnemy') {
    if (!draft.selectedCardUid) return;
    playCard(draft, draft.selectedCardUid, { enemyUid: action.enemyUid });
  }

  if (action.type === 'playSelectedOnCard') {
    if (!draft.selectedCardUid) return;
    playCard(draft, draft.selectedCardUid, { targetCardUid: action.targetCardUid });
  }

  if (action.type === 'playSelectedOnSkeleton') {
    if (!draft.selectedCardUid) return;
    playCard(draft, draft.selectedCardUid, { skeletonUid: action.skeletonUid });
  }

  if (action.type === 'playCardOnEnemy') {
    playCard(draft, action.cardUid, { enemyUid: action.enemyUid, animateMarch: action.animateMarch });
  }

  if (action.type === 'playCardOnSkeleton') {
    playCard(draft, action.cardUid, { skeletonUid: action.skeletonUid });
  }

  if (action.type === 'attackWithSkeleton') {
    if (draft.characterId !== 'necromancer') return;
    const skeleton = draft.skeletons.find((item) =>
      item.uid === action.skeletonUid && item.hp > 0
    );
    const enemy = draft.enemies.find((item) =>
      item.uid === action.enemyUid && item.hp > 0
    );
    if (!skeleton || !enemy || skeleton.hasAttacked) return;
    attackWithSkeleton(draft, skeleton, enemy);
    checkBattleEnd(draft);
  }

  if (action.type === 'confirmSkeletonReplacement') {
    const cardUid = draft.pendingSummonReplacementCardUid;
    if (!cardUid) return;
    if (draft.skeletons.length < SKELETON_LIMIT) {
      draft.pendingSummonReplacementCardUid = null;
      return;
    }
    const cardIndex = draft.hand.findIndex((item) => item.uid === cardUid);
    const card = cardIndex >= 0 ? draft.hand[cardIndex] : undefined;
    if (!card) {
      draft.pendingSummonReplacementCardUid = null;
      return;
    }
    const def = CARDS[card.cardId];
    const cost = calculateCardCost(draft.player, card, def);
    if (draft.player.mana < cost) return;
    const skeletonIndex = draft.skeletons.findIndex((item) => item.uid === action.skeletonUid);
    if (skeletonIndex < 0) return;

    draft.hand.splice(cardIndex, 1);
    draft.player.mana -= cost;
    draft.discard.push(card);
    draft.skeletons.splice(skeletonIndex, 1);
    draft.enemies
      .filter((enemy) => enemy.hp > 0)
      .forEach((enemy) => damageEnemy(draft, enemy, 3));
    summonSkeleton(draft);
    draft.pendingSummonReplacementCardUid = null;
    checkBattleEnd(draft);
  }

  if (action.type === 'cancelSkeletonReplacement') {
    draft.pendingSummonReplacementCardUid = null;
  }

  if (action.type === 'endTurn' || action.type === 'beginEnemyTurn') {
    draft.selectedCardUid = null;
    draft.pendingSummonReplacementCardUid = null;
    runEnemyTurn(draft, 0, action.type === 'beginEnemyTurn', action.type === 'endTurn' ? action.targetIndex : undefined);
  }
});
