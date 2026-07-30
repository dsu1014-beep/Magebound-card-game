ALTER TABLE monsters
ADD COLUMN death_image TEXT;

UPDATE monsters
SET death_image = '/slime-defeated-v1.png'
WHERE id IN ('SLIME', 'GREENSLIME', 'BLUESLIME');
