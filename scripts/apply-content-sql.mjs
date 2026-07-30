import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error('用法：npm run data:apply -- <SQL 檔案路徑>');
  process.exit(1);
}

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const databasePath = resolve(projectRoot, 'data', 'cardgame.sqlite');
const sqlPath = resolve(projectRoot, sqlFile);
const sql = await readFile(sqlPath, 'utf8');
const database = new DatabaseSync(databasePath);

try {
  database.exec('PRAGMA foreign_keys = ON');
  database.exec('BEGIN IMMEDIATE');
  database.exec(sql);
  database.exec('COMMIT');
  console.log(`已套用 ${sqlFile}`);
} catch (error) {
  database.exec('ROLLBACK');
  throw error;
} finally {
  database.close();
}

await import('./sync-game-data.mjs');
