INSERT INTO monsters (id, name, max_hp, default_image, death_image, is_enabled)
VALUES ('SLIMEKING', '史萊姆王', 108, '/forest-slime-violet-v1.png', '/slime-defeated-v1.png', 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  max_hp = excluded.max_hp,
  default_image = excluded.default_image,
  death_image = excluded.death_image,
  is_enabled = excluded.is_enabled;

DELETE FROM monster_images
WHERE monster_id = 'SLIMEKING';

INSERT INTO monster_images (monster_id, position, image)
VALUES ('SLIMEKING', 0, '/forest-slime-violet-v1.png');

DELETE FROM monster_intents
WHERE monster_id = 'SLIMEKING';

INSERT INTO monster_intents (monster_id, position, intent_type, amount) VALUES
  ('SLIMEKING', 0, 'attack', 10),
  ('SLIMEKING', 1, 'block', 12),
  ('SLIMEKING', 2, 'attack', 14),
  ('SLIMEKING', 3, 'attack', 8);

INSERT INTO encounters (id, name, subtitle, is_enabled) VALUES
  ('general-1', '林徑前哨', '一般模式第一關', 1),
  ('general-2', '史萊姆伏擊', '一般模式第二關', 1),
  ('general-3', '哥布林岔路', '一般模式第三關', 1),
  ('general-4', '古樹圍攻', '一般模式第四關', 1),
  ('general-5', '史萊姆王座', '一般模式最終關', 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  subtitle = excluded.subtitle,
  is_enabled = excluded.is_enabled;

DELETE FROM encounter_enemies
WHERE encounter_id IN ('general-1', 'general-2', 'general-3', 'general-4', 'general-5');

INSERT INTO encounter_enemies (encounter_id, position, monster_id) VALUES
  ('general-1', 0, 'GREENSLIME'),
  ('general-2', 0, 'GREENSLIME'),
  ('general-2', 1, 'BLUESLIME'),
  ('general-3', 0, 'LITTLEGOBLIN'),
  ('general-3', 1, 'GREENSLIME'),
  ('general-4', 0, 'BLUESLIME'),
  ('general-4', 1, 'LITTLEGOBLIN'),
  ('general-4', 2, 'GREENSLIME'),
  ('general-5', 0, 'SLIMEKING');
