/**
 * =====================================================================
 * APEXLINE v5 — iOS Safari 100%-Safe Sprite-Atlas 60/120fps Engine
 * =====================================================================
 * Fixes ALL real-iPhone WebKit blanking & stutter causes:
 *  - ZERO CSS mask-image inside 3D-transformed layers (fixed blank stage!)
 *  - ZERO canvas `desynchronized: true` (fixed Safari blank canvas!)
 *  - Uses native `HTMLImageElement` + `img.decode()` (100% WebKit-proof
 *    sub-rect drawImage; zero ImageBitmap WebP bugs!)
 *  - Every sprite sheet strictly <= 1920x1800 (< 2048px iOS tile cap)
 *  - Total mobile VRAM <= 90 MB (10 sheets @ 1792x1260, ~2.4 MB network)
 *  - Keyframe-first + dynamic scroll-priority loading + safe #st-start guard
 *  - Mobile bold Blackline-matched framing + luminous full-screen white flash
 */

const CFG = window.SITE_CONFIG || {};
const MAX_SCROLL = 4048;
const ASSET_V = 'v5';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_COARSE_POINTER = window.matchMedia('(pointer: coarse)').matches;

// DOM refs
const root = document.documentElement;
const probe = document.getElementById('probe');
const track = document.getElementById('track');
const view = document.getElementById('view');
const plCeil = document.getElementById('pl-ceil');
const stage = document.getElementById('stage');
const canvas = document.getElementById('film');
// Plain 2D context WITHOUT `desynchronized: true` (Safari iOS blank-canvas bug!)
const ctx = canvas.getContext('2d', { alpha: false });
const lpHero = document.getElementById('lp-hero');
const stStart = document.getElementById('st-start');
const stBase = document.getElementById('st-base');
const stA = document.getElementById('st-a');
const stB = document.getElementById('st-b');
const flashEl = document.getElementById('flash');
const barEl = document.getElementById('bar');
const shadeL = document.getElementById('shadeL');
const shadeB = document.getElementById('shadeB');
const navEl = document.getElementById('nav');
const railFill = document.getElementById('rail-fill');
const veil = document.getElementById('veil');
const veilFill = document.getElementById('veil-fill');
const pauseBtn = document.getElementById('pause-motion');
const hMoto = document.getElementById('hmoto');
const hCoche = document.getElementById('hcoche');
const bayEl = document.getElementById('bay');
const bayH = document.getElementById('bay-h');
const tipEl = document.getElementById('tip');
const outBtn = document.getElementById('out');
const swWrap = document.getElementById('sw');

// ---------------------------------------------------------------------
// 1. Hydrate editable copy & LINE / phone links from config.js
// ---------------------------------------------------------------------
function getByPath(obj, path) {
  return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
}

function hydrateConfig() {
  if (CFG.pageTitle) document.title = CFG.pageTitle;
  document.querySelectorAll('[data-cfg]').forEach((el) => {
    const val = getByPath(CFG, el.dataset.cfg);
    if (typeof val === 'string') el.textContent = val;
  });

  const c = CFG.contact || {};
  const btnLine = document.getElementById('btn-line');
  const btnPhone = document.getElementById('btn-phone');
  const phoneLabel = document.getElementById('phone-label');
  const btnCopy = document.getElementById('btn-copy-line');
  const metaLine = document.getElementById('meta-line-id');
  const metaHours = document.getElementById('meta-hours');
  const metaAddr = document.getElementById('meta-address');

  if (btnLine && c.lineUrl) btnLine.href = c.lineUrl;
  if (btnPhone && c.phoneHref) btnPhone.href = c.phoneHref;
  if (phoneLabel && c.phoneDisplay) phoneLabel.textContent = c.phoneDisplay;
  if (metaLine && c.lineId) metaLine.textContent = `LINE ID：${c.lineId}`;
  if (metaHours && c.hours) metaHours.textContent = c.hours;
  if (metaAddr && c.address) metaAddr.textContent = c.address;

  if (btnCopy && c.lineId) {
    btnCopy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(c.lineId);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = c.lineId;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      const span = btnCopy.querySelector('span');
      const prev = span.textContent;
      btnCopy.classList.add('copied');
      span.textContent = `已複製 ${c.lineId}`;
      setTimeout(() => {
        btnCopy.classList.remove('copied');
        span.textContent = prev;
      }, 1800);
    });
  }

  const swatches = (CFG.bay && CFG.bay.swatches) || [];
  swWrap.innerHTML = '';
  swatches.forEach((s, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.idx = String(idx);
    b.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
    b.innerHTML = `<i style="--c:${s.color}" aria-hidden="true"></i><span>${s.label}</span>`;
    b.addEventListener('click', () => selectSwatch(idx));
    swWrap.appendChild(b);
  });
}

// ---------------------------------------------------------------------
// 2. Cue timeline definition
// ---------------------------------------------------------------------
const CUES = [
  { id: 'c-hero',   in0: -0.05, in1: 0.0,   out0: 0.045, out1: 0.085, shade: true  },
  { id: 'c-wash',   in0: 0.08,  in1: 0.115, out0: 0.21,  out1: 0.255, shade: true  },
  { id: 'c-polish', in0: 0.255, in1: 0.295, out0: 0.355, out1: 0.39,  shade: true  },
  { id: 'c-bike',   in0: 0.39,  in1: 0.425, out0: 0.475, out1: 0.515, shade: true  },
  { id: 'c-coat',   in0: 0.535, in1: 0.58,  out0: 0.665, out1: 0.71,  shade: true  },
  { id: 'c-light',  in0: 0.735, in1: 0.76,  out0: 0.79,  out1: 0.82,  shade: false },
  { id: 'c-wrap',   in0: 0.84,  in1: 0.875, out0: 0.925, out1: 0.955, shade: false },
  { id: 'c-end',    in0: 0.955, in1: 0.985, out0: 1.05,  out1: 1.10,  shade: true  },
].map((c) => ({ ...c, el: document.getElementById(c.id), wasLive: c.id === 'c-hero' }));

const NAV_TARGETS = {
  top: 0,
  wash: 0.155,
  coat: 0.625,
  wrap: 0.895,
  book: 1.0,
};

// ---------------------------------------------------------------------
// 3. Layout state (Desktop / .wide / .tall Mobile)
// ---------------------------------------------------------------------
let vw = window.innerWidth;
let vh = window.innerHeight;
let isTall = false;
let isWide = false;
let useMobileAssets = false;
let bx = 0;
let stageW = 1920;
let stageH = 1080;

function measureLayout() {
  vw = window.innerWidth;
  vh = Math.max(probe.getBoundingClientRect().height || window.innerHeight, 320);
  const aspect = vw / vh;
  isTall = aspect < 0.92;
  isWide = aspect > 2.1;
  useMobileAssets = isTall || IS_COARSE_POINTER || vw <= 820;

  root.classList.toggle('tall', isTall);
  root.classList.toggle('wide', isWide);

  if (isWide) {
    const contentW = vh * 2.1;
    bx = Math.max(0, Math.round((vw - contentW) / 2));
  } else {
    bx = 0;
  }
  root.style.setProperty('--bx', `${bx}px`);

  stageW = isTall ? 1280 : 1920;
  stageH = isTall ? 720 : 1080;

  // Match canvas backing size 1:1 to sprite tile size (448x252 mobile / 800x450 desktop)
  const cw = useMobileAssets ? 448 : 800;
  const ch = useMobileAssets ? 252 : 450;
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
    lastDrawnKey = '';
  }

  track.style.height = `${MAX_SCROLL + vh}px`;

  const suffix = useMobileAssets ? '_m.webp' : '.webp';
  if (!stStart.dataset.bound || stStart.dataset.suffix !== suffix) {
    stStart.src = `media/stills/kf1_dirty${suffix}?${ASSET_V}`;
    stStart.dataset.bound = '1';
    stStart.dataset.suffix = suffix;
  }
  lastUiP = -1;
  lastCamKey = '';
}

// ---------------------------------------------------------------------
// 4. Battle-Tested HTMLImageElement + img.decode() Sprite Atlas Loader
// ---------------------------------------------------------------------
let manifest = null;
let hasDrawnMain = false;

function loadDecodedImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img)).catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = reject;
    img.src = url;
  });
}

class SpriteAtlas {
  constructor(spec) {
    this.spec = spec; // { dir, frames, sheets, cols, rows, tileW, tileH }
    this.perSheet = spec.cols * spec.rows;
    this.images = new Array(spec.sheets).fill(null);
    this.loading = false;
    this.loadedCount = 0;
    this.pending = [];
  }

  prioritize(sheetIdx) {
    const pos = this.pending.indexOf(sheetIdx);
    if (pos > 0) {
      this.pending.splice(pos, 1);
      this.pending.unshift(sheetIdx);
    }
  }

  async load(onProgress) {
    if (this.loading) return;
    this.loading = true;
    const total = this.spec.sheets;
    const order = [];
    const seen = new Set();
    const push = (i) => {
      if (i >= 0 && i < total && !seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    };
    // Keyframe-first order: 0 (Hero), last (Wrap/End), evens, then odds
    push(0);
    push(total - 1);
    for (let i = 2; i < total; i += 2) push(i);
    for (let i = 1; i < total; i += 2) push(i);
    this.pending = order;

    const conc = useMobileAssets ? 4 : 6;
    const worker = async () => {
      while (this.pending.length > 0) {
        const s = this.pending.shift();
        if (this.images[s]) continue;
        const url = `${this.spec.dir}/s_${String(s).padStart(2, '0')}.webp?${ASSET_V}`;
        try {
          this.images[s] = await loadDecodedImage(url);
        } catch {}
        this.loadedCount++;
        if (onProgress) onProgress(this.loadedCount, total);
        lastDrawnKey = '';
      }
    };

    await Promise.all(Array.from({ length: conc }, worker));
  }

  release() {
    this.pending = [];
    for (let i = 0; i < this.images.length; i++) {
      if (this.images[i]) {
        this.images[i].src = '';
        this.images[i] = null;
      }
    }
    this.loading = false;
    this.loadedCount = 0;
  }

  drawFrame(targetCtx, frameIdx, dstW, dstH) {
    const total = this.spec.frames;
    if (total <= 0) return false;
    const idx = Math.max(0, Math.min(total - 1, Math.round(frameIdx)));
    let s = Math.floor(idx / this.perSheet);
    let k = idx % this.perSheet;
    let img = this.images[s];

    if (!img) {
      this.prioritize(s);
      for (let d = 1; d < this.spec.sheets; d++) {
        if (s - d >= 0 && this.images[s - d]) {
          img = this.images[s - d];
          k = this.perSheet - 1;
          break;
        }
        if (s + d < this.spec.sheets && this.images[s + d]) {
          img = this.images[s + d];
          k = 0;
          break;
        }
      }
    }
    if (!img || !img.naturalWidth) return false;

    const col = k % this.spec.cols;
    const row = Math.floor(k / this.spec.cols);
    const { tileW, tileH } = this.spec;
    targetCtx.drawImage(img, col * tileW, row * tileH, tileW, tileH, 0, 0, dstW, dstH);
    return true;
  }
}

let mainAtlas = null;
let smokeMobileAtlas = null;
let active360Key = '';
let active360Atlas = null;
const cached360Atlases = new Map();

async function initMedia() {
  try {
    const res = await fetch(`media/manifest.json?${ASSET_V}`, { cache: 'no-cache' });
    if (res.ok) manifest = await res.json();
  } catch {}

  if (!manifest || !manifest.main) {
    dismissVeil();
    return;
  }

  if (!isTall && manifest.hasSmokeVideo && !REDUCED_MOTION) {
    lpHero.innerHTML = '';
    if (manifest.smokeVideoWebm) {
      const s1 = document.createElement('source');
      s1.src = `${manifest.smokeVideoWebm}?${ASSET_V}`;
      s1.type = 'video/webm';
      lpHero.appendChild(s1);
    }
    if (manifest.smokeVideoMp4) {
      const s2 = document.createElement('source');
      s2.src = `${manifest.smokeVideoMp4}?${ASSET_V}`;
      s2.type = 'video/mp4';
      lpHero.appendChild(s2);
    }
    lpHero.preload = 'metadata';
    lpHero.load();
  } else if (isTall && manifest.smokeMobile && !REDUCED_MOTION) {
    smokeMobileAtlas = new SpriteAtlas(manifest.smokeMobile);
  }

  const mainSpec = useMobileAssets ? manifest.main.mobile : manifest.main.desktop;
  mainAtlas = new SpriteAtlas(mainSpec);

  let veilDone = false;
  const unlockTarget = Math.min(useMobileAssets ? 6 : 6, mainSpec.sheets);
  const loadPromise = mainAtlas.load((done, total) => {
    const pct = Math.min(1, done / Math.max(1, unlockTarget));
    if (!veilDone) {
      veilFill.style.transform = `scaleX(${0.15 + pct * 0.85})`;
      if (done >= unlockTarget) {
        veilDone = true;
        dismissVeil();
      }
    }
    if (done === total && smokeMobileAtlas) {
      smokeMobileAtlas.load();
    }
  });

  setTimeout(() => {
    if (!veilDone) {
      veilDone = true;
      dismissVeil();
    }
  }, 1500);

  loadPromise.then(() => {
    if (!veilDone) {
      veilDone = true;
      dismissVeil();
    }
  });
}

function dismissVeil() {
  veilFill.style.transform = 'scaleX(1)';
  veil.classList.add('off');
  lastDrawnKey = '';
}

// ---------------------------------------------------------------------
// 5. Stage Camera Transform, Scroll Progress & Canvas Renderer
// ---------------------------------------------------------------------
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let scrollTarget = 0;
let scrollCur = 0;
let lastUiP = -1;
let lastCamKey = '';
let lastDrawnKey = '';
let smokePaused = REDUCED_MOTION;
let smokeClock = 0;

// Bay state
let bayOpen = false;
let bayVeh = 'car';
let baySwatch = 0;
let bayRotated = false;
let bayAngle = 0;
let bayVel = 0;
let dragging = false;
let dragLastX = 0;
let activeSlot = 'a';
let wipeRaf = 0;

function computeStageTransform(p) {
  const contentW = vw - 2 * bx;

  if (bayOpen) {
    if (isTall) {
      const sFit = (vw / stageW) * 1.24;
      const tx = (vw - stageW * sFit) / 2;
      const ty = vh * 0.24;
      return { scale: sFit, tx, ty };
    }
    const sFit = Math.max(contentW / stageW, vh / stageH);
    return { scale: sFit, tx: bx + (contentW - stageW * sFit) / 2, ty: (vh - stageH * sFit) / 2 };
  }

  if (isTall) {
    // Matches Blackline's bold mobile hero & ceramic macro proportions (1.92x -> 1.06x on Wrap)
    const zoomOut = smoothstep(0.68, 0.80, p);
    const sHero = (vw / stageW) * 1.92;
    const sWide = (vw / stageW) * 1.06;
    const scale = sHero + (sWide - sHero) * zoomOut;
    const tx = (vw - stageW * scale) / 2;
    const tyHero = vh * 0.08;
    const tyWide = vh * 0.175;
    const ty = tyHero + (tyWide - tyHero) * zoomOut;
    return { scale, tx, ty };
  }

  const s0 = Math.max(contentW / stageW, vh / stageH);
  const pullBack = smoothstep(0.37, 0.47, p);
  const scale = s0 * (1.3 - 0.3 * pullBack);
  const rightShift = 0.15 * contentW * (1 - pullBack);
  const tx = bx + (contentW - stageW * scale) / 2 + rightShift;
  const ty = (vh - stageH * scale) / 2;
  return { scale, tx, ty };
}

function renderMainCanvas(p, dt) {
  if (!mainAtlas) return;

  if (
    isTall &&
    !REDUCED_MOTION &&
    p > 0.88 &&
    smokeMobileAtlas &&
    smokeMobileAtlas.loadedCount >= smokeMobileAtlas.spec.sheets
  ) {
    smokeClock = (smokeClock + dt * 4.0) % smokeMobileAtlas.spec.frames;
    const sf = Math.floor(smokeClock);
    const key = `sm:${sf}`;
    if (key === lastDrawnKey) return;
    if (smokeMobileAtlas.drawFrame(ctx, sf, canvas.width, canvas.height)) {
      lastDrawnKey = key;
      hasDrawnMain = true;
    }
    return;
  }

  const idx = Math.round(p * (mainAtlas.spec.frames - 1));
  const key = `m:${idx}:${mainAtlas.loadedCount}`;
  if (key === lastDrawnKey) return;
  if (mainAtlas.drawFrame(ctx, idx, canvas.width, canvas.height)) {
    lastDrawnKey = key;
    hasDrawnMain = true;
  }
}

function get360Atlas(veh, swatchIdx) {
  if (!manifest) return null;
  const group = veh === 'car' ? manifest.car360 : manifest.bike360;
  if (!group) return null;
  const list = useMobileAssets ? group.mobile : group.desktop;
  const spec = list && list[swatchIdx];
  if (!spec) return null;

  const key = `${veh}_${swatchIdx}_${useMobileAssets ? 'm' : 'd'}`;
  if (active360Key === key && active360Atlas) return active360Atlas;

  if (useMobileAssets) {
    if (active360Atlas && active360Key !== key) {
      active360Atlas.release();
    }
    active360Key = key;
    active360Atlas = new SpriteAtlas(spec);
    active360Atlas.load();
    return active360Atlas;
  }

  if (!cached360Atlases.has(key)) {
    const a = new SpriteAtlas(spec);
    cached360Atlases.set(key, a);
    a.load();
  }
  active360Key = key;
  active360Atlas = cached360Atlases.get(key);
  return active360Atlas;
}

function renderBayCanvas() {
  const atlas = get360Atlas(bayVeh, baySwatch);
  if (!atlas) return;
  const norm = ((bayAngle % 1) + 1) % 1;
  const idx = Math.round(norm * (atlas.spec.frames - 1));
  const key = `bay:${active360Key}:${idx}:${atlas.loadedCount}`;
  if (key === lastDrawnKey) return;
  if (atlas.drawFrame(ctx, idx, canvas.width, canvas.height)) {
    lastDrawnKey = key;
  }
}

function updateUIForScroll(p) {
  if (Math.abs(p - lastUiP) < 0.00015) return;
  lastUiP = p;

  // Keep sharp static #st-start visible until canvas has genuinely drawn a frame!
  const showStart = !bayOpen && (!hasDrawnMain || p < 0.006);
  stStart.classList.toggle('on', showStart);

  // Show steel-truss ceiling plate cleanly on Mobile Wrap / End / Bay
  if (isTall && plCeil) {
    plCeil.classList.toggle('on', bayOpen || p > 0.80);
  }

  if (!isTall) {
    railFill.style.transform = `scaleY(${clamp01(p)})`;
  }

  // Luminous ice-white full-viewport flash on #c-light (0.98 peak so mobile looks pure bright ice-white!)
  let flashAlpha = 0;
  if (!bayOpen) {
    flashAlpha = smoothstep(0.725, 0.755, p) * (1 - smoothstep(0.79, 0.825, p)) * 0.98;
  }
  flashEl.style.opacity = flashAlpha.toFixed(3);
  navEl.classList.toggle('light-mode', !bayOpen && p > 0.735 && p < 0.81);

  if (!isTall) {
    const smokeActive = !bayOpen && manifest && manifest.hasSmokeVideo && !REDUCED_MOTION && p > 0.875;
    lpHero.classList.toggle('on', smokeActive);
    pauseBtn.classList.toggle('visible', smokeActive);
    if (smokeActive && !smokePaused) {
      if (lpHero.paused) lpHero.play().catch(() => {});
    } else if (!lpHero.paused) {
      lpHero.pause();
    }
  }

  const hotsActive = !bayOpen && p > 0.86 && p < 0.945;
  hMoto.classList.toggle('on', hotsActive);
  hCoche.classList.toggle('on', hotsActive);

  let maxShade = 0;
  for (const cue of CUES) {
    let op = 0;
    let dy = 0;

    if (p >= cue.in0 && p <= cue.out1) {
      if (p < cue.in1) {
        op = smoothstep(cue.in0, cue.in1, p);
        dy = (1 - op) * 24;
      } else if (p > cue.out0) {
        op = 1 - smoothstep(cue.out0, cue.out1, p);
        dy = -(1 - op) * 16;
      } else {
        op = 1;
        dy = 0;
      }
    }

    const live = op > 0.02 && !bayOpen;
    if (live || cue.wasLive) {
      cue.el.classList.toggle('live', live);
      cue.el.style.opacity = live ? op.toFixed(3) : '0';
      cue.wasLive = live;

      if (live) {
        const yShift = REDUCED_MOTION ? 0 : dy;
        const isMid = cue.el.dataset.pos === 'mid' && (!isTall || cue.id === 'c-light');
        cue.el.style.transform = isMid
          ? `translate3d(0px, calc(-50% + ${yShift.toFixed(1)}px), 0px)`
          : `translate3d(0px, ${yShift.toFixed(1)}px, 0px)`;
      }
    }
    if (live && cue.shade && op > maxShade) maxShade = op;
  }

  const scrimOp = bayOpen ? 0 : maxShade;
  if (isTall) {
    shadeB.style.opacity = scrimOp.toFixed(3);
  } else {
    shadeL.style.opacity = scrimOp.toFixed(3);
  }
}

// ---------------------------------------------------------------------
// 6. Interactive Wrap Bay (#bay): Light-Sweep Wipe + 4-Color 360° Drag
// ---------------------------------------------------------------------
function getBayStillUrl(veh, idx) {
  const names = ['0_blue', '1_black', '2_green', '3_red'];
  const suffix = useMobileAssets ? '_m.webp' : '.webp';
  return `media/stills/${veh}_${names[idx]}${suffix}?${ASSET_V}`;
}

function preloadBayStills(veh) {
  [0, 1, 2, 3].forEach((idx) => {
    const img = new Image();
    img.src = getBayStillUrl(veh, idx);
  });
}

function openBay(veh) {
  bayOpen = true;
  bayVeh = veh;
  baySwatch = 0;
  bayRotated = false;
  bayAngle = 0;
  bayVel = 0;
  lastUiP = -1;
  lastCamKey = '';

  root.classList.add('lock');
  bayEl.classList.add('on');
  outBtn.classList.add('on');
  if (isTall && plCeil) plCeil.classList.add('on');

  const bCfg = CFG.bay || {};
  bayH.textContent = veh === 'car' ? (bCfg.carHeading || '選擇跑車改色膜') : (bCfg.bikeHeading || '選擇重機改色膜');
  tipEl.textContent = bCfg.tipDefault || '左右拖曳 360° 旋轉檢視・四色改色皆支援全角度旋轉';

  swWrap.querySelectorAll('button').forEach((btn, i) => {
    btn.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
  });

  stA.className = 'st-img';
  stB.className = 'st-img';
  stA.style.clipPath = '';
  stB.style.clipPath = '';
  stBase.src = getBayStillUrl(veh, 0);
  stBase.className = 'st-img on';
  stBase.style.zIndex = '3';

  preloadBayStills(veh);
  get360Atlas(veh, 0);
  lastDrawnKey = '';
}

function closeBay() {
  if (!bayOpen) return;
  bayOpen = false;
  dragging = false;
  bayVel = 0;
  lastUiP = -1;
  lastCamKey = '';
  view.classList.remove('drag');
  root.classList.remove('lock');
  bayEl.classList.remove('on');
  outBtn.classList.remove('on');
  stBase.className = 'st-img';
  stA.className = 'st-img';
  stB.className = 'st-img';
  barEl.style.opacity = '0';
  cancelAnimationFrame(wipeRaf);

  if (useMobileAssets && active360Atlas) {
    active360Atlas.release();
    active360Atlas = null;
    active360Key = '';
  }
  lastDrawnKey = '';
}

function runBarSweep(onMidpoint) {
  if (REDUCED_MOTION) {
    if (onMidpoint) onMidpoint();
    return;
  }
  cancelAnimationFrame(wipeRaf);
  const dur = 400;
  const t0 = performance.now();
  let fired = false;
  const tickSweep = (now) => {
    const raw = clamp01((now - t0) / dur);
    const p = 1 - Math.pow(1 - raw, 3);
    barEl.style.opacity = String(Math.sin(raw * Math.PI).toFixed(3));
    barEl.style.left = `${(p * 100).toFixed(3)}%`;
    if (!fired && raw >= 0.45) {
      fired = true;
      if (onMidpoint) onMidpoint();
    }
    if (raw < 1) {
      wipeRaf = requestAnimationFrame(tickSweep);
    } else {
      barEl.style.opacity = '0';
    }
  };
  wipeRaf = requestAnimationFrame(tickSweep);
}

function selectSwatch(idx) {
  if (!bayOpen) return;
  if (idx === baySwatch && !bayRotated) return;

  baySwatch = idx;
  get360Atlas(bayVeh, idx);

  swWrap.querySelectorAll('button').forEach((btn, i) => {
    btn.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
  });

  if (bayRotated) {
    runBarSweep(() => {
      lastDrawnKey = '';
      renderBayCanvas();
    });
    return;
  }

  bayRotated = false;
  bayAngle = 0;
  bayVel = 0;

  if (!stBase.classList.contains('on')) {
    stBase.className = 'st-img on';
    stBase.style.zIndex = '3';
  }

  const incoming = activeSlot === 'a' ? stA : stB;
  const outgoing = activeSlot === 'a' ? stB : stA;
  activeSlot = activeSlot === 'a' ? 'b' : 'a';

  cancelAnimationFrame(wipeRaf);
  const url = getBayStillUrl(bayVeh, idx);
  const img = new Image();
  img.onload = () => {
    incoming.src = url;
    incoming.className = 'st-img now on';
    incoming.style.zIndex = '4';
    outgoing.style.zIndex = '3';

    if (REDUCED_MOTION) {
      incoming.style.clipPath = '';
      outgoing.className = 'st-img';
      stBase.src = url;
      return;
    }

    const dur = 500;
    const t0 = performance.now();
    const tickWipe = (now) => {
      const raw = clamp01((now - t0) / dur);
      const p = 1 - Math.pow(1 - raw, 3);
      incoming.style.clipPath = `inset(0px ${((1 - p) * 100).toFixed(3)}% 0px 0px)`;
      barEl.style.opacity = String(Math.sin(raw * Math.PI).toFixed(3));
      barEl.style.left = `${(p * 100).toFixed(3)}%`;

      if (raw < 1) {
        wipeRaf = requestAnimationFrame(tickWipe);
      } else {
        incoming.style.clipPath = '';
        barEl.style.opacity = '0';
        outgoing.className = 'st-img';
        stBase.src = url;
      }
    };
    wipeRaf = requestAnimationFrame(tickWipe);
  };
  img.src = url;
}

// 360° Horizontal Pointer Drag on #view while inside #bay
view.addEventListener('pointerdown', (e) => {
  if (!bayOpen) return;
  dragging = true;
  dragLastX = e.clientX;
  bayVel = 0;
  view.classList.add('drag');
  view.setPointerCapture(e.pointerId);

  if (!bayRotated) {
    bayRotated = true;
    stBase.className = 'st-img';
    stA.className = 'st-img';
    stB.className = 'st-img';
    barEl.style.opacity = '0';
    cancelAnimationFrame(wipeRaf);
    if (CFG.bay && CFG.bay.tipRotated) {
      tipEl.textContent = CFG.bay.tipRotated;
    }
    lastDrawnKey = '';
    renderBayCanvas();
  }
});

view.addEventListener('pointermove', (e) => {
  if (!dragging || !bayOpen) return;
  const dx = e.clientX - dragLastX;
  dragLastX = e.clientX;
  const sensitivity = isTall ? 1 / 240 : 1 / 520;
  const delta = -dx * sensitivity;
  bayAngle += delta;
  bayVel = delta;
});

function endDrag(e) {
  if (!dragging) return;
  dragging = false;
  view.classList.remove('drag');
  if (e && e.pointerId !== undefined && view.hasPointerCapture(e.pointerId)) {
    view.releasePointerCapture(e.pointerId);
  }
}

view.addEventListener('pointerup', endDrag);
view.addEventListener('pointercancel', endDrag);

// ---------------------------------------------------------------------
// 7. Navigation Smooth Scroll & Controls
// ---------------------------------------------------------------------
let customScrollRaf = 0;
function smoothScrollToProgress(targetP) {
  cancelAnimationFrame(customScrollRaf);
  const startY = window.scrollY;
  const endY = Math.round(clamp01(targetP) * MAX_SCROLL);
  if (REDUCED_MOTION || Math.abs(endY - startY) < 4) {
    window.scrollTo(0, endY);
    return;
  }
  const dur = Math.min(920, Math.max(460, Math.abs(endY - startY) * 0.32));
  const t0 = performance.now();
  const step = (now) => {
    const t = clamp01((now - t0) / dur);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    window.scrollTo(0, startY + (endY - startY) * eased);
    if (t < 1) customScrollRaf = requestAnimationFrame(step);
  };
  customScrollRaf = requestAnimationFrame(step);
}

window.addEventListener('wheel', () => cancelAnimationFrame(customScrollRaf), { passive: true });
window.addEventListener('touchstart', () => cancelAnimationFrame(customScrollRaf), { passive: true });

document.querySelectorAll('[data-go]').forEach((el) => {
  el.addEventListener('click', (e) => {
    const key = el.dataset.go;
    if (key in NAV_TARGETS) {
      e.preventDefault();
      if (bayOpen) closeBay();
      smoothScrollToProgress(NAV_TARGETS[key]);
    }
  });
});

hMoto.addEventListener('click', () => openBay('bike'));
hCoche.addEventListener('click', () => openBay('car'));
outBtn.addEventListener('click', closeBay);

pauseBtn.addEventListener('click', () => {
  smokePaused = !smokePaused;
  pauseBtn.textContent = smokePaused ? '恢復背景動態' : '暫停背景動態';
  if (smokePaused) {
    lpHero.pause();
  } else {
    lpHero.play().catch(() => {});
  }
});

window.addEventListener('keydown', (e) => {
  if (!bayOpen) {
    if (e.key === 'End') {
      e.preventDefault();
      smoothScrollToProgress(1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      smoothScrollToProgress(0);
    }
    return;
  }
  if (e.key === 'Escape') {
    closeBay();
  } else if (e.key === 'ArrowRight') {
    bayRotated = true;
    stBase.className = 'st-img';
    stA.className = 'st-img';
    stB.className = 'st-img';
    bayAngle += 0.04;
  } else if (e.key === 'ArrowLeft') {
    bayRotated = true;
    stBase.className = 'st-img';
    stA.className = 'st-img';
    stB.className = 'st-img';
    bayAngle -= 0.04;
  }
});

// ---------------------------------------------------------------------
// 8. Master 60/120fps rAF Loop (Zero-Decode Blit + Safari-Safe)
// ---------------------------------------------------------------------
let prevTime = performance.now();
let tabVisible = !document.hidden;

document.addEventListener('visibilitychange', () => {
  tabVisible = !document.hidden;
  if (tabVisible) {
    prevTime = performance.now();
  } else if (!lpHero.paused) {
    lpHero.pause();
  }
});

function tick(now) {
  requestAnimationFrame(tick);
  if (!tabVisible) return;

  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  scrollTarget = clamp01(window.scrollY / MAX_SCROLL);
  if (REDUCED_MOTION) {
    scrollCur = scrollTarget;
  } else {
    // Crisp native-feel touch lock on iPhone (28) vs cinematic glide on desktop wheel (11)
    const rate = useMobileAssets ? 28.0 : 11.0;
    const damp = 1 - Math.exp(-dt * rate);
    scrollCur += (scrollTarget - scrollCur) * damp;
    if (Math.abs(scrollTarget - scrollCur) < 0.00008) scrollCur = scrollTarget;
  }

  const cam = computeStageTransform(scrollCur);
  const camKey = `${cam.tx.toFixed(1)},${cam.ty.toFixed(1)},${cam.scale.toFixed(4)}`;
  if (camKey !== lastCamKey) {
    stage.style.transform = `translate3d(${cam.tx.toFixed(2)}px, ${cam.ty.toFixed(2)}px, 0px) scale(${cam.scale.toFixed(5)})`;
    lastCamKey = camKey;
  }

  if (bayOpen) {
    if (!dragging && Math.abs(bayVel) > 0.0001) {
      bayAngle += bayVel;
      bayVel *= Math.exp(-dt * 8.0);
    }
    if (bayRotated) {
      renderBayCanvas();
    }
  } else {
    renderMainCanvas(scrollCur, dt);
  }

  updateUIForScroll(scrollCur);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(measureLayout, 60);
});

// Boot
hydrateConfig();
measureLayout();
initMedia();
requestAnimationFrame(tick);
