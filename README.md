# 魔法牌戰

React、TypeScript、Vite 製作的單機回合制卡牌遊戲。內容資料由 SQLite 管理，前端不會直接連線資料庫。

## 本機啟動

需求：Node.js 22 以上。

```powershell
npm install
npm run dev
```

預覽網址：`http://localhost:3000/`

## 常用檢查

```powershell
npm run data:inspect
npm run lint
npm test
npm run build
```

- `data:inspect`：檢查卡牌、怪物、圖片變體與外鍵。
- `lint`：執行 TypeScript 型別檢查。
- `test`：執行核心戰鬥、五關流程、卡牌素材與音訊計算測試。
- `build`：同步 SQLite 快照並建立正式版。

## 專案結構

- `src/game/`：戰鬥規則、五關流程與測試。
- `database/`：SQLite schema、seed 與 SQL 變更。
- `data/cardgame.sqlite`：本機建置時由 schema 與 seed 自動產生，不納入版本控制。
- `public/`：背景、角色、敵人、卡牌、音樂與法術素材。
- `openspec/changes/`：OPSX／OpenSpec 規格與驗收任務。

詳細的 SQL 使用方式請見 `database/README.md`。
