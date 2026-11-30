// Screen-space atmosphere for the sticky crown above the page.
const SPACE = "#040508";
const FADE_START = 0.62;
const FADE_END = 0.98;
const ATMOSPHERE = [
  [0, "#05060A"],
  [0.031, "#26120C"],
  [0.106, "#8F3D18"],
  [0.178, "#D9722E"],
];
const AMBER = "#FFAD63";
const DUSK_AMBER = "#FF9436";
const PLATINUM = "#FFF2DB";
const NOON_PLATINUM = "#F1F6FF";
const CANVAS_STYLE =
  "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block;";

function unit(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

function limbY(u) {
  return 0.56 - 0.055 * Math.sin(Math.PI * u);
}

function channels(hex) {
  return hex.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
}

function shaderRgb(hex) {
  return `(vec3(${channels(hex).map((channel) => channel.toFixed(1)).join(", ")}) / 255.0)`;
}

function mixTint(from, to, t, opacity = 1) {
  const end = channels(to);
  const mixed = channels(from).map((channel, i) => Math.round(channel + (end[i] - channel) * t));
  return `rgba(${mixed.join(", ")}, ${opacity})`;
}

const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(2.0 * corner - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 uRes;
uniform vec2 uSize;
uniform float uProgress;
uniform float uIntensity;
uniform float uTime;

float hash(vec2 p) {
  vec3 k = fract(vec3(p.xyx) * 0.1031);
  k += dot(k, k.yzx + 33.33);
  return fract((k.x + k.y) * k.z);
}

vec3 refraction(float d) {
  vec3 tint = ${shaderRgb(ATMOSPHERE[0][1])};
  ${ATMOSPHERE.slice(1).map(([offset, tint], i) =>
    `tint = mix(tint, ${shaderRgb(tint)}, clamp((d - ${ATMOSPHERE[i][0].toFixed(3)}) / ${(offset - ATMOSPHERE[i][0]).toFixed(3)}, 0.0, 1.0));`
  ).join("\n  ")}
  return tint;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  float limb = 0.56 - 0.055 * sin(3.14159265 * uv.x);
  float d = uv.y - limb;
  float px = d * uSize.y;
  float sunU = mix(0.18, 0.82, uProgress);
  float sunSpan = clamp(uSize.x * 0.14, 38.0, 200.0);
  float x = (uv.x - sunU) * uSize.x / sunSpan;
  float focus = exp(-x * x * 1.65);
  float noon = pow(max(0.0, 1.0 - 2.0 * abs(uProgress - 0.5)), 2.0);
  float dusk = smoothstep(0.55, 1.0, uProgress);
  float shimmer = 1.0 + 0.05 * sin(uTime * 0.72 + x * 3.0);

  vec3 space = ${shaderRgb(SPACE)};
  vec3 sky = space;
  if (d < -0.035) {
    vec2 grid = uv * uSize / 18.0;
    vec2 cell = floor(grid);
    float seed = hash(cell);
    if (seed > 0.57) {
      vec2 center = vec2(hash(cell + 7.1), hash(cell + 21.9)) * 0.72 + 0.14;
      float dist = length(fract(grid) - center) * 18.0;
      float star = (1.0 - smoothstep(0.16, 0.95, dist)) * (0.11 + seed * 0.25);
      sky += vec3(0.70, 0.81, 1.0) * star * (1.0 - smoothstep(-0.10, -0.035, d));
    }
  }

  vec3 c = mix(sky, refraction(d), smoothstep(-0.004, 0.008, d));
  float blue = exp(-abs(px + 2.7) * 0.28) * (1.0 - smoothstep(0.0, 4.0, px));
  c += vec3(0.16, 0.38, 0.92) * blue * (0.24 + noon * 0.24 + focus * 0.16);

  vec3 copper = mix(${shaderRgb("#B75424")}, ${shaderRgb("#C83718")}, dusk);
  vec3 amber = mix(${shaderRgb(AMBER)}, ${shaderRgb(DUSK_AMBER)}, dusk);
  vec3 platinum = mix(${shaderRgb(PLATINUM)}, ${shaderRgb(NOON_PLATINUM)}, noon);
  float warm = exp(-abs(px - 2.0) * 0.25);
  c = mix(c, copper, warm * (0.26 + focus * 0.44));
  float line = 1.0 - smoothstep(0.58, 1.78, abs(px));
  c = mix(c, mix(amber, platinum, focus * 0.86 + noon * 0.12),
    line * (0.48 + focus * 0.50) * shimmer);

  // Keep the sun's scattered light close to the filament and cast a faint ray onto the paper.
  float lens = exp(-x * x * 4.0 - abs(px) * 0.15) * focus;
  c += mix(amber, platinum, 0.46 + noon * 0.35) * lens * 0.15 * shimmer;
  float along = max(0.0, d);
  float slant = x - along * mix(1.8, -1.8, uProgress);
  float ray = exp(-slant * slant * 9.0 - along * 8.0) * smoothstep(0.02, 0.09, d);
  c += mix(copper, amber, 0.62) * ray * (0.19 + noon * 0.07) * shimmer;

  float opacity = 1.0 - smoothstep(${FADE_START.toFixed(3)}, ${FADE_END.toFixed(3)}, uv.y);
  float noise = (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 23.7) - 1.0) / 255.0;
  c += noise * smoothstep(-0.10, 0.005, d) * opacity;
  float alpha = opacity * uIntensity;
  color = vec4(clamp(c, 0.0, 1.0) * alpha, alpha);
}`;

function createWebGL(canvas) {
  let gl;
  try {
    gl = canvas.getContext("webgl2", { antialias: false, depth: false, premultipliedAlpha: true });
  } catch {
    return null;
  }
  if (!gl) return null;

  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    const compiled = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (compiled) gl.attachShader(program, shader);
    gl.deleteShader(shader);
    if (!compiled) {
      gl.deleteProgram(program);
      return null;
    }
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  const res = gl.getUniformLocation(program, "uRes");
  const size = gl.getUniformLocation(program, "uSize");
  const scroll = gl.getUniformLocation(program, "uProgress");
  const brightness = gl.getUniformLocation(program, "uIntensity");
  const time = gl.getUniformLocation(program, "uTime");
  return {
    resize(width, height) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(res, canvas.width, canvas.height);
      gl.uniform2f(size, width, height);
    },
    draw(progress, intensity, elapsed) {
      if (gl.isContextLost()) return;
      gl.uniform1f(scroll, progress);
      gl.uniform1f(brightness, intensity);
      gl.uniform1f(time, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.deleteProgram(program);
    },
  };
}

function createCanvas2D(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // Cache the atmosphere and its dither. Only the localized illumination changes each frame.
  const base = typeof OffscreenCanvas === "function"
    ? new OffscreenCanvas(1, 1)
    : document.createElement("canvas");
  const background = base.getContext("2d", { willReadFrequently: true });
  if (!background) return null;

  let width = 0;
  let height = 0;
  let curve;
  let blueCurve;
  let mask;

  function resize(w, h) {
    width = w;
    height = h;
    const pw = canvas.width;
    const ph = canvas.height;
    base.width = pw;
    base.height = ph;
    background.fillStyle = SPACE;
    background.fillRect(0, 0, pw, ph);
    const segments = Math.min(160, pw);
    for (let i = 0; i < segments; i++) {
      const left = Math.round(i * pw / segments);
      const right = Math.round((i + 1) * pw / segments);
      const y = Math.round(ph * limbY((left + right) / (2 * pw)));
      const gradient = background.createLinearGradient(0, y, 0, y + ph * ATMOSPHERE.at(-1)[0]);
      for (const [offset, tint] of ATMOSPHERE) {
        gradient.addColorStop(offset / ATMOSPHERE.at(-1)[0], tint);
      }
      background.fillStyle = gradient;
      background.fillRect(left, y, right - left, ph - y);
    }

    let seed = 9137;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const image = background.getImageData(0, 0, pw, ph);
    for (let i = Math.floor(ph * 0.50) * pw * 4; i < image.data.length; i += 4) {
      const n = Math.round(random() + random() - 1);
      if (image.data[i] <= 4) continue;
      image.data[i] += n;
      image.data[i + 1] += n;
      image.data[i + 2] += n;
    }
    background.putImageData(image, 0, 0);

    const density = Math.ceil(w * h / 1500);
    background.fillStyle = "#BDCEFF";
    for (let i = 0; i < density; i++) {
      const u = random();
      const sy = random() * (limbY(u) - 0.065) * ph;
      background.globalAlpha = 0.08 + random() * 0.24;
      background.fillRect(u * pw, sy, pw / w, ph / h);
    }
    background.globalAlpha = 1;

    ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    curve = new Path2D();
    blueCurve = new Path2D();
    curve.moveTo(0, limbY(0) * h);
    blueCurve.moveTo(0, limbY(0) * h - 2.7);
    for (let i = 1; i <= 64; i++) {
      const u = i / 64;
      const y = limbY(u) * h;
      curve.lineTo(u * w, y);
      blueCurve.lineTo(u * w, y - 2.7);
    }

    mask = ctx.createLinearGradient(0, FADE_START * h, 0, FADE_END * h);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const eased = t * t * (3 - 2 * t);
      mask.addColorStop(t, `rgba(0, 0, 0, ${1 - eased})`);
    }
  }

  return {
    resize,
    draw(progress, intensity, elapsed) {
      ctx.drawImage(base, 0, 0, width, height);
      const sunU = 0.18 + 0.64 * progress;
      const x = width * sunU;
      const y = height * limbY(sunU);
      const span = Math.min(200, Math.max(38, width * 0.14));
      const noon = (1 - 2 * Math.abs(progress - 0.5)) ** 2;
      const twilight = unit((progress - 0.55) / 0.45);
      const dusk = twilight * twilight * (3 - 2 * twilight);
      const shimmer = 1 + 0.05 * Math.sin(elapsed * 0.72);

      ctx.save();
      ctx.strokeStyle = "#2961EB";
      ctx.lineWidth = 9;
      ctx.globalAlpha = 0.12 + 0.12 * noon;
      ctx.stroke(blueCurve);
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.16 + 0.16 * noon;
      ctx.stroke(blueCurve);

      ctx.translate(x, y);
      ctx.rotate((progress - 0.5) * 0.44);
      ctx.scale(span * 0.48, height * 0.27);
      const ray = ctx.createRadialGradient(0, 0.22, 0, 0, 0.22, 1);
      ray.addColorStop(0, "#FFDAA4");
      ray.addColorStop(0.35, mixTint(AMBER, DUSK_AMBER, dusk));
      ray.addColorStop(1, "#C8371800");
      ctx.globalAlpha = (0.26 + noon * 0.12) * shimmer;
      ctx.fillStyle = ray;
      ctx.fillRect(-1, -0.78, 2, 2);
      ctx.restore();

      const filament = ctx.createLinearGradient(x - span, 0, x + span, 0);
      const edge = mixTint(AMBER, DUSK_AMBER, dusk, 0.63);
      const shoulder = mixTint("#FFD198", "#FFB25E", dusk);
      filament.addColorStop(0, edge);
      filament.addColorStop(0.30, shoulder);
      filament.addColorStop(0.50, mixTint(PLATINUM, NOON_PLATINUM, noon));
      filament.addColorStop(0.70, shoulder);
      filament.addColorStop(1, edge);
      ctx.strokeStyle = filament;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = Math.min(1, shimmer);
      ctx.stroke(curve);

      ctx.globalCompositeOperation = "destination-in";
      ctx.globalAlpha = intensity;
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    },
    destroy() {},
  };
}

function makeCanvas() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = CANVAS_STYLE;
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}

export function mountHorizon(container, options = {}) {
  if (!container || typeof document === "undefined") {
    return { setProgress() {}, setIntensity() {}, setPaused() {}, destroy() {} };
  }

  let canvas = makeCanvas();
  let backend = createWebGL(canvas);
  if (!backend) {
    // The WebGL context can have been acquired even if shader setup failed.
    canvas = makeCanvas();
    backend = createCanvas2D(canvas);
  }
  container.append(canvas);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let progress = unit(options.progress);
  let intensity = unit(options.intensity ?? 1);
  let paused = Boolean(options.paused);
  let disposed = false;
  let dirty = true;
  let frame = 0;
  let width = 0;
  let height = 0;
  let dpr = 0;
  let previousTime = null;
  let elapsed = 0;

  function canAnimate() {
    return !paused && !motion.matches && intensity > 0;
  }

  function schedule() {
    if (frame || disposed || document.hidden || !backend || !width || !height) return;
    if (dirty || canAnimate()) frame = requestAnimationFrame(draw);
  }

  function draw(now) {
    frame = 0;
    if (disposed || document.hidden || !backend || !width || !height) return;
    const animate = canAnimate();
    if (dirty || (animate && (previousTime === null || now - previousTime >= 30))) {
      if (animate && previousTime !== null) elapsed += Math.min(100, now - previousTime) / 1000;
      previousTime = animate ? now : null;
      backend.draw(progress, intensity, elapsed);
      dirty = false;
    }
    schedule();
  }

  function invalidate() {
    dirty = true;
    schedule();
  }

  function syncLoop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = null;
    schedule();
  }

  function resize() {
    if (disposed) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    if (w === width && h === height && scale === dpr) return;
    width = w;
    height = h;
    dpr = scale;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    if (w && h) backend?.resize(w, h);
    invalidate();
  }

  function onContextLost() {
    backend.destroy();
    const fallback = makeCanvas();
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.replaceWith(fallback);
    canvas = fallback;
    backend = createCanvas2D(canvas);
    dpr = 0;
    resize();
  }

  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", syncLoop);
  motion.addEventListener("change", syncLoop);
  canvas.addEventListener("webglcontextlost", onContextLost);
  resize();

  return {
    setProgress(value) {
      const next = unit(value);
      if (next === progress) return;
      progress = next;
      invalidate();
    },
    setIntensity(value) {
      const next = unit(value);
      if (next === intensity) return;
      intensity = next;
      if (next === 0) previousTime = null;
      invalidate();
    },
    setPaused(value) {
      paused = Boolean(value);
      syncLoop();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", syncLoop);
      motion.removeEventListener("change", syncLoop);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      backend?.destroy();
      canvas.remove();
    },
  };
}
