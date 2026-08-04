import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARDS, ENEMIES } from '../data';

describe('card artwork', () => {
  it('每張卡牌都有獨立且存在的圖片', () => {
    const imagePaths = Object.values(CARDS).map((card) => card.image);

    expect(imagePaths).toHaveLength(19);
    expect(new Set(imagePaths).size).toBe(imagePaths.length);
    expect(imagePaths.every((imagePath) => imagePath.startsWith('/card-art/'))).toBe(true);
    expect(
      imagePaths.every((imagePath) =>
        existsSync(resolve(process.cwd(), 'public', imagePath.replace(/^\//, ''))),
      ),
    ).toBe(true);
  });

  it('哥布林與史萊姆王使用新的敵人圖片', () => {
    expect(ENEMIES.LITTLEGOBLIN.image).toBe('/forest-goblin-scout-v1.webp');
    expect(ENEMIES.LITTLEGOBLIN.deathImage).toBe('/forest-goblin-scout-defeated-v1.webp');
    expect(ENEMIES.SLIMEKING.image).toBe('/forest-slime-king-v1.webp');
    expect(
      [
        ENEMIES.LITTLEGOBLIN.image,
        ENEMIES.LITTLEGOBLIN.deathImage,
        ENEMIES.SLIMEKING.image,
      ].every((imagePath) =>
        imagePath !== null
        &&
        existsSync(resolve(process.cwd(), 'public', imagePath.replace(/^\//, ''))),
      ),
    ).toBe(true);
  });
});
