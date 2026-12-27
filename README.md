<div align="center">
  <img src="docs/wide-tree.jpg" alt="A golden-thread Christmas tree made from 725,000 luminous particles" width="100%">
  <h1>Merry Christmas</h1>
  <p><strong>A little universe for the people you love.</strong></p>
  <p>A memory album wrapped in starlight — for your partner, your friends, and every moment worth keeping.</p>
  <p><a href="https://meimeiliu852-code.github.io/particle-christmas-tree/"><img alt="Open the live experience" src="https://img.shields.io/badge/OPEN_THE_LIVE_EXPERIENCE-ffd166?style=for-the-badge&labelColor=171717"></a></p>
  <p>
    <img alt="WebGL 60 FPS" src="https://img.shields.io/badge/WebGL-60_FPS-ffd166?style=flat-square&labelColor=171717">
    <img alt="725K particles" src="https://img.shields.io/badge/particles-725K%2B-ffd166?style=flat-square&labelColor=171717">
    <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-86d9bd?style=flat-square&labelColor=171717">
    <img alt="Zero runtime dependencies" src="https://img.shields.io/badge/runtime_deps-0-86d9bd?style=flat-square&labelColor=171717">
  </p>
  <sub>English · <a href="#中文简介">中文简介 ↓</a></sub>
</div>

A golden thread wakes a Christmas tree. Open your hands and it becomes a galaxy. Photos, GIFs, and videos you share with someone become tiny colored stars you can reach for and open with a pinch.

No timelines. No likes. Just your people, floating somewhere quiet.

<p align="center">
  <img src="docs/goldline-entry.jpg" alt="A single golden thread in the dark" width="49%">
  <img src="docs/wide-galaxy.jpg" alt="The Christmas tree scattered into a galaxy" width="49%">
</p>
<p align="center"><sub>One golden thread → a tree of light → your own galaxy</sub></p>

## ✦ A memory album with a heartbeat

- **Add your shared moments.** Photos, GIFs, and short videos become stars in the same sky. No fixed photo limit.
- **Make the galaxy yours.** Pinch to open a photo. Stretch both hands to zoom the galaxy. Close your fist to bring the tree back.
- **Stay private by design.** Photos, videos, and camera frames never leave the device. No account, no upload, no tracking.

## ✦ How to play

| Intent | Gesture or input |
| --- | --- |
| Start the night | Touch or click the golden thread to begin the score and tree together |
| Scatter the tree | Open one hand, palm forward |
| Rebuild the tree | Hold an open palm, then close it into a fist for about 0.65 s |
| Aim at a memory | Point with your index finger; a gold ring locks the star |
| Open a memory | Pinch once with the other hand, or hold a single-hand pinch to peek |
| Zoom the galaxy | Move two open palms together or apart |
| Mouse / touch | Drag to rotate, wheel or pinch to zoom, double-tap to switch scenes |

Keyboard: `Space` switches / skips, `R` replays, `Home` resets, `H` toggles hints. Browsers require one gesture before audible autoplay; the golden thread is that gesture.

## ✦ Under the hood

Native WebGL / Canvas, on-device MediaPipe hand tracking, an original score, and zero runtime dependencies. Everything ships in one offline HTML file. The 4K WebGL path keeps more than 725,000 particles near 60 FPS on Apple M5; a 2.1 MP Canvas fallback takes over automatically when WebGL is unavailable.

## ✦ Run it

Requires **Node.js 20+**. The website itself has no npm dependencies.

```bash
npm start       # http://127.0.0.1:4173
npm test        # offline build, CSP, layout, gesture state machine, simulated album
npm run finish  # single-file offline edition + site and source packages
```

Or open the generated `打开圣诞树.html` with no server and no internet connection.

<details>
<summary><b>Project structure, customization & browser notes</b></summary>

| Path | Purpose |
| --- | --- |
| `scene.js` | 3D projection, particles, 360° ornaments, gold thread, star, snow, WebGL / Canvas renderers |
| `main.js` | Pure-black golden-line entry, score sync, timeline, camera, gestures and photo layout |
| `gestures.js`, `gestures-worker.js` | Hand pose logic, two-hand roles and local MediaPipe inference |
| `album.js`, `album.css` | Local photo / GIF / video processing, paging and viewer |
| `Fantasy-on-Jupiter.mp3` | Original score, losslessly trimmed from the bell to the original ending |
| `scripts/`, `tests/` | Zero-dependency build and packaging, state-machine and browser regressions |

**Make it yours:** change the title and metadata in `index.html`, palette and timing constants in `scene.js`, and replace `Fantasy-on-Jupiter.mp3` with your own audio. Run `npm run finish` to rebuild every deliverable. The final bell and tree timings are documented in `main.js` and `scene.js`.

**Verified here:** Chrome, 4K WebGL at about 60 FPS; Canvas fallback with five viewport sizes; desktop and phone layouts; keyboard, pointer, simulated camera, two-hand state machine and 1,000-item album stress test. Camera gestures require HTTPS or localhost and permission. Real-device hand accuracy still depends on lighting, framing and hardware.

</details>

## ✦ Credits, privacy & license

- **Original score:** “Fantasy on Jupiter”, written and supplied by the project author. No third-party music is bundled.
- **Open-source work:** [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) (Apache-2.0) and Cormorant Garamond (SIL OFL). See [NOTICE.txt](NOTICE.txt), `vendor/` and `fonts/`.
- **Your memories stay yours.** Media is decoded in memory, never sent to a server, never stored across refreshes, and never included in a shared URL.
- **License:** [MIT](LICENSE) © 2026 meimeiliu852-code.

<details>
<summary><b>中文简介</b></summary>

### 把和重要的人留下的回忆，放进一片星河

一条金线唤醒由 72 万颗粒子组成的圣诞树。张开手，它散成星河，你和朋友、恋人分享过的照片、动图与视频，会化作其中微小而明亮的彩色光点。伸手选中，回忆才会靠近。

**氛围感是主线。** 原创配乐、360° 红宝石与珍珠挂饰、纯黑金线开场，都只为让这个小小的私人宇宙更完整。

- 支持照片、GIF、视频，可在星河中用双手缩放、瞄准和放大查看
- 照片与摄像头画面只留在本机，无账号、无上传、无数据留存
- 原生 WebGL / Canvas，本地 MediaPipe 手势识别，零运行时依赖，可离线打开

```bash
npm start       # 本地预览
npm run finish  # 生成离线单文件、网站包与源码包
```

</details>

<div align="center">
  <sub>Made for a quiet night, a loud galaxy, and someone you want beside you.</sub>
</div>
