import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { CARDS, NECROMANCER_REWARD_POOL, NECROMANCER_STARTER_DECK } from '../data';

it('SQLite 的死靈法師牌組、獎勵與卡牌效果和前端資料一致', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(readFileSync(new URL('../../database/schema.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../../database/seed.sql', import.meta.url), 'utf8'));

    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    const starterDeck = db.prepare('SELECT card_id FROM necromancer_starter_deck ORDER BY position').all();
    expect(starterDeck.map((row) => row.card_id)).toEqual(NECROMANCER_STARTER_DECK);
    expect(NECROMANCER_STARTER_DECK).toEqual([
      'C_020', 'C_020', 'C_021', 'C_022', 'C_022', 'C_023', 'C_024', 'C_024', 'C_025', 'C_026',
    ]);

    const rewardPool = db.prepare('SELECT card_id AS cardId, weight FROM necromancer_reward_pool ORDER BY card_id').all();
    expect(rewardPool).toEqual(NECROMANCER_REWARD_POOL);

    const effects = db.prepare('SELECT effect_type AS type, amount FROM card_effects WHERE card_id = ? ORDER BY position');
    const soundSlots = db.prepare('SELECT sound_slot AS soundSlot FROM cards WHERE id = ?');
    for (const { cardId } of NECROMANCER_REWARD_POOL) {
      const card = CARDS[cardId];
      expect(effects.all(cardId)).toEqual(card.effects);
      expect(card.soundSlot).toBe(card.kind === 'attack' ? 'shadowAttack' : 'shadowArise');
      expect(soundSlots.get(cardId)).toEqual({ soundSlot: card.soundSlot });
    }
  } finally {
    db.close();
  }
});
