-- 填入遊戲內容資料，供同步工具產生遊戲使用的資料檔。

-- 1. 建立或更新卡牌基本資料，供卡面顯示與遊戲判斷使用。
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
  ('C_014', '稜鏡回聲', 1, 'power', 'self', 'arcane', '點亮尚未亮起的元素印記時獲得 2 護盾。每次集齊三相時抽 1 張牌。', '/card-art/C_014-prismatic-echo-v1.webp'),
  ('C_015', '逆相拆解', 0, 'skill', 'self', 'arcane', '消耗另一張手牌，獲得等同其費用的法力，最多 2 點。', '/card-art/C_015-inverse-dismantle-v1.webp'),
  ('C_016', '延遲施法', 1, 'skill', 'self', 'arcane', '封存另一張手牌。下回合回手，費用 −2（最低 0），直接傷害與固定護盾 +50%，限用一次。手牌滿時繼續封存。', '/card-art/C_016-delayed-casting-v1.webp'),
  ('C_017', '奧術保險', 0, 'skill', 'self', 'arcane', '消耗所有剩餘法力，每點獲得 5 點護盾。消耗。', '/card-art/C_017-arcane-insurance-v1.webp'),
  ('C_018', '三相坍縮', 3, 'attack', 'enemy', 'arcane', '造成 8 點傷害，每個已點亮的元素印記使這一擊再增加 8 點。集齊三相時返還 1 法力。施放後清空元素印記。', '/card-art/C_018-tri-collapse-v1.webp'),
  ('C_019', '變形術', 2, 'skill', 'enemy', 'arcane', '將一名敵人變成綿羊，跳過它下一個回合。', '/card-art/C_019-polymorph-v1.webp'),
  ('C_020', '喚起骸骨', 1, 'skill', 'self', 'arcane', '召喚 1 隻骷髏士兵，存續 3 回合。', '/card-art/C_020-raise-skeleton-v2.webp'),
  ('C_021', '集骨陣', 2, 'skill', 'self', 'arcane', '召喚 2 隻骷髏士兵；場上有空位時最多召喚至上限。', '/card-art/C_021-bone-cohort-v2.webp'),
  ('C_022', '亡靈打擊', 1, 'attack', 'enemy', 'arcane', '對單一敵人造成 6 點傷害。', '/card-art/C_022-undying-strike-v2.webp'),
  ('C_023', '枯萎觸碰', 2, 'attack', 'enemy', 'arcane', '對單一敵人造成 12 點傷害。', '/card-art/C_023-withering-touch-v2.webp'),
  ('C_024', '骸骨護盾', 1, 'skill', 'self', 'arcane', '獲得 7 點護盾。', '/card-art/C_024-bone-shield-v2.webp'),
  ('C_025', '衰敗氣息', 1, 'attack', 'enemy', 'arcane', '對單一敵人造成 5 點傷害；抽牌堆有牌時，抽 1 張。', '/card-art/C_025-fading-breath-v2.webp'),
  ('C_026', '亡者共鳴', 1, 'power', 'self', 'arcane', '場上骷髏本回合攻擊傷害 +2。', '/card-art/C_026-undead-resonance-v2.webp'),
  ('C_027', '裂骨矛', 1, 'attack', 'enemy', 'arcane', '先移除目標最多 4 點護盾，再對它造成 5 點傷害。', '/card-art/C_027-bone-spear-v1.webp'),
  ('C_028', '骨雨', 2, 'attack', 'allEnemies', 'arcane', '對所有敵人造成 4 點傷害。每有 1 隻存活骷髏，傷害再 +1。', '/card-art/C_028-bone-rain-v1.webp'),
  ('C_029', '靈魂收割', 2, 'attack', 'enemy', 'arcane', '對單一敵人造成 9 點傷害。若擊殺目標，回復 4 點生命。', '/card-art/C_029-soul-harvest-v1.webp'),
  ('C_030', '屍爆術', 1, 'skill', 'skeleton', 'arcane', '犧牲 1 隻骷髏，對所有敵人造成 6 點傷害。', '/card-art/C_030-corpse-explosion-v1.webp'),
  ('C_031', '骸骨修補', 1, 'skill', 'skeleton', 'arcane', '指定 1 隻骷髏，回復 4 點生命，並延長 1 回合存續時間，最多剩 3 回合。', '/card-art/C_031-bone-mending-v1.webp'),
  ('C_032', '骨甲壁壘', 2, 'skill', 'self', 'arcane', '獲得 5 點護盾。每有 1 隻存活骷髏，再獲得 2 點護盾。', '/card-art/C_032-bone-bulwark-v1.webp'),
  ('C_033', '骨衛號令', 1, 'skill', 'skeleton', 'arcane', '指定 1 隻骷髏。下個敵方回合的第一次攻擊優先以它為目標。', '/card-art/C_033-boneguard-command-v1.webp'),
  ('C_034', '荒墓呼喚', 1, 'skill', 'self', 'arcane', '場上沒有骷髏時才能打出。召喚 1 隻骷髏，並抽 1 張牌。', '/card-art/C_034-grave-call-v1.webp'),
  ('C_035', '靈魂交易', 0, 'skill', 'skeleton', 'arcane', '犧牲 1 隻骷髏，獲得 1 點法力並抽 1 張牌。消耗。', '/card-art/C_025-fading-breath-v1.webp'),
  ('C_036', '墓穴封印', 2, 'skill', 'enemy', 'arcane', '指定 1 名敵人，使它下一次攻擊的傷害減少 6，最低為 0。同一目標只保留一個封印。', '/card-art/C_036-crypt-seal-v1.webp'),
  ('C_037', '守墓契約', 2, 'power', 'self', 'arcane', '本場戰鬥中，每回合召喚的第一隻骷髏，最大生命與當前生命各 +2。同名效果只生效一次。', '/card-art/C_037-gravekeeper-pact-v1.webp'),
  ('C_038', '亡骨行軍', 3, 'skill', 'enemy', 'arcane', '至少需要 1 隻尚未攻擊的骷髏。所有尚未攻擊的骷髏依序攻擊同一名敵人，每隻傷害 +4，並用掉各自的攻擊次數。', '/card-art/C_038-bone-march-v1.webp')
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  cost = excluded.cost,
  kind = excluded.kind,
  target = excluded.target,
  element = excluded.element,
  description = excluded.description,
  image = excluded.image,
  is_enabled = 1;

-- 2. 設定死靈法師卡牌音效：攻擊牌使用暗影攻擊，其餘使用暗影召喚。
UPDATE cards
SET sound_slot = CASE kind WHEN 'attack' THEN 'shadowAttack' ELSE 'shadowArise' END
WHERE id BETWEEN 'C_020' AND 'C_038';

-- 3. 填入卡牌的實際效果、數值與執行順序。
INSERT INTO card_effects (card_id, position, effect_type, amount) VALUES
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
  ('C_016', 0, 'delay', 2),
  ('C_017', 0, 'spendManaBlock', 5),
  ('C_017', 1, 'exhaustSelf', 0),
  ('C_018', 0, 'damageWithElementMarks', 8),
  ('C_018', 1, 'resonanceRefund', 1),
  ('C_018', 2, 'clearElementMarks', 0),
  ('C_019', 0, 'polymorph', 1),
  ('C_020', 0, 'summonSkeleton', 1),
  ('C_021', 0, 'summonSkeletonPair', 2),
  ('C_022', 0, 'damage', 6),
  ('C_023', 0, 'damage', 12),
  ('C_024', 0, 'block', 7),
  ('C_025', 0, 'damage', 5),
  ('C_025', 1, 'drawFromDeck', 1),
  ('C_026', 0, 'skeletonDamageBonus', 2),
  ('C_027', 0, 'stripBlock', 4),
  ('C_027', 1, 'damage', 5),
  ('C_028', 0, 'damageWithSkeletons', 4),
  ('C_029', 0, 'damage', 9),
  ('C_029', 1, 'healOnKill', 4),
  ('C_030', 0, 'sacrificeSkeleton', 1),
  ('C_030', 1, 'damageAllEnemies', 6),
  ('C_031', 0, 'healSkeleton', 4),
  ('C_031', 1, 'extendSkeleton', 1),
  ('C_032', 0, 'block', 5),
  ('C_032', 1, 'blockPerSkeleton', 2),
  ('C_033', 0, 'guardWithSkeleton', 1),
  ('C_034', 0, 'summonSkeletonIfAlone', 1),
  ('C_034', 1, 'draw', 1),
  ('C_035', 0, 'sacrificeSkeleton', 1),
  ('C_035', 1, 'mana', 1),
  ('C_035', 2, 'draw', 1),
  ('C_035', 3, 'exhaustSelf', 0),
  ('C_036', 0, 'sealAttack', 6),
  ('C_037', 0, 'skeletonContract', 2),
  ('C_038', 0, 'skeletonMarch', 4);

-- 4. 建立或更新怪物的名稱、生命與圖片。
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

-- 5. 設定各種怪物可使用的外觀圖片。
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

-- 6. 設定各種怪物的攻擊、護盾數值與行動順序。
INSERT INTO monster_intents (monster_id, position, intent_type, amount) VALUES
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

-- 7. 清空並重建預設角色的開局牌組。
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

-- 8. 清空並重建死靈法師的開局牌組。
DELETE FROM necromancer_starter_deck;
INSERT INTO necromancer_starter_deck (position, card_id) VALUES
  (0, 'C_020'),
  (1, 'C_020'),
  (2, 'C_021'),
  (3, 'C_022'),
  (4, 'C_022'),
  (5, 'C_023'),
  (6, 'C_024'),
  (7, 'C_024'),
  (8, 'C_025'),
  (9, 'C_026');

-- 9. 清空並重建預設角色的獎勵卡池與抽選權重。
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

-- 10. 清空並重建死靈法師的獎勵卡池與抽選權重。
DELETE FROM necromancer_reward_pool;
INSERT INTO necromancer_reward_pool (card_id, weight) VALUES
  ('C_020', 1),
  ('C_021', 1),
  ('C_022', 1),
  ('C_023', 1),
  ('C_024', 1),
  ('C_025', 1),
  ('C_026', 1),
  ('C_027', 1),
  ('C_028', 1),
  ('C_029', 1),
  ('C_030', 1),
  ('C_031', 1),
  ('C_032', 1),
  ('C_033', 1),
  ('C_034', 1),
  ('C_035', 1),
  ('C_036', 1),
  ('C_037', 1),
  ('C_038', 1);

-- 11. 填入訓練戰與一般模式關卡的名稱及副標題。
INSERT INTO encounters (id, name, subtitle) VALUES
  ('training', '訓練戰', '先把手感找回來'),
  ('general-1', '林徑前哨', '一般模式第一關'),
  ('general-2', '史萊姆伏擊', '一般模式第二關'),
  ('general-3', '哥布林岔路', '一般模式第三關'),
  ('general-4', '古樹圍攻', '一般模式第四關'),
  ('general-5', '史萊姆王座', '一般模式最終關');

-- 12. 設定各關卡出場的怪物及排列位置。
INSERT INTO encounter_enemies (encounter_id, position, monster_id) VALUES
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
