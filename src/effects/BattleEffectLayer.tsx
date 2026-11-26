import { useEffect, useRef } from 'react';
import { Application, Assets, Container, Sprite, Texture } from 'pixi.js';
import { playSound } from '../game/presentation';
import {
  BATTLE_EFFECT_EVENT,
  FIRE_PROJECTILE_DURATION,
  type BattleEffect,
} from './battle-effects';

const FIRE_TEXTURES = {
  core: '/vfx/fire/fire-core.webp',
  trail: '/vfx/fire/fire-trail.webp',
  spark: '/vfx/fire/ember-spark.webp',
  impact: '/vfx/fire/impact-flash.webp',
  smoke: '/vfx/fire/smoke-puff.webp',
} as const;

interface FadingSprite {
  sprite: Sprite;
  age: number;
  lifetime: number;
  startScale: number;
  endScale: number;
  velocityX: number;
  velocityY: number;
  rotationSpeed: number;
  startAlpha: number;
}

const centerOf = (element: Element | null) => {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

const easeInCubic = (value: number) => value ** 3;

export function BattleEffectLayer() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    const effectHost = host;

    let application: Application | null = null;
    let disposed = false;
    let removeEffectListener: (() => void) | null = null;

    async function startPixi() {
      const app = new Application();
      await app.init({
        backgroundAlpha: 0,
        antialias: true,
        resizeTo: window,
        preference: 'webgl',
      });
      await Assets.load(Object.values(FIRE_TEXTURES));

      if (disposed) {
        app.destroy(true, { children: true });
        return;
      }

      application = app;
      effectHost.appendChild(app.canvas);

      const smokeLayer = new Container();
      const projectileLayer = new Container();
      const glowLayer = new Container();
      const sparkLayer = new Container();
      projectileLayer.blendMode = 'add';
      glowLayer.blendMode = 'add';
      sparkLayer.blendMode = 'add';
      app.stage.addChild(smokeLayer, projectileLayer, glowLayer, sparkLayer);

      const fadingSprites: FadingSprite[] = [];

      const addFadingSprite = ({
        texture,
        layer,
        x,
        y,
        lifetime,
        startScale,
        endScale,
        rotation = 0,
        rotationSpeed = 0,
        velocityX = 0,
        velocityY = 0,
        startAlpha = 1,
      }: {
        texture: Texture;
        layer: Container;
        x: number;
        y: number;
        lifetime: number;
        startScale: number;
        endScale: number;
        rotation?: number;
        rotationSpeed?: number;
        velocityX?: number;
        velocityY?: number;
        startAlpha?: number;
      }) => {
        const sprite = new Sprite(texture);
        sprite.anchor.set(0.5);
        sprite.position.set(x, y);
        sprite.rotation = rotation;
        sprite.alpha = startAlpha;
        sprite.scale.set(startScale);
        layer.addChild(sprite);
        fadingSprites.push({
          sprite,
          age: 0,
          lifetime,
          startScale,
          endScale,
          velocityX,
          velocityY,
          rotationSpeed,
          startAlpha,
        });
      };

      const createImpact = (x: number, y: number, intensity: 'spark' | 'fireball') => {
        const size = intensity === 'fireball' ? 1 : 0.7;
        playSound('spellFire', intensity === 'fireball' ? 0.86 : 0.72);
        addFadingSprite({
          texture: Texture.from(FIRE_TEXTURES.impact),
          layer: glowLayer,
          x,
          y,
          lifetime: 240,
          startScale: 0.08 * size,
          endScale: 0.72 * size,
        });
        addFadingSprite({
          texture: Texture.from(FIRE_TEXTURES.smoke),
          layer: smokeLayer,
          x,
          y: y - 8,
          lifetime: 620,
          startScale: 0.12 * size,
          endScale: 0.38 * size,
          velocityY: -0.035,
          startAlpha: 0.78,
        });

        const sparkCount = intensity === 'fireball' ? 24 : 14;
        for (let index = 0; index < sparkCount; index += 1) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 0.22 + Math.random() * 0.42;
          addFadingSprite({
            texture: Texture.from(FIRE_TEXTURES.spark),
            layer: sparkLayer,
            x,
            y,
            lifetime: 300 + Math.random() * 260,
            startScale: (0.035 + Math.random() * 0.035) * size,
            endScale: 0.006,
            rotation: angle + 0.55,
            rotationSpeed: (Math.random() - 0.5) * 0.004,
            velocityX: Math.cos(angle) * speed,
            velocityY: Math.sin(angle) * speed,
          });
        }
      };

      const playFireProjectile = (
        targetEnemyUid: string,
        intensity: 'spark' | 'fireball',
      ) => {
        const source = centerOf(document.querySelector('.hero-chibi-stage'));
        const target = centerOf(document.querySelector(
          `[data-enemy-id="${CSS.escape(targetEnemyUid)}"] .enemy-art-crop`,
        ));
        if (!source || !target) return;

        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
          createImpact(target.x, target.y, intensity);
          return;
        }

        const size = intensity === 'fireball' ? 1 : 0.72;
        const projectile = new Container();
        const trail = new Sprite(Texture.from(FIRE_TEXTURES.trail));
        const core = new Sprite(Texture.from(FIRE_TEXTURES.core));
        // Pin the bright head to the fireball. The extra half-turn below keeps
        // the long wispy end behind the projectile, pointing at the caster.
        trail.anchor.set(0.12, 0.72);
        trail.alpha = 0.72;
        trail.blendMode = 'add';
        core.anchor.set(0.5);
        core.blendMode = 'add';
        trail.scale.set(0.26 * size);
        core.scale.set(0.17 * size);
        projectile.addChild(trail, core);
        projectile.position.set(source.x, source.y - 45);
        projectileLayer.addChild(projectile);

        const start = { x: projectile.x, y: projectile.y };
        const end = { x: target.x, y: target.y };
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        projectile.rotation = angle + 0.55 + Math.PI;
        const duration = FIRE_PROJECTILE_DURATION[intensity];
        let elapsed = 0;
        let sparkTimer = 0;

        const updateProjectile = (ticker: { deltaMS: number }) => {
          elapsed += ticker.deltaMS;
          sparkTimer += ticker.deltaMS;
          const progress = Math.min(1, elapsed / duration);
          const eased = easeInCubic(progress);
          const arc = Math.sin(progress * Math.PI) * (intensity === 'fireball' ? 30 : 18);
          projectile.x = start.x + ((end.x - start.x) * eased);
          projectile.y = start.y + ((end.y - start.y) * eased) - arc;
          const pulse = 1 + Math.sin(elapsed * 0.025) * 0.07;
          core.scale.set(0.17 * size * pulse);

          if (sparkTimer >= 55) {
            sparkTimer = 0;
            addFadingSprite({
              texture: Texture.from(FIRE_TEXTURES.spark),
              layer: sparkLayer,
              x: projectile.x - Math.cos(angle) * 22,
              y: projectile.y - Math.sin(angle) * 22,
              lifetime: 260,
              startScale: 0.035 * size,
              endScale: 0.005,
              rotation: angle + 0.55 + Math.PI,
              velocityX: -Math.cos(angle) * 0.05,
              velocityY: -0.025,
            });
          }

          if (progress >= 1) {
            app.ticker.remove(updateProjectile);
            projectile.removeFromParent();
            projectile.destroy({ children: true });
            createImpact(end.x, end.y, intensity);
          }
        };
        app.ticker.add(updateProjectile);
      };

      app.ticker.add((ticker) => {
        for (let index = fadingSprites.length - 1; index >= 0; index -= 1) {
          const item = fadingSprites[index];
          item.age += ticker.deltaMS;
          const progress = Math.min(1, item.age / item.lifetime);
          item.sprite.x += item.velocityX * ticker.deltaMS;
          item.sprite.y += item.velocityY * ticker.deltaMS;
          item.sprite.rotation += item.rotationSpeed * ticker.deltaMS;
          const scale = item.startScale + ((item.endScale - item.startScale) * progress);
          item.sprite.scale.set(scale);
          item.sprite.alpha = item.startAlpha * (1 - (progress ** 1.6));
          if (progress >= 1) {
            item.sprite.removeFromParent();
            item.sprite.destroy();
            fadingSprites.splice(index, 1);
          }
        }
      });

      const onBattleEffect = (event: Event) => {
        const effect = (event as CustomEvent<BattleEffect>).detail;
        if (effect.type === 'fireProjectile') {
          playFireProjectile(effect.targetEnemyUid, effect.intensity);
        }
      };
      window.addEventListener(BATTLE_EFFECT_EVENT, onBattleEffect);
      removeEffectListener = () => window.removeEventListener(BATTLE_EFFECT_EVENT, onBattleEffect);
    }

    void startPixi();
    return () => {
      disposed = true;
      removeEffectListener?.();
      application?.destroy(true, { children: true });
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-testid="battle-effect-layer"
      style={{ position: 'fixed', inset: 0, zIndex: 1000, pointerEvents: 'none' }}
    />
  );
}
