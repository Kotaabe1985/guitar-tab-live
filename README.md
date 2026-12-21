# GuitarTab Live
iPhone Safari (PWA) で動くリアルタイム採譜。`index.html` 単体で動作（HTTPS または localhost が必要＝マイク権限）。
- core.js: 単音(MPM)+和音(ハーモニック・サリエンス)解析 / ギター運指ソルバー(Viterbi) / 量子化 / MusicXML・ASCIIタブ出力
- app.js: 音声入力(AudioWorklet)・スペクトルフラックス発音検出・UI
- build.js: core.js+app.js を index.src.html に埋め込み index.html を生成
- test/: `node test/test.js`(解析/運指の単体テスト), `node test/e2e.js`(Playwrightでデモを通す)
