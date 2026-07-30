UPDATE encounters
SET is_enabled = 0
WHERE id = 'wilds';

INSERT INTO encounters (id, name, subtitle, is_enabled) VALUES
  ('general-1', '林徑前哨', '一般模式第一關', 1),
  ('general-2', '史萊姆伏擊', '一般模式第二關', 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  subtitle = excluded.subtitle,
  is_enabled = excluded.is_enabled;

DELETE FROM encounter_enemies
WHERE encounter_id IN ('general-1', 'general-2');

INSERT INTO encounter_enemies (encounter_id, position, monster_id) VALUES
  ('general-1', 0, 'GREENSLIME'),
  ('general-2', 0, 'GREENSLIME'),
  ('general-2', 1, 'BLUESLIME');
