import {
  useEffect,
  useMemo,
  useRef,
  useReducer,
  useState,
  type CSSProperties,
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
import { CARDS } from './data';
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
  getSpellGif,
  effectHasEnemyPresentation,
  playCardSound,
  playSound,
  type SpellVisual,
} from './game/presentation';
import {
  cardNeedsHandTarget,
  gameReducer,
  getCardCost,
  initialGameState,
} from './game/reducer';
import type { CardElement, CardInstance, EnemyState, Intent } from './types';

const HERO_IMAGE = '/hero-v4.webp';
const HERO_CHIBI_IMAGE = '/hero-chibi-v2.webp';
const HERO_CHIBI_DEFEATED_IMAGE = '/hero-chibi-defeated-v1.webp';
const MANA_ICON_IMAGE = '/mana-crystal-v1.webp';
const BATTLEGROUND_IMAGE = '/battleground-v2.webp';
const BATTLE_MUSIC_SOURCE = '/battlemusic.ogg';
const MENU_MUSIC_SOURCE = '/menu-bgm.ogg';
const CARD_RESOLUTION_LOCK_MS = 520;
const ENEMY_IMPACT_LOCK_MS = 1120;
const ENEMY_TURN_LOCK_MS = 520;

type BattleMode = 'training' | 'campaign';
type MenuView = 'main' | 'character';
type CharacterId = 'arcane-mage';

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
  startX: number;
  startY: number;
  x: number;
  y: number;
}

interface EnemyImpact {
  key: number;
  type: SpellVisual;
}

const aimingGeometry = (aiming: AimingState) => {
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

          {[1, 2].map((slot) => (
            <div className="menu-char-card is-locked" key={slot} aria-label="尚未開放的角色欄位">
              <Lock size={30} />
              <strong>角色擴充位</strong>
              <span>尚未開放</span>
            </div>
          ))}
        </div>

        <footer className="menu-char-footer">
          <div>
            <img src={HERO_CHIBI_IMAGE} alt="" />
            <span>
              <small>目前角色</small>
              <strong>秘法使</strong>
            </span>
          </div>
          <button className="menu-char-confirm" type="button" onClick={onConfirm}>
            使用秘法使開始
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
  const intent = intentLabel(enemy.intent);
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
  const spellGif = impact ? getSpellGif(impact.type) : null;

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
        : `${polymorphed ? `綿羊，原本是${enemy.name}` : enemy.name}，生命 ${enemy.hp}/${enemy.maxHp}，${visibleIntent.text}${enemy.block > 0 ? `，護盾 ${enemy.block}` : ''}`}
      onClick={() => {
        if (!defeated && selectable) onTarget();
      }}
      type="button"
    >
      <div className={`intent-pill ${visibleIntent.className}`}>
        <IntentIcon size={16} />
        {visibleIntent.amount !== null && <span>{visibleIntent.amount}</span>}
      </div>

      <div ref={artCropRef} className="enemy-art-crop">
        <img
          className={`enemy-art ${defeated ? 'is-defeated-art' : ''} ${polymorphed && !defeated ? 'is-polymorphed-art' : ''}`}
          src={artSource}
          alt={defeated ? `${enemy.name}陣亡` : polymorphed ? `${enemy.name}變成的綿羊` : enemy.name}
          draggable={false}
        />
        {impact && (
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
  affordable,
  handTargetable,
  onPlay,
  onAimStart,
}: {
  card: CardInstance;
  cost: number;
  index: number;
  count: number;
  selected: boolean;
  affordable: boolean;
  handTargetable: boolean;
  onPlay: () => void;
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
      disabled={!affordable && !handTargetable}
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
  onChoose,
}: {
  cardIds: string[];
  hpBeforeHealing: number;
  onChoose: (cardId: string) => void;
}) {
  return (
    <div className="result-overlay">
      <section className="result-panel reward-panel" role="status" aria-live="assertive">
        <h2>選擇獎勵</h2>
        <p>生命恢復 {Math.min(CAMPAIGN_HEAL_AMOUNT, 64 - hpBeforeHealing)} 點</p>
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
  const impactNonceRef = useRef(0);
  const impactTimersRef = useRef<number[]>([]);
  const [playerHit, setPlayerHit] = useState({ active: false, key: 0 });
  const playerHitTimerRef = useRef<number | null>(null);
  const previousEnemyHpRef = useRef<Record<string, number>>({});
  const previousPhaseRef = useRef(state.phase);
  const [showBattleResult, setShowBattleResult] = useState(false);
  const previousBlockRef = useRef(state.player.block);
  const [shieldFlash, setShieldFlash] = useState({ active: false, key: 0 });
  const [aiming, setAiming] = useState<AimingState | null>(null);
  const aimingRef = useRef<AimingState | null>(null);
  const [dragOverEnemyUid, setDragOverEnemyUid] = useState<string | null>(null);
  const [dragOverBattlefield, setDragOverBattlefield] = useState(false);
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

  const lockInteractionsFor = (duration: number) => {
    interactionLockedRef.current = true;
    setInteractionLocked(true);
    if (interactionLockTimerRef.current !== null) {
      window.clearTimeout(interactionLockTimerRef.current);
    }
    interactionLockTimerRef.current = window.setTimeout(() => {
      interactionLockedRef.current = false;
      setInteractionLocked(false);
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

  const triggerCardPresentation = (cardUid: string, requestedEnemyUids: string[] = []) => {
    const card = state.hand.find((item) => item.uid === cardUid);
    if (!card) return;

    const def = CARDS[card.cardId];
    if (state.player.mana < getCardCost(state, card)) return;

    const hasEnemyPresentation = def.effects.some(effectHasEnemyPresentation);
    lockInteractionsFor(hasEnemyPresentation ? ENEMY_IMPACT_LOCK_MS : CARD_RESOLUTION_LOCK_MS);
    playCardSound(def.element, def.soundSlot);
    if (def.effects.some((effect) => effect.type === 'selfDamage')) {
      triggerPlayerHit();
    }

    if (!hasEnemyPresentation) return;

    const enemyUids = def.target === 'allEnemies'
      ? state.enemies.filter((enemy) => enemy.hp > 0).map((enemy) => enemy.uid)
      : requestedEnemyUids.filter((uid) => state.enemies.some((enemy) => enemy.uid === uid && enemy.hp > 0));
    if (enemyUids.length === 0) return;

    const key = impactNonceRef.current + 1;
    impactNonceRef.current = key;
    const impact = { key, type: getCardVisual(def.element) };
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
    }, 1120));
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
    previousEnemyHpRef.current = Object.fromEntries(state.enemies.map((enemy) => [enemy.uid, enemy.hp]));
  }, [state.encounterId]);

  useEffect(() => {
    const previousHp = previousEnemyHpRef.current;
    state.enemies.forEach((enemy) => {
      if ((previousHp[enemy.uid] ?? enemy.hp) > 0 && enemy.hp === 0) {
        playSound('enemyDefeat');
      }
    });
    previousEnemyHpRef.current = Object.fromEntries(state.enemies.map((enemy) => [enemy.uid, enemy.hp]));
  }, [state.enemies]);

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
      setRewardChoices(createRewardChoices());
    }

    if ((battleMode === 'campaign' && state.phase === 'lost') || finalCampaignWin) {
      clearCampaignProgress();
    }
  }, [battleMode, campaignWon, finalCampaignWin, rewardChoices.length, state.phase]);

  useEffect(() => {
    const gainedBlock = state.player.block > previousBlockRef.current;
    previousBlockRef.current = state.player.block;
    if (!gainedBlock) {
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

    const enemyAtPoint = (x: number, y: number) => {
      const enemyElement = document
        .elementsFromPoint(x, y)
        .find((element) => element instanceof HTMLElement && element.closest('[data-enemy-id]'));

      const enemy = enemyElement instanceof HTMLElement ? enemyElement.closest<HTMLElement>('[data-enemy-id]') : null;
      return enemy?.classList.contains('is-defeated') ? null : enemy;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const current = aimingRef.current;
      if (!current || interactionLockedRef.current) return;

      const targetEnemy = enemyAtPoint(event.clientX, event.clientY);
      const currentCard = state.hand.find((card) => card.uid === current.cardUid);
      const currentDef = currentCard ? CARDS[currentCard.cardId] : null;
      const needsEnemy = currentDef?.target === 'enemy';
      setDragOverEnemyUid(needsEnemy ? targetEnemy?.dataset.enemyId ?? null : null);
      setDragOverBattlefield(
        Boolean(currentDef && !needsEnemy && !cardNeedsHandTarget(currentDef)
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
      const targetEnemy = enemyAtPoint(event.clientX, event.clientY);
      const currentCard = state.hand.find((card) => card.uid === current.cardUid);
      const currentDef = currentCard ? CARDS[currentCard.cardId] : null;

      if (currentDef?.target === 'enemy' && targetEnemy?.dataset.enemyId) {
        triggerCardPresentation(current.cardUid, [targetEnemy.dataset.enemyId]);
        dispatch({ type: 'playCardOnEnemy', cardUid: current.cardUid, enemyUid: targetEnemy.dataset.enemyId });
      } else if (
        currentDef
        && currentDef.target !== 'enemy'
        && !cardNeedsHandTarget(currentDef)
        && battlefieldContainsPoint(event.clientX, event.clientY)
      ) {
        triggerCardPresentation(current.cardUid);
        dispatch({ type: 'playCard', cardUid: current.cardUid });
      }

      aimingRef.current = null;
      setAiming(null);
      setDragOverEnemyUid(null);
      setDragOverBattlefield(false);
      dispatch({ type: 'cancelSelection' });
    };

    const cancelAiming = () => {
      aimingRef.current = null;
      setAiming(null);
      setDragOverEnemyUid(null);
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
  }, [state.enemies, state.hand, state.player.mana]);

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
          dispatch({ type: 'start', encounterId: 'training' });
        });
        return;
      }

      const progress = campaignProgress ?? createCampaignProgress();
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
        });
      });
    };

    return (
      <>
        {menuView === 'character' && pendingBattleMode ? (
          <CharacterMenu
            mode={pendingBattleMode}
            savedCampaign={campaignProgress}
            selectedCharacterId={selectedCharacterId}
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
  const handTargetMode = selectedDef ? cardNeedsHandTarget(selectedDef) : false;
  const aimingShape = aiming ? aimingGeometry(aiming) : null;

  return (
    <main
      ref={battleScreenRef}
      className={`battle-screen ${dragOverBattlefield ? 'is-battlefield-drop-ready' : ''}`}
      data-aiming-card={aimingDef?.id ?? ''}
      data-aiming-target={aimingDef?.target ?? ''}
      data-interaction-locked={interactionLocked ? 'true' : 'false'}
      aria-busy={interactionLocked}
    >
      <img className="battle-bg" src={BATTLEGROUND_IMAGE} alt="" />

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
              if (state.selectedCardUid) {
                triggerCardPresentation(state.selectedCardUid, [enemy.uid]);
              }
              dispatch({ type: 'playSelectedOnEnemy', enemyUid: enemy.uid });
            }}
          />
        ))}
      </section>

      <section className="player-hud" aria-label="玩家操作區">
        <div className="hero-row">
          <div className="hero-orb">
            <div className="hero-portrait">
              <img src={HERO_IMAGE} alt="主角" />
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
              src={HERO_CHIBI_DEFEATED_IMAGE}
              alt="陣亡的秘法使"
            />
          ) : (
            <span
              className="hero-idle-layer"
              role="img"
              aria-label="戰場上待機中的秘法使"
            >
              <span className="hero-idle-orb-glow" aria-hidden="true" />
              <img className="hero-chibi" src={HERO_CHIBI_IMAGE} alt="" draggable={false} />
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
          {(state.player.focus > 0 || state.player.prismaticEcho > 0) && (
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
            </div>
          )}
        </div>

        {handTargetMode && (
          <div className="hand-target-hint" role="status">
            選擇另一張手牌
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
                affordable={state.player.mana >= cost && !battleEnded && !interactionLocked}
                handTargetable={handTargetable}
                onPlay={() => {
                  if (interactionLockedRef.current) return;
                  if (handTargetable) {
                    if (state.selectedCardUid) {
                      triggerCardPresentation(state.selectedCardUid);
                    }
                    dispatch({ type: 'playSelectedOnCard', targetCardUid: card.uid });
                    return;
                  }

                  if (cardNeedsHandTarget(def)) {
                    dispatch({ type: 'selectCard', cardUid: card.uid });
                  }
                }}
                onAimStart={(event) => {
                  if (interactionLockedRef.current) return;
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
              lockInteractionsFor(ENEMY_TURN_LOCK_MS);
              if (state.enemies.some(
                (enemy) => enemy.hp > 0
                  && enemy.polymorphTurns === 0
                  && enemy.intent.type === 'attack'
              )) {
                triggerPlayerHit();
              }
              dispatch({ type: 'endTurn' });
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

      {screenTransition.active && (
        <ScreenTransition transitionKey={screenTransition.key} phase={screenTransition.phase} />
      )}
    </main>
  );
}
