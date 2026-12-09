# Ninjutsu 忍術

Make Naruto hand seals in front of your webcam to cast jutsu. 用網路攝影機偵測手勢，結出火影忍者的手印就能發動忍術。

**Play online 線上玩：<https://abrahamkong.github.io/chidori/>**

Hand tracking uses [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) and runs entirely in your browser; camera video is never uploaded. 全部在瀏覽器裡執行，鏡頭影像不會上傳。

## Jutsu 忍術

The side panel lists about 25 featured jutsu, grouped by element (Fire 火遁, Water 水遁, Wind 風遁, Lightning 雷遁, Earth 土遁, the Rasengan family 螺旋丸系列, and others 其他忍術), each with its own hand-built effect, for example:

- Chidori 千鳥, Lightning Style: Kirin 雷遁・麒麟
- Fire Style: Fireball Jutsu 火遁・豪火球之術, Phoenix Flower 火遁‧鳳仙花火, Fire Dragon Flame Bullet 火遁‧火龍炎彈
- Water Style: Water Wave 水遁‧水亂波, Hidden Mist 水遁‧霧隱之術, Water Shark Bullet 水遁‧水鮫彈
- Wind Style: Vacuum Sphere 風遁·真空玉, Earth Style: Earth Flow Wall 土遁·土流壁
- Rasengan 螺旋丸 and its branches, from Rasenshuriken 風遁・螺旋手裏劍 to Scorch Release: Halo Hurricane Jet Black Arrow Style Zero 灼遁・光輪疾風漆黑矢零式
- Dōjutsu 瞳術: Sharingan 寫輪眼, every Mangekyō Sharingan 萬花筒寫輪眼 (Itachi, Sasuke, Madara and their Eternal forms, Obito, Kakashi, Shisui, Izuna) with their techniques, Rinnegan 輪迴眼, Byakugan 白眼, drawn on your own eyes
- Susanoo 須佐能乎 and Perfect Susanoo 須佐能乎・完全體, Thousand Feeding Sharks 水遁‧千食鮫
- Shadow Clone 影分身之術, Summoning 通靈之術, Reanimation 穢土轉生

The **Archive 忍術檔案庫** at the bottom of the panel holds about 220 more jutsu from the Wikipedia jutsu list, plus about 30 non-elemental ones under 其他忍術 (taijutsu, genjutsu, sealing, clan, medical, space-time and Rinnegan techniques), drawn with shared effect styles (breath, orbs, tornadoes, explosions, projectiles, spikes, walls, fog, rain, beams, body effects, quakes, domes, floods and gusts). They fire from their buttons only. 檔案庫的忍術只能用按鈕發動。

### Signing rules 結印規則

- **Longest wins 最長的優先**: when one seal finishes several jutsu, the one with the most seals fires, e.g. 十字印 → 單手張開 is Rasengan Barrage 螺旋多連丸, not plain Rasengan.
- **Waiting for more 等待下一個手印**: if a finished sequence also starts a longer one, it waits 1.6 s for the next seal; each matching seal restarts the wait, and a seal that breaks the chain fires it at once.
- **Rasengan needs no seals 螺旋丸不用結印**: the Rasengan family uses hand poses (one or two open palms) and combinations instead.
- **Throwing a Rasengan 丟出螺旋丸**: once the ball forms, swing your hand fast or push it at the camera to throw it; Space throws it too. 手快速揮出去，或往鏡頭推，就能丟出去。

## Quick start 怎麼開啟

### Option 1: Online 線上版

1. Open <https://abrahamkong.github.io/chidori/> in Chrome. 用 Chrome 打開網址。
2. Press 開啟鏡頭 and allow camera access. 按「開啟鏡頭」，允許瀏覽器使用鏡頭。

The online version shows drawn seal diagrams. To see the manga reference pictures, run it locally (Option 2). 線上版顯示示意圖；想看漫畫原圖請用方法二。

### Option 2: On your computer 在自己電腦上執行

You need `git` and `python3`. On a Mac, typing `git` in Terminal the first time offers to install the developer tools, which include both. 需要先裝好 `git` 和 `python3`。

1. **Download 下載專案**:

   ```sh
   git clone https://github.com/AbrahamKong/chidori.git
   cd chidori
   ```

2. **Manga seal pictures (optional, owner only) 漫畫手印圖（可選，只有 repo 擁有者能用）**: they live in the private repo `hand-seals`. In the `chidori` folder:

   ```sh
   gh auth login
   git clone https://github.com/AbrahamKong/hand-seals.git "Hand Seals"
   ```

   - The folder must be named `Hand Seals`; it is gitignored, so the pictures never reach this public repo. 資料夾名稱一定要是 `Hand Seals`。
   - Run `git pull` inside it to update the pictures. Without it, the drawn diagrams are shown instead.

3. **Start a local server 啟動**:

   ```sh
   python3 -m http.server 8000
   ```

   Keep this Terminal window open; press `Ctrl + C` to stop. 終端機視窗不要關。

4. **Open 打開網頁** <http://localhost:8000> in Chrome. The camera only works over HTTPS or `localhost`, so opening `index.html` directly will not work.

5. **Update 更新** with `git pull` in the `chidori` folder, then reload the page.

Recorded seal samples are saved per browser, so a new computer or browser (or switching between online and local) needs new recordings. 錄好的樣本存在各自的瀏覽器裡。

## How to play 怎麼玩

1. **Record samples 錄樣本**: press a seal's button (or its key, shown on the button). After a 3 s countdown it records for 3 s, so both hands are free. Record each seal 2-3 times, moving slightly, and also record some "no seal" samples with `0`. 每個手印錄 2～3 次，也要錄「沒結印」的樣本。
2. **Sign 結印**: make the seals in order, holding each briefly. The top of the screen shows the jutsu in progress.
3. **Demo 忍術示範**: the demo buttons cast any jutsu without signing.

The seal guide 結印教學 shows how to make each seal, drawn from the manga's twelve-seal chart as seen from the front (mirrored compared with the camera view), and marks the next seal to make. A photo of your own hands is saved on each card while you record.

## How it works 原理

- **Seal recognition 手印辨識**: 21 landmarks per hand, normalized across both hands, classified with k-nearest neighbors against your own samples, weighting finger straightness and the ring and little fingers so look-alike seals separate.
- **Effects 特效**: drawn live on a canvas with bloom layers; sounds are synthesized with Web Audio. MediaPipe person segmentation cuts you out for clones and body effects, and face detection finds your mouth for breath jutsu.

## Files 檔案

| File | Contents |
|---|---|
| `index.html`, `style.css` | Page and styles 頁面與樣式 |
| `main.js` | Tracking, seal recognition, recording, jutsu list, sounds 手部追蹤、手印辨識、音效 |
| `seals.js` | Seal diagrams (SVG) 手印示意圖 |
| `chidori.js`, `kirin.js` | Lightning 雷遁 |
| `fire.js` | Breath jutsu: fire, water, ash, mud 從嘴巴噴出的忍術 |
| `rasengan.js` | Rasengan family 螺旋丸系列 |
| `clone.js`, `summon.js`, `wind.js`, `earth.js`, `susanoo.js`, `susanoo-perfect.js`, `dojutsu.js`, `hiraishin.js` | Shadow Clone, Summoning, Vacuum Sphere, Earth Flow Wall, Susanoo, Perfect Susanoo, Dōjutsu, Flying Thunder God |
| `generic.js` | Shared effect styles for the archive 檔案庫的通用特效 |
| `jutsu-data.js` | Archive jutsu: names, seals, effect settings 檔案庫忍術資料 |
| `extra-jutsu.js` | Hand-written archive jutsu with no element 手動加入的無屬性忍術 |
| `tools/build-jutsu-data.py` | Builds `jutsu-data.js` from a saved copy of the Wikipedia list |
| `tools/build-jutsu-guide.py` | Builds `jutsu_guide.html` from the same list |
| `jutsu_list.html` | Saved copy of the Wikipedia jutsu tables 維基百科忍術列表的存檔 |
| `jutsu_guide.html` | Searchable jutsu list with descriptions 可搜尋的忍術列表 |

## Sources 資料來源

Jutsu names, ranks, descriptions and seal orders come from the Chinese Wikipedia article [火影忍者術列表](https://zh.wikipedia.org/wiki/%E7%81%AB%E5%BD%B1%E5%BF%8D%E8%80%85%E8%A1%93%E5%88%97%E8%A1%A8), written by Wikipedia contributors. 檔案庫的忍術名稱、等級、說明與結印順序來自中文維基百科〈火影忍者術列表〉。

- `jutsu_list.html` is a saved copy of that article's tables, and `jutsu_guide.html` contains its descriptions. Both are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), like the original; you may reuse them under the same license with credit to Wikipedia. 這兩個檔案依 CC BY-SA 4.0 授權。
- `jutsu-data.js` keeps only names, ranks, seal orders and effect settings, not the descriptions.
