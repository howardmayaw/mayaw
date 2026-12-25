# 美術算圖程式

遊戲裡的人物、房子、羊、植物、地形和標題畫面，都由這裡的 Python 程式在 Blender 裡建模、打光、算成圖片。

    pip install bpy scipy pillow
    git clone --depth 1 https://github.com/makehumancommunity/makehuman.git
    python render_units.py amis-spear foe-spear amis-archer foe-archer amis-hero foe-hero plain-spear plain-archer plain-hero
    python render_props.py
    python terrain.py 1 ./ground.png 0,0,1,1 12
    python title.py amis ./title-amis.png 100 32
    python title.py plain ./title-plain.png 100 32
    python endings.py yield ./end-yield.png 100 26   # 另外三個：share、take、lose
    python pack.py        # 去邊、排版、輸出到 ../src/art

在兩核心的電腦上全部算完約一小時。

| 檔案 | 內容 |
|---|---|
| `human.py` | 讀入人體、骨架、姿勢和手腳的反向動力學 |
| `outfit.py` | 三套服裝 |
| `poses.py` | 站、走、刺、拉弓、倒下、戰吼 |
| `village.py` | 房子、圍籬、羊、樹、芒草 |
| `terrain.py`、`title.py`、`endings.py` | 地形、標題畫面、結局大圖 |

人體模型來自 MakeHuman，素材部分採 CC0 授權。其他模型都由程式產生。
