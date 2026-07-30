export const MUSIC_ENABLED_STORAGE_KEY = 'cardgame.musicEnabled.v1';

export const clampUnitInterval = (value: number) => Math.max(0, Math.min(1, value));

export const parseStoredMusicEnabled = (value: string | null) => value !== 'false';

export const loadMusicEnabled = () => {
  if (typeof window === 'undefined') return true;

  try {
    return parseStoredMusicEnabled(window.localStorage.getItem(MUSIC_ENABLED_STORAGE_KEY));
  } catch {
    return true;
  }
};

export const saveMusicEnabled = (enabled: boolean) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(MUSIC_ENABLED_STORAGE_KEY, String(enabled));
  } catch {
    // 儲存被封鎖時仍保留目前分頁的音樂開關狀態。
  }
};

export const interpolateAudioVolume = (
  initialVolume: number,
  targetVolume: number,
  elapsed: number,
  duration: number,
) => {
  const progress = duration <= 0 ? 1 : clampUnitInterval(elapsed / duration);
  return clampUnitInterval(initialVolume + (targetVolume - initialVolume) * progress);
};
