import type { CardEffect, CardElement } from '../types';

export type SpellVisual = CardElement;

export const SPELL_GIF_SOURCES: Record<SpellVisual, string | null> = {
  fire: '/spell-gif/fire-impact-v1.gif',
  frost: '/spell-gif/frost-impact-v1.gif',
  lightning: '/spell-gif/lightning-impact-v1.gif',
  earth: null,
  arcane: null,
};

export type SoundSlot =
  | 'spellFire'
  | 'spellFrost'
  | 'spellLightning'
  | 'spellStone'
  | 'spellArcane'
  | 'playerHit'
  | 'enemyDefeat'
  | 'playerDefeat';

export const SOUND_SOURCES: Record<SoundSlot, string | null> = {
  spellFire: '/sfx/spell-fire.ogg',
  spellFrost: '/sfx/spell-frost.ogg',
  spellLightning: '/sfx/spell-lightning.ogg',
  spellStone: '/sfx/spell-earth.ogg',
  spellArcane: '/sfx/spell-arcane.ogg',
  playerHit: null,
  enemyDefeat: null,
  playerDefeat: null,
};

const SOUND_SLOT_BY_ELEMENT: Record<CardElement, SoundSlot> = {
  fire: 'spellFire',
  frost: 'spellFrost',
  lightning: 'spellLightning',
  earth: 'spellStone',
  arcane: 'spellArcane',
};

const assertNever = (value: never): never => {
  throw new Error(`未處理的卡牌效果：${JSON.stringify(value)}`);
};

export const effectHasEnemyPresentation = (effect: CardEffect): boolean => {
  switch (effect.type) {
    case 'damage':
    case 'damageIfPreviousFrost':
    case 'damagePerElement':
    case 'polymorph':
      return true;
    case 'block':
    case 'draw':
    case 'mana':
    case 'selfDamage':
    case 'focus':
    case 'drawIfFirstElement':
    case 'discountLightningIfPreviousFire':
    case 'prismaticEcho':
    case 'dismantle':
    case 'delay':
    case 'spendManaBlock':
    case 'resonanceRefund':
    case 'clearElementMarks':
    case 'exhaustSelf':
      return false;
    default:
      return assertNever(effect);
  }
};

export const getCardVisual = (element: CardElement): SpellVisual => element;

export const getSpellGif = (visual: SpellVisual) => SPELL_GIF_SOURCES[visual];

const isSoundSlot = (slot: string): slot is SoundSlot => slot in SOUND_SOURCES;

export const getCardSoundSlot = (
  element: CardElement,
  override?: string | null,
): SoundSlot => override && isSoundSlot(override)
  ? override
  : SOUND_SLOT_BY_ELEMENT[element];

export const playSound = (slot: SoundSlot, volume = 0.72) => {
  const source = SOUND_SOURCES[slot];
  if (!source || typeof Audio === 'undefined') return;

  const audio = new Audio(source);
  audio.volume = volume;
  void audio.play().catch(() => undefined);
};

export const playCardSound = (element: CardElement, override?: string | null) => {
  playSound(getCardSoundSlot(element, override));
};
