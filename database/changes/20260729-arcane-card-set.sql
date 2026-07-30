ALTER TABLE cards ADD COLUMN element TEXT NOT NULL DEFAULT 'arcane'
  CHECK (element IN ('fire', 'frost', 'lightning', 'earth', 'arcane'));

ALTER TABLE card_effects RENAME TO card_effects_legacy;

CREATE TABLE card_effects (
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  effect_type TEXT NOT NULL CHECK (
    effect_type IN (
      'damage',
      'block',
      'draw',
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
      'polymorph',
      'exhaustSelf'
    )
  ),
  amount INTEGER NOT NULL,
  PRIMARY KEY (card_id, position)
);

INSERT INTO card_effects (card_id, position, effect_type, amount)
SELECT card_id, position, effect_type, amount
FROM card_effects_legacy;

DROP TABLE card_effects_legacy;

CREATE INDEX card_effects_card_idx ON card_effects(card_id);

CREATE TABLE reward_pool (
  card_id TEXT PRIMARY KEY REFERENCES cards(id),
  weight INTEGER NOT NULL DEFAULT 1 CHECK (weight > 0)
);
