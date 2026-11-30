// OpenAI Student Collective 横浜国立大学 — ページの動き
// 0. ページを開いたときの短い幕（hero/splash.js）
// 1. 要素の出現
// 2. 入口ページ冒頭の映像（hero/hero.js）の再生、紙面のスクロール同期、上端に留まる明暗境界（hero/horizon.js）
// 3. てのひら分子（assets/lab/molecule.js）の先回り描画
// 4. 作ったものの映像の切り替え、開始までのカウントダウン

// このスクリプトが動き始めた印。<head> の短いスクリプトは、6秒待ってもこの印が無ければ、動きのための
// クラスを外して本文をそのまま見せる（window.__siteOff）。その後に動き始めた場合は、映像を再生しない。
window.__site = true;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?static=1 は画面写真と点検用。動きを減らす設定と同じく、冒頭は着弾後の完成画面、紙面は全表示で止める。
const still = calm || Boolean(window.__siteOff) || /[?&]static=1/.test(location.search);
// 冒頭アイキャッチ（スプラッシュ）が閉じたら解決する。出ないページでは最初から解決済み。
let splashDone = Promise.resolve();

// --- 0. 冒頭アイキャッチ（明暗境界スリット）。has-splash は <head> のインラインscriptが付ける ---
{
  const root = document.documentElement;
  const splash = document.querySelector('[data-splash]');
  if (splash && root.classList.contains('has-splash')) {
    let opticsHandle = null;
    let closed = false;
    let openTimer = 0;
    let closeTimer = 0;
    let markDone;
    splashDone = new Promise((r) => (markDone = r));

    const cleanup = () => {
      if (closed) return;
      closed = true;
      markDone();
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      removeEventListener('keydown', onKey);
      root.classList.remove('has-splash', 'splash-open', 'splash-cut');
      splash.hidden = true;
      try {
        opticsHandle?.destroy?.();
      } catch {}
      opticsHandle = null;
    };
    const open = (closeAfter) => {
      if (closed) return;
      root.classList.add('splash-open');
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      closeTimer = setTimeout(cleanup, closeAfter);
    };
    const skip = () => open(500);
    function onKey(e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return;
      e.preventDefault();
      skip();
    }

    // moduleの実行が遅れた分は、CSS側（splash-guardの経過時間）に合わせて前倒しする
    let elapsed = 0;
    try {
      elapsed = Number(splash.getAnimations?.()[0]?.currentTime) || 0;
    } catch {}
    // ページを切り替えたときのアイキャッチ（splash-cut）は、行き先の名前だけを短く見せる
    const cut = root.classList.contains('splash-cut');
    openTimer = setTimeout(() => open(cut ? 420 : 580), Math.max(0, (cut ? 420 : 820) - elapsed));
    splash.addEventListener('click', skip);
    addEventListener('keydown', onKey);

    const canvas = splash.querySelector('.splash-optics');
    if (canvas && splash.dataset.optics) {
      import(new URL(splash.dataset.optics, document.baseURI).href)
        .then((m) => m.runSplashOptics(canvas, { duration: 1280 }))
        .then((h) => {
          if (closed) h?.destroy?.();
          else opticsHandle = h;
        })
        .catch(() => {});
    }
  }
}

// サイト内の別のページへ移るときは、次のページの冒頭で短いアイキャッチを挟む
if (!calm) {
  addEventListener('click', (ev) => {
    const a = ev.target.closest?.('a[href]');
    if (!a || a.target === '_blank' || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
    const to = new URL(a.href, location.href);
    if (to.origin !== location.origin || to.pathname === location.pathname) return;
    try {
      sessionStorage.setItem('ynu-osc:cut', '1');
    } catch {}
  });
}

// --- 1. 要素の出現 ---
const items = document.querySelectorAll('.reveal');
if (calm || !('IntersectionObserver' in window)) {
  items.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      }
    },
    { rootMargin: '0px 0px -6% 0px' },
  );
  items.forEach((el) =>
    el.getBoundingClientRect().top < innerHeight * 0.98
      ? el.classList.add('is-in')
      : io.observe(el),
  );
}

// --- 2. 軌道上の夜明け ＋ 上端にドッキングして消えない明暗境界レンズ ---
const eyecatch = document.querySelector('[data-eyecatch]');
const pageTop = document.querySelector('[data-pagehead]');
const seam = document.querySelector('[data-dawn-seam]');
const paperWorld = document.querySelector('[data-paper-world]');
const art = document.querySelector('[data-hero]');
const crown = document.querySelector('[data-horizon]');

let heroHandle = null;
let horizonHandle = null;

// ホーム冒頭の映像の3幕。開くと自動で再生し、進み具合 u（0..1）で映像（hero/hero.js）と下端の表示を同時に進める。
// 各幕の [開始秒, 終了秒, 開始u, 終了u]。合計18.5秒（hero/hero.js の TIMELINE と同じ値にする）。
//   1幕目 0〜6.2秒：本社の街から発進 → 雲 → 旅客機を追い抜く
//   2幕目 6.2〜12.5秒：太平洋を渡り、国内の大学へ着弾
//   3幕目 12.5〜18.5秒：海から横浜を越えて常盤台へ着弾、夜明け
const journey = document.documentElement.classList.contains('journey')
  ? document.querySelector('[data-journey]')
  : null;
const ACTS = [
  [0, 6.2, 0, 6.2 / 18.5],
  [6.2, 12.5, 6.2 / 18.5, 12.5 / 18.5],
  [12.5, 18.5, 12.5 / 18.5, 1],
];
const JOURNEY_END = ACTS[ACTS.length - 1][1];
const journeyLine = journey?.querySelector('[data-journey-line]');
const journeyToggle = journey?.querySelector('[data-journey-toggle]');
// ほかのページから戻ってきたとき（splash-cut）は映像を繰り返さず、最後の画面を出す
let journeyT = still || document.documentElement.classList.contains('splash-cut') ? JOURNEY_END : 0;
let journeyPlaying = false;
let journeyFrame = 0;
let journeyPrev = 0;
let beatNow = -1;

function journeyU(t) {
  for (const [t0, t1, u0, u1] of ACTS) {
    if (t <= t1) return u0 + ((t - t0) / (t1 - t0)) * (u1 - u0);
  }
  return 1;
}
function setBeat(n) {
  if (n === beatNow) return;
  beatNow = n;
  journey.dataset.beatNow = String(n);
  journey.querySelectorAll('.j-beat').forEach((el) => {
    el.classList.toggle('is-on', Number(el.dataset.beat) === n);
  });
}
// 映像のあとに出る文字のかたまりの上端を、映像（縦長の最後の場面）と、文字の下に敷く影（--copy-top）へ伝える。
// 画面が低いスマホでは文字が画の上まで届くので、どちらもこの位置に合わせて暗くする。再生中は伝えない。
const heroCopy = journey?.querySelector('.hero-title');
function syncCopyTop() {
  if (!heroCopy) return;
  const shown = !document.documentElement.classList.contains('journey-rolling');
  const top = shown ? Math.round(heroCopy.getBoundingClientRect().top - journey.getBoundingClientRect().top) : null;
  if (top !== null) journey.style.setProperty('--copy-top', `${top}px`);
  heroHandle?.setCopyTop?.(top, still);
}
function renderJourney() {
  const u = journeyU(journeyT);
  setBeat(ACTS.findIndex((a, i) => journeyT < a[1] || i === ACTS.length - 1));
  journeyLine?.style.setProperty('transform', `scaleX(${u.toFixed(4)})`);
  heroHandle?.setJourney?.(u);
  // 横浜国立大学への着弾（u = 0.9 付近）のあとに朝焼けが立ち上がる
  heroHandle?.setDawn?.(Math.max(0, (u - 0.9) / 0.1));
  // 再生が終わるまでは映像だけを見せる（文字・ヘッダー・下のページは style.css の journey-rolling で隠す）
  document.documentElement.classList.toggle('journey-rolling', !still && journeyT < JOURNEY_END);
  syncCopyTop();
  if (journeyToggle) {
    const state = journeyPlaying ? 'pause' : journeyT >= JOURNEY_END ? 'replay' : 'play';
    if (journeyToggle.dataset.state !== state) {
      journeyToggle.dataset.state = state;
      journeyToggle.textContent =
        journeyToggle.dataset[`label${state[0].toUpperCase()}${state.slice(1)}`];
    }
  }
}
function journeyTick(now) {
  journeyFrame = 0;
  if (!journeyPlaying) return;
  // タブが裏にいた時間は進めない
  journeyT = Math.min(JOURNEY_END, journeyT + Math.min(now - journeyPrev, 100) / 1000);
  journeyPrev = now;
  if (journeyT >= JOURNEY_END) journeyPlaying = false;
  renderJourney();
  if (journeyPlaying) journeyFrame = requestAnimationFrame(journeyTick);
}
function playJourney(from) {
  if (from !== undefined) journeyT = from;
  if (journeyT >= JOURNEY_END) journeyT = 0;
  heroHandle?.setPaused?.(false);
  journeyPlaying = true;
  journeyPrev = performance.now();
  cancelAnimationFrame(journeyFrame);
  renderJourney();
  journeyFrame = requestAnimationFrame(journeyTick);
}
function pauseJourney() {
  journeyPlaying = false;
  cancelAnimationFrame(journeyFrame);
  heroHandle?.setPaused?.(true);
  renderJourney();
}
if (journey) {
  journeyToggle?.addEventListener('click', () =>
    journeyPlaying ? pauseJourney() : playJourney(),
  );
  // 再生中にスクロールやキーで先へ進もうとしたら、最後の画面へ飛ばす
  const finishJourney = (ev) => {
    if (!document.documentElement.classList.contains('journey-rolling')) return;
    // ボタンのクリックと、それを発生させる Enter・Space はボタン自身に任せる
    const isActivation = ev.type === 'click' ||
      (ev.type === 'keydown' && (ev.key === 'Enter' || ev.key === ' '));
    if (isActivation && ev.target instanceof Element && ev.target.closest('[data-journey-toggle]')) return;
    if (ev.type === 'keydown' && !['Escape', 'Enter', ' ', 'ArrowDown', 'PageDown', 'End'].includes(ev.key)) return;
    journeyPlaying = false;
    cancelAnimationFrame(journeyFrame);
    journeyT = JOURNEY_END;
    renderJourney();
  };
  for (const type of ['wheel', 'touchmove', 'keydown', 'click']) {
    addEventListener(type, finishJourney, { passive: true });
  }
  // 途中まで読んだ状態で開き直したときは、映像を飛ばして最後の画面にする
  if (scrollY > 8) journeyT = JOURNEY_END;
  renderJourney();
  // カウントダウンが出る、画面の向きが変わるなどで文字の高さが変わったら、上端を測り直す
  if (heroCopy && typeof ResizeObserver !== 'undefined') new ResizeObserver(syncCopyTop).observe(heroCopy.closest('.j-beat'));
  addEventListener('resize', syncCopyTop, { passive: true });
}

// 紙面のスクロール同期。[data-scroll-sync] の上端が画面の下端近くから6割の高さまで上がるあいだに、
// --sp を 0 → 1 へ進める。スクロールを戻せば同じだけ戻る。静止条件では CSS の既定値 1 のまま全表示。
const syncItems = still ? [] : [...document.querySelectorAll('[data-scroll-sync]')];
function updateScrollSync() {
  const vh = innerHeight;
  for (const el of syncItems) {
    const top = el.getBoundingClientRect().top;
    const sp = Math.min(1, Math.max(0, (vh * 0.94 - top) / (vh * 0.32)));
    if (el._sp === sp) continue;
    el._sp = sp;
    el.style.setProperty('--sp', sp.toFixed(3));
  }
}

function updateAtmosphere() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  // 夜の面：入口ページは冒頭の映像、下層ページは見出しの帯
  const nightTop = eyecatch || pageTop;

  if (nightTop) {
    const eh = Math.max(eyecatch ? 320 : 120, nightTop.offsetHeight);
    // 3幕の無いページでは、スクロールで夜明けを進める
    const heroDawn = Math.min(1, Math.max(0, scrollY / (eh * 0.92)));
    if (!journey) heroHandle?.setDawn?.(heroDawn);

    // せり上がる .dawn-horizon が画面上端に到達する瞬間に、上端固定の .head-crown へ継ぎ目なく引き継ぐ
    let crownAlpha = 0;
    if (seam) {
      const top = seam.getBoundingClientRect().top;
      // top が 96px -> 8px に近づくあいだに 0 -> 1 でクロスフェードしてドッキング完了
      crownAlpha = Math.min(1, Math.max(0, (96 - top) / 88));
    } else {
      crownAlpha = Math.min(1, Math.max(0, (heroDawn - 0.75) / 0.25));
    }
    document.documentElement.style.setProperty('--crown-alpha', crownAlpha.toFixed(3));
    document.body.classList.toggle('is-docked', crownAlpha > 0.65);

    const afterHero = Math.max(0, scrollY - eh * 0.8);
    const remain = Math.max(1, maxScroll - eh * 0.8);
    const dayProgress = Math.min(1, Math.max(0, afterHero / remain));

    if (horizonHandle) {
      if (typeof horizonHandle.setProgress === 'function') horizonHandle.setProgress(dayProgress);
      if (typeof horizonHandle.setIntensity === 'function') horizonHandle.setIntensity(Math.max(0.01, crownAlpha));
    }
    if (paperWorld) {
      paperWorld.style.setProperty('--sun-x', `${(20 + dayProgress * 62).toFixed(1)}%`);
    }
  }
}

{
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      updateAtmosphere();
      updateScrollSync();
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  updateAtmosphere();
  updateScrollSync();
}

let heroReady = Promise.resolve();
if (art && art.dataset.src) {
  const srcUrl = new URL(art.dataset.src, document.baseURI).href;
  const texUrl = art.dataset.tex ? new URL(art.dataset.tex, document.baseURI).href : undefined;
  heroReady = import(srcUrl)
    .then((m) => {
      heroHandle = m.mountHero(art, {
        textureUrl: texUrl,
        lang: document.documentElement.lang || 'ja',
        colors: { accent: '#ff8a3d' },
      });
      updateAtmosphere();
      if (journey) renderJourney();
      addEventListener(
        'pagehide',
        () => heroHandle && heroHandle.destroy && heroHandle.destroy(),
        { once: true },
      );
      // 下敷きの画がそろってから映像を見せる（線画の代用を見せない）。4秒待っても届かなければ、そのまま見せる
      return Promise.race([heroHandle.ready, new Promise((done) => setTimeout(done, 4000))]);
    })
    .then(() => art.classList.add('is-mounted'))
    .catch(() => {});
}

// スプラッシュが閉じ、映像の準備ができてから0.8秒後に、3幕を最初から自動で再生する。
// それまでに本人が再生を始めていたら、そちらを優先する。
if (journey && !still) {
  Promise.all([splashDone, heroReady]).then(() =>
    setTimeout(() => {
      if (journeyT !== 0 || journeyPlaying) return;
      // 映像の部品を読み込めなかったときは、黒い画面を見せずに最後の画面を出す
      if (!heroHandle) {
        journeyT = JOURNEY_END;
        renderJourney();
      } else playJourney(0);
    }, 800),
  );
}

if (crown && crown.dataset.src) {
  const srcUrl = new URL(crown.dataset.src, document.baseURI).href;
  import(srcUrl)
    .then((m) => {
      if (typeof m.mountHorizon !== 'function') return;
      horizonHandle = m.mountHorizon(crown, {
        lang: document.documentElement.lang || 'ja',
      });
      crown.classList.add('is-mounted');
      updateAtmosphere();
      addEventListener(
        'pagehide',
        () => horizonHandle && horizonHandle.destroy && horizonHandle.destroy(),
        { once: true },
      );
    })
    .catch(() => {});
}

// --- 3. てのひら分子（初回表示を邪魔せずアイドリング時に即座に1枚目を準備し、黒い空枠を見せない） ---
const molContainers = document.querySelectorAll('[data-molecule-lab]');
function bootMolecule(el) {
  if (el.dataset.booted) return;
  el.dataset.booted = '1';
  const srcUrl = new URL(el.dataset.src, document.baseURI).href;
  const sdfBase = new URL(el.dataset.sdfBase, document.baseURI).href;
  import(srcUrl)
    .then((m) => {
      const handle = m.mountMoleculeLab(el, {
        sdfBase,
        lang: el.dataset.lang || document.documentElement.lang || 'ja',
        appUrl: el.dataset.appUrl || 'https://rasokiwayami.github.io/molecule-viewer/',
      });
      addEventListener(
        'pagehide',
        () => handle && handle.destroy && handle.destroy(),
        { once: true },
      );
    })
    .catch(() => {});
}

if (molContainers.length) {
  if ('IntersectionObserver' in window) {
    const molIO = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            molIO.unobserve(en.target);
            bootMolecule(en.target);
          }
        }
      },
      { rootMargin: '800px 0px' },
    );
    molContainers.forEach((el) => molIO.observe(el));
  }
  // ファーストペイント直後のアイドル時間で先回りマウント（連続rAFは画面内に入るまで停止したまま静止1フレームを描画）
  const scheduleIdle = window.requestIdleCallback || ((fn) => setTimeout(fn, 120));
  scheduleIdle(() => molContainers.forEach(bootMolecule));
}

// --- 4. 入口ページ4章：作ったものの札。画面には最初から1つ目の映像を出しておき、札を選ぶとその映像へ切り替える
const builtShow = document.querySelector('[data-built-show]');
if (builtShow) {
  const video = builtShow.querySelector('video');
  const cards = [...builtShow.querySelectorAll('[data-built-card]')];
  const hover = matchMedia('(hover: hover)').matches;
  let inView = false;
  const select = (card, play) => {
    if (!card.classList.contains('is-on')) {
      cards.forEach((c) => c.classList.toggle('is-on', c === card));
      video.poster = new URL(card.dataset.poster, document.baseURI).href;
      video.src = new URL(card.dataset.video, document.baseURI).href;
    }
    if (play) video.play().catch(() => {});
  };
  cards.forEach((card) => {
    if (hover) card.addEventListener('pointerenter', () => select(card, true));
    card.addEventListener('focus', () => select(card, inView));
    card.addEventListener('click', () => select(card, true));
  });
  select(cards[0], false);
  // 画面そのものを押しても、流す・止めるを切り替えられる
  builtShow.querySelector('.built-screen').addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
  video.addEventListener('playing', () => builtShow.classList.add('is-playing'));
  ['pause', 'emptied'].forEach((ev) => video.addEventListener(ev, () => builtShow.classList.remove('is-playing')));
  // マウスのある画面では、見えているあいだ自動で流す。指で触る画面では、札を押してから流す。画面の外では止める
  new IntersectionObserver(
    ([en]) => {
      inView = en.isIntersecting;
      if (!inView) video.pause();
      else if (hover && !calm) video.play().catch(() => {});
    },
    { threshold: 0.45 },
  ).observe(builtShow);
}

// 開始までのカウントダウン。100分の1秒まで刻み、開始後は隠す
const cds = [...document.querySelectorAll('[data-cd-start]')];
if (cds.length) {
  const parts = cds.map((el) => ({
    el,
    start: Date.parse(el.dataset.cdStart),
    d: el.querySelector('[data-cd="d"]'),
    h: el.querySelector('[data-cd="h"]'),
    m: el.querySelector('[data-cd="m"]'),
    s: el.querySelector('[data-cd="s"]'),
    cs: el.querySelector('[data-cd="cs"]'),
  }));
  const two = (n) => String(n).padStart(2, '0');
  const calmCd = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tickCd = () => {
    const now = Date.now();
    let live = false;
    for (const c of parts) {
      const left = c.start - now;
      c.el.hidden = left <= 0;
      if (left <= 0) continue;
      live = true;
      c.d.textContent = Math.floor(left / 864e5);
      c.h.textContent = two(Math.floor(left / 36e5) % 24);
      c.m.textContent = two(Math.floor(left / 6e4) % 60);
      c.s.textContent = two(Math.floor(left / 1e3) % 60);
      c.cs.textContent = calmCd ? '' : `.${two(Math.floor(left / 10) % 100)}`;
    }
    if (!live) return;
    if (calmCd) setTimeout(tickCd, 1000);
    else requestAnimationFrame(tickCd);
  };
  tickCd();
}
