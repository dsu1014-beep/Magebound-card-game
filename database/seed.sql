INSERT INTO cards (id, name, cost, kind, target, element, description, image) VALUES
  ('C_001', '火花', 1, 'attack', 'enemy', 'fire', '造成 6 點傷害。', '/card-art/C_001-spark-v1.webp'),
  ('C_002', '冰盾術', 1, 'skill', 'self', 'frost', '獲得 7 點護盾。', '/card-art/C_002-ice-shield-v1.webp'),
  ('C_003', '岩石屏障', 2, 'skill', 'self', 'earth', '獲得 13 點護盾。', '/card-art/C_003-rock-barrier-v1.webp'),
  ('C_004', '連環閃電', 2, 'attack', 'enemy', 'lightning', '造成 5 點傷害 2 次。', '/card-art/C_004-chain-lightning-v1.webp'),
  ('C_005', '元素過載', 0, 'skill', 'self', 'arcane', '獲得 2 法力，受到 3 傷害。', '/card-art/C_005-elemental-overload-v1.webp'),
  ('C_006', '魔力引導', 1, 'power', 'self', 'arcane', '本戰鬥攻擊傷害 +2。', '/card-art/C_006-mana-channel-v1.webp'),
  ('C_007', '爆炎火球', 3, 'attack', 'enemy', 'fire', '造成 18 點傷害。', '/card-art/C_007-explosive-fireball-v1.webp'),
  ('C_008', '奧術智慧', 1, 'skill', 'self', 'arcane', '抽 2 張牌。', '/card-art/C_008-arcane-wisdom-v1.webp'),
  ('C_009', '暴風雪', 4, 'attack', 'allEnemies', 'frost', '對所有敵人造成 12 點傷害，獲得 8 護盾。', '/card-art/C_009-blizzard-v1.webp'),
  ('C_010', '天降隕石', 6, 'attack', 'enemy', 'fire', '造成 38 點傷害。', '/card-art/C_010-meteor-v1.webp'),
  ('C_011', '餘燼探針', 0, 'attack', 'enemy', 'fire', '造成 3 點傷害。若為本回合第一張火焰牌，抽 1 張牌。', '/card-art/C_011-ember-probe-v1.webp'),
  ('C_012', '冰鏡轉相', 1, 'skill', 'self', 'frost', '獲得 7 點護盾。若上一張牌是火焰，下一張雷電牌費用 -1。', '/card-art/C_012-ice-mirror-v1.webp'),
  ('C_013', '引雷術', 1, 'attack', 'enemy', 'lightning', '造成 4 點傷害 2 次。若上一張牌是冰霜，再造成 4 點傷害。', '/card-art/C_013-call-lightning-v1.webp'),
  ('C_014', '稜鏡回聲', 1, 'power', 'self', 'arcane', '本場戰鬥首次點亮不同元素時獲得 2 護盾；集齊三相時抽 1 張牌。', '/card-art/C_014-prismatic-echo-v1.webp'),
  ('C_015', '逆相拆解', 0, 'skill', 'self', 'arcane', '消耗另一張手牌，獲得等同其費用的法力，最多 2 點。', '/card-art/C_015-inverse-dismantle-v1.webp'),
  ('C_016', '延遲施法', 1, 'skill', 'self', 'arcane', '封存另一張手牌；下回合返回手牌，效果提升 50%（一次）。', '/card-art/C_016-delayed-casting-v1.webp'),
  ('C_017', '奧術保險', 0, 'skill', 'self', 'arcane', '消耗所有剩餘法力，每點獲得 5 點護盾。消耗。', '/card-art/C_017-arcane-insurance-v1.webp'),
  ('C_018', '三相坍縮', 3, 'attack', 'enemy', 'arcane', '造成 8 點傷害；本場戰鬥每點亮一種元素，再增加 8 點。集齊三相時返還 1 法力。施放後清空元素印記。', '/card-art/C_018-tri-collapse-v1.webp'),
  ('C_019', '變形術', 2, 'skill', 'enemy', 'arcane', '將一名敵人變成綿羊，跳過它下一個回合。', '/card-art/C_019-polymorph-v1.webp')
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  cost = excluded.cost,
  kind = excluded.kind,
  target = excluded.target,
  element = excluded.element,
  description = excluded.description,
  image = excluded.image,
  is_enabled = 1;

INSERT OR IGNORE INTO card_effects (card_id, position, effect_type, amount) VALUES
  ('C_001', 0, 'damage', 6),
  ('C_002', 0, 'block', 7),
  ('C_003', 0, 'block', 13),
  ('C_004', 0, 'damage', 5),
  ('C_004', 1, 'damage', 5),
  ('C_005', 0, 'mana', 2),
  ('C_005', 1, 'selfDamage', 3),
  ('C_006', 0, 'focus', 2),
  ('C_007', 0, 'damage', 18),
  ('C_008', 0, 'draw', 2),
  ('C_009', 0, 'damage', 12),
  ('C_009', 1, 'block', 8),
  ('C_010', 0, 'damage', 38),
  ('C_011', 0, 'damage', 3),
  ('C_011', 1, 'drawIfFirstElement', 1),
  ('C_012', 0, 'block', 7),
  ('C_012', 1, 'discountLightningIfPreviousFire', 1),
  ('C_013', 0, 'damage', 4),
  ('C_013', 1, 'damage', 4),
  ('C_013', 2, 'damageIfPreviousFrost', 4),
  ('C_014', 0, 'prismaticEcho', 2),
  ('C_015', 0, 'dismantle', 2),
  ('C_016', 0, 'delay', 1),
  ('C_017', 0, 'spendManaBlock', 5),
  ('C_017', 1, 'exhaustSelf', 0),
  ('C_018', 0, 'damage', 8),
  ('C_018', 1, 'damagePerElement', 8),
  ('C_018', 2, 'resonanceRefund', 1),
  ('C_018', 3, 'clearElementMarks', 0),
  ('C_019', 0, 'polymorph', 1);

INSERT INTO monsters (id, name, max_hp, default_image, death_image) VALUES
  ('SLIME', '訓練史萊姆', 42, '/forest-slime-concept-v1.webp', '/slime-defeated-v1.webp'),
  ('GREENSLIME', '猛攻史萊姆', 30, '/forest-slime-concept-v1.webp', '/slime-defeated-v1.webp'),
  ('BLUESLIME', '守衛史萊姆', 34, '/forest-slime-concept-v1.webp', '/slime-defeated-v1.webp'),
  ('LITTLEGOBLIN', '小哥布林', 28, '/forest-goblin-scout-v1.webp', '/forest-goblin-scout-defeated-v1.webp'),
  ('SLIMEKING', '史萊姆王', 108, '/forest-slime-king-v1.webp', '/slime-defeated-v1.webp')
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  max_hp = excluded.max_hp,
  default_image = excluded.default_image,
  death_image = excluded.death_image,
  is_enabled = 1;

INSERT INTO monster_images (monster_id, position, image) VALUES
  ('SLIME', 0, '/forest-slime-concept-v1.webp'),
  ('SLIME', 1, '/forest-slime-orange-v1.webp'),
  ('SLIME', 2, '/forest-slime-green-v1.webp'),
  ('SLIME', 3, '/forest-slime-violet-v1.webp'),
  ('GREENSLIME', 0, '/forest-slime-concept-v1.webp'),
  ('GREENSLIME', 1, '/forest-slime-orange-v1.webp'),
  ('GREENSLIME', 2, '/forest-slime-green-v1.webp'),
  ('GREENSLIME', 3, '/forest-slime-violet-v1.webp'),
  ('BLUESLIME', 0, '/forest-slime-concept-v1.webp'),
  ('BLUESLIME', 1, '/forest-slime-orange-v1.webp'),
  ('BLUESLIME', 2, '/forest-slime-green-v1.webp'),
  ('BLUESLIME', 3, '/forest-slime-violet-v1.webp'),
  ('LITTLEGOBLIN', 0, '/forest-goblin-scout-v1.webp'),
  ('SLIMEKING', 0, '/forest-slime-king-v1.webp')
ON CONFLICT(monster_id, position) DO UPDATE SET
  image = excluded.image;

INSERT OR IGNORE INTO monster_intents (monster_id, position, intent_type, amount) VALUES
  ('SLIME', 0, 'attack', 4),
  ('SLIME', 1, 'block', 5),
  ('GREENSLIME', 0, 'attack', 6),
  ('GREENSLIME', 1, 'block', 6),
  ('GREENSLIME', 2, 'attack', 8),
  ('BLUESLIME', 0, 'block', 8),
  ('BLUESLIME', 1, 'attack', 7),
  ('BLUESLIME', 2, 'attack', 9),
  ('LITTLEGOBLIN', 0, 'attack', 7),
  ('LITTLEGOBLIN', 1, 'attack', 9),
  ('LITTLEGOBLIN', 2, 'block', 5),
  ('SLIMEKING', 0, 'attack', 10),
  ('SLIMEKING', 1, 'block', 12),
  ('SLIMEKING', 2, 'attack', 14),
  ('SLIMEKING', 3, 'attack', 8);

DELETE FROM starter_deck;

INSERT INTO starter_deck (position, card_id) VALUES
  (0, 'C_001'),
  (1, 'C_001'),
  (2, 'C_001'),
  (3, 'C_002'),
  (4, 'C_002'),
  (5, 'C_003'),
  (6, 'C_008'),
  (7, 'C_011'),
  (8, 'C_012'),
  (9, 'C_013');

DELETE FROM reward_pool;

INSERT INTO reward_pool (card_id, weight) VALUES
  ('C_004', 1),
  ('C_005', 1),
  ('C_006', 1),
  ('C_007', 1),
  ('C_009', 1),
  ('C_010', 1),
  ('C_014', 1),
  ('C_015', 1),
  ('C_016', 1),
  ('C_017', 1),
  ('C_018', 1),
  ('C_019', 1);

INSERT OR IGNORE INTO encounters (id, name, subtitle) VALUES
  ('training', '訓練戰', '先把手感找回來'),
  ('general-1', '林徑前哨', '一般模式第一關'),
  ('general-2', '史萊姆伏擊', '一般模式第二關'),
  ('general-3', '哥布林岔路', '一般模式第三關'),
  ('general-4', '古樹圍攻', '一般模式第四關'),
  ('general-5', '史萊姆王座', '一般模式最終關');

INSERT OR IGNORE INTO encounter_enemies (encounter_id, position, monster_id) VALUES
  ('training', 0, 'SLIME'),
  ('general-1', 0, 'GREENSLIME'),
  ('general-2', 0, 'GREENSLIME'),
  ('general-2', 1, 'BLUESLIME'),
  ('general-3', 0, 'LITTLEGOBLIN'),
  ('general-3', 1, 'GREENSLIME'),
  ('general-4', 0, 'BLUESLIME'),
  ('general-4', 1, 'LITTLEGOBLIN'),
  ('general-4', 2, 'GREENSLIME'),
  ('general-5', 0, 'SLIMEKING');
