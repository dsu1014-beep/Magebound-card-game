# 法術 GIF 插槽

透明背景 GIF 放在這個資料夾，再到 `src/game/presentation.ts` 的 `SPELL_GIF_SOURCES` 填入路徑。

- `fire-impact-v1.gif`：目前使用中的火焰法術
- `frost-impact-v1.gif`：目前使用中的冰霜法術
- `lightning-impact-v1.gif`：目前使用中的雷電法術
- `arcane.gif`：秘法與其他法術

建議每個 GIF 使用透明背景、單次長度約 0.6 秒。GIF 會在每次施法時重新掛載播放；沒有設定 GIF 時，遊戲自動保留目前的 CSS 元素特效。
