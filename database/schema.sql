PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cost INTEGER NOT NULL CHECK (cost >= 0),
  kind TEXT NOT NULL CHECK (kind IN ('attack', 'skill', 'power')),
  target TEXT NOT NULL CHECK (target IN ('enemy', 'allEnemies', 'self', 'skeleton')),
  element TEXT NOT NULL DEFAULT 'arcane' CHECK (
    element IN ('fire', 'frost', 'lightning', 'earth', 'arcane')
  ),
  sound_slot TEXT CHECK (
    sound_slot IS NULL OR sound_slot IN (
      'spellFire',
      'spellFrost',
      'spellLightning',
      'spellStone',
      'spellArcane',
      'shadowAttack',
      'shadowArise'
    )
  ),
  description TEXT NOT NULL,
  image TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1))
);

CREATE TABLE IF NOT EXISTS card_effects (
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  effect_type TEXT NOT NULL CHECK (
    effect_type IN (
      'damage',
      'block',
      'draw',
      'drawFromDeck',
      'mana',
      'selfDamage',
      'focus',
      'drawIfFirstElement',
      'discountLightningIfPreviousFire',
      'damageIfPreviousFrost',
      'prismaticEcho',
      'dismantle',
      'delay',
      'spendManaBlock',
      'damagePerElement',
      'resonanceRefund',
      'clearElementMarks',
      'polymorph',
      'exhaustSelf',
      'summonSkeleton',
      'summonSkeletonPair',
      'skeletonDamageBonus',
      'stripBlock',
      'damageWithSkeletons',
      'healOnKill',
      'sacrificeSkeleton',
      'damageAllEnemies',
      'healSkeleton',
      'extendSkeleton',
      'blockPerSkeleton',
      'guardWithSkeleton',
      'summonSkeletonIfAlone',
      'sealAttack',
      'skeletonContract',
      'skeletonMarch'
    )
  ),
  amount INTEGER NOT NULL,
  PRIMARY KEY (card_id, position)
);

CREATE TABLE IF NOT EXISTS monsters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  max_hp INTEGER NOT NULL CHECK (max_hp > 0),
  default_image TEXT NOT NULL,
  death_image TEXT,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1))
);

CREATE TABLE IF NOT EXISTS monster_images (
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  image TEXT NOT NULL,
  PRIMARY KEY (monster_id, position),
  UNIQUE (monster_id, image)
);

CREATE TABLE IF NOT EXISTS monster_intents (
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  intent_type TEXT NOT NULL CHECK (intent_type IN ('attack', 'block')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  PRIMARY KEY (monster_id, position)
);

CREATE TABLE IF NOT EXISTS starter_deck (
  position INTEGER PRIMARY KEY CHECK (position >= 0),
  card_id TEXT NOT NULL REFERENCES cards(id)
);

CREATE TABLE IF NOT EXISTS necromancer_starter_deck (
  position INTEGER PRIMARY KEY CHECK (position >= 0),
  card_id TEXT NOT NULL REFERENCES cards(id)
);

CREATE TABLE IF NOT EXISTS reward_pool (
  card_id TEXT PRIMARY KEY REFERENCES cards(id),
  weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0)
);

CREATE TABLE IF NOT EXISTS necromancer_reward_pool (
  card_id TEXT PRIMARY KEY REFERENCES cards(id),
  weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0)
);

CREATE TABLE IF NOT EXISTS encounters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1))
);

CREATE TABLE IF NOT EXISTS encounter_enemies (
  encounter_id TEXT NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  monster_id TEXT NOT NULL REFERENCES monsters(id),
  PRIMARY KEY (encounter_id, position)
);

CREATE INDEX IF NOT EXISTS card_effects_card_idx ON card_effects(card_id);
CREATE INDEX IF NOT EXISTS monster_images_monster_idx ON monster_images(monster_id);
CREATE INDEX IF NOT EXISTS monster_intents_monster_idx ON monster_intents(monster_id);
CREATE INDEX IF NOT EXISTS encounter_enemies_encounter_idx ON encounter_enemies(encounter_id);
