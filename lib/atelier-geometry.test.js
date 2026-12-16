import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveToolSlug, TOOL_ORDER, TOOL_THEMES } from '../site/js/atelier/themes.js';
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

test('all 11 tool themes are registered with distinct slugs and paths', () => {
  assert.equal(TOOL_ORDER.length, 11);
  for (const slug of TOOL_ORDER) {
    const theme = TOOL_THEMES[slug];
    assert.ok(theme, `missing theme for ${slug}`);
    assert.equal(resolveToolSlug(theme.path), slug);
  }
  assert.equal(resolveToolSlug('/'), null);
  assert.equal(resolveToolSlug('/guides/deck-joist-spacing/'), null);
});

test('deck analytics evaluates IRC R507.6 span utilization across 2x6..2x12', () => {
  const res = computeDeckAnalytics({
    length: 192,
    width: 144,
    dir: 'along',
    spacing: 16,
    joist: '2x10',
    lumber: 'df',
    support: 'attached',
  });
  assert.equal(res.bays, 1);
  assert.equal(res.beamLines, 1);
  assert.equal(res.spanBars.length, 4);
  assert.equal(res.spanBars.find((b) => b.key === '2x10').fitsSingleSpan, true);
  assert.equal(res.spanBars.find((b) => b.key === '2x6').fitsSingleSpan, false);
});

test('stair analytics computes equal risers and Blondel 2R+G comfort zone', () => {
  const res = computeStairAnalytics({ rise: 36, target: 7.5, tread: 10, width: 36 });
  assert.equal(res.risers, 5);
  assert.ok(Math.abs(res.riser - 7.2) < 1e-6);
  assert.ok(Math.abs(res.blondelIn - 24.4) < 1e-6);
  assert.equal(res.ircOk, true);
  assert.equal(res.comfortOk, true);
});

test('baluster analytics enforces 4-inch sphere limit and builds N-2..N+2 curve', () => {
  const res = computeBalusterAnalytics({ basis: 'clear', rail: 72, width: 1.5, maxGap: 4 });
  assert.equal(res.spherePasses, true);
  assert.ok(res.gap <= 4.0001);
  const fewer = res.sensitivity.find((s) => s.count === res.count - 1);
  assert.ok(fewer && !fewer.passesCode);
});

test('roof pitch analytics computes sec(theta) slope multiplier and material thresholds', () => {
  const low = computePitchAnalytics({ mode: 'pitch', pitch: 2 });
  assert.ok(Math.abs(low.multiplier - Math.hypot(2, 12) / 12) < 1e-6);
  assert.equal(low.materials.find((m) => m.name === 'Standard asphalt shingles').compatible, false);
  assert.equal(low.materials.find((m) => m.name === 'Standing-seam metal').compatible, true);
});

test('roof area, rafter, squaring, tape, concrete, gravel, and mulch analytics compute accurately', () => {
  const roof = computeRoofAreaAnalytics({ pitch: 6, planL: 480, planW: 360, overhang: 12, waste: 10 });
  assert.ok(roof.slopedNetSqFt > roof.houseFootprintSqFt);
  assert.ok(roof.bundles > 0);

  const rafter = computeRafterAnalytics({ roof: 'gable', span: 288, pitch: 6, overhang: 12, ridge: 1.5, seat: 3.5, depth: 9.25 });
  assert.ok(rafter.totalLength > rafter.commonLength);
  assert.ok(rafter.chosenStockFt * 12 >= rafter.totalLength);

  const sq = computeSquaringAnalytics({ a: 144, b: 192, measured: 240.5, tol: 0.125 });
  assert.ok(Math.abs(sq.targetDiag - 240) < 1e-6);
  assert.equal(sq.withinTol, false);
  assert.ok(Math.abs(sq.cornerShift - 0.25) < 1e-6);

  const tape = computeTapeAnalytics({ a: 63.5, b: 32.75, denom: '16' });
  assert.ok(Math.abs(tape.result - 96.25) < 1e-6);
  assert.equal(tape.precisions.length, 4);

  const conc = computeConcreteAnalytics({ form: 'box', length: 144, width: 120, depth: 4, count: 1, waste: 10 });
  assert.ok(conc.cubicYards > 1.5);
  assert.equal(conc.bagComparison.length, 3);

  const grav = computeGravelAnalytics({ shape: 'rect', length: 240, width: 120, depth: 4, density: 1.4, compaction: 10, waste: 5 });
  assert.ok(grav.looseDepthIn > grav.depth);
  assert.ok(grav.tons > 0);

  const mulch = computeMulchAnalytics({ shape: 'ring', diameter: 72, innerDiameter: 18, depth: 3, bagSize: 2, ydPrice: 35, bagPrice: 4.5, delivery: 60 });
  assert.ok(mulch.breakEvenYards > 0);
  assert.equal(mulch.curvePoints.length, 7);
});
