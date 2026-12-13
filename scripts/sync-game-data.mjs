import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateGameContent } from './validate-game-content.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databaseDir = resolve(projectRoot, 'data');
const databasePath = resolve(databaseDir, 'cardgame.sqlite');
const generatedDir = resolve(projectRoot, 'src', 'generated');
const generatedPath = resolve(generatedDir, 'game-data.ts');

await mkdir(databaseDir, { recursive: true });
await mkdir(generatedDir, { recursive: true });

// database/schema.sql + database/seed.sql are the only content source of truth.
// SQLite is a disposable local cache, rebuilt every time to prevent stale rows
// from silently overriding the checked-in SQL data.
await rm(databasePath, { force: true });

const database = new DatabaseSync(databasePath);
database.exec('PRAGMA foreign_keys = ON');
database.exec(await readFile(resolve(projectRoot, 'database', 'schema.sql'), 'utf8'));
database.exec(await readFile(resolve(projectRoot, 'database', 'seed.sql'), 'utf8'));

const cardRows = database.prepare(`
  SELECT id, name, cost, kind, target, element, sound_slot, description, image
  FROM cards
  WHERE is_enabled = 1
  ORDER BY id
`).all();
const cardEffectRows = database.prepare(`
  SELECT card_id, position, effect_type, amount
  FROM card_effects
  ORDER BY card_id, position
`).all();
const monsterRows = database.prepare(`
  SELECT id, name, max_hp, default_image, death_image
  FROM monsters
  WHERE is_enabled = 1
  ORDER BY id
`).all();
const monsterImageRows = database.prepare(`
  SELECT monster_id, position, image
  FROM monster_images
  ORDER BY monster_id, position
`).all();
const monsterIntentRows = database.prepare(`
  SELECT monster_id, position, intent_type, amount
  FROM monster_intents
  ORDER BY monster_id, position
`).all();
const starterDeckRows = database.prepare(`
  SELECT position, card_id
  FROM starter_deck
  ORDER BY position
`).all();
const necromancerStarterDeckRows = database.prepare(`
  SELECT position, card_id
  FROM necromancer_starter_deck
  ORDER BY position
`).all();
const rewardPoolRows = database.prepare(`
  SELECT card_id, weight
  FROM reward_pool
  ORDER BY card_id
`).all();
const necromancerRewardPoolRows = database.prepare(`
  SELECT card_id, weight
  FROM necromancer_reward_pool
  ORDER BY card_id
`).all();
const encounterRows = database.prepare(`
  SELECT id, name, subtitle
  FROM encounters
  WHERE is_enabled = 1
  ORDER BY rowid
`).all();
const encounterEnemyRows = database.prepare(`
  SELECT encounter_id, position, monster_id
  FROM encounter_enemies
  ORDER BY encounter_id, position
`).all();

const cardEffects = Map.groupBy(cardEffectRows, (row) => row.card_id);
const monsterImages = Map.groupBy(monsterImageRows, (row) => row.monster_id);
const monsterIntents = Map.groupBy(monsterIntentRows, (row) => row.monster_id);
const encounterEnemies = Map.groupBy(encounterEnemyRows, (row) => row.encounter_id);

const cards = Object.fromEntries(
  cardRows.map((row) => [
    row.id,
    {
      id: row.id,
      name: row.name,
      cost: row.cost,
      kind: row.kind,
      target: row.target,
      element: row.element,
      soundSlot: row.sound_slot,
      text: row.description,
      effects: (cardEffects.get(row.id) ?? []).map((effect) => ({
        type: effect.effect_type,
        amount: effect.amount,
      })),
      image: row.image,
    },
  ]),
);

const monsters = Object.fromEntries(
  monsterRows.map((row) => {
    const images = (monsterImages.get(row.id) ?? []).map((item) => item.image);
    return [
      row.id,
      {
        id: row.id,
        name: row.name,
        maxHp: row.max_hp,
        image: row.default_image,
        images: images.length > 0 ? images : [row.default_image],
        deathImage: row.death_image,
        pattern: (monsterIntents.get(row.id) ?? []).map((intent) => ({
          type: intent.intent_type,
          amount: intent.amount,
        })),
      },
    ];
  }),
);

const starterDeck = starterDeckRows.map((row) => row.card_id);
const necromancerStarterDeck = necromancerStarterDeckRows.map((row) => row.card_id);
const toReward = (row) => ({
  cardId: row.card_id,
  weight: row.weight,
});
const rewardPool = rewardPoolRows.map(toReward);
const necromancerRewardPool = necromancerRewardPoolRows.map(toReward);
const encounters = encounterRows.map((row) => ({
  id: row.id,
  name: row.name,
  subtitle: row.subtitle,
  enemyIds: (encounterEnemies.get(row.id) ?? []).map((item) => item.monster_id),
}));

await validateGameContent({
  cards,
  monsters,
  starterDeck,
  necromancerStarterDeck,
  rewardPool,
  necromancerRewardPool,
  encounters,
  projectRoot,
});

const generatedSource = `/* 此檔案由 scripts/sync-game-data.mjs 從 database/schema.sql 與 database/seed.sql 產生，請勿手動編輯。 */

import type { CardDef, EncounterDef, EnemyDef, RewardPoolEntry } from '../types';

export const GENERATED_CARDS = ${JSON.stringify(cards, null, 2)} as const satisfies Readonly<Record<string, CardDef>>;

export const GENERATED_STARTER_DECK = ${JSON.stringify(starterDeck, null, 2)} as const satisfies readonly string[];

export const GENERATED_NECROMANCER_STARTER_DECK = ${JSON.stringify(necromancerStarterDeck, null, 2)} as const satisfies readonly string[];

export const GENERATED_REWARD_POOL = ${JSON.stringify(rewardPool, null, 2)} as const satisfies readonly RewardPoolEntry[];

export const GENERATED_NECROMANCER_REWARD_POOL = ${JSON.stringify(necromancerRewardPool, null, 2)} as const satisfies readonly RewardPoolEntry[];

export const GENERATED_ENEMIES = ${JSON.stringify(monsters, null, 2)} as const satisfies Readonly<Record<string, EnemyDef>>;

export const GENERATED_ENCOUNTERS = ${JSON.stringify(encounters, null, 2)} as const satisfies readonly EncounterDef[];
`;

await writeFile(generatedPath, generatedSource, 'utf8');
database.close();

console.log(`已同步 ${cardRows.length} 張卡牌、${monsterRows.length} 種怪物與 ${encounterRows.length} 個關卡。`);
