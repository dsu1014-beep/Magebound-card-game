# build-card-game-web

用 React 與 TypeScript 建立可在瀏覽器遊玩的中文回合制卡牌戰鬥遊戲。

## 目前內容

- 19 張祕法使卡牌、10 張初始牌與 12 張通關獎勵牌。
- 5 種怪物、訓練戰與五關一般模式。
- SQLite 管理內容，localStorage 保存本次一般模式進度。
- 主選單、角色選單、戰鬥、三選一卡與最終 BOSS 流程。
- 主選單／戰鬥 BGM、五種元素法術音效與三種 GIF 法術演出。

## 2026-07-30 健康檢查

- TypeScript `--strict`：通過。
- Vitest：6 個測試檔、41 項測試全部通過。
- SQLite：`integrity_check` 正常，外鍵問題 0。
- 正式建置：通過，JavaScript gzip 約 79.79 KB。
- 依賴安全：`npm audit` 0 個漏洞。
- 資源引用：45 個路徑全部存在。
- OpenSpec：本變更與五關變更皆通過 strict validate。
- 瀏覽器：首頁、角色選單、戰鬥、出牌、回合保留與返回首頁通過，主控台無警告或錯誤。

## 後續技術債

- `src/App.tsx` 與 `src/index.css` 偏大，新增角色前建議拆成畫面、音訊與 HUD 元件。
- `public/` 保留多版素材，正式輸出約 102.86 MB；正式上線前應整理備份素材並壓縮圖片與音樂。
- `npm run lint` 目前只有 TypeScript，尚未加入 ESLint 與自動化瀏覽器 E2E。
- 專案目前沒有 Git 儲存庫，重要修改缺少版本回復點。
