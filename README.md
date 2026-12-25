# 戰羽：縱谷部落戰記

![標題畫面](references/title.jpg)

用羊當資源的即時戰略小遊戲。養羊、蓋部落、練勇士，在天亮前拆掉對面的集會所。

**線上玩：** https://howardmayaw.github.io/mayaw/

東吳大學《AI 創作》課程作品。作者：曾主顥，資科 3B

![戰場](references/battle.jpg)

## 怎麼玩

需要電腦的滑鼠和鍵盤，一局約 4 到 6 分鐘。

| 操作 | 功能 |
|---|---|
| 1–5 或點卡片，再點空地 | 蓋羊舍、家屋、射箭場、瞭望臺、竹圍 |
| Q／E | 訓練長矛勇士／弓手；在卡片上按右鍵取消 |
| 點地圖 | 全隊移動，路上遇到敵人會打 |
| 點對方的房子 | 全隊集中攻擊那一間 |
| 在施工中的房子上按右鍵 | 取消，羊全部退回 |
| G／F | 進攻／防守 |
| 空白鍵 | 頭目戰吼，附近的人變快變強 |
| 按住拖曳、WASD、方向鍵、滾輪、小地圖 | 移動畫面 |
| H | 回部落；剛被攻擊時，直接看出事的地方 |
| M／Esc 或 P | 靜音／暫停 |

## 已完成

- 建造、羊經濟、練兵、對戰，電腦對手有一般和困難
- 白天、黃昏、夜晚三種氣氛，兩種勝利結局
- 勇士會排隊形、互相支援、繞路、集合後再一起出發
- 竹圍會自動接成一道牆，尖端朝向敵人
- 寫實的 3D 算圖美術，人物有八個方向，沒有用鏡像
- 四段原創配樂
- 秀姑巒阿美語、郡群布農語、賽考利克泰雅語、中排灣語的詞彙

## 在自己的電腦執行

需要 Node.js 22。

    npm ci
    npm run dev      # 開發預覽
    npm run build    # 輸出到 dist
    npm run sim      # 讓電腦自動對打，檢查平衡
    npm run audit    # 找出不合理的行為，例如站著挨打、見死不救

## 開發方式

依吳英豪老師的 `AGENTS.md` 分階段製作。

| 文件 | 內容 |
|---|---|
| `GDD.md` | 遊戲規格 |
| `WORKFLOW.md`、`PROGRESS.json` | 流程和目前進度 |
| `ART_BIBLE.md`、`CONCEPT_PROMPT.md`、`IMAGE_GENERATION.md` | 美術規範、概念圖、圖片製作 |
| `VFX_DESIGN.md` | 特效 |
| `GAME_BALANCE.md` | 數值 |
| `SKILLS_REGISTRY.md` | 工具，哪些實際測過 |
| `PLAYTEST.md` | 測試紀錄 |

| 程式 | 內容 |
|---|---|
| `src/battle.js`、`src/path.js`、`src/ai.js` | 規則、尋路、電腦對手 |
| `src/battle-scene.js`、`src/ui-scene.js`、`src/effects.js` | 畫面、介面、特效 |
| `src/assets.js`、`src/boot.js`、`src/sound.js` | 載入、進度條、聲音 |
| `config/` | 數值、族語詞彙、素材清單 |
| `art3d/`、`music/` | 產生圖片和配樂的程式 |

## 已知限制

- 族語目前只有文字，還沒有錄音
- 還沒有真人試玩的紀錄
- 不支援手機觸控

## 來源與授權

- 族語詞彙：資料來源－原住民族語E樂園由財團法人原住民族語言研究發展基金會製作，以創用CC 姓名標示-非商業性-相同方式分享 4.0 國際授權條款釋出。https://klokah.iformosa.com.tw/glossary/word
- 本專案內容同樣以 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hant) 釋出，不作商業使用。
- 人體模型：MakeHuman，素材採 CC0。算圖：Blender。遊戲引擎：Phaser 3（MIT）。
- 程式、3D 模型、配樂與音效由 Claude 協助製作。配樂是原創合成，沒有取樣，也不模仿任何族群的歌謠。
- `AGENTS.md`、`game-skills.txt` 由吳英豪老師提供，只在 `AGENTS.md` 第 12.8、12.9 節加上本專案的紀錄。

兩個部落都是虛構的，不對應任何真實部落、族群或歷史事件。
