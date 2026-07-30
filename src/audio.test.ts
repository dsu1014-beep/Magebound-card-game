import { describe, expect, it } from 'vitest';
import {
  MUSIC_ENABLED_STORAGE_KEY,
  interpolateAudioVolume,
  loadMusicEnabled,
  parseStoredMusicEnabled,
  saveMusicEnabled,
} from './audio';

describe('音樂淡入淡出', () => {
  it('動畫第一幀時間為負值時不會產生負音量', () => {
    expect(interpolateAudioVolume(0, 0.7, -12, 500)).toBe(0);
  });

  it('淡入過程保持在合法音量範圍', () => {
    expect(interpolateAudioVolume(0, 0.7, 250, 500)).toBeCloseTo(0.35);
    expect(interpolateAudioVolume(0, 0.7, 700, 500)).toBe(0.7);
  });

  it('淡出過程不會低於零', () => {
    expect(interpolateAudioVolume(0.7, 0, 250, 500)).toBeCloseTo(0.35);
    expect(interpolateAudioVolume(0.7, 0, 700, 500)).toBe(0);
  });

  it('零秒轉場會直接使用目標音量並限制上限', () => {
    expect(interpolateAudioVolume(0, 1.4, 0, 0)).toBe(1);
  });

  it('沒有設定時預設開啟，手動關閉後重新載入仍保持關閉', () => {
    const values = new Map<string, string>();
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => values.get(key) ?? null,
          setItem: (key: string, value: string) => values.set(key, value),
        },
      },
    });

    try {
      expect(loadMusicEnabled()).toBe(true);

      saveMusicEnabled(false);
      expect(values.get(MUSIC_ENABLED_STORAGE_KEY)).toBe('false');
      expect(loadMusicEnabled()).toBe(false);

      saveMusicEnabled(true);
      expect(loadMusicEnabled()).toBe(true);
    } finally {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }
    }
  });

  it('只把明確的 false 視為關閉，儲存被封鎖時維持安全預設', () => {
    expect(parseStoredMusicEnabled(null)).toBe(true);
    expect(parseStoredMusicEnabled('true')).toBe(true);
    expect(parseStoredMusicEnabled('false')).toBe(false);

    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: () => {
            throw new Error('blocked');
          },
          setItem: () => {
            throw new Error('blocked');
          },
        },
      },
    });

    try {
      expect(loadMusicEnabled()).toBe(true);
      expect(() => saveMusicEnabled(false)).not.toThrow();
    } finally {
      if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
      } else {
        Reflect.deleteProperty(globalThis, 'window');
      }
    }
  });
});
