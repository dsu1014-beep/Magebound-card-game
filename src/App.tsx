import {
  useEffect,
  useMemo,
  useRef,
  useReducer,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowLeft,
  Check,
  Flame,
  Lock,
  Maximize2,
  Minimize2,
  Mountain,
  Shield,
  Snowflake,
  Sparkles,
  Sword,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  MUSIC_ENABLED_STORAGE_KEY,
  interpolateAudioVolume,
  loadMusicEnabled,
  parseStoredMusicEnabled,
  saveMusicEnabled,
} from './audio';
import { CARDS, CHARACTERS } from './data';
import {
  NECROMANCER_CARD_VISUALS,
  NecromancerEffect,
  preloadNecromancerGif,
  type NecromancerCuePosition,
  type NecromancerVisual,
} from './effects/necromancer-visuals';
import {
  CAMPAIGN_HEAL_AMOUNT,
  GENERAL_STAGES,
  advanceCampaign,
  clearCampaignProgress,
  createCampaignProgress,
  createRewardChoices,
  isFinalCampaignStage,
  loadCampaignProgress,
  saveCampaignProgress,
  type CampaignProgress,
} from './game/campaign';
import {
  getCardVisual,
  getCardSoundSlot,
  getSpellGif,
  effectHasEnemyPresentation,
  playCardSound,
  playSound,
  stopShadowSound,
  type SoundSlot,
  type SpellVisual,
} from './game/presentation';
import {
  canPlayCard,
  cardNeedsHandTarget,
  gameReducer,
  getCardCost,
  getEnemyIntent,
  getReadySkeletons,
  initialGameState,
} from './game/reducer';
import type { CardElement, CharacterId, CardInstance, DefeatedSkeletonState, EnemyState, Intent } from './types';

const HERO_IMAGE = '/hero-v4.webp';
const HERO_CHIBI_IMAGE = '/hero-chibi-v2.webp';
const HERO_CHIBI_DEFEATED_IMAGE = '/hero-chibi-defeated-v1.webp';
const NECROMANCER_PORTRAIT_IMAGE = '/necromancer-portrait-v1.png';
const NECROMANCER_BATTLE_IMAGE = '/necromancer-battle-v1.png';
const NECROMANCER_DEFEATED_IMAGE = '/necromancer-defeated-v1.png';
const SKELETON_IMAGE = '/skeleton-necromancer-v1.png';
const SKELETON_DEFEATED_IMAGE = '/skeleton-necromancer-defeated-v1.png';
const MANA_ICON_IMAGE = '/mana-crystal-v1.webp';
const BATTLEGROUND_IMAGE = '/battleground-v2.webp';
const BATTLE_MUSIC_SOURCE = '/battlemusic.ogg';
const MENU_MUSIC_SOURCE = '/menu-bgm.ogg';
const CARD_RESOLUTION_LOCK_MS = 520;
const ENEMY_IMPACT_LOCK_MS = 1120;
const ATTACK_LUNGE_MS = 260;
const ATTACK_RETURN_MS = 230;

type BattleMode = 'training' | 'campaign';
type MenuView = 'main' | 'character';

const ELEMENT_META = {
  fire: { label: '火焰', icon: Flame },
  frost: { label: '冰霜', icon: Snowflake },
  earth: { label: '岩石', icon: Mountain },
  lightning: { label: '閃電', icon: Zap },
  arcane: { label: '祕法', icon: Sparkles },
} satisfies Record<CardElement, { label: string; icon: typeof Flame }>;

const intentLabel = (intent: Intent) => {
  if (intent.type === 'attack') {
    return { icon: Sword, text: `攻擊 ${intent.amount}`, amount: intent.amount, className: 'danger' };
  }
  return { icon: Shield, text: `防禦 ${intent.amount}`, amount: intent.amount, className: 'guard' };
};

const ratio = (value: number, max: number) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;

interface AimingState {
  cardUid: string;
  pointerDownX: number;
  pointerDownY: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
}

interface SkeletonAimingState {
  skeletonUid: string;
  source: HTMLButtonElement;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
}

interface EnemyImpact {
  key: number;
  type: SpellVisual | null;
}

const artCenter = (image: HTMLImageElement) => {
  const rect = image.getBoundingClientRect();
  const aspectRatio = image.naturalWidth > 0 ? image.naturalHeight / image.naturalWidth : 1;
  const fittedHeight = Math.min(rect.height, rect.width * aspectRatio);
  const bottomAligned = image.matches('.skeleton-art, .hero-chibi');
  return {
    x: rect.left + rect.width / 2,
    y: bottomAligned ? rect.bottom - fittedHeight / 2 : rect.top + rect.height / 2,
  };
};

const playAttackLunge = (
  source: HTMLImageElement | null | undefined,
  target: HTMLImageElement | null | undefined,
  onImpact: () => void,
  onFinished: () => void,
) => {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!source || !target || typeof source.animate !== 'function' || reduceMotion) {
    onImpact();
    onFinished();
    return;
  }

  const origin = artCenter(source);
  const destination = artCenter(target);
  const resting = { translate: '0px 0px' };
  const contact = { translate: `${destination.x - origin.x}px ${destination.y - origin.y}px` };

  source.classList.add('is-lunging');
  let motion = source.animate([resting, contact], { duration: ATTACK_LUNGE_MS, easing: 'ease-in', fill: 'forwards' });
  const stop = () => {
    motion.onfinish = null;
    motion.cancel();
    source.classList.remove('is-lunging');
  };
  motion.onfinish = () => {
    const outward = motion;
    motion = source.animate([contact, resting], { duration: ATTACK_RETURN_MS, easing: 'ease-out', fill: 'backwards' });
    outward.cancel();
    motion.onfinish = () => {
      stop();
      onFinished();
    };
    onImpact();
  };
  return stop;
};

const aimingGeometry = (aiming: {
  startX: number;
  startY: number;
  x: number;
  y: number;
}) => {
  const dx = aiming.x - aiming.startX;
  const dy = aiming.y - aiming.startY;
  const distance = Math.max(Math.hypot(dx, dy), 1);
  const targetRadius = Math.min(28, Math.max(20, distance * 0.08));
  const lift = Math.min(132, Math.max(38, distance * 0.24));
  const depthLean = Math.max(-18, Math.min(18, dx * 0.04));
  const pointAt = (t: number) => {
    const z = Math.sin(Math.PI * t) * lift;
    return {
      x: aiming.startX + dx * t + depthLean * Math.sin(Math.PI * t),
      y: aiming.startY + dy * t - z,
    };
  };
  const tip = pointAt(1);
  const beforeTip = pointAt(0.9);
  const tangentX = tip.x - beforeTip.x;
  const tangentY = tip.y - beforeTip.y;
  const tangentLength = Math.max(Math.hypot(tangentX, tangentY), 1);
  const ux = tangentX / tangentLength;
  const uy = tangentY / tangentLength;
  const lineEndX = tip.x - ux * targetRadius;
  const lineEndY = tip.y - uy * targetRadius;
  const samples = Array.from({ length: 12 }, (_, index) => pointAt(index / 12));
  const path = [...samples, { x: lineEndX, y: lineEndY }]
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');

  return {
    path,
    targetX: tip.x,
    targetY: tip.y,
    targetRadius,
  };
};

function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    await document.documentElement.requestFullscreen();
  };

  return { isFullscreen, toggleFullscreen };
}

const fadeAudio = (
  audio: HTMLAudioElement,
  targetVolume: number,
  duration: number,
  onComplete?: () => void,
) => {
  const initialVolume = audio.volume;
  const startedAt = performance.now();
  let frame = 0;

  const tick = (now: number) => {
    const elapsed = now - startedAt;
    const progress = duration <= 0 ? 1 : Math.max(0, Math.min(1, elapsed / duration));
    audio.volume = interpolateAudioVolume(initialVolume, targetVolume, elapsed, duration);
    if (progress < 1) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    onComplete?.();
  };

  frame = window.requestAnimationFrame(tick);
  return () => window.cancelAnimationFrame(frame);
};

function useMusic(activeSource: string | null) {
  const [musicOn, setMusicOn] = useState(loadMusicEnabled);
  const musicEnabledRef = useRef(musicOn);
  const activeSourceRef = useRef(activeSource);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeCancelRef = useRef<(() => void) | null>(null);
  const switchTokenRef = useRef(0);

  const cancelFade = () => {
    fadeCancelRef.current?.();
    fadeCancelRef.current = null;
  };

  const beginFade = (
    audio: HTMLAudioElement,
    targetVolume: number,
    duration = 500,
    onComplete?: () => void,
  ) => {
    cancelFade();
    fadeCancelRef.current = fadeAudio(audio, targetVolume, duration, () => {
      fadeCancelRef.current = null;
      onComplete?.();
    });
  };

  const playActiveAudio = async (fadeDuration = 500) => {
    if (!musicEnabledRef.current) return;

    const audio = audioRef.current;
    const active = activeSourceRef.current;
    if (!audio || !active) return;

    if (audio.dataset.source !== active) {
      audio.src = active;
      audio.dataset.source = active;
      audio.currentTime = 0;
      audio.volume = 0;
    }

    try {
      await audio.play();
      beginFade(audio, 0.7, fadeDuration);
    } catch {
      // 第一次使用者互動時再由同一個播放器重試。
    }
  };

  useEffect(() => {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audioRef.current = audio;

    const unlockPlayback = () => void playActiveAudio();
    const syncMusicSetting = (event: StorageEvent) => {
      if (event.key !== MUSIC_ENABLED_STORAGE_KEY) return;

      const enabled = parseStoredMusicEnabled(event.newValue);
      musicEnabledRef.current = enabled;
      setMusicOn(enabled);

      if (enabled) {
        void playActiveAudio();
        return;
      }

      switchTokenRef.current += 1;
      cancelFade();
      audio.pause();
    };

    void playActiveAudio();
    window.addEventListener('pointerdown', unlockPlayback, { once: true });
    window.addEventListener('keydown', unlockPlayback, { once: true });
    window.addEventListener('storage', syncMusicSetting);

    return () => {
      window.removeEventListener('pointerdown', unlockPlayback);
      window.removeEventListener('keydown', unlockPlayback);
      window.removeEventListener('storage', syncMusicSetting);
      switchTokenRef.current += 1;
      cancelFade();
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute('src');
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const previousSource = activeSourceRef.current;
    activeSourceRef.current = activeSource;
    if (previousSource === activeSource) return;

    const audio = audioRef.current;
    if (!musicEnabledRef.current) return;
    if (!audio) return;

    const switchToken = switchTokenRef.current + 1;
    switchTokenRef.current = switchToken;

    const startNextSource = () => {
      if (switchTokenRef.current !== switchToken || !musicEnabledRef.current) return;

      audio.pause();
      if (!activeSource) {
        audio.removeAttribute('src');
        delete audio.dataset.source;
        return;
      }

      audio.src = activeSource;
      audio.dataset.source = activeSource;
      audio.currentTime = 0;
      audio.volume = 0;
      void audio.play()
        .then(() => {
          if (switchTokenRef.current === switchToken) {
            beginFade(audio, 0.7, 250);
          }
        })
        .catch(() => undefined);
    };

    if (!audio.paused && audio.volume > 0) {
      beginFade(audio, 0, 250, startNextSource);
      return;
    }

    startNextSource();
  }, [activeSource]);

  const toggleMusic = async () => {
    if (musicEnabledRef.current) {
      musicEnabledRef.current = false;
      switchTokenRef.current += 1;
      cancelFade();
      audioRef.current?.pause();
      setMusicOn(false);
      saveMusicEnabled(false);
      return;
    }

    musicEnabledRef.current = true;
    setMusicOn(true);
    saveMusicEnabled(true);
    await playActiveAudio();
  };

  const ensureMusic = async () => {
    await playActiveAudio();
  };

  return { musicOn, toggleMusic, ensureMusic };
}

function Meter({
  value,
  max,
  tone,
  label,
}: {
  value: number;
  max: number;
  tone: 'hp' | 'mana';
  label: string;
}) {
  return (
    <div
      className={`meter meter-${tone}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div className="meter-fill" style={{ width: ratio(value, max) }} />
      <span>
        {value}/{max}
      </span>
    </div>
  );
}

function InterfaceControls({
  musicOn,
  isFullscreen,
  onToggleMusic,
  onToggleFullscreen,
}: {
  musicOn: boolean;
  isFullscreen: boolean;
  onToggleMusic: () => void;
  onToggleFullscreen: () => void;
}) {
  return (
    <>
      <button type="button" aria-label={musicOn ? '關閉音樂' : '開啟音樂'} aria-pressed={musicOn} onClick={onToggleMusic}>
        {musicOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
        <span className="button-label">音樂</span>
      </button>
      <button
        type="button"
        aria-label={isFullscreen ? '離開全螢幕' : '進入全螢幕'}
        aria-pressed={isFullscreen}
        onClick={onToggleFullscreen}
      >
        {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        <span className="button-label">全螢幕</span>
      </button>
    </>
  );
}

function Menu({
  savedCampaign,
  onStartTraining,
  onStartCampaign,
  musicOn,
  isFullscreen,
  onToggleMusic,
  onToggleFullscreen,
}: {
  savedCampaign: CampaignProgress | null;
  onStartTraining: () => void;
  onStartCampaign: () => void;
  musicOn: boolean;
  isFullscreen: boolean;
  onToggleMusic: () => void;
  onToggleFullscreen: () => void;
}) {
  return (
    <main className="menu-screen">
      <div className="menu-controls" aria-label="顯示與音樂控制">
        <InterfaceControls
          musicOn={musicOn}
          isFullscreen={isFullscreen}
          onToggleMusic={onToggleMusic}
          onToggleFullscreen={onToggleFullscreen}
        />
      </div>
      <section className="menu-panel" aria-labelledby="game-title">
        <div className="brand-row">
          <div>
            <p>Arcane Card Battle</p>
            <h1 id="game-title">魔法牌戰</h1>
          </div>
        </div>

        <div className="encounter-grid">
          <button
            className="encounter-button"
            aria-label="開始訓練戰：先把手感找回來"
            onClick={onStartTraining}
          >
            <span>訓練戰</span>
            <small>先把手感找回來</small>
          </button>
          <button
            className="encounter-button"
            aria-label={savedCampaign ? `繼續一般模式第 ${savedCampaign.stageIndex + 1} 關` : '開始五關一般模式'}
            onClick={onStartCampaign}
          >
            <span>一般模式</span>
            <small>
              {savedCampaign
                ? `繼續第 ${savedCampaign.stageIndex + 1} 關：${GENERAL_STAGES[savedCampaign.stageIndex].name}`
                : '五關戰線：最終擊敗 BOSS'}
            </small>
          </button>
        </div>
      </section>
    </main>
  );
}

function CharacterMenu({
  mode,
  savedCampaign,
  selectedCharacterId,
  musicOn,
  isFullscreen,
  onSelectCharacter,
  onBack,
  onConfirm,
  onToggleMusic,
  onToggleFullscreen,
}: {
  mode: BattleMode;
  savedCampaign: CampaignProgress | null;
  selectedCharacterId: CharacterId;
  musicOn: boolean;
  isFullscreen: boolean;
  onSelectCharacter: (characterId: CharacterId) => void;
  onBack: () => void;
  onConfirm: () => void;
  onToggleMusic: () => void;
  onToggleFullscreen: () => void;
}) {
  const campaignCharacterId = mode === 'campaign' ? savedCampaign?.characterId : undefined;
  const destination = mode === 'training'
    ? '訓練戰'
    : savedCampaign
      ? `一般模式・第 ${savedCampaign.stageIndex + 1} 關`
      : '一般模式・第 1 關';

  return (
    <main className="menu-screen menu-char">
      <div className="menu-controls" aria-label="顯示與音樂控制">
        <InterfaceControls
          musicOn={musicOn}
          isFullscreen={isFullscreen}
          onToggleMusic={onToggleMusic}
          onToggleFullscreen={onToggleFullscreen}
        />
      </div>

      <section className="menu-char-panel" aria-labelledby="character-menu-title">
        <header className="menu-char-header">
          <button className="menu-char-back" type="button" onClick={onBack}>
            <ArrowLeft size={18} />
            返回模式
          </button>
          <div>
            <p>{destination}</p>
            <h1 id="character-menu-title">選擇角色</h1>
          </div>
        </header>

        <div className="menu-char-grid">
          <button
            className={`menu-char-card is-available ${selectedCharacterId === 'arcane-mage' ? 'is-selected' : ''}`}
            type="button"
            aria-pressed={selectedCharacterId === 'arcane-mage'}
            disabled={campaignCharacterId === 'necromancer'}
            aria-label="秘法使，元素施法者，靈活運用火焰、冰霜與奧術，攻守平衡。"
            onClick={() => onSelectCharacter('arcane-mage')}
          >
            <span className="menu-char-art">
              <img src={HERO_IMAGE} alt="" />
            </span>
            <span className="menu-char-copy">
              <small>元素施法者</small>
              <strong>秘法使</strong>
              <span>靈活運用火焰、冰霜與奧術，攻守平衡。</span>
            </span>
            <span className="menu-char-selected">
              <Check size={16} />
              已選擇
            </span>
          </button>
          <button
            className={`menu-char-card is-available ${selectedCharacterId === 'necromancer' ? 'is-selected' : ''}`}
            type="button"
            aria-pressed={selectedCharacterId === 'necromancer'}
            disabled={campaignCharacterId === 'arcane-mage'}
            aria-label="死靈法師，召喚骷髏士兵並使用亡靈術法。"
            onClick={() => onSelectCharacter('necromancer')}
          >
            <span className="menu-char-art">
              <img src={NECROMANCER_PORTRAIT_IMAGE} alt="" />
            </span>
            <span className="menu-char-copy">
              <small>亡靈召喚者</small>
              <strong>死靈法師</strong>
              <span>召喚骷髏士兵，搭配亡靈術法與替換屍爆。</span>
            </span>
            <span className="menu-char-selected">
              <Check size={16} />
              已選擇
            </span>
          </button>

          {[1].map((slot) => (
            <div className="menu-char-card is-locked" key={slot} aria-label="尚未開放的角色欄位">
              <Lock size={30} />
              <strong>角色擴充位</strong>
              <span>尚未開放</span>
            </div>
          ))}
        </div>

        <footer className="menu-char-footer">
          <div>
            <img src={selectedCharacterId === 'necromancer' ? NECROMANCER_BATTLE_IMAGE : HERO_CHIBI_IMAGE} alt="" />
            <span>
              <small>目前角色</small>
              <strong>{selectedCharacterId === 'necromancer' ? '死靈法師' : '秘法使'}</strong>
            </span>
          </div>
          <button className="menu-char-confirm" type="button" onClick={onConfirm}>
            使用{selectedCharacterId === 'necromancer' ? '死靈法師' : '秘法使'}開始
          </button>
        </footer>
      </section>
    </main>
  );
}

export function EnemyCard({
  enemy,
  impact,
  selectable,
  dragOver,
  onTarget,
}: {
  enemy: EnemyState;
  impact?: EnemyImpact;
  selectable: boolean;
  dragOver: boolean;
  onTarget: () => void;
}) {
  const artCropRef = useRef<HTMLDivElement | null>(null);
  const intent = intentLabel(getEnemyIntent(enemy));
  const sealed = (enemy.attackReduction ?? 0) > 0;
  const polymorphed = enemy.polymorphTurns > 0;
  const visibleIntent = polymorphed
    ? { icon: Sparkles, text: '變形中，跳過下一個回合', amount: null, className: 'polymorphed' }
    : intent;
  const IntentIcon = visibleIntent.icon;
  const defeated = enemy.hp <= 0;
  const artSource = defeated && enemy.deathImage
    ? enemy.deathImage
    : polymorphed
      ? '/polymorph-sheep-v1.webp'
      : enemy.image;
  const spellGif = impact?.type ? getSpellGif(impact.type) : null;

  useEffect(() => {
    const crop = artCropRef.current;
    if (!impact || !crop || typeof crop.animate !== 'function') return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const animation = crop.animate([
      { filter: 'brightness(1)', transform: 'translateX(0)' },
      { filter: 'brightness(1.7)', transform: 'translateX(-7px)', offset: 0.18 },
      { transform: 'translateX(6px)', offset: 0.38 },
      { transform: 'translateX(-3px)', offset: 0.58 },
      { filter: 'brightness(1)', transform: 'translateX(0)' },
    ], {
      duration: reduceMotion ? 1 : 520,
      easing: 'ease-out',
    });

    return () => animation.cancel();
  }, [impact?.key]);

  return (
    <button
      className={`enemy-card ${selectable ? 'is-targetable' : ''} ${dragOver ? 'is-drag-over' : ''} ${defeated ? 'is-defeated' : ''} ${polymorphed ? 'is-polymorphed' : ''}`}
      data-enemy-id={enemy.uid}
      aria-disabled={defeated || !selectable}
      aria-label={defeated
        ? `${enemy.name}，已陣亡`
        : `${polymorphed ? `綿羊，原本是${enemy.name}` : enemy.name}，生命 ${enemy.hp}/${enemy.maxHp}，${visibleIntent.text}${enemy.block > 0 ? `，護盾 ${enemy.block}` : ''}${sealed ? '，墓穴封印' : ''}`}
      onClick={() => {
        if (!defeated && selectable) onTarget();
      }}
      type="button"
    >
      <div className={`intent-pill ${visibleIntent.className}`}>
        <IntentIcon size={16} />
        {visibleIntent.amount !== null && <span>{visibleIntent.amount}</span>}
        {sealed && <span>封印</span>}
      </div>

      <div ref={artCropRef} className="enemy-art-crop">
        <img
          className={`enemy-art ${defeated ? 'is-defeated-art' : ''} ${polymorphed && !defeated ? 'is-polymorphed-art' : ''}`}
          src={artSource}
          alt={defeated ? `${enemy.name}陣亡` : polymorphed ? `${enemy.name}變成的綿羊` : enemy.name}
          draggable={false}
        />
        {impact?.type && (
          <span key={impact.key} className="enemy-impact-layer" aria-hidden="true">
            {spellGif ? (
              <img className="spell-impact-gif" src={spellGif} alt="" draggable={false} />
            ) : (
              <span className={`spell-impact ${impact.type}`}>
                <span className="spell-core" />
                <span className="spell-ring" />
              </span>
            )}
          </span>
        )}
      </div>

      <div className="enemy-health">
        <Meter value={enemy.hp} max={enemy.maxHp} tone="hp" label={`${enemy.name}生命`} />
        {enemy.block > 0 && (
          <span className="block-badge">
            <Shield size={14} />
            {enemy.block}
          </span>
        )}
      </div>

      <div className="enemy-name">{polymorphed ? `綿羊（${enemy.name}）` : enemy.name}</div>
    </button>
  );
}

function DefeatedSkeleton({ skeleton, onFinish }: {
  skeleton: DefeatedSkeletonState;
  onFinish: () => void;
}) {
  const [showHit, setShowHit] = useState(skeleton.cause === 'attack');

  return (
    <div
      className={`skeleton-unit is-defeated ${showHit ? '' : 'is-fading'}`}
      data-slot={skeleton.slot}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onFinish();
      }}
    >
      {showHit ? (
        <img
          className="skeleton-art is-hit"
          src={SKELETON_IMAGE}
          alt=""
          draggable={false}
          onAnimationEnd={() => setShowHit(false)}
        />
      ) : (
        <img className="skeleton-art" src={SKELETON_DEFEATED_IMAGE} alt="骷髏士兵戰敗" draggable={false} />
      )}
    </div>
  );
}

function ScreenTransition({
  transitionKey,
  phase,
}: {
  transitionKey: number;
  phase: 'covering' | 'revealing';
}) {
  return <div key={transitionKey} className={`screen-transition is-${phase}`} aria-hidden="true" />;
}

function ElementBadge({
  element,
  className = '',
  showLabel = true,
}: {
  element: CardElement;
  className?: string;
  showLabel?: boolean;
}) {
  const { label, icon: ElementIcon } = ELEMENT_META[element];

  return (
    <span
      aria-label={`${label}屬性`}
      className={`element-badge ${element} ${className}`.trim()}
      title={`${label}屬性`}
    >
      <ElementIcon aria-hidden="true" />
      {showLabel && <span>{label}</span>}
    </span>
  );
}

function HandCard({
  card,
  cost,
  index,
  count,
  selected,
  playable,
  handTargetable,
  onPlay,
  onAimStart,
}: {
  card: CardInstance;
  cost: number;
  index: number;
  count: number;
  selected: boolean;
  playable: boolean;
  handTargetable: boolean;
  onPlay: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onAimStart: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  const def = CARDS[card.cardId];
  const enhanced = (card.effectMultiplier ?? 1) > 1;
  const elementLabel = ELEMENT_META[def.element].label;
  const center = (count - 1) / 2;
  const distanceFromCenter = index - center;
  const spacing = Math.min(64, 380 / Math.max(count - 1, 1));
  const fanAngle = distanceFromCenter * Math.min(6, 34 / Math.max(count - 1, 1));
  const fanStyle = {
    '--fan-x': `${distanceFromCenter * spacing}px`,
    '--fan-y': `${Math.abs(distanceFromCenter) * 5}px`,
    '--fan-angle': `${fanAngle}deg`,
    '--fan-counter-angle': `${-fanAngle}deg`,
    '--fan-layer': index + 1,
  } as CSSProperties;

  return (
    <button
      className={`hand-card-slot ${selected ? 'is-selected' : ''} ${handTargetable ? 'is-hand-target' : ''} ${enhanced ? 'is-enhanced' : ''}`}
      style={fanStyle}
      disabled={!playable && !handTargetable}
      aria-label={`${def.name}，${elementLabel}屬性${enhanced ? '，效果已提升 50%' : ''}，費用 ${cost}，${def.text}`}
      onClick={onPlay}
      draggable={false}
      onPointerDown={onAimStart}
      type="button"
    >
      <span className={`hand-card ${def.kind}`}>
        <img src={def.image} alt="" draggable={false} />
        <span className="card-cost">{cost}</span>
        {enhanced && <span className="card-enhancement">+50%</span>}
        <ElementBadge element={def.element} className="card-element" showLabel={false} />
        <span className="card-copy">
          <span className="card-title-row">
            <strong>{def.name}</strong>
            <span className="card-kind">
              {def.kind === 'attack' ? '攻擊' : def.kind === 'skill' ? '技能' : '法術'}
            </span>
          </span>
          <span className="card-description">{def.text}</span>
        </span>
      </span>
    </button>
  );
}

function RewardPanel({
  cardIds,
  hpBeforeHealing,
  maxHp,
  onChoose,
}: {
  cardIds: string[];
  hpBeforeHealing: number;
  maxHp: number;
  onChoose: (cardId: string) => void;
}) {
  return (
    <div className="result-overlay">
      <section className="result-panel reward-panel" role="status" aria-live="assertive">
        <h2>選擇獎勵</h2>
        <p>生命恢復 {Math.min(CAMPAIGN_HEAL_AMOUNT, maxHp - hpBeforeHealing)} 點</p>
        <div className="reward-card-grid">
          {cardIds.map((cardId) => {
            const card = CARDS[cardId];
            return (
              <button
                key={cardId}
                className="reward-card"
                type="button"
                aria-label={`選擇 ${card.name}，${ELEMENT_META[card.element].label}屬性：${card.text}`}
                onClick={() => onChoose(cardId)}
              >
                <span className={`reward-card-face ${card.kind}`}>
                  <img src={card.image} alt="" />
                  <span className="card-cost">{card.cost}</span>
                  <ElementBadge element={card.element} className="card-element" showLabel={false} />
                  <span className="card-copy">
                    <span className="card-title-row">
                      <strong>{card.name}</strong>
                      <span className="card-kind">
                        {card.kind === 'attack' ? '攻擊' : card.kind === 'skill' ? '技能' : '法術'}
                      </span>
                    </span>
                    <span className="card-description">{card.text}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const musicSource = state.phase === 'menu' ? MENU_MUSIC_SOURCE : BATTLE_MUSIC_SOURCE;
  const { musicOn, toggleMusic, ensureMusic } = useMusic(musicSource);
  const [battleMode, setBattleMode] = useState<BattleMode | null>(null);
  const [menuView, setMenuView] = useState<MenuView>('main');
  const [pendingBattleMode, setPendingBattleMode] = useState<BattleMode | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<CharacterId>('arcane-mage');
  const [campaignProgress, setCampaignProgress] = useState<CampaignProgress | null>(() => loadCampaignProgress());
  const [rewardChoices, setRewardChoices] = useState<string[]>([]);
  const [screenTransition, setScreenTransition] = useState<{
    active: boolean;
    key: number;
    phase: 'covering' | 'revealing';
  }>({ active: false, key: 0, phase: 'covering' });
  const transitionInProgressRef = useRef(false);
  const transitionTimersRef = useRef<number[]>([]);
  const [enemyImpacts, setEnemyImpacts] = useState<Record<string, EnemyImpact>>({});
  const [necromancerCues, setNecromancerCues] = useState<NecromancerCuePosition[]>([]);
  const impactNonceRef = useRef(0);
  const impactTimersRef = useRef<number[]>([]);
  const previousSkeletonUidsRef = useRef(new Set<string>());
  const summonCueRef = useRef<{ visual: NecromancerVisual; sound: SoundSlot } | null>(null);
  const soulHarvestTargetRef = useRef<string | null>(null);
  const [playerHit, setPlayerHit] = useState({ active: false, key: 0 });
  const playerHitTimerRef = useRef<number | null>(null);
  const previousEnemyHpRef = useRef<Record<string, number>>({});
  const previousPlayerHpRef = useRef({ encounterId: state.encounterId, hp: state.player.hp });
  const previousPhaseRef = useRef(state.phase);
  const [showBattleResult, setShowBattleResult] = useState(false);
  const previousBlockRef = useRef(state.player.block);
  const customShieldPendingRef = useRef(false);
  const [shieldFlash, setShieldFlash] = useState({ active: false, key: 0 });
  const [aiming, setAiming] = useState<AimingState | null>(null);
  const aimingRef = useRef<AimingState | null>(null);
  const [dragOverEnemyUid, setDragOverEnemyUid] = useState<string | null>(null);
  const [dragOverSkeletonUid, setDragOverSkeletonUid] = useState<string | null>(null);
  const [dragOverBattlefield, setDragOverBattlefield] = useState(false);
  const [skeletonAiming, setSkeletonAiming] = useState<SkeletonAimingState | null>(null);
  const skeletonAimingRef = useRef<SkeletonAimingState | null>(null);
  const cancelSkeletonLungeRef = useRef<(() => void) | null>(null);
  const attackSequenceInProgressRef = useRef(false);
  const [interactionLocked, setInteractionLocked] = useState(false);
  const interactionLockedRef = useRef(false);
  const interactionLockTimerRef = useRef<number | null>(null);
  const battleScreenRef = useRef<HTMLElement | null>(null);
  const topBarRef = useRef<HTMLElement | null>(null);
  const handRowRef = useRef<HTMLElement | null>(null);
  const aimingDef = useMemo(() => {
    const aimingCard = state.hand.find((card) => card.uid === aiming?.cardUid);
    return aimingCard ? CARDS[aimingCard.cardId] : null;
  }, [aiming?.cardUid, state.hand]);
  const selectedDef = useMemo(() => {
    const selected = state.hand.find((card) => card.uid === state.selectedCardUid);
    return selected ? CARDS[selected.cardId] : null;
  }, [state.hand, state.selectedCardUid]);
  const campaignStage = campaignProgress ? GENERAL_STAGES[campaignProgress.stageIndex] : null;
  const campaignWon = battleMode === 'campaign' && state.phase === 'won' && campaignProgress !== null;
  const finalCampaignWin = campaignWon && isFinalCampaignStage(campaignProgress);
  const attackingEnemyUid = state.pendingEnemyAttack?.enemyUid;
  const defendingSkeletonUid = state.pendingEnemyAttack?.skeletonUid;
  const marchingSkeletonUid = state.pendingSkeletonMarch?.skeletonUids[0];
  const marchEnemyUid = state.pendingSkeletonMarch?.enemyUid;

  const updateInteractionLock = (locked: boolean) => {
    interactionLockedRef.current = locked;
    setInteractionLocked(locked);
  };

  const lockInteractionsFor = (duration: number) => {
    updateInteractionLock(true);
    if (interactionLockTimerRef.current !== null) {
      window.clearTimeout(interactionLockTimerRef.current);
    }
    interactionLockTimerRef.current = window.setTimeout(() => {
      updateInteractionLock(false);
      interactionLockTimerRef.current = null;
    }, duration);
  };

  const runScreenTransition = (swapScreen: () => void) => {
    if (transitionInProgressRef.current) return;

    transitionInProgressRef.current = true;
    setScreenTransition((current) => ({ active: true, key: current.key + 1, phase: 'covering' }));
    transitionTimersRef.current.push(
      window.setTimeout(() => {
        swapScreen();
        setScreenTransition((current) => ({ ...current, phase: 'revealing' }));
      }, 250),
      window.setTimeout(() => {
        transitionInProgressRef.current = false;
        setScreenTransition((current) => ({ ...current, active: false }));
      }, 500),
    );
  };

  const triggerPlayerHit = () => {
    if (playerHitTimerRef.current !== null) {
      window.clearTimeout(playerHitTimerRef.current);
    }

    setPlayerHit((current) => ({ active: true, key: current.key + 1 }));
    playSound('playerHit');
    playerHitTimerRef.current = window.setTimeout(() => {
      setPlayerHit((current) => ({ ...current, active: false }));
      playerHitTimerRef.current = null;
    }, 450);
  };

  const showEnemyImpact = (enemyUids: string[], type: SpellVisual | null, duration: number) => {
    if (enemyUids.length === 0) return;

    const key = impactNonceRef.current + 1;
    impactNonceRef.current = key;
    const impact = { key, type };
    setEnemyImpacts((current) => {
      const next = { ...current };
      enemyUids.forEach((enemyUid) => {
        next[enemyUid] = impact;
      });
      return next;
    });

    impactTimersRef.current.push(window.setTimeout(() => {
      setEnemyImpacts((current) => {
        const next = { ...current };
        enemyUids.forEach((enemyUid) => {
          if (next[enemyUid]?.key === key) delete next[enemyUid];
        });
        return next;
      });
    }, duration));
  };

  const showNecromancerCue = (visual: NecromancerVisual, selectors: readonly string[]) => {
    const screen = battleScreenRef.current;
    if (!screen || selectors.length === 0) return;
    const field = screen.getBoundingClientRect();
    if (field.width === 0 || field.height === 0) return;

    const cues = selectors.flatMap((selector) => {
      const image = screen.querySelector<HTMLImageElement>(selector);
      if (!image) return [];
      const { x, y } = artCenter(image);
      return [{
        id: ++impactNonceRef.current,
        visual,
        x: (x - field.left) / field.width * 100,
        y: (y - field.top) / field.height * 100,
      }];
    });
    if (cues.length > 0) setNecromancerCues((current) => [...current, ...cues]);
  };

  const triggerCardPresentation = (cardUid: string, requestedEnemyUids: string[] = [], skeletonUid?: string) => {
    const card = state.hand.find((item) => item.uid === cardUid);
    if (!card || !canPlayCard(state, card)) return false;

    const def = CARDS[card.cardId];
    const hasEnemyPresentation = def.effects.some(effectHasEnemyPresentation);
    const hitsAllEnemies = def.target === 'allEnemies' || def.effects.some((effect) => effect.type === 'damageAllEnemies');
    const enemyUids = hitsAllEnemies
      ? state.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => enemy.uid)
      : requestedEnemyUids.filter((uid) => state.enemies.some((enemy) => enemy.uid === uid && enemy.hp > 0));
    const animateMarch = def.id === 'C_038' && enemyUids.length > 0 && getReadySkeletons(state).length > 0;
    const necromancerVisual = NECROMANCER_CARD_VISUALS[def.id];
    if (!necromancerVisual?.summon) {
      playCardSound(def.element, def.soundSlot);
    }
    if (animateMarch) {
      preloadNecromancerGif('bone-march');
      attackSequenceInProgressRef.current = true;
      updateInteractionLock(true);
      return true;
    }

    lockInteractionsFor(hasEnemyPresentation ? ENEMY_IMPACT_LOCK_MS : CARD_RESOLUTION_LOCK_MS);
    if (necromancerVisual) {
      if (necromancerVisual.summon) {
        summonCueRef.current = {
          visual: necromancerVisual.summon,
          sound: getCardSoundSlot(def.element, def.soundSlot),
        };
      }
      if (necromancerVisual.shield) customShieldPendingRef.current = true;
      const targets = {
        enemies: enemyUids.map((uid) => `[data-enemy-id="${uid}"] .enemy-art`),
        skeleton: skeletonUid ? [`[data-skeleton-id="${skeletonUid}"] .skeleton-art`] : [],
        skeletons: state.skeletons.length > 0
          ? state.skeletons.map(({ uid }) => `[data-skeleton-id="${uid}"] .skeleton-art`)
          : ['.hero-chibi'],
        hero: ['.hero-chibi'],
      };
      necromancerVisual.cues?.forEach(({ visual, target }) => showNecromancerCue(visual, targets[target]));
      if (necromancerVisual.recoil) showEnemyImpact(enemyUids, null, ENEMY_IMPACT_LOCK_MS);
      if (def.id === 'C_029') soulHarvestTargetRef.current = enemyUids[0] ?? null;
    } else if (hasEnemyPresentation) {
      showEnemyImpact(enemyUids, getCardVisual(def.element), ENEMY_IMPACT_LOCK_MS);
    }
    return false;
  };

  useEffect(() => () => {
    transitionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    impactTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    if (playerHitTimerRef.current !== null) {
      window.clearTimeout(playerHitTimerRef.current);
    }
    if (interactionLockTimerRef.current !== null) {
      window.clearTimeout(interactionLockTimerRef.current);
    }
  }, []);

  useEffect(() => {
    setEnemyImpacts({});
    setNecromancerCues([]);
    previousSkeletonUidsRef.current = new Set();
    summonCueRef.current = null;
    customShieldPendingRef.current = false;
    soulHarvestTargetRef.current = null;
    previousEnemyHpRef.current = Object.fromEntries(state.enemies.map((enemy) => [enemy.uid, enemy.hp]));
    return () => {
      stopShadowSound();
      if (!cancelSkeletonLungeRef.current) return;
      cancelSkeletonLungeRef.current();
      cancelSkeletonLungeRef.current = null;
      updateInteractionLock(false);
    };
  }, [state.encounterId]);

  useEffect(() => {
    const previous = previousSkeletonUidsRef.current;
    const newSkeletonSelectors = state.skeletons.filter(({ uid }) => !previous.has(uid))
      .map(({ uid }) => `[data-skeleton-id="${uid}"] .skeleton-art`);
    previousSkeletonUidsRef.current = new Set(state.skeletons.map(({ uid }) => uid));
    if (newSkeletonSelectors.length > 0) {
      playSound(summonCueRef.current?.sound ?? 'shadowArise');
      showNecromancerCue(summonCueRef.current?.visual ?? 'raise-skeleton', newSkeletonSelectors);
      summonCueRef.current = null;
    }
  }, [state.skeletons, state.encounterId]);

  useEffect(() => {
    const screen = battleScreenRef.current;
    if (marchingSkeletonUid && marchEnemyUid) {
      const targetSelector = `[data-enemy-id="${marchEnemyUid}"] .enemy-art`;
      return playAttackLunge(
        screen?.querySelector<HTMLImageElement>(`[data-skeleton-id="${marchingSkeletonUid}"] .skeleton-art`),
        screen?.querySelector<HTMLImageElement>(targetSelector),
        () => {
          showNecromancerCue('bone-march', [targetSelector]);
          showEnemyImpact([marchEnemyUid], null, CARD_RESOLUTION_LOCK_MS);
          dispatch({ type: 'skeletonMarchLanded', skeletonUid: marchingSkeletonUid, enemyUid: marchEnemyUid });
        },
        () => dispatch({ type: 'finishSkeletonMarchStrike', skeletonUid: marchingSkeletonUid, enemyUid: marchEnemyUid }),
      );
    }
    if (!attackingEnemyUid) {
      if (attackSequenceInProgressRef.current) {
        attackSequenceInProgressRef.current = false;
        updateInteractionLock(false);
      }
      return;
    }

    const source = screen?.querySelector<HTMLImageElement>(`[data-enemy-id="${attackingEnemyUid}"] .enemy-art`);
    const targetSelector = defendingSkeletonUid
      ? `[data-skeleton-id="${defendingSkeletonUid}"] .skeleton-art`
      : '.hero-chibi';
    const target = screen?.querySelector<HTMLImageElement>(targetSelector);
    const turn = state.turn;
    return playAttackLunge(
      source,
      target,
      () => dispatch({ type: 'enemyAttackLanded', enemyUid: attackingEnemyUid, turn }),
      () => dispatch({ type: 'finishEnemyAttack', enemyUid: attackingEnemyUid, turn }),
    );
  }, [attackingEnemyUid, defendingSkeletonUid, marchingSkeletonUid, marchEnemyUid, state.encounterId, state.turn]);

  useEffect(() => {
    const previousHp = previousEnemyHpRef.current;
    const soulHarvestTarget = soulHarvestTargetRef.current;
    soulHarvestTargetRef.current = null;
    state.enemies.forEach((enemy) => {
      if ((previousHp[enemy.uid] ?? enemy.hp) > 0 && enemy.hp === 0) {
        playSound('enemyDefeat');
        if (enemy.uid === soulHarvestTarget) showNecromancerCue('bone-mending', ['.hero-chibi']);
      }
    });
    previousEnemyHpRef.current = Object.fromEntries(state.enemies.map((enemy) => [enemy.uid, enemy.hp]));
  }, [state.enemies]);

  useEffect(() => {
    const previous = previousPlayerHpRef.current;
    if (state.encounterId !== null && state.encounterId === previous.encounterId && state.player.hp < previous.hp) {
      triggerPlayerHit();
    }
    previousPlayerHpRef.current = { encounterId: state.encounterId, hp: state.player.hp };
  }, [state.encounterId, state.player.hp]);

  useEffect(() => {
    if (state.phase === 'lost' && previousPhaseRef.current !== 'lost') {
      playSound('playerDefeat');
    }
    previousPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== 'won' && state.phase !== 'lost') {
      setShowBattleResult(false);
      return;
    }

    const timer = window.setTimeout(() => setShowBattleResult(true), 720);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.encounterId]);

  useEffect(() => {
    if (campaignWon && !finalCampaignWin && rewardChoices.length === 0) {
      setRewardChoices(createRewardChoices(Math.random, CHARACTERS[state.characterId].rewardPool));
    }

    if ((battleMode === 'campaign' && state.phase === 'lost') || finalCampaignWin) {
      clearCampaignProgress();
    }
  }, [battleMode, campaignWon, finalCampaignWin, rewardChoices.length, state.characterId, state.phase]);

  useEffect(() => {
    const gainedBlock = state.player.block > previousBlockRef.current;
    previousBlockRef.current = state.player.block;
    const hasShieldCue = customShieldPendingRef.current;
    customShieldPendingRef.current = false;
    if (!gainedBlock || hasShieldCue) {
      setShieldFlash((current) => current.active ? { ...current, active: false } : current);
      return;
    }

    setShieldFlash((current) => ({ active: true, key: current.key + 1 }));
    const timer = window.setTimeout(() => {
      setShieldFlash((current) => ({ ...current, active: false }));
    }, 500);

    return () => window.clearTimeout(timer);
  }, [state.player.block]);

  useEffect(() => {
    const clearSkeletonAiming = () => {
      if (!skeletonAimingRef.current) return;
      skeletonAimingRef.current = null;
      setSkeletonAiming(null);
      setDragOverEnemyUid(null);
    };

    clearSkeletonAiming();
    if (state.phase !== 'playing' || state.characterId !== 'necromancer') return;

    const enemyAtPoint = (x: number, y: number) => {
      const element = document
        .elementsFromPoint(x, y)
        .find((item) => item instanceof HTMLElement && item.closest('[data-enemy-id]'));
      const enemy = element instanceof HTMLElement
        ? element.closest<HTMLElement>('[data-enemy-id]')
        : null;
      return enemy && !enemy.classList.contains('is-defeated') ? enemy : null;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const current = skeletonAimingRef.current;
      if (!current || current.pointerId !== event.pointerId || interactionLockedRef.current) return;
      setDragOverEnemyUid(enemyAtPoint(event.clientX, event.clientY)?.dataset.enemyId ?? null);
      const next = { ...current, x: event.clientX, y: event.clientY };
      skeletonAimingRef.current = next;
      setSkeletonAiming(next);
    };

    const handlePointerUp = (event: PointerEvent) => {
      const current = skeletonAimingRef.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const enemy = enemyAtPoint(event.clientX, event.clientY);
      const enemyUid = enemy?.dataset.enemyId;
      clearSkeletonAiming();
      if (enemy && enemyUid && !interactionLockedRef.current) {
        updateInteractionLock(true);
        cancelSkeletonLungeRef.current = playAttackLunge(
          current.source.querySelector<HTMLImageElement>('.skeleton-art'),
          enemy.querySelector<HTMLImageElement>('.enemy-art'),
          () => {
            dispatch({ type: 'attackWithSkeleton', skeletonUid: current.skeletonUid, enemyUid });
            playSound('shadowAttack');
            showEnemyImpact([enemyUid], null, CARD_RESOLUTION_LOCK_MS);
          },
          () => {
            cancelSkeletonLungeRef.current = null;
            updateInteractionLock(false);
          },
        ) ?? null;
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      if (skeletonAimingRef.current?.pointerId === event.pointerId) clearSkeletonAiming();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('lostpointercapture', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('lostpointercapture', handlePointerCancel);
    };
  }, [state.characterId, state.encounterId, state.phase, state.turn]);

  useEffect(() => {
    const battlefieldContainsPoint = (x: number, y: number) => {
      const screenRect = battleScreenRef.current?.getBoundingClientRect();
      const topBarRect = topBarRef.current?.getBoundingClientRect();
      const handRect = handRowRef.current?.getBoundingClientRect();
      if (!screenRect || !topBarRect || !handRect) return false;

      return x >= screenRect.left
        && x <= screenRect.right
        && y >= topBarRect.bottom
        && y <= handRect.top;
    };

    const targetAtPoint = (x: number, y: number, selector: string) => document.elementsFromPoint(x, y)
      .map((element) => element.closest<HTMLElement>(selector))
      .find((element) => element !== null);

    const handlePointerMove = (event: PointerEvent) => {
      const current = aimingRef.current;
      if (!current || interactionLockedRef.current) return;

      const currentCard = state.hand.find((card) => card.uid === current.cardUid);
      const currentDef = currentCard ? CARDS[currentCard.cardId] : null;
      const needsEnemy = currentDef?.target === 'enemy';
      const needsSkeleton = currentDef?.target === 'skeleton';
      const enemy = needsEnemy ? targetAtPoint(event.clientX, event.clientY, '[data-enemy-id]:not(.is-defeated)') : null;
      const skeleton = needsSkeleton ? targetAtPoint(event.clientX, event.clientY, '[data-skeleton-id]') : null;
      setDragOverEnemyUid(enemy?.dataset.enemyId ?? null);
      setDragOverSkeletonUid(skeleton?.dataset.skeletonId ?? null);
      setDragOverBattlefield(
        Boolean(currentDef && !needsEnemy && !needsSkeleton && !cardNeedsHandTarget(currentDef)
          && battlefieldContainsPoint(event.clientX, event.clientY)),
      );
      const next = { ...current, x: event.clientX, y: event.clientY };
      aimingRef.current = next;
      setAiming(next);
    };

    const handlePointerUp = (event: PointerEvent) => {
      const current = aimingRef.current;
      // A regular click on a hand-target card does not start an aiming gesture.
      // Ignore that pointerup so its following click can select or consume a
      // hand card without the global handler cancelling the selection first.
      if (!current) return;

      if (interactionLockedRef.current) {
        cancelAiming();
        return;
      }
      const currentCard = state.hand.find((card) => card.uid === current.cardUid);
      const currentDef = currentCard ? CARDS[currentCard.cardId] : null;
      let keepSelection = false;

      if (currentDef?.target === 'enemy') {
        const enemyUid = targetAtPoint(event.clientX, event.clientY, '[data-enemy-id]:not(.is-defeated)')?.dataset.enemyId;
        if (enemyUid) {
          const animateMarch = triggerCardPresentation(current.cardUid, [enemyUid]);
          dispatch({ type: 'playCardOnEnemy', cardUid: current.cardUid, enemyUid, animateMarch });
        }
      } else if (currentDef?.target === 'skeleton') {
        const skeletonUid = targetAtPoint(event.clientX, event.clientY, '[data-skeleton-id]')?.dataset.skeletonId;
        if (skeletonUid) {
          triggerCardPresentation(current.cardUid, [], skeletonUid);
          dispatch({ type: 'playCardOnSkeleton', cardUid: current.cardUid, skeletonUid });
        } else {
          keepSelection = Math.hypot(event.clientX - current.pointerDownX, event.clientY - current.pointerDownY) < 8;
        }
      } else if (currentDef && !cardNeedsHandTarget(currentDef) && battlefieldContainsPoint(event.clientX, event.clientY)) {
        triggerCardPresentation(current.cardUid);
        dispatch({ type: 'playCard', cardUid: current.cardUid });
      }

      aimingRef.current = null;
      setAiming(null);
      setDragOverEnemyUid(null);
      setDragOverSkeletonUid(null);
      setDragOverBattlefield(false);
      if (!keepSelection) dispatch({ type: 'cancelSelection' });
    };

    const cancelAiming = () => {
      aimingRef.current = null;
      setAiming(null);
      setDragOverEnemyUid(null);
      setDragOverSkeletonUid(null);
      setDragOverBattlefield(false);
      dispatch({ type: 'cancelSelection' });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', cancelAiming);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', cancelAiming);
    };
  }, [state.enemies, state.hand, state.phase, state.player.mana, state.skeletons]);

  if (state.phase === 'menu') {
    const openCharacterMenu = (mode: BattleMode) => {
      void ensureMusic();
      runScreenTransition(() => {
        setPendingBattleMode(mode);
        setMenuView('character');
      });
    };

    const startSelectedBattle = () => {
      if (!pendingBattleMode) return;
      void ensureMusic();

      if (pendingBattleMode === 'training') {
        runScreenTransition(() => {
          setBattleMode('training');
          setMenuView('main');
          setPendingBattleMode(null);
          setRewardChoices([]);
          dispatch({ type: 'start', encounterId: 'training', characterId: selectedCharacterId });
        });
        return;
      }

      const progress = campaignProgress ?? createCampaignProgress(selectedCharacterId);
      const stage = GENERAL_STAGES[progress.stageIndex];
      runScreenTransition(() => {
        saveCampaignProgress(progress);
        setCampaignProgress(progress);
        setBattleMode('campaign');
        setMenuView('main');
        setPendingBattleMode(null);
        setRewardChoices([]);
        dispatch({
          type: 'start',
          encounterId: stage.encounterId,
          playerHp: progress.playerHp,
          deckCardIds: progress.deckCardIds,
          characterId: progress.characterId,
        });
      });
    };

    return (
      <>
        {menuView === 'character' && pendingBattleMode ? (
          <CharacterMenu
            mode={pendingBattleMode}
            savedCampaign={pendingBattleMode === 'campaign' ? campaignProgress : null}
            selectedCharacterId={pendingBattleMode === 'campaign' && campaignProgress
              ? campaignProgress.characterId
              : selectedCharacterId}
            musicOn={musicOn}
            isFullscreen={isFullscreen}
            onSelectCharacter={setSelectedCharacterId}
            onBack={() => {
              runScreenTransition(() => {
                setMenuView('main');
                setPendingBattleMode(null);
              });
            }}
            onConfirm={startSelectedBattle}
            onToggleMusic={() => void toggleMusic()}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        ) : (
          <Menu
            savedCampaign={campaignProgress}
            musicOn={musicOn}
            isFullscreen={isFullscreen}
            onToggleMusic={() => void toggleMusic()}
            onToggleFullscreen={() => void toggleFullscreen()}
            onStartTraining={() => openCharacterMenu('training')}
            onStartCampaign={() => openCharacterMenu('campaign')}
          />
        )}
        {screenTransition.active && (
          <ScreenTransition transitionKey={screenTransition.key} phase={screenTransition.phase} />
        )}
      </>
    );
  }

  const battleEnded = state.phase === 'won' || state.phase === 'lost';
  const targetMode = (selectedDef?.target ?? aimingDef?.target) === 'enemy';
  const skeletonTargetMode = selectedDef?.target === 'skeleton';
  const handTargetMode = selectedDef ? cardNeedsHandTarget(selectedDef) : false;
  const aimingShape = aiming ? aimingGeometry(aiming) : null;
  const skeletonAimingShape = skeletonAiming ? aimingGeometry(skeletonAiming) : null;
  const skeletonsBySlot = [...state.skeletons].sort((left, right) => left.slot - right.slot);

  return (
    <main
      ref={battleScreenRef}
      className={`battle-screen ${dragOverBattlefield ? 'is-battlefield-drop-ready' : ''}`}
      data-aiming-card={aimingDef?.id ?? ''}
      data-aiming-target={aimingDef?.target ?? ''}
      data-character-id={state.characterId}
      data-interaction-locked={interactionLocked ? 'true' : 'false'}
      aria-busy={interactionLocked}
    >
      <img className="battle-bg" src={BATTLEGROUND_IMAGE} alt="" />
      {necromancerCues.length > 0 && (
        <div className="necromancer-effect-layer">
          {necromancerCues.map((cue) => (
            <NecromancerEffect
              key={cue.id}
              cue={cue}
              onFinish={() => setNecromancerCues((current) => current.filter(({ id }) => id !== cue.id))}
            />
          ))}
        </div>
      )}

      <header ref={topBarRef} className="top-bar">
        {battleMode === 'campaign' && campaignStage && (
          <div className="campaign-stage">
            <span>一般模式</span>
            <strong>{campaignProgress!.stageIndex + 1}/{GENERAL_STAGES.length}</strong>
          </div>
        )}
        <div>
          <span>回合</span>
          <strong>{state.turn}</strong>
        </div>
        <div>
          <span>牌庫</span>
          <strong>{state.deck.length}</strong>
        </div>
        <div>
          <span>棄牌</span>
          <strong>{state.discard.length}</strong>
        </div>
        {state.delayed.length > 0 && (
          <div>
            <span>封存</span>
            <strong>{state.delayed.length}</strong>
          </div>
        )}
        <button
          type="button"
          aria-label="離開戰鬥，回到主選單"
          onClick={() => {
            void ensureMusic();
            runScreenTransition(() => {
              setBattleMode(null);
              setMenuView('main');
              setPendingBattleMode(null);
              setRewardChoices([]);
              dispatch({ type: 'returnToMenu' });
            });
          }}
        >
          <X size={18} />
          <span className="button-label">離開</span>
        </button>
        <InterfaceControls
          musicOn={musicOn}
          isFullscreen={isFullscreen}
          onToggleMusic={() => void toggleMusic()}
          onToggleFullscreen={() => void toggleFullscreen()}
        />
      </header>

      <section className="enemy-row" aria-label="敵人">
        {state.enemies.map((enemy) => (
          <EnemyCard
            key={enemy.uid}
            enemy={enemy}
            impact={enemyImpacts[enemy.uid]}
            selectable={targetMode}
            dragOver={dragOverEnemyUid === enemy.uid}
            onTarget={() => {
              if (interactionLockedRef.current || !state.selectedCardUid) return;
              const animateMarch = triggerCardPresentation(state.selectedCardUid, [enemy.uid]);
              dispatch({ type: 'playCardOnEnemy', cardUid: state.selectedCardUid, enemyUid: enemy.uid, animateMarch });
            }}
          />
        ))}
      </section>

      {state.characterId === 'necromancer' && (
        <section className="skeleton-row" aria-label="骷髏士兵">
          <link rel="preload" as="image" href={SKELETON_DEFEATED_IMAGE} />
          {skeletonsBySlot.map((skeleton) => (
            <button
              key={skeleton.uid}
              type="button"
              data-skeleton-id={skeleton.uid}
              data-slot={skeleton.slot}
              className={`skeleton-unit ${skeletonAiming?.skeletonUid === skeleton.uid ? 'is-dragging' : ''} ${skeleton.hasAttacked ? 'is-used' : ''} ${skeletonTargetMode ? 'is-targetable' : ''} ${dragOverSkeletonUid === skeleton.uid ? 'is-drag-over' : ''}`}
              aria-label={`骷髏士兵，生命 ${skeleton.hp}/${skeleton.maxHp}，存續 ${skeleton.remainingTurns} 回合，${skeleton.hasAttacked ? '本回合已攻擊' : '可拖曳攻擊敵人'}${state.skeletonGuardUid === skeleton.uid ? '，護衛' : ''}`}
              disabled={battleEnded || skeleton.hp <= 0 || (skeleton.hasAttacked && !skeletonTargetMode)}
              onClick={() => {
                if (!skeletonTargetMode || !state.selectedCardUid || interactionLockedRef.current) return;
                triggerCardPresentation(state.selectedCardUid, [], skeleton.uid);
                dispatch({ type: 'playSelectedOnSkeleton', skeletonUid: skeleton.uid });
              }}
              onPointerDown={(event) => {
                if (skeletonTargetMode) return;
                if (battleEnded || interactionLockedRef.current || aimingRef.current || skeletonAimingRef.current) return;
                if (!event.isPrimary || event.button !== 0 || skeleton.hasAttacked) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture?.(event.pointerId);
                const current = {
                  skeletonUid: skeleton.uid,
                  source: event.currentTarget,
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  x: event.clientX,
                  y: event.clientY,
                };
                skeletonAimingRef.current = current;
                setSkeletonAiming(current);
              }}
            >
              <img
                key={skeleton.hitCount ?? 0}
                className={skeleton.hitCount ? 'skeleton-art is-hit' : 'skeleton-art'}
                src={SKELETON_IMAGE}
                alt=""
                draggable={false}
              />
              <strong>{skeleton.hp}/{skeleton.maxHp}</strong>
              <small>{skeleton.remainingTurns}回合{state.skeletonGuardUid === skeleton.uid ? ' · 護衛' : ''}</small>
            </button>
          ))}
          {state.defeatedSkeletons.map((skeleton) => (
            <DefeatedSkeleton
              key={skeleton.uid}
              skeleton={skeleton}
              onFinish={() => dispatch({ type: 'clearSkeletonDefeat', skeletonUid: skeleton.uid })}
            />
          ))}
          {state.pendingSummonReplacementCardUid && (
            <div className="skeleton-replacement" role="dialog" aria-label="選擇要替換的骷髏">
              <strong>召喚已滿，選擇替換骷髏</strong>
              <div className="skeleton-replacement-options">
                {skeletonsBySlot.map((skeleton, index) => (
                  <button
                    key={skeleton.uid}
                    type="button"
                    className="skeleton-replace-button"
                    onClick={() => dispatch({ type: 'confirmSkeletonReplacement', skeletonUid: skeleton.uid })}
                  >
                    替換骷髏 {index + 1}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => {
                summonCueRef.current = null;
                dispatch({ type: 'cancelSkeletonReplacement' });
              }}>取消</button>
            </div>
          )}
        </section>
      )}

      <section className="player-hud" aria-label="玩家操作區">
        <div className="hero-row">
          <div className="hero-orb">
            <div className="hero-portrait">
              <img
                src={state.characterId === 'necromancer' ? NECROMANCER_PORTRAIT_IMAGE : HERO_IMAGE}
                alt={state.characterId === 'necromancer' ? '死靈法師' : '主角'}
              />
            </div>
            <div className="hero-health-bar">
              <Meter
                value={state.player.hp}
                max={state.player.maxHp}
                tone="hp"
                label="玩家生命"
              />
            </div>
          </div>
          <div className="hero-resource-stack" aria-label="玩家資源">
            <div className="mana-orb" aria-label={`魔力 ${state.player.mana}/${state.player.maxMana}`}>
              <span className="mana-icon-slot" aria-hidden="true">
                <img className="mana-icon" src={MANA_ICON_IMAGE} alt="" />
              </span>
              <strong>{state.player.mana}</strong>
              <span>/ {state.player.maxMana}</span>
            </div>
            <div
              className="element-triad"
              aria-label={`三相印記：火焰${state.player.elementMarks.includes('fire') ? '已點亮' : '未點亮'}、冰霜${state.player.elementMarks.includes('frost') ? '已點亮' : '未點亮'}、雷電${state.player.elementMarks.includes('lightning') ? '已點亮' : '未點亮'}`}
            >
              <span className={state.player.elementMarks.includes('fire') ? 'is-lit fire' : 'fire'} title="火焰印記">
                <Flame />
              </span>
              <span className={state.player.elementMarks.includes('frost') ? 'is-lit frost' : 'frost'} title="冰霜印記">
                <Snowflake />
              </span>
              <span className={state.player.elementMarks.includes('lightning') ? 'is-lit lightning' : 'lightning'} title="雷電印記">
                <Zap />
              </span>
            </div>
          </div>
        </div>

        <div
          key={`${state.encounterId}-${playerHit.key}`}
          className={`hero-chibi-stage ${playerHit.active ? 'is-hit' : ''}`}
        >
          {state.phase === 'lost' ? (
            <img
              className="hero-chibi is-defeated"
              src={state.characterId === 'necromancer' ? NECROMANCER_DEFEATED_IMAGE : HERO_CHIBI_DEFEATED_IMAGE}
              alt={state.characterId === 'necromancer' ? '陣亡的死靈法師' : '陣亡的秘法使'}
            />
          ) : (
            <span
              className="hero-idle-layer"
              role="img"
              aria-label={state.characterId === 'necromancer' ? '戰場上待機中的死靈法師' : '戰場上待機中的秘法使'}
            >
              <span className="hero-idle-orb-glow" aria-hidden="true" />
              <img
                className="hero-chibi"
                src={state.characterId === 'necromancer' ? NECROMANCER_BATTLE_IMAGE : HERO_CHIBI_IMAGE}
                alt=""
                draggable={false}
              />
            </span>
          )}
          {state.phase !== 'lost' && shieldFlash.active && (
            <span key={shieldFlash.key} className="hero-shield-flash" aria-hidden="true">
              <Shield />
            </span>
          )}
          {state.phase !== 'lost' && state.player.block > 0 && (
            <span className="hero-chibi-block" aria-label={`玩家護盾 ${state.player.block}`}>
              <Shield size={18} />
              <strong>{state.player.block}</strong>
            </span>
          )}
          {(state.player.focus > 0 || state.player.prismaticEcho > 0 || Boolean(state.player.skeletonContractBonus)) && (
            <div className="hero-buff-row" aria-label="持續增益">
              {state.player.focus > 0 && (
                <span className="hero-buff focus" aria-label={`魔力引導，攻擊傷害增加 ${state.player.focus}`}>
                  <img src={CARDS.C_006.image} alt="" />
                  魔力引導 +{state.player.focus}
                </span>
              )}
              {state.player.prismaticEcho > 0 && (
                <span className="hero-buff echo" aria-label={`稜鏡回聲，首次點亮元素獲得 ${state.player.prismaticEcho} 護盾`}>
                  <img src={CARDS.C_014.image} alt="" />
                  稜鏡回聲 +{state.player.prismaticEcho}
                </span>
              )}
              {Boolean(state.player.skeletonContractBonus) && (
                <span className="hero-buff echo">
                  <img src={CARDS.C_037.image} alt="" />
                  守墓契約
                </span>
              )}
            </div>
          )}
        </div>

        {(handTargetMode || skeletonTargetMode) && (
          <div className="hand-target-hint" role="status">
            {handTargetMode ? '選擇另一張手牌' : '選擇一隻骷髏'}
          </div>
        )}

        <section ref={handRowRef} className="hand-row" aria-label="手牌">
          {state.hand.map((card, index) => {
            const def = CARDS[card.cardId];
            const cost = getCardCost(state, card);
            const handTargetable = handTargetMode
              && !interactionLocked
              && state.selectedCardUid !== null
              && state.selectedCardUid !== card.uid;
            return (
              <HandCard
                key={card.uid}
                card={card}
                cost={cost}
                index={index}
                count={state.hand.length}
                selected={state.selectedCardUid === card.uid}
                playable={canPlayCard(state, card) && !interactionLocked}
                handTargetable={handTargetable}
                onPlay={(event) => {
                  if (interactionLockedRef.current) return;
                  if (handTargetable) {
                    if (state.selectedCardUid) {
                      triggerCardPresentation(state.selectedCardUid);
                    }
                    dispatch({ type: 'playSelectedOnCard', targetCardUid: card.uid });
                    return;
                  }

                  if (cardNeedsHandTarget(def) || (def.target === 'skeleton' && event.detail === 0)) {
                    dispatch({ type: 'selectCard', cardUid: card.uid });
                  }
                }}
                onAimStart={(event) => {
                  if (interactionLockedRef.current || skeletonAimingRef.current) return;
                  if (!event.isPrimary || event.button !== 0) {
                    return;
                  }

                  if (handTargetMode) {
                    return;
                  }

                  if (cardNeedsHandTarget(def)) {
                    return;
                  }

                  event.preventDefault();
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  const rect = event.currentTarget.getBoundingClientRect();
                  const startX = rect.left + rect.width / 2;
                  const startY = rect.top + 4;
                  const next = {
                    cardUid: card.uid,
                    pointerDownX: event.clientX,
                    pointerDownY: event.clientY,
                    startX,
                    startY,
                    x: event.clientX,
                    y: event.clientY,
                  };

                  aimingRef.current = next;
                  setAiming(next);
                  dispatch({ type: 'selectCard', cardUid: card.uid });
                }}
              />
            );
          })}
        </section>

        <aside className="action-stack" aria-label="回合操作">
          <button
            className="end-turn-button"
            type="button"
            disabled={battleEnded || interactionLocked}
            onClick={() => {
              if (interactionLockedRef.current) return;
              attackSequenceInProgressRef.current = true;
              updateInteractionLock(true);
              dispatch({ type: 'beginEnemyTurn' });
            }}
          >
            結束回合
          </button>
        </aside>
      </section>

      {showBattleResult && campaignWon && !finalCampaignWin && rewardChoices.length > 0 && (
        <RewardPanel
          cardIds={rewardChoices}
          hpBeforeHealing={state.player.hp}
          maxHp={state.player.maxHp}
          onChoose={(cardId) => {
            if (!campaignProgress) return;
            const nextProgress = advanceCampaign(campaignProgress, state.player.hp, cardId);
            const nextStage = GENERAL_STAGES[nextProgress.stageIndex];
            runScreenTransition(() => {
              saveCampaignProgress(nextProgress);
              setCampaignProgress(nextProgress);
              setRewardChoices([]);
              dispatch({
                type: 'start',
                encounterId: nextStage.encounterId,
                playerHp: nextProgress.playerHp,
                deckCardIds: nextProgress.deckCardIds,
                characterId: nextProgress.characterId,
              });
            });
          }}
        />
      )}

      {showBattleResult && battleEnded && (!campaignWon || finalCampaignWin) && (
        <div className="result-overlay">
          <section className="result-panel" role="status" aria-live="assertive">
            <h2>{finalCampaignWin ? '戰線勝利' : state.phase === 'won' ? '勝利' : '戰敗'}</h2>
            <p>
              {finalCampaignWin
                ? '五關戰線完成，最終 BOSS 已被擊敗。'
                : state.phase === 'won'
                  ? '這場打得漂亮。'
                  : battleMode === 'campaign'
                    ? '本次一般模式已結束，再整隊挑戰。'
                    : '重新整理節奏，再來一場。'}
            </p>
            <button
              type="button"
              onClick={() => {
                runScreenTransition(() => {
                  if (battleMode === 'campaign') {
                    clearCampaignProgress();
                    setCampaignProgress(null);
                  }
                  setBattleMode(null);
                  setMenuView('main');
                  setPendingBattleMode(null);
                  setRewardChoices([]);
                  dispatch({ type: 'returnToMenu' });
                });
              }}
            >
              回主選單
            </button>
          </section>
        </div>
      )}

      {aimingShape && (
        <svg className="aiming-arrow" aria-hidden="true">
          <path className="aiming-arrow-line" d={aimingShape.path} />
          <circle className="aiming-target-ring aiming-target-outer" cx={aimingShape.targetX} cy={aimingShape.targetY} r={aimingShape.targetRadius} />
          <circle className="aiming-target-ring aiming-target-inner" cx={aimingShape.targetX} cy={aimingShape.targetY} r={aimingShape.targetRadius * 0.48} />
          <line
            className="aiming-target-sight"
            x1={aimingShape.targetX - aimingShape.targetRadius * 1.45}
            y1={aimingShape.targetY}
            x2={aimingShape.targetX - aimingShape.targetRadius * 0.78}
            y2={aimingShape.targetY}
          />
          <line
            className="aiming-target-sight"
            x1={aimingShape.targetX + aimingShape.targetRadius * 0.78}
            y1={aimingShape.targetY}
            x2={aimingShape.targetX + aimingShape.targetRadius * 1.45}
            y2={aimingShape.targetY}
          />
          <line
            className="aiming-target-sight"
            x1={aimingShape.targetX}
            y1={aimingShape.targetY - aimingShape.targetRadius * 1.45}
            x2={aimingShape.targetX}
            y2={aimingShape.targetY - aimingShape.targetRadius * 0.78}
          />
          <line
            className="aiming-target-sight"
            x1={aimingShape.targetX}
            y1={aimingShape.targetY + aimingShape.targetRadius * 0.78}
            x2={aimingShape.targetX}
            y2={aimingShape.targetY + aimingShape.targetRadius * 1.45}
          />
          <circle className="aiming-target-dot" cx={aimingShape.targetX} cy={aimingShape.targetY} r={aimingShape.targetRadius * 0.14} />
        </svg>
      )}

      {skeletonAimingShape && (
        <svg className="aiming-arrow skeleton-aiming-arrow" aria-hidden="true">
          <path className="aiming-arrow-line" d={skeletonAimingShape.path} />
          <circle className="aiming-target-ring aiming-target-outer" cx={skeletonAimingShape.targetX} cy={skeletonAimingShape.targetY} r={skeletonAimingShape.targetRadius} />
          <circle className="aiming-target-ring aiming-target-inner" cx={skeletonAimingShape.targetX} cy={skeletonAimingShape.targetY} r={skeletonAimingShape.targetRadius * 0.48} />
          <line
            className="aiming-target-sight"
            x1={skeletonAimingShape.targetX - skeletonAimingShape.targetRadius * 1.45}
            y1={skeletonAimingShape.targetY}
            x2={skeletonAimingShape.targetX - skeletonAimingShape.targetRadius * 0.78}
            y2={skeletonAimingShape.targetY}
          />
          <line
            className="aiming-target-sight"
            x1={skeletonAimingShape.targetX + skeletonAimingShape.targetRadius * 0.78}
            y1={skeletonAimingShape.targetY}
            x2={skeletonAimingShape.targetX + skeletonAimingShape.targetRadius * 1.45}
            y2={skeletonAimingShape.targetY}
          />
          <line
            className="aiming-target-sight"
            x1={skeletonAimingShape.targetX}
            y1={skeletonAimingShape.targetY - skeletonAimingShape.targetRadius * 1.45}
            x2={skeletonAimingShape.targetX}
            y2={skeletonAimingShape.targetY - skeletonAimingShape.targetRadius * 0.78}
          />
          <line
            className="aiming-target-sight"
            x1={skeletonAimingShape.targetX}
            y1={skeletonAimingShape.targetY + skeletonAimingShape.targetRadius * 0.78}
            x2={skeletonAimingShape.targetX}
            y2={skeletonAimingShape.targetY + skeletonAimingShape.targetRadius * 1.45}
          />
          <circle className="aiming-target-dot" cx={skeletonAimingShape.targetX} cy={skeletonAimingShape.targetY} r={skeletonAimingShape.targetRadius * 0.14} />
        </svg>
      )}

      {screenTransition.active && (
        <ScreenTransition transitionKey={screenTransition.key} phase={screenTransition.phase} />
      )}
    </main>
  );
}
