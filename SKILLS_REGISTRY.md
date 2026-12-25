# 工具登錄

2026-12-25 檢查。環境：Node 22.24、npm 10.9、Git 2.43。四個來源都取自 `game-skills.txt`，以 git 下載後閱讀說明檔，還沒有用 `npx skills add` 裝進專案。

| 工具 | 狀態 | 在《戰羽》的用途 | 階段 |
|---|---|---|---|
| game-feel | 已讀說明 | 命中停頓、擊退、震動，依事件大小分三級。範例是 Godot 和 Unity，要改寫成 Phaser | 05、09、12 |
| pixelfx | **已實測**，可以輸出圖檔 | 現成的箭矢、突刺、鈍擊、揚塵、羽毛飛散等像素特效，可接 Phaser | 09、10 |
| game-ui-ux | 已找到說明檔 | 資源列與提示的可讀性 | 12 |
| level-design | 已找到說明檔 | 地圖動線與節奏 | 05、11 |
| procedural-gen | 已找到說明檔 | 目前只有一張固定地圖，用不到 | 無 |
| shader-programming | 已找到說明檔 | 選用：夜晚燈光 | 12 |
| agent-sprite-forge | **生圖不可用** | 做角色圖與地圖。檢查結果是沒有任何生圖路線，要先有 Codex、其他支援的工具或 API 金鑰 | 07、10 |
| setup-matt-pocock-skills | 已找到說明檔 | 沒有執行 | 02 |
| grill-with-docs | 已讀說明 | 沒有執行。規格由對話問答整理，紀錄在 `GDD.md` 第 14 節 | 04 |
| improve-codebase-architecture | 已找到說明檔 | 沒有執行 | 12 |

## 還沒解決

- **生圖**：已解決。改用 Blender（Python 套件 `bpy`）建模算圖，不需要生圖工具，也沒有費用。
- API 金鑰會產生費用，沒有作者同意不使用。
