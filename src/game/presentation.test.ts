import { describe, expect, it } from 'vitest';
import {
  SOUND_SOURCES,
  SPELL_GIF_SOURCES,
  getCardSoundSlot,
  getCardVisual,
  getSpellGif,
  effectHasEnemyPresentation,
} from './presentation';

describe('戰鬥演出設定', () => {
  it('火焰、冰霜與閃電卡牌使用對應演出', () => {
    expect(getCardVisual('fire')).toBe('fire');
    expect(getCardVisual('frost')).toBe('frost');
    expect(getCardVisual('lightning')).toBe('lightning');
  });

  it('五種元素卡牌使用各自的法術音效', () => {
    expect(getCardSoundSlot('fire')).toBe('spellFire');
    expect(getCardSoundSlot('earth')).toBe('spellStone');
    expect(SOUND_SOURCES.spellFire).toBe('/sfx/spell-fire.ogg');
    expect(SOUND_SOURCES.spellFrost).toBe('/sfx/spell-frost.ogg');
    expect(SOUND_SOURCES.spellLightning).toBe('/sfx/spell-lightning.ogg');
    expect(SOUND_SOURCES.spellStone).toBe('/sfx/spell-earth.ogg');
    expect(SOUND_SOURCES.spellArcane).toBe('/sfx/spell-arcane.ogg');
    expect(SOUND_SOURCES.playerHit).toBeNull();
  });

  it('卡牌可覆蓋元素預設音效，未指定或無效設定時仍使用預設', () => {
    expect(getCardSoundSlot('fire', 'spellArcane')).toBe('spellArcane');
    expect(getCardSoundSlot('fire', null)).toBe('spellFire');
    expect(getCardSoundSlot('fire', 'missing-slot')).toBe('spellFire');
  });

  it('火焰、冰霜與雷電使用各自的 GIF，秘法保留 CSS 演出', () => {
    expect(getSpellGif('fire')).toBe('/spell-gif/fire-impact-v1.gif');
    expect(getSpellGif('frost')).toBe('/spell-gif/frost-impact-v1.gif');
    expect(getSpellGif('lightning')).toBe('/spell-gif/lightning-impact-v1.gif');
    expect(SPELL_GIF_SOURCES.arcane).toBeNull();
    expect(SPELL_GIF_SOURCES.earth).toBeNull();
  });

  it('只有會作用在敵人身上的效果才播放敵人命中特效', () => {
    expect(effectHasEnemyPresentation({ type: 'damage', amount: 6 })).toBe(true);
    expect(effectHasEnemyPresentation({ type: 'polymorph', amount: 1 })).toBe(true);
    expect(effectHasEnemyPresentation({ type: 'block', amount: 7 })).toBe(false);
    expect(effectHasEnemyPresentation({ type: 'draw', amount: 2 })).toBe(false);
  });
});
