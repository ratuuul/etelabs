/**
 * Dusk cloud shader for the hero, ported from the supplied CloudShader prompt
 * to plain WebGL1 with no dependencies.
 *
 * Performance notes:
 *  - Renders at a capped pixel budget (clouds are soft, so upscaling is invisible).
 *  - Draws at about 30 fps, pauses when the tab is hidden or the hero is offscreen.
 *  - Lowers internal resolution automatically if frames run slow.
 *  - Draws one static frame when prefers-reduced-motion is set.
 *  - Falls back to the CSS gradient behind the canvas if WebGL is unavailable.
 */

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform float u_count;
uniform vec3 u_cloud;
uniform vec3 u_skyTop;
uniform vec3 u_skyBottom;
uniform vec2 u_pointer;

const mat2 R = mat2(0.80, 0.60, -0.60, 0.80);

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.31, 289.17))) * 26737.367);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * vnoise(p);
    p = R * p * 2.03 + 19.19;
    amp *= 0.5;
  }
  return sum;
}

// Billow noise: sharp puffy ridges, like cauliflower cloud tops.
float billow(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * (1.0 - abs(2.0 * vnoise(p) - 1.0));
    p = R * p * 2.11 + 13.37;
    amp *= 0.5;
  }
  return sum;
}

// Raw density for one cloud at point p.
float cloudDensity(vec2 p, vec2 c, vec2 r, float seed, float t) {
  vec2 q = p - c;

  // Envelope: dome above the centre, flatter base below.
  float ry = q.y > 0.0 ? r.y : r.y * 0.42;
  float env = 1.0 - length(vec2(q.x / r.x, q.y / ry));
  if (env < -0.35) return 0.0;

  // Domain-warped billow detail, moves with the cloud, evolves slowly.
  vec2 dp = q * (2.4 / r.x) + seed;
  dp += 0.6 * vec2(
    fbm(dp * 1.4 + t * 0.04),
    fbm(dp * 1.4 + 7.7 - t * 0.03)
  );
  float detail = billow(dp * 1.6);

  return env + (detail - 0.62) * 0.62;
}

// Shades one cloud and blends it over the current colour.
vec3 shadeCloud(vec3 color, vec3 sky, vec2 p, vec2 c, vec2 r, float seed, float t, float dist) {
  float d = cloudDensity(p, c, r, seed, t);
  if (d < 0.02) return color;

  // Sample density toward the sun for self-shadowing.
  float dUp = cloudDensity(p + vec2(0.0, r.y * 0.55), c, r, seed, t);
  float occl = clamp((dUp - d) * 1.1 + d * 0.55, 0.0, 1.0);

  vec3 lit = u_cloud * 1.04;
  vec3 shadow = mix(u_cloud * 0.60, sky, 0.38);
  vec3 cloudCol = mix(lit, shadow, occl * 0.85);

  float alpha = smoothstep(0.02, 0.38, d);

  // Silver lining on thin edges.
  float rim = smoothstep(0.02, 0.14, d) * (1.0 - smoothstep(0.14, 0.40, d));
  cloudCol += rim * 0.10;

  // Atmospheric perspective: far clouds fade into the sky.
  cloudCol = mix(cloudCol, sky, dist * 0.35);
  alpha *= mix(1.0, 0.8, dist);

  return mix(color, cloudCol, alpha);
}

// One drifting cloud: horizontal wrap plus gentle vertical bob.
vec3 cloudPass(vec3 color, vec3 sky, vec2 p, float aspect, float t,
               float spd, float phase, float y, vec2 r, float seed, float dist) {
  float cx = mix(-r.x - 0.25, aspect + r.x + 0.25, fract(t * spd + phase));
  float cy = y + sin(t * 0.05 + phase * 6.2831) * 0.012;
  return shadeCloud(color, sky, p, vec2(cx, cy), r, seed, t, dist);
}

void main() {
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(v_uv.x * aspect, v_uv.y);
  p += (u_pointer - 0.5) * vec2(0.12, 0.05);
  float t = u_time;

  vec3 sky = mix(u_skyBottom, u_skyTop, v_uv.y);
  vec3 color = sky;

  // Faint haze band near the horizon.
  color = mix(color, u_skyBottom * 1.06, smoothstep(0.35, 0.0, v_uv.y) * 0.5);

  // Soft sun glow, upper area.
  vec2 sunPos = vec2(aspect * 0.78, 0.92);
  float sunDist = length(p - sunPos);
  color += vec3(1.0, 0.95, 0.82) * exp(-sunDist * sunDist * 5.0) * 0.28;

  // Thin cirrus streaks, stretched horizontally, high in the sky.
  float cirrusBand = smoothstep(0.55, 0.8, v_uv.y) * (1.0 - smoothstep(0.9, 1.0, v_uv.y));
  if (cirrusBand > 0.01) {
    float streak = fbm(vec2(p.x * 1.6 - t * 0.006, p.y * 12.0));
    float wisp = smoothstep(0.52, 0.78, streak) * cirrusBand;
    color = mix(color, u_cloud * 0.98, wisp * 0.35);
  }

  // Far layer: small, high, slow.
  if (u_count > 5.5) {
    color = cloudPass(color, sky, p, aspect, t, 0.006, 0.10, 0.84, vec2(0.20, 0.10), 43.7, 1.0);
  }
  if (u_count > 4.5) {
    color = cloudPass(color, sky, p, aspect, t, 0.008, 0.62, 0.73, vec2(0.24, 0.12), 71.3, 0.85);
  }

  // Middle layer.
  if (u_count > 3.5) {
    color = cloudPass(color, sky, p, aspect, t, 0.011, 0.33, 0.60, vec2(0.34, 0.16), 17.3, 0.55);
  }
  if (u_count > 2.5) {
    color = cloudPass(color, sky, p, aspect, t, 0.013, 0.80, 0.47, vec2(0.30, 0.15), 29.9, 0.45);
  }

  // Near layer: big, low, fast.
  if (u_count > 1.5) {
    color = cloudPass(color, sky, p, aspect, t, 0.016, 0.05, 0.35, vec2(0.46, 0.20), 91.1, 0.15);
  }
  color = cloudPass(color, sky, p, aspect, t, 0.020, 0.48, 0.20, vec2(0.56, 0.24), 57.2, 0.0);

  // Fine dither to stop banding in the sky gradient.
  color += (hash(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * (1.4 / 255.0);

  gl_FragColor = vec4(color, 1.0);
}
`;

// Dusk palette: deep indigo overhead, lighter slate blue at the horizon, warm
// cream cloud tops. Tuned so the hero copy stays readable over every frame.
const PALETTE = {
  skyTop: '#0a1436',
  skyBottom: '#476aa2',
  cloud: '#f5ecda',
};

function parseHex(color: string): [number, number, number] {
  const hex = color.replace('#', '');
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex;
  return [
    parseInt(full.slice(0, 2), 16) / 255,
    parseInt(full.slice(2, 4), 16) / 255,
    parseInt(full.slice(4, 6), 16) / 255,
  ];
}

function startHeroCloud() {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  const canvas = hero?.querySelector<HTMLCanvasElement>('[data-hero-canvas]');
  if (!hero || !canvas) return;

  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    gl = null;
  }
  if (!gl) return;

  const compile = (type: number, source: string) => {
    const shader = gl!.createShader(type);
    if (!shader) return null;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
      gl!.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vert = compile(gl.VERTEX_SHADER, VERT);
  const frag = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vert || !frag) return;

  const program = gl.createProgram();
  if (!program) return;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.bindAttribLocation(program, 0, 'a_pos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const loc = {
    res: gl.getUniformLocation(program, 'u_res'),
    time: gl.getUniformLocation(program, 'u_time'),
    count: gl.getUniformLocation(program, 'u_count'),
    cloud: gl.getUniformLocation(program, 'u_cloud'),
    skyTop: gl.getUniformLocation(program, 'u_skyTop'),
    skyBottom: gl.getUniformLocation(program, 'u_skyBottom'),
    pointer: gl.getUniformLocation(program, 'u_pointer'),
  };

  const cloud = parseHex(PALETTE.cloud);
  const skyTop = parseHex(PALETTE.skyTop);
  const skyBottom = parseHex(PALETTE.skyBottom);
  gl.uniform3f(loc.cloud, cloud[0], cloud[1], cloud[2]);
  gl.uniform3f(loc.skyTop, skyTop[0], skyTop[1], skyTop[2]);
  gl.uniform3f(loc.skyBottom, skyBottom[0], skyBottom[1], skyBottom[2]);

  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqSmall = window.matchMedia('(max-width: 760px)');
  let reduceMotion = mqReduce.matches;
  let quality = 1;
  let running = true;
  let inView = true;
  let frame = 0;
  let lastTick = 0;
  let time = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;
  let targetX = 0.5;
  let targetY = 0.5;
  let slowFrames = 0;
  let slowAccum = 0;

  const drawFrame = () => {
    gl!.uniform1f(loc.time, reduceMotion ? 0 : time);
    gl!.uniform2f(loc.pointer, pointerX, pointerY);
    gl!.uniform1f(loc.count, mqSmall.matches ? 5 : 6);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    if (!hero.classList.contains('is-live')) hero.classList.add('is-live');
  };

  const resize = () => {
    if (!gl) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    const budget = (mqSmall.matches ? 300_000 : 860_000) * quality;
    const ratio = cssW / cssH;
    let w = Math.round(Math.sqrt(budget * ratio));
    let h = Math.round(w / ratio);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.min(w, Math.round(cssW * dpr));
    h = Math.min(h, Math.round(cssH * dpr));
    w = Math.max(1, w);
    h = Math.max(1, h);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(loc.res, w, h);
    if (reduceMotion) drawFrame();
  };

  const loop = (now: number) => {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    if (document.hidden || !inView) return;
    // Cap to roughly 30 fps; clouds drift slowly and this halves GPU work.
    if (now - lastTick < 30) return;
    const dt = lastTick ? now - lastTick : 33;
    lastTick = now;
    time += Math.min(0.066, dt / 1000);
    pointerX += (targetX - pointerX) * 0.035;
    pointerY += (targetY - pointerY) * 0.035;
    drawFrame();

    // Adaptive quality: if the average drawn frame runs long, drop resolution.
    slowFrames += 1;
    slowAccum += dt;
    if (slowFrames >= 24) {
      const avg = slowAccum / slowFrames;
      slowFrames = 0;
      slowAccum = 0;
      if (avg > 46 && quality > 0.5) {
        quality = Math.max(0.5, quality * 0.78);
        resize();
      }
    }
  };

  const startLoop = () => {
    if (reduceMotion || !running) return;
    cancelAnimationFrame(frame);
    lastTick = 0;
    frame = requestAnimationFrame(loop);
  };

  const applyMotionPreference = () => {
    reduceMotion = mqReduce.matches;
    if (reduceMotion) {
      cancelAnimationFrame(frame);
      pointerX = 0.5;
      pointerY = 0.5;
      drawFrame();
    } else {
      startLoop();
    }
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const viewObserver = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 },
  );
  viewObserver.observe(hero);

  hero.addEventListener(
    'pointermove',
    (event) => {
      if (reduceMotion) return;
      const x = (event.clientX ?? 0) / Math.max(1, window.innerWidth);
      const y = (event.clientY ?? 0) / Math.max(1, window.innerHeight);
      targetX = Math.min(1, Math.max(0, x));
      targetY = Math.min(1, Math.max(0, y));
    },
    { passive: true },
  );
  hero.addEventListener('pointerleave', () => {
    targetX = 0.5;
    targetY = 0.5;
  });

  mqReduce.addEventListener('change', applyMotionPreference);
  mqSmall.addEventListener('change', resize);

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    running = false;
    cancelAnimationFrame(frame);
    hero.classList.remove('is-live');
  });

  if (reduceMotion) {
    drawFrame();
  } else {
    startLoop();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startHeroCloud, { once: true });
} else {
  startHeroCloud();
}
