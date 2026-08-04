# CardGAME 內容資料庫

`database/schema.sql` 與 `database/seed.sql` 是遊戲內容的唯一來源。`data/cardgame.sqlite` 只是本機產生的快取，不加入 Git，也不應直接修改。

## 常用指令

```powershell
npm run data:sync
npm run data:inspect
```

- `data:sync`：刪除舊快取，依 `schema.sql` 與 `seed.sql` 從零建立資料庫，再產生 `src/generated/game-data.ts`。
- `data:inspect`：列出目前卡牌與怪物。
- `npm run dev` 與 `npm run build` 會先自動執行 `data:sync`。

## 修改內容

直接編輯 `database/seed.sql`；若新增欄位或資料表，再同步修改 `database/schema.sql`。完成後執行：

```powershell
npm run data:sync
npm test
```

舊的 migration 檔不再保留；內容異動直接整理進 `schema.sql` 或 `seed.sql`，Git 歷史負責保存修改紀錄。

### 卡牌音效

`cards.sound_slot` 是選填的個別音效。留空時會依 `element` 使用元素預設音效；只有需要不同聲音的卡牌才指定它。

```sql
UPDATE cards SET sound_slot = 'spellArcane' WHERE id = 'C_007';
```

新增新的音效名稱時，也要在 `src/game/presentation.ts` 的 `SOUND_SOURCES` 登記實際檔案，並把名稱加入 `database/schema.sql` 的允許清單。

## 新增怪物範例

在 `database/seed.sql` 加入：

```sql
INSERT INTO monsters (id, name, max_hp, default_image)
VALUES ('FOREST_WOLF', '森林狼', 38, '/forest-wolf.png');

INSERT INTO monster_images (monster_id, position, image)
VALUES ('FOREST_WOLF', 0, '/forest-wolf.png');

INSERT INTO monster_intents (monster_id, position, intent_type, amount) VALUES
  ('FOREST_WOLF', 0, 'attack', 8),
  ('FOREST_WOLF', 1, 'block', 5),
  ('FOREST_WOLF', 2, 'attack', 11);
```

確認 `public/forest-wolf.png` 已存在，再執行：

```powershell
npm run data:sync
```

## 優點

- 卡牌效果與怪物行動拆成關聯表，新增大量內容時不必把所有資料塞在 React 程式內。
- SQL 可以篩選、排序、建立關聯與檢查限制，較不容易產生不存在的卡牌或怪物引用。
- SQLite 只有一個檔案，適合目前單機開發與備份。
- 前端使用建置快照，戰鬥時不需要等待資料庫或網路。

## 限制

- 修改 seed 後需要重新同步或建置，網頁才會看到新資料。
- 靜態瀏覽器不能直接安全寫入本機 SQLite；目前資料庫保存的是遊戲內容，不是玩家帳號與雲端進度。
- 若未來需要多人同時修改、跨裝置存檔或線上營運，應改為後端 SQL 服務，例如 PostgreSQL 或託管的 SQLite/D1。

## `localStorage` 適合什麼

第一版一般模式可以用 `localStorage` 保存目前關卡、生命與本次牌組。

優點是不用後端、讀寫快速、離線可用；缺點是只存在同一個瀏覽器，清除網站資料就會遺失，也不能跨裝置或防止玩家修改。若一般模式之後需要帳號同步，再把玩家進度移到後端 SQL。
