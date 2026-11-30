// 入口ページ冒頭の映像。夜の地球（NASA Black Marble）の上を、サンフランシスコを発った10本の光が
// 西へ渡り、日本の10大学の座標へ着弾する。最後に横浜国立大学へ届いて、東から朝が来る。
// WebGL2 の1枚のキャンバスで描く。地球は画面全体の光線追跡、光の筋と海岸線は同じカメラで重ねる。
import { JAPAN_COAST } from "./japan.js";
import { mountCity } from "./city.js";

const DEG = Math.PI / 180;
// 全体の尺（秒）。u は時間に比例して進む（u = 秒 / TOTAL）。
export const TOTAL = 18.5;
// 文章の3幕の区切り。[開始秒, 終了秒, 開始u, 終了u]。assets/site.js の ACTS と同じ値にする。
export const TIMELINE = [
  [0, 6.2, 0, 6.2 / TOTAL],
  [6.2, 12.5, 6.2 / TOTAL, 12.5 / TOTAL],
  [12.5, TOTAL, 12.5 / TOTAL, 1],
];
// 場面の割り振り。秒 → 地上の場面（city.js）の進み具合、地球の場面の進み具合、地上の場面の濃さ。
//   0〜6.2秒   本社の屋上から10本が上がり、雲の中で曲がって水平になり、旅客機を追い抜く（地上の場面。1つの連続した場面）
//   6.2〜12.5秒 太平洋を渡り、国内の9大学へ着弾（地球の場面）
//   12.5秒〜    海とかもめ → 横浜の街並みを越えて横浜国立大学へ着弾、夜明け（地上の場面）
const CITY_U = [[0, 0], [6.2, 0.585], [12.4, 0.585], [12.45, 0.615], [14.4, 0.8], [TOTAL, 1]];
// 地球の場面は鍵の間をなめらかにつなぐ（折れ線でつなぐと、鍵のところで光とカメラの速さが急に変わる）
const GLOBE_U = [[6.0, 0.14], [9.0, 0.56], [12.2, 0.8], [13.0, 0.85]];
const CITY_ALPHA = [[0, 1], [6.0, 1], [6.6, 0], [12.4, 0], [13.0, 1]];
// 鍵を単調な3次曲線でつなぐ（Fritsch–Carlson）。速さが連続し、行き過ぎて戻ることがない
function alongSmooth(keys, x) {
  const n = keys.length;
  if (x <= keys[0][0]) return keys[0][1];
  if (x >= keys[n - 1][0]) return keys[n - 1][1];
  const slope = (i) => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
  const tangent = (i) => {
    if (i === 0) return slope(0);
    if (i === n - 1) return slope(n - 2);
    const a = slope(i - 1);
    const b = slope(i);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  let i = 0;
  while (x > keys[i + 1][0]) i++;
  const h = keys[i + 1][0] - keys[i][0];
  const t = (x - keys[i][0]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * tangent(i) + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * tangent(i + 1);
}
function along(keys, x) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  }
  return keys[keys.length - 1][1];
}
// 地球の場面の進み具合を秒に直す（着弾からの経過時間に使う）
function secondsAt(g) {
  for (let i = 1; i < GLOBE_U.length; i++) {
    const [t0, g0] = GLOBE_U[i - 1];
    const [t1, g1] = GLOBE_U[i];
    if (g <= g1 || i === GLOBE_U.length - 1) return t0 + ((g - g0) / (g1 - g0)) * (t1 - t0);
  }
  return 0;
}

// 着弾する大学（緯度・経度・着弾時の地球の場面の進み具合・名前を置く位置）。
// 北から南へ順に着く。横浜国立大学の1本は地球の場面では着かず、地上の場面で着弾する。
const SF = [37.775, -122.419];
const CAMPUSES = [
  { ja: "北海道大学", en: "Hokkaido Univ.", at: [43.073, 141.34], hit: 0.6, label: [30, -34] },
  { ja: "東京大学", en: "Univ. of Tokyo", at: [35.713, 139.762], hit: 0.655, label: [-150, -170] },
  { ja: "早稲田大学", en: "Waseda Univ.", at: [35.709, 139.719], hit: 0.675, label: [-150, -148] },
  { ja: "上智大学", en: "Sophia Univ.", at: [35.684, 139.732], hit: 0.69, label: [-150, -126] },
  { ja: "慶應義塾大学", en: "Keio Univ.", at: [35.648, 139.743], hit: 0.705, label: [-150, -104] },
  { ja: "東京科学大学", en: "Science Tokyo", at: [35.605, 139.683], hit: 0.72, label: [-150, -82] },
  { ja: "横浜国立大学", en: "Yokohama National Univ.", at: [35.473, 139.59], hit: 0.9, main: true },
  { ja: "名古屋大学", en: "Nagoya Univ.", at: [35.155, 136.966], hit: 0.745, label: [10, 70] },
  { ja: "京都大学", en: "Kyoto Univ.", at: [35.026, 135.781], hit: 0.77, label: [-130, -56] },
  { ja: "大阪大学", en: "Osaka Univ.", at: [34.822, 135.524], hit: 0.795, label: [-90, 78] },
];
const LAUNCH = 0.03;
const N = CAMPUSES.length;
const SEGMENTS = 180;

// カメラの鍵。注視点は地表の点、dist は注視点からの距離（地球半径が1）、
// elev は見下ろす角度、azim はカメラが注視点から見てどの方角にいるか（北から時計回り）。
// 180 なら南から北を見るので、東が右・西が左になり、光は右から左へ進む。
// 最後は横浜国立大学の南西の低い空へ降り、地表すれすれから北東（東京の方角）を見る。
const CAM_DIST = [[0, 0.3], [0.12, 0.72], [0.32, 1.45], [0.56, 0.74], [0.76, 0.5], [0.885, 0.0052], [1, 0.0042]].map(([u, d]) => [u, Math.log(d)]);
const CAM_ELEV = [[0, 34], [0.3, 58], [0.6, 46], [0.76, 41], [0.885, 7.5], [1, 6.5]];
const CAM_AZIM = [[0, 182], [0.4, 180], [0.7, 152], [0.76, 152], [0.885, 238], [1, 234]];
const FOCUS_START = [36.5, -125.5];
const FOCUS_JAPAN = [37.6, 139.2];
const FOCUS_KANTO = [35.473, 139.59];

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// +Y が北極、経度0が +X、東経90度が -Z。
function sphere([lat, lon]) {
  const a = lat * DEG;
  const o = lon * DEG;
  return [Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)];
}
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
function slerp(a, b, t) {
  const w = Math.acos(clamp(dot(a, b), -1, 1));
  if (w < 1e-5) return a;
  const s = Math.sin(w);
  return add(scale(a, Math.sin((1 - t) * w) / s), b, Math.sin(t * w) / s);
}

// 鍵のあいだを、速度がつながる曲線（Catmull-Rom）で補間する。
function keyed(keys, u) {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
  const [u1, v1] = keys[i];
  const [u2, v2] = keys[i + 1];
  const [u0, v0] = keys[i - 1] || [u1 - (u2 - u1), v1];
  const [u3, v3] = keys[i + 2] || [u2 + (u2 - u1), v2];
  const t = clamp((u - u1) / (u2 - u1));
  const m1 = ((v2 - v0) / (u2 - u0)) * (u2 - u1);
  const m2 = ((v3 - v1) / (u3 - u1)) * (u2 - u1);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * v2 + (t3 - t2) * m2;
}

// 光の道筋。サンフランシスコから同時に出て、太平洋の上で南北に開き、それぞれの大学へまっすぐ降りる。
// 開き方は、北太平洋に南北へ並べた制御点で決める（北の大学ほど北寄りを通る）。
function buildPaths() {
  const origin = sphere(SF);
  return CAMPUSES.map((c, i) => {
    const target = sphere(c.at);
    const control = sphere([61 - (33 * i) / (N - 1), -172]);
    const points = [];
    for (let k = 0; k <= SEGMENTS; k++) {
      const t = k / SEGMENTS;
      const a = (1 - t) * (1 - t);
      const b = 2 * t * (1 - t);
      const ground = norm(add(add(scale(origin, a), control, b), target, t * t));
      // 終わりは一定の角度でまっすぐ降りる
      const height = 0.075 * Math.sin(Math.PI * t);
      points.push(scale(ground, 1 + height));
    }
    return { target, points };
  });
}

// ---------------------------------------------------------------------------
// シェーダー
// ---------------------------------------------------------------------------

const CAMERA_GLSL = `
uniform vec3 uCam, uFwd, uRight, uUp;
uniform vec2 uLens;   // 視野の正接（横, 縦）
uniform vec2 uShift;  // 注視点を画面のどこへ置くか（-1..1）
vec4 project(vec3 p) {
  vec3 v = p - uCam;
  float z = dot(v, uFwd);
  return vec4(dot(v, uRight) / uLens.x + uShift.x * z, dot(v, uUp) / uLens.y + uShift.y * z, 0.0, z);
}
// カメラから p までのあいだに地球があれば 0
float visible(vec3 p) {
  vec3 d = p - uCam;
  float len = length(d);
  d /= len;
  float b = dot(uCam, d);
  float h = b * b - (dot(uCam, uCam) - 1.0);
  if (h < 0.0) return 1.0;
  float t = -b - sqrt(h);
  return (t > 0.0 && t < len - 0.004) ? 0.0 : 1.0;
}`;

const GLOBE_VS = `#version 300 es
in vec2 aPos;
out vec2 vNdc;
void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const GLOBE_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 outColor;
uniform vec3 uCam, uFwd, uRight, uUp;
uniform vec2 uLens, uShift;
uniform sampler2D uTex;
uniform float uTexReady, uDawn, uLaunch, uAwake;
uniform vec3 uSun, uOrigin;
uniform vec4 uHit[${N}];   // 着弾点と、着弾からの秒数（負なら未着弾）
uniform float uGain[${N}];

const float PI = 3.14159265;
const vec3 AMBER = vec3(1.0, 0.60, 0.24);
const vec3 COPPER = vec3(0.83, 0.25, 0.10);
const vec3 PLAT = vec3(1.0, 0.97, 0.91);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

// 街の灯りの粒。近づくと点に分かれ、遠くでは平均の明るさに溶ける
float dots(vec2 uv, float s) {
  vec2 g = uv * vec2(s, s * 0.5);
  float fw = max(fwidth(g.x), fwidth(g.y));
  vec2 c = floor(g);
  vec2 f = fract(g) - 0.5 - (vec2(hash(c + 3.1), hash(c + 7.7)) - 0.5) * 0.6;
  float d = smoothstep(0.2, 0.0, length(f)) * step(0.4, hash(c));
  // 粒が大きく見えすぎる距離では、また平均の明るさへ戻す
  return mix(0.3, d * 2.6, smoothstep(1.3, 0.35, fw) * smoothstep(0.02, 0.07, fw));
}

vec3 stars(vec3 d) {
  vec3 g = d * 190.0;
  vec3 cell = floor(g);
  float h = hash3(cell);
  if (h < 0.975) return vec3(0.0);
  vec3 f = fract(g) - 0.5 - (vec3(hash3(cell + 1.7), hash3(cell + 4.1), hash3(cell + 9.3)) - 0.5) * 0.6;
  float s = smoothstep(0.16, 0.0, length(f)) * (h - 0.975) * 40.0;
  return mix(vec3(0.75, 0.84, 1.0), vec3(1.0, 0.9, 0.78), hash3(cell + 2.2)) * s * 0.9;
}

void main() {
  vec2 q = vNdc - uShift;
  vec3 d = normalize(uFwd + uRight * q.x * uLens.x + uUp * q.y * uLens.y);
  float b = dot(uCam, d);
  float c = dot(uCam, uCam) - 1.0;
  float h = b * b - c;
  // 光線が地球の中心からどれだけ離れて通るか（1 が地表）
  float miss = sqrt(max(c - b * b + 1.0, 0.0));
  vec3 col = vec3(0.0);
  // カメラが地表に近いほど 1。地上目線では地面を暗く保ち、空を水平線から上へ薄れさせる
  float low = 1.0 - smoothstep(0.0, 0.04, length(uCam) - 1.0);

  if (h > 0.0 && b < 0.0) {
    vec3 p = uCam + d * (-b - sqrt(h));
    float lon = atan(-p.z, p.x);
    float lat = asin(clamp(p.y, -1.0, 1.0));
    vec2 uv = vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);
    vec3 tex = texture(uTex, uv).rgb * uTexReady;

    // 街の灯り（暖色の明るい画素）と、海と陸の暗い地色に分ける
    float lum = dot(tex, vec3(0.5, 0.4, 0.1));
    float lights = pow(smoothstep(0.24, 0.95, lum), 1.5);
    vec3 ground = tex * vec3(0.30, 0.42, 0.72) * (1.0 - lights) * 0.55 * (1.0 - 0.6 * low);
    // 粗い画像を寄って見たときに、灯りを細かい粒に割る
    float grain = (dots(uv, 32768.0) + dots(uv, 262144.0) + dots(uv, 1572864.0)) * 1.1;

    // 灯りは暗く始まり、光が着いた場所から広がって明るくなる
    float wake = uAwake;
    vec3 rings = vec3(0.0);
    for (int i = 0; i < ${N}; i++) {
      float age = uHit[i].w;
      if (age < 0.0) continue;
      float ang = acos(clamp(dot(p, uHit[i].xyz), -1.0, 1.0));
      float g = uGain[i];
      wake = max(wake, smoothstep(0.02, -0.05, ang - age * 0.11 * g) * smoothstep(0.0, 0.5, age));
      float radius = 0.004 + 0.034 * g * pow(age, 0.62);
      float width = 0.0007 + 0.0005 * g * age;
      float ring = exp(-pow((ang - radius) / width, 2.0)) * exp(-age * 1.1 / sqrt(g)) * (1.0 - uDawn * 0.85);
      float flash = exp(-ang * ang / (0.00003 * g)) * exp(-age * 1.6);
      rings += mix(AMBER, PLAT, 0.35) * ring * (0.7 + 0.3 * g) + PLAT * flash * 1.6;
      if (g > 1.5) {
        float second = exp(-pow((ang - radius * 0.56) / (width * 0.7), 2.0)) * exp(-age * 1.0);
        rings += AMBER * second * 0.8;
      }
    }
    float launch = exp(-pow(acos(clamp(dot(p, uOrigin), -1.0, 1.0)) / 0.09, 2.0)) * uLaunch;
    wake = max(wake, launch);
    vec3 city = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.86, 0.66), lights * 0.7) * lights * grain;
    col = ground * mix(0.7, 1.0, wake) + city * mix(0.16, 1.15, wake) * mix(1.0, 0.2, low) + rings * mix(1.0, 0.45, low);

    // 朝。太陽は東にあり、明るい側が右から左へ進んでくる
    float sun = dot(p, uSun);
    float day = smoothstep(-0.06, 0.2, sun) * uDawn;
    float edge = exp(-pow((sun + 0.02) / 0.06, 2.0)) * uDawn;
    vec3 sea = vec3(0.03, 0.09, 0.22) + tex * vec3(0.4, 0.6, 1.0);
    col = mix(col, sea + city * 0.6, day * mix(0.55, 0.3, low));
    col += (COPPER * 0.4 + AMBER * 0.5) * edge * 0.22;

    // 大気。縁へ向かうほど青く霞む
    float rim = pow(1.0 - clamp(dot(p, -d), 0.0, 1.0), 3.2);
    vec3 air = mix(vec3(0.16, 0.34, 0.85), vec3(1.0, 0.62, 0.36), uDawn * smoothstep(-0.3, 0.5, sun));
    // 地上目線では、霞は水平線の近くだけに残す
    rim *= mix(1.0, pow(rim, 3.0) * 0.9, low);
    col += air * rim * (0.55 + 0.7 * uDawn * smoothstep(-0.3, 0.5, sun));
  } else {
    col = stars(d) * (1.0 - uDawn * 0.7);
    float halo = exp(-(miss - 1.0) * 46.0) * step(b, 0.0);
    float sunSide = smoothstep(-0.4, 0.6, dot(normalize(uCam + d * (-b)), uSun));
    // 地表近くでは、水平線から上へ薄れる空にする。朝は太陽の方角が明るむ
    float up = max(dot(d, normalize(uCam)), 0.0);
    halo = mix(halo, exp(-up * 7.0) * 0.75, low);
    float toSun = max(dot(d, uSun), 0.0);
    sunSide = mix(sunSide, pow(toSun, 3.0), low);
    col += vec3(1.0, 0.72, 0.42) * (pow(toSun, 60.0) * 0.9 + pow(toSun, 900.0) * 3.0) * uDawn * low * exp(-up * 5.0);
    vec3 air = mix(vec3(0.14, 0.32, 0.9), vec3(1.0, 0.64, 0.38), uDawn * sunSide);
    col += air * halo * (0.5 + 1.2 * uDawn * sunSide);
  }

  col = 1.0 - exp(-col * 1.25);
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(max(col, vec3(0.016, 0.020, 0.031)), 1.0);
}`;

const RIBBON_VS = `#version 300 es
in vec3 aPos;
in vec3 aNext;
in float aSide;
in float aT;
${CAMERA_GLSL}
uniform float uWidth;
uniform vec2 uPixel;
out float vT;
out float vSide;
out float vVisible;
void main() {
  vec4 a = project(aPos);
  vec4 b = project(aNext);
  vec2 dir = b.xy / max(b.w, 1e-4) - a.xy / max(a.w, 1e-4);
  dir = normalize(dir / uPixel + vec2(1e-6, 0.0));
  vec2 offset = vec2(-dir.y, dir.x) * aSide * uWidth * uPixel;
  gl_Position = vec4(a.xy + offset * a.w, 0.0, a.w);
  vT = aT;
  vSide = aSide;
  vVisible = visible(aPos);
}`;

const RIBBON_FS = `#version 300 es
precision highp float;
in float vT;
in float vSide;
in float vVisible;
out vec4 outColor;
uniform float uHead, uTrail, uRest, uPillar, uAlpha;
uniform vec3 uColor;
void main() {
  float a;
  if (uPillar > 0.5) {
    a = pow(1.0 - vT, 2.2);
  } else {
    if (vT > uHead) discard;
    float behind = uHead - vT;
    a = uRest + (1.0 - uRest) * exp(-behind / uTrail);
    a *= smoothstep(0.0, 0.02, vT);
  }
  float edge = 1.0 - vSide * vSide;
  outColor = vec4(uColor * a * edge * edge * uAlpha * vVisible, 0.0);
}`;

const LINE_VS = `#version 300 es
in vec3 aPos;
${CAMERA_GLSL}
out float vVisible;
out vec3 vPos;
void main() {
  gl_Position = project(aPos);
  vVisible = visible(aPos * 1.004);
  vPos = aPos;
}`;

const LINE_FS = `#version 300 es
precision highp float;
in float vVisible;
in vec3 vPos;
out vec4 outColor;
uniform float uAlpha;
uniform vec3 uColor;
void main() { outColor = vec4(uColor * uAlpha * vVisible, 0.0); }`;

const SPRITE_VS = `#version 300 es
in vec3 aCenter;
in vec2 aCorner;
in float aSize;
in vec4 aColor;
${CAMERA_GLSL}
uniform vec2 uPixel;
out vec2 vCorner;
out vec4 vColor;
void main() {
  vec4 c = project(aCenter);
  gl_Position = vec4(c.xy + aCorner * aSize * uPixel * c.w, 0.0, c.w);
  vCorner = aCorner;
  vColor = aColor * visible(aCenter);
}`;

const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vCorner;
in vec4 vColor;
out vec4 outColor;
void main() {
  float r = length(vCorner);
  float core = exp(-r * r * 26.0);
  float glow = pow(max(1.0 - r, 0.0), 3.0) * 0.35;
  // 横に伸びるレンズの筋
  float streak = exp(-abs(vCorner.y) * 60.0) * pow(max(1.0 - abs(vCorner.x), 0.0), 3.0) * 0.5 * vColor.a;
  outColor = vec4(vColor.rgb * (core + glow + streak), 0.0);
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const uniforms = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, "");
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { p, u: uniforms };
}

function vertexArray(gl, prog, data, layout, usage = gl.STATIC_DRAW) {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  const stride = layout.reduce((n, [, size]) => n + size, 0) * 4;
  let offset = 0;
  for (const [name, size] of layout) {
    const loc = gl.getAttribLocation(prog.p, name);
    if (loc >= 0) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    }
    offset += size * 4;
  }
  gl.bindVertexArray(null);
  return { vao, buffer, stride: stride / 4 };
}

// 点の列を、太さを持つ帯の頂点列（三角形の帯）にする。
function ribbonData(points) {
  const out = [];
  const last = points.length - 1;
  for (let k = 0; k <= last; k++) {
    const p = points[k];
    const q = k < last ? points[k + 1] : add(p, add(p, points[k - 1], -1));
    for (const side of [-1, 1]) out.push(p[0], p[1], p[2], q[0], q[1], q[2], side, k / last);
  }
  return new Float32Array(out);
}

// ---------------------------------------------------------------------------
// 取り付け
// ---------------------------------------------------------------------------

function mountGlobe(container, options = {}) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
  canvas.setAttribute("aria-hidden", "true");
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  container.appendChild(canvas);

  const labels = document.createElement("canvas");
  labels.style.cssText = canvas.style.cssText;
  container.appendChild(labels);
  const pen = labels.getContext("2d");
  const english = String(options.lang || "ja").startsWith("en");

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const state = { u: 1, dawn: 0, paused: Boolean(options.paused), hidden: false, destroyed: false, onScreen: true, frame: 0 };
  // 夜の地球の画像が届いた（または描けないと分かった）ら解決する
  let markReady;
  const ready = new Promise((done) => (markReady = done));
  const handle = {
    ready,
    setJourney(u) { state.u = clamp(Number(u) || 0); request(); },
    setDawn(p) { state.dawn = clamp(Number(p) || 0); request(); },
    setPaused(paused) { state.paused = Boolean(paused); request(); },
    // 地上の場面が全面を覆っているあいだは描かない
    setHidden(hidden) {
      if (state.hidden === hidden) return;
      state.hidden = hidden;
      canvas.style.visibility = labels.style.visibility = hidden ? "hidden" : "visible";
      request();
    },
    isPaused: () => state.paused,
    destroy,
  };

  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) {
    canvas.style.background = "#040508";
    markReady();
    return handle;
  }

  const globe = program(gl, GLOBE_VS, GLOBE_FS);
  const ribbon = program(gl, RIBBON_VS, RIBBON_FS);
  const line = program(gl, LINE_VS, LINE_FS);
  const sprite = program(gl, SPRITE_VS, SPRITE_FS);

  const quad = vertexArray(gl, globe, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [["aPos", 2]]);
  const ribbonLayout = [["aPos", 3], ["aNext", 3], ["aSide", 1], ["aT", 1]];
  const paths = buildPaths();
  const beams = paths.map((path) => vertexArray(gl, ribbon, ribbonData(path.points), ribbonLayout));
  const pillars = paths.map((path, i) => {
    const top = scale(path.target, CAMPUSES[i].main ? 1.07 : 1.035);
    return vertexArray(gl, ribbon, ribbonData([path.target, slerp(path.target, top, 0.5).map((v, k) => (path.target[k] + top[k]) / 2), top]), ribbonLayout);
  });

  const coastPoints = [];
  for (const ring of JAPAN_COAST) {
    for (let k = 0; k < ring.length; k += 2) {
      const a = sphere([ring[k + 1] / 1000, ring[k] / 1000]);
      const n = (k + 2) % ring.length;
      const b = sphere([ring[n + 1] / 1000, ring[n] / 1000]);
      coastPoints.push(...a, ...b);
    }
  }
  const coast = vertexArray(gl, line, new Float32Array(coastPoints), [["aPos", 3]]);
  const coastCount = coastPoints.length / 3;

  const SPRITES = N * 2 + 1;
  const spriteData = new Float32Array(SPRITES * 6 * 10);
  const sprites = vertexArray(gl, sprite, spriteData, [["aCenter", 3], ["aCorner", 2], ["aSize", 1], ["aColor", 4]], gl.DYNAMIC_DRAW);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  let textureReady = 0;
  const image = new Image();
  image.decoding = "async";
  image.onload = () => {
    if (state.destroyed) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textureReady = 1;
    request();
    markReady();
  };
  image.onerror = markReady;
  image.src = options.textureUrl || new URL("../assets/media/earth-blackmarble.jpg", import.meta.url).href;

  const origin = sphere(SF);
  const focusStart = sphere(FOCUS_START);
  const focusJapan = sphere(FOCUS_JAPAN);
  const focusKanto = sphere(FOCUS_KANTO);
  // 太陽が昇る方角（横浜から見て東北東の水平線）
  const sunNorth = norm(add([0, 1, 0], focusKanto, -focusKanto[1]));
  const sunGround = add(scale(sunNorth, Math.cos(70 * DEG)), cross(sunNorth, focusKanto), Math.sin(70 * DEG));
  let width = 0;
  let height = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (w === width && h === height) return;
    width = canvas.width = labels.width = w;
    height = canvas.height = labels.height = h;
    gl.viewport(0, 0, w, h);
  }

  function camera(u) {
    const cross1 = smooth(0, 0.6, u);
    const closeIn = smooth(0.7, 0.87, u);
    const focus = norm(slerp(slerp(focusStart, focusJapan, cross1), focusKanto, closeIn));
    const north = norm(add([0, 1, 0], focus, -focus[1]));
    const east = cross(north, focus);
    const az = keyed(CAM_AZIM, u) * DEG;
    const el = Math.max(4, keyed(CAM_ELEV, u)) * DEG;
    const dist = Math.exp(keyed(CAM_DIST, u));
    const groundDir = add(scale(north, Math.cos(az)), east, Math.sin(az));
    const pos = add(focus, add(scale(groundDir, Math.cos(el)), focus, Math.sin(el)), dist);
    const fwd = norm(add(focus, pos, -1));
    const right = norm(cross(fwd, focus));
    const up = cross(right, fwd);
    const aspect = width / height;
    // 短い辺の視野を40度に保つ。横長では主役を右へ寄せ、縦長では画面の中央より少し上に置く
    const tanShort = Math.tan(20 * DEG);
    const lens = aspect >= 1 ? [tanShort * aspect, tanShort] : [tanShort, tanShort / aspect];
    const low = smooth(0.78, 0.89, u);
    const shift = aspect >= 1
      ? [mix(mix(0.1, 0.26, smooth(0.4, 0.76, u)), 0.16, low), mix(0.04, -0.34, low)]
      : [0, mix(mix(0.05, 0.1, smooth(0.4, 0.76, u)), 0.06, low)];
    return { pos, fwd, right, up, lens, shift };
  }

  function setCamera(prog, cam) {
    gl.uniform3fv(prog.u.uCam, cam.pos);
    gl.uniform3fv(prog.u.uFwd, cam.fwd);
    gl.uniform3fv(prog.u.uRight, cam.right);
    gl.uniform3fv(prog.u.uUp, cam.up);
    gl.uniform2fv(prog.u.uLens, cam.lens);
    gl.uniform2fv(prog.u.uShift, cam.shift);
  }

  // 光の先頭がどこまで進んだか（0..1）。全部が同時に出て、大学ごとの着弾時刻に着く。
  function headOf(i, u) {
    const s = clamp((u - LAUNCH) / (CAMPUSES[i].hit - LAUNCH));
    return mix(s, s * s * (3 - 2 * s), 0.55);
  }

  let spriteCount = 0;
  function pushSprite(center, size, color) {
    const corners = [-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1];
    for (let k = 0; k < 6; k++) {
      spriteData.set([center[0], center[1], center[2], corners[k * 2], corners[k * 2 + 1], size, ...color], (spriteCount * 6 + k) * 10);
    }
    spriteCount++;
  }

  function draw(now) {
    resize();
    const u = state.u;
    const dawn = state.dawn;
    const cam = camera(u);
    const pixel = [2 / width, 2 / height];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const time = now / 1000;

    // 地球
    gl.disable(gl.BLEND);
    gl.useProgram(globe.p);
    setCamera(globe, cam);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(globe.u.uTex, 0);
    gl.uniform1f(globe.u.uTexReady, textureReady);
    gl.uniform1f(globe.u.uDawn, dawn);
    gl.uniform1f(globe.u.uLaunch, 1 - smooth(0.1, 0.35, u));
    gl.uniform1f(globe.u.uAwake, 0);
    gl.uniform3fv(globe.u.uOrigin, origin);
    // 太陽は横浜の東の水平線の下から上がる
    const sunElev = mix(-9, 1.2, dawn) * DEG;
    const sun = norm(add(scale(sunGround, Math.cos(sunElev)), focusKanto, Math.sin(sunElev)));
    gl.uniform3fv(globe.u.uSun, sun);
    const hits = new Float32Array(N * 4);
    const gains = new Float32Array(N);
    paths.forEach((path, i) => {
      const age = secondsAt(u) - secondsAt(CAMPUSES[i].hit);
      hits.set([...path.target, u >= CAMPUSES[i].hit ? age : -1], i * 4);
      gains[i] = CAMPUSES[i].main ? 2.6 : 1;
    });
    gl.uniform4fv(globe.u.uHit, hits);
    gl.uniform1fv(globe.u.uGain, gains);
    gl.bindVertexArray(quad.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // 日本の海岸線。近づくにつれて現れ、朝になると薄れる
    const coastAlpha = smooth(0.42, 0.62, u) * mix(0.42, 0.62, smooth(0.8, 1, u)) * (1 - dawn * 0.35);
    if (coastAlpha > 0.001) {
      gl.useProgram(line.p);
      setCamera(line, cam);
      gl.uniform1f(line.u.uAlpha, coastAlpha);
      gl.uniform3f(line.u.uColor, 1.0, 0.93, 0.82);
      gl.bindVertexArray(coast.vao);
      gl.drawArrays(gl.LINES, 0, coastCount);
    }

    // 光の筋と、着弾点から立つ柱
    gl.useProgram(ribbon.p);
    setCamera(ribbon, cam);
    gl.uniform2fv(ribbon.u.uPixel, pixel);
    spriteCount = 0;
    const zoom = mix(1, 1.6, smooth(0.78, 0.89, u));
    paths.forEach((path, i) => {
      const main = CAMPUSES[i].main;
      const head = headOf(i, u);
      const landed = u >= CAMPUSES[i].hit;
      const age = secondsAt(u) - secondsAt(CAMPUSES[i].hit);
      // 地上目線では、着いたあとの筋を空に残さない
      const lowView = smooth(0.8, 0.88, u);
      const fade = landed ? mix(0.16 * (1 - lowView), 1, Math.exp(-age * 1.2)) : 1;
      if (u > LAUNCH) {
        gl.bindVertexArray(beams[i].vao);
        gl.uniform1f(ribbon.u.uPillar, 0);
        gl.uniform1f(ribbon.u.uHead, head);
        for (const [w, color, alpha, trail, rest] of [
          [main ? 13 : 8, [0.83, 0.25, 0.1], 0.16, 0.2, 0.3],
          [main ? 5 : 3.2, [1.0, 0.6, 0.24], 0.5, 0.13, 0.22],
          [main ? 1.9 : 1.2, [1.0, 0.97, 0.91], 1.0, 0.09, 0.2],
        ]) {
          gl.uniform1f(ribbon.u.uWidth, w * dpr);
          gl.uniform3fv(ribbon.u.uColor, color);
          gl.uniform1f(ribbon.u.uAlpha, alpha * fade * (main ? 1.25 : 1));
          gl.uniform1f(ribbon.u.uTrail, trail * mix(1, 0.3, lowView));
          gl.uniform1f(ribbon.u.uRest, rest * (1 - lowView));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
        }
      }
      if (landed) {
        const rise = smooth(0, 0.5, age);
        const pulse = 0.85 + 0.15 * Math.sin(time * 1.3 + i * 1.7);
        gl.bindVertexArray(pillars[i].vao);
        gl.uniform1f(ribbon.u.uPillar, 1);
        for (const [w, color, alpha] of [[main ? 7 : 4, [1.0, 0.6, 0.24], 0.4], [main ? 2 : 1.2, [1.0, 0.97, 0.91], 0.95]]) {
          gl.uniform1f(ribbon.u.uWidth, w * dpr * zoom);
          gl.uniform3fv(ribbon.u.uColor, color);
          gl.uniform1f(ribbon.u.uAlpha, alpha * rise * pulse);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 6);
        }
        const flash = Math.exp(-age * 2.2);
        pushSprite(path.target, (main ? 26 : 13) * dpr * zoom * (1 + flash * (main ? 5 : 2.4)), [1.0, 0.86, 0.66, main ? 1 : 0.4].map((v, k) => (k < 3 ? v * (0.75 * pulse + flash * 1.6) : v)));
      } else if (u > LAUNCH) {
        // 先頭の光点は、折れ線の頂点へ丸めずに頂点の間を補間する（丸めると近くで見たときに刻んで進む）
        const f = Math.min(SEGMENTS - 1e-4, head * SEGMENTS);
        const k = Math.floor(f);
        const p0 = path.points[k];
        const p1 = path.points[k + 1];
        pushSprite(p0.map((v, n) => mix(v, p1[n], f - k)), (main ? 30 : 17) * dpr, [1.0, 0.9, 0.74, main ? 1 : 0.6]);
      }
    });
    // 発進の光
    const ignite = Math.exp(-Math.pow((u - LAUNCH) / 0.035, 2));
    if (ignite > 0.01) pushSprite(origin, 150 * dpr * ignite, [1.0, 0.82, 0.6, 1].map((v, k) => (k < 3 ? v * ignite * 1.4 : v)));

    gl.useProgram(sprite.p);
    setCamera(sprite, cam);
    gl.uniform2fv(sprite.u.uPixel, pixel);
    gl.bindVertexArray(sprites.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, sprites.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, spriteData.subarray(0, spriteCount * 60));
    gl.drawArrays(gl.TRIANGLES, 0, spriteCount * 6);
    gl.bindVertexArray(null);
    drawLabels(cam, u, dpr);
  }

  // 着弾した大学の名前。着弾点から細い線を引き出して、その先に置く
  function drawLabels(cam, u, dpr) {
    pen.clearRect(0, 0, width, height);
    const leave = 1 - smooth(0.79, 0.83, u);
    if (leave <= 0) return;
    // 文字の大きさと引き出し線の長さの倍率。幅の狭い画面でも読める大きさ（約10px）を下限にする
    const k = clamp(Math.min(width, height * 1.4) / dpr / 900, 0.74, 1.15) * dpr;
    pen.font = `600 ${Math.round(14 * k)}px "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Helvetica Neue", Arial, sans-serif`;
    pen.textBaseline = "middle";
    paths.forEach((path, i) => {
      const campus = CAMPUSES[i];
      if (!campus.label || u < campus.hit) return;
      const age = secondsAt(u) - secondsAt(campus.hit);
      const alpha = smooth(0.05, 0.45, age) * leave;
      const v = add(path.target, cam.pos, -1);
      const z = dot(v, cam.fwd);
      const x = ((dot(v, cam.right) / cam.lens[0] / z + cam.shift[0]) * 0.5 + 0.5) * width;
      const y = (0.5 - (dot(v, cam.up) / cam.lens[1] / z + cam.shift[1]) * 0.5) * height;
      const text = english ? campus.en : campus.ja;
      const w = pen.measureText(text).width;
      // 名前が画面の端に触れないよう、線の先を内側へ寄せる（文字は線の先から 6k 離して置く）
      const lx = clamp(x + campus.label[0] * k, 16 * k + (campus.label[0] < 0 ? w : 0), width - 16 * k - (campus.label[0] < 0 ? 0 : w));
      const ly = y + campus.label[1] * k;
      pen.globalAlpha = alpha;
      pen.strokeStyle = "rgba(255,247,232,0.55)";
      pen.lineWidth = 0.75 * dpr;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(lx, ly);
      pen.stroke();
      pen.textAlign = campus.label[0] < 0 ? "right" : "left";
      pen.shadowColor = "rgba(4,5,8,0.9)";
      pen.shadowBlur = 6 * dpr;
      pen.fillStyle = "#fff7e8";
      pen.fillText(text, lx + (campus.label[0] < 0 ? -6 : 6) * k, ly);
      pen.shadowBlur = 0;
    });
    pen.globalAlpha = 1;
  }

  // 止まっているあいだは、状態が変わったときに1枚だけ描く。動いているあいだは毎フレーム描く。
  function running() {
    return !state.paused && !state.hidden && !still.matches && state.onScreen && !document.hidden && !state.destroyed;
  }
  function loop(now) {
    state.frame = 0;
    if (state.destroyed) return;
    if (!state.hidden) draw(now);
    if (running()) state.frame = requestAnimationFrame(loop);
  }
  function request() {
    if (!state.frame && !state.destroyed) state.frame = requestAnimationFrame(loop);
  }

  const observer = new IntersectionObserver(([entry]) => {
    state.onScreen = entry.isIntersecting;
    request();
  });
  observer.observe(container);
  const resizer = new ResizeObserver(request);
  resizer.observe(container);
  document.addEventListener("visibilitychange", request);
  still.addEventListener("change", request);

  function destroy() {
    state.destroyed = true;
    cancelAnimationFrame(state.frame);
    observer.disconnect();
    resizer.disconnect();
    document.removeEventListener("visibilitychange", request);
    still.removeEventListener("change", request);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
    labels.remove();
  }

  request();
  return handle;
}

// ---------------------------------------------------------------------------
// 公開する入口。地上の場面と地球の場面を重ね、時間割に沿って切り替える。
// ---------------------------------------------------------------------------

export function mountHero(container, options = {}) {
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  const layer = () => {
    const el = document.createElement("div");
    el.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none";
    container.appendChild(el);
    return el;
  };
  const globeLayer = layer();
  const cityLayer = layer();
  const english = String(options.lang || "ja").startsWith("en");
  const globe = mountGlobe(globeLayer, options);
  // 光は東から西へ進むので、地上の場面は左右を裏返して右から左へ流す
  const city = mountCity(cityLayer, {
    mirror: true,
    paused: options.paused,
    nodeLabel: options.nodeLabel ?? (english ? "YOKOHAMA NATIONAL UNIVERSITY · TOKIWADAI" : "横浜国立大学 · 常盤台"),
  });
  let paused = Boolean(options.paused);
  let u = 1;

  function apply() {
    const t = u * TOTAL;
    const cityAlpha = along(CITY_ALPHA, t);
    cityLayer.style.opacity = String(cityAlpha);
    city.setJourney(along(CITY_U, t));
    city.setPaused(paused || cityAlpha <= 0);
    globe.setHidden(cityAlpha >= 1);
    globe.setJourney(alongSmooth(GLOBE_U, t));
    globe.setDawn(0);
    globe.setPaused(paused);
  }
  apply();

  return {
    setJourney(next) { u = clamp(Number(next) || 0); apply(); },
    setDawn(p) { city.setDawn(p); },
    setPaused(next) { paused = Boolean(next); apply(); },
    isPaused: () => paused,
    // 両方の場面の画像がそろったら解決する。再生の開始をこれに合わせると、線画の代用が見えない
    ready: Promise.all([globe.ready, city.ready]).then(() => {}),
    // 映像のあとにページが重ねる文字の上端（px。出していないあいだは null）。縦長の最後の場面がこれに合わせる
    setCopyTop(top, instant) { city.setCopyTop(top, instant); },
    destroy() {
      globe.destroy();
      city.destroy();
      globeLayer.remove();
      cityLayer.remove();
    },
  };
}
