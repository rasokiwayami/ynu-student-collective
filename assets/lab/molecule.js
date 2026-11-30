/**
 * Interactive 3D Molecular Sandbox ("てのひら分子" Embed Component)
 * Zero-dependency ES module faithful to Sora's molecule-viewer.
 * Renders analytical ray-sphere & ray-cylinder WebGL2 impostors with gl_FragDepth,
 * plus an automatic 3D-projected shaded Canvas2D fallback.
 */

const STYLE_ID = 'mol-lab-base';
const DEFAULT_APP_URL = 'https://rasokiwayami.github.io/molecule-viewer/';
const DEFAULT_SDF_BASE = 'assets/lab/molecules/';
const CAM_Z = 20;
const FOV_DEG = 34;
const TAN_HALF_FOV = Math.tan((FOV_DEG * Math.PI) / 360);
const NEAR = 1.0;
const FAR = 80.0;

const BOND_RADIUS = 0.07;
const MULTI_BOND_GAP = 0.19;
const ASSEMBLE_MS = 900;
const IDLE_SPIN_SPEED = 0.20;
const INERTIA_DECAY = 3.2;
const ZOOM_RATE = 12;

export const ELEMENTS = {
  H: { color: '#cdd6e6', radius: 0.24, ja: '水素', en: 'Hydrogen', mass: 1.008 },
  C: { color: '#3f4c61', radius: 0.39, ja: '炭素', en: 'Carbon', mass: 12.011 },
  N: { color: '#3f6fff', radius: 0.37, ja: '窒素', en: 'Nitrogen', mass: 14.007 },
  O: { color: '#ff3f52', radius: 0.35, ja: '酸素', en: 'Oxygen', mass: 15.999 },
  S: { color: '#f5cf58', radius: 0.45, ja: '硫黄', en: 'Sulfur', mass: 32.06 },
  P: { color: '#ffab52', radius: 0.44, ja: 'リン', en: 'Phosphorus', mass: 30.974 },
  F: { color: '#83dd95', radius: 0.32, ja: 'フッ素', en: 'Fluorine', mass: 18.998 },
  Cl: { color: '#78d76d', radius: 0.43, ja: '塩素', en: 'Chlorine', mass: 35.45 },
  Br: { color: '#bd6953', radius: 0.46, ja: '臭素', en: 'Bromine', mass: 79.904 },
  I: { color: '#b789df', radius: 0.50, ja: 'ヨウ素', en: 'Iodine', mass: 126.9 },
};

const fallbackEl = (el) => ELEMENTS[el] || { color: '#c998d8', radius: 0.4, ja: el, en: el, mass: 12 };

const CURATED_MOLECULES = [
  {
    id: 'caffeine',
    watermark: 'CAFFEINE',
    formula: 'C8H10N4O2',
    weight: '194.19',
    chipJa: 'カフェイン',
    chipEn: 'Caffeine',
    titleJa: 'カフェイン',
    titleEn: 'Caffeine',
    subJa: 'caffeine',
    subEn: 'Xanthine alkaloid · Stimulant',
    descJa: 'コーヒーやお茶に含まれ、眠気を遠ざける。',
    descEn: 'Found in coffee and tea; keeps drowsiness away.',
  },
  {
    id: 'fullerene',
    watermark: 'FULLERENE',
    formula: 'C60',
    weight: '720.66',
    chipJa: 'フラーレン C60',
    chipEn: 'Fullerene C60',
    titleJa: 'フラーレン C60',
    titleEn: 'Fullerene C60',
    subJa: 'buckminsterfullerene',
    subEn: 'Buckminsterfullerene · Carbon cage',
    descJa: '炭素60個でできた、サッカーボールの形の分子。',
    descEn: 'Sixty carbon atoms arranged like a soccer ball.',
  },
  {
    id: 'luciferin',
    watermark: 'LUCIFERIN',
    formula: 'C11H8N2O3S2',
    weight: '280.33',
    chipJa: 'ルシフェリン',
    chipEn: 'Luciferin',
    titleJa: 'ルシフェリン',
    titleEn: 'Luciferin',
    subJa: 'firefly luciferin',
    subEn: 'Firefly luciferin · Bioluminescence',
    descJa: 'ホタルが光るときに使う物質。',
    descEn: 'The light-emitting compound behind a firefly’s glow.',
  },
  {
    id: 'dopamine',
    watermark: 'DOPAMINE',
    formula: 'C8H11NO2',
    weight: '153.18',
    chipJa: 'ドーパミン',
    chipEn: 'Dopamine',
    titleJa: 'ドーパミン',
    titleEn: 'Dopamine',
    subJa: 'dopamine',
    subEn: 'Catecholamine · Neurotransmitter',
    descJa: '脳の中で、意欲や報酬に関わる物質。',
    descEn: 'A neurotransmitter central to motivation and reward.',
  },
  {
    id: 'adenine',
    watermark: 'ADENINE',
    formula: 'C5H5N5',
    weight: '135.13',
    chipJa: 'アデニン（DNA）',
    chipEn: 'Adenine (DNA)',
    titleJa: 'アデニン',
    titleEn: 'Adenine',
    subJa: 'adenine · DNA塩基',
    subEn: 'Purine nucleobase · DNA "A"',
    descJa: 'DNAの文字「A」にあたる塩基。',
    descEn: 'The nucleobase corresponding to the letter "A" in DNA.',
  },
  {
    id: 'aspirin',
    watermark: 'ASPIRIN',
    formula: 'C9H8O4',
    weight: '180.16',
    chipJa: 'アスピリン',
    chipEn: 'Aspirin',
    titleJa: 'アスピリン',
    titleEn: 'Aspirin',
    subJa: 'acetylsalicylic acid',
    subEn: 'Acetylsalicylic acid · Analgesic',
    descJa: '世界中で長く使われてきた解熱鎮痛薬。',
    descEn: 'A classic analgesic and fever reducer used worldwide.',
  },
];

const EXTRA_MOLECULES = {
  atp: {
    id: 'atp',
    watermark: 'ATP',
    formula: 'C10H16N5O13P3',
    weight: '507.18',
    chipJa: 'ATP',
    chipEn: 'ATP',
    titleJa: 'ATP',
    titleEn: 'ATP',
    subJa: 'adenosine triphosphate',
    subEn: 'Adenosine triphosphate · Cellular energy',
    descJa: '細胞がエネルギーを受け渡すときに使う分子。',
    descEn: 'The universal energy-carrying molecule inside living cells.',
  },
};

const CATALOG_MAP = new Map([
  ...CURATED_MOLECULES.map((m) => [m.id, m]),
  ...Object.entries(EXTRA_MOLECULES),
]);

const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
const toSubscriptFormula = (formula) =>
  String(formula).replace(/\d/g, (d) => SUBSCRIPT_DIGITS[Number(d)] || d);

const UI_TEXT = {
  ja: {
    stageLabel: '分子の3D立体模型',
    touchOff: '触って回す',
    touchOn: '操作中（押して解除）',
    handLink: 'カメラで手で動かす ↗',
    switcherLabel: '表示する分子を選ぶ',
    legendLabel: '含まれる元素',
    credit: '構造データ：PubChem',
    loadError: '構造データを読み込めませんでした',
  },
  en: {
    stageLabel: 'Interactive 3D molecular model',
    touchOff: 'Touch to rotate',
    touchOn: 'Rotating (Tap to lock)',
    handLink: 'Hand control (Camera) ↗',
    switcherLabel: 'Choose a molecule',
    legendLabel: 'Elements in molecule',
    credit: '3D Structure: PubChem',
    loadError: 'Unable to load molecular structure',
  },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
const easeOutBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

function hexToRgb01(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function srgbToLinear(rgb) {
  return [rgb[0] ** 2.2, rgb[1] ** 2.2, rgb[2] ** 2.2];
}

function lerpRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Parse the first V2000 record in an SDF string. Bond indices are zero-based. */
export function parseSDF(text) {
  const lines = String(text).replace(/\r/g, '').split('\n');
  const counts = lines[3] || '';
  if (!counts.includes('V2000')) throw new Error('V2000形式の構造が必要です');
  const n = Number(counts.slice(0, 3));
  const m = Number(counts.slice(3, 6));
  if (!Number.isInteger(n) || n < 1 || n > 5000 || !Number.isInteger(m) || m < 0 || m > 10000) {
    throw new Error('原子数・結合数が不正です');
  }
  const atoms = Array.from({ length: n }, (_, i) => {
    const s = lines[4 + i] || '';
    const x = Number(s.slice(0, 10));
    const y = Number(s.slice(10, 20));
    const z = Number(s.slice(20, 30));
    const el = s.slice(31, 34).trim();
    if (s.length < 34 || ![x, y, z].every(Number.isFinite) || !/^[A-Z][a-z]?$/.test(el)) {
      throw new Error('原子データが不正です');
    }
    return { el, x, y, z };
  });
  const bonds = Array.from({ length: m }, (_, i) => {
    const s = lines[4 + n + i] || '';
    const a = Number(s.slice(0, 3)) - 1;
    const b = Number(s.slice(3, 6)) - 1;
    const order = Number(s.slice(6, 9));
    if (
      ![a, b, order].every(Number.isInteger) ||
      a < 0 ||
      b < 0 ||
      a >= n ||
      b >= n ||
      a === b ||
      order < 1 ||
      order > 4
    ) {
      throw new Error('結合データが不正です');
    }
    return { a, b, order };
  });
  return { atoms, bonds };
}

/* ── Minimal 3D Vector & Quaternion Utilities ── */
const vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vLerp = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const vCross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vLenSq = (a) => a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
const vLen = (a) => Math.hypot(a[0], a[1], a[2]);
const vNorm = (a) => {
  const l = vLen(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

function qFromAxisAngle(ax, ay, az, angle) {
  const half = angle * 0.5;
  const s = Math.sin(half);
  return [ax * s, ay * s, az * s, Math.cos(half)];
}

function qMul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

function qNorm(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

function qRotateVec(q, v) {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const vx = v[0], vy = v[1], vz = v[2];
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx),
  ];
}

function defaultQuat() {
  const qx = qFromAxisAngle(1, 0, 0, 0.26);
  const qy = qFromAxisAngle(0, 1, 0, -0.42);
  const qz = qFromAxisAngle(0, 0, 1, 0.06);
  return qNorm(qMul(qx, qMul(qy, qz)));
}

/** Deterministic pseudo-random unit vector so assembly scatter looks organic without jitter. */
function seededDirection(seed) {
  const u = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const v = Math.sin(seed * 93.9898 + 19.173) * 24634.6345;
  const z = (u - Math.floor(u)) * 2 - 1;
  const theta = (v - Math.floor(v)) * Math.PI * 2;
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  return [r * Math.cos(theta), r * Math.sin(theta), z];
}

/** Exact in-plane offset direction for double & triple bonds from molecule-viewer/src/scene.js. */
function bondSideVector(bond, positions, neighbours) {
  const direction = vNorm(vSub(positions[bond.b], positions[bond.a]));
  const other =
    neighbours[bond.a].find((i) => i !== bond.b) ??
    neighbours[bond.b].find((i) => i !== bond.a);
  const reference =
    other === undefined ? [0, 0, 1] : vSub(positions[other], positions[bond.a]);
  let normal = vCross(direction, reference);
  if (vLenSq(normal) < 1e-6) normal = [direction[1], -direction[0], 0.3];
  return vNorm(vCross(normal, direction));
}

/** Dominant non-C/H heteroatom CPK color for backdrop glow tint. */
function tintOf(atoms) {
  const counts = {};
  for (const atom of atoms) {
    if (atom.el !== 'C' && atom.el !== 'H') counts[atom.el] = (counts[atom.el] || 0) + 1;
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return hexToRgb01(fallbackEl(top ? top[0] : 'N').color);
}

/** Prepares centered 3D geometry, bond strands, per-atom AO, and assembly timings. */
function prepareModel(data) {
  const n = data.atoms.length;
  let cx = 0, cy = 0, cz = 0;
  for (const a of data.atoms) {
    cx += a.x;
    cy += a.y;
    cz += a.z;
  }
  cx /= n;
  cy /= n;
  cz /= n;

  const positions = data.atoms.map((a) => [a.x - cx, a.y - cy, a.z - cz]);
  const radii = data.atoms.map((a) => fallbackEl(a.el).radius);
  const colorsSrgb = data.atoms.map((a) => hexToRgb01(fallbackEl(a.el).color));
  const colorsLinear = colorsSrgb.map(srgbToLinear);

  let radius = 2.4;
  for (let i = 0; i < n; i++) {
    radius = Math.max(radius, vLen(positions[i]) + radii[i]);
  }

  // Per-atom ambient occlusion so caged / crowded structures have crisp 3D pocket depth
  const ao = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let occ = 0;
    const pi = positions[i];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const pj = positions[j];
      const dx = pi[0] - pj[0];
      const dy = pi[1] - pj[1];
      const dz = pi[2] - pj[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 0.01 && d2 < 9.0) {
        const rRatio = radii[j] / Math.sqrt(d2);
        occ += rRatio * rRatio * rRatio;
      }
    }
    ao[i] = clamp(1.0 - occ * 0.42, 0.62, 1.0);
  }

  // Outward assembly delays: atoms closest to center arrive first
  const order = positions.map((p, i) => [vLen(p), i]).sort((a, b) => a[0] - b[0]);
  const delays = new Float32Array(n);
  order.forEach(([, idx], rank) => {
    delays[idx] = (rank / Math.max(1, n - 1)) * 0.42;
  });

  const rotY = qFromAxisAngle(0, 1, 0, 1.35);
  const origins = positions.map((p, i) => {
    const dir = seededDirection(i + n * 0.37);
    const scattered = vAdd(p, vScale(dir, radius * 2.1 + 4.2));
    return qRotateVec(rotY, scattered);
  });

  const neighbours = data.atoms.map(() => []);
  for (const b of data.bonds) {
    neighbours[b.a].push(b.b);
    neighbours[b.b].push(b.a);
  }

  const silverSrgb = hexToRgb01('#9aa9bd');
  const bondTintLinear = colorsSrgb.map((c) => srgbToLinear(lerpRgb(c, silverSrgb, 0.45)));
  const bondTintSrgb = colorsSrgb.map((c) => lerpRgb(c, silverSrgb, 0.45));

  const strands = [];
  for (const bond of data.bonds) {
    const count = bond.order >= 2 && bond.order <= 3 ? bond.order : 1;
    const side = bondSideVector(bond, positions, neighbours);
    const ready = Math.max(delays[bond.a], delays[bond.b]) + 0.28;
    const thin = count > 1;
    for (let s = 0; s < count; s++) {
      const offset = vScale(side, (s - (count - 1) / 2) * MULTI_BOND_GAP);
      strands.push({
        a: bond.a,
        b: bond.b,
        offset,
        fromA: vAdd(positions[bond.a], offset),
        fromB: vAdd(positions[bond.b], offset),
        color0Lin: bondTintLinear[bond.a],
        color1Lin: bondTintLinear[bond.b],
        color0Srgb: bondTintSrgb[bond.a],
        color1Srgb: bondTintSrgb[bond.b],
        radius: thin ? BOND_RADIUS * 0.72 : BOND_RADIUS,
        ready,
      });
    }
  }

  return {
    data,
    positions,
    radii,
    colorsSrgb,
    colorsLinear,
    ao,
    delays,
    origins,
    strands,
    radius,
    tint: tintOf(data.atoms),
  };
}

function createDustPoints(count = 160) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const dir = seededDirection(i * 3.17 + 11.3);
    const u = Math.sin(i * 47.13 + 5.9) * 19531.7;
    const frac = u - Math.floor(u);
    const dist = 8.5 + frac * 18.0;
    pts.push({
      pos: vScale(dir, dist),
      size: 0.055 + (i % 5) * 0.016,
      alpha: 0.16 + (i % 7) * 0.045,
    });
  }
  return pts;
}

/* ── Base Scoped Styles Injected Once ── */
function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
.mol-lab {
  --mol-bg: #04060c;
  --mol-ink: #f3f6fb;
  --mol-ink-soft: rgba(243, 246, 251, 0.74);
  --mol-ink-faint: rgba(243, 246, 251, 0.44);
  --mol-line: rgba(255, 255, 255, 0.12);
  --mol-panel: rgba(11, 15, 26, 0.72);
  --mol-accent: #d7ff5e;
  --mol-accent-ink: #10140a;
  position: relative;
  width: 100%;
  min-height: var(--mol-min-h, clamp(470px, 60svh, 600px));
  border-radius: var(--mol-radius, 14px);
  overflow: hidden;
  background: radial-gradient(120% 90% at 58% 48%, #0a1022 0%, #04060c 72%);
  color: var(--mol-ink);
  font-family: var(--sans, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", system-ui, sans-serif);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  user-select: none;
  -webkit-user-select: none;
  isolation: isolate;
  box-shadow: 0 22px 54px -20px rgba(4, 6, 12, 0.6), inset 0 0 0 1px rgba(255, 255, 255, 0.09);
}
.mol-lab *, .mol-lab *::before, .mol-lab *::after {
  box-sizing: border-box;
}
.mol-lab :where(button, a):focus-visible,
.mol-canvas:focus-visible {
  outline: 2px solid var(--mol-accent);
  outline-offset: 3px;
}
.mol-watermark {
  position: absolute;
  inset: 0;
  z-index: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
  overflow: hidden;
  padding: 0 16px;
  font-family: "Avenir Next", "Helvetica Neue", system-ui, sans-serif;
  font-weight: 800;
  font-size: clamp(46px, calc(128cqw / var(--mol-letters, 8)), 164px);
  font-size: min(19vw, calc(120vw / var(--mol-letters, 8)), 164px);
  letter-spacing: -0.02em;
  text-transform: uppercase;
  white-space: nowrap;
  color: rgba(255, 255, 255, 0.014);
  -webkit-text-stroke: 1px rgba(255, 255, 255, 0.08);
}
@media (prefers-reduced-motion: no-preference) {
  .mol-watermark {
    transition: opacity 0.45s ease;
  }
}
.mol-watermark.is-swapping {
  opacity: 0;
  transition: none;
}
.mol-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
}
.mol-canvas {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  touch-action: pan-y;
}
.mol-lab.is-interactive .mol-canvas {
  pointer-events: auto;
  touch-action: none;
  cursor: grab;
}
.mol-lab.is-interactive.is-dragging .mol-canvas {
  cursor: grabbing;
}
.mol-lab.is-interactive::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1.5px rgba(215, 255, 94, 0.45);
  pointer-events: none;
  z-index: 5;
}
.mol-meta {
  position: absolute;
  top: 22px;
  left: 24px;
  z-index: 3;
  max-width: min(46%, 390px);
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 3px;
  text-shadow: 0 2px 16px rgba(4, 6, 12, 0.85);
}
@media (prefers-reduced-motion: no-preference) {
  .mol-meta > * {
    transition: opacity 0.4s ease, transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
}
.mol-meta.is-swapping > * {
  opacity: 0;
  transform: translateY(8px);
  transition: none;
}
.mol-facts {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 14px;
  font-family: var(--mono, "SF Mono", ui-monospace, Menlo, Consolas, monospace);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--mol-accent);
}
.mol-weight {
  font-size: 13px;
  font-weight: 500;
  color: var(--mol-ink-faint);
}
.mol-title {
  margin: 2px 0 0;
  font-size: clamp(24px, 3vw, 36px);
  font-weight: 800;
  line-height: 1.16;
  letter-spacing: -0.01em;
  color: var(--mol-ink);
}
.mol-sub {
  margin: 0;
  font-size: 12.5px;
  letter-spacing: 0.05em;
  color: var(--mol-ink-faint);
}
.mol-desc {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--mol-ink-soft);
  max-width: 26em;
}
.mol-legend-wrap {
  margin-top: 9px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.mol-legend {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 13px;
  font-family: var(--mono, "SF Mono", ui-monospace, Menlo, Consolas, monospace);
  font-size: 13px;
  color: var(--mol-ink-soft);
}
.mol-legend li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.mol-legend li[data-active="true"] {
  color: var(--mol-accent);
}
.mol-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: none;
  box-shadow: 0 0 9px currentColor;
}
.mol-legend b {
  color: var(--mol-ink);
  font-weight: 600;
}
.mol-picked {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--mol-accent);
  color: var(--mol-accent-ink);
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  box-shadow: 0 4px 18px rgba(215, 255, 94, 0.3);
}
.mol-picked[hidden] {
  display: none;
}
.mol-picked-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1px solid rgba(16, 20, 10, 0.35);
}
.mol-actions {
  position: absolute;
  top: 20px;
  right: 20px;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
}
.mol-touch-btn,
.mol-hand-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 16px;
  border-radius: 999px;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.mol-touch-btn {
  border: 1.5px solid var(--mol-accent);
  background: var(--mol-accent);
  color: var(--mol-accent-ink);
  box-shadow: 0 6px 22px rgba(215, 255, 94, 0.22);
}
.mol-touch-btn:hover {
  box-shadow: 0 0 26px rgba(215, 255, 94, 0.42);
}
.mol-touch-btn[aria-pressed="true"] {
  background: rgba(16, 22, 14, 0.84);
  color: var(--mol-accent);
  box-shadow: 0 0 22px rgba(215, 255, 94, 0.22);
}
.mol-touch-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
@media (prefers-reduced-motion: no-preference) {
  .mol-touch-btn[aria-pressed="true"] .mol-touch-dot {
    animation: mol-pulse 1.2s ease-in-out infinite;
  }
}
@keyframes mol-pulse {
  50% {
    transform: scale(1.65);
    opacity: 0.4;
  }
}
.mol-hand-link {
  border: 1px solid var(--mol-line);
  background: var(--mol-panel);
  color: var(--mol-ink);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}
.mol-hand-link:hover {
  border-color: rgba(255, 255, 255, 0.34);
  background: rgba(22, 28, 46, 0.86);
}
.mol-dock {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 16px;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px 5px 6px;
  border-radius: 999px;
  border: 1px solid var(--mol-line);
  background: var(--mol-panel);
  backdrop-filter: blur(20px) saturate(1.25);
  -webkit-backdrop-filter: blur(20px) saturate(1.25);
}
.mol-bar {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scroll-padding-inline: 12px;
  scrollbar-width: none;
  touch-action: pan-x pan-y;
}
.mol-bar::-webkit-scrollbar {
  display: none;
}
.mol-chip {
  flex: none;
  scroll-snap-align: start;
  min-height: 36px;
  padding: 0 15px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--mol-ink-soft);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}
.mol-chip:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--mol-ink);
}
.mol-chip[aria-pressed="true"] {
  background: var(--mol-ink);
  color: var(--mol-bg);
  border-color: var(--mol-ink);
  font-weight: 700;
}
.mol-credit {
  flex: none;
  margin: 0;
  padding-left: 4px;
  font-size: 11.5px;
  letter-spacing: 0.02em;
  color: var(--mol-ink-faint);
  white-space: nowrap;
}
.mol-status {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 3;
  margin: 0;
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(12, 16, 28, 0.88);
  border: 1px solid var(--mol-line);
  color: var(--mol-ink-soft);
  font-size: 13px;
  pointer-events: none;
}
.mol-status[hidden] {
  display: none;
}
@media (pointer: coarse) {
  .mol-touch-btn, .mol-hand-link {
    min-height: 40px;
  }
  .mol-chip {
    min-height: 38px;
  }
  .mol-hand-link, .mol-dock {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    background: rgba(11, 15, 26, 0.88);
  }
}
.mol-lab.is-compact {
  min-height: var(--mol-min-h, 520px);
}
.mol-lab.is-compact .mol-meta {
  top: 14px;
  left: 16px;
  right: 16px;
  max-width: none;
  gap: 2px;
}
.mol-lab.is-compact .mol-title {
  font-size: clamp(21px, 6.2vw, 26px);
}
.mol-lab.is-compact .mol-sub {
  display: none;
}
.mol-lab.is-compact .mol-desc {
  margin-top: 3px;
  font-size: 13px;
  max-width: none;
}
.mol-lab.is-compact .mol-legend-wrap {
  margin-top: 6px;
}
.mol-lab.is-compact .mol-actions {
  top: auto;
  bottom: 64px;
  left: 12px;
  right: 12px;
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: 5px;
}
.mol-lab.is-compact .mol-touch-btn,
.mol-lab.is-compact .mol-hand-link {
  min-height: 34px;
  padding: 0 10px;
  font-size: 11.5px;
  gap: 5px;
}
.mol-lab.is-compact .mol-dock {
  left: 12px;
  right: 12px;
  bottom: 12px;
  padding: 4px 6px;
  border-radius: 999px;
}
.mol-lab.is-compact .mol-credit {
  position: absolute;
  right: 6px;
  bottom: calc(100% + 44px);
  font-size: 10px;
  opacity: 0.68;
  pointer-events: none;
}
`;
  document.head.appendChild(style);
}

/* ── WebGL2 Analytical Ray-Sphere & Ray-Cylinder Renderer ── */
const SPHERE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iCenter;
layout(location = 2) in float iRadius;
layout(location = 3) in vec3 iColor;
layout(location = 4) in float iAO;

uniform float uAspect;
uniform float uTanHalfFov;
uniform float uNear;

flat out vec3 vCenter;
flat out float vRadius;
flat out vec3 vColor;
flat out float vAO;

void main() {
  vCenter = iCenter;
  vRadius = iRadius;
  vColor = iColor;
  vAO = iAO;

  float z = -iCenter.z;
  if (z <= uNear || iRadius <= 1e-4) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float f = 1.0 / uTanHalfFov;
  vec2 ndcCenter = vec2((iCenter.x * f) / (z * uAspect), (iCenter.y * f) / z);
  float zFront = max(uNear, z - iRadius);
  float padY = (iRadius * 1.38 * f) / zFront;
  vec2 s = vec2(ndcCenter.x * uAspect, ndcCenter.y) + aCorner * padY;
  gl_Position = vec4(s.x / uAspect, s.y, 0.0, 1.0);
}
`;

const SPHERE_FS = `#version 300 es
precision highp float;

flat in vec3 vCenter;
flat in float vRadius;
flat in vec3 vColor;
flat in float vAO;

uniform vec2 uViewport;
uniform float uAspect;
uniform float uTanHalfFov;
uniform float uNear;
uniform float uFar;
uniform int uPass;
uniform float uFlash;
uniform float uSceneScale;

out vec4 fragColor;

vec3 shadeStudio(vec3 baseLin, vec3 N, vec3 V, float ao, float roughness, float clearcoat) {
  vec3 L1 = normalize(vec3(-5.0, 7.0, 9.0));
  vec3 L2 = normalize(vec3(6.0, -3.0, -6.0));
  vec3 rimTint = vec3(0.20, 0.42, 1.0);

  float NoV = max(dot(N, V), 0.001);
  float NoL1 = max(dot(N, L1), 0.0);
  float NoL2 = max(dot(N, L2), 0.0);

  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float NoH1 = max(dot(N, H1), 0.0);
  float NoH2 = max(dot(N, H2), 0.0);

  // Studio environment hemisphere bounce
  vec3 hemi = mix(vec3(0.035, 0.05, 0.10), vec3(0.19, 0.22, 0.30), N.y * 0.5 + 0.5);
  vec3 diffuse = baseLin * (hemi * ao + 1.55 * NoL1 + 0.75 * rimTint * NoL2);

  // GGX-like dual lobe (base + glossy clearcoat)
  float specBase = pow(NoH1, mix(90.0, 16.0, roughness)) * 0.28;
  float specCoat = pow(NoH1, 140.0) * (0.58 * clearcoat);
  float specRim = pow(NoH2, 28.0) * 0.22;

  // Fresnel studio rim
  float fresnel = pow(1.0 - NoV, 4.0);
  vec3 envRim = mix(vec3(0.16, 0.22, 0.34), rimTint, 0.55) * fresnel * (0.52 + 0.35 * uFlash);

  vec3 col = diffuse + vec3(specBase + specCoat) * (1.0 + 0.45 * uFlash) + rimTint * specRim + envRim;
  return col;
}

vec3 neutralToneMap(vec3 x) {
  // Khronos Neutral tone mapping curve
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float peak = max(x.r, max(x.g, x.b));
  if (peak < startCompression) return x;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - (d * d) / (peak + d - startCompression);
  x *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(x, vec3(newPeak), g);
}

void main() {
  vec2 ndc = (gl_FragCoord.xy / uViewport) * 2.0 - 1.0;
  vec3 rayDir = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));

  float b = dot(rayDir, vCenter);
  vec3 perp = b * rayDir - vCenter;
  float r2 = dot(perp, perp) / (vRadius * vRadius);
  if (r2 > 1.0) discard;

  float dist = sqrt(r2);
  float h = vRadius * sqrt(max(0.0, 1.0 - r2));
  bool isOutline = vAO < 0.0;
  float t = isOutline ? (b + h) : (b - h);
  if (t <= uNear) discard;

  vec3 hitPos = t * rayDir;
  float pxWorld = (2.0 * (-hitPos.z) * uTanHalfFov) / uViewport.y;
  float aa = clamp((1.35 * pxWorld) / vRadius, 0.005, 0.35);

  if (uPass == 0) {
    if (dist > 1.0 - aa) discard;
  } else {
    if (dist <= 1.0 - aa) discard;
  }

  float cov = uPass == 0 ? 1.0 : smoothstep(1.0, 1.0 - aa, dist);
  float ndcZ = -((uFar + uNear) / (uNear - uFar)) + ((2.0 * uFar * uNear) / (uNear - uFar)) / (-hitPos.z);
  gl_FragDepth = clamp(0.5 * ndcZ + 0.5, 0.0, 1.0);

  if (isOutline) {
    fragColor = vec4(vColor * cov, cov);
    return;
  }

  vec3 N = normalize(hitPos - vCenter);
  vec3 V = -rayDir;
  float depthCue = clamp(1.0 + (hitPos.z + 20.0) / max(3.5, uSceneScale), 0.58, 1.08);
  vec3 lin = shadeStudio(vColor, N, V, vAO * depthCue, 0.28, 0.72) * depthCue;
  vec3 srgb = pow(clamp(neutralToneMap(lin), 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(srgb * cov, cov);
}
`;

const CYL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iP0;
layout(location = 2) in vec3 iP1;
layout(location = 3) in vec3 iColor0;
layout(location = 4) in vec3 iColor1;
layout(location = 5) in float iRadius;
layout(location = 6) in float iCap;

uniform float uAspect;
uniform float uTanHalfFov;
uniform float uNear;

flat out vec3 vP0;
flat out vec3 vP1;
flat out vec3 vColor0;
flat out vec3 vColor1;
flat out float vRadius;
flat out float vCap;

void main() {
  vP0 = iP0;
  vP1 = iP1;
  vColor0 = iColor0;
  vColor1 = iColor1;
  vRadius = iRadius;
  vCap = iCap;

  float z0 = -iP0.z;
  float z1 = -iP1.z;
  if (z0 <= uNear || z1 <= uNear || iRadius <= 1e-4) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float f = 1.0 / uTanHalfFov;
  vec2 s0 = vec2((iP0.x * f) / z0, (iP0.y * f) / z0);
  vec2 s1 = vec2((iP1.x * f) / z1, (iP1.y * f) / z1);
  float zFront = max(uNear, min(z0, z1) - iRadius);
  float pad = (iRadius * 1.48 * f) / zFront;

  vec2 ds = s1 - s0;
  float lenS = length(ds);
  vec2 dir = lenS > 1e-5 ? (ds / lenS) : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);

  vec2 endPt = aCorner.y < 0.0 ? (s0 - dir * pad) : (s1 + dir * pad);
  vec2 s = endPt + perp * (aCorner.x * pad);
  gl_Position = vec4(s.x / uAspect, s.y, 0.0, 1.0);
}
`;

const CYL_FS = `#version 300 es
precision highp float;

flat in vec3 vP0;
flat in vec3 vP1;
flat in vec3 vColor0;
flat in vec3 vColor1;
flat in float vRadius;
flat in float vCap;

uniform vec2 uViewport;
uniform float uAspect;
uniform float uTanHalfFov;
uniform float uNear;
uniform float uFar;
uniform int uPass;
uniform float uFlash;
uniform float uSceneScale;

out vec4 fragColor;

vec3 neutralToneMap(vec3 x) {
  const float startCompression = 0.76;
  const float desaturation = 0.15;
  float peak = max(x.r, max(x.g, x.b));
  if (peak < startCompression) return x;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - (d * d) / (peak + d - startCompression);
  x *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(x, vec3(newPeak), g);
}

void main() {
  vec3 B = vP1 - vP0;
  float L = length(B);
  if (L < 1e-5) discard;
  vec3 A = B / L;

  vec2 ndc = (gl_FragCoord.xy / uViewport) * 2.0 - 1.0;
  vec3 rayDir = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));

  vec3 Orel = -vP0;
  float da = dot(rayDir, A);
  float oa = dot(Orel, A);
  vec3 Dp = rayDir - da * A;
  vec3 Op = Orel - oa * A;

  float a = dot(Dp, Dp);
  float tHit = -1.0;
  float dist = 0.0;
  float axial = 0.0;
  vec3 N = vec3(0.0, 0.0, 1.0);

  if (a > 1e-7) {
    float tClosest = -dot(Op, Dp) / a;
    vec3 closestPerp = Op + tClosest * Dp;
    float r2 = dot(closestPerp, closestPerp) / (vRadius * vRadius);
    if (r2 > 1.0) discard;

    float halfSpan = (vRadius * sqrt(max(0.0, 1.0 - r2))) / sqrt(a);
    float t0 = tClosest - halfSpan;
    float t1 = tClosest + halfSpan;
    float y0 = oa + t0 * da;

    if (y0 >= 0.0 && y0 <= L) {
      tHit = t0;
      axial = y0;
      dist = sqrt(r2);
      vec3 hitRel = Orel + t0 * rayDir;
      N = normalize(hitRel - A * y0);
    } else if (vCap > 0.5 && abs(da) > 1e-6) {
      float capY = y0 < 0.0 ? 0.0 : L;
      float tCap = (capY - oa) / da;
      if (tCap >= t0 && tCap <= t1) {
        tHit = tCap;
        axial = capY;
        dist = length(Op + tCap * Dp) / vRadius;
        N = y0 < 0.0 ? -A : A;
      } else {
        discard;
      }
    } else {
      discard;
    }
  } else {
    float r2 = dot(Op, Op) / (vRadius * vRadius);
    if (r2 > 1.0 || vCap < 0.5 || abs(da) <= 1e-6) discard;
    float capY = da > 0.0 ? 0.0 : L;
    tHit = (capY - oa) / da;
    axial = capY;
    dist = sqrt(r2);
    N = da > 0.0 ? -A : A;
  }

  if (tHit <= uNear) discard;

  vec3 hitPos = tHit * rayDir;
  float pxWorld = (2.0 * (-hitPos.z) * uTanHalfFov) / uViewport.y;
  float aa = clamp((1.35 * pxWorld) / vRadius, 0.01, 0.42);

  if (uPass == 0) {
    if (dist > 1.0 - aa) discard;
  } else {
    if (dist <= 1.0 - aa) discard;
  }

  float cov = uPass == 0 ? 1.0 : smoothstep(1.0, 1.0 - aa, dist);
  float ndcZ = -((uFar + uNear) / (uNear - uFar)) + ((2.0 * uFar * uNear) / (uNear - uFar)) / (-hitPos.z);
  gl_FragDepth = clamp(0.5 * ndcZ + 0.5, 0.0, 1.0);

  float u = clamp(axial / L, 0.0, 1.0);
  float splitAA = clamp(pxWorld / max(L, 0.1), 0.006, 0.08);
  vec3 baseLin = mix(vColor0, vColor1, smoothstep(0.5 - splitAA, 0.5 + splitAA, u));

  vec3 V = -rayDir;
  vec3 L1 = normalize(vec3(-5.0, 7.0, 9.0));
  vec3 L2 = normalize(vec3(6.0, -3.0, -6.0));
  vec3 rimTint = vec3(0.20, 0.42, 1.0);

  float NoL1 = max(dot(N, L1), 0.0);
  float NoL2 = max(dot(N, L2), 0.0);
  float NoH1 = max(dot(N, normalize(L1 + V)), 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.5);
  vec3 hemi = mix(vec3(0.04, 0.055, 0.11), vec3(0.20, 0.23, 0.31), N.y * 0.5 + 0.5);

  float depthCue = clamp(1.0 + (hitPos.z + 20.0) / max(3.5, uSceneScale), 0.58, 1.08);
  vec3 lin = (baseLin * (hemi + 1.48 * NoL1 + 0.65 * rimTint * NoL2)
    + vec3(pow(NoH1, 46.0) * (0.34 + 0.2 * uFlash))
    + rimTint * fresnel * 0.32) * depthCue;

  vec3 srgb = pow(clamp(neutralToneMap(lin), 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(srgb * cov, cov);
}
`;

const PARTICLE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 iCenter;
layout(location = 2) in float iRadius;
layout(location = 3) in vec3 iColor;
layout(location = 4) in float iAlpha;

uniform float uAspect;
uniform float uTanHalfFov;
uniform float uNear;
uniform float uFar;

out vec2 vUv;
flat out vec3 vColor;
flat out float vAlpha;

void main() {
  vUv = aCorner;
  vColor = iColor;
  vAlpha = iAlpha;

  float z = -iCenter.z;
  if (z <= uNear || iRadius <= 1e-4 || iAlpha <= 1e-4) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float f = 1.0 / uTanHalfFov;
  vec2 sCenter = vec2((iCenter.x * f) / z, (iCenter.y * f) / z);
  float pad = (iRadius * f) / z;
  vec2 s = sCenter + aCorner * pad;
  float ndcZ = -((uFar + uNear) / (uNear - uFar)) + ((2.0 * uFar * uNear) / (uNear - uFar)) / z;
  gl_Position = vec4(s.x / uAspect, s.y, clamp(ndcZ, -0.999, 0.999), 1.0);
}
`;

const PARTICLE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
flat in vec3 vColor;
flat in float vAlpha;
out vec4 fragColor;

void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float soft = pow(1.0 - r2, 2.4);
  fragColor = vec4(vColor * (vAlpha * soft), 0.0);
}
`;

function compileProgram(gl, vsSrc, fsSrc) {
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(info || 'Shader compile failed');
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(info || 'Program link failed');
  }
  return prog;
}

function createWebGL2Backend(canvas, dustPoints) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  let sphereProg, cylProg, particleProg;
  try {
    sphereProg = compileProgram(gl, SPHERE_VS, SPHERE_FS);
    cylProg = compileProgram(gl, CYL_VS, CYL_FS);
    particleProg = compileProgram(gl, PARTICLE_VS, PARTICLE_FS);
  } catch {
    return null;
  }

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const setupQuadAttr = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
  };

  // Sphere VAO
  const sphereVao = gl.createVertexArray();
  const sphereBuf = gl.createBuffer();
  gl.bindVertexArray(sphereVao);
  setupQuadAttr();
  gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuf);
  const sStride = 8 * 4;
  [
    [1, 3, 0],
    [2, 1, 12],
    [3, 3, 16],
    [4, 1, 28],
  ].forEach(([loc, size, off]) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, sStride, off);
    gl.vertexAttribDivisor(loc, 1);
  });

  // Cylinder VAO
  const cylVao = gl.createVertexArray();
  const cylBuf = gl.createBuffer();
  gl.bindVertexArray(cylVao);
  setupQuadAttr();
  gl.bindBuffer(gl.ARRAY_BUFFER, cylBuf);
  const cStride = 14 * 4;
  [
    [1, 3, 0],
    [2, 3, 12],
    [3, 3, 24],
    [4, 3, 36],
    [5, 1, 48],
    [6, 1, 52],
  ].forEach(([loc, size, off]) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, cStride, off);
    gl.vertexAttribDivisor(loc, 1);
  });

  // Glow VAO (1 instance) & Dust VAO (dustPoints.length instances)
  const makeParticleVao = (buf, byteSize) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    setupQuadAttr();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, byteSize, gl.DYNAMIC_DRAW);
    const pStride = 8 * 4;
    [
      [1, 3, 0],
      [2, 1, 12],
      [3, 3, 16],
      [4, 1, 28],
    ].forEach(([loc, size, off]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, pStride, off);
      gl.vertexAttribDivisor(loc, 1);
    });
    return vao;
  };
  const glowBuf = gl.createBuffer();
  const glowVao = makeParticleVao(glowBuf, 8 * 4);
  const dustBuf = gl.createBuffer();
  const dustVao = makeParticleVao(dustBuf, dustPoints.length * 8 * 4);
  gl.bindVertexArray(null);

  const uniformsOf = (prog, names) => {
    const map = {};
    for (const name of names) map[name] = gl.getUniformLocation(prog, name);
    return map;
  };
  const sUni = uniformsOf(sphereProg, [
    'uViewport', 'uAspect', 'uTanHalfFov', 'uNear', 'uFar', 'uPass', 'uFlash', 'uSceneScale',
  ]);
  const cUni = uniformsOf(cylProg, [
    'uViewport', 'uAspect', 'uTanHalfFov', 'uNear', 'uFar', 'uPass', 'uFlash', 'uSceneScale',
  ]);
  const pUni = uniformsOf(particleProg, ['uAspect', 'uTanHalfFov', 'uNear', 'uFar']);

  let sphereData = new Float32Array(128 * 8);
  let sphereGpuCap = 0;
  let cylData = new Float32Array(256 * 14);
  let cylGpuCap = 0;
  const glowData = new Float32Array(8);
  const dustData = new Float32Array(dustPoints.length * 8);
  const accentLin = [0.843, 1.0, 0.369];
  const dustColor = hexToRgb01('#9fb4ff');

  gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuf);
  gl.bufferData(gl.ARRAY_BUFFER, sphereData.byteLength, gl.DYNAMIC_DRAW);
  sphereGpuCap = sphereData.length;
  gl.bindBuffer(gl.ARRAY_BUFFER, cylBuf);
  gl.bufferData(gl.ARRAY_BUFFER, cylData.byteLength, gl.DYNAMIC_DRAW);
  cylGpuCap = cylData.length;

  function render(state) {
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h || !state.model) return;
    const aspect = w / h;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const { atomsView, bondsView, model, pivot, scale, flash, dustQuat, selected } = state;
    const nAtoms = atomsView.length;
    if (sphereData.length < (nAtoms + 1) * 8) {
      sphereData = new Float32Array((nAtoms + 16) * 8);
    }
    let sCount = 0;
    if (selected >= 0 && selected < nAtoms && atomsView[selected].r > 1e-3) {
      const sa = atomsView[selected];
      const o = sCount * 8;
      sphereData[o] = sa.p[0];
      sphereData[o + 1] = sa.p[1];
      sphereData[o + 2] = sa.p[2];
      sphereData[o + 3] = sa.r * 1.19;
      sphereData[o + 4] = accentLin[0];
      sphereData[o + 5] = accentLin[1];
      sphereData[o + 6] = accentLin[2];
      sphereData[o + 7] = -1.0;
      sCount++;
    }
    for (let i = 0; i < nAtoms; i++) {
      const a = atomsView[i];
      if (a.r <= 1e-4) continue;
      const o = sCount * 8;
      sphereData[o] = a.p[0];
      sphereData[o + 1] = a.p[1];
      sphereData[o + 2] = a.p[2];
      sphereData[o + 3] = a.r;
      sphereData[o + 4] = a.colorLin[0];
      sphereData[o + 5] = a.colorLin[1];
      sphereData[o + 6] = a.colorLin[2];
      sphereData[o + 7] = a.ao;
      sCount++;
    }

    if (cylData.length < bondsView.length * 14) {
      cylData = new Float32Array((bondsView.length + 32) * 14);
    }
    let cCount = 0;
    for (let i = 0; i < bondsView.length; i++) {
      const b = bondsView[i];
      if (b.r <= 1e-4) continue;
      const o = cCount * 14;
      cylData[o] = b.p0[0];
      cylData[o + 1] = b.p0[1];
      cylData[o + 2] = b.p0[2];
      cylData[o + 3] = b.p1[0];
      cylData[o + 4] = b.p1[1];
      cylData[o + 5] = b.p1[2];
      cylData[o + 6] = b.c0Lin[0];
      cylData[o + 7] = b.c0Lin[1];
      cylData[o + 8] = b.c0Lin[2];
      cylData[o + 9] = b.c1Lin[0];
      cylData[o + 10] = b.c1Lin[1];
      cylData[o + 11] = b.c1Lin[2];
      cylData[o + 12] = b.r;
      cylData[o + 13] = b.cap ? 1.0 : 0.0;
      cCount++;
    }

    glowData[0] = pivot[0];
    glowData[1] = pivot[1];
    glowData[2] = pivot[2] - 1.5;
    glowData[3] = model.radius * scale * 2.45;
    glowData[4] = model.tint[0];
    glowData[5] = model.tint[1];
    glowData[6] = model.tint[2];
    glowData[7] = 0.16 + 0.26 * flash;

    for (let i = 0; i < dustPoints.length; i++) {
      const dp = dustPoints[i];
      const rp = qRotateVec(dustQuat, dp.pos);
      const o = i * 8;
      dustData[o] = rp[0];
      dustData[o + 1] = rp[1];
      dustData[o + 2] = rp[2] - CAM_Z;
      dustData[o + 3] = dp.size;
      dustData[o + 4] = dustColor[0];
      dustData[o + 5] = dustColor[1];
      dustData[o + 6] = dustColor[2];
      dustData[o + 7] = dp.alpha;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, glowBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, glowData);

    gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dustData);

    gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuf);
    if (sphereData.length > sphereGpuCap) {
      gl.bufferData(gl.ARRAY_BUFFER, sphereData.byteLength, gl.DYNAMIC_DRAW);
      sphereGpuCap = sphereData.length;
    }
    if (sCount > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, sphereData.subarray(0, sCount * 8));

    gl.bindBuffer(gl.ARRAY_BUFFER, cylBuf);
    if (cylData.length > cylGpuCap) {
      gl.bufferData(gl.ARRAY_BUFFER, cylData.byteLength, gl.DYNAMIC_DRAW);
      cylGpuCap = cylData.length;
    }
    if (cCount > 0) gl.bufferSubData(gl.ARRAY_BUFFER, 0, cylData.subarray(0, cCount * 14));

    // 1. Soft backdrop glow behind molecule
    gl.useProgram(particleProg);
    gl.uniform1f(pUni.uAspect, aspect);
    gl.uniform1f(pUni.uTanHalfFov, TAN_HALF_FOV);
    gl.uniform1f(pUni.uNear, NEAR);
    gl.uniform1f(pUni.uFar, FAR);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(glowVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);

    const sceneScale = model.radius * scale * 3.1;

    // 2. Pass 0 (opaque core writing gl_FragDepth) + Pass 1 (1.35px analytical AA fringe)
    for (let pass = 0; pass < 2; pass++) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      if (pass === 0) {
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      } else {
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }

      if (sCount > 0) {
        gl.useProgram(sphereProg);
        gl.uniform2f(sUni.uViewport, w, h);
        gl.uniform1f(sUni.uAspect, aspect);
        gl.uniform1f(sUni.uTanHalfFov, TAN_HALF_FOV);
        gl.uniform1f(sUni.uNear, NEAR);
        gl.uniform1f(sUni.uFar, FAR);
        gl.uniform1i(sUni.uPass, pass);
        gl.uniform1f(sUni.uFlash, flash);
        gl.uniform1f(sUni.uSceneScale, sceneScale);
        gl.bindVertexArray(sphereVao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sCount);
      }

      if (cCount > 0) {
        gl.useProgram(cylProg);
        gl.uniform2f(cUni.uViewport, w, h);
        gl.uniform1f(cUni.uAspect, aspect);
        gl.uniform1f(cUni.uTanHalfFov, TAN_HALF_FOV);
        gl.uniform1f(cUni.uNear, NEAR);
        gl.uniform1f(cUni.uFar, FAR);
        gl.uniform1i(cUni.uPass, pass);
        gl.uniform1f(cUni.uFlash, flash);
        gl.uniform1f(cUni.uSceneScale, sceneScale);
        gl.bindVertexArray(cylVao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cCount);
      }
    }

    // 3. Depth-tested 3D dust motes
    gl.useProgram(particleProg);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.bindVertexArray(dustVao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dustPoints.length);

    gl.bindVertexArray(null);
    gl.depthMask(true);
  }

  function destroy() {
    gl.deleteBuffer(quadBuf);
    gl.deleteBuffer(sphereBuf);
    gl.deleteBuffer(cylBuf);
    gl.deleteBuffer(glowBuf);
    gl.deleteBuffer(dustBuf);
    gl.deleteVertexArray(sphereVao);
    gl.deleteVertexArray(cylVao);
    gl.deleteVertexArray(glowVao);
    gl.deleteVertexArray(dustVao);
    gl.deleteProgram(sphereProg);
    gl.deleteProgram(cylProg);
    gl.deleteProgram(particleProg);
  }

  return { render, destroy, kind: 'webgl2' };
}

/* ── Canvas 2D Perspective-Projected Shaded Fallback ── */
function createCanvas2DBackend(canvas, dustPoints) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rgbCss = (c, a = 1) => {
    const r = Math.round(clamp01(c[0]) * 255);
    const g = Math.round(clamp01(c[1]) * 255);
    const b = Math.round(clamp01(c[2]) * 255);
    return a >= 0.999 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a.toFixed(3)})`;
  };

  function project(p, w, h, f) {
    const z = -p[2];
    if (z <= NEAR) return null;
    const scaleY = (f * h * 0.5) / z;
    return {
      x: w * 0.5 + p[0] * scaleY,
      y: h * 0.5 - p[1] * scaleY,
      z,
      scale: scaleY,
    };
  }

  function render(state) {
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h || !state.model) return;
    ctx.clearRect(0, 0, w, h);

    const f = 1 / TAN_HALF_FOV;
    const { atomsView, bondsView, model, pivot, scale, flash, dustQuat, selected } = state;

    // 1. Backdrop radial glow
    const gp = project(pivot, w, h, f);
    if (gp) {
      const gr = Math.max(20, model.radius * scale * 2.2 * gp.scale);
      const grad = ctx.createRadialGradient(gp.x, gp.y, 0, gp.x, gp.y, gr);
      const alpha = 0.16 + 0.22 * flash;
      grad.addColorStop(0, rgbCss(model.tint, alpha));
      grad.addColorStop(0.45, rgbCss(model.tint, alpha * 0.35));
      grad.addColorStop(1, rgbCss(model.tint, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Dust motes
    for (let i = 0; i < dustPoints.length; i += 2) {
      const dp = dustPoints[i];
      const rp = qRotateVec(dustQuat, dp.pos);
      const pp = project([rp[0], rp[1], rp[2] - CAM_Z], w, h, f);
      if (!pp) continue;
      const pr = Math.max(0.8, dp.size * pp.scale * 0.65);
      ctx.fillStyle = `rgba(159,180,255,${(dp.alpha * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Depth-sorted bonds (split at midpoint) & shaded CPK spheres
    const drawList = [];
    const sceneScale = Math.max(3.5, model.radius * scale * 3.1);

    for (let i = 0; i < bondsView.length; i++) {
      const b = bondsView[i];
      if (b.r <= 1e-4) continue;
      const mid = vLerp(b.p0, b.p1, 0.5);
      drawList.push({
        type: 'bond',
        z: -(b.p0[2] + mid[2]) * 0.5,
        p0: b.p0,
        p1: mid,
        color: b.c0Srgb,
        r: b.r,
      });
      drawList.push({
        type: 'bond',
        z: -(mid[2] + b.p1[2]) * 0.5,
        p0: mid,
        p1: b.p1,
        color: b.c1Srgb,
        r: b.r,
      });
    }

    for (let i = 0; i < atomsView.length; i++) {
      const a = atomsView[i];
      if (a.r <= 1e-4) continue;
      drawList.push({
        type: 'atom',
        z: -a.p[2],
        atom: a,
        selected: i === selected,
      });
    }

    drawList.sort((a, b) => b.z - a.z);

    for (const item of drawList) {
      const cue = clamp(1.0 + (CAM_Z - item.z) / sceneScale, 0.56, 1.06);
      if (item.type === 'bond') {
        const s0 = project(item.p0, w, h, f);
        const s1 = project(item.p1, w, h, f);
        if (!s0 || !s1) continue;
        const widthPx = Math.max(1.2, item.r * (s0.scale + s1.scale));
        const lit = item.color.map((v) => v * cue * 0.92);
        ctx.strokeStyle = rgbCss(lit);
        ctx.lineWidth = widthPx;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.stroke();
      } else {
        const { atom } = item;
        const sp = project(atom.p, w, h, f);
        if (!sp) continue;
        const radPx = Math.max(1.5, atom.r * sp.scale);

        if (item.selected) {
          ctx.fillStyle = '#d7ff5e';
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, radPx * 1.19, 0, Math.PI * 2);
          ctx.fill();
        }

        const base = atom.colorSrgb.map((v) => v * cue * atom.ao);
        const hi = lerpRgb(base, [1, 1, 1], 0.62);
        const mid = base.map((v) => v * 1.04);
        const dark = lerpRgb(base.map((v) => v * 0.28), [0.10, 0.18, 0.36], 0.25);

        const gx = sp.x - radPx * 0.34;
        const gy = sp.y - radPx * 0.36;
        const grad = ctx.createRadialGradient(gx, gy, radPx * 0.06, sp.x, sp.y, radPx);
        grad.addColorStop(0, rgbCss(hi));
        grad.addColorStop(0.42, rgbCss(mid));
        grad.addColorStop(1, rgbCss(dark));

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, radPx, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return { render, destroy() {}, kind: 'canvas2d' };
}

/* ── Main Component Entry Point ── */
const sdfCache = new Map();

export function mountMoleculeLab(containerOrSelector, options = {}) {
  const container =
    typeof containerOrSelector === 'string'
      ? document.querySelector(containerOrSelector)
      : containerOrSelector;

  if (!container) {
    return { select: async () => {}, setInteractive() {}, destroy() {} };
  }

  ensureStyles();
  container.classList.add('mol-lab');

  const rawLang =
    options.lang || container.dataset.lang || document.documentElement.lang || 'ja';
  const lang = String(rawLang).toLowerCase().startsWith('en') ? 'en' : 'ja';
  const t = UI_TEXT[lang];

  const rawSdfBase = options.sdfBase ?? container.dataset.sdfBase ?? DEFAULT_SDF_BASE;
  const sdfBase =
    !rawSdfBase || rawSdfBase.endsWith('/') ? rawSdfBase : `${rawSdfBase}/`;
  const appUrl = options.appUrl || container.dataset.appUrl || DEFAULT_APP_URL;
  const initialId = options.initial || container.dataset.initial || 'caffeine';

  // Build self-contained accessible DOM inside container
  const mk = (tag, className, text = '') => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };

  const watermarkEl = mk('div', 'mol-watermark');
  watermarkEl.setAttribute('aria-hidden', 'true');

  const stageEl = mk('div', 'mol-stage');
  let canvas = mk('canvas', 'mol-canvas');
  canvas.setAttribute('aria-label', t.stageLabel);
  canvas.tabIndex = -1;
  stageEl.append(canvas);

  const metaEl = mk('div', 'mol-meta');
  metaEl.setAttribute('aria-live', 'polite');
  const factsEl = mk('p', 'mol-facts');
  const formulaEl = mk('span', 'mol-formula');
  const weightEl = mk('span', 'mol-weight');
  factsEl.append(formulaEl, weightEl);

  const titleEl = mk('p', 'mol-title');
  const subEl = mk('p', 'mol-sub');
  const descEl = mk('p', 'mol-desc');

  const legendWrapEl = mk('div', 'mol-legend-wrap');
  const legendEl = mk('ul', 'mol-legend');
  legendEl.setAttribute('role', 'list');
  legendEl.setAttribute('aria-label', t.legendLabel);

  const pickedEl = mk('span', 'mol-picked');
  pickedEl.hidden = true;
  const pickedDotEl = mk('i', 'mol-picked-dot');
  pickedDotEl.setAttribute('aria-hidden', 'true');
  const pickedTextEl = mk('span', 'mol-picked-text');
  pickedEl.append(pickedDotEl, pickedTextEl);
  legendWrapEl.append(legendEl, pickedEl);

  metaEl.append(factsEl, titleEl, subEl, descEl, legendWrapEl);

  const actionsEl = mk('div', 'mol-actions');
  const touchBtn = mk('button', 'mol-touch-btn');
  touchBtn.type = 'button';
  touchBtn.setAttribute('aria-pressed', 'false');
  const touchDot = mk('span', 'mol-touch-dot');
  touchDot.setAttribute('aria-hidden', 'true');
  const touchLabel = mk('span', 'mol-touch-label', t.touchOff);
  touchBtn.append(touchDot, touchLabel);

  const handLink = mk('a', 'mol-hand-link', t.handLink);
  handLink.target = '_blank';
  handLink.rel = 'noopener';
  actionsEl.append(touchBtn, handLink);

  const dockEl = mk('div', 'mol-dock');
  const barEl = mk('div', 'mol-bar');
  barEl.setAttribute('role', 'group');
  barEl.setAttribute('aria-label', t.switcherLabel);

  const chipButtons = CURATED_MOLECULES.map((item) => {
    const btn = mk('button', 'mol-chip', lang === 'en' ? item.chipEn : item.chipJa);
    btn.type = 'button';
    btn.dataset.id = item.id;
    btn.setAttribute('aria-pressed', String(item.id === initialId));
    btn.addEventListener('click', () => {
      select(item.id, true);
    });
    return btn;
  });
  barEl.append(...chipButtons);

  const creditEl = mk('p', 'mol-credit', t.credit);
  dockEl.append(barEl, creditEl);

  const statusEl = mk('p', 'mol-status');
  statusEl.setAttribute('role', 'status');
  statusEl.hidden = true;

  container.replaceChildren(watermarkEl, stageEl, metaEl, actionsEl, dockEl, statusEl);

  // Initialize renderer (WebGL2 primary, Canvas2D fallback)
  const dustPoints = createDustPoints(160);
  let backend = options._force2d ? null : createWebGL2Backend(canvas, dustPoints);
  if (!backend) backend = createCanvas2DBackend(canvas, dustPoints);

  const onContextLost = (e) => {
    e.preventDefault();
    if (destroyed) return;
    const replacement = canvas.cloneNode(false);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.replaceWith(replacement);
    canvas = replacement;
    bindCanvasEvents(canvas);
    backend = createCanvas2DBackend(canvas, dustPoints);
    cssWidth = 0;
    cssHeight = 0;
    resize();
    scheduleRender();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  // State
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  let interactive = false;
  let destroyed = false;
  let isIntersecting = true;
  let isPageVisible = !document.hidden;

  let currentId = initialId;
  let model = null;
  let bornAt = 0;
  let settled = false;
  let flashStart = -Infinity;
  let selectedAtom = -1;

  let rootQuat = defaultQuat();
  let dustAngleY = 0;
  let dustAngleX = 0;
  let zoom = 1;
  let zoomTarget = 1;
  let fitScale = 1;
  let pivot = [0, 0, -CAM_Z];
  let velocity = { x: 0, y: 0 };
  let spinSpeed = reducedMotion ? 0 : IDLE_SPIN_SPEED;

  let cssWidth = 0;
  let cssHeight = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let rafId = 0;
  let singleRafId = 0;
  let lastFrameTime = performance.now();
  let loadToken = 0;

  // Reusable view-space pose arrays
  let atomsView = [];
  let bondsView = [];

  function updateHandHref(id) {
    try {
      const url = new URL(appUrl, window.location.href);
      url.searchParams.set('m', id);
      handLink.href = url.href;
    } catch {
      const sep = appUrl.includes('?') ? '&' : '?';
      handLink.href = `${appUrl}${sep}m=${encodeURIComponent(id)}`;
    }
  }
  updateHandHref(initialId);

  function computeFit() {
    if (!model || !cssWidth || !cssHeight) return;
    const aspect = cssWidth / cssHeight;
    const viewHeight = 2 * CAM_Z * TAN_HALF_FOV;
    const viewWidth = viewHeight * aspect;
    const compact = cssWidth < 580;

    const room = compact
      ? Math.min(viewWidth * 0.37, viewHeight * 0.25)
      : Math.min(viewHeight * 0.31, viewWidth * 0.26);
    fitScale = room / model.radius;

    if (compact) {
      pivot = [0, -viewHeight * 0.015, -CAM_Z];
    } else {
      pivot = [viewWidth * 0.065, viewHeight * 0.02, -CAM_Z];
    }
  }

  function resize() {
    if (destroyed) return;
    const rect = container.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 2 || h < 2) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    const changed = w !== cssWidth || h !== cssHeight || canvas.width !== pw || canvas.height !== ph;
    cssWidth = w;
    cssHeight = h;
    container.classList.toggle('is-compact', w < 580);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    computeFit();
    if (changed) scheduleRender();
  }

  function poseScene(now) {
    if (!model) return true;
    const scale = fitScale * zoom;
    const t = reducedMotion ? 1 : clamp01((now - bornAt) / ASSEMBLE_MS);

    const n = model.positions.length;
    if (atomsView.length !== n) {
      atomsView = Array.from({ length: n }, () => ({
        p: [0, 0, 0],
        r: 0,
        colorLin: [0, 0, 0],
        colorSrgb: [0, 0, 0],
        ao: 1,
      }));
    }

    for (let i = 0; i < n; i++) {
      let localPos, radScale;
      if (t >= 1) {
        localPos = model.positions[i];
        radScale = 1;
      } else {
        const local = clamp01((t - model.delays[i]) / 0.52);
        localPos = vLerp(model.origins[i], model.positions[i], easeOutExpo(local));
        radScale = local <= 0 ? 0 : easeOutBack(clamp01(local * 1.35));
      }
      const rot = qRotateVec(rootQuat, localPos);
      const out = atomsView[i];
      out.p[0] = pivot[0] + rot[0] * scale;
      out.p[1] = pivot[1] + rot[1] * scale;
      out.p[2] = pivot[2] + rot[2] * scale;
      out.r = Math.max(0, model.radii[i] * radScale * scale);
      out.colorLin = model.colorsLinear[i];
      out.colorSrgb = model.colorsSrgb[i];
      out.ao = model.ao[i];
    }

    bondsView.length = 0;
    for (let i = 0; i < model.strands.length; i++) {
      const st = model.strands[i];
      const growth = t >= 1 ? 1 : easeOutExpo(clamp01((t - st.ready) / 0.26));
      if (growth <= 1e-3) continue;

      const rotA = qRotateVec(rootQuat, st.fromA);
      const rotB = qRotateVec(rootQuat, st.fromB);
      const pA = [
        pivot[0] + rotA[0] * scale,
        pivot[1] + rotA[1] * scale,
        pivot[2] + rotA[2] * scale,
      ];
      const pB = [
        pivot[0] + rotB[0] * scale,
        pivot[1] + rotB[1] * scale,
        pivot[2] + rotB[2] * scale,
      ];
      const rad = st.radius * scale;

      if (growth >= 0.999) {
        bondsView.push({
          p0: pA,
          p1: pB,
          c0Lin: st.color0Lin,
          c1Lin: st.color1Lin,
          c0Srgb: st.color0Srgb,
          c1Srgb: st.color1Srgb,
          r: rad,
          cap: false,
        });
      } else {
        const halfG = 0.5 * growth;
        bondsView.push({
          p0: pA,
          p1: vLerp(pA, pB, halfG),
          c0Lin: st.color0Lin,
          c1Lin: st.color0Lin,
          c0Srgb: st.color0Srgb,
          c1Srgb: st.color0Srgb,
          r: rad,
          cap: true,
        });
        bondsView.push({
          p0: vLerp(pB, pA, halfG),
          p1: pB,
          c0Lin: st.color1Lin,
          c1Lin: st.color1Lin,
          c0Srgb: st.color1Srgb,
          c1Srgb: st.color1Srgb,
          r: rad,
          cap: true,
        });
      }
    }

    return t >= 1;
  }

  function drawNow(now) {
    if (!backend || !model || !cssWidth || !cssHeight) return;
    if (!settled) {
      settled = poseScene(now);
      if (settled && !reducedMotion) flashStart = now;
    } else {
      poseScene(now);
    }

    const flash = reducedMotion ? 0 : Math.exp(-Math.max(0, now - flashStart) / 280);
    const dustQuat = qMul(
      qFromAxisAngle(0, 1, 0, dustAngleY),
      qFromAxisAngle(1, 0, 0, dustAngleX),
    );

    backend.render({
      model,
      atomsView,
      bondsView,
      pivot,
      scale: fitScale * zoom,
      flash: Number.isFinite(flash) ? flash : 0,
      dustQuat,
      selected: selectedAtom,
    });
  }

  function applyRotation(dx, dy) {
    if (dx === 0 && dy === 0) return;
    const qy = qFromAxisAngle(0, 1, 0, dx);
    const qx = qFromAxisAngle(1, 0, 0, dy);
    rootQuat = qNorm(qMul(qx, qMul(qy, rootQuat)));
  }

  function tick(now) {
    rafId = 0;
    if (destroyed || reducedMotion || !isIntersecting || !isPageVisible || !model) return;

    const dt = Math.min(Math.max(0, (now - lastFrameTime) / 1000), 0.05);
    lastFrameTime = now;

    if (Math.abs(zoomTarget - zoom) > 1e-4) {
      zoom += (zoomTarget - zoom) * (1 - Math.exp(-dt * ZOOM_RATE));
    }

    const dragging = pointers.size > 0;
    if (!dragging && Math.abs(velocity.x) + Math.abs(velocity.y) > 1e-4) {
      applyRotation(velocity.x * dt * 60, velocity.y * dt * 60);
      const decay = Math.exp(-INERTIA_DECAY * dt);
      velocity.x *= decay;
      velocity.y *= decay;
    }

    const targetSpin = !dragging && Math.abs(velocity.x) + Math.abs(velocity.y) < 3e-3
      ? IDLE_SPIN_SPEED
      : 0;
    spinSpeed += (targetSpin - spinSpeed) * (1 - Math.exp(-dt * 2.5));
    if (spinSpeed > 1e-4) {
      applyRotation(spinSpeed * dt, 0);
    }

    dustAngleY += dt * 0.012;
    dustAngleX += dt * 0.004;

    drawNow(now);
    rafId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (destroyed || !isIntersecting || !isPageVisible || !model) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (singleRafId) {
        cancelAnimationFrame(singleRafId);
        singleRafId = 0;
      }
      return;
    }

    if (reducedMotion) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      scheduleSingleFrame();
    } else if (!rafId) {
      lastFrameTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function scheduleSingleFrame() {
    if (destroyed || !isIntersecting || !isPageVisible || !model || singleRafId) return;
    singleRafId = requestAnimationFrame((now) => {
      singleRafId = 0;
      if (destroyed) return;
      zoom = zoomTarget;
      drawNow(now);
    });
  }

  function scheduleRender() {
    if (reducedMotion) scheduleSingleFrame();
    else syncLoop();
  }

  /* ── Atom Inspection & Legend UI ── */
  function selectAtom(index) {
    selectedAtom = model && index >= 0 && index < model.data.atoms.length ? index : -1;
    let activeSymbol = '';
    if (selectedAtom >= 0) {
      const elSymbol = model.data.atoms[selectedAtom].el;
      const info = fallbackEl(elSymbol);
      activeSymbol = elSymbol;
      pickedDotEl.style.background = info.color;
      pickedTextEl.textContent = `${elSymbol} · ${lang === 'en' ? info.en : info.ja}`;
      pickedEl.hidden = false;
    } else {
      pickedEl.hidden = true;
    }
    for (const item of legendEl.children) {
      item.dataset.active = String(item.dataset.el === activeSymbol);
    }
    scheduleRender();
  }

  function pickAtomAt(clientX, clientY) {
    if (!model || !atomsView.length) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const aspect = rect.width / rect.height;
    const rayDir = vNorm([ndcX * aspect * TAN_HALF_FOV, ndcY * TAN_HALF_FOV, -1]);

    let bestIdx = -1;
    let bestT = Infinity;
    for (let i = 0; i < atomsView.length; i++) {
      const a = atomsView[i];
      if (a.r <= 1e-4) continue;
      const b = rayDir[0] * a.p[0] + rayDir[1] * a.p[1] + rayDir[2] * a.p[2];
      if (b <= 0) continue;
      const px = b * rayDir[0] - a.p[0];
      const py = b * rayDir[1] - a.p[1];
      const pz = b * rayDir[2] - a.p[2];
      const d2 = px * px + py * py + pz * pz;
      const hitR = a.r * 1.06;
      if (d2 <= hitR * hitR) {
        const tHit = b - Math.sqrt(Math.max(0, hitR * hitR - d2));
        if (tHit > NEAR && tHit < bestT) {
          bestT = tHit;
          bestIdx = i;
        }
      }
    }
    selectAtom(bestIdx === selectedAtom ? -1 : bestIdx);
  }

  function resetView() {
    rootQuat = defaultQuat();
    zoom = 1;
    zoomTarget = 1;
    velocity = { x: 0, y: 0 };
    selectAtom(-1);
    scheduleRender();
  }

  function scaleBy(factor) {
    zoomTarget = clamp(zoomTarget * factor, 0.48, 2.6);
    if (reducedMotion) zoom = zoomTarget;
    scheduleRender();
  }

  /* ── Pointer, Wheel & Keyboard Interaction (Scroll-Safe) ── */
  const pointers = new Map();
  let travelled = 0;
  let pinchDistance = 0;
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  const pointerSpread = () => {
    const [a, b] = [...pointers.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  function bindCanvasEvents(target) {
    target.addEventListener('pointerdown', (event) => {
      if (!interactive) return;
      try {
        target.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic pointer events without capture support
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      travelled = pointers.size > 1 ? Infinity : 0;
      pinchDistance = pointerSpread();
      velocity = { x: 0, y: 0 };
      container.classList.add('is-dragging');
    });

    target.addEventListener('pointermove', (event) => {
      if (!interactive) return;
      const prev = pointers.get(event.pointerId);
      if (!prev) return;
      const dx = event.clientX - prev.x;
      const dy = event.clientY - prev.y;
      travelled += Math.hypot(dx, dy);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.size === 1) {
        const rx = dx * 0.0115;
        const ry = dy * 0.0115;
        velocity = reducedMotion ? { x: 0, y: 0 } : { x: rx, y: ry };
        applyRotation(rx, ry);
        scheduleRender();
      } else if (pointers.size >= 2) {
        const spread = pointerSpread();
        if (pinchDistance > 0) scaleBy(spread / pinchDistance);
        pinchDistance = spread;
      }
    });

    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      target.addEventListener(type, releasePointer);
    }

    target.addEventListener(
      'wheel',
      (event) => {
        if (!interactive) return;
        event.preventDefault();
        scaleBy(Math.exp(-event.deltaY * 0.0012));
      },
      { passive: false },
    );

    target.addEventListener('keydown', (event) => {
      if (!interactive) return;
      const step = 0.14;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        applyRotation(-step, 0);
        scheduleRender();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        applyRotation(step, 0);
        scheduleRender();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        applyRotation(0, -step);
        scheduleRender();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        applyRotation(0, step);
        scheduleRender();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        scaleBy(1.14);
      } else if (event.key === '-') {
        event.preventDefault();
        scaleBy(1 / 1.14);
      } else if (event.key === '0') {
        event.preventDefault();
        resetView();
      }
    });
  }

  function releasePointer(event) {
    if (!pointers.has(event.pointerId)) return;
    const wasTap = event.type === 'pointerup' && pointers.size === 1 && travelled < 6;
    pointers.delete(event.pointerId);
    pinchDistance = pointerSpread();
    if (pointers.size === 0) container.classList.remove('is-dragging');
    else travelled = Infinity;

    if (!interactive || !wasTap || !model) return;
    const now = performance.now();
    const nearPrevTap = Math.hypot(event.clientX - lastTapX, event.clientY - lastTapY) < 24;
    if (now - lastTapTime < 320 && nearPrevTap) {
      resetView();
      lastTapTime = 0;
    } else {
      pickAtomAt(event.clientX, event.clientY);
      lastTapTime = now;
      lastTapX = event.clientX;
      lastTapY = event.clientY;
    }
  }

  bindCanvasEvents(canvas);

  function setInteractive(next) {
    const active = Boolean(next);
    if (interactive === active && container.classList.contains('is-interactive') === active) {
      return;
    }
    interactive = active;
    container.classList.toggle('is-interactive', interactive);
    container.dataset.interactive = String(interactive);
    touchBtn.setAttribute('aria-pressed', String(interactive));
    touchLabel.textContent = interactive ? t.touchOn : t.touchOff;
    canvas.tabIndex = interactive ? 0 : -1;

    if (!interactive) {
      pointers.clear();
      container.classList.remove('is-dragging');
      velocity = { x: 0, y: 0 };
    }
  }

  touchBtn.addEventListener('click', () => {
    setInteractive(!interactive);
  });

  const onWindowKeyDown = (event) => {
    if (event.key === 'Escape' && interactive) {
      const hadFocusInside = container.contains(document.activeElement);
      setInteractive(false);
      if (hadFocusInside) touchBtn.focus({ preventScroll: true });
    }
  };
  window.addEventListener('keydown', onWindowKeyDown);

  /* ── Metadata & SDF Loading ── */
  function deriveFallbackMeta(id, data) {
    const counts = new Map();
    let mass = 0;
    for (const a of data.atoms) {
      counts.set(a.el, (counts.get(a.el) || 0) + 1);
      mass += fallbackEl(a.el).mass;
    }
    const order = ['C', 'H', ...[...counts.keys()].filter((k) => k !== 'C' && k !== 'H').sort()];
    const formula = order
      .filter((k) => counts.has(k))
      .map((k) => `${k}${counts.get(k) > 1 ? counts.get(k) : ''}`)
      .join('');
    const clean = String(id).replace(/-/g, ' ');
    return {
      id,
      watermark: clean.toUpperCase(),
      formula,
      weight: mass.toFixed(2),
      titleJa: id,
      titleEn: clean,
      subJa: clean,
      subEn: formula,
      descJa: '',
      descEn: '',
    };
  }

  function updateOverlayMeta(meta, data, scrollChip) {
    if (!reducedMotion) {
      metaEl.classList.add('is-swapping');
      watermarkEl.classList.add('is-swapping');
      void metaEl.offsetWidth;
    }

    formulaEl.textContent = toSubscriptFormula(meta.formula);
    weightEl.textContent = `${meta.weight} g/mol`;
    titleEl.textContent = lang === 'en' ? meta.titleEn : meta.titleJa;
    subEl.textContent = lang === 'en' ? meta.subEn : meta.subJa;
    descEl.textContent = lang === 'en' ? meta.descEn : meta.descJa;
    descEl.hidden = !descEl.textContent;

    const counts = new Map();
    for (const a of data.atoms) counts.set(a.el, (counts.get(a.el) || 0) + 1);
    const items = [...counts].map(([symbol, count]) => {
      const li = mk('li');
      li.dataset.el = symbol;
      const dot = mk('i', 'mol-dot');
      dot.setAttribute('aria-hidden', 'true');
      const col = fallbackEl(symbol).color;
      dot.style.background = col;
      dot.style.color = col;
      const symEl = mk('b', '', symbol);
      li.append(dot, symEl, document.createTextNode(String(count)));
      return li;
    });
    legendEl.replaceChildren(...items);

    watermarkEl.textContent = meta.watermark;
    watermarkEl.style.setProperty('--mol-letters', String(Math.max(5, meta.watermark.length)));

    metaEl.classList.remove('is-swapping');
    watermarkEl.classList.remove('is-swapping');

    for (const btn of chipButtons) {
      const active = btn.dataset.id === meta.id;
      btn.setAttribute('aria-pressed', String(active));
      if (active && scrollChip) {
        const targetLeft =
          btn.offsetLeft - barEl.clientWidth * 0.5 + btn.offsetWidth * 0.5;
        barEl.scrollTo({
          left: Math.max(0, targetLeft),
          behavior: reducedMotion ? 'instant' : 'smooth',
        });
      }
    }
  }

  async function fetchMoleculeData(id) {
    const cacheKey = `${sdfBase}${id}`;
    if (sdfCache.has(cacheKey)) return sdfCache.get(cacheKey);
    const res = await fetch(`${sdfBase}${encodeURIComponent(id)}.sdf`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const parsed = parseSDF(text);
    sdfCache.set(cacheKey, parsed);
    return parsed;
  }

  async function select(id, fromUserBar = false) {
    if (destroyed || !id) return;
    const token = ++loadToken;
    currentId = String(id).trim().toLowerCase();
    updateHandHref(currentId);
    statusEl.hidden = true;

    try {
      const data = await fetchMoleculeData(currentId);
      if (destroyed || token !== loadToken) return;

      const meta = CATALOG_MAP.get(currentId) || deriveFallbackMeta(currentId, data);
      model = prepareModel(data);
      bornAt = performance.now();
      settled = reducedMotion || (!isIntersecting && !fromUserBar);
      flashStart = -Infinity;
      rootQuat = defaultQuat();
      zoom = 1;
      zoomTarget = 1;
      velocity = { x: 0, y: 0 };
      selectedAtom = -1;
      pickedEl.hidden = true;

      computeFit();
      updateOverlayMeta(meta, data, fromUserBar);
      scheduleRender();
    } catch {
      if (destroyed || token !== loadToken) return;
      statusEl.textContent = t.loadError;
      statusEl.hidden = false;
    }
  }

  /* ── Observers & Lifecycle ── */
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target === container) {
          isIntersecting = entry.isIntersecting;
          syncLoop();
        }
      }
    },
    { threshold: 0 },
  );
  intersectionObserver.observe(container);

  const onVisibilityChange = () => {
    isPageVisible = !document.hidden;
    syncLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onMotionChange = (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      settled = true;
      velocity = { x: 0, y: 0 };
      spinSpeed = 0;
    }
    syncLoop();
  };
  motionQuery.addEventListener('change', onMotionChange);

  setInteractive(false);
  resize();
  select(initialId, false);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (singleRafId) cancelAnimationFrame(singleRafId);
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('keydown', onWindowKeyDown);
    motionQuery.removeEventListener('change', onMotionChange);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    if (backend) backend.destroy();
    container.replaceChildren();
    container.classList.remove('is-interactive', 'is-dragging', 'is-compact');
    delete container.dataset.interactive;
  }

  return {
    select: (id) => select(id, true),
    setInteractive,
    destroy,
  };
}
