/*!
 * Animated ASCII Portrait
 * ----------------------------------------------------------------------------
 * Vanilla JavaScript (no libraries). Works as a static site: open index.html
 * through a local server or publish the folder on GitHub Pages.
 *
 * How it works, in short:
 *   1. The photograph (with its background) is fitted to the screen. Only
 *      the edges are trimmed to the screen's shape, keeping the face in
 *      view, so it is never stretched.
 *   2. The picture is divided into a fine grid of tiny cells. Every cell
 *      becomes one ASCII character: its brightness chooses the character
 *      (sparse → dense) and the cell's ORIGINAL colour is used to draw it.
 *   3. The still portrait is rendered once to an off-screen canvas. Each
 *      animation frame copies that image and adds lightweight effects on top:
 *      a shimmer band, gentle colour wash, sparkles and twinkles (never on
 *      the face), and natural eye blinks drawn exactly over the eye cells.
 *   4. Music is handled separately so audio and animation never affect
 *      each other.
 *
 * Handy URL options:
 *   ?calibrate  – click the eyes on a new photo to get the settings below
 *   ?debug      – outlines the eye and face areas on the portrait
 * Keyboard: press "B" to trigger a blink (useful when testing).
 * ----------------------------------------------------------------------------
 */
(() => {
  'use strict';

  /* ==========================================================================
   * 1. CONFIGURATION
   * ======================================================================== */
  const CONFIG = {
    image: {
      src: './images/portrait.jpg',
      // Used ONLY when index.html is opened directly from disk (file://) and
      // the browser refuses to let JavaScript read the photo's pixels.
      embeddedScript: './images/portrait-embedded.js',
    },

    // Eye centres in the ORIGINAL photograph, as fractions of its width/height.
    // Measured on the supplied photo (1013 × 529 px): left eye ≈ (487, 173.5),
    // right eye ≈ (538, 170.5). Re-measure with index.html?calibrate if the
    // photo is replaced.
    eyes: {
      left: { x: 0.4808, y: 0.3280 },  // eye on the LEFT side of the picture
      right: { x: 0.5311, y: 0.3223 }, // eye on the RIGHT side of the picture
      width: 0.34,   // visible eye opening width,  × distance between the eyes
      height: 0.14,  // visible eye opening height, × distance between the eyes
    },

    // How the photograph (including its background) fills the screen:
    //   'cover'   – fills the whole screen. Edges of the photo are trimmed to
    //               match the screen shape, always keeping the face in view.
    //   'contain' – shows the entire photo, centred, with a small margin.
    // Either way the photo is only trimmed, never stretched or squashed.
    fit: 'cover',
    focusY: 0.36,          // 'cover': where the eyes sit vertically (0 = top, 1 = bottom)
    // Optional: use only part of the photo, as fractions { x, y, w, h }.
    crop: null,

    grid: {
      targetCellPx: 3.4,   // on-screen width of one character in CSS px (tiny, about two dots)
      minCols: 100,        // never fewer columns (keeps the face recognisable on phones)
      maxCols: 720,
      maxCells: 130000,    // upper limit of characters, for speed
      lowPowerMaxCells: 75000,
      maxCanvasPixels: 9e6, // limit for very large / high-resolution screens
      cellAspect: 1.72,    // character cell height ÷ width
    },

    // Characters ordered from least ink to most ink. At start-up the script
    // measures how much "ink" each character really has in the visitor's
    // font and builds an evenly spaced ramp from these (autoRamp). This
    // string is the fallback if measuring is not possible.
    ramp: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    autoRamp: true,
    rampSteps: 28,
    // Each cell also gets a soft, low-opacity wash of its own colour under the
    // character. This keeps the portrait's colours and the face readable at
    // small sizes, while the characters carry the detail.
    cellFill: 0.62,
    glyphBoost: 1.32,      // characters are thin, so lift their brightness (hue unchanged)
    edgeChars: true,       // use - / | \ along strong edges for crisper detail
    edgeThreshold: 0.5,    // 0..1, higher = fewer edge characters
    charGamma: 0.8,        // < 1 brightens character choice, > 1 darkens it

    fontFamily: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", "Courier New", monospace',
    fontWeight: 700,

    gradientTint: 0.08,    // subtle artistic gradient on NON-face characters (0..1)

    fps: 30,
    lowPowerFps: 24,
    // Cinematic opening: characters fly in from every direction and assemble
    // the picture (outer areas first, the face last), while the "camera"
    // slowly pulls back. Times are in seconds except duration (ms).
    intro: {
      speed: 1,            // overall speed: 1 = normal (~1 s), 1.5 = faster, 0.7 = slower
      duration: 1000,      // total length of the opening (ms)
      firstArrival: 0.08,  // when the first characters land
      assemble: 0.66,      // how long the picture takes to build up
      travel: [0.15, 0.4], // flight time of each character (min, max)
      fade: 0.1,           // how quickly each landed cell appears
      zoom: 0.12,          // camera pull-back amount (0 = none)
      flyers: 2400,        // max flying characters (fewer on small/low-power screens)
    },
    sparkle: { perSecondPer1000Cells: 2.2, life: 1300, max: 260 }, // soft character changes outside the face
    glints: { perMegapixel: 14, base: 2, max: 40 },                // star-like twinkles on bright background areas
    shimmer: { period: 8000, travel: 0.5, strength: 0.26 },
    particles: true,       // floating light specks over the background (never over the face)
    blink: {
      minGap: 2300,          // ms between blinks (randomised)
      maxGap: 6800,
      doubleChance: 0.14,    // sometimes people blink twice
      close: 75,             // ms for the lid to close
      hold: 45,              // ms fully closed
      open: 125,             // ms to open again
    },

    audio: { volume: 0.5 },
  };

  /* ==========================================================================
   * 2. SMALL HELPERS
   * ======================================================================== */
  const $ = (sel) => document.querySelector(sel);
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (min, max) => min + Math.random() * (max - min);
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const luma = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${Math.round(a * 1000) / 1000})`;

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [hue(h + 1 / 3) * 255, hue(h) * 255, hue(h - 1 / 3) * 255];
  }

  const hslCss = (h, s, l) => `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;

  /** Loads an image and resolves when it is ready (rejects if missing). */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(Object.assign(new Error('Image not found: ' + src), { code: 'missing' }));
      img.src = src;
    });
  }

  /** Loads an extra <script> on demand (used for the file:// fallback). */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Script not found: ' + src));
      document.head.appendChild(s);
    });
  }

  /** Returns true if the browser lets us read the image's pixels. */
  function canReadPixels(img) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, 1, 1);
      g.getImageData(0, 0, 1, 1);
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ==========================================================================
   * 3. ENVIRONMENT
   * ======================================================================== */
  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('debug');
  const CALIBRATE = params.has('calibrate');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const LOW_POWER =
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory || 8) <= 3 ||
    !!(navigator.connection && navigator.connection.saveData);

  const els = {};

  // Everything the renderer needs is kept in this one object.
  const state = {
    source: null,       // the loaded photo (HTMLImageElement)
    crop: null,         // crop rectangle in photo pixels
    eyes: null,         // eye centres + size in photo pixels
    palette: null,      // colours extracted from the photo
    grid: null,         // the current ASCII grid (rebuilt on resize)
    ctx: null,
    base: null, baseCtx: null,  // pre-rendered still portrait
    fx: null, fxCtx: null,      // effect layer (shimmer / colour wash)
    mask: null,                 // effect mask that excludes the face
    intro: null,        // cinematic opening state while it plays
    bloomStart: 0,
    shimmerOffset: 0,
    lastFrame: 0,
    lastTick: 0,
    fps: LOW_POWER ? CONFIG.lowPowerFps : CONFIG.fps,
    reducedMotion: reducedMotionQuery.matches,
    forcedClosure: null,        // testing hook: force eyelids to a position
    ramp: CONFIG.ramp,
    ready: false,
  };

  const blink = { active: false, start: 0, next: 0, durations: null, pendingDouble: false };
  const sparkles = [];
  let sparkleBudget = 0;

  /* ==========================================================================
   * 4. PHOTO GEOMETRY: eyes, crop, palette
   * ======================================================================== */

  /** Converts the normalised eye settings to photo pixels. */
  function computeEyes(img) {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    let a = { x: CONFIG.eyes.left.x * W, y: CONFIG.eyes.left.y * H };
    let b = { x: CONFIG.eyes.right.x * W, y: CONFIG.eyes.right.y * H };
    if (a.x > b.x) [a, b] = [b, a];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return {
      list: [a, b],
      d,
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      w: CONFIG.eyes.width * d,
      h: CONFIG.eyes.height * d,
    };
  }

  /** The usable part of the photo: the whole photo, or CONFIG.crop. */
  function computeRegion(img) {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    if (!CONFIG.crop) return { x: 0, y: 0, w: W, h: H };
    return { x: CONFIG.crop.x * W, y: CONFIG.crop.y * H, w: CONFIG.crop.w * W, h: CONFIG.crop.h * H };
  }

  /**
   * The largest part of the photo with the given shape (width ÷ height),
   * positioned so the face stays in view. Only trimming — never stretching.
   */
  function cropForAspect(aspect) {
    const R = state.region;
    let w = R.w;
    let h = w / aspect;
    if (h > R.h) { h = R.h; w = h * aspect; }
    const f = state.eyes.mid;
    const x = clamp(f.x - w / 2, R.x, R.x + R.w - w);
    const y = clamp(f.y - h * CONFIG.focusY, R.y, R.y + R.h - h);
    return { x, y, w, h };
  }

  /**
   * Finds the photo's main colours (by hue, weighted by saturation) and
   * applies them to the page background so the design matches the photo.
   */
  function extractPalette(img, crop) {
    const fallback = [[174, 0.34], [40, 0.48], [352, 0.40]];
    const sw = 64;
    const sh = Math.max(1, Math.round(sw * crop.h / crop.w));
    const c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, sw, sh);
    const data = g.getImageData(0, 0, sw, sh).data;

    const bins = Array.from({ length: 18 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    for (let i = 0; i < data.length; i += 4) {
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (s < 0.12 || l < 0.1 || l > 0.93) continue;
      const w = s * (1 - Math.abs(2 * l - 1));
      const bin = bins[Math.floor(h / 20) % 18];
      bin.w += w; bin.r += data[i] * w; bin.g += data[i + 1] * w; bin.b += data[i + 2] * w;
    }

    const ranked = bins
      .map((bin) => (bin.w > 0 ? { w: bin.w, hsl: rgbToHsl(bin.r / bin.w, bin.g / bin.w, bin.b / bin.w) } : null))
      .filter(Boolean)
      .sort((p, q) => q.w - p.w);

    // Pick up to three clearly different hues.
    const chosen = [];
    for (const p of ranked) {
      const far = chosen.every((q) => {
        const dh = Math.abs(p.hsl[0] - q.hsl[0]);
        return Math.min(dh, 360 - dh) > 35;
      });
      if (far) chosen.push(p);
      if (chosen.length === 3) break;
    }
    const hues = chosen.map((p) => [p.hsl[0], p.hsl[1]]);
    while (hues.length < 3) hues.push(fallback[hues.length]);

    const [h1, s1] = hues[0];
    const [h2, s2] = hues[1];
    const [h3, s3] = hues[2];
    const root = document.documentElement.style;
    root.setProperty('--bg-0', hslCss(h1, Math.min(s1, 0.35), 0.10));
    root.setProperty('--tint-1', hslCss(h1, Math.min(s1, 0.5), 0.34));
    root.setProperty('--tint-2', hslCss(h2, Math.min(s2, 0.55), 0.36));
    root.setProperty('--tint-3', hslCss(h3, Math.min(s3, 0.5), 0.32));
    root.setProperty('--accent', hslCss(h1, Math.min(s1, 0.45), 0.62));
    root.setProperty('--glow', hslCss(h1, Math.min(s1, 0.45), 0.40));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', hslCss(h1, Math.min(s1, 0.35), 0.10));

    return {
      top: hslToRgb(h1, Math.min(s1, 0.5), 0.62),     // gradient colour at the top
      bottom: hslToRgb(h2, Math.min(s2, 0.55), 0.62), // gradient colour at the bottom
      lights: [hslToRgb(h1, 0.5, 0.8), hslToRgb(h2, 0.7, 0.78), hslToRgb(h3, 0.55, 0.8)],
    };
  }

  /* ==========================================================================
   * 5. LAYOUT: choose display size and grid resolution for this screen
   * ======================================================================== */
  function computeLayout() {
    const vw = els.stage.clientWidth;
    const vh = els.stage.clientHeight;
    let w;
    let h;
    if (CONFIG.fit === 'contain') {
      // Whole photo, centred with a small margin.
      state.crop = { ...state.region };
      const aspect = state.crop.w / state.crop.h;
      w = Math.min(vw * 0.96, vh * 0.92 * aspect);
      h = w / aspect;
    } else {
      // Fill the screen; trim the photo to the screen's shape around the face.
      w = vw;
      h = vh;
      state.crop = cropForAspect(w / h);
    }
    w = Math.max(120, Math.floor(w));
    h = Math.max(120, Math.floor(h));
    // Re-match the crop to the rounded size so proportions stay exact.
    if (CONFIG.fit !== 'contain') state.crop = cropForAspect(w / h);
    else h = Math.round(w * state.crop.h / state.crop.w);

    // Grid: tiny characters, within the speed limits.
    const g = CONFIG.grid;
    let cols = clamp(Math.round(w / g.targetCellPx), g.minCols, g.maxCols);
    let rows = Math.max(10, Math.round(h / ((w / cols) * g.cellAspect)));
    const maxCells = LOW_POWER ? g.lowPowerMaxCells : g.maxCells;
    if (cols * rows > maxCells) {
      const k = Math.sqrt((cols * rows) / maxCells);
      cols = Math.max(g.minCols, Math.round(cols / k));
      rows = Math.max(10, Math.round(h / ((w / cols) * g.cellAspect)));
    }
    const cellW = w / cols;
    const cellH = h / rows; // exact, so the grid covers the crop with no stretching

    // Sharp text on high-density screens, capped so huge screens stay fast.
    const maxPx = LOW_POWER ? g.maxCanvasPixels * 0.55 : g.maxCanvasPixels;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPx / (w * h))));
    return { w, h, cols, rows, cellW, cellH, dpr };
  }

  /* ==========================================================================
   * 6. ASCII CONVERSION
   * ======================================================================== */

  /** Averages the cropped photo into one RGB value per grid cell. */
  function sampleCells(cols, rows) {
    const K = 3; // sub-samples per cell side, averaged for a clean result
    const c = document.createElement('canvas');
    c.width = cols * K;
    c.height = rows * K;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const { x, y, w, h } = state.crop;
    g.drawImage(state.source, x, y, w, h, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height).data;

    const n = cols * rows;
    const rgb = new Float32Array(n * 3);
    const stride = c.width * 4;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let r = 0, gg = 0, b = 0;
        for (let sy = 0; sy < K; sy++) {
          let p = (row * K + sy) * stride + col * K * 4;
          for (let sx = 0; sx < K; sx++, p += 4) {
            r += data[p]; gg += data[p + 1]; b += data[p + 2];
          }
        }
        const i = (row * cols + col) * 3;
        rgb[i] = r / (K * K); rgb[i + 1] = gg / (K * K); rgb[i + 2] = b / (K * K);
      }
    }
    return rgb;
  }

  /** Builds the complete grid: characters, colours, masks, eye cells. */
  function buildGrid(L) {
    const { cols, rows, cellW, cellH } = L;
    const n = cols * rows;
    const rgbF = sampleCells(cols, rows);
    const ramp = state.ramp;
    const rampMax = ramp.length - 1;

    // --- Brightness, normalised to the photo's own range (2nd–98th percentile)
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = luma(rgbF[i * 3], rgbF[i * 3 + 1], rgbF[i * 3 + 2]);
    const sorted = Float32Array.from(lum).sort();
    const lo = sorted[Math.floor(n * 0.02)];
    const hi = sorted[Math.floor(n * 0.98)];
    const span = Math.max(0.05, hi - lo);
    const norm = (v) => clamp((v - lo) / span, 0, 1);
    const ln = lum.map(norm);

    // --- Geometry helpers between photo pixels and grid cells
    const crop = state.crop;
    const cwImg = crop.w / cols;  // one cell's width in photo pixels
    const chImg = crop.h / rows;  // one cell's height in photo pixels
    const eyes = state.eyes;
    const d = eyes.d;

    // --- Face protection mask (1 = face). Effects and sparkles avoid it.
    const faceC = { x: eyes.mid.x, y: eyes.mid.y + 0.55 * d };
    const faceR = { x: 1.05 * d, y: 1.45 * d };
    const face = new Float32Array(n);
    const alpha = new Float32Array(n);
    const dist = new Float32Array(n);
    const faceCss = {
      x: (faceC.x - crop.x) / crop.w * L.w,
      y: (eyes.mid.y - crop.y) / crop.h * L.h,
    };
    let maxDist = 0;

    const chars = new Array(n);
    const rampIdx = new Int16Array(n);
    const rgb = new Uint8ClampedArray(n * 3);
    const colorStr = new Array(n);
    const top = state.palette.top;
    const bottom = state.palette.bottom;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const px = crop.x + (col + 0.5) * cwImg;
        const py = crop.y + (row + 0.5) * chImg;

        const fe = Math.hypot((px - faceC.x) / faceR.x, (py - faceC.y) / faceR.y);
        face[i] = 1 - smoothstep(0.8, 1.15, fe);

        alpha[i] = 1; // the whole photo, background included, is shown at full strength

        const cx = (col + 0.5) * cellW;
        const cy = (row + 0.5) * cellH;
        dist[i] = Math.hypot(cx - faceCss.x, cy - faceCss.y);
        if (dist[i] > maxDist) maxDist = dist[i];

        // Character choice from brightness.
        let idx = Math.round(Math.pow(ln[i], CONFIG.charGamma) * rampMax);
        if (idx === 0 && ln[i] > 0.03) idx = 1;
        rampIdx[i] = idx;
        chars[i] = ramp[idx];

        // Colour: the photo's own colour. Outside the face a very light
        // artistic gradient (top → bottom) is blended in.
        const t = CONFIG.gradientTint * (1 - face[i]);
        const gy = row / (rows - 1 || 1);
        const r0 = rgbF[i * 3], g0 = rgbF[i * 3 + 1], b0 = rgbF[i * 3 + 2];
        rgb[i * 3] = lerp(r0, lerp(top[0], bottom[0], gy), t);
        rgb[i * 3 + 1] = lerp(g0, lerp(top[1], bottom[1], gy), t);
        rgb[i * 3 + 2] = lerp(b0, lerp(top[2], bottom[2], gy), t);
      }
    }

    // --- Edge characters (- / | \) where the photo has strong edges
    if (CONFIG.edgeChars) {
      const edgeOut = chars.slice();
      for (let row = 1; row < rows - 1; row++) {
        for (let col = 1; col < cols - 1; col++) {
          const i = row * cols + col;
          // Never on the face: edge strokes would outline the nose and
          // features like a drawing. The face uses pure brightness shading.
          if (ln[i] < 0.14 || face[i] > 0.02) continue;
          const tl = ln[i - cols - 1], tc = ln[i - cols], tr = ln[i - cols + 1];
          const ml = ln[i - 1], mr = ln[i + 1];
          const bl = ln[i + cols - 1], bc = ln[i + cols], br = ln[i + cols + 1];
          const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
          const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
          const mag = Math.hypot(gx, gy) / 4;
          if (mag < CONFIG.edgeThreshold) continue;
          const a = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
          edgeOut[i] = a < 22.5 || a >= 157.5 ? '|' : a < 67.5 ? '/' : a < 112.5 ? '-' : '\\';
        }
      }
      for (let i = 0; i < n; i++) chars[i] = edgeOut[i];
    }

    // Character colour = the cell's colour, slightly brightened (same hue)
    // because thin character strokes look darker than solid pixels.
    const boost = CONFIG.glyphBoost;
    for (let i = 0; i < n; i++) {
      colorStr[i] = rgba(
        Math.min(255, rgb[i * 3] * boost),
        Math.min(255, rgb[i * 3 + 1] * boost),
        Math.min(255, rgb[i * 3 + 2] * boost),
        alpha[i]);
    }

    // --- Eye cells and eyelid colours for blinking
    // A cell belongs to an eye when it overlaps the measured eye opening
    // enough. Only these cells change during a blink — nothing else moves.
    const eyeCells = [];
    const eyeBounds = [];
    eyes.list.forEach((e, eyeIndex) => {
      const rx = eyes.w / 2;
      const ry = eyes.h / 2;
      const picked = [];
      const c0 = Math.max(0, Math.floor((e.x - rx - crop.x) / cwImg) - 1);
      const c1 = Math.min(cols - 1, Math.ceil((e.x + rx - crop.x) / cwImg) + 1);
      const r0 = Math.max(0, Math.floor((e.y - ry - crop.y) / chImg) - 1);
      const r1 = Math.min(rows - 1, Math.ceil((e.y + ry - crop.y) / chImg) + 1);
      for (let row = r0; row <= r1; row++) {
        const y0 = crop.y + row * chImg;
        const y1 = y0 + chImg;
        const overlap = (Math.min(y1, e.y + ry) - Math.max(y0, e.y - ry)) / chImg;
        if (overlap < 0.3) continue;
        const yc = clamp(e.y, y0, y1); // point of this row closest to the eye centre
        const halfW = rx * Math.sqrt(Math.max(0, 1 - ((yc - e.y) / ry) ** 2));
        for (let col = c0; col <= c1; col++) {
          const px = crop.x + (col + 0.5) * cwImg;
          if (Math.abs(px - e.x) <= halfW + 0.35 * cwImg) picked.push({ row, col, y0, y1 });
        }
      }
      if (!picked.length) {
        const col = clamp(Math.floor((e.x - crop.x) / cwImg), 0, cols - 1);
        const row = clamp(Math.floor((e.y - crop.y) / chImg), 0, rows - 1);
        picked.push({ row, col, y0: crop.y + row * chImg, y1: crop.y + (row + 1) * chImg });
      }

      const yt = Math.min(...picked.map((c) => c.y0));
      const yb = Math.max(...picked.map((c) => c.y1));
      const m = yt + 0.6 * (yb - yt); // where the lids meet (slightly below centre)

      picked.forEach((cell) => {
        cell.i = cell.row * cols + cell.col;
        cell.eye = eyeIndex;
        cell.x = cell.col * cellW;
        cell.y = cell.row * cellH;
        const colCells = picked.filter((c) => c.col === cell.col);
        const minRow = Math.min(...colCells.map((c) => c.row));
        const maxRow = Math.max(...colCells.map((c) => c.row));
        // Eyelid colour: skin just above and below the eye in this column.
        const above = Math.max(0, minRow - 1) * cols + cell.col;
        const below = Math.min(rows - 1, maxRow + 1) * cols + cell.col;
        const lid = [0, 1, 2].map((k) => lerp(rgbF[above * 3 + k], rgbF[below * 3 + k], 0.6));
        const lash = lid.map((v, k) => lerp(v, [38, 24, 22][k], 0.62));
        const containsLine = cell.y0 <= m && m < cell.y1;
        const lineInColumn = colCells.some((c) => c.y0 <= m && m < c.y1);
        cell.isLash = containsLine || (!lineInColumn && cell.row === maxRow);
        cell.lidRGB = lid;
        cell.lashRGB = lash;
        const lidIdx = clamp(Math.round(norm(luma(lid[0], lid[1], lid[2])) * rampMax), 3, rampMax);
        cell.closedChar = cell.isLash ? ((m - cell.y0) / chImg > 0.66 ? '_' : '-') : ramp[lidIdx];
        cell.closedColor = cell.isLash
          ? rgba(lash[0], lash[1], lash[2], alpha[cell.i])
          : rgba(lid[0] * boost, lid[1] * boost, lid[2] * boost, alpha[cell.i]);
      });

      eyeBounds.push({ yt, yb, m });
      eyeCells.push(...picked);
    });

    // --- Cells allowed to "sparkle": visible, not face, not eyes
    const eyeSet = new Set(eyeCells.map((c) => c.i));
    const cand = [];
    const bright = [];
    for (let i = 0; i < n; i++) {
      if (face[i] > 0.02 || eyeSet.has(i)) continue;
      if (chars[i] !== ' ' && alpha[i] > 0.25) cand.push(i);
      if (ln[i] > 0.72) bright.push(i);
    }

    return {
      ...L, n, chars, rampIdx, rgb, colorStr, alpha, face, dist, maxDist, faceCss,
      eyeCells, eyeBounds, candidates: Int32Array.from(cand), brightCells: Int32Array.from(bright),
      faceEllipse: {
        x: (faceC.x - crop.x) / crop.w * L.w,
        y: (faceC.y - crop.y) / crop.h * L.h,
        rx: faceR.x / crop.w * L.w,
        ry: faceR.y / crop.h * L.h,
      },
      cwImg, chImg,
      // Exact size (not rounded) so a row of characters spans exactly one row of cells.
      font: `${CONFIG.fontWeight} ${Math.min(cellW / state.advance, cellH * 0.98)}px ${CONFIG.fontFamily}`,
    };
  }

  /* ==========================================================================
   * 7. CANVASES + STILL PORTRAIT
   * ======================================================================== */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function setupCanvases(G) {
    const bw = Math.round(G.w * G.dpr);
    const bh = Math.round(G.h * G.dpr);
    const canvas = els.canvas;
    canvas.width = bw;
    canvas.height = bh;
    canvas.style.width = G.w + 'px';
    canvas.style.height = G.h + 'px';
    state.ctx = canvas.getContext('2d');

    state.base = makeCanvas(bw, bh);
    state.baseCtx = state.base.getContext('2d');
    state.under = makeCanvas(bw, bh);   // soft colour wash under the characters
    state.closed = makeCanvas(bw, bh);  // the same portrait with closed eyes (for blinking)
    // Effects are smooth gradients, so half resolution is plenty (and faster).
    const fw = Math.max(1, Math.round(bw / 2));
    const fh = Math.max(1, Math.round(bh / 2));
    state.fx = makeCanvas(fw, fh);
    state.fxCtx = state.fx.getContext('2d');

    // Effect mask: white everywhere except a feathered hole over the face,
    // so shimmer and colour wash never change the face.
    state.mask = makeCanvas(fw, fh);
    const m = state.mask.getContext('2d');
    m.fillStyle = '#fff';
    m.fillRect(0, 0, fw, fh);
    m.globalCompositeOperation = 'destination-out';
    m.setTransform(fw / G.w, 0, 0, fh / G.h, 0, 0);
    const fe = G.faceEllipse;
    m.translate(fe.x, fe.y);
    m.scale(fe.rx, fe.ry);
    const rg = m.createRadialGradient(0, 0, 0, 0, 0, 1.2);
    rg.addColorStop(0, 'rgba(0,0,0,1)');
    rg.addColorStop(0.78, 'rgba(0,0,0,1)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = rg;
    m.beginPath();
    m.arc(0, 0, 1.2, 0, Math.PI * 2);
    m.fill();
  }

  /** Applies the standard text settings to a context. */
  function prepText(ctx, G) {
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.font = G.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  /**
   * Draws the still portrait once onto the off-screen "base" canvas:
   * first the soft colour wash (one pixel per cell, smoothly enlarged),
   * then every character in its own colour.
   */
  function renderBase(G) {
    // Colour wash: a tiny cols × rows image, scaled up with smoothing.
    const tiny = makeCanvas(G.cols, G.rows);
    const tctx = tiny.getContext('2d');
    const img = tctx.createImageData(G.cols, G.rows);
    for (let i = 0; i < G.n; i++) {
      img.data[i * 4] = G.rgb[i * 3];
      img.data[i * 4 + 1] = G.rgb[i * 3 + 1];
      img.data[i * 4 + 2] = G.rgb[i * 3 + 2];
      img.data[i * 4 + 3] = Math.round(255 * G.alpha[i] * CONFIG.cellFill);
    }
    tctx.putImageData(img, 0, 0);
    const u = state.under.getContext('2d');
    u.clearRect(0, 0, state.under.width, state.under.height);
    u.imageSmoothingEnabled = true;
    u.imageSmoothingQuality = 'high';
    u.drawImage(tiny, 0, 0, state.under.width, state.under.height);

    // Characters, drawn FAST. All characters in a monospace font have the
    // same width, and the font size is chosen so that width equals one cell.
    // So a whole row of the picture is drawn with ONE text call (about 150
    // calls instead of tens of thousands), in white; then every character is
    // coloured in one step with its own cell's colour.
    const d = G.dpr;
    const bw = state.base.width;
    const bh = state.base.height;
    const glyphs = makeCanvas(bw, bh);
    const gctx = glyphs.getContext('2d');
    prepText(gctx, G);
    gctx.fillStyle = '#fff';
    gctx.textAlign = 'left';
    // Browsers round character widths slightly at tiny sizes, so a long row
    // can drift. Measure the drift and draw each row in segments short enough
    // that every character stays within its cell (usually ~70 characters).
    const measured = gctx.measureText('M'.repeat(G.cols)).width / G.cols;
    const drift = Math.abs(measured - G.cellW);
    const seg = drift < 1e-6 ? G.cols : clamp(Math.floor((0.2 * G.cellW) / drift), 1, G.cols);
    for (let row = 0; row < G.rows; row++) {
      const y = (row + 0.5) * G.cellH;
      const base = row * G.cols;
      for (let c0 = 0; c0 < G.cols; c0 += seg) {
        const text = G.chars.slice(base + c0, base + Math.min(G.cols, c0 + seg)).join('');
        if (text.trim()) gctx.fillText(text, c0 * G.cellW + (G.cellW - measured) / 2, y);
      }
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    G.textCalls = G.rows * Math.ceil(G.cols / seg);
    // Colour all glyphs at once: one pixel per cell, enlarged without smoothing.
    const colors = makeCanvas(G.cols, G.rows);
    const cctx = colors.getContext('2d');
    const cimg = cctx.createImageData(G.cols, G.rows);
    const boost = CONFIG.glyphBoost;
    for (let i = 0; i < G.n; i++) {
      cimg.data[i * 4] = G.rgb[i * 3] * boost;
      cimg.data[i * 4 + 1] = G.rgb[i * 3 + 1] * boost;
      cimg.data[i * 4 + 2] = G.rgb[i * 3 + 2] * boost;
      cimg.data[i * 4 + 3] = 255 * G.alpha[i];
    }
    cctx.putImageData(cimg, 0, 0);
    gctx.globalCompositeOperation = 'source-in';
    gctx.imageSmoothingEnabled = false;
    gctx.drawImage(colors, 0, 0, bw, bh);

    const ctx = state.baseCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, bw, bh);
    ctx.drawImage(state.under, 0, 0);
    ctx.drawImage(glyphs, 0, 0);

    renderClosedEyes(G, img, tctx, tiny);
  }

  /**
   * Builds a copy of the portrait with the eyes closed. Only the small
   * areas around the eyes are redrawn: the open-eye cells get eyelid-coloured
   * characters and a dark lash line. A blink then simply reveals this copy
   * over the eyes, top-down like a real eyelid, and hides it again.
   */
  function renderClosedEyes(G, img, tctx, tiny) {
    // 1. Colour wash with eyelid colours in the eye cells.
    for (const cell of G.eyeCells) {
      const c = cell.isLash ? cell.lidRGB.map((v, k) => lerp(v, cell.lashRGB[k], 0.5)) : cell.lidRGB;
      img.data[cell.i * 4] = c[0];
      img.data[cell.i * 4 + 1] = c[1];
      img.data[cell.i * 4 + 2] = c[2];
    }
    tctx.putImageData(img, 0, 0);
    const closedUnder = makeCanvas(state.closed.width, state.closed.height);
    const cu = closedUnder.getContext('2d');
    cu.imageSmoothingEnabled = true;
    cu.imageSmoothingQuality = 'high';
    cu.drawImage(tiny, 0, 0, closedUnder.width, closedUnder.height);

    const ctx = state.closed.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, state.closed.width, state.closed.height);
    ctx.drawImage(state.base, 0, 0);

    // 2. Redraw each eye region (eye cells + a 2-cell margin) from scratch.
    const d = G.dpr;
    const byIndex = new Map(G.eyeCells.map((c) => [c.i, c]));
    G.eyeRegions = G.eyeBounds.map((bnd, eyeIndex) => {
      const cells = G.eyeCells.filter((c) => c.eye === eyeIndex);
      const c0 = Math.max(0, Math.min(...cells.map((c) => c.col)) - 2);
      const c1 = Math.min(G.cols - 1, Math.max(...cells.map((c) => c.col)) + 2);
      const r0 = Math.max(0, Math.min(...cells.map((c) => c.row)) - 2);
      const r1 = Math.min(G.rows - 1, Math.max(...cells.map((c) => c.row)) + 2);
      const x = Math.floor(c0 * G.cellW * d);
      const y = Math.floor(r0 * G.cellH * d);
      const w = Math.ceil((c1 + 1) * G.cellW * d) - x;
      const h = Math.ceil((r1 + 1) * G.cellH * d) - y;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(x, y, w, h);
      ctx.drawImage(closedUnder, x, y, w, h, x, y, w, h);
      prepText(ctx, G);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x / d, y / d, w / d, h / d);
      ctx.clip();
      for (let row = Math.max(0, r0 - 1); row <= Math.min(G.rows - 1, r1 + 1); row++) {
        for (let col = Math.max(0, c0 - 1); col <= Math.min(G.cols - 1, c1 + 1); col++) {
          const i = row * G.cols + col;
          const eyeCell = byIndex.get(i);
          const ch = eyeCell ? eyeCell.closedChar : G.chars[i];
          if (ch === ' ' || G.alpha[i] < 0.01) continue;
          ctx.fillStyle = eyeCell ? eyeCell.closedColor : G.colorStr[i];
          ctx.fillText(ch, (col + 0.5) * G.cellW, (row + 0.5) * G.cellH);
        }
      }
      ctx.restore();

      // Lid positions in canvas pixels.
      const toPx = (yy) => ((yy - state.crop.y) / state.crop.h) * G.h * d;
      return { x, y, w, h, yt: toPx(bnd.yt), yb: toPx(bnd.yb), m: toPx(bnd.m) };
    });
  }

  /** (Re)builds everything for the current screen size. */
  function rebuild() {
    if (!state.source) return;
    const t0 = performance.now();
    const L = computeLayout();
    const G = buildGrid(L);
    state.grid = G;
    setupCanvases(G);
    // Tell the floating specks where the face is on screen (after layout).
    requestAnimationFrame(() => {
      const r = els.canvas.getBoundingClientRect();
      const fe = G.faceEllipse;
      particles.face = { x: r.left + fe.x, y: r.top + fe.y, rx: fe.rx * 1.05, ry: fe.ry * 1.05 };
    });
    renderBase(G);
    state.buildMs = Math.round(performance.now() - t0); // time to generate the picture
    sparkles.length = 0;
    if (state.intro) {
      // Screen changed mid-opening (rotation, toolbar): continue from the same moment.
      const now = performance.now();
      const elapsed = state.intro.started ? now - state.intro.start : 0;
      const frames = state.intro.frames;
      setupIntro(G, now);
      Object.assign(state.intro, { started: elapsed > 0, start: now - elapsed, frames });
    }
    drawPortrait(performance.now());
  }

  /* ==========================================================================
   * 8. ANIMATION
   * ======================================================================== */

  /** Returns how closed the eyelids are right now (0 = open, 1 = closed). */
  function blinkClosure(now) {
    if (state.forcedClosure !== null) return state.forcedClosure;
    const b = blink;
    if (!b.active) {
      // First run, or returning to the tab after a long pause: reschedule.
      if (b.next === 0 || now - b.next > 3000) b.next = now + rand(CONFIG.blink.minGap, CONFIG.blink.maxGap);
      if (now < b.next) return 0;
      b.active = true;
      b.start = now;
      // Small natural variation in speed for every blink.
      const v = rand(0.85, 1.2);
      b.durations = { close: CONFIG.blink.close * v, hold: CONFIG.blink.hold * rand(0.7, 1.4), open: CONFIG.blink.open * v };
    }
    const { close, hold, open } = b.durations;
    const t = now - b.start;
    if (t < close) { const x = t / close; return x * x; }        // lid accelerates down
    if (t < close + hold) return 1;
    if (t < close + hold + open) {                                // and eases open
      const x = (t - close - hold) / open;
      return (1 - x) * (1 - x);
    }
    // Blink finished: schedule the next one at an irregular interval.
    b.active = false;
    if (!b.pendingDouble && Math.random() < CONFIG.blink.doubleChance) {
      b.pendingDouble = true;
      b.next = now + rand(140, 260);
    } else {
      b.pendingDouble = false;
      b.next = now + rand(CONFIG.blink.minGap, CONFIG.blink.maxGap);
    }
    return 0;
  }

  /** Clears one cell on the main canvas and restores its colour wash. */
  function restoreCell(ctx, G, x, y) {
    const d = G.dpr;
    const sx = Math.floor(x * d);
    const sy = Math.floor(y * d);
    const sw = Math.ceil((x + G.cellW) * d) - sx;
    const sh = Math.ceil((y + G.cellH) * d) - sy;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(sx, sy, sw, sh);
    ctx.drawImage(state.under, sx, sy, sw, sh, sx, sy, sw, sh);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  /**
   * Blink: reveals the closed-eye copy over each eye. The upper lid comes
   * down and the lower lid rises slightly until they meet, so the eye area
   * changes smoothly and nothing outside the eyes moves.
   */
  function drawEyelids(ctx, G, c) {
    if (c <= 0.02 || !G.eyeRegions) return;
    const a = Math.min(1, c * 1.8); // cross-fade amount
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const E of G.eyeRegions) {
      const upper = E.yt + c * (E.m - E.yt);
      const lower = E.yb - c * (E.yb - E.m);
      ctx.save();
      ctx.beginPath();
      if (c >= 0.97) {
        ctx.rect(E.x, E.y, E.w, E.h);
      } else {
        ctx.rect(E.x, E.y, E.w, Math.max(0, upper - E.y));
        ctx.rect(E.x, lower, E.w, Math.max(0, E.y + E.h - lower));
      }
      ctx.clip();
      // Exact cross-fade between the open and the closed eye:
      // clear, add (1 - a) × open, then add a × closed.
      ctx.clearRect(E.x, E.y, E.w, E.h);
      ctx.globalAlpha = 1 - a;
      ctx.drawImage(state.base, E.x, E.y, E.w, E.h, E.x, E.y, E.w, E.h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.drawImage(state.closed, E.x, E.y, E.w, E.h, E.x, E.y, E.w, E.h);
      ctx.restore();
    }
    ctx.restore();
  }

  /** Occasional soft character changes outside the face. */
  function updateAndDrawSparkles(ctx, G, now, dt) {
    if (state.reducedMotion || !G.candidates.length) return;
    sparkleBudget += (dt / 1000) * (G.candidates.length / 1000) * CONFIG.sparkle.perSecondPer1000Cells;
    while (sparkleBudget >= 1) {
      sparkleBudget -= 1;
      if (sparkles.length >= CONFIG.sparkle.max) continue;
      const i = G.candidates[(Math.random() * G.candidates.length) | 0];
      const base = G.rampIdx[i];
      const alt = state.ramp[clamp(base + (Math.random() < 0.5 ? -1 : 1) * ((1 + Math.random() * 3) | 0), 1, state.ramp.length - 1)];
      sparkles.push({ i, alt, start: now, life: CONFIG.sparkle.life * rand(0.7, 1.3) });
    }

    for (let k = sparkles.length - 1; k >= 0; k--) {
      const s = sparkles[k];
      const p = (now - s.start) / s.life;
      if (p >= 1) { sparkles.splice(k, 1); continue; }
      const i = s.i;
      const col = i % G.cols;
      const row = (i / G.cols) | 0;
      const x = col * G.cellW;
      const y = row * G.cellH;
      const e = Math.sin(Math.PI * p);        // 0 → 1 → 0, smooth cross-fade
      const a = G.alpha[i];
      const boost = CONFIG.glyphBoost;
      const r = Math.min(255, G.rgb[i * 3] * boost);
      const g = Math.min(255, G.rgb[i * 3 + 1] * boost);
      const b = Math.min(255, G.rgb[i * 3 + 2] * boost);
      restoreCell(ctx, G, x, y);
      ctx.fillStyle = rgba(r, g, b, a * (1 - e));
      ctx.fillText(G.chars[i], x + G.cellW / 2, y + G.cellH / 2);
      ctx.fillStyle = rgba(lerp(r, 255, 0.6 * e), lerp(g, 250, 0.6 * e), lerp(b, 235, 0.6 * e), a * e);
      ctx.fillText(s.alt, x + G.cellW / 2, y + G.cellH / 2);
    }
  }

  /**
   * Twinkles: small star-like glints that appear and fade on the bright parts
   * of the background (lights, gold decoration, flowers). Never on the face.
   */
  const glints = [];
  let glintBudget = 0;
  function updateAndDrawGlints(ctx, G, now, dt) {
    if (state.reducedMotion || !G.brightCells.length) return;
    const perSecond = CONFIG.glints.perMegapixel * (G.w * G.h) / 1e6 + CONFIG.glints.base;
    glintBudget += (dt / 1000) * perSecond;
    while (glintBudget >= 1) {
      glintBudget -= 1;
      if (glints.length >= CONFIG.glints.max) continue;
      glints.push({
        i: G.brightCells[(Math.random() * G.brightCells.length) | 0],
        start: now,
        life: rand(900, 1700),
        size: rand(2.2, 4.2),
        ch: Math.random() < 0.6 ? '+' : '*',
      });
    }
    if (!glints.length) return;
    const fontPx = Math.min(G.cellW / state.advance, G.cellH);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = glints.length - 1; k >= 0; k--) {
      const s = glints[k];
      const p = (now - s.start) / s.life;
      if (p >= 1) { glints.splice(k, 1); continue; }
      const e = Math.pow(Math.sin(Math.PI * p), 2);
      const col = s.i % G.cols;
      const row = (s.i / G.cols) | 0;
      ctx.font = `${CONFIG.fontWeight} ${(fontPx * s.size).toFixed(1)}px ${CONFIG.fontFamily}`;
      ctx.fillStyle = `rgba(255,240,205,${(0.85 * e).toFixed(3)})`;
      ctx.fillText(s.ch, (col + 0.5) * G.cellW, (row + 0.5) * G.cellH);
    }
    ctx.restore();
  }

  /** Shimmer band + slow colour wash: brightens everything except the face. */
  function drawEffects(now) {
    const g = state.fxCtx;
    const W = state.fx.width;
    const H = state.fx.height;
    g.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);

    // Slow colour breathing between the photo's two main hues.
    const k = state.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 5200);
    const top = state.palette.top;
    const bottom = state.palette.bottom;
    const wash = g.createLinearGradient(0, 0, W * 0.4, H);
    wash.addColorStop(0, rgba(top[0], top[1], top[2], 0.06 + 0.07 * k));
    wash.addColorStop(1, rgba(bottom[0], bottom[1], bottom[2], 0.06 + 0.07 * (1 - k)));
    g.fillStyle = wash;
    g.fillRect(0, 0, W, H);

    // A soft band of light that sweeps diagonally across now and then.
    if (!state.reducedMotion) {
      const ts = Math.max(0, now - state.shimmerOffset);
      const p = ((ts % CONFIG.shimmer.period) / CONFIG.shimmer.period) / CONFIG.shimmer.travel;
      if (p < 1) {
        const ux = 0.88, uy = 0.48;                // direction of travel
        const band = Math.max(W, H) * 0.16;
        const len = W * ux + H * uy;
        const s = -band + p * (len + 2 * band);
        const gr = g.createLinearGradient((s - band) * ux, (s - band) * uy, (s + band) * ux, (s + band) * uy);
        gr.addColorStop(0, 'rgba(255,248,232,0)');
        gr.addColorStop(0.5, `rgba(255,248,232,${CONFIG.shimmer.strength})`);
        gr.addColorStop(1, 'rgba(255,248,232,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      }
    }

    // Soft bloom of light when the opening shot completes.
    if (state.bloomStart) {
      const bp = (now - state.bloomStart) / 450;
      if (bp >= 1) {
        state.bloomStart = 0;
      } else {
        const fe = state.grid.faceEllipse;
        const bx = (fe.x / state.grid.w) * W;
        const by = (fe.y / state.grid.h) * H;
        const bloom = g.createRadialGradient(bx, by, 0, bx, by, Math.max(W, H) * 0.75);
        const a = 0.55 * Math.pow(1 - bp, 2);
        bloom.addColorStop(0, `rgba(255,246,225,${a.toFixed(3)})`);
        bloom.addColorStop(1, 'rgba(255,246,225,0)');
        g.fillStyle = bloom;
        g.fillRect(0, 0, W, H);
      }
    }

    // Remove the face area from the effect layer…
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(state.mask, 0, 0);

    // …and apply it with "screen" blending, which can only brighten.
    const ctx = state.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(state.fx, 0, 0, els.canvas.width, els.canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------------
   * CINEMATIC OPENING
   * Thousands of characters stream in from all sides (and a few drop in
   * from the "camera"), leave light trails, and land on their own spot in
   * the picture. Each cell of the portrait appears the moment its character
   * arrives: the outer background first, the face last. The view slowly
   * pulls back, then a soft bloom and a light sweep finish the shot.
   * ---------------------------------------------------------------------- */
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function setupIntro(G, now) {
    const cfg = CONFIG.intro;
    const n = G.n;
    const sp = Math.max(0.1, cfg.speed || 1);
    const I = { start: now, setupAt: now, dur: cfg.duration / 1000 / sp, fade: cfg.fade / sp };

    // When each cell appears (seconds): far from the face early, face last.
    I.delay = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = G.dist[i] / G.maxDist;
      I.delay[i] = (cfg.firstArrival + (1 - f) * cfg.assemble * 0.6 + Math.random() * cfg.assemble * 0.4) / sp;
    }

    // Flying characters, each aimed at one cell.
    const count = clamp(Math.round((G.w * G.h) / 450), 300, LOW_POWER ? Math.round(cfg.flyers * 0.45) : cfg.flyers);
    const half = Math.max(1, (state.ramp.length / 2) | 0);
    const cx0 = G.w / 2;
    const cy0 = G.h / 2;
    const reach = Math.hypot(G.w, G.h) / 2;
    I.fly = [];
    for (let k = 0; k < count; k++) {
      let i = (Math.random() * n) | 0;
      for (let tries = 0; tries < 4 && G.chars[i] === ' '; tries++) i = (Math.random() * n) | 0;
      const col = i % G.cols;
      const row = (i / G.cols) | 0;
      const tx = (col + 0.5) * G.cellW;
      const ty = (row + 0.5) * G.cellH;
      const arrive = I.delay[i];
      const t0 = Math.max(0.02, arrive - rand(cfg.travel[0], cfg.travel[1]) / sp);
      const f = { i, tx, ty, t0, d: arrive - t0, ch: state.ramp[half + ((Math.random() * half) | 0)] };
      if (Math.random() < 0.18) {
        // Drops in from the camera: starts large near its spot and shrinks into place.
        f.sx = tx + rand(-0.08, 0.08) * G.w;
        f.sy = ty + rand(-0.08, 0.08) * G.h;
        f.cx = (f.sx + tx) / 2;
        f.cy = (f.sy + ty) / 2;
        f.s0 = rand(6, 11);
      } else {
        // Streams in from outside the screen, along a gentle curve.
        const a = rand(0, Math.PI * 2);
        const r = reach * rand(1.05, 1.5);
        f.sx = cx0 + Math.cos(a) * r;
        f.sy = cy0 + Math.sin(a) * r;
        const bend = rand(-0.35, 0.35);
        f.cx = (f.sx + tx) / 2 - (ty - f.sy) * bend;
        f.cy = (f.sy + ty) / 2 + (tx - f.sx) * bend;
        f.s0 = rand(1.8, 4.2);
      }
      I.fly.push(f);
    }

    // Reveal mask (one pixel per cell), the masked picture, and the trails.
    I.mask = makeCanvas(G.cols, G.rows);
    I.maskCtx = I.mask.getContext('2d');
    I.maskData = I.maskCtx.createImageData(G.cols, G.rows);
    for (let k = 0; k < I.maskData.data.length; k += 4) {
      I.maskData.data[k] = 255; I.maskData.data[k + 1] = 255; I.maskData.data[k + 2] = 255;
    }
    // The opening lasts only a second and is all motion, so it is composed at
    // half resolution (about 4× less work per frame); the sharp picture takes
    // over the moment it ends.
    const hw = Math.max(1, els.canvas.width >> 1);
    const hh = Math.max(1, els.canvas.height >> 1);
    I.trail = makeCanvas(hw, hh);
    I.trailCtx = I.trail.getContext('2d');
    I.view = makeCanvas(hw, hh);
    I.viewCtx = I.view.getContext('2d');
    I.baseHalf = makeCanvas(hw, hh);
    const bh2 = I.baseHalf.getContext('2d');
    bh2.imageSmoothingQuality = 'high';
    bh2.drawImage(state.base, 0, 0, hw, hh);

    state.intro = I;
    document.body.classList.remove('intro-done');
    document.body.classList.add('intro-playing');
  }

  function finishIntro(now) {
    const I = state.intro;
    if (I) state.introStats = { lag: Math.round(I.setupLag || 0), frames: I.frames || 0, fps: Math.round(((I.frames || 0) / Math.max(0.001, (now - I.start) / 1000)) * 10) / 10 };
    state.intro = null;
    state.bloomStart = now;          // soft flash of light when the shot completes
    state.shimmerOffset = now - 200; // and a light sweep right after
    document.body.classList.remove('intro-playing');
    document.body.classList.add('intro-done');
  }

  function drawIntro(ctx, G, now) {
    const I = state.intro;
    // The clock starts on the first drawn frame and runs in real time, so a
    // slow device never stretches the opening (it only pauses if the tab was hidden).
    if (!I.started) { I.started = true; I.start = now; I.setupLag = now - I.setupAt; }
    if (I.last && now - I.last > 1000) I.start += now - I.last - 33; // tab was hidden
    I.last = now;
    I.frames = (I.frames || 0) + 1;
    const t = (now - I.start) / 1000;
    const bw = els.canvas.width;
    const bh = els.canvas.height;

    // 1. Which cells have appeared so far (each fades in quickly).
    const data = I.maskData.data;
    for (let i = 0; i < G.n; i++) {
      const a = (t - I.delay[i]) / I.fade;
      data[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
    }
    I.maskCtx.putImageData(I.maskData, 0, 0);

    // 2. Flying characters with fading light trails.
    const T = I.trailCtx;
    const tw = I.trail.width;
    const k = tw / G.w;
    T.setTransform(1, 0, 0, 1, 0, 0);
    T.globalCompositeOperation = 'destination-out';
    T.fillStyle = 'rgba(0,0,0,0.3)';
    T.fillRect(0, 0, tw, I.trail.height);
    T.globalCompositeOperation = 'source-over';
    T.font = G.font;
    T.textAlign = 'center';
    T.textBaseline = 'middle';
    for (const f of I.fly) {
      const p = (t - f.t0) / f.d;
      if (p < 0 || p > 1) continue;
      const e = easeOutCubic(p);
      const u = 1 - e;
      const x = u * u * f.sx + 2 * u * e * f.cx + e * e * f.tx;
      const y = u * u * f.sy + 2 * u * e * f.cy + e * e * f.ty;
      const sc = lerp(f.s0, 1, e);
      const a = Math.min(1, p * 6) * (p > 0.9 ? (1 - p) * 10 : 1);
      const c = f.i * 3;
      const m = e * e; // colour shifts from warm white to the cell's own colour
      T.fillStyle = rgba(lerp(255, G.rgb[c] * CONFIG.glyphBoost, m), lerp(240, G.rgb[c + 1] * CONFIG.glyphBoost, m), lerp(205, G.rgb[c + 2] * CONFIG.glyphBoost, m), a);
      T.setTransform(k * sc, 0, 0, k * sc, x * k, y * k);
      T.fillText(p > 0.8 ? G.chars[f.i] : f.ch, 0, 0);
    }

    // 3. Compose with a slow camera pull-back centred on the face.
    const V = I.viewCtx;
    const vw = I.view.width;
    const vh = I.view.height;
    V.globalCompositeOperation = 'source-over';
    V.clearRect(0, 0, vw, vh);
    V.drawImage(I.baseHalf, 0, 0);
    V.globalCompositeOperation = 'destination-in';  // keep only the cells that have arrived
    V.imageSmoothingEnabled = false;                 // crisp, cell by cell
    V.drawImage(I.mask, 0, 0, vw, vh);
    V.imageSmoothingEnabled = true;
    V.globalCompositeOperation = 'lighter';
    V.drawImage(I.trail, 0, 0);
    V.globalCompositeOperation = 'source-over';

    const zoom = 1 + CONFIG.intro.zoom * (1 - easeInOutCubic(clamp(t / I.dur, 0, 1)));
    const fx = G.faceCss.x * G.dpr;
    const fy = G.faceCss.y * G.dpr;
    ctx.setTransform(zoom, 0, 0, zoom, fx * (1 - zoom), fy * (1 - zoom));
    ctx.drawImage(I.view, 0, 0, bw, bh);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (t >= I.dur) finishIntro(now);
  }

  /** Debug overlay (index.html?debug): eye ellipses, eye cells and face area. */
  function drawDebug(ctx, G) {
    const crop = state.crop;
    const sx = G.w / crop.w;
    const sy = G.h / crop.h;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,255,120,0.8)';
    G.eyeCells.forEach((c) => ctx.strokeRect(c.x + 0.5, c.y + 0.5, G.cellW - 1, G.cellH - 1));
    ctx.strokeStyle = 'rgba(255,60,60,0.95)';
    state.eyes.list.forEach((e) => {
      ctx.beginPath();
      ctx.ellipse((e.x - crop.x) * sx, (e.y - crop.y) * sy, (state.eyes.w / 2) * sx, (state.eyes.h / 2) * sy, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
    const fe = G.faceEllipse;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,220,0,0.8)';
    ctx.beginPath();
    ctx.ellipse(fe.x, fe.y, fe.rx, fe.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Draws one complete frame of the portrait. */
  function drawPortrait(now) {
    const G = state.grid;
    const ctx = state.ctx;
    if (!G || !ctx) return;
    const dt = state.lastTick ? Math.min(100, now - state.lastTick) : 16;
    state.lastTick = now;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);

    if (state.intro) {
      drawIntro(ctx, G, now);
      if (state.intro) return; // still playing; the normal effects start afterwards
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(state.base, 0, 0);
    prepText(ctx, G);
    updateAndDrawSparkles(ctx, G, now, dt);
    drawEyelids(ctx, G, blinkClosure(now));
    drawEffects(now);
    prepText(ctx, G);
    updateAndDrawGlints(ctx, G, now, dt);
    if (DEBUG) {
      prepText(ctx, G);
      drawDebug(ctx, G);
    }
  }

  /* ==========================================================================
   * 9. BACKGROUND PARTICLES (tiny drifting characters)
   * ======================================================================== */
  const particles = {
    items: [],
    ctx: null,
    w: 0,
    h: 0,
    colors: [[150, 220, 210], [255, 214, 140], [255, 175, 185], [255, 244, 220]],
    face: null,   // face area in screen pixels; specks fade out there

    init() {
      const c = $('#fx-particles');
      if (!c) return;
      this.canvas = c;
      this.ctx = c.getContext('2d');
      this.resize();
    },

    resize() {
      if (!this.ctx) return;
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = this.w;    // 1× resolution is plenty for soft particles
      this.canvas.height = this.h;
      const count = clamp(Math.round((this.w * this.h) / 26000), 14, LOW_POWER ? 34 : 64);
      const glyphs = ".:+*'`";
      this.items = Array.from({ length: count }, () => ({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        size: [10, 13, 16][(Math.random() * 3) | 0],
        speed: rand(5, 16),
        sway: rand(6, 20),
        phase: rand(0, Math.PI * 2),
        alpha: rand(0.22, 0.6),
        ch: glyphs[(Math.random() * glyphs.length) | 0],
        color: (Math.random() * 4) | 0,
      })).sort((a, b) => a.size - b.size);
      this.draw(performance.now(), 0);
    },

    draw(now, dt) {
      const g = this.ctx;
      if (!g) return;
      g.clearRect(0, 0, this.w, this.h);
      let font = 0;
      for (const p of this.items) {
        if (!state.reducedMotion) {
          p.y -= (p.speed * dt) / 1000;
          if (p.y < -20) { p.y = this.h + 20; p.x = Math.random() * this.w; }
        }
        if (p.size !== font) {
          font = p.size;
          g.font = `${font}px ui-monospace, Menlo, Consolas, monospace`;
        }
        const x = p.x + (state.reducedMotion ? 0 : Math.sin(now / 3000 + p.phase) * p.sway);
        const tw = state.reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(now / 1700 + p.phase * 3);
        // Fade out over the face so nothing ever covers the facial features.
        let keep = 1;
        if (this.face) {
          const fe = Math.hypot((x - this.face.x) / this.face.rx, (p.y - this.face.y) / this.face.ry);
          keep = smoothstep(1.0, 1.5, fe);
          if (keep <= 0) continue;
        }
        const c = this.colors[p.color];
        g.fillStyle = rgba(c[0], c[1], c[2], p.alpha * tw * keep);
        g.fillText(p.ch, x, p.y);
      }
    },
  };

  /* ==========================================================================
   * 10. MAIN LOOP (one requestAnimationFrame for everything visual)
   * ======================================================================== */
  let lastBgTick = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    // Run at full speed only while the intro or a blink is happening,
    // otherwise cap the frame rate to save battery.
    const busy = !!state.intro || blink.active || (blink.next && blink.next - now < 30);
    if (!busy && now - state.lastFrame < 1000 / state.fps - 1) return;
    state.lastFrame = now;

    const dt = lastBgTick ? Math.min(100, now - lastBgTick) : 16;
    lastBgTick = now;
    if (!state.reducedMotion) particles.draw(now, dt);
    if (state.ready) {
      const t0 = performance.now();
      drawPortrait(now);
      // Average drawing time per frame (ms), visible via asciiPortrait.state.frameMs
      state.frameMs = state.frameMs ? state.frameMs * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0;
    }
  }

  /* ==========================================================================
   * 11. MUSIC (independent from the animation)
   * ======================================================================== */
  function initAudio() {
    const audio = $('#bgm');
    const ui = $('#music');
    const toggle = $('#music-toggle');
    const mute = $('#music-mute');
    const volume = $('#music-volume');
    const hint = $('#music-hint');
    if (!audio || !ui) return;

    let status = 'loading';
    let userPaused = false;
    let hintTimer = 0;

    audio.loop = true;
    audio.volume = CONFIG.audio.volume;
    if (volume) volume.value = String(Math.round(CONFIG.audio.volume * 100));

    function setStatus(s) {
      status = s;
      ui.dataset.state = s;
      const playing = s === 'playing';
      toggle.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
      if (s === 'error') {
        toggle.disabled = true;
        mute.disabled = true;
        ui.title = 'Music file not found (audio/anik.mp3)';
      }
    }

    function syncMute() {
      ui.dataset.muted = String(audio.muted);
      mute.setAttribute('aria-pressed', String(audio.muted));
      mute.setAttribute('aria-label', audio.muted ? 'Unmute music' : 'Mute music');
    }

    function showHint() {
      if (!hint) return;
      hint.textContent = (coarsePointer ? 'Tap' : 'Click') + ' anywhere to start the music ♪';
      hint.hidden = false;
      requestAnimationFrame(() => hint.classList.add('is-visible'));
      clearTimeout(hintTimer);
      hintTimer = setTimeout(hideHint, 7000);
    }

    function hideHint() {
      if (!hint) return;
      hint.classList.remove('is-visible');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => { hint.hidden = true; }, 450);
    }

    // After the browser blocked autoplay, the first tap/click/key starts it.
    // (Only real taps, clicks and key presses count as permission for sound.)
    const gestureEvents = ['pointerdown', 'mousedown', 'pointerup', 'touchend', 'click', 'keydown'];
    function onGesture(e) {
      if (e.target && e.target.closest && e.target.closest('#music')) return; // the buttons handle themselves
      if (userPaused || status !== 'blocked') return;
      attemptPlay();
    }
    function bindGesture() {
      gestureEvents.forEach((t) => window.addEventListener(t, onGesture, { capture: true, passive: true }));
    }
    function unbindGesture() {
      gestureEvents.forEach((t) => window.removeEventListener(t, onGesture, { capture: true }));
    }

    function markError() {
      setStatus('error');
      hideHint();
      unbindGesture();
      console.warn('Background music could not be loaded. Check that audio/anik.mp3 exists (file names are case-sensitive).');
    }

    /** Tries to start playback. Never tries to bypass browser autoplay rules. */
    function attemptPlay() {
      if (status === 'error') return;
      let p;
      try { p = audio.play(); } catch (err) { p = Promise.reject(err); }
      Promise.resolve(p)
        .then(() => {
          setStatus('playing');
          hideHint();
          unbindGesture();
        })
        .catch((err) => {
          const name = err && err.name;
          if (name === 'NotAllowedError') {
            // Autoplay with sound was blocked: wait politely for the visitor.
            if (status !== 'blocked') {
              setStatus('blocked');
              showHint();
              bindGesture();
            }
          } else if (name === 'AbortError') {
            // play() was interrupted by pause(); nothing to do.
          } else if (audio.error || name === 'NotSupportedError') {
            markError();
          }
        });
    }

    toggle.addEventListener('click', () => {
      if (status === 'playing') {
        userPaused = true;
        audio.pause();
      } else {
        userPaused = false;
        attemptPlay();
      }
    });

    mute.addEventListener('click', () => {
      audio.muted = !audio.muted;
      if (status === 'blocked' && !userPaused) attemptPlay(); // this click counts as permission
    });

    if (volume) {
      volume.addEventListener('input', () => {
        audio.volume = Number(volume.value) / 100;
        if (audio.volume > 0 && audio.muted) audio.muted = false;
      });
    }

    audio.addEventListener('playing', () => setStatus('playing'));
    audio.addEventListener('pause', () => { if (status === 'playing') setStatus('paused'); });
    audio.addEventListener('volumechange', syncMute);
    audio.addEventListener('error', markError);

    syncMute();
    setStatus('loading');
    if (audio.error) markError();
    else attemptPlay(); // try to start straight away — no welcome screen
  }

  /* ==========================================================================
   * 12. MESSAGES + FILE:// FALLBACK
   * ======================================================================== */
  function showMessage(html) {
    document.body.classList.add('intro-done');
    els.message.innerHTML = html;
    els.message.hidden = false;
    els.canvas.style.display = 'none';
  }

  /**
   * When index.html is opened straight from disk, some browsers (Chrome,
   * Edge) refuse to let scripts read image pixels. In that case only, a
   * base64 copy of the photo (images/portrait-embedded.js) is used.
   * It is checked against the real photo's size so an outdated copy is
   * never shown after the photo has been replaced.
   */
  async function loadEmbeddedCopy(original) {
    if (location.protocol !== 'file:') throw Object.assign(new Error('Pixels unreadable'), { code: 'tainted' });
    try {
      await loadScript(CONFIG.image.embeddedScript);
    } catch (err) {
      throw Object.assign(new Error('No embedded copy'), { code: 'file' });
    }
    const emb = window.PORTRAIT_EMBEDDED;
    if (!emb || !emb.dataUrl) throw Object.assign(new Error('No embedded copy'), { code: 'file' });
    if (emb.width !== original.naturalWidth || emb.height !== original.naturalHeight) {
      throw Object.assign(new Error('Embedded copy is out of date'), { code: 'file' });
    }
    return loadImage(emb.dataUrl);
  }

  function messageFor(err) {
    if (err && err.code === 'missing') {
      return 'The portrait photo could not be found.<br>Place your photo at <code>images/portrait.jpg</code> (the name is case-sensitive).';
    }
    if (err && err.code === 'file') {
      return 'Your browser does not allow reading the photo when <code>index.html</code> is opened directly from a folder.<br>' +
        'Start a small local server instead (see README, “Run locally”), or regenerate <code>images/portrait-embedded.js</code> ' +
        'with <code>tools/embed-portrait.html</code>. On GitHub Pages this works automatically.';
    }
    return 'The portrait could not be displayed in this browser.';
  }

  /* ==========================================================================
   * 13. CALIBRATION HELPER (index.html?calibrate)
   *     Click both eyes on a new photo to get the CONFIG.eyes values.
   * ======================================================================== */
  function runCalibrator(img) {
    document.body.classList.add('is-calibrating', 'intro-done');
    const wrap = document.createElement('section');
    wrap.className = 'calibrator';
    wrap.innerHTML = `
      <h2>Eye calibration</h2>
      <p id="cal-step"></p>
      <canvas id="cal-canvas" aria-label="Photo for eye calibration"></canvas>
      <div class="calibrator__actions">
        <button type="button" id="cal-reset">Start again</button>
        <button type="button" id="cal-copy" disabled>Copy settings</button>
        <a href="./">View portrait</a>
      </div>
      <pre id="cal-output">// Your settings will appear here.</pre>
      <p>Paste the result over the <strong>eyes: { … }</strong> block near the top of <strong>script.js</strong>, save, and reload the page.
      Zoom the browser in for more precision.</p>`;
    document.body.appendChild(wrap);

    const canvas = $('#cal-canvas');
    const g = canvas.getContext('2d');
    const step = $('#cal-step');
    const out = $('#cal-output');
    const copyBtn = $('#cal-copy');
    let points = [];
    let scale = 1;

    function draw() {
      const maxW = Math.min(940, wrap.clientWidth - 8);
      scale = Math.min(maxW / img.naturalWidth, 2.5);
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Preview of the eyes, plus (dashed) the part a phone held upright shows.
      let eyes = null;
      if (points.length === 2) {
        const [a, b] = points[0].x <= points[1].x ? points : [points[1], points[0]];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        eyes = { list: [a, b], d, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, w: CONFIG.eyes.width * d, h: CONFIG.eyes.height * d };
      } else if (points.length === 0) {
        eyes = computeEyes(img);
      }
      if (eyes) {
        const R = computeRegion(img);
        const ph = R.h;
        const pw = Math.min(R.w, ph * (390 / 844));
        const crop = {
          x: clamp(eyes.mid.x - pw / 2, R.x, R.x + R.w - pw),
          y: R.y, w: pw, h: ph,
        };
        g.save();
        g.setLineDash([6, 5]);
        g.lineWidth = 2;
        g.strokeStyle = points.length === 2 ? 'rgba(255,220,0,0.95)' : 'rgba(255,255,255,0.55)';
        g.strokeRect(crop.x * scale, crop.y * scale, crop.w * scale, crop.h * scale);
        g.setLineDash([]);
        g.strokeStyle = points.length === 2 ? 'rgba(0,255,120,0.95)' : 'rgba(255,255,255,0.6)';
        eyes.list.forEach((e) => {
          g.beginPath();
          g.ellipse(e.x * scale, e.y * scale, (eyes.w / 2) * scale, (eyes.h / 2) * scale, 0, 0, Math.PI * 2);
          g.stroke();
        });
        g.restore();
      }
      points.forEach((p) => {
        g.fillStyle = '#ff3b3b';
        g.beginPath();
        g.arc(p.x * scale, p.y * scale, 4, 0, Math.PI * 2);
        g.fill();
      });

      step.innerHTML = points.length === 0
        ? 'Click the <strong>centre of the eye on the LEFT side of the picture</strong>. (Dashed shapes show the current settings.)'
        : points.length === 1
          ? 'Now click the <strong>centre of the eye on the RIGHT side of the picture</strong>.'
          : 'Done! Check that the green ellipses sit on the eyes (the yellow frame is what a phone shows), then copy the settings.';
    }

    function output() {
      const [a, b] = points[0].x <= points[1].x ? points : [points[1], points[0]];
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      const f = (v) => v.toFixed(4);
      out.textContent =
        'eyes: {\n' +
        `  left: { x: ${f(a.x / W)}, y: ${f(a.y / H)} },\n` +
        `  right: { x: ${f(b.x / W)}, y: ${f(b.y / H)} },\n` +
        `  width: ${CONFIG.eyes.width},\n` +
        `  height: ${CONFIG.eyes.height},\n` +
        '},';
      copyBtn.disabled = false;
    }

    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width / scale;
      const y = ((e.clientY - r.top) / r.height) * canvas.height / scale;
      if (points.length === 2) points = [];
      points.push({ x, y });
      if (points.length === 2) output();
      draw();
    });

    $('#cal-reset').addEventListener('click', () => {
      points = [];
      copyBtn.disabled = true;
      out.textContent = '// Your settings will appear here.';
      draw();
    });

    copyBtn.addEventListener('click', () => {
      const text = out.textContent;
      const done = () => { copyBtn.textContent = 'Copied ✓'; setTimeout(() => { copyBtn.textContent = 'Copy settings'; }, 1600); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy these settings:', text));
      } else {
        window.prompt('Copy these settings:', text);
      }
    });

    window.addEventListener('resize', draw);
    draw();
  }

  /* ==========================================================================
   * 14. START-UP
   * ======================================================================== */
  /**
   * Measures the real "ink coverage" of every candidate character in the
   * visitor's monospace font and returns a ramp of evenly spaced steps
   * (sparse → dense). This makes brightness mapping accurate on every OS.
   */
  function buildRamp() {
    if (!CONFIG.autoRamp) return CONFIG.ramp;
    try {
      const size = 40;
      const c = makeCanvas(size, size);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.font = `${CONFIG.fontWeight} ${size * 0.8}px ${CONFIG.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const candidates = [...new Set(CONFIG.ramp.replace(/\s/g, ''))];
      const measured = candidates.map((ch) => {
        g.clearRect(0, 0, size, size);
        g.fillStyle = '#000';
        g.fillText(ch, size / 2, size / 2);
        const d = g.getImageData(0, 0, size, size).data;
        let ink = 0;
        for (let k = 3; k < d.length; k += 4) ink += d[k];
        return { ch, ink };
      });
      const max = Math.max(...measured.map((m) => m.ink));
      if (!(max > 0)) return CONFIG.ramp;
      measured.forEach((m) => { m.ink /= max; });
      measured.sort((a, b) => a.ink - b.ink);

      // Pick the character closest to each evenly spaced target.
      const steps = CONFIG.rampSteps;
      const picked = new Map();
      for (let k = 1; k < steps; k++) {
        const target = k / (steps - 1);
        let best = null;
        for (const m of measured) {
          if (picked.has(m.ch)) continue;
          if (!best || Math.abs(m.ink - target) < Math.abs(best.ink - target)) best = m;
        }
        if (best) picked.set(best.ch, best.ink);
      }
      const sortedPicks = [...picked.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0]);
      return ' ' + sortedPicks.join('');
    } catch (err) {
      return CONFIG.ramp;
    }
  }

  function measureAdvance() {
    const c = document.createElement('canvas').getContext('2d');
    c.font = `${CONFIG.fontWeight} 100px ${CONFIG.fontFamily}`;
    const w = c.measureText('M'.repeat(100)).width / 10000; // average advance, very precise
    return w > 0.3 && w < 1 ? w : 0.6;
  }

  /**
   * Installable app. Browsers allow sound to start automatically when the
   * site is opened from the home screen / as an installed app (Chrome, Edge,
   * Android), so this is the one reliable way to get truly automatic music.
   */
  function initInstall() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const btn = $('#app-install');
    let deferred = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferred = e;
      if (btn) btn.hidden = false;
    });
    window.addEventListener('appinstalled', () => { if (btn) btn.hidden = true; });
    if (btn) {
      btn.addEventListener('click', () => {
        if (!deferred) return;
        deferred.prompt();
        deferred.userChoice.finally(() => { deferred = null; btn.hidden = true; });
      });
    }
  }

  async function start() {
    initInstall();
    els.stage = $('#stage');
    els.canvas = $('#ascii-canvas');
    els.message = $('#portrait-message');

    // Music first: autoplay is attempted immediately, independent of the image.
    initAudio();

    particles.init();
    document.body.classList.add('is-ready');
    requestAnimationFrame(loop);

    let img;
    try {
      img = await loadImage(CONFIG.image.src);
    } catch (err) {
      showMessage(messageFor(err));
      return;
    }

    if (CALIBRATE) {
      runCalibrator(img);
      return;
    }

    try {
      if (!canReadPixels(img)) img = await loadEmbeddedCopy(img);
      if (!canReadPixels(img)) throw Object.assign(new Error('Pixels unreadable'), { code: 'file' });

      state.source = img;
      state.advance = measureAdvance();
      state.ramp = buildRamp();
      state.eyes = computeEyes(img);
      state.region = computeRegion(img);
      state.palette = extractPalette(img, state.region);
      particles.colors = state.palette.lights.concat([[255, 244, 220]]);

      rebuild();
      lastSize = `${window.innerWidth}x${window.innerHeight}`;
      if (state.reducedMotion) document.body.classList.add('intro-done');
      else setupIntro(state.grid, performance.now());
      state.ready = true;
      els.canvas.classList.add('is-visible');
    } catch (err) {
      console.error(err);
      showMessage(messageFor(err));
    }
  }

  // Rebuild after resizing / rotating (debounced so it happens once).
  let resizeTimer = 0;
  let lastSize = '';
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const size = `${window.innerWidth}x${window.innerHeight}`;
      if (size === lastSize) return;
      lastSize = size;
      particles.resize();
      if (state.ready) rebuild();
    }, 160);
  });

  reducedMotionQuery.addEventListener && reducedMotionQuery.addEventListener('change', (e) => {
    state.reducedMotion = e.matches;
  });

  // "B" triggers a blink — handy for checking the eye alignment.
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey && state.ready && !blink.active) {
      blink.next = performance.now();
    }
  });

  // Small API for testing from the browser console.
  window.asciiPortrait = {
    blink() { if (!blink.active) blink.next = performance.now(); },
    setBlinkClosure(v) { state.forcedClosure = v === null ? null : clamp(Number(v), 0, 1); },
    get state() { return state; },
    config: CONFIG,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
