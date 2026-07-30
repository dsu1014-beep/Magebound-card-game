# CardGAME 內容資料庫

`data/cardgame.sqlite` 是目前卡牌、元素、卡牌效果、初始牌組、通關獎勵池、怪物、行動模式、怪物圖片、陣亡圖片與既有關卡的內容資料庫。

## 常用指令

```powershell
npm run data:sync
npm run data:inspect
npm run data:apply -- database/changes/你的修改.sql
```

- `data:sync`：建立資料庫、加入初始資料，並產生 `src/generated/game-data.ts`。
- `data:inspect`：列出目前卡牌與怪物。
- `data:apply`：在交易中套用一份 SQL 修改，成功後自動重新產生前端資料。
- `npm run dev` 與 `npm run build` 會先自動執行 `data:sync`。

## 新增怪物範例

建立 `database/changes/add-forest-wolf.sql`：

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
npm run data:apply -- database/changes/add-forest-wolf.sql
```

## 優點

- 卡牌效果與怪物行動拆成關聯表，新增大量內容時不必把所有資料塞在 React 程式內。
- SQL 可以篩選、排序、建立關聯與檢查限制，較不容易產生不存在的卡牌或怪物引用。
- SQLite 只有一個檔案，適合目前單機開發與備份。
- 前端使用建置快照，戰鬥時不需要等待資料庫或網路。

## 限制

- 修改 SQLite 後需要重新同步或建置，網頁才會看到新資料。
- 靜態瀏覽器不能直接安全寫入本機 SQLite；目前資料庫保存的是遊戲內容，不是玩家帳號與雲端進度。
- 若未來需要多人同時修改、跨裝置存檔或線上營運，應改為後端 SQL 服務，例如 PostgreSQL 或託管的 SQLite/D1。

## `localStorage` 適合什麼

第一版一般模式可以用 `localStorage` 保存目前關卡、生命與本次牌組。

優點是不用後端、讀寫快速、離線可用；缺點是只存在同一個瀏覽器，清除網站資料就會遺失，也不能跨裝置或防止玩家修改。若一般模式之後需要帳號同步，再把玩家進度移到後端 SQL。
