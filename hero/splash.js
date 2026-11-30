const SCAN_END = 0.34;
const OPEN_START = 0.64;
const FADE_END = 0.96;

function smoothstep(start, end, time) {
  const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

function easeOutExpo(x) {
  return x >= 1 ? 1 : (1 - 2 ** (-10 * x)) / (1 - 2 ** -10);
}

function glow(ctx, x, y, radiusX, radiusY, stops, top = -1, bottom = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX, radiusY);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [offset, color] of stops) light.addColorStop(offset, color);
  ctx.fillStyle = light;
  ctx.fillRect(-1, top, 2, bottom - top);
  ctx.restore();
}

const COBALT = [[0, "#769dffc4"], [0.12, "#385fdb92"], [0.46, "#2746a83d"], [1, "#1b2d9400"]];
const COPPER = [[0, "#ffab6fc9"], [0.13, "#c16b499a"], [0.48, "#83351f44"], [1, "#62281400"]];
const BLUE_STREAK = [[0, "#a7c2ff9e"], [0.18, "#617bc060"], [1, "#4267d100"]];
const RED_STREAK = [[0, "#ffcb9bad"], [0.23, "#b4553388"], [1, "#7a321b00"]];
const CORONA = [[0, "#fffdf2"], [0.13, "#fff0ceee"], [0.34, "#ffcc826e"], [0.68, "#ef88452c"], [1, "#c7652b00"]];
const DIFFRACTION = [[0, "#fffff8"], [0.24, "#ffeacaaf"], [1, "#ffb96e00"]];

function drawDiamondRing(ctx, x, y, radius, exposure, flash) {
  // The bright bead sits at the tangent between the occulting disc and slit.
  const centerY = y + radius;
  const rim = ctx.createLinearGradient(x, y, x, centerY + radius);
  rim.addColorStop(0, "#fff4d3e8");
  rim.addColorStop(0.34, "#e1a16a88");
  rim.addColorStop(0.74, "#597ccd54");
  rim.addColorStop(1, "#748dca3b");
  ctx.strokeStyle = rim;
  ctx.beginPath();
  ctx.arc(x, centerY, radius, 0, Math.PI * 2);
  ctx.globalAlpha = exposure * 0.36;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.globalAlpha = exposure;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  glow(ctx, x, y, radius * (2 + flash), radius * (1.18 + 0.44 * flash), CORONA);
  glow(ctx, x, y, radius * (4.5 + 1.8 * flash), 1.4 + 0.65 * flash, DIFFRACTION);
  glow(ctx, x, y, 1.2 + flash * 0.7, radius * (1.1 + 0.95 * flash), DIFFRACTION);
  ctx.fillStyle = "#fffff7";
  ctx.beginPath();
  ctx.arc(x, y, 1.15 + flash * 0.80, 0, Math.PI * 2);
  ctx.fill();
}

function drawOptics(ctx, width, height, time) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const scan = easeOutExpo(time / SCAN_END);
  const initialReach = Math.min(cx, 16);
  const reach = initialReach + (cx - initialReach) * scan;
  const sinceOpening = Math.max(0, time - OPEN_START);
  const decay = Math.exp(-10 * sinceOpening) * (1 - smoothstep(OPEN_START + 0.06, FADE_END, time));
  const release = smoothstep(OPEN_START - 0.035, OPEN_START + 0.018, time) * Math.exp(-21 * sinceOpening);
  const ignition = 1 - smoothstep(0.028, 0.24, time);
  const flash = Math.max(ignition, release);
  const power = decay * (0.72 + 0.23 * release);

  const upperHeight = 16 + 14 * scan + 9 * release;
  const lowerHeight = 22 + 20 * scan + 12 * release;
  ctx.globalAlpha = power * 0.70;
  glow(ctx, cx, cy, reach, upperHeight, COBALT, -1, 0);
  glow(ctx, cx, cy, reach, lowerHeight, COPPER, 0, 1);

  ctx.globalAlpha = power * (0.14 + 0.18 * release) * scan;
  glow(ctx, cx + reach * 0.12, cy - 3.0, reach * 0.80, 1.7, BLUE_STREAK);
  glow(ctx, cx - reach * 0.17, cy + 4.5, reach * 0.68, 1.8, RED_STREAK);

  const filament = ctx.createLinearGradient(cx - reach, cy, cx + reach, cy);
  filament.addColorStop(0, "#859ffd00");
  filament.addColorStop(0.10, "#9daff16b");
  filament.addColorStop(0.41, "#eac29cab");
  filament.addColorStop(0.5, "#fff5df");
  filament.addColorStop(0.59, "#eac29cab");
  filament.addColorStop(0.89, "#da8c5a67");
  filament.addColorStop(1, "#bd6d3d00");
  const halfLine = 0.48 + 0.24 * release;
  ctx.globalAlpha = power;
  ctx.fillStyle = filament;
  ctx.fillRect(cx - reach, cy - halfLine, reach * 2, halfLine * 2);

  const ringRadius = Math.max(7.5, Math.min(12, Math.min(width, height) * 0.017 + 2.5));
  const exposure = decay * (0.40 + 0.49 * flash);
  drawDiamondRing(ctx, cx, cy, ringRadius, exposure, flash);
}

export function runSplashOptics(canvas, options = {}) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const duration = Number.isFinite(options.duration) ? options.duration : 1250;
  let ctx = null;
  let frame = null;
  let stopped = false;

  function stop() {
    if (stopped) return;
    stopped = true;
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    if (ctx) {
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  const controls = { skip: stop, destroy: stop };
  if (motion.matches || duration <= 0) {
    stop();
    return controls;
  }
  ctx = canvas.getContext("2d");
  if (!ctx) return controls;

  function render(time) {
    const { width, height } = canvas.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    drawOptics(ctx, width, height, time);
  }

  const start = performance.now();
  function tick(now) {
    frame = null;
    if (stopped) return;
    const time = Math.max(0, (now - start) / duration);
    if (motion.matches || time >= FADE_END) {
      stop();
      return;
    }
    render(time);
    frame = window.requestAnimationFrame(tick);
  }

  render(0);
  frame = window.requestAnimationFrame(tick);
  return controls;
}
