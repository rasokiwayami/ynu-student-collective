// ホーム冒頭の映像のうち、地上の場面（本社の街からの発進と旅客機の追い抜き、海、横浜と常盤台の夜明け）。
// Canvas 2D で、同梱の空撮風の画を下敷きにして光と空気を重ねる。画が届くまでは線とシルエットで代わりに描く。
// hero.js が地球の場面（国内の大学への着弾）とつないで使う。進み具合 u（0..1）は setJourney で受け取る。

const TAU = Math.PI * 2;

// 3つの場面（発進と追い抜き・海・横浜）の境界（u）。場面どうしは DISSOLVE の幅で重ねて溶かす。
const BOUNDS = [0, 0.6, 0.8, 1];
const DISSOLVE = 0.02;
// 横浜の場面の中で、横浜国立大学に着弾する時点（場面内の進み 0..1）。
const YNU_IMPACT = 0.42;
const DEFAULT_NODE_LABEL = "YOKOHAMA NATIONAL UNIV. · TOKIWADAI";

const INK = "#05070d";
const HAZE_INK = "#0a0f1d";
const PLAT = "255,247,232";
const AMB = "255,154,62";
const COP = "212,63,26";
const WINDOW_COLORS = ["#ffd9a0", "#ffc27a", "#fff1d6", "#ffe7bf", "#c9d8ff"];
// 光の帯は、赤銅の広いにじみ・琥珀・白金の芯の3回を加算で重ねる。[太さの倍率, 色, 濃さ]
const LIGHT_PASSES = [[7, COP, 0.09], [3, AMB, 0.3], [1, PLAT, 0.95]];

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const rgba = (rgb, a) => `rgba(${rgb},${clamp(a).toFixed(3)})`;
const wrap01 = (x) => ((x % 1) + 1) % 1;
const mixRgb = (a, b, t) =>
  `rgb(${Math.round(mix(a[0], b[0], t))},${Math.round(mix(a[1], b[1], t))},${Math.round(mix(a[2], b[2], t))})`;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
}

// ---------------------------------------------------------------------------
// 光の部品（にじみ・雲・月）。一度だけ作って使い回す。
// ---------------------------------------------------------------------------

function glowSprite(stops) {
  const cv = makeCanvas(128, 128);
  const c = cv.getContext("2d");
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return cv;
}

function tinted(mask, paint) {
  const cv = makeCanvas(mask.width, mask.height);
  const c = cv.getContext("2d");
  c.drawImage(mask, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = paint(c);
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

function buildSprites() {
  const R = rng(7);
  const clouds = [];
  for (let k = 0; k < 4; k++) {
    const mask = makeCanvas(512, 256);
    const c = mask.getContext("2d");
    for (let i = 0; i < 80; i++) {
      const px = 256 + ((R() + R() + R()) / 1.5 - 1) * 200;
      const core = 1 - Math.abs(px - 256) / 240;
      const py = 156 - R() * 78 * core + R() * 22;
      const r = 22 + R() * 54 * core;
      const g = c.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(255,255,255,0.2)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.fill();
    }
    // 上面に細かいこぶを足して、輪郭に雲らしい凹凸を出す
    for (let i = 0; i < 90; i++) {
      const px = 256 + ((R() + R() + R()) / 1.5 - 1) * 190;
      const core = 1 - Math.abs(px - 256) / 240;
      const py = 150 - (0.45 + R() * 0.6) * 74 * core;
      const r = 7 + R() * 20;
      const g = c.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, "rgba(255,255,255,0.2)");
      g.addColorStop(0.6, "rgba(255,255,255,0.1)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(px, py, r, 0, TAU);
      c.fill();
    }
    clouds.push({
      // 上面は月明かりの銀青、腹は深い藍
      body: tinted(mask, (c2) => {
        const g = c2.createLinearGradient(0, 60, 0, 200);
        g.addColorStop(0, "#a9bbdc");
        g.addColorStop(0.4, "#3c4d7c");
        g.addColorStop(1, "#0c1330");
        return g;
      }),
      // 光が通り抜けるときに内側から灯る色
      lit: tinted(mask, (c2) => {
        const g = c2.createRadialGradient(256, 150, 0, 256, 150, 250);
        g.addColorStop(0, "#ffd9a0");
        g.addColorStop(0.35, "#ff9a3e");
        g.addColorStop(1, "#d43f1a");
        return g;
      }),
    });
  }

  const moon = makeCanvas(64, 64);
  {
    const c = moon.getContext("2d");
    c.fillStyle = "#f4efe2";
    c.beginPath();
    c.arc(32, 32, 22, 0, TAU);
    c.fill();
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.arc(22, 27, 21, 0, TAU);
    c.fill();
  }

  return {
    clouds,
    moon,
    warm: glowSprite([
      [0, rgba(PLAT, 1)],
      [0.12, "rgba(255,226,172,0.85)"],
      [0.36, rgba(AMB, 0.34)],
      [0.7, rgba(COP, 0.08)],
      [1, rgba(COP, 0)],
    ]),
    amber: glowSprite([[0, rgba(AMB, 0.85)], [0.45, rgba(AMB, 0.24)], [1, rgba(AMB, 0)]]),
    copper: glowSprite([[0, rgba(COP, 0.85)], [0.5, rgba(COP, 0.26)], [1, rgba(COP, 0)]]),
    blue: glowSprite([[0, "rgba(150,176,255,0.7)"], [0.5, "rgba(96,124,220,0.2)"], [1, "rgba(96,124,220,0)"]]),
    red: glowSprite([[0, "rgba(255,120,96,1)"], [0.25, "rgba(255,54,40,0.7)"], [1, "rgba(255,40,30,0)"]]),
  };
}

// ---------------------------------------------------------------------------
// 建築のシルエット。幕ごとに1枚の板へ描いておき、毎フレームは板を貼るだけにする。
// エッジのリムライト（rim / rim2）は Path2D で持ち、明るさを毎フレーム変える。
// ---------------------------------------------------------------------------

function newPlate(L, width, height, ox) {
  const PH = Math.ceil(height) + 2;
  const cv = makeCanvas(width * L.dpr, PH * L.dpr);
  const c = cv.getContext("2d");
  c.scale(L.dpr, L.dpr);
  return { cv, c, W: width, PH, G: PH - 2, ox, rim: new Path2D(), rim2: new Path2D(), reds: [], an: {} };
}

function litWindows(c, R, x0, x1, y0, y1, o) {
  const { px, py, lit } = o;
  for (let y = y0 + py * 0.7; y < y1 - py * 0.4; y += py) {
    const inset = o.inset ? o.inset(y) : 0;
    const floorLit = lit * (0.45 + R() * 1.1); // 階ごとに明かりの数をばらつかせる
    for (let x = x0 + inset + px * 0.4; x < x1 - inset - px * 0.5; x += px) {
      if (R() > floorLit) continue;
      c.globalAlpha = 0.22 + R() * 0.68;
      c.fillStyle = WINDOW_COLORS[(R() * WINDOW_COLORS.length) | 0];
      c.fillRect(x, y, px * 0.58, py * 0.4);
    }
  }
  c.globalAlpha = 1;
}

function block(P, R, x, w, h, o = {}) {
  const c = P.c;
  const y = P.G - h;
  const taper = (o.taper || 0) * w * 0.5;
  c.fillStyle = o.color || INK;
  c.beginPath();
  c.moveTo(x, P.G);
  c.lineTo(x + taper, y);
  c.lineTo(x + w - taper, y);
  c.lineTo(x + w, P.G);
  c.closePath();
  c.fill();
  if (o.sheen) {
    // ガラス面に映る夜空
    const g = c.createLinearGradient(0, y, 0, P.G);
    g.addColorStop(0, "rgba(70,100,190,0.16)");
    g.addColorStop(0.6, "rgba(70,100,190,0)");
    c.fillStyle = g;
    c.fill();
  }
  litWindows(c, R, x, x + w, y, P.G, {
    px: o.px || 5,
    py: o.py || 6,
    lit: o.lit ?? 0.4,
    inset: taper ? (yy) => (taper * (P.G - yy)) / h : null,
  });
  if (o.rimL) {
    P.rim.moveTo(x, P.G);
    P.rim.lineTo(x + taper, y);
  }
  if (o.rimR) {
    P.rim.moveTo(x + w, P.G);
    P.rim.lineTo(x + w - taper, y);
  }
  P.rim2.moveTo(x + taper, y);
  P.rim2.lineTo(x + w - taper, y);
}

function skyline(P, R, x0, x1, hMin, hMax, o = {}) {
  for (let x = x0; x < x1; ) {
    const w = (o.wMin || 6) + R() * ((o.wMax || 22) - (o.wMin || 6));
    const dens = o.density ? o.density(x + w / 2) : 1;
    block(P, R, x, w + 0.6, (hMin + R() * (hMax - hMin)) * dens, {
      color: o.color,
      px: o.px || 3.4,
      py: o.py || 4,
      lit: o.lit ?? 0.3,
    });
    x += w;
  }
}

function cluster(P, R, cx, n, spread, hMax, o = {}) {
  for (let i = 0; i < n; i++) {
    const g = (R() + R() + R()) / 1.5 - 1;
    const w = P.unit * (0.014 + R() * 0.02);
    const h = P.unit * hMax * (0.35 + 0.65 * R()) * (1 - Math.abs(g) * 0.45);
    const x = cx + g * spread - w / 2;
    block(P, R, x, w, h, { px: 3.2, py: 3.8, lit: 0.42, rimL: x > cx, rimR: x <= cx, ...o });
  }
}

// 格子の鉄塔（テレビ塔など）。細い線だけで描く。
function latticeTower(P, x, h, baseHalf) {
  const c = P.c;
  const G = P.G;
  c.strokeStyle = "rgba(255,196,136,0.5)";
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(x - baseHalf, G);
  c.lineTo(x, G - h);
  c.lineTo(x + baseHalf, G);
  for (let k = 1; k < 7; k++) {
    const f0 = (k - 1) / 7;
    const f1 = k / 7;
    const w0 = baseHalf * (1 - f0);
    const w1 = baseHalf * (1 - f1);
    c.moveTo(x - w0, G - h * f0);
    c.lineTo(x + w1, G - h * f1);
    c.moveTo(x + w0, G - h * f0);
    c.lineTo(x - w1, G - h * f1);
  }
  c.stroke();
  P.reds.push([x, G - h, 0.8]);
}

function buildSanFrancisco(L) {
  const { W, a } = L;
  const fx = L.bx;
  const P = newPlate(L, W, a * 0.56, 0);
  P.unit = a;
  const { c, G } = P;
  const R = rng(11);

  // 遠景：マリンの丘とゴールデンゲートブリッジ
  c.fillStyle = "#090d1a";
  c.beginPath();
  c.moveTo(0, G);
  for (let x = 0; x <= W; x += 8) {
    const n = x / W;
    c.lineTo(x, G - a * (0.012 + 0.03 * (0.5 + 0.5 * Math.sin(n * 9 + 1.3)) + 0.012 * Math.sin(n * 31)));
  }
  c.lineTo(W, G);
  c.fill();

  const bx0 = L.wide ? W * 0.6 : -W * 0.08;
  const bx1 = L.wide ? W * 0.672 : W * 0.3;
  const th = a * 0.105;
  const span = bx1 - bx0;
  const deckY = G - th * 0.3;
  const towers = [bx0 + span * 0.3, bx0 + span * 0.7];
  c.fillStyle = HAZE_INK;
  c.fillRect(bx0 - span * 0.2, deckY, span * 1.4, Math.max(1, th * 0.03));
  for (const tx of towers) {
    const hw = th * 0.045;
    c.beginPath();
    c.moveTo(tx - hw, G);
    c.lineTo(tx - hw * 0.7, G - th);
    c.lineTo(tx + hw * 0.7, G - th);
    c.lineTo(tx + hw, G);
    c.fill();
    // 塔の門形の開口
    for (let k = 0; k < 4; k++) {
      const oy = G - th * (0.42 + k * 0.14);
      c.clearRect(tx - hw * 0.34, oy - th * 0.09, hw * 0.68, th * 0.085);
    }
    P.rim.moveTo(tx + hw, G);
    P.rim.lineTo(tx + hw * 0.7, G - th);
    P.reds.push([tx, G - th - 1, 0.7]);
  }
  // 主ケーブルと吊り材。暗い空では見えないので、リムライトの線として持つ
  const cable = (xa, ya, xb, yb, sag) => {
    let prevX = xa;
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const x = mix(xa, xb, t);
      const y = mix(ya, yb, t) + sag * 4 * t * (1 - t);
      if (i === 0) P.rim2.moveTo(x, y);
      else P.rim2.lineTo(x, y);
      if (x - prevX > 3.2 && y < deckY - 1.5) {
        P.rim2.moveTo(x, y);
        P.rim2.lineTo(x, deckY);
        P.rim2.moveTo(x, y);
        prevX = x;
      }
    }
  };
  cable(towers[0], G - th, towers[1], G - th, th * 0.62);
  cable(bx0 - span * 0.12, deckY, towers[0], G - th, th * 0.1);
  cable(towers[1], G - th, bx1 + span * 0.12, deckY, th * 0.1);
  c.fillStyle = "#ffb469";
  for (let x = bx0 - span * 0.18; x < bx1 + span * 0.18; x += 5) {
    c.globalAlpha = 0.3 + R() * 0.45;
    c.fillRect(x, deckY - 1, 0.9, 0.9);
  }
  c.globalAlpha = 1;

  // 中景：かすんだ街並み
  skyline(P, R, Math.max(bx1 + span * 0.24, fx - a * 0.4), W, a * 0.05, a * 0.2, {
    color: "#080c18",
    wMin: a * 0.03,
    wMax: a * 0.07,
    lit: 0.16,
  });

  // 近景：ミッションベイのガラスの本社ビル群（ローアングルなので上へ向かって少し絞る）
  const hq = [
    [-0.31, 0.18, 0.2, 0.5],
    [0.13, 0.16, 0.33, 0.55],
    [0.31, 0.22, 0.22, 0.45],
    [-0.105, 0.21, 0.44, 0.62],
  ];
  for (const [dx, w, h, lit] of hq) {
    if (L.wide && dx < -0.2) continue; // デスクトップでは橋を見せるため、左の低層棟を置かない
    const x = fx + dx * a;
    const main = h > 0.4;
    block(P, R, x, w * a, h * a, {
      taper: 0.07,
      sheen: true,
      px: a * 0.0064,
      py: a * 0.0108,
      lit,
      rimL: main || dx > 0,
      rimR: main || dx < 0,
    });
    // 屋上の機械室
    c.fillStyle = INK;
    c.fillRect(x + w * a * 0.3, G - h * a - a * 0.014, w * a * 0.4, a * 0.016);
  }
  const roofY = G - 0.44 * a - a * 0.014;
  c.fillRect(fx - 1, roofY - a * 0.02, 2, a * 0.02);
  P.an.roof = [fx, roofY - a * 0.02];
  P.reds.push([fx + 0.2 * a, G - 0.33 * a - 2, 0.9]);

  // 足元の街灯
  for (let x = fx - a * (L.wide ? 0.12 : 0.45); x < fx + a * 0.6; x += a * 0.045) {
    c.globalAlpha = 0.5 + R() * 0.4;
    c.fillStyle = "#ffc27a";
    c.fillRect(x + R() * 6, G - 3 - R() * 2, 1.3, 1.3);
  }
  c.globalAlpha = 1;
  return P;
}

function tsutenkaku(P, x, h) {
  const { c, G } = P;
  const pt = (dx, f) => [x + dx * h, G - f * h];
  const poly = (pts) => {
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
    c.fill();
  };
  c.fillStyle = INK;
  // 開いた脚
  for (const sg of [-1, 1]) {
    poly([pt(sg * 0.105, 0), pt(sg * 0.075, 0), pt(sg * 0.026, 0.27), pt(sg * 0.046, 0.27)]);
  }
  poly([pt(-0.062, 0.26), pt(0.062, 0.26), pt(0.058, 0.305), pt(-0.058, 0.305)]);
  // 胴の鉄骨
  const hwAt = (f) => mix(0.044, 0.03, (f - 0.305) / 0.4);
  c.globalAlpha = 0.86;
  poly([pt(-hwAt(0.305), 0.305), pt(hwAt(0.305), 0.305), pt(hwAt(0.705), 0.705), pt(-hwAt(0.705), 0.705)]);
  c.globalAlpha = 1;
  c.strokeStyle = "rgba(255,200,140,0.42)";
  c.lineWidth = 0.55;
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const f0 = 0.305 + (k * 0.4) / 6;
    const f1 = 0.305 + ((k + 1) * 0.4) / 6;
    const [ax, ay] = pt(-hwAt(f0), f0);
    const [bx, by] = pt(hwAt(f1), f1);
    const [cx, cy] = pt(hwAt(f0), f0);
    const [dx, dy] = pt(-hwAt(f1), f1);
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.moveTo(cx, cy);
    c.lineTo(dx, dy);
    c.moveTo(dx, dy);
    c.lineTo(bx, by);
  }
  c.stroke();
  // 張り出した展望台と塔頂
  poly([pt(-0.036, 0.705), pt(-0.064, 0.75), pt(-0.066, 0.815), pt(-0.05, 0.835), pt(0.05, 0.835), pt(0.066, 0.815), pt(0.064, 0.75), pt(0.036, 0.705)]);
  poly([pt(-0.034, 0.835), pt(0.034, 0.835), pt(0.028, 0.885), pt(-0.028, 0.885)]);
  poly([pt(-0.012, 0.885), pt(0.012, 0.885), pt(0.006, 0.93), pt(-0.006, 0.93)]);
  c.fillRect(x - 0.5, G - h, 1, h * 0.08);
  c.fillStyle = "#fff1d6";
  for (const f of [0.772, 0.797]) {
    for (let dx = -0.056; dx <= 0.056; dx += 0.0125) {
      c.globalAlpha = 0.55 + 0.4 * Math.abs(Math.sin(dx * 400 + f * 30));
      c.fillRect(x + dx * h - 0.5, G - f * h, 1, 1);
    }
  }
  c.globalAlpha = 1;
  for (const sg of [-1, 1]) {
    P.rim.moveTo(...pt(sg * 0.105, 0));
    P.rim.lineTo(...pt(sg * 0.046, 0.27));
    P.rim.lineTo(...pt(sg * hwAt(0.705), 0.705));
    P.rim.lineTo(...pt(sg * 0.064, 0.75));
    P.rim.lineTo(...pt(sg * 0.066, 0.815));
  }
  P.reds.push([x, G - h, 1]);
}

const SKYTREE_PROFILE = [
  [0, 0.06], [0.06, 0.05], [0.2, 0.042], [0.4, 0.034], [0.545, 0.029], [0.552, 0.04], [0.572, 0.047],
  [0.578, 0.043], [0.59, 0.045], [0.6, 0.04], [0.605, 0.021], [0.7, 0.019], [0.705, 0.03], [0.722, 0.033],
  [0.735, 0.027], [0.74, 0.012], [0.78, 0.011], [0.785, 0.008], [0.86, 0.0075], [0.865, 0.0045], [1, 0.002],
];

function skytree(P, x, h) {
  const { c, G } = P;
  const outline = (upTo) => {
    const pts = SKYTREE_PROFILE.filter(([f]) => f <= upTo);
    c.beginPath();
    pts.forEach(([f, hw], i) => (i ? c.lineTo(x + hw * h, G - f * h) : c.moveTo(x + hw * h, G - f * h)));
    for (let i = pts.length - 1; i >= 0; i--) c.lineTo(x - pts[i][1] * h, G - pts[i][0] * h);
    c.closePath();
  };
  c.fillStyle = INK;
  outline(1);
  c.fill();
  // 胴の鉄骨トラス：輪郭で切り抜いた中に、斜めの格子と水平のリングを細く引く
  c.save();
  outline(0.545);
  c.clip();
  c.strokeStyle = "rgba(255,206,150,0.3)";
  c.lineWidth = 0.5;
  c.beginPath();
  const step = h * 0.0165;
  for (let y = -h * 0.2; y < h * 0.7; y += step) {
    c.moveTo(x - h * 0.07, G - y);
    c.lineTo(x + h * 0.07, G - y - h * 0.16);
    c.moveTo(x + h * 0.07, G - y);
    c.lineTo(x - h * 0.07, G - y - h * 0.16);
  }
  for (let f = 0.05; f < 0.545; f += 0.062) {
    c.moveTo(x - h * 0.07, G - f * h);
    c.lineTo(x + h * 0.07, G - f * h);
  }
  c.stroke();
  c.restore();
  // 展望台の窓
  c.fillStyle = "#fff1d6";
  for (const [f, hw] of [[0.566, 0.043], [0.584, 0.042], [0.716, 0.03]]) {
    for (let dx = -hw; dx <= hw; dx += 0.0085) {
      c.globalAlpha = 0.5 + 0.45 * Math.abs(Math.sin(dx * 700 + f * 50));
      c.fillRect(x + dx * h - 0.45, G - f * h, 0.9, 0.9);
    }
  }
  c.globalAlpha = 1;
  for (const sg of [-1, 1]) {
    SKYTREE_PROFILE.forEach(([f, hw], i) => {
      const px = x + sg * hw * h;
      const py = G - f * h;
      if (i) P.rim.lineTo(px, py);
      else P.rim.moveTo(px, py);
    });
  }
  P.reds.push([x, G - h, 1.1], [x, G - 0.865 * h, 0.7], [x - 0.045 * h, G - 0.6 * h, 0.6], [x + 0.045 * h, G - 0.6 * h, 0.6]);
}

function buildJapan(L) {
  const { W, a } = L;
  const ox = W * 0.06;
  const P = newPlate(L, W + ox * 2, a * 0.36, ox);
  P.unit = a;
  const { c, G } = P;
  const R = rng(23);
  const at = L.wide
    ? { osaka: 0.6, nagoya: 0.7, fuji: 0.765, tokyo: 0.845, sapporo: 0.957 }
    : { osaka: 0.15, nagoya: 0.37, fuji: 0.5, tokyo: 0.655, sapporo: 0.9 };
  const X = (k) => ox + at[k] * W;
  const near = (x, k, sd) => Math.exp(-Math.pow((x - X(k)) / (W * sd), 2));

  // 海岸沿いの低い街並み。都市の近くほど高く密になる
  skyline(P, R, 0, P.W, a * 0.006, a * 0.024, {
    color: "#080c18",
    wMin: 4,
    wMax: 13,
    lit: 0.34,
    density: (x) => 0.45 + 1.5 * near(x, "tokyo", 0.09) + 1.1 * near(x, "osaka", 0.07) + 0.9 * near(x, "nagoya", 0.05) + 0.6 * near(x, "sapporo", 0.04),
  });

  // 大阪：通天閣と街
  cluster(P, R, X("osaka") + a * 0.02, 12, a * 0.11, 0.085);
  tsutenkaku(P, X("osaka") - a * 0.03, a * 0.19);
  // 名古屋：2本の円筒形の高層とテレビ塔
  cluster(P, R, X("nagoya"), 8, a * 0.07, 0.07);
  for (const [dx, h] of [[-0.012, 0.118], [0.012, 0.106]]) {
    const bx = X("nagoya") + dx * a;
    block(P, R, bx - a * 0.009, a * 0.018, h * a, { px: 3, py: 3.6, lit: 0.5, rimL: true, rimR: true });
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(bx, G - h * a, a * 0.009, a * 0.004, 0, 0, TAU);
    c.fill();
  }
  latticeTower(P, X("nagoya") + a * 0.055, a * 0.085, a * 0.012);
  // 東京：スカイツリーと摩天楼
  cluster(P, R, X("tokyo") + a * 0.015, 20, a * 0.15, 0.15);
  skytree(P, X("tokyo") - a * 0.05, a * 0.31);
  // 札幌：テレビ塔と街の灯り
  cluster(P, R, X("sapporo"), 7, a * 0.05, 0.05);
  latticeTower(P, X("sapporo") - a * 0.012, a * 0.07, a * 0.009);

  P.an = {
    osaka: [X("osaka") - a * 0.03, G - a * 0.19],
    nagoya: [X("nagoya") + a * 0.012, G - a * 0.118],
    tokyo: [X("tokyo") - a * 0.05, G - a * 0.31],
    sapporo: [X("sapporo") - a * 0.012, G - a * 0.07],
    fujiX: at.fuji,
    cityX: [X("osaka"), X("nagoya"), X("tokyo"), X("sapporo")],
  };
  return P;
}

function buildYokohama(L) {
  const { W, a } = L;
  const ox = W * 0.04;
  const P = newPlate(L, W + ox * 2, a * 0.4, ox);
  P.unit = a;
  const { c, G } = P;
  const R = rng(37);
  const at = L.wide
    ? { bridge0: 0.3, bridge1: 0.46, sail: 0.497, wheel: 0.576, queens: 0.628, landmark: 0.762, hill: 0.9, hillW: 0.085 }
    : { bridge0: -0.14, bridge1: 0.2, sail: 0.115, wheel: 0.335, queens: 0.44, landmark: 0.7, hill: 0.885, hillW: 0.13 };
  const X = (f) => ox + f * W;

  // 遠景のかすんだ街並み
  skyline(P, R, 0, P.W, a * 0.006, a * 0.026, { color: "#090d1a", wMin: 3, wMax: 11, lit: 0.3 });

  // ベイブリッジ（斜張橋）
  {
    const x0 = X(at.bridge0);
    const x1 = X(at.bridge1);
    const span = x1 - x0;
    const th = a * 0.13;
    const deckY = G - th * 0.3;
    c.fillStyle = HAZE_INK;
    c.fillRect(x0 - span * 0.3, deckY, span * 1.5, Math.max(1.2, th * 0.035));
    for (let x = x0 - span * 0.26; x < x1 + span * 0.2; x += span * 0.115) c.fillRect(x, deckY, 1.6, th * 0.3);
    for (const tx of [x0 + span * 0.32, x0 + span * 0.68]) {
      const gap = th * 0.045;
      c.fillStyle = HAZE_INK;
      for (const sg of [-1, 1]) c.fillRect(tx + sg * gap - th * 0.012, G - th, th * 0.024, th);
      c.fillRect(tx - gap, G - th, gap * 2, th * 0.03);
      c.fillRect(tx - gap, G - th * 0.72, gap * 2, th * 0.025);
      c.fillRect(tx - gap, deckY - th * 0.01, gap * 2, th * 0.04);
      for (let k = 0; k < 9; k++) {
        const ty = G - th * (0.98 - k * 0.05);
        const reach = span * (0.165 - k * 0.0165);
        for (const sg of [-1, 1]) {
          P.rim2.moveTo(tx, ty);
          P.rim2.lineTo(tx + sg * reach, deckY);
        }
      }
      P.rim.moveTo(tx + gap + th * 0.012, G);
      P.rim.lineTo(tx + gap + th * 0.012, G - th);
      P.reds.push([tx - gap, G - th - 1, 0.7], [tx + gap, G - th - 1, 0.7]);
    }
    c.fillStyle = "#ffb469";
    for (let x = x0 - span * 0.28; x < x1 + span * 0.18; x += 4.5) {
      c.globalAlpha = 0.3 + R() * 0.5;
      c.fillRect(x, deckY - 1, 0.9, 0.9);
    }
    c.globalAlpha = 1;
  }

  // みなとみらいの中層
  skyline(P, R, X(at.sail) - a * 0.03, X(at.landmark) + a * 0.1, a * 0.03, a * 0.085, { wMin: a * 0.016, wMax: a * 0.036, lit: 0.36 });

  // ヨットの帆の形のホテル
  {
    const x = X(at.sail);
    const h = a * 0.15;
    const w = h * 0.54;
    const sail = () => {
      c.beginPath();
      c.moveTo(x, G);
      c.lineTo(x, G - h);
      c.quadraticCurveTo(x + w * 1.06, G - h * 0.74, x + w, G);
      c.closePath();
    };
    c.fillStyle = INK;
    sail();
    c.fill();
    c.save();
    sail();
    c.clip();
    litWindows(c, R, x, x + w, G - h, G, { px: 3, py: 3.8, lit: 0.5 });
    c.restore();
    P.rim.moveTo(x, G - h);
    P.rim.quadraticCurveTo(x + w * 1.06, G - h * 0.74, x + w, G);
    P.rim2.moveTo(x, G);
    P.rim2.lineTo(x, G - h);
    P.reds.push([x, G - h, 0.7]);
  }

  // 段々に低くなる3棟（屋根は海へ向かってなだらかに下がる）
  [0.145, 0.18, 0.215].forEach((hf, i) => {
    const w = a * 0.05;
    const x = X(at.queens) + i * w * 1.12;
    const h = hf * a;
    const roof = () => {
      c.beginPath();
      c.moveTo(x, G);
      c.lineTo(x, G - h + a * 0.022);
      c.quadraticCurveTo(x + w * 0.35, G - h, x + w, G - h);
      c.lineTo(x + w, G);
      c.closePath();
    };
    c.fillStyle = INK;
    roof();
    c.fill();
    c.save();
    roof();
    c.clip();
    litWindows(c, R, x, x + w, G - h, G, { px: 3.2, py: 4, lit: 0.44 });
    c.restore();
    P.rim.moveTo(x, G);
    P.rim.lineTo(x, G - h + a * 0.022);
    P.rim2.moveTo(x, G - h + a * 0.022);
    P.rim2.quadraticCurveTo(x + w * 0.35, G - h, x + w, G - h);
  });

  // ランドマークタワー：上へ絞りながら段をつけ、頂部を一段細くした台形
  {
    const x = X(at.landmark);
    const h = a * 0.35;
    const prof = [[0, 0.15], [0.3, 0.139], [0.3, 0.132], [0.6, 0.121], [0.6, 0.114], [0.86, 0.104], [0.86, 0.09], [0.94, 0.088], [0.94, 0.074], [1, 0.074]];
    const shape = () => {
      c.beginPath();
      prof.forEach(([f, hw], i) => (i ? c.lineTo(x + hw * h, G - f * h) : c.moveTo(x + hw * h, G - f * h)));
      for (let i = prof.length - 1; i >= 0; i--) c.lineTo(x - prof[i][1] * h, G - prof[i][0] * h);
      c.closePath();
    };
    c.fillStyle = INK;
    shape();
    c.fill();
    const g = c.createLinearGradient(0, G - h, 0, G);
    g.addColorStop(0, "rgba(70,100,190,0.14)");
    g.addColorStop(0.5, "rgba(70,100,190,0)");
    c.fillStyle = g;
    c.fill();
    c.save();
    shape();
    c.clip();
    litWindows(c, R, x - 0.15 * h, x + 0.15 * h, G - h * 0.985, G, { px: a * 0.0072, py: a * 0.0098, lit: 0.36 });
    c.restore();
    for (const sg of [-1, 1]) {
      prof.forEach(([f, hw], i) => {
        if (i) P.rim.lineTo(x + sg * hw * h, G - f * h);
        else P.rim.moveTo(x + sg * hw * h, G - f * h);
      });
      // 角の柱型
      P.rim2.moveTo(x + sg * 0.09 * h, G);
      P.rim2.lineTo(x + sg * 0.062 * h, G - 0.86 * h);
    }
    P.rim2.moveTo(x - 0.074 * h, G - h);
    P.rim2.lineTo(x + 0.074 * h, G - h);
    P.reds.push([x - 0.07 * h, G - h - 1, 0.9], [x + 0.07 * h, G - h - 1, 0.9]);
    P.an.landmark = [x, G - h];
  }

  // 手前：常盤台の丘。木立の稜線で縁取り、頂に横浜国立大学の灯を置く
  {
    const sx = X(at.hill);
    const hw = at.hillW * W;
    const height = (x) => {
      const d = (x - sx) / hw;
      const rise = sstep(sx - hw * 2.6, sx - hw * 1.2, x);
      return a * (0.118 * Math.exp(-d * d) + 0.03 * rise);
    };
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(sx - hw * 2.7, G);
    const ridge = [];
    for (let x = sx - hw * 2.7; x <= P.W + 4; x += 2.6) {
      const hgt = height(x);
      // 樹冠のなだらかなこぶ
      const tree = a * (0.004 * Math.sin(x * 0.07) + 0.002 * Math.sin(x * 0.19 + 1.7) + 0.0015 * R()) * sstep(0, a * 0.02, hgt);
      const y = G - hgt - tree;
      c.lineTo(x, y);
      ridge.push([x, y]);
    }
    c.lineTo(P.W + 4, G);
    c.closePath();
    c.fill();
    ridge.forEach(([x, y], i) => (i ? P.rim2.lineTo(x, y) : P.rim2.moveTo(x, y)));
    // 木立の間のキャンパスの灯りと、丘のふもとの家々
    for (let i = 0; i < 30; i++) {
      const x = sx + (R() * 2 - 1) * hw * 1.7;
      const hgt = height(x);
      if (x < 0 || x > P.W || hgt < a * 0.02) continue;
      c.globalAlpha = 0.25 + R() * 0.55;
      c.fillStyle = WINDOW_COLORS[(R() * 4) | 0];
      c.fillRect(x, G - hgt * (0.12 + R() * 0.7), 1.2, 1.1);
    }
    c.globalAlpha = 1;
    P.an.beacon = [sx, G - height(sx) - a * 0.004];
  }

  P.an.wheel = [X(at.wheel), G - a * 0.088, a * 0.074];
  P.an.sunX = X(at.wheel) + W * 0.02;
  return P;
}

// ---------------------------------------------------------------------------
// 描画本体
// ---------------------------------------------------------------------------

function layoutOf(W, H, dpr) {
  const wide = W >= 820 && W >= H;
  return {
    W,
    H,
    dpr,
    wide,
    // 建築の大きさの基準。スマホでは画面の上半分に収まるよう小さくする
    a: wide ? Math.min(H, W * 0.62) : Math.min(H * 0.68, W * 1.5),
    // 主役を置く位置。デスクトップは左下に文字が載るので右寄り、スマホは上半分
    fx: wide ? W * 0.68 : W * 0.54,
    // 発進する光の柱の位置（1・2幕）。デスクトップでは見出しの右へ逃がす
    bx: wide ? W * 0.76 : W * 0.54,
    hy: wide ? H * 0.6 : H * 0.4,
    font: wide ? 10.5 : 9,
  };
}

function createRenderer(main, nodeLabel, mirror) {
  const sp = buildSprites();
  const R = rng(3);
  const stars = Array.from({ length: 280 }, () => ({
    x: R(), y: R(), r: R() < 0.12 ? 1.6 : 1, b: 0.25 + R() * 0.75, f: 0.6 + R() * 2.2, p: R() * TAU, d: 0.3 + R() * 0.7,
  }));
  const clouds = Array.from({ length: 34 }, (_, i) => ({
    x: R(), y: 0.04 + R() * 0.8, d: [0.4, 0.4, 0.62, 0.62, 1, 1, 1.7][i % 7], k: i % 4, sc: 0.9 + R() * 0.8, flip: R() < 0.5,
  })).sort((p, q) => p.d - q.d);
  const dust = Array.from({ length: 80 }, () => ({ x: R(), y: R(), l: 0.4 + R(), v: 0.5 + R(), a: 0.2 + R() * 0.8 }));
  const sparks = Array.from({ length: 640 }, () => ({ x: R(), v: R(), f: 1.2 + R() * 3.4, p: R() * TAU }));
  const deck = Array.from({ length: 30 }, (_, i) => ({ x: R(), row: i % 5, k: i % 4, sc: 0.7 + R() * 0.8 }));
  const gulls = Array.from({ length: 7 }, (_, i) => ({
    x: 0.55 + i * 0.21 + R() * 0.1, y: R(), sc: [0.55, 0.8, 1.9, 0.65, 1.15, 2.5, 0.9][i], p: R() * TAU,
  }));

  let L = null;
  let plates = {};
  let warmTimer = 0;
  let fxCanvas = null;
  let fxCtx = null;
  let endedAt = null; // u が 1 に着いた時刻。着弾の余韻を実時間で進めるために持つ
  let copy = null; // 映像のあとにページが文字を重ねているあいだ { top: 文字の上端（px）, k: 出現の進み 0..1 }
  const builders = { sf: buildSanFrancisco, japan: buildJapan, yokohama: buildYokohama };

  function plate(name) {
    return (plates[name] ||= builders[name](L));
  }

  function resize(W, H, dpr) {
    L = layoutOf(W, H, dpr);
    plates = {};
    fxCanvas = null;
    fxCtx = null;
    // 幕の切り替えで引っかからないよう、各幕を1度ずつ裏のキャンバスに描いておく
    // （板の生成と、画像のGPUへの転送がここで済む）
    clearTimeout(warmTimer);
    let next = 0;
    const warm = () => {
      if (!L || next >= scenes.length) return;
      const c = ensureFx();
      c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
      drawScene(c, next, (BOUNDS[next] + BOUNDS[next + 1]) / 2, 0, 0);
      next++;
      warmTimer = setTimeout(warm, 40);
    };
    warmTimer = setTimeout(warm, 60);
  }

  function ensureFx() {
    if (!fxCanvas) {
      fxCanvas = makeCanvas(L.W * L.dpr, L.H * L.dpr);
      fxCtx = fxCanvas.getContext("2d", { alpha: false });
    }
    return fxCtx;
  }

  // --- 共通の描画 ---

  function glow(c, sprite, x, y, r, alpha, squash = 1) {
    if (alpha <= 0.004 || r <= 0.5) return;
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(sprite, x - r, y - r * squash, r * 2, r * 2 * squash);
    c.globalAlpha = 1;
  }

  function skyFill(c, y1, stops) {
    const g = c.createLinearGradient(0, 0, 0, y1);
    for (const [o, col] of stops) g.addColorStop(o, col);
    c.fillStyle = g;
    c.fillRect(0, 0, L.W, L.H);
  }

  function drawStars(c, alpha, t, yLimit, drift = 0) {
    if (alpha <= 0.01) return;
    c.fillStyle = "#fff";
    for (const s of stars) {
      const y = s.y * L.H * 0.92;
      if (y > yLimit) continue;
      const x = wrap01(s.x + drift * s.d) * L.W;
      const twinkle = 0.72 + 0.28 * Math.sin(t * s.f + s.p);
      c.globalAlpha = alpha * s.b * twinkle * clamp((yLimit - y) / (L.H * 0.16));
      c.fillRect(x, y, s.r, s.r);
    }
    c.globalAlpha = 1;
  }

  function drawMoon(c, alpha) {
    const x = L.wide ? L.W * 0.9 : L.W * 0.84;
    const y = L.wide ? L.H * 0.17 : L.H * 0.135;
    const r = L.a * 0.016;
    c.globalCompositeOperation = "lighter";
    glow(c, sp.blue, x, y, r * 9, 0.3 * alpha);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 0.92 * alpha;
    c.drawImage(sp.moon, x - r * 1.45, y - r * 1.45, r * 2.9, r * 2.9);
    c.globalAlpha = 1;
    return x;
  }

  // 光の帯。pts は尾から頭へ並べた [x0,y0,x1,y1,…]。tail は尾の濃さ（頭を1として）
  function lightPath(c, pts, w, alpha, tail = 0) {
    const n = pts.length;
    if (n < 4 || alpha <= 0.004) return;
    const x0 = pts[0];
    const y0 = pts[1];
    const x1 = pts[n - 2];
    const y1 = pts[n - 1];
    if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 1) return;
    c.beginPath();
    c.moveTo(x0, y0);
    for (let i = 2; i < n; i += 2) c.lineTo(pts[i], pts[i + 1]);
    for (const [k, col, al] of LIGHT_PASSES) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, rgba(col, al * alpha * tail));
      g.addColorStop(1, rgba(col, al * alpha));
      c.strokeStyle = g;
      c.lineWidth = w * k;
      c.stroke();
    }
  }

  function cubicAt(p, t) {
    const m = 1 - t;
    const b0 = m * m * m;
    const b1 = 3 * m * m * t;
    const b2 = 3 * m * t * t;
    const b3 = t * t * t;
    return [b0 * p[0] + b1 * p[2] + b2 * p[4] + b3 * p[6], b0 * p[1] + b1 * p[3] + b2 * p[5] + b3 * p[7]];
  }

  function cubicPts(p, t0, t1, n = 26) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const [x, y] = cubicAt(p, mix(t0, t1, i / n));
      out.push(x, y);
    }
    return out;
  }

  // 大気の粒子。カメラの進む向きと逆へ流して速度感を出す
  function drawDust(c, dx, dy, phase, alpha) {
    if (alpha <= 0.01) return;
    c.strokeStyle = "rgba(200,216,255,1)";
    c.lineWidth = 0.7;
    for (const d of dust) {
      const x = wrap01(d.x + dx * phase * d.v) * (L.W + 200) - 100;
      const y = wrap01(d.y + dy * phase * d.v) * (L.H + 200) - 100;
      const len = (14 + 46 * d.l) * d.v;
      c.globalAlpha = alpha * d.a * 0.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - dx * len, y - dy * len);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // 水面のきらめき。横長の細い光を、奥ほど細かく手前ほど大きく散らす
  function glitter(c, y0, t, drift, cx, spread, rgb, alpha, from, to) {
    if (alpha <= 0.01) return;
    c.fillStyle = `rgb(${rgb})`;
    const depth = L.H - y0;
    for (let i = from; i < to; i++) {
      const g = sparks[i];
      const flick = Math.sin(t * g.f + g.p);
      if (flick < 0) continue;
      const v = g.v;
      const w = 1.5 + 24 * v * v;
      const x = cx + (wrap01(g.x + drift * (0.15 + v)) - 0.5) * spread * (0.3 + v * 1.3);
      c.globalAlpha = alpha * flick * (1 - v * 0.55);
      c.fillRect(x - w / 2, y0 + 1.5 + v * v * depth, w, 0.8 + v * 1.1);
    }
    c.globalAlpha = 1;
  }

  function seaFill(c, y0, top, bottom) {
    const g = c.createLinearGradient(0, y0, 0, L.H);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.fillRect(0, y0, L.W, L.H - y0);
  }

  function drawPlate(c, P, gx, gy, rimA, rim2A, reflect, t) {
    const x = gx - P.ox;
    if (reflect > 0) {
      c.save();
      c.translate(x, gy);
      c.scale(1, -0.5);
      c.globalAlpha = reflect;
      c.drawImage(P.cv, 0, -P.G, P.W, P.PH);
      c.restore();
    }
    c.drawImage(P.cv, x, gy - P.G, P.W, P.PH);
    c.save();
    c.translate(x, gy - P.G);
    c.globalCompositeOperation = "lighter";
    const g = c.createLinearGradient(0, 0, 0, P.G);
    g.addColorStop(0, rgba(PLAT, rimA));
    g.addColorStop(1, rgba(AMB, rimA * 0.8));
    c.strokeStyle = g;
    c.lineWidth = 0.85;
    c.stroke(P.rim);
    c.strokeStyle = rgba("255,206,150", rim2A);
    c.lineWidth = 0.5;
    c.stroke(P.rim2);
    // 航空障害灯
    for (const [rx, ry, size] of P.reds) {
      const blink = 0.5 + 0.5 * Math.sin(t * 2.3 + rx * 0.37);
      glow(c, sp.red, rx, ry, 5.5 * size, 0.35 + 0.65 * blink);
    }
    c.restore();
  }

  // 細い計器ラベル。目印から引き出し線を上へ伸ばし、その先に文字を置く
  function label(c, ax, ay, text, alpha, len = L.a * 0.05, { mirrorText = mirror, fontSize = L.font } = {}) {
    if (alpha <= 0.02) return;
    c.save();
    c.font = `500 ${fontSize}px ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace`;
    if ("letterSpacing" in c) c.letterSpacing = L.wide ? "0.14em" : "0.08em";
    c.textBaseline = "alphabetic";
    const tw = c.measureText(text).width;
    const topY = ay - len;
    const tx = clamp(ax - 3, 12, L.W - 12 - tw);
    c.globalAlpha = alpha;
    c.strokeStyle = rgba(PLAT, 0.5);
    c.lineWidth = 0.75;
    c.beginPath();
    c.moveTo(ax, ay - 4);
    c.lineTo(ax, topY);
    c.moveTo(ax - 3, topY);
    c.lineTo(ax + 9, topY);
    c.stroke();
    c.fillStyle = rgba(AMB, 0.95);
    c.fillRect(ax - 1.5, ay - 1.5, 3, 3);
    c.fillStyle = rgba(PLAT, 0.9);
    if (mirrorText) {
      c.translate(tx + tw / 2, 0);
      c.scale(-1, 1);
      c.fillText(text, -tw / 2, topY - 6);
    } else c.fillText(text, tx, topY - 6);
    c.restore();
  }

  // 旅客機の横向きのシルエット（機首が右）。len は全長
  function airliner(c, x, y, len, t, under) {
    c.save();
    c.translate(x, y);
    c.scale(len, len);
    const poly = (pts) => {
      c.beginPath();
      for (let i = 0; i < pts.length; i += 2) (i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[i], pts[i + 1]));
      c.closePath();
      c.fill();
    };
    // 2本の飛行機雲
    for (const ey of [0.062, 0.076]) {
      const g = c.createLinearGradient(-0.12, 0, -4.2, 0);
      g.addColorStop(0, "rgba(232,238,255,0)");
      g.addColorStop(0.03, "rgba(232,238,255,0.62)");
      g.addColorStop(0.4, "rgba(214,224,255,0.2)");
      g.addColorStop(1, "rgba(214,224,255,0)");
      c.fillStyle = g;
      poly([-0.1, ey - 0.003, -4.2, ey - 0.028, -4.2, ey + 0.034, -0.1, ey + 0.003]);
    }
    c.fillStyle = INK;
    // 奥の主翼、垂直尾翼、水平尾翼
    poly([0.06, -0.04, -0.13, -0.078, -0.16, -0.078, -0.05, -0.044]);
    poly([-0.34, -0.046, -0.455, -0.205, -0.505, -0.205, -0.455, -0.04]);
    poly([-0.4, -0.018, -0.53, -0.036, -0.548, -0.026, -0.44, -0.002]);
    // 胴体
    c.beginPath();
    c.moveTo(0.5, 0.008);
    c.quadraticCurveTo(0.475, -0.044, 0.4, -0.05);
    c.lineTo(-0.3, -0.05);
    c.lineTo(-0.5, -0.036);
    c.lineTo(-0.5, -0.02);
    c.lineTo(-0.22, 0.05);
    c.lineTo(0.42, 0.05);
    c.quadraticCurveTo(0.49, 0.042, 0.5, 0.008);
    c.fill();
    // 手前の主翼、ウィングレット、エンジン
    poly([0.085, 0.02, -0.16, 0.088, -0.215, 0.088, -0.06, 0.032]);
    poly([-0.19, 0.088, -0.226, 0.05, -0.236, 0.05, -0.215, 0.088]);
    c.beginPath();
    c.ellipse(-0.025, 0.074, 0.052, 0.019, 0, 0, TAU);
    c.fill();

    c.lineWidth = 1 / len;
    c.lineCap = "round";
    // 背は月明かり、腹は追い抜いていく光で照らされる
    c.strokeStyle = "rgba(190,206,255,0.5)";
    c.beginPath();
    c.moveTo(0.48, -0.02);
    c.quadraticCurveTo(0.46, -0.047, 0.4, -0.05);
    c.lineTo(-0.3, -0.05);
    c.moveTo(-0.345, -0.05);
    c.lineTo(-0.455, -0.205);
    c.lineTo(-0.505, -0.205);
    c.stroke();
    if (under > 0.01) {
      c.strokeStyle = rgba(AMB, under);
      c.beginPath();
      c.moveTo(0.49, 0.02);
      c.quadraticCurveTo(0.48, 0.046, 0.42, 0.05);
      c.lineTo(-0.22, 0.05);
      c.lineTo(-0.5, -0.02);
      c.moveTo(0.085, 0.02);
      c.lineTo(-0.16, 0.088);
      c.stroke();
    }
    // 客室の窓
    c.fillStyle = "#ffe2b0";
    for (let wx = -0.27; wx < 0.37; wx += 0.0125) {
      c.globalAlpha = 0.5 + 0.3 * Math.sin(wx * 310);
      c.fillRect(wx, -0.014, 0.0052, 0.0052);
    }
    c.globalAlpha = 1;
    // 翼端のストロボ（2連の閃光）と赤い衝突防止灯
    c.globalCompositeOperation = "lighter";
    const ph = t % 1.15;
    const strobe = ph < 0.05 || (ph > 0.13 && ph < 0.18) ? 1 : 0.07;
    glow(c, sp.blue, -0.214, 0.088, 0.065, strobe);
    glow(c, sp.blue, -0.5, -0.03, 0.045, strobe * 0.8);
    glow(c, sp.red, 0.02, -0.052, 0.03, 0.25 + 0.75 * sstep(0.75, 1, Math.sin(t * 5.2)));
    c.restore();
  }

  // --- 発進から巡航まで。1本の軌道を1台のカメラで追う ---
  // 本社の屋上から10本の光が束のまま真上へ上がり、雲の中で一方向へ曲がって水平になり、旅客機を追い抜く。
  // 座標は屋上を原点にした世界座標（x は進む向き、y は上）。10本は軌道の法線方向へ並べた平行な線で、
  // 間隔は進んだ距離に応じて少しずつ広がるだけ。途中で1本にまとまったり、分かれたりしない。
  // --- 光の共通部品 ---
  // 根元が細く先が太い光の帯。カメラへ向かってくる（または遠ざかる）光を遠近で描く
  function beam(c, x0, y0, x1, y1, w0, w1, alpha) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1 || alpha <= 0.004) return;
    const nx = -dy / len;
    const ny = dx / len;
    for (const [k, col, al] of [[2.6, COP, 0.16], [1, AMB, 0.55], [0.34, PLAT, 0.95]]) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, rgba(col, al * alpha * 0.35));
      g.addColorStop(1, rgba(col, al * alpha));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x0 + nx * w0 * k, y0 + ny * w0 * k);
      c.lineTo(x1 + nx * w1 * k, y1 + ny * w1 * k);
      c.lineTo(x1 - nx * w1 * k, y1 - ny * w1 * k);
      c.lineTo(x0 - nx * w0 * k, y0 - ny * w0 * k);
      c.fill();
    }
  }
  // 先頭が空気を切り裂く衝撃波。進行方向 an の後ろへ開く
  function bowShock(c, x, y, an, size, alpha) {
    if (alpha <= 0.01 || size < 2) return;
    c.lineCap = "round";
    for (const [open, len, al, w] of [[0.5, 1, 0.5, 1.4], [0.3, 1.5, 0.3, 1], [0.78, 0.6, 0.22, 0.8]]) {
      for (const sg of [-1, 1]) {
        const b = an + Math.PI + sg * open;
        const g = c.createLinearGradient(x, y, x + Math.cos(b) * size * len, y + Math.sin(b) * size * len);
        g.addColorStop(0, `rgba(226,236,255,${(al * alpha).toFixed(3)})`);
        g.addColorStop(1, "rgba(226,236,255,0)");
        c.strokeStyle = g;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + Math.cos(b - sg * 0.2) * size * len * 0.5, y + Math.sin(b - sg * 0.2) * size * len * 0.5, x + Math.cos(b) * size * len, y + Math.sin(b) * size * len);
        c.stroke();
      }
    }
  }

  // --- 1カット目：屋上を見下ろすカメラの手前から、10本が1本ずつ飛び出して背後へ抜けていく ---
  const LAUNCH = 0.3; // 最初の場面のうち、発進に使う割合（約1.9秒）
  const LAUNCH_ANGLE = [-1.92, -1.05, -2.5, -0.62, -1.57, -2.95, -0.2, -2.2, -1.3, -0.85];
  // 実写調の下敷き。読み込めるまでは線画の場面で代用する
  const plateLoads = [];
  const loadPlate = (name) => {
    const im = new Image();
    plateLoads.push(new Promise((done) => {
      im.addEventListener("load", done, { once: true });
      im.addEventListener("error", done, { once: true });
    }));
    im.onload = () => globalThis.dispatchEvent?.(new Event("hero-plate"));
    im.src = new URL(`../assets/media/${name}.jpg`, import.meta.url).href;
    return im;
  };
  const ready = (im) => im.complete && im.naturalWidth > 0;
  const airPlate = loadPlate("sky-airliner"); // 機首は (0.5, 0.54)、翼幅は画の幅の約6割
  const aheadPlate = loadPlate("sky-ahead"); // 水平線は上から0.62
  const seaPlate = loadPlate("sea-approach"); // 水平線は上から0.665
  // 画の中の点 (fx, fy) を画面の (tx, ty) に合わせ、画面を覆う大きさで描く。返り値は実際の位置と画の幅
  function drawCover(c, im, fx, fy, tx, ty, zoom, flip) {
    const { W, H } = L;
    const sc = Math.max(W / im.naturalWidth, H / im.naturalHeight) * zoom;
    const w = im.naturalWidth * sc;
    const h = im.naturalHeight * sc;
    const ox = clamp(tx - fx * w, W - w, 0);
    const oy = clamp(ty - fy * h, H - h, 0);
    if (flip) {
      c.save();
      c.translate(2 * ox + w, 0);
      c.scale(-1, 1);
      c.drawImage(im, ox, oy, w, h);
      c.restore();
    } else c.drawImage(im, ox, oy, w, h);
    return [ox + fx * w, oy + fy * h, w];
  }
  const hqPlate = loadPlate("hq-aerial");
  const HQ_PAD = [0.49, 0.515]; // 画の中の、屋上の円い台の中心
  const HQ_NAME = (typeof document !== "undefined" && document.documentElement.lang || "ja").startsWith("ja") ? "OpenAI 本社（サンフランシスコ）" : "OpenAI HQ, San Francisco";
  const hash1 = (n) => {
    const v = Math.sin(n * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  // 上空から見下ろした街。真下の点（画面の下の外）から離れるほど、建物が外へ倒れて見える
  function launchCity(c, t, vx, vy, lit) {
    const { W, H, a } = L;
    const nx = W * 0.5;
    const ny = H * 1.3;
    const HQ_H = 0.24;
    const gy = ny + (vy - ny) * (1 - HQ_H);
    const cell = a * 0.13;
    const up = (x, y, h) => [nx + (x - nx) / (1 - h), ny + (y - ny) / (1 - h)];
    const quad = (p) => {
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(p[2], p[3]);
      c.lineTo(p[4], p[5]);
      c.lineTo(p[6], p[7]);
      c.closePath();
      c.fill();
    };
    const box = (x0, y0, x1, y1, h, seed, hq) => {
      const [ax, ay] = up(x0, y0, h);
      const [bx, by] = up(x1, y1, h);
      c.fillStyle = hq ? "#0a0f1a" : "#070a12";
      if (x1 < nx) quad([x1, y0, x1, y1, bx, by, bx, ay]);
      else if (x0 > nx) quad([x0, y0, x0, y1, ax, by, ax, ay]);
      c.fillStyle = hq ? "#0d1320" : "#090d16";
      quad([x0, y1, x1, y1, bx, by, ax, by]);
      // 手前の壁の窓
      const nu = Math.max(2, Math.floor((x1 - x0) / (a * (hq ? 0.011 : 0.013))));
      const nv = Math.max(1, Math.floor(h / (hq ? 0.022 : 0.03)));
      const sz = Math.max(1.2, a * 0.0032);
      for (let v = 0; v < nv; v++) {
        const fv = (v + 0.5) / nv;
        const lx = mix(x0, ax, fv);
        const rx = mix(x1, bx, fv);
        const y = mix(y1, by, fv);
        for (let u = 0; u < nu; u++) {
          const r = hash1(seed * 7.13 + u * 3.7 + v * 11.3);
          if (r > (hq ? 0.72 : 0.5)) continue;
          c.fillStyle = rgba(r < 0.1 ? PLAT : AMB, (hq ? 0.8 : 0.7) + 0.2 * lit);
          c.fillRect(mix(lx, rx, (u + 0.5) / nu) - sz / 2, y - sz * 0.7, sz, sz * 1.4);
        }
      }
      c.fillStyle = hq ? "#141b2a" : "#0c111b";
      c.fillRect(ax, ay, bx - ax, by - ay);
      c.strokeStyle = rgba(PLAT, hq ? 0.5 + 0.4 * lit : 0.1 + 0.25 * lit);
      c.lineWidth = hq ? 1.4 : 0.8;
      c.strokeRect(ax, ay, bx - ax, by - ay);
      if (hq) {
        const m = (bx - ax) * 0.06;
        c.strokeStyle = rgba(PLAT, 0.22);
        c.strokeRect(ax + m, ay + m, bx - ax - 2 * m, by - ay - 2 * m);
      }
    };
    c.fillStyle = "#04060b";
    c.fillRect(-W, -H, W * 3, H * 3);
    const i0 = -Math.ceil((W * 0.75) / cell);
    const j0 = -Math.ceil((gy + H * 0.35) / cell);
    const j1 = Math.floor((ny - gy) / cell) - 1;
    // 通りの灯りと車
    c.globalCompositeOperation = "lighter";
    c.lineWidth = cell * 0.12;
    c.strokeStyle = rgba(AMB, 0.07 + 0.08 * lit);
    c.beginPath();
    for (let i = i0; i <= -i0; i++) {
      c.moveTo(nx + (i + 0.5) * cell, gy + j0 * cell);
      c.lineTo(nx + (i + 0.5) * cell, gy + (j1 + 1) * cell);
    }
    for (let j = j0; j <= j1; j++) {
      c.moveTo(nx + i0 * cell, gy + (j + 0.5) * cell);
      c.lineTo(nx - i0 * cell, gy + (j + 0.5) * cell);
    }
    c.stroke();
    for (let n = 0; n < 70; n++) {
      const along = wrap01(hash1(n + 0.3) + t * 0.05 * (0.5 + hash1(n + 9)) * (n % 2 ? 1 : -1));
      const lane = Math.round(mix(n % 3 ? i0 : j0, n % 3 ? -i0 : j1, hash1(n * 1.7))) + 0.5;
      const x = n % 3 ? nx + lane * cell : nx + mix(i0, -i0, along) * cell;
      const y = n % 3 ? gy + mix(j0, j1 + 1, along) * cell : gy + lane * cell;
      c.fillStyle = n % 2 ? "rgba(255,236,200,0.8)" : "rgba(255,80,60,0.7)";
      c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
    }
    glow(c, sp.copper, vx, gy, a * 0.7, 0.25 + 0.4 * lit, 0.7);
    c.globalCompositeOperation = "source-over";
    // 奥の列から手前へ。本社のまわりは広場として空ける
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= -i0; i++) {
        if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue;
        const seed = i * 57 + j * 131;
        const r = hash1(seed);
        if (r < 0.1) continue;
        const half = cell * (0.24 + 0.1 * hash1(seed + 5));
        const h = 0.05 + 0.2 * Math.pow(hash1(seed + 2), 2);
        box(nx + i * cell - half, gy + j * cell - half, nx + i * cell + half, gy + j * cell + half, h, seed, false);
      }
      if (j === 1) box(nx - cell * 1.05, gy - cell * 0.68, nx + cell * 1.05, gy + cell * 0.68, HQ_H, 1, true);
    }
  }
  function sceneLaunch(c, k, t) {
    const { W, H, a } = L;
    const R = Math.hypot(W, H) * 0.85;
    let flash = 0;
    const shots = [];
    for (let i = 0; i < 10; i++) {
      const age = (k - (0.17 + 0.055 * i)) / 0.15;
      shots.push(age);
      if (age > 0) flash += Math.exp(-Math.pow((age - 0.95) / 0.3, 2));
    }
    const shake = a * 0.012 * Math.min(1, flash);
    const vx = W * 0.5;
    const vy = H * 0.6;
    const zoom = mix(0.85, 1.08, k);
    c.fillStyle = "#04060b";
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(vx + Math.sin(t * 53) * shake, vy + Math.sin(t * 67 + 1) * shake);
    c.scale(zoom, zoom);
    c.translate(-vx, -vy);
    const lit = Math.min(1, flash);
    if (hqPlate.complete && hqPlate.naturalWidth) {
      // 空撮の画を、屋上の円い台が発射点に重なるように敷く
      const sc = Math.max(W / hqPlate.naturalWidth, H / hqPlate.naturalHeight) * 1.45;
      c.drawImage(hqPlate, vx - HQ_PAD[0] * hqPlate.naturalWidth * sc, vy - HQ_PAD[1] * hqPlate.naturalHeight * sc, hqPlate.naturalWidth * sc, hqPlate.naturalHeight * sc);
      c.fillStyle = `rgba(4,6,14,${(0.5 - 0.3 * lit).toFixed(3)})`;
      c.fillRect(-W, -H, W * 3, H * 3);
      c.globalCompositeOperation = "lighter";
      glow(c, sp.copper, vx, vy, a * 0.8, 0.3 * lit, 0.8);
      c.globalCompositeOperation = "source-over";
    } else launchCity(c, t, vx, vy, lit);
    c.globalCompositeOperation = "lighter";
    const charge = sstep(0, 0.17, k);
    for (let n = 0; n < 3; n++) {
      c.beginPath();
      c.ellipse(vx, vy, a * (0.05 + 0.035 * n), a * (0.05 + 0.035 * n) * 0.62, 0, 0, TAU);
      c.strokeStyle = rgba(PLAT, (0.7 - 0.2 * n) * charge);
      c.lineWidth = 1.2;
      c.stroke();
    }
    glow(c, sp.warm, vx, vy, a * (0.06 + 0.1 * charge + 0.12 * Math.min(1, flash)), 0.9 * charge);
    // 10本。屋上から伸びた帯は、先頭が画面の外へ抜けたあとも残る
    for (let i = 0; i < 10; i++) {
      const age = shots[i];
      if (age <= 0) continue;
      const an = LAUNCH_ANGLE[i];
      const p3 = Math.pow(Math.min(age, 1.25), 3);
      const head = R * p3;
      const hx = vx + Math.cos(an) * head;
      const hy = vy + Math.sin(an) * head;
      const stay = age > 1.1 ? 0.55 + 0.1 * Math.sin(t * 9 + i) : 1;
      beam(c, vx, vy, hx, hy, a * 0.0025, a * (0.004 + 0.03 * p3), stay);
      if (age < 1.3) {
        glow(c, sp.warm, hx, hy, a * (0.03 + 0.2 * p3), 0.95);
        bowShock(c, hx, hy, an, a * (0.03 + 0.5 * p3), 0.9);
      }
    }
    c.restore();
    // どこから出ているかを、この場面のあいだ出しておく
    c.save();
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = sstep(0.01, 0.07, k) * (1 - sstep(0.9, 1, k));
    // 幅の狭い画面では、札が左右で切れないところまで文字を小さくする
    const nameFont = (px) => `700 ${Math.round(px)}px "Helvetica Neue", "Hiragino Sans", "Noto Sans JP", sans-serif`;
    c.font = nameFont(a * 0.052);
    const nameW = c.measureText(HQ_NAME).width;
    if (nameW > W * 0.86) c.font = nameFont((a * 0.052 * W * 0.86) / nameW);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.shadowColor = "rgba(0,0,0,0.85)";
    c.shadowBlur = a * 0.03;
    c.fillStyle = rgba(PLAT, 1);
    c.translate(W / 2, H * 0.87);
    if (mirror) c.scale(-1, 1);
    c.fillText(HQ_NAME, 0, 0);
    c.restore();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = rgba("255,226,190", Math.min(0.5, 0.04 * Math.min(1.5, flash)));
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "source-over";
  }

  // 旅客機を正面から見た影。lit は光が横を抜けるときの縁の照り返し
  function airlinerFront(c, x, y, span, roll, lit) {
    c.save();
    c.translate(x, y);
    c.rotate(roll);
    c.scale(span / 2, span / 2);
    const shape = () => {
      c.beginPath();
      c.ellipse(0, 0, 0.105, 0.115, 0, 0, TAU);
      for (const sg of [-1, 1]) {
        c.moveTo(sg * 0.08, 0.035);
        c.lineTo(sg * 1, -0.075);
        c.lineTo(sg * 1, -0.058);
        c.lineTo(sg * 0.08, 0.085);
        c.closePath();
        c.moveTo(sg * 0.02, -0.17);
        c.lineTo(sg * 0.36, -0.2);
        c.lineTo(sg * 0.36, -0.188);
        c.lineTo(sg * 0.02, -0.14);
        c.closePath();
        c.moveTo(sg * 0.36 + 0.055, 0.075);
        c.arc(sg * 0.36, 0.075, 0.055, 0, TAU);
        c.moveTo(sg * 0.66 + 0.045, 0.03);
        c.arc(sg * 0.66, 0.03, 0.045, 0, TAU);
      }
      c.moveTo(-0.012, -0.1);
      c.lineTo(0, -0.42);
      c.lineTo(0.012, -0.1);
      c.closePath();
    };
    c.fillStyle = "#05070c";
    shape();
    c.fill();
    c.strokeStyle = rgba("255,214,160", 0.12 + 0.8 * lit);
    c.lineWidth = 2.4 / span;
    shape();
    c.stroke();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = "rgba(255,70,60,0.95)";
    c.fillRect(-1.01, -0.08, 0.02, 0.02);
    c.fillStyle = "rgba(90,255,150,0.95)";
    c.fillRect(0.99, -0.08, 0.02, 0.02);
    c.fillStyle = "rgba(255,236,200,0.9)";
    c.fillRect(-0.03, -0.03, 0.06, 0.012);
    c.restore();
    c.globalCompositeOperation = "source-over";
  }

  // --- 2カット目：旅客機を前から撮るカメラ。後ろから来た光が機体を抜き去り、カメラは振り返って光を追う ---
  function chaseSky(c, t, hz, flow) {
    const { W, H, a } = L;
    skyFill(c, Math.min(hz, H), [[0, "#030407"], [0.5, "#0a1022"], [1, "#1a2752"]]);
    drawStars(c, 0.85, t, hz - H * 0.03, 0);
    drawMoon(c, 1);
    const Rr = Math.max(W, H) * 2.6;
    const cy = hz + Rr;
    c.fillStyle = "#04060c";
    c.beginPath();
    c.arc(W / 2, cy, Rr, 0, TAU);
    c.fill();
    c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      c.arc(W / 2, cy, Rr + k * 2.2, 0, TAU);
      c.strokeStyle = `rgba(120,160,255,${(0.34 * Math.pow(1 - k / 6, 2)).toFixed(3)})`;
      c.lineWidth = 2.4;
      c.stroke();
    }
    c.globalCompositeOperation = "source-over";
    // はるか下の雲。flow が進むほど手前へ流れる
    for (const d of deck) {
      const depth = wrap01((d.row + 1) / 5 + flow * 0.6 + d.x * 0.2);
      const sw = a * d.sc * (0.25 + depth * 1.3);
      const x = W / 2 + (d.x - 0.5) * W * (0.5 + depth * 2.4);
      const y = hz + H * 0.03 + depth * depth * (H - hz) * 1.05;
      c.globalAlpha = (0.1 + 0.24 * depth) * Math.min(1, (1 - depth) * 6);
      c.drawImage(sp.clouds[d.k].body, x - sw / 2, y - sw * 0.09, sw, sw * 0.18);
    }
    c.globalAlpha = 1;
  }
  function sceneChase(c, p, t) {
    const { W, H, a } = L;
    const R = Math.hypot(W, H) * 0.75;
    const turn = 0.5; // ここでカメラが振り返る
    const front = p < turn;
    const whip = sstep(turn - 0.07, turn + 0.07, p);
    const slide = front ? -W * 1.3 * Math.pow(whip * 2, 3) : W * 1.3 * Math.pow((1 - whip) * 2, 3);
    c.fillStyle = "#040508";
    c.fillRect(0, 0, W, H);
    // 振り返るあいだ、画の切れ目に空が見えるようにする
    if (ready(aheadPlate)) {
      drawCover(c, aheadPlate, 0.5, 0.62, W * 0.5, H * 0.6, 1.08, false);
      c.fillStyle = "rgba(4,5,8,0.4)";
      c.fillRect(0, 0, W, H);
    }
    c.save();
    if (front) {
      const q = p / turn;
      // 光が横を抜けるたびに機体が照らされ、カメラが揺れる
      let lit = 0;
      const ages = [];
      for (let i = 0; i < 10; i++) {
        const age = (q - (0.1 + 0.055 * i)) / 0.3;
        ages.push(age);
        if (age > 0) lit += Math.exp(-Math.pow((age - 0.5) / 0.14, 2));
      }
      const shake = a * 0.01 * Math.min(1.4, lit);
      c.translate(slide + Math.sin(t * 49) * shake, Math.sin(t * 63 + 1) * shake);
      const vx = W * 0.5;
      const vy = H * 0.46;
      const usePlate = ready(airPlate);
      let span = a * (0.42 + 0.2 * q);
      if (usePlate) span = drawCover(c, airPlate, 0.5, 0.54, vx, vy, 1.2 + 0.22 * q, mirror)[2] * 0.6;
      else chaseSky(c, t, H * 0.68, q * 0.25);
      // 光は機体の影の外から現れる
      const r0 = usePlate ? span * 0.09 : a * 0.012;
      const drawLights = (near) => {
        c.globalCompositeOperation = "lighter";
        for (let i = 0; i < 10; i++) {
          const age = ages[i];
          if (age <= 0 || age > 0.5 !== near) continue;
          // 遠いうちは互いに位置を入れ替え、近づくと一直線に抜ける
          const an = LAUNCH_ANGLE[i] + 0.9 + 0.75 * Math.sin(age * 9 + i * 2.1) * Math.max(0, 1 - age * 1.4);
          const p3 = Math.pow(Math.min(age, 1.3), 3);
          const hx = vx + Math.cos(an) * (r0 * 1.6 + R * p3);
          const hy = vy + Math.sin(an) * (r0 * 1.6 + R * p3) * 0.8;
          const sx = vx + Math.cos(an) * r0;
          const sy = vy + Math.sin(an) * r0 * 0.8;
          beam(c, sx, sy, hx, hy, a * 0.0016, a * (0.003 + 0.034 * p3), age > 1.15 ? 0.5 : 1);
          if (age < 1.3) {
            glow(c, sp.warm, hx, hy, a * (0.022 + 0.2 * p3), 0.95);
            bowShock(c, hx, hy, Math.atan2(hy - sy, hx - sx), a * (0.035 + 0.55 * p3), 0.95);
          }
          // 機体の横を抜けた瞬間に広がる輪
          const ring = (age - 0.5) / 0.35;
          if (ring > 0 && ring < 1) {
            const rx = vx + Math.cos(an) * span * 0.3;
            const ry = vy + Math.sin(an) * span * 0.2;
            c.beginPath();
            c.ellipse(rx, ry, span * (0.08 + 0.7 * ring), span * (0.06 + 0.5 * ring), 0, 0, TAU);
            c.strokeStyle = `rgba(226,236,255,${(0.5 * Math.pow(1 - ring, 2)).toFixed(3)})`;
            c.lineWidth = 1.4;
            c.stroke();
          }
        }
        c.globalCompositeOperation = "source-over";
      };
      drawLights(false);
if (usePlate) {
        // 光が横を抜けるたびに機体が照らされる
        c.globalCompositeOperation = "lighter";
        glow(c, sp.amber, vx, vy, span * 0.7, 0.45 * Math.min(1, lit), 0.5);
        c.globalCompositeOperation = "source-over";
      } else airlinerFront(c, vx, vy + Math.sin(t * 1.1) * a * 0.004, span, Math.sin(t * 0.9) * 0.015 + 0.05 * Math.sin(t * 31) * Math.min(1, lit), Math.min(1, lit));
      drawLights(true);
    } else {
      const q = (p - turn) / (1 - turn);
      c.translate(slide, 0);
      const vx = W * 0.5;
      const hz = H * 0.6;
      const vy = hz - H * 0.035;
      if (ready(aheadPlate)) drawCover(c, aheadPlate, 0.5, 0.62, vx, hz, 1.08 + 0.3 * q * q, false);
      else chaseSky(c, t, hz, -q * 0.5);
      c.globalCompositeOperation = "lighter";
      // 光のあとを追って流れる空気
      c.strokeStyle = "rgba(200,216,255,1)";
      c.lineWidth = 0.8;
      for (const d of dust) {
        const an = d.x * TAU;
        const r = R * Math.pow(1 - wrap01(d.y + q * (1.2 + d.v)), 2.4);
        c.globalAlpha = 0.22 * d.a * Math.min(1, r / (a * 0.3));
        c.beginPath();
        c.moveTo(vx + Math.cos(an) * r, vy + Math.sin(an) * r * 0.75);
        c.lineTo(vx + Math.cos(an) * r * 1.18, vy + Math.sin(an) * r * 1.18 * 0.75);
        c.stroke();
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 10; i++) {
        const b = clamp(q * 1.5 - 0.035 * i, 0, 1);
        const far = Math.pow(1 - b, 3);
        const an = LAUNCH_ANGLE[i] + 0.9 + 0.5 * Math.sin(b * 8 + i * 2.1) * b * (1 - b) * 2;
        const ex = vx + Math.cos(LAUNCH_ANGLE[i] + 0.9) * R;
        const ey = vy + Math.sin(LAUNCH_ANGLE[i] + 0.9) * R * 0.8;
        const hx = vx + Math.cos(an) * R * far;
        const hy = vy + Math.sin(an) * R * far * 0.8;
        beam(c, hx, hy, ex, ey, a * (0.0016 + 0.03 * far), a * 0.03, 0.55 * (1 - sstep(0.75, 1, q)));
        glow(c, sp.warm, hx, hy, a * (0.014 + 0.18 * far), 0.95);
        bowShock(c, hx, hy, Math.atan2(hy - ey, hx - ex), a * (0.02 + 0.5 * far), 0.9 * (far > 0.002 ? 1 : 0.4));
      }
      glow(c, sp.amber, vx, vy, a * (0.1 + 0.25 * q), 0.5 * q, 0.5);
      c.globalCompositeOperation = "source-over";
    }
    c.restore();
    // 振り返る瞬間の横流れ
    const blur = Math.sin(whip * Math.PI);
    if (blur > 0.01) {
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = "rgba(210,222,255,1)";
      for (const d of dust) {
        c.globalAlpha = blur * 0.5 * d.a;
        c.lineWidth = 0.6 + d.l * 1.6;
        const y = d.y * H;
        const x = wrap01(d.x + whip * 2) * W * 1.6 - W * 0.3;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + W * (0.25 + 0.4 * d.v), y);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }
  }

  function sceneAscent(c, s, t) {
    if (s < LAUNCH) sceneLaunch(c, s / LAUNCH, t);
    else sceneChase(c, (s - LAUNCH) / (1 - LAUNCH), t);
  }

  // かもめを正面から見たシルエット。flap は -1（打ち下ろし）〜 +1（打ち上げ）
  function gull(c, x, y, span, flap, rim) {
    c.save();
    c.translate(x, y);
    c.scale(span / 2, span / 2);
    const elbow = -0.17 - 0.26 * flap;
    const tip = 0.07 - 0.32 * flap;
    const tipX = 1 - 0.12 * Math.abs(flap);
    const leading = (sg) => {
      c.moveTo(0, -0.07);
      c.quadraticCurveTo(sg * 0.2, elbow - 0.12, sg * 0.45, elbow);
      c.quadraticCurveTo(sg * 0.76, elbow + (tip - elbow) * 0.3 - 0.05, sg * tipX, tip);
    };
    c.fillStyle = INK;
    for (const sg of [-1, 1]) {
      c.beginPath();
      leading(sg);
      c.quadraticCurveTo(sg * 0.72, elbow + (tip - elbow) * 0.62 + 0.07, sg * 0.45, elbow + 0.14);
      c.quadraticCurveTo(sg * 0.2, elbow + 0.17, 0, 0.1);
      c.fill();
    }
    c.beginPath();
    c.ellipse(0, 0.03, 0.08, 0.11, 0, 0, TAU);
    c.fill();
    // 上から差す光が翼の前縁をなぞる
    c.strokeStyle = rgba("255,214,160", rim);
    c.lineWidth = 2 / span;
    c.beginPath();
    for (const sg of [-1, 1]) leading(sg);
    c.stroke();
    c.restore();
  }

  // --- 海の場面：夜の太平洋へ降下し、かもめを追い抜く ---
  function sceneOcean(c, s, t) {
    const { W, H, a } = L;
    const hz = mix(L.hy + H * 0.04, L.hy, easeOut(s));
    // 遅れて来る1本を、進行方向のやや斜め前から撮る。近づくほど大きく、揺れも強くなる
    const q = clamp(s, 0, 1);
    const p3 = Math.pow(q, 2.6);
    const srcX = W * 0.2;
    const srcY = H * 0.2;
    const headX = mix(srcX, W * 1.12, p3);
    const headY = mix(srcY, hz - H * 0.02, p3);
    const rumble = a * 0.012 * q * q;
    c.save();
    c.translate(Math.sin(t * 47) * rumble, Math.sin(t * 61 + 2) * rumble);
    c.scale(1.03, 1.03);
    const usePlate = ready(seaPlate);
    if (usePlate) {
      drawCover(c, seaPlate, 0.5, 0.665, W * 0.5, hz, 1.06 + 0.14 * q, false);
      c.globalCompositeOperation = "lighter";
    } else {
    skyFill(c, hz, [[0, "#030407"], [0.55, "#0a1022"], [1, "#16214a"]]);
    drawStars(c, 1, t, hz - H * 0.02, -s * 0.05);
    const mx = drawMoon(c, 1);
    // 近づいてくる日本の沿岸の灯り
    const coast = sstep(0.45, 1, s);
    c.globalCompositeOperation = "lighter";
    glow(c, sp.amber, W * 0.8, hz, W * 0.5, 0.3 * coast, 0.1);
    c.globalCompositeOperation = "source-over";
    seaFill(c, hz, "#0e1630", "#040508");
    c.fillStyle = "rgba(130,160,235,0.3)";
    c.fillRect(0, hz - 0.5, W, 1);
    c.fillStyle = "#ffcf94";
    for (let i = 0; i < 90; i++) {
      const g = sparks[i];
      c.globalAlpha = coast * (0.2 + 0.6 * g.v) * (0.7 + 0.3 * Math.sin(t * g.f + g.p));
      c.fillRect(W * (0.42 + g.x * 0.62), hz - 1.6 - g.v * 1.6, 1.1, 1.1);
    }
    c.globalAlpha = 1;

    // 高度が下がるほど波の光が大きく速く流れる
    c.globalCompositeOperation = "lighter";
    const drift = -s * (1.2 + s * 1.6) - t * 0.01;
    c.fillStyle = "rgba(120,150,230,1)";
    // 月の光の道と、上空の10条が落とす琥珀の照り返し
    glow(c, sp.blue, mx, hz + (H - hz) * 0.3, W * 0.09, 0.2, 3.2);
    glow(c, sp.amber, W * 0.55, hz + (H - hz) * 0.12, W * 0.6, 0.13, 0.16);
    glitter(c, hz, t, drift, W * 0.5, W * 1.8, "120,150,230", 0.16, 400, 640);
    glitter(c, hz, t, drift, mx, W * 0.3, PLAT, 0.8, 0, 200);
    glitter(c, hz, t, drift, W * 0.5, W * 1.5, AMB, 0.4, 200, 400);
    }

    // 隕石のように落ちてくる1本。帯は空の奥から伸び、先頭が空気を切り裂く
    beam(c, srcX, srcY, headX, headY, a * 0.0016, a * (0.004 + 0.04 * p3), 1);
    glow(c, sp.warm, headX, headY, a * (0.03 + 0.24 * p3), 1);
    glow(c, sp.amber, headX, headY, a * (0.14 + 0.5 * p3), 0.4, 0.6);
    bowShock(c, headX, headY, Math.atan2(headY - srcY, headX - srcX), a * (0.05 + 0.7 * p3), 0.95);
    glow(c, sp.amber, headX, hz + (H - hz) * 0.1, W * (0.15 + 0.3 * p3), 0.25, 0.14);
    c.globalCompositeOperation = "source-over";

    // かもめ。手前の鳥ほど大きく、速く後ろへ流れる
    const y0 = L.wide ? H * 0.37 : H * 0.265;
    const y1 = L.wide ? H * 0.66 : H * 0.45;
    for (const g of usePlate ? [] : gulls) {
      const x = W * (g.x - s * (0.85 + g.sc * 1.05));
      const span = a * 0.07 * g.sc;
      if (x < -span || x > W + span) continue;
      const soar = 0.3 + 0.7 * Math.max(0, Math.sin(t * 0.8 + g.p));
      const flap = Math.sin(t * (7.5 - g.sc) + g.p) * soar;
      const y = mix(y0, y1, g.y) + Math.sin(t * 1.3 + g.p) * a * 0.006;
      c.globalAlpha = g.sc > 2 ? 0.9 : 1;
      gull(c, x, y, span, flap, 0.75);
    }
    c.globalAlpha = 1;
    c.restore();
    drawDust(c, -1, 0, s * (3 + 5 * q) + 0.4, usePlate ? 0.2 + 0.3 * q : 0.4 + 0.4 * q);
  }

  // 大観覧車。極細のスポークとゴンドラの灯りがゆっくり回る
  function ferrisWheel(c, x, y, r, t) {
    c.strokeStyle = INK;
    c.lineWidth = Math.max(1.2, r * 0.045);
    c.beginPath();
    for (const sg of [-1, 1]) {
      c.moveTo(x, y);
      c.lineTo(x + sg * r * 0.44, y + r * 1.19);
    }
    c.stroke();
    const rot = t * 0.045;
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = "rgba(255,214,168,0.34)";
    c.lineWidth = 0.45;
    c.beginPath();
    for (let i = 0; i < 60; i++) {
      const an = rot + (i / 60) * TAU;
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r);
    }
    c.stroke();
    c.strokeStyle = rgba(PLAT, 0.75);
    c.lineWidth = 0.8;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.strokeStyle = rgba(PLAT, 0.24);
    c.beginPath();
    c.arc(x, y, r * 0.92, 0, TAU);
    c.moveTo(x + r * 0.5, y);
    c.arc(x, y, r * 0.5, 0, TAU);
    c.stroke();
    for (let i = 0; i < 60; i++) {
      const an = rot + (i / 60) * TAU;
      c.fillStyle = i % 5 === 0 ? rgba(PLAT, 0.95) : rgba(AMB, 0.75);
      c.fillRect(x + Math.cos(an) * r * 1.03 - 0.6, y + Math.sin(an) * r * 1.03 - 0.6, 1.2, 1.2);
    }
    glow(c, sp.warm, x, y, r * 0.2, 0.8);
    c.globalCompositeOperation = "source-over";
  }

  // --- 横浜の場面：横浜みなとみらいを越えて常盤台の丘へ着弾し、夜明けになる ---
  function sceneYokohamaDrawn(c, s, t, dawn, after) {
    const { W, H, a, hy } = L;
    const P = plate("yokohama");
    const toScreen = ([x, y]) => [x - P.ox, y - P.G + hy];
    const sunX = P.an.sunX - P.ox;
    const landed = s >= YNU_IMPACT;
    const age = (s - YNU_IMPACT) * 2.5 + after;

    c.save();
    // ゆっくり寄っていく
    const zoom = 1 + 0.035 * sstep(-0.1, 1, s);
    c.translate(L.fx, hy);
    c.scale(zoom, zoom);
    c.translate(-L.fx, -hy);

    c.fillStyle = mixRgb([4, 5, 8], [9, 14, 32], dawn);
    c.fillRect(-W * 0.05, -H * 0.05, W * 1.1, H * 1.1);
    const g = c.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, mixRgb([4, 5, 8], [9, 14, 32], dawn));
    g.addColorStop(0.55, mixRgb([10, 16, 34], [26, 34, 72], dawn));
    g.addColorStop(1, mixRgb([20, 28, 62], [92, 50, 50], dawn));
    c.fillStyle = g;
    c.fillRect(-W * 0.05, -H * 0.05, W * 1.1, hy + H * 0.05);
    drawStars(c, 0.95 - 0.8 * dawn, t, hy - H * 0.06);

    c.globalCompositeOperation = "lighter";
    // 夜のあいだの街明かり
    glow(c, sp.copper, toScreen(P.an.landmark)[0] - a * 0.1, hy, a * 0.6, 0.34 * (1 - dawn * 0.6), 0.4);
    // 水平線の向こうから立ち上がる赤銅〜白金の朝焼け
    if (dawn > 0.004) {
      const band = c.createLinearGradient(0, hy - H * 0.2, 0, hy);
      band.addColorStop(0, rgba(COP, 0));
      band.addColorStop(1, rgba(COP, 0.42 * dawn));
      c.fillStyle = band;
      c.fillRect(-W * 0.05, hy - H * 0.2, W * 1.1, H * 0.2);
      glow(c, sp.copper, sunX, hy, W * (0.5 + 0.35 * dawn), 0.8 * dawn, 0.34);
      glow(c, sp.amber, sunX, hy, W * (0.26 + 0.2 * dawn), 0.75 * dawn, 0.3);
      glow(c, sp.warm, sunX, hy, a * (0.12 + 0.3 * dawn), 0.95 * dawn, 0.55);
      const sr = a * 0.03;
      const sy = hy + sr * (1.1 - 1.5 * sstep(0.55, 1, dawn));
      c.fillStyle = rgba(PLAT, sstep(0.5, 0.8, dawn));
      c.beginPath();
      c.arc(sunX, sy, sr, 0, TAU);
      c.fill();
    }
    c.globalCompositeOperation = "source-over";

    seaFill(c, hy, mixRgb([10, 15, 32], [34, 26, 40], dawn), "#040508");
    const flash = landed ? Math.exp(-age * 3) : 0;
    drawPlate(c, P, 0, hy, 0.3 + 0.55 * dawn + 0.4 * flash, 0.16 + 0.34 * dawn + 0.3 * flash, 0.28, t);
    const [wx, wy] = toScreen(P.an.wheel);
    ferrisWheel(c, wx, wy, P.an.wheel[2], t);

    c.globalCompositeOperation = "lighter";
    glitter(c, hy, t, -t * 0.006, W * 0.55, W * 1.3, AMB, 0.3 + 0.2 * dawn, 0, 360);
    glow(c, sp.amber, sunX, hy + (H - hy) * 0.25, W * 0.07, 0.3 * dawn, 3);
    glitter(c, hy, t, -t * 0.006, sunX, W * 0.2, PLAT, 0.8 * dawn, 360, 640);

    // 最後の1条。高層ビルの前を横切り、まっすぐ丘の頂へ入る。
    // 降りてくる角度は地球の場面の軌道から出す：高度 0.075·sin(πt)（地球半径比）、サンフランシスコ〜横浜は弧で約1.30rad。
    // 着く直前の傾きは 0.075π / 1.30 ≒ 0.18（水平から約10度）。途中で折れずに、この角度のまま着く。
    const [bx, by] = toScreen(P.an.beacon);
    const DESCENT = (0.075 * Math.PI) / 1.3;
    const sx = -W * 0.14;
    const sy = by - (bx - sx) * DESCENT;
    const path = [sx, sy, mix(sx, bx, 1 / 3), mix(sy, by, 1 / 3), mix(sx, bx, 2 / 3), mix(sy, by, 2 / 3), bx, by];
    const p = (s + 0.04) / (YNU_IMPACT + 0.04);
    c.lineCap = "round";
    if (p > 0 && p < 1.6) {
      const head = clamp(p);
      lightPath(c, cubicPts(path, 0, head, 30), 2.6, 1 - sstep(1, 1.6, p), 0.25);
      if (p < 1) {
        const [hx, hyy] = cubicAt(path, head);
        glow(c, sp.warm, hx, hyy, a * 0.085, 1);
        glow(c, sp.warm, hx, hyy, a * 0.34, 0.4, 0.04);
        // 隕石のように、空気を切り裂きながら落ちる
        bowShock(c, hx, hyy, Math.atan2(by - sy, bx - sx), a * (0.1 + 0.16 * head), 0.9);
      }
    }
    if (landed) {
      glow(c, sp.warm, bx, by, a * (0.2 + age * 0.5), Math.exp(-age * 2.4));
      // 着弾の衝撃波
      for (let k = 0; k < 3; k++) {
        const ag = age - k * 0.22;
        if (ag <= 0 || ag >= 1) continue;
        const r = a * 0.6 * easeOut(ag);
        const fade = Math.pow(1 - ag, 1.7);
        c.beginPath();
        c.ellipse(bx, by, r, r * 0.26, 0, 0, TAU);
        c.strokeStyle = rgba(AMB, 0.75 * fade);
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = rgba(PLAT, 0.9 * fade);
        c.lineWidth = 0.7;
        c.stroke();
      }
      // 着弾後は、灯が静かに呼吸を続ける
      const settle = sstep(0.4, 1.4, age);
      const breath = 0.5 + 0.5 * Math.sin(t * 1.25);
      const ring = wrap01((t + 1.3) / 3.8);
      c.beginPath();
      c.ellipse(bx, by, a * 0.34 * ring, a * 0.34 * ring * 0.26, 0, 0, TAU);
      c.strokeStyle = rgba(AMB, 0.42 * settle * Math.pow(1 - ring, 2));
      c.lineWidth = 1;
      c.stroke();
      const ph = a * (0.2 + 0.34 * Math.exp(-age * 2.2) + 0.012 * breath);
      const beam = c.createLinearGradient(bx - 10, 0, bx + 10, 0);
      beam.addColorStop(0, rgba(AMB, 0));
      beam.addColorStop(0.5, rgba(AMB, 0.1));
      beam.addColorStop(1, rgba(AMB, 0));
      c.fillStyle = beam;
      c.fillRect(bx - 10, by - ph * 0.7, 20, ph * 0.7);
      lightPath(c, [bx, by - ph, bx, by], 1.4, 0.8 + 0.2 * breath, 0);
      glow(c, sp.warm, bx, by, a * (0.036 + 0.008 * breath), 1);
      glow(c, sp.amber, bx, by, a * 0.13, 0.4 + 0.15 * breath);
      glow(c, sp.warm, bx, by, a * 0.28, 0.3, 0.035);
    }
    c.globalCompositeOperation = "source-over";
    c.restore();
    label(c, L.fx + (bx - L.fx) * zoom, hy + (by - a * 0.02 - hy) * zoom, nodeLabel, landed ? sstep(0.25, 0.9, age) : 0, a * 0.21);
  }

  // --- 最後の場面：常盤台の丘と横浜の街を見下ろす画に、1本が隕石のように落ちて夜が明ける ---
  const ynuPlate = loadPlate("ynu-aerial");
  const YNU_SPOT = [0.505, 0.615]; // 元画像で建物に囲まれた広場
  const YNU_HORIZON = 0.19;
  const YNU_SUN = 0.86;
  function sceneYokohamaPlate(c, s, t, dawn, after) {
    const { W, H, a } = L;
    const iw = ynuPlate.naturalWidth;
    const ih = ynuPlate.naturalHeight;
    const portrait = W < H;
    const scale = Math.max(W / iw, (portrait ? H * 0.64 : H) / ih);
    const imageW = iw * scale;
    const imageH = ih * scale;
    // 縦長では広場を中段、みなとみらいをその右上に入れ、下部を文字に譲る。
    const ox = clamp(W * (portrait ? 0.34 : YNU_SPOT[0]) - YNU_SPOT[0] * imageW, W - imageW, 0);
    const oy = portrait ? 0 : (H - imageH) * YNU_SPOT[1];
    const bx = ox + YNU_SPOT[0] * imageW;
    const by = oy + YNU_SPOT[1] * imageH;
    const hz = oy + YNU_HORIZON * imageH;
    const sunX = ox + YNU_SUN * imageW;
    const landed = s >= YNU_IMPACT;
    const age = (s - YNU_IMPACT) * 2.5 + after;
    const flash = landed ? Math.exp(-age * 3) : 0;
    const p = (s + 0.04) / (YNU_IMPACT + 0.04);
    const near = clamp(p);
    const p3 = Math.pow(near, 2.4);
    const rumble = landed ? a * 0.014 * Math.exp(-age * 5) : a * 0.006 * p3;
    // 縦長で文字が重なったら、文字の上端より下を暗く落とす。広場が文字の下に入る高さの画面では、広場の光と名前も消す
    const copyK = portrait && copy ? copy.k : 0;
    const lit = 1 - (copyK ? copyK * sstep(copy.top - H * 0.06, copy.top - H * 0.01, by) : 0);

    c.save();
    // CSS の反転をこの場面だけ相殺する。画像・光・ラベルを画面と同じ座標で描く。
    if (mirror) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    if (portrait) {
      c.fillStyle = "#040508";
      c.fillRect(0, 0, W, H);
    }
    c.save();
    const zoom = 1.02 + 0.04 * sstep(-0.1, 1, s);
    c.translate(bx + Math.sin(t * 51) * rumble, by + Math.sin(t * 67 + 1) * rumble);
    c.scale(zoom, zoom);
    c.translate(-bx, -by);
    c.drawImage(ynuPlate, ox, oy, imageW, imageH);
    // 夜の色。夜明けと着弾の光で薄れる
    const night = clamp(0.56 * (1 - dawn) - 0.45 * flash - 0.2 * p3 * (landed ? 0 : 1), 0, 1);
    c.globalCompositeOperation = "multiply";
    c.fillStyle = `rgba(34,44,92,${night.toFixed(3)})`;
    c.fillRect(-W * 0.1, -H * 0.1, W * 1.2, H * 1.2);
    c.globalCompositeOperation = "source-over";
    drawStars(c, 0.8 * (1 - dawn), t, hz - H * 0.05);

    c.globalCompositeOperation = "lighter";
    if (dawn > 0.004) {
      glow(c, sp.copper, sunX, hz, W * (0.3 + 0.3 * dawn), 0.55 * dawn, 0.3);
      glow(c, sp.amber, sunX, hz, W * (0.14 + 0.14 * dawn), 0.6 * dawn, 0.3);
      glow(c, sp.warm, sunX, hz, a * (0.05 + 0.16 * dawn), 0.9 * sstep(0.4, 1, dawn), 0.6);
    }
    // 東の空（画面右上）から広場へ斜めに降り、近づくほど太くなる。
    const sx = W + a * 0.12;
    const sy = -H * 0.055;
    if (p > 0 && p < 1.6) {
      const hx = mix(sx, bx, p3);
      const hyy = mix(sy, by, p3);
      beam(c, sx, sy, hx, hyy, a * 0.0014, a * (0.003 + 0.02 * p3), 1 - sstep(1, 1.6, p));
      if (p < 1) {
        glow(c, sp.warm, hx, hyy, a * (0.03 + 0.14 * p3), 1);
        glow(c, sp.amber, hx, hyy, a * (0.12 + 0.4 * p3), 0.4, 0.6);
        bowShock(c, hx, hyy, Math.atan2(by - sy, bx - sx), a * (0.05 + 0.5 * p3), 0.95);
        glow(c, sp.amber, bx, by, a * 0.5, 0.35 * p3, 0.5);
      }
    }
    if (landed) {
      glow(c, sp.warm, bx, by, a * (0.25 + age * 0.7), Math.exp(-age * 2.4));
      glow(c, sp.amber, bx, by, a * (0.6 + age), 0.8 * Math.exp(-age * 1.6), 0.6);
      for (let k = 0; k < 3; k++) {
        const ag = age - k * 0.22;
        if (ag <= 0 || ag >= 1) continue;
        const r = a * 0.7 * easeOut(ag);
        const fade = Math.pow(1 - ag, 1.7);
        c.beginPath();
        c.ellipse(bx, by, r, r * 0.42, 0, 0, TAU);
        c.strokeStyle = rgba(AMB, 0.75 * fade);
        c.lineWidth = 2.4;
        c.stroke();
        c.strokeStyle = rgba(PLAT, 0.9 * fade);
        c.lineWidth = 0.8;
        c.stroke();
      }
      const settle = sstep(0.4, 1.4, age);
      const breath = 0.5 + 0.5 * Math.sin(t * 1.25);
      const ring = wrap01((t + 1.3) / 3.8);
      c.beginPath();
      c.ellipse(bx, by, a * 0.3 * ring, a * 0.3 * ring * 0.42, 0, 0, TAU);
      c.strokeStyle = rgba(AMB, 0.5 * settle * Math.pow(1 - ring, 2) * lit);
      c.lineWidth = 1.2;
      c.stroke();
      // 広場に残る光の柱
      const ph = a * (0.19 + 0.4 * Math.exp(-age * 2.2) + 0.012 * breath);
      beam(c, bx, by - ph, bx, by, a * 0.0006, a * 0.0045, (0.75 + 0.2 * breath) * lit);
      glow(c, sp.warm, bx, by, a * (0.04 + 0.008 * breath), lit);
      glow(c, sp.amber, bx, by, a * 0.16, (0.45 + 0.15 * breath) * lit, 0.6);
    }
    c.globalCompositeOperation = "source-over";
    c.restore();
    if (portrait) {
      const fadeStart = mix(H * 0.42, Math.min(H * 0.42, (copy ? copy.top : H) - H * 0.02), copyK);
      const shade = c.createLinearGradient(0, fadeStart, 0, fadeStart + H * 0.19);
      shade.addColorStop(0, "rgba(4,5,8,0)");
      shade.addColorStop(1, "#040508");
      c.fillStyle = shade;
      c.fillRect(0, fadeStart, W, H - fadeStart);
    }
    label(c, bx, by - a * 0.015, nodeLabel, (landed ? sstep(0.25, 0.9, age) : 0) * lit, a * 0.055, {
      mirrorText: false,
      fontSize: portrait ? 11 : 13,
    });
    c.restore();
  }
  function sceneYokohama(c, s, t, dawn, after) {
    if (ynuPlate.complete && ynuPlate.naturalWidth) sceneYokohamaPlate(c, s, t, dawn, after);
    else sceneYokohamaDrawn(c, s, t, dawn, after);
  }

  const scenes = [sceneAscent, sceneOcean, sceneYokohama];

  function drawScene(c, i, u, t, dawn) {
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    const local = (u - BOUNDS[i]) / (BOUNDS[i + 1] - BOUNDS[i]);
    scenes[i](c, local, t, dawn, endedAt === null ? 0 : t - endedAt);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  }

  function render(u, dawn, t, nextCopy = null) {
    if (!L) return;
    const { W, H, dpr } = L;
    copy = nextCopy;
    if (u < 1) endedAt = null;
    else if (endedAt === null) endedAt = t;
    main.setTransform(dpr, 0, 0, dpr, 0, 0);
    let i = 0;
    while (i < scenes.length - 1 && u >= BOUNDS[i + 1] + DISSOLVE) i++;
    drawScene(main, i, u, t, dawn);
    // 幕の境目では、次の幕を別のキャンバスに描いてから重ねて溶かす
    if (i < scenes.length - 1 && u > BOUNDS[i + 1] - DISSOLVE) {
      ensureFx();
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawScene(fxCtx, i + 1, u, t, dawn);
      main.globalAlpha = sstep(BOUNDS[i + 1] - DISSOLVE, BOUNDS[i + 1] + DISSOLVE, u);
      main.drawImage(fxCanvas, 0, 0, W, H);
      main.globalAlpha = 1;
    }
  }

  return {
    resize,
    render,
    // 下敷きの画がすべて届いた（または読み込めなかった）ら解決する
    ready: Promise.all(plateLoads).then(() => {}),
    destroy() {
      clearTimeout(warmTimer);
      plates = {};
      fxCanvas = null;
      fxCtx = null;
    },
  };
}

// ---------------------------------------------------------------------------
// 公開API
// ---------------------------------------------------------------------------

export function mountCity(container, options = {}) {
  const mirror = Boolean(options.mirror);
  let externalDawn = clamp(Number(options.dawn) || 0);
  let targetJourney = 0;
  // setJourney が一度も呼ばれないページでは、着弾後の横浜を映し、夜明けだけを setDawn で進める
  let journeyDriven = false;
  let paused = Boolean(options.paused);
  const inactiveControls = {
    setDawn(p) {
      externalDawn = clamp(Number(p) || 0);
    },
    setJourney(p) {
      targetJourney = clamp(Number(p) || 0);
    },
    setPaused(p) {
      paused = Boolean(p);
    },
    isPaused() {
      return paused;
    },
    setCopyTop() {},
    ready: Promise.resolve(),
    destroy() {},
  };

  if (!container || typeof document === "undefined") return inactiveControls;

  const prevPosition = container.style.position;
  let patchedPosition = false;
  if (typeof getComputedStyle === "function" && getComputedStyle(container).position === "static") {
    container.style.position = "relative";
    patchedPosition = true;
  }
  container.replaceChildren();

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
  if (mirror) canvas.style.transform = "scaleX(-1)";
  container.append(canvas);
  const ctx = canvas.getContext("2d", { alpha: false });
  const restore = () => {
    canvas.remove();
    if (patchedPosition) container.style.position = prevPosition;
  };
  if (!ctx) return { ...inactiveControls, destroy: restore };

  const renderer = createRenderer(ctx, options.nodeLabel ?? DEFAULT_NODE_LABEL, mirror);
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");

  let disposed = false;
  let visible = typeof IntersectionObserver === "undefined";
  let width = 0;
  let height = 0;
  let dpr = 1;
  let loopFrame = 0;
  let singleFrame = 0;
  let prevTime = null;
  let elapsed = 0;
  let journey = 0;
  // 映像のあとにページが重ねる文字の上端（px）。出ていないあいだは null
  let copyTop = null;
  let copySince = 0;

  globalThis.addEventListener?.("hero-plate", () => scheduleSingleFrame());
  function canRender() {
    return !disposed && visible && !document.hidden && width > 0 && height > 0;
  }

  function canAnimate() {
    return canRender() && !paused && !motionQuery.matches;
  }

  function renderFrame(dt) {
    if (!canRender()) return;
    if (motionQuery.matches || paused) {
      journey = targetJourney;
    } else if (dt > 0) {
      // 再生し直しなどで u が飛んだときも、映像は滑らかに追いつく
      const remaining = targetJourney - journey;
      journey = Math.abs(remaining) < 0.0001 ? targetJourney : journey + remaining * (1 - Math.exp(-30 * dt));
    }
    const u = journeyDriven ? journey : 1;
    const dawn = journeyDriven ? Math.max(externalDawn, sstep(0.9, 1, journey)) : externalDawn;
    // 文字はゆっくり浮かび上がるので、映像の側も同じ長さで合わせる。止めているときは最初から合わせる
    const copyK = motionQuery.matches || paused ? 1 : sstep(0.3, 2.6, elapsed - copySince);
    renderer.render(u, dawn, motionQuery.matches ? 0 : elapsed, copyTop === null ? null : { top: copyTop, k: copyK });
  }

  function tick(now) {
    loopFrame = 0;
    if (!canAnimate()) {
      syncLoop();
      return;
    }
    let dt = 0;
    if (prevTime !== null) {
      dt = Math.min(Math.max(now - prevTime, 0), 100) / 1000;
      elapsed += dt;
    }
    prevTime = now;
    renderFrame(dt);
    loopFrame = requestAnimationFrame(tick);
  }

  function scheduleSingleFrame() {
    if (!canRender() || loopFrame || singleFrame) return;
    singleFrame = requestAnimationFrame(() => {
      singleFrame = 0;
      renderFrame(0);
    });
  }

  function syncLoop() {
    if (canAnimate()) {
      if (singleFrame) {
        cancelAnimationFrame(singleFrame);
        singleFrame = 0;
      }
      if (!loopFrame) {
        prevTime = null;
        loopFrame = requestAnimationFrame(tick);
      }
    } else {
      if (loopFrame) {
        cancelAnimationFrame(loopFrame);
        loopFrame = 0;
      }
      prevTime = null;
      if (!canRender() && singleFrame) {
        cancelAnimationFrame(singleFrame);
        singleFrame = 0;
      }
      scheduleSingleFrame();
    }
  }

  function resize() {
    if (disposed) return;
    const rect = container.getBoundingClientRect();
    const nextW = Math.round(container.clientWidth || rect.width || 0);
    const nextH = Math.round(container.clientHeight || rect.height || 0);
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (nextW === width && nextH === height && nextDpr === dpr) return;
    width = nextW;
    height = nextH;
    dpr = nextDpr;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    if (width > 0 && height > 0) renderer.resize(width, height, dpr);
    syncLoop();
  }

  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);

  const intersectionObserver =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => {
          const entry = entries[0];
          if (!entry) return;
          visible = entry.isIntersecting;
          syncLoop();
        })
      : null;
  if (intersectionObserver) intersectionObserver.observe(container);

  document.addEventListener("visibilitychange", syncLoop);
  window.addEventListener("resize", resize, { passive: true });
  motionQuery.addEventListener("change", syncLoop);

  resize();

  return {
    setDawn(progress) {
      const next = clamp(Number(progress) || 0);
      if (next === externalDawn) return;
      externalDawn = next;
      if (!canAnimate()) syncLoop();
    },
    setJourney(progress) {
      const next = clamp(Number(progress) || 0);
      if (journeyDriven && next === targetJourney) return;
      journeyDriven = true;
      targetJourney = next;
      if (!canAnimate()) syncLoop();
    },
    setPaused(nextPaused) {
      const next = Boolean(nextPaused);
      if (next === paused) return;
      paused = next;
      syncLoop();
    },
    isPaused() {
      return paused;
    },
    ready: renderer.ready,
    // instant が真なら、文字が最初から出ているものとして扱う（動きを止めた表示用）
    setCopyTop(top, instant = false) {
      const next = top === null || top === undefined ? null : Math.max(0, Number(top) || 0);
      if (next === copyTop) return;
      if (copyTop === null) copySince = instant ? elapsed - 60 : elapsed;
      copyTop = next;
      if (!canAnimate()) syncLoop();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      if (loopFrame) cancelAnimationFrame(loopFrame);
      if (singleFrame) cancelAnimationFrame(singleFrame);
      loopFrame = 0;
      singleFrame = 0;
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", syncLoop);
      window.removeEventListener("resize", resize);
      motionQuery.removeEventListener("change", syncLoop);
      renderer.destroy();
      restore();
    },
  };
}
