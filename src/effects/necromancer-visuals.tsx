import { useEffect, useState } from 'react';
import './necromancer-visuals.css';

export type NecromancerVisual =
  | 'raise-skeleton' | 'bone-cohort' | 'undying-strike' | 'withering-touch'
  | 'bone-shield' | 'fading-breath' | 'undead-resonance'
  | 'bone-spear' | 'bone-rain' | 'soul-harvest' | 'corpse-burst'
  | 'bone-mending' | 'bone-bulwark' | 'boneguard' | 'grave-call'
  | 'soul-trade' | 'crypt-seal' | 'grave-pact' | 'bone-march';

type Cue = { visual: NecromancerVisual; target: 'enemies' | 'skeleton' | 'skeletons' | 'hero' };

type CardVisual = { cues?: readonly Cue[]; summon?: NecromancerVisual; recoil?: boolean; shield?: boolean };

export const NECROMANCER_CARD_VISUALS: Partial<Record<string, CardVisual>> = {
  C_020: { summon: 'raise-skeleton' },
  C_021: { summon: 'bone-cohort' },
  C_022: { cues: [{ visual: 'undying-strike', target: 'enemies' }], recoil: true },
  C_023: { cues: [{ visual: 'withering-touch', target: 'enemies' }], recoil: true },
  C_024: { cues: [{ visual: 'bone-shield', target: 'hero' }], shield: true },
  C_025: { cues: [{ visual: 'fading-breath', target: 'enemies' }], recoil: true },
  C_026: { cues: [{ visual: 'undead-resonance', target: 'skeletons' }] },
  C_027: { cues: [{ visual: 'bone-spear', target: 'enemies' }], recoil: true },
  C_028: { cues: [{ visual: 'bone-rain', target: 'enemies' }], recoil: true },
  C_029: { cues: [{ visual: 'soul-harvest', target: 'enemies' }], recoil: true },
  C_030: { cues: [{ visual: 'corpse-burst', target: 'skeleton' }, { visual: 'corpse-burst', target: 'enemies' }], recoil: true },
  C_031: { cues: [{ visual: 'bone-mending', target: 'skeleton' }] },
  C_032: { cues: [{ visual: 'bone-bulwark', target: 'hero' }], shield: true },
  C_033: { cues: [{ visual: 'boneguard', target: 'skeleton' }] },
  C_034: { summon: 'grave-call' },
  C_035: { cues: [{ visual: 'soul-trade', target: 'skeleton' }, { visual: 'soul-trade', target: 'hero' }] },
  C_036: { cues: [{ visual: 'crypt-seal', target: 'enemies' }] },
  C_037: { cues: [{ visual: 'grave-pact', target: 'hero' }] },
  C_038: {}, // Each marching skeleton emits its own cue at contact.
};

export interface NecromancerCuePosition {
  id: number;
  visual: NecromancerVisual;
  x: number;
  y: number;
}

const gifCache = new Map<NecromancerVisual, Promise<string | null>>();

const loadGif = (visual: NecromancerVisual) => {
  const cached = gifCache.get(visual);
  if (cached) return cached;

  const loading = fetch(`/spell-gif/necromancer/${visual}-v3.gif`).then(async (response) => {
    if (!response.ok) throw new Error('Could not load necromancer effect');
    const clip = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const data = String(reader.result);
        resolve(data.slice(data.indexOf(',') + 1));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(clip);
    });
  }).catch(() => {
    gifCache.delete(visual);
    return null;
  });
  gifCache.set(visual, loading);
  return loading;
};

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const preloadNecromancerGif = (visual: NecromancerVisual) => {
  if (!prefersReducedMotion()) void loadGif(visual);
};

export function NecromancerEffect({ cue, onFinish }: { cue: NecromancerCuePosition; onFinish: () => void }) {
  const [gifSource, setGifSource] = useState<string | null>();

  useEffect(() => {
    if (prefersReducedMotion()) {
      setGifSource(null);
      return;
    }

    let active = true;
    void loadGif(cue.visual).then((encoded) => {
      if (!active) return;
      // Give overlapping copies independent playback from the same downloaded bytes.
      setGifSource(encoded ? `data:image/gif;name=cue-${cue.id};base64,${encoded}` : null);
    });
    return () => { active = false; };
  }, [cue.id, cue.visual]);

  return (
    <span
      className={`necromancer-effect${gifSource === undefined ? ' is-loading' : ''}`}
      data-necromancer-effect={cue.visual}
      aria-hidden="true"
      style={{ left: `${cue.x}%`, top: `${cue.y}%` }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onFinish();
      }}
    >
      {gifSource && <img className="necromancer-effect-gif" src={gifSource} alt="" draggable={false} />}
      {gifSource === null && <span className="necromancer-effect-core" />}
    </span>
  );
}
