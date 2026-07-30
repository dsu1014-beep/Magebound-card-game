import { describe, expect, it } from 'vitest';
import {
  SOUND_SOURCES,
  SPELL_GIF_SOURCES,
  getCardSoundSlot,
  getCardVisual,
  getSpellGif,
} from './presentation';

describe('戰鬥演出設定', () => {
  it('火焰、冰霜與閃電卡牌使用對應演出', () => {
    expect(getCardVisual('C_001')).toBe('fire');
    expect(getCardVisual('C_009')).toBe('frost');
    expect(getCardVisual('C_004')).toBe('lightning');
  });

  it('五種元素卡牌使用各自的法術音效', () => {
    expect(getCardSoundSlot('C_007')).toBe('spellFire');
    expect(SOUND_SOURCES.spellFire).toBe('/sfx/spell-fire.ogg');
    expect(SOUND_SOURCES.spellFrost).toBe('/sfx/spell-frost.ogg');
    expect(SOUND_SOURCES.spellLightning).toBe('/sfx/spell-lightning.ogg');
    expect(SOUND_SOURCES.spellStone).toBe('/sfx/spell-earth.ogg');
    expect(SOUND_SOURCES.spellArcane).toBe('/sfx/spell-arcane.ogg');
    expect(SOUND_SOURCES.playerHit).toBeNull();
  });

  it('火焰、冰霜與雷電使用各自的 GIF，秘法保留 CSS 演出', () => {
    expect(getSpellGif('fire')).toBe('/spell-gif/fire-impact-v1.gif');
    expect(getSpellGif('frost')).toBe('/spell-gif/frost-impact-v1.gif');
    expect(getSpellGif('lightning')).toBe('/spell-gif/lightning-impact-v1.gif');
    expect(SPELL_GIF_SOURCES.arcane).toBeNull();
  });
});
