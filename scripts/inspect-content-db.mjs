import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databasePath = resolve(projectRoot, 'data', 'cardgame.sqlite');

if (!existsSync(databasePath)) {
  console.error('找不到 data/cardgame.sqlite，請先執行 npm run data:sync。');
  process.exit(1);
}

const database = new DatabaseSync(databasePath, { readOnly: true });
const cards = database.prepare('SELECT id, name, cost, kind FROM cards ORDER BY id').all();
const monsters = database.prepare('SELECT id, name, max_hp FROM monsters ORDER BY id').all();
const foreignKeyIssues = database.prepare('PRAGMA foreign_key_check').all();
const slimeVariants = database.prepare(`
  SELECT monster_id, COUNT(*) AS variant_count
  FROM monster_images
  WHERE monster_id IN ('SLIME', 'GREENSLIME', 'BLUESLIME')
  GROUP BY monster_id
  ORDER BY monster_id
`).all();

console.log('卡牌');
console.table(cards);
console.log('怪物');
console.table(monsters);
console.log('史萊姆圖片變體');
console.table(slimeVariants);
console.log(`外鍵問題：${foreignKeyIssues.length}`);

database.close();
