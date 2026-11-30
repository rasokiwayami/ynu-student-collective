// 共有カードの画像（assets/media/share.jpg、1200×630）を、ホーム冒頭の映像の着弾の場面から作る。
// 使い方: node share.cjs http://localhost:8001/   （先に repo の直下を `python3 -m http.server 8001` で配信しておく）
// 映像の最後の場面（hero/city.js の横浜の場面）を変えたら作り直す。Playwright は PW で場所を指定できる。
const { chromium } = require(process.env.PW || 'playwright');
const path = require('path');
const base = process.argv[2];
const U = 0.9; // 光が広場に届いた直後
(async () => {
  // GPU の無い環境でも地球の場面を描けるよう、ソフトウェア描画を許す
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto(`${base}hero/demo.html?u=${U}&paused=1&bare=1`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const out = path.join(__dirname, 'assets', 'media', 'share.jpg');
  await p.screenshot({ path: out, type: 'jpeg', quality: 88 });
  console.log('saved', path.relative(__dirname, out));
  await b.close();
})();
