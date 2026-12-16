import test from 'node:test';
import assert from 'node:assert/strict';
import { TOOL_ORDER } from '../site/js/atelier/themes.js';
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
} from '../site/js/atelier/geometry.js';
import { compute3DSpec, CAMERA_PRESETS_3D } from '../site/js/atelier/layout3d.js';

const SAMPLE_ANALYTICS = {
  deck: () => computeDeckAnalytics({ length: 192, width: 144, dir: 'along', spacing: 16, joist: '2x10', lumber: 'df', support: 'attached' }),
  stair: () => computeStairAnalytics({ rise: 36, target: 7.5, tread: 10, width: 36, landing: 'none' }),
  baluster: () => computeBalusterAnalytics({ basis: 'clear', rail: 72, width: 1.5, maxGap: 4 }),
  'roof-pitch': () => computePitchAnalytics({ mode: 'pitch', pitch: 7, rise: 7, run: 12 }),
  'roof-area': () => computeRoofAreaAnalytics({ planL: 480, planW: 336, pitch: 6, overhang: 16 }),
  rafter: () => computeRafterAnalytics({ span: 288, pitch: 7, overhang: 16, depth: 7.25 }),
  squaring: () => computeSquaringAnalytics({ a: 144, b: 192, measured: 240.06, tol: 0.125 }),
  'feet-and-inches': () => computeTapeAnalytics({ a: 103.375, b: 0 }),
  concrete: () => computeConcreteAnalytics({ form: 'box', length: 144, width: 120, depth: 4, count: 1, waste: 10, bagYield: 0.6 }),
  gravel: () => computeGravelAnalytics({ length: 240, width: 144, depth: 4, density: 1.4 }),
  mulch: () => computeMulchAnalytics({ shape: 'ring', diameter: 72, innerDiameter: 18, depth: 3 }),
};

test('compute3DSpec produces valid finite geometry specs for all 11 calculators', () => {
  for (const slug of TOOL_ORDER) {
    const analytics = SAMPLE_ANALYTICS[slug]();
    const spec = compute3DSpec(slug, analytics);
    assert.equal(spec.slug, slug);
    assert.ok(Array.isArray(spec.layers) && spec.layers.length >= 3, `${slug} should have >=3 explodable structural layers`);
    for (const [k, v] of Object.entries(spec)) {
      if (typeof v === 'number') {
        assert.ok(Number.isFinite(v), `${slug}.${k} must be finite, got ${v}`);
      }
    }
  }
});

test('3D specs propagate live calculator modes and dimensions accurately', () => {
  // Deck freestanding vs attached
  const freeDeck = compute3DSpec('deck', computeDeckAnalytics({ length: 240, width: 168, dir: 'across', support: 'free', spacing: 12, joist: '2x12' }));
  assert.equal(freeDeck.attached, false);
  assert.ok(freeDeck.beamLines >= 2);
  assert.equal(freeDeck.dir, 'across');

  // Stair wider width switches to 4 stringers and taller rise adds risers
  const wideStair = compute3DSpec('stair', computeStairAnalytics({ rise: 72, target: 7.2, tread: 10.5, width: 54, landing: 'straight' }));
  assert.equal(wideStair.stringerCount, 4);
  assert.equal(wideStair.hasLanding, true);
  assert.ok(wideStair.risers >= 10);

  // Baluster code fail when maxGap > 4
  const wideGapBal = compute3DSpec('baluster', computeBalusterAnalytics({ basis: 'clear', rail: 72, width: 1.5, maxGap: 5.5 }));
  assert.equal(wideGapBal.codePass, false);

  // Squaring out-of-square skew detection
  const skewed = compute3DSpec('squaring', computeSquaringAnalytics({ a: 144, b: 192, measured: 242.5, tol: 0.125 }));
  assert.equal(skewed.isSquare, false);
  assert.ok(skewed.skew > 0);

  // Concrete column & steps forms
  const colConcrete = compute3DSpec('concrete', computeConcreteAnalytics({ form: 'column', diameter: 12, height: 48, count: 6 }));
  assert.equal(colConcrete.form, 'column');
  assert.equal(colConcrete.columnCount, 6);

  const stepConcrete = compute3DSpec('concrete', computeConcreteAnalytics({ form: 'steps', stepWidth: 48, rise: 7, run: 11, steps: 5 }));
  assert.equal(stepConcrete.form, 'steps');
  assert.equal(stepConcrete.steps, 5);

  // Mulch ring inner/outer proportions
  const ringMulch = compute3DSpec('mulch', computeMulchAnalytics({ shape: 'ring', diameter: 96, innerDiameter: 24, depth: 4 }));
  assert.equal(ringMulch.shape, 'ring');
  assert.ok(ringMulch.innerR < ringMulch.bedR);

  // Gravel deeper lift increases layer thickness
  const shallowG = compute3DSpec('gravel', computeGravelAnalytics({ length: 240, width: 120, depth: 2 }));
  const deepG = compute3DSpec('gravel', computeGravelAnalytics({ length: 240, width: 120, depth: 8 }));
  assert.ok(deepG.baseLiftH > shallowG.baseLiftH);
});

test('CAMERA_PRESETS_3D exposes valid 3-vector positions and look targets', () => {
  for (const key of ['iso', 'elev', 'plan', 'detail']) {
    const preset = CAMERA_PRESETS_3D[key];
    assert.ok(preset, `Missing camera preset ${key}`);
    assert.equal(preset.pos.length, 3);
    assert.equal(preset.target.length, 3);
    preset.pos.forEach((n) => assert.ok(Number.isFinite(n)));
    preset.target.forEach((n) => assert.ok(Number.isFinite(n)));
  }
});
