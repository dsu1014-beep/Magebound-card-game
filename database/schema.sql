-- 定義遊戲內容的資料結構與限制，實際資料由 seed.sql 填入。

-- 檢查資料之間的編號關聯，避免引用不存在的卡牌、怪物或關卡。
PRAGMA foreign_keys = ON;

-- 1. 卡牌基本設定：記錄名稱、法力費用、類型、目標、元素、音效與圖片。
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

-- 2. 卡牌效果：記錄每張牌的效果、數值與執行順序，支援一張牌有多個效果。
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
      'damageWithElementMarks',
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

-- 3. 怪物基本設定：記錄名稱、最大生命與一般及死亡圖片。
CREATE TABLE IF NOT EXISTS monsters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  max_hp INTEGER NOT NULL CHECK (max_hp > 0),
  default_image TEXT NOT NULL,
  death_image TEXT,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1))
);

-- 4. 怪物外觀：為同一種怪物設定多張可用圖片。
CREATE TABLE IF NOT EXISTS monster_images (
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  image TEXT NOT NULL,
  PRIMARY KEY (monster_id, position),
  UNIQUE (monster_id, image)
);

-- 5. 怪物行動：設定攻擊或護盾的數值與行動順序。
CREATE TABLE IF NOT EXISTS monster_intents (
  monster_id TEXT NOT NULL REFERENCES monsters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  intent_type TEXT NOT NULL CHECK (intent_type IN ('attack', 'block')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  PRIMARY KEY (monster_id, position)
);

-- 6. 預設角色的開局牌組：設定起始卡牌及份數。
CREATE TABLE IF NOT EXISTS starter_deck (
  position INTEGER PRIMARY KEY CHECK (position >= 0),
  card_id TEXT NOT NULL REFERENCES cards(id)
);

-- 7. 死靈法師的開局牌組：獨立設定這個角色的起始卡牌及份數。
CREATE TABLE IF NOT EXISTS necromancer_starter_deck (
  position INTEGER PRIMARY KEY CHECK (position >= 0),
  card_id TEXT NOT NULL REFERENCES cards(id)
);

-- 8. 預設角色的獎勵卡池：設定可抽到的卡牌與抽選權重。
CREATE TABLE IF NOT EXISTS reward_pool (
  card_id TEXT PRIMARY KEY REFERENCES cards(id),
  weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0)
);

-- 9. 死靈法師的獎勵卡池：獨立設定可抽到的卡牌與抽選權重。
CREATE TABLE IF NOT EXISTS necromancer_reward_pool (
  card_id TEXT PRIMARY KEY REFERENCES cards(id),
  weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0)
);

-- 10. 關卡基本設定：記錄關卡名稱、副標題與啟用狀態。
CREATE TABLE IF NOT EXISTS encounters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1))
);

-- 11. 關卡敵人配置：設定每一關出現的怪物及排列位置。
CREATE TABLE IF NOT EXISTS encounter_enemies (
  encounter_id TEXT NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  monster_id TEXT NOT NULL REFERENCES monsters(id),
  PRIMARY KEY (encounter_id, position)
);

-- 12. 查詢索引：加快依卡牌、怪物或關卡編號查找相關資料。
CREATE INDEX IF NOT EXISTS card_effects_card_idx ON card_effects(card_id);
CREATE INDEX IF NOT EXISTS monster_images_monster_idx ON monster_images(monster_id);
CREATE INDEX IF NOT EXISTS monster_intents_monster_idx ON monster_intents(monster_id);
CREATE INDEX IF NOT EXISTS encounter_enemies_encounter_idx ON encounter_enemies(encounter_id);
