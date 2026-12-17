// 全ページを幅1440と390で、静止条件（?static=1：冒頭は着弾後の完成画面、紙面は全表示）で開き、横のはみ出しとエラーを測って、画面写真を shots/ に保存する。
// 使い方: node shots.cjs http://localhost:8791/ynu-student-collective/   （先に docs/ をその場所で配信しておく）
// Playwright は PW で場所を指定できる。
const { chromium } = require(process.env.PW || 'playwright');
const path = require('path');
const fs = require('fs');
const base = process.argv[2];
const pages = ['', 'events/', 'archive/', 'archive/2026-12-04/', 'archive/2026-10-22/', 'projects/', 'about/'];
const name = (lang, p) => `${lang}-${p ? p.replace(/\/$/, '').replace(/\//g, '-') : 'home'}`;
(async () => {
  fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });
  const b = await chromium.launch();
  let bad = 0;
  for (const w of [1440, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: w === 390 ? 2 : 1 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    for (const lang of ['ja', 'en']) for (const pg of pages) {
      errs.length = 0;
      await p.goto(base + (lang === 'en' ? 'en/' : '') + pg + '?static=1', { waitUntil: 'networkidle' });
      await p.waitForTimeout(600);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const n = name(lang, pg);
      await p.screenshot({ path: path.join(__dirname, 'shots', `${n}-${w}-first.png`) });
      // 全体の写真では、出現の動きと下の固定メニューを外す
      await p.addStyleTag({ content: '.reveal{opacity:1!important;transform:none!important;transition:none!important}.tabbar{display:none!important}' });
      await p.waitForTimeout(150);
      await p.screenshot({ path: path.join(__dirname, 'shots', `${n}-${w}.png`), fullPage: true });
      if (over > 0 || errs.length) bad++;
      console.log(n, w, 'overflow', over, errs.length ? 'errors: ' + errs.join(' | ') : '');
    }
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
