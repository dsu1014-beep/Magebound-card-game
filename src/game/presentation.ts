export type SpellVisual = 'fire' | 'frost' | 'lightning' | 'arcane';

export const SPELL_GIF_SOURCES: Record<SpellVisual, string | null> = {
  fire: '/spell-gif/fire-impact-v1.gif',
  frost: '/spell-gif/frost-impact-v1.gif',
  lightning: '/spell-gif/lightning-impact-v1.gif',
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

const CARD_SOUND_SLOTS: Record<string, SoundSlot> = {
  C_001: 'spellFire',
  C_002: 'spellFrost',
  C_003: 'spellStone',
  C_004: 'spellLightning',
  C_005: 'spellArcane',
  C_006: 'spellArcane',
  C_007: 'spellFire',
  C_008: 'spellArcane',
  C_009: 'spellFrost',
  C_010: 'spellFire',
  C_011: 'spellFire',
  C_012: 'spellFrost',
  C_013: 'spellLightning',
  C_014: 'spellArcane',
  C_015: 'spellArcane',
  C_016: 'spellArcane',
  C_017: 'spellArcane',
  C_018: 'spellArcane',
  C_019: 'spellArcane',
};

const CARD_VISUALS: Record<string, SpellVisual> = {
  C_001: 'fire',
  C_004: 'lightning',
  C_007: 'fire',
  C_009: 'frost',
  C_010: 'fire',
  C_011: 'fire',
  C_012: 'frost',
  C_013: 'lightning',
  C_018: 'arcane',
  C_019: 'arcane',
};

export const getCardVisual = (cardId: string): SpellVisual =>
  CARD_VISUALS[cardId] ?? 'arcane';

export const getSpellGif = (visual: SpellVisual) => SPELL_GIF_SOURCES[visual];

export const getCardSoundSlot = (cardId: string): SoundSlot =>
  CARD_SOUND_SLOTS[cardId] ?? 'spellArcane';

export const playSound = (slot: SoundSlot, volume = 0.72) => {
  const source = SOUND_SOURCES[slot];
  if (!source || typeof Audio === 'undefined') return;

  const audio = new Audio(source);
  audio.volume = volume;
  void audio.play().catch(() => undefined);
};

export const playCardSound = (cardId: string) => {
  playSound(getCardSoundSlot(cardId));
};
