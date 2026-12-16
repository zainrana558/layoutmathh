import { TOOL_THEMES, resolveToolSlug } from './themes.js?v=20261216e';
import {
  computeDeckAnalytics,
  computeStairAnalytics,
  computeBalusterAnalytics,
  computePitchAnalytics,
  computeRoofAreaAnalytics,
  computeRafterAnalytics,
  computeSquaringAnalytics,
  computeTapeAnalytics,
  computeConcreteAnalytics,
  computeGravelAnalytics,
  computeMulchAnalytics,
} from './geometry.js?v=20261216e';
import { renderBlueprint, renderMiniBlueprint, renderMiniCadGlyph, renderHeroMotif } from './blueprints.js?v=20261216e';
import { renderChart } from './charts.js?v=20261216e';
import { CAMERA_PRESETS_3D } from './layout3d.js?v=20261216e';

let threeEnginePromise = null;
function load3DEngine() {
  if (!threeEnginePromise) {
    threeEnginePromise = Promise.all([import('./scene3d.js?v=20261216e'), import('./models3d.js?v=20261216e')])
      .then(([sceneMod, modelsMod]) => ({
        Atelier3DViewport: sceneMod.Atelier3DViewport,
        isSoftwareGl: sceneMod.isSoftwareGl,
        build3DModel: modelsMod.build3DModel,
      }))
      .catch((err) => {
        console.warn('3D engine unavailable, falling back to 2D blueprints:', err);
        return null;
      });
  }
  return threeEnginePromise;
}

/**
 * Defer heavy WebGL initialization until the 3D stage is near the viewport
 * (or after a short idle tick), keeping First Contentful Paint instant on mobile.
 */
function whenNearViewport(el, cb) {
  let triggered = false;
  const run = () => {
    if (triggered) return;
    triggered = true;
    if (obs) obs.disconnect();
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => cb(), { timeout: 220 });
    } else {
      setTimeout(cb, 16);
    }
  };
  let obs = null;
  if ('IntersectionObserver' in window && el) {
    obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) run();
      },
      { rootMargin: '280px 0px' },
    );
    obs.observe(el);
    // Safety fallback so automated tools or tall screens still hydrate promptly
    setTimeout(run, 1800);
  } else {
    run();
  }
}

/**
 * Parse a user input value (supporting fractions like "5 1/2", feet-inches like "12' 6\"",
 * or metric units) into internal imperial inches/units matching LayoutMath's calculators.
 */
function parseRawNumber(raw) {
  if (raw == null) return null;
  const s = String(raw)
    .replace(/[−–—]/g, '-')
    .replace(/[′’‘]/g, "'")
    .replace(/[″“”]/g, '"')
    .replace(/½/g, ' 1/2')
    .replace(/¼/g, ' 1/4')
    .replace(/¾/g, ' 3/4')
    .replace(/⅛/g, ' 1/8')
    .replace(/⅜/g, ' 3/8')
    .replace(/⅝/g, ' 5/8')
    .replace(/⅞/g, ' 7/8')
    .trim()
    .replace(/\s+/g, ' ');
  if (!s) return null;

  const ftIn = s.match(/^(-?[\d.]+)\s*'\s*(?:(.*?)\s*"?)?$/);
  if (ftIn) {
    const ft = Number(ftIn[1]);
    const rem = ftIn[2] ? parseRawNumber(ftIn[2]) : 0;
    if (Number.isFinite(ft) && Number.isFinite(rem)) {
      return ft * 12 + (ft < 0 ? -rem : rem);
    }
  }

  const mixed = s.match(/^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed && Number(mixed[4]) !== 0) {
    const val = Number(mixed[2]) + Number(mixed[3]) / Number(mixed[4]);
    return mixed[1] ? -val : val;
  }

  const frac = s.match(/^(-?)(\d+)\s*\/\s*(\d+)$/);
  if (frac && Number(frac[3]) !== 0) {
    const val = Number(frac[2]) / Number(frac[3]);
    return frac[1] ? -val : val;
  }

  const cleaned = s.replace(/,/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function readFormValues(form) {
  const sys = document.documentElement.dataset.system === 'metric' ? 'metric' : 'imperial';
  const values = {};

  form.querySelectorAll('.field[data-name]').forEach((field) => {
    const name = field.dataset.name;
    const type = field.dataset.type;
    const kind = field.dataset.kind || 'plain';

    if (type === 'radio') {
      const checked = field.querySelector('input:checked');
      if (checked) values[name] = checked.value;
      return;
    }

    if (type === 'select') {
      const sel = field.querySelector('select');
      if (sel) values[name] = sel.value;
      return;
    }

    const inp = field.querySelector('input');
    if (!inp) return;
    const raw = parseRawNumber(inp.value);
    if (raw == null) {
      values[name] = null;
      return;
    }

    if (kind === 'length') {
      values[name] = sys === 'metric' ? raw / 0.0254 : raw * 12;
    } else if (kind === 'small' || kind === 'ftin') {
      values[name] = sys === 'metric' ? raw / 25.4 : raw;
    } else if (kind === 'area') {
      values[name] = sys === 'metric' ? raw / 0.00064516 : raw * 144;
    } else if (kind === 'cuft') {
      values[name] = sys === 'metric' ? raw / 28.316846592 : raw;
    } else if (kind === 'density') {
      values[name] = sys === 'metric' ? (raw * 0.764554858) / 0.90718474 : raw;
    } else {
      values[name] = raw;
    }
  });

  return { values, system: sys };
}

function computeForSlug(slug, values) {
  switch (slug) {
    case 'deck': return computeDeckAnalytics(values);
    case 'stair': return computeStairAnalytics(values);
    case 'baluster': return computeBalusterAnalytics(values);
    case 'roof-pitch': return computePitchAnalytics(values);
    case 'roof-area': return computeRoofAreaAnalytics(values);
    case 'rafter': return computeRafterAnalytics(values);
    case 'squaring': return computeSquaringAnalytics(values);
    case 'feet-and-inches': return computeTapeAnalytics(values);
    case 'concrete': return computeConcreteAnalytics(values);
    case 'gravel': return computeGravelAnalytics(values);
    case 'mulch': return computeMulchAnalytics(values);
    default: return null;
  }
}

/**
 * Clean 3-zone header refinement: moves secondary controls (units + theme toggle)
 * into a dedicated instrument strip right above the calculator.
 */
function refineInstrumentToolbar(slug) {
  const theme = TOOL_THEMES[slug];
  if (!theme) return;

  const intro = document.querySelector('.intro.tool');
  if (!intro || intro.querySelector('.at-kicker')) return;

  const kicker = document.createElement('div');
  kicker.className = 'at-kicker';
  kicker.innerHTML = `<span>${theme.discipline}</span><span aria-hidden="true">/</span><span>${theme.name}</span>`;
  intro.prepend(kicker);

  if (!intro.querySelector('.at-hero-motif-wrap')) {
    const motifWrap = document.createElement('div');
    motifWrap.className = 'at-hero-motif-wrap';
    motifWrap.setAttribute('aria-hidden', 'true');
    motifWrap.innerHTML = renderHeroMotif(slug);
    intro.classList.add('has-motif');
    intro.appendChild(motifWrap);
  }

  const calcSection = document.getElementById('calculator');
  if (!calcSection) return;

  const bar = document.createElement('div');
  bar.className = 'at-inst-bar';
  const meta = document.createElement('div');
  meta.className = 'at-inst-meta';
  meta.textContent = theme.tagline;

  const controls = document.createElement('div');
  controls.className = 'at-inst-controls';

  const units = document.querySelector('header .units');
  if (units) controls.appendChild(units);

  const themeBtn = document.querySelector('header .themeb');
  if (themeBtn) controls.appendChild(themeBtn);

  bar.appendChild(meta);
  bar.appendChild(controls);
  calcSection.prepend(bar);
}

/**
 * Bind interactive laser crosshair lines + live coordinate readout to a 2D blueprint SVG.
 */
function bindBlueprintCrosshair(svg, probe, system) {
  if (!svg) return;
  const xh = svg.querySelector('.bp-xh');
  const lx = svg.querySelector('.bp-xh-x');
  const ly = svg.querySelector('.bp-xh-y');
  const ring = svg.querySelector('.bp-xh-ring');
  const dot = svg.querySelector('.bp-xh-dot');
  const vb = svg.viewBox && svg.viewBox.baseVal;
  const vbW = (vb && vb.width) || 580;
  const vbH = (vb && vb.height) || 330;

  svg.addEventListener('pointermove', (ev) => {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    const sx = (nx * vbW).toFixed(1);
    const sy = (ny * vbH).toFixed(1);

    if (xh && lx && ly && ring && dot) {
      xh.classList.add('is-active');
      lx.setAttribute('x1', sx);
      lx.setAttribute('x2', sx);
      ly.setAttribute('y1', sy);
      ly.setAttribute('y2', sy);
      ring.setAttribute('cx', sx);
      ring.setAttribute('cy', sy);
      dot.setAttribute('cx', sx);
      dot.setAttribute('cy', sy);
    }

    if (probe) {
      const ux = Number(svg.dataset.unitW);
      const uy = Number(svg.dataset.unitH);
      if (ux > 0 && uy > 0) {
        const xVal = system === 'metric' ? `${(nx * ux * 0.0254).toFixed(2)} m` : `${((nx * ux) / 12).toFixed(1)} ft`;
        const yVal = system === 'metric' ? `${(ny * uy * 0.0254).toFixed(2)} m` : `${((ny * uy) / 12).toFixed(1)} ft`;
        probe.textContent = `X ${xVal} · Y ${yVal}`;
      } else {
        probe.textContent = `X ${Math.round(nx * vbW)} · Y ${Math.round(ny * vbH)}`;
      }
    }
  });

  svg.addEventListener('pointerleave', () => {
    if (xh) xh.classList.remove('is-active');
    if (probe) probe.textContent = 'Move pointer over drawing to inspect';
  });
}

/**
 * Upgrade `#diagram` into the live Dual-Panel Drafting Studio:
 * Panel 1: Persistent 3D Interactive Model + 2D Scaled Blueprint switcher.
 * Panel 2: Live Analytical Code & Material Chart.
 */
function mountCalculatorStudio(slug) {
  const form = document.getElementById('calc');
  const diagramHost = document.getElementById('diagram');
  const outEl = document.getElementById('out');
  if (!form || !diagramHost) return;

  const theme = TOOL_THEMES[slug];
  let viewMode = '3d'; // '3d' | '2d'
  let activeLayer = theme.layers[0].id;
  let activePreset = 'iso';
  let explodeVal = 0;
  let wireframeOn = false;
  let autoRotateOn = false;
  let animEpoch = 0;
  let viewport3D = null;
  let cameraInitialized = false;
  let latestAnalytics = null;
  let latestSystem = 'imperial';

  let studioEl = document.getElementById('atelier-studio');
  if (!studioEl) {
    studioEl = document.createElement('div');
    studioEl.id = 'atelier-studio';
    studioEl.className = 'at-studio';
    diagramHost.after(studioEl);
  }
  diagramHost.classList.add('at-legacy-hidden');

  // Build stable shell ONCE so the WebGL canvas is NEVER torn down on input updates!
  const layerTabsHtml = theme.layers
    .map(
      (l) =>
        `<button type="button" class="at-seg-btn" data-layer="${l.id}" aria-pressed="${String(l.id === activeLayer)}">${l.label}</button>`,
    )
    .join('');

  const camButtonsHtml = Object.entries(CAMERA_PRESETS_3D)
    .map(
      ([id, cfg]) =>
        `<button type="button" class="at-3d-btn" data-cam="${id}" aria-pressed="${String(id === activePreset)}">${cfg.label}</button>`,
    )
    .join('');

  studioEl.innerHTML = `
    <section class="at-panel at-bp-panel" aria-label="${theme.blueprintTitle}" data-view-mode="3d">
      <div class="at-panel-hd">
        <div class="at-panel-titles">
          <h3>${theme.blueprintTitle}</h3>
          <p>${theme.blueprintSubtitle}</p>
        </div>
        <div class="at-panel-acts">
          <div class="at-seg at-dim-switch" role="group" aria-label="Diagram dimension mode">
            <button type="button" class="at-seg-btn" data-dim-mode="3d" aria-pressed="true">3D Model</button>
            <button type="button" class="at-seg-btn" data-dim-mode="2d" aria-pressed="false">2D Blueprint</button>
          </div>
          <div class="at-2d-only at-2d-controls" hidden>
            <div class="at-seg" role="group" aria-label="Blueprint view mode">${layerTabsHtml}</div>
            <button type="button" class="at-replay-btn" data-replay aria-label="Replay drafting animation">Replay</button>
          </div>
        </div>
      </div>

      <div class="at-3d-stage" data-stage-3d>
        <div class="at-3d-mount" data-3d-mount>
          <div class="at-3d-skeleton" aria-hidden="true"><span>Loading interactive 3D studio…</span></div>
        </div>
        <div class="at-3d-dock" role="region" aria-label="3D model controls">
          <div class="at-3d-answer-strip" data-3d-answer aria-live="polite"></div>
          <div class="at-3d-dock-row">
            <div class="at-3d-group" role="group" aria-label="Camera angle presets">${camButtonsHtml}</div>
            <label class="at-3d-slider-wrap">
              <span>Explode</span>
              <input type="range" min="0" max="100" step="1" value="0" data-explode-slider aria-label="Exploded view assembly separation">
              <output data-explode-out>0%</output>
            </label>
            <div class="at-3d-group">
              <button type="button" class="at-3d-btn" data-wireframe aria-pressed="false">Wireframe</button>
              <button type="button" class="at-3d-btn" data-autorotate aria-pressed="false">Orbit</button>
            </div>
          </div>
          <div class="at-3d-meta-row">
            <span class="at-3d-layers" data-3d-layers>Drag to orbit · Scroll to zoom</span>
            <span class="at-3d-hint">Right-drag to pan</span>
          </div>
        </div>
      </div>

      <div class="at-stage at-2d-stage" data-stage-2d hidden>
        <div data-bp-host></div>
        <div class="at-probe" data-bp-probe aria-hidden="true">Move pointer over drawing to inspect</div>
      </div>
    </section>

    <section class="at-panel at-ch-panel" aria-label="${theme.chartTitle}">
      <div class="at-panel-hd">
        <div class="at-panel-titles">
          <h3>${theme.chartTitle}</h3>
          <p>${theme.chartSubtitle}</p>
        </div>
      </div>
      <div class="at-chart-stage" data-chart-host></div>
    </section>
  `;

  const bpPanel = studioEl.querySelector('.at-bp-panel');
  const stage3D = studioEl.querySelector('[data-stage-3d]');
  const mount3D = studioEl.querySelector('[data-3d-mount]');
  const answerStrip = studioEl.querySelector('[data-3d-answer]');
  const layersText = studioEl.querySelector('[data-3d-layers]');
  const stage2D = studioEl.querySelector('[data-stage-2d]');
  const bpHost = studioEl.querySelector('[data-bp-host]');
  const bpProbe = studioEl.querySelector('[data-bp-probe]');
  const controls2D = studioEl.querySelector('.at-2d-controls');
  const chartHost = studioEl.querySelector('[data-chart-host]');

  async function sync3DScene(analytics, forceRefit = false) {
    if (viewMode !== '3d') return;
    const engine = await load3DEngine();
    if (!engine) {
      // Graceful fallback to 2D if WebGL/Three failed
      setDimensionMode('2d');
      return;
    }
    try {
      if (!viewport3D) {
        viewport3D = new engine.Atelier3DViewport(mount3D, {
          height: 368,
          mobileHeight: 288,
          autoRotate: autoRotateOn,
        });
      }
      const isDark = document.documentElement.dataset.theme === 'dark';
      const themeAccent = isDark ? theme.accentDark : theme.accent;
      const built = engine.build3DModel(slug, analytics, viewport3D.matLib.materials, {
        system: latestSystem,
        isDark,
        accent: themeAccent,
      });
      viewport3D.setModel(built.group, {
        refit: !cameraInitialized || forceRefit,
      });
      cameraInitialized = true;
      viewport3D.setExplode(explodeVal);
      viewport3D.setWireframe(wireframeOn);
      if (answerStrip && Array.isArray(built.answerSummary)) {
        answerStrip.innerHTML = built.answerSummary
          .map(
            (item) =>
              `<div class="at-3d-ans-cell"><span class="at-3d-ans-k">${item.label}</span><strong class="at-3d-ans-v">${item.value}</strong></div>`,
          )
          .join('');
      }
      if (layersText && built.spec && Array.isArray(built.spec.layers)) {
        layersText.textContent = `Assembly: ${built.spec.layers.join(' · ')}`;
      }
    } catch (err) {
      console.warn('3D WebGL context unavailable, switching to 2D blueprint:', err);
      if (viewport3D) {
        try { viewport3D.dispose(); } catch {}
        viewport3D = null;
      }
      setDimensionMode('2d');
    }
  }

  function render2DBlueprint(analytics, system, bumpAnim = false) {
    if (bumpAnim) animEpoch += 1;
    stage2D.dataset.epoch = String(animEpoch);
    bpHost.innerHTML = renderBlueprint(slug, analytics, system, activeLayer);
    const svg = bpHost.querySelector('.bp-svg');
    bindBlueprintCrosshair(svg, bpProbe, system);
  }

  function setDimensionMode(mode) {
    viewMode = mode === '2d' ? '2d' : '3d';
    bpPanel.dataset.viewMode = viewMode;
    studioEl.querySelectorAll('button[data-dim-mode]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.dimMode === viewMode));
    });
    stage3D.hidden = viewMode !== '3d';
    stage2D.hidden = viewMode !== '2d';
    controls2D.hidden = viewMode !== '2d';

    if (viewMode === '3d') {
      if (latestAnalytics) sync3DScene(latestAnalytics);
      if (viewport3D) {
        viewport3D.handleResize();
        viewport3D.requestRender();
      }
    } else if (latestAnalytics) {
      render2DBlueprint(latestAnalytics, latestSystem, true);
    }
  }

  let engineBooted = false;

  function updateAll(bumpAnim = false) {
    const { values, system } = readFormValues(form);
    const analytics = computeForSlug(slug, values);
    if (!analytics) return;
    latestAnalytics = analytics;
    latestSystem = system;

    // Always keep Analytical Chart updated immediately on first paint
    chartHost.innerHTML = renderChart(slug, analytics, system);

    if (viewMode === '3d') {
      if (engineBooted) {
        sync3DScene(analytics);
      }
    } else {
      render2DBlueprint(analytics, system, bumpAnim);
    }
  }

  // Event wiring for 3D/2D switcher, 2D layers, 3D camera presets, explode slider, wireframe & orbit
  studioEl.addEventListener('click', (e) => {
    const dimBtn = e.target.closest('button[data-dim-mode]');
    if (dimBtn) {
      setDimensionMode(dimBtn.dataset.dimMode);
      return;
    }

    const layerBtn = e.target.closest('button[data-layer]');
    if (layerBtn) {
      activeLayer = layerBtn.dataset.layer;
      studioEl.querySelectorAll('button[data-layer]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.layer === activeLayer));
      });
      if (latestAnalytics) render2DBlueprint(latestAnalytics, latestSystem, true);
      return;
    }

    const replayBtn = e.target.closest('button[data-replay]');
    if (replayBtn && latestAnalytics) {
      render2DBlueprint(latestAnalytics, latestSystem, true);
      return;
    }

    const camBtn = e.target.closest('button[data-cam]');
    if (camBtn && viewport3D) {
      activePreset = camBtn.dataset.cam;
      studioEl.querySelectorAll('button[data-cam]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.cam === activePreset));
      });
      viewport3D.setCameraPreset(activePreset);
      return;
    }

    const wireBtn = e.target.closest('button[data-wireframe]');
    if (wireBtn && viewport3D) {
      wireframeOn = !wireframeOn;
      wireBtn.setAttribute('aria-pressed', String(wireframeOn));
      viewport3D.setWireframe(wireframeOn);
      return;
    }

    const rotBtn = e.target.closest('button[data-autorotate]');
    if (rotBtn && viewport3D) {
      autoRotateOn = !autoRotateOn;
      rotBtn.setAttribute('aria-pressed', String(autoRotateOn));
      viewport3D.setAutoRotate(autoRotateOn);
    }
  });

  const explodeSlider = studioEl.querySelector('[data-explode-slider]');
  const explodeOut = studioEl.querySelector('[data-explode-out]');
  if (explodeSlider) {
    explodeSlider.addEventListener('input', () => {
      const pct = Number(explodeSlider.value) || 0;
      explodeVal = pct / 100;
      if (explodeOut) explodeOut.textContent = `${pct}%`;
      if (viewport3D) viewport3D.setExplode(explodeVal);
    });
  }

  let timer = null;
  const scheduleUpdate = (bump = false) => {
    clearTimeout(timer);
    timer = setTimeout(() => updateAll(bump), 45);
  };

  form.addEventListener('input', () => scheduleUpdate(false));
  form.addEventListener('change', () => scheduleUpdate(true));
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-set], button[data-reset], button[data-system]');
    if (btn) scheduleUpdate(true);
  });

  if (outEl && 'MutationObserver' in window) {
    new MutationObserver(() => {
      scheduleUpdate(false);
      outEl.querySelectorAll('.stat.lead .v').forEach((valEl) => {
        valEl.classList.remove('at-val-pop');
        void valEl.offsetWidth;
        valEl.classList.add('at-val-pop');
      });
    }).observe(outEl, { childList: true });
  }

  if ('MutationObserver' in window) {
    new MutationObserver(() => {
      if (viewport3D && latestAnalytics && viewMode === '3d') {
        sync3DScene(latestAnalytics, false);
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  window.addEventListener('beforeunload', () => {
    if (viewport3D) viewport3D.dispose();
  });

  updateAll(true);
  whenNearViewport(stage3D, () => {
    engineBooted = true;
    if (viewMode === '3d' && latestAnalytics) {
      sync3DScene(latestAnalytics, false);
    }
  });
}

/**
 * Home & Tools Hub: miniature SVG blueprints + Interactive 3D / 2D Hero Stage.
 */
function mountShowcasePages() {
  document.querySelectorAll('[data-mini-bp]').forEach((el) => {
    const slug = el.dataset.miniBp;
    const bar = el.querySelector('.at-cover-bar');
    if (bar) {
      if (!bar.querySelector('.mini-bp')) {
        bar.insertAdjacentHTML('beforeend', renderMiniCadGlyph(slug));
      }
      return;
    }
    el.innerHTML = renderMiniBlueprint(slug);
  });

  const stage = document.getElementById('hero-drafting-stage');
  if (!stage) return;

  const previewOrder = ['deck', 'stair', 'roof-pitch', 'baluster', 'concrete', 'squaring'];
  let currentIdx = 0;
  let heroMode = '3d';
  let exploded = false;
  let autoPlay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cycleTimer = null;
  let heroViewport = null;
  let heroRenderToken = 0;

  const sampleInputs = {
    deck: { length: 192, width: 144, dir: 'along', spacing: 16, joist: '2x10', lumber: 'df', support: 'attached' },
    stair: { rise: 36, target: 7.5, tread: 10, width: 36, landing: 'none' },
    'roof-pitch': { mode: 'pitch', pitch: 7, rise: 7, run: 12 },
    baluster: { basis: 'clear', rail: 72, width: 1.5, maxGap: 4 },
    concrete: { form: 'box', length: 144, width: 120, depth: 4, count: 1, waste: 10, bagYield: 0.6 },
    squaring: { a: 144, b: 192, measured: 240.06, tol: 0.125 },
  };

  // Create persistent hero stage frame once so the 3D canvas stays smooth across tab switches
  const tabsHtml = previewOrder
    .map((s) => {
      const t = TOOL_THEMES[s];
      return `<button type="button" class="at-hero-tab" data-preview="${s}" aria-pressed="false">${t.shortName}<span class="at-tab-prog" aria-hidden="true"></span></button>`;
    })
    .join('');

  stage.innerHTML = `
    <div class="at-hero-frame" data-hero-frame>
      <div class="at-hero-bar">
        <div class="at-hero-title">
          <span class="at-swatch" data-hero-swatch></span>
          <span data-hero-name></span>
          <span aria-hidden="true">·</span>
          <span class="at-hero-disc" data-hero-disc></span>
        </div>
        <div class="at-hero-bar-acts">
          <div class="at-seg at-hero-dim" role="group" aria-label="Hero preview mode">
            <button type="button" class="at-seg-btn" data-hero-mode="3d" aria-pressed="true">3D</button>
            <button type="button" class="at-seg-btn" data-hero-mode="2d" aria-pressed="false">2D</button>
          </div>
          <button type="button" class="at-hero-cycle" data-hero-explode aria-pressed="false">Explode</button>
          <button type="button" class="at-hero-cycle" data-toggle-cycle aria-pressed="${String(autoPlay)}">${autoPlay ? 'Pause' : 'Play'}</button>
          <a class="at-hero-open" data-hero-link href="/tools/deck-calculator/">Open →</a>
        </div>
      </div>
      <div class="at-hero-3d-wrap" data-hero-3d></div>
      <div class="at-hero-canvas" data-hero-2d hidden></div>
      <div class="at-hero-tabs" role="group" aria-label="Preview craft studios">${tabsHtml}</div>
    </div>
  `;

  const frameEl = stage.querySelector('[data-hero-frame]');
  const swatchEl = stage.querySelector('[data-hero-swatch]');
  const nameEl = stage.querySelector('[data-hero-name]');
  const discEl = stage.querySelector('[data-hero-disc]');
  const linkEl = stage.querySelector('[data-hero-link]');
  const explodeBtn = stage.querySelector('[data-hero-explode]');
  const toggleBtn = stage.querySelector('[data-toggle-cycle]');
  const wrap3D = stage.querySelector('[data-hero-3d]');
  const wrap2D = stage.querySelector('[data-hero-2d]');

  function scheduleNext() {
    clearTimeout(cycleTimer);
    if (!autoPlay) return;
    cycleTimer = setTimeout(() => {
      currentIdx = (currentIdx + 1) % previewOrder.length;
      renderHeroPreview(previewOrder[currentIdx]);
    }, 5600);
  }

  async function renderHeroPreview(slug) {
    const theme = TOOL_THEMES[slug];
    const analytics = computeForSlug(slug, sampleInputs[slug]);
    if (!theme || !analytics) return;

    const tok = ++heroRenderToken;
    const isDark = document.documentElement.dataset.theme === 'dark';
    const heroAccent = isDark ? theme.accentDark : theme.accent;

    stage.dataset.previewTool = slug;
    frameEl.dataset.tool = slug;
    swatchEl.style.background = heroAccent;
    nameEl.textContent = theme.name;
    discEl.textContent = theme.discipline;
    linkEl.href = theme.path;
    explodeBtn.hidden = heroMode !== '3d';
    toggleBtn.textContent = autoPlay ? 'Pause' : 'Play';
    toggleBtn.setAttribute('aria-pressed', String(autoPlay));

    stage.querySelectorAll('.at-hero-tab').forEach((btn) => {
      const active = btn.dataset.preview === slug;
      btn.setAttribute('aria-pressed', String(active));
      const prog = btn.querySelector('.at-tab-prog');
      if (prog) {
        prog.style.display = active && autoPlay ? 'block' : 'none';
        if (active && autoPlay) {
          prog.style.animation = 'none';
          void prog.offsetWidth;
          prog.style.animation = '';
        }
      }
    });

    if (heroMode === '3d') {
      wrap3D.hidden = false;
      wrap2D.hidden = true;
      const engine = await load3DEngine();
      // Abort stale async preview renders if user switched tabs or mode during import
      if (tok !== heroRenderToken || heroMode !== '3d') return;
      if (!engine) {
        heroMode = '2d';
        renderHeroPreview(slug);
        return;
      }
      try {
        if (!heroViewport) {
          heroViewport = new engine.Atelier3DViewport(wrap3D, {
            height: 348,
            mobileHeight: 260,
            autoRotate: true,
          });
        }
        if (heroViewport.matLib && heroViewport.matLib.syncAccent) {
          heroViewport.matLib.syncAccent(heroAccent);
        }
        const built = engine.build3DModel(slug, analytics, heroViewport.matLib.materials, {
          system: 'imperial',
          isDark,
          accent: heroAccent,
        });
        heroViewport.setModel(built.group, { refit: true });
        heroViewport.setExplode(exploded ? 0.82 : 0);
      } catch (err) {
        console.warn('Hero 3D WebGL context unavailable, falling back to 2D blueprint:', err);
        if (heroViewport) {
          try { heroViewport.dispose(); } catch {}
          heroViewport = null;
        }
        heroMode = '2d';
        stage.querySelectorAll('button[data-hero-mode]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.heroMode === '2d'));
        });
        renderHeroPreview(slug);
        return;
      }
    } else {
      wrap3D.hidden = true;
      wrap2D.hidden = false;
      wrap2D.innerHTML = renderBlueprint(slug, analytics, 'imperial', theme.layers[0].id);
      bindBlueprintCrosshair(wrap2D.querySelector('.bp-svg'), null, 'imperial');
    }

    if (tok === heroRenderToken) scheduleNext();
  }

  stage.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('button[data-hero-mode]');
    if (modeBtn) {
      heroMode = modeBtn.dataset.heroMode;
      stage.querySelectorAll('button[data-hero-mode]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.heroMode === heroMode));
      });
      renderHeroPreview(previewOrder[currentIdx]);
      return;
    }

    const expBtn = e.target.closest('button[data-hero-explode]');
    if (expBtn) {
      exploded = !exploded;
      expBtn.setAttribute('aria-pressed', String(exploded));
      if (heroViewport) heroViewport.setExplode(exploded ? 0.85 : 0);
      return;
    }

    const cycBtn = e.target.closest('button[data-toggle-cycle]');
    if (cycBtn) {
      autoPlay = !autoPlay;
      renderHeroPreview(previewOrder[currentIdx]);
      return;
    }

    const tabBtn = e.target.closest('button[data-preview]');
    if (tabBtn) {
      const slug = tabBtn.dataset.preview;
      currentIdx = previewOrder.indexOf(slug);
      autoPlay = false;
      clearTimeout(cycleTimer);
      renderHeroPreview(slug);
    }
  });

  stage.addEventListener('pointerenter', () => clearTimeout(cycleTimer));
  stage.addEventListener('pointerleave', () => {
    if (autoPlay) scheduleNext();
  });

  if ('MutationObserver' in window) {
    new MutationObserver(() => {
      renderHeroPreview(previewOrder[currentIdx]);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  window.addEventListener('beforeunload', () => {
    if (heroViewport) heroViewport.dispose();
  });

  renderHeroPreview(previewOrder[currentIdx]);
}

/**
 * Staggered scroll-reveal choreography (zero-latency accessible fallback).
 */
function initScrollReveal() {
  const nodes = Array.from(document.querySelectorAll('.at-card, .at-craft-tile, .at-guide-row, .at-panel'));
  if (!nodes.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    return;
  }

  const revealVisible = () => {
    const cutoff = window.innerHeight + 80;
    nodes.forEach((el) => {
      if (el.classList.contains('is-revealed')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < cutoff) {
        el.classList.add('is-revealed');
        io.unobserve(el);
      }
    });
  };

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 80) {
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: '120px 0px 80px 0px' },
  );

  nodes.forEach((el, idx) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 80) {
      el.classList.add('is-revealed');
    } else {
      el.style.setProperty('--rev-d', `${(idx % 3) * 45}ms`);
      el.classList.add('at-reveal');
      io.observe(el);
    }
  });

  window.addEventListener('scroll', revealVisible, { passive: true });
  window.addEventListener('hashchange', () => setTimeout(revealVisible, 60));
}

function boot() {
  const slug = resolveToolSlug(location.pathname);
  if (slug) {
    document.documentElement.dataset.tool = slug;
    refineInstrumentToolbar(slug);
    mountCalculatorStudio(slug);
  } else {
    mountShowcasePages();
  }

  if (!slug && !document.documentElement.dataset.tool) {
    document.documentElement.dataset.tool = 'hub';
  }

  initScrollReveal();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
