import { produce } from 'immer';
import { CARDS, ENCOUNTERS, ENEMIES, STARTER_DECK } from '../data';
import type {
  CardDef,
  CardElement,
  CardEffect,
  CardInstance,
  EnemyState,
  GameState,
  Intent,
} from '../types';

type GameAction =
  | { type: 'start'; encounterId: string; playerHp?: number; deckCardIds?: string[] }
  | { type: 'selectCard'; cardUid: string }
  | { type: 'playCard'; cardUid: string }
  | { type: 'cancelSelection' }
  | { type: 'playSelectedOnEnemy'; enemyUid: string }
  | { type: 'playSelectedOnCard'; targetCardUid: string }
  | { type: 'playCardOnEnemy'; cardUid: string; enemyUid: string }
  | { type: 'endTurn' }
  | { type: 'returnToMenu' };

const HAND_LIMIT = 8;
const STARTING_HAND = 5;
const RESONANCE_ELEMENTS: CardElement[] = ['fire', 'frost', 'lightning'];
const RESONANCE_ATTACK_BONUS = 10;
const SCALABLE_EFFECT_TYPES: ReadonlySet<CardEffect['type']> = new Set([
  'damage',
  'block',
  'damageIfPreviousFrost',
  'damagePerElement',
]);

const assertNever = (value: never): never => {
  throw new Error(`未處理的卡牌效果：${JSON.stringify(value)}`);
};

let uidSequence = 0;

const makeUid = (prefix: string) => {
  uidSequence += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidSequence.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
};

const shuffle = <T,>(items: T[]) => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
};

const freshPlayer = (hp = 64) => ({
  hp: Math.max(1, Math.min(64, hp)),
  maxHp: 64,
  block: 0,
  mana: 3,
  maxMana: 3,
  focus: 0,
  previousElement: null,
  elementMarks: [],
  turnElementMarks: [],
  resonanceAttackBonusReady: false,
  nextLightningDiscount: 0,
  prismaticEcho: 0,
});

export const initialGameState: GameState = {
  phase: 'menu',
  encounterId: null,
  turn: 1,
  player: freshPlayer(),
  enemies: [],
  deck: [],
  hand: [],
  discard: [],
  delayed: [],
  selectedCardUid: null,
};

const buildDeck = (cardIds?: readonly string[]): CardInstance[] => {
  const source = cardIds ?? STARTER_DECK;
  const invalidCardIds = [...new Set(source.filter((cardId) => !(cardId in CARDS)))];

  if (source.length === 0) {
    throw new Error('牌組不能是空的。');
  }

  if (invalidCardIds.length > 0) {
    throw new Error(`牌組包含不存在的卡牌：${invalidCardIds.join(', ')}`);
  }

  return shuffle(source.map((cardId) => ({ uid: makeUid('card'), cardId })));
};

const buildEnemy = (defId: string): EnemyState => {
  const def = ENEMIES[defId];
  if (!def) {
    throw new Error(`找不到敵人資料：${defId}`);
  }

  if (def.pattern.length === 0) {
    throw new Error(`敵人 ${defId} 沒有任何行動模式。`);
  }

  const intent = def.pattern[0];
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

const drawCards = (draft: GameState, amount: number) => {
  for (let drawn = 0; drawn < amount; drawn += 1) {
    if (draft.deck.length === 0) {
      if (draft.discard.length === 0) return;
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
  }
};

const damageEnemy = (draft: GameState, enemy: EnemyState, rawDamage: number) => {
  const damage = rawDamage + draft.player.focus;
  const result = takeBlockedDamage(enemy.block, damage);
  enemy.block = result.block;
  enemy.hp = Math.max(0, enemy.hp - result.hpLoss);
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
  enemyUid?: string,
  targetCardUid?: string,
) => {
  if (draft.phase !== 'playing') return;

  const handIndex = draft.hand.findIndex((card) => card.uid === cardUid);
  if (handIndex < 0) return;

  const card = draft.hand[handIndex];
  const def = CARDS[card.cardId];
  const targetEnemy = enemyUid ? draft.enemies.find((enemy) => enemy.uid === enemyUid && enemy.hp > 0) : undefined;
  const targetCard = targetCardUid
    ? draft.hand.find((item) => item.uid === targetCardUid && item.uid !== cardUid)
    : undefined;
  const cost = calculateCardCost(draft.player, card, def);

  if (draft.player.mana < cost) {
    return;
  }

  if (def.target === 'enemy' && !targetEnemy) {
    draft.selectedCardUid = card.uid;
    return;
  }

  if (cardNeedsHandTarget(def) && !targetCard) {
    draft.selectedCardUid = card.uid;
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
    targetEnemy,
    targetCardUid,
    useResonanceAttackBonus,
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
  targetEnemy?: EnemyState,
  targetCardUid?: string,
  useResonanceAttackBonus = false,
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
      case 'damage': {
        const damage = addResonanceAttackBonus(amount);
        if (def.target === 'allEnemies') {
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

const runEnemyTurn = (draft: GameState) => {
  draft.selectedCardUid = null;

  for (const enemy of draft.enemies) {
    if (enemy.hp <= 0 || draft.phase !== 'playing') continue;

    enemy.block = 0;
    if (enemy.polymorphTurns > 0) {
      enemy.polymorphTurns -= 1;
      continue;
    }

    if (enemy.intent.type === 'attack') {
      damagePlayer(draft, enemy.intent.amount);
    }

    if (enemy.intent.type === 'block') {
      enemy.block += enemy.intent.amount;
    }

    enemy.intent = nextIntent(enemy);
  }

  if (draft.phase !== 'playing') return;

  draft.player.block = 0;
  draft.turn += 1;
  draft.player.maxMana = Math.min(7, draft.player.maxMana + 1);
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
    draft.player = freshPlayer(action.playerHp);
    draft.enemies = encounter.enemyIds.map(buildEnemy);
    draft.deck = buildDeck(action.deckCardIds);
    draft.hand = [];
    draft.discard = [];
    draft.delayed = [];
    draft.selectedCardUid = null;
    drawCards(draft, STARTING_HAND);
    return;
  }

  if (draft.phase !== 'playing') return;

  if (action.type === 'selectCard') {
    const card = draft.hand.find((item) => item.uid === action.cardUid);
    if (!card) return;

    if (draft.player.mana < calculateCardCost(draft.player, card, CARDS[card.cardId])) {
      return;
    }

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
    playCard(draft, draft.selectedCardUid, action.enemyUid);
  }

  if (action.type === 'playSelectedOnCard') {
    if (!draft.selectedCardUid) return;
    playCard(draft, draft.selectedCardUid, undefined, action.targetCardUid);
  }

  if (action.type === 'playCardOnEnemy') {
    playCard(draft, action.cardUid, action.enemyUid);
  }

  if (action.type === 'endTurn') {
    runEnemyTurn(draft);
  }
});
