// Validation examples published on /methodology/ and in
// site/data/validation-examples.csv, recomputed from first principles.
// These tests deliberately do not import the calculator code: the point is
// that the published numbers are checked by independent arithmetic, so an
// edit to either the page, the CSV, or a formula that changes a published
// figure fails here instead of drifting silently.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, '..');

const close = (actual, expected, tol = 1e-9) =>
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `expected ${actual} to be within ${tol} of ${expected}`,
  );

// Slope factor for a pitch of x in 12: sqrt(x^2 + 12^2) / 12.
const slopeFactor = (x) => Math.hypot(x, 12) / 12;

test('roof pitch: 6:12 angle, grade, slope factor and rafter line', () => {
  close((Math.atan(6 / 12) * 180) / Math.PI, 26.56505117707799);
  assert.equal((6 / 12) * 100, 50);
  close(slopeFactor(6), 1.118033988749895);
  close(12 * slopeFactor(6), 13.416407864998739);
});

test('pitch chart values: slope factors and angles for common pitches', () => {
  // [pitch, angle degrees, slope factor] as published in the pitch chart.
  const chart = [
    [1, 4.763641690726177, 1.0034662145741078],
    [2, 9.462322208025617, 1.0137937550497034],
    [3, 14.036243467926479, 1.0307764064044151],
    [4, 18.43494882292201, 1.0540925533894598],
    [6, 26.56505117707799, 1.118033988749895],
    [8, 33.690067525979785, 1.2018504251546631],
    [9, 36.86989764584402, 1.25],
    [12, 45, Math.SQRT2],
    [18, 56.309932474020215, 1.8027756377319946],
  ];
  for (const [pitch, deg, factor] of chart) {
    close((Math.atan(pitch / 12) * 180) / Math.PI, deg, 1e-9);
    close(slopeFactor(pitch), factor, 1e-9);
  }
  // OSHA low-slope boundary: 4:12 is the steepest low-slope roof.
  close(slopeFactor(4), Math.hypot(4, 12) / 12);
});

test('deck: rows, boards to buy, joists, posts and screws for 16 x 12 ft', () => {
  const rows = Math.ceil((144 + 0.125) / (5.5 + 0.125));
  assert.equal(rows, 26);
  assert.equal(Math.ceil(rows * 1.1), 29); // 10% waste, rounded up
  const joists = Math.ceil(192 / 16) + 1;
  assert.equal(joists, 13);
  assert.equal(Math.ceil(192 / 96) + 1, 3); // posts per beam line at 8 ft o.c.
  assert.equal(rows * joists * 2, 676); // two face screws per crossing
  // 2x10 Douglas fir group at 16 in o.c.: IRC Table R507.6 span 13 ft 7 in.
  assert.ok(144 <= 13 * 12 + 7, '12 ft joist span fits the table limit');
});

test('stair: equal risers, run, stringer line and first cut for 36 in rise', () => {
  let risers = Math.round(36 / 7.5);
  while (36 / risers > 7.75) risers += 1; // IRC R311.7.5.1 maximum riser
  assert.equal(risers, 5);
  const riser = 36 / risers;
  close(riser, 7.2);
  const treads = risers - 1; // upper floor is the top step
  assert.equal(treads, 4);
  assert.equal(treads * 10, 40);
  close(Math.hypot(36, 40), 53.81449618829485);
  close((Math.atan2(riser, 10) * 180) / Math.PI, 35.75388725443675);
  close(riser - 1, 6.2); // first cut less 1 in tread thickness
  assert.equal(Math.ceil(36 / 16) + 1, 4); // stringers at 16 in o.c.
  close(2 * riser + 10, 24.4); // 2R + G
  // Approved Document K: 2R + G between 550 and 700 mm.
  assert.ok(24.4 * 25.4 >= 550 && 24.4 * 25.4 <= 700);
});

test('roof area: plan, sloped area, squares and bundles for 40 x 30 ft at 6:12', () => {
  const planSqFt = (40 + 2) * (30 + 2); // 12 in overhang all round
  assert.equal(planSqFt, 1344);
  const roofSqFt = planSqFt * slopeFactor(6);
  close(roofSqFt, 1502.6376808798586, 1e-9);
  close(roofSqFt / 100, 15.026376808798586, 1e-9); // roofing squares
  assert.equal(Math.ceil((roofSqFt / 100) * 1.1 * 3), 50); // bundles, 10% waste
  close(50 / 3, 16.666666666666668); // squares to buy
});

test('concrete: slab volume, waste, cubic yards and bags', () => {
  const netFt3 = (12 * 10 * 4) / 12;
  assert.equal(netFt3, 40);
  close(netFt3 / 27, 1.4814814814814814);
  const orderFt3 = netFt3 * 1.1;
  close(orderFt3, 44);
  close(orderFt3 / 27, 1.6296296296296295);
  assert.equal(Math.ceil(orderFt3 / 0.6), 74); // 80 lb bags at 0.60 cu ft yield
  assert.equal(27 / 0.6, 45); // bags per cubic yard
  // Other published yields: 40/50/60 lb bags.
  assert.equal(27 / 0.3, 90);
  assert.equal(27 / 0.375, 72);
  assert.equal(27 / 0.45, 60);
});

test('gravel: net volume, waste and compaction multiply, weight and coverage', () => {
  const netYd = (200 * 4) / 324; // sq ft x depth in inches / 324 = cu yd
  close(netYd, 2.4691358024691357);
  const orderYd = netYd * 1.05 * 1.1; // 5% waste, 10% compaction: 15.5% total
  close(orderYd, 2.851851851851852);
  close(1.05 * 1.1 - 1, 0.155);
  close(orderYd * 1.4, 3.992592592592592); // tons at 1.4 tons per cu yd
  close(324 / 4 / 1.4, 57.85714285714286); // sq ft coverage per ton at 4 in
});

test('mulch: bulk volume, bags and coverage for a 20 x 5 ft bed at 3 in', () => {
  const netYd = (100 * 3) / 324;
  close(netYd, 0.9259259259259259);
  close(netYd * 1.05, 0.9722222222222222); // 5% waste
  assert.equal(Math.ceil((100 * 3) / 12 * 1.05 / 2), 14); // 2 cu ft bags
  assert.equal(324 / 3, 108); // sq ft per cubic yard at 3 in deep
});

test('baluster: smallest count keeping every gap strictly under 4 in', () => {
  const gap = (n) => (72 - n * 1.5) / (n + 1);
  assert.ok(gap(12) > 4, '12 balusters leave gaps over the limit');
  close(gap(13), 3.75);
  assert.ok(gap(13) < 4, 'gap must be strictly under the 4 in sphere limit');
  close(1.5 + gap(13), 5.25); // on centre
});

test('squaring: 12 x 16 ft diagonal, tolerance and 3-4-5 scaling', () => {
  assert.equal(Math.hypot(144, 192), 240);
  assert.equal(240.5 - 240, 0.5); // measured difference
  assert.ok(Math.abs(0.5) > 0.125, 'outside the 1/8 in tolerance');
  assert.deepEqual([3 * 48, 4 * 48, 5 * 48], [144, 192, 240]);
});

test('rafter: run, rise, line and tail lengths, birdsmouth notch limit', () => {
  const run = 288 / 2 - 1.5 / 2; // half span less half the ridge board
  assert.equal(run, 143.25);
  close(run * (6 / 12), 71.625); // rise
  close(run * slopeFactor(6), 160.15836888842244); // line length
  close((run + 12) * slopeFactor(6), 173.5747767534212); // with 12 in overhang
  const plumb = 3.5 * (6 / 12); // seat x pitch ratio
  close(plumb, 1.75);
  const notch = plumb / slopeFactor(6);
  close(notch, 1.5652475842498528);
  close(9.25 / 4, 2.3125); // IRC R802.7.1 quarter-depth limit
  assert.ok(notch <= 2.3125);
  close(9.25 * slopeFactor(6) - plumb, 8.591814395936527); // height above plate
  close(run * Math.sqrt(2 + (6 / 12) ** 2), 214.875); // hip at 45 degree plan
});

test('feet and inches: exact addition, one final rounding, metric conversion', () => {
  const total = 63.5 + 32.75; // 5 ft 3.5 in + 2 ft 8.75 in, in inches
  assert.equal(total, 96.25);
  assert.equal(Math.round(total * 16) / 16, 96.25); // exact on a 1/16 in mark
  close(total * 25.4, 2444.75); // mm, exact 25.4 mm per inch
  // A value between marks rounds once, at the end: 1/3 in to nearest 1/16.
  assert.equal(Math.round((1 / 3) * 16) / 16, 5 / 16);
});

test('unit conversions used across the calculators', () => {
  close(12 * 25.4, 304.8); // one foot in mm
  close(1.6296296296296295 * 0.764554858, 1.245941250074074, 1e-9); // yd3 to m3
  close(200 * 0.09290304, 18.580608); // sq ft to m2
});

test('published CSV and methodology page carry the same validation figures', () => {
  const csv = fs.readFileSync(
    path.join(repoRoot, 'site/data/validation-examples.csv'),
    'utf8',
  );
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'calculator,inputs,expected_output,unit,basis_or_source');
  assert.equal(lines.length, 12); // header plus one row per calculator
  for (const slug of [
    'deck', 'stair', 'roof-pitch', 'roof-area', 'concrete', 'gravel',
    'mulch', 'baluster', 'squaring', 'rafter', 'feet-and-inches',
  ]) {
    assert.ok(
      lines.some((line) => line.startsWith(`${slug},`)),
      `CSV is missing the ${slug} row`,
    );
  }

  const page = fs.readFileSync(
    path.join(repoRoot, 'site/methodology/index.html'),
    'utf8',
  );
  for (const figure of [
    '29 boards to buy',
    '5 risers of 7.2 in',
    'slope factor 1.118',
    '1,502.6 sq ft roof',
    '74 bags',
    '2.85 yd³ to order',
    '14 bags',
    '13 balusters',
    'Target diagonal 240 in',
    '160.16 in line length',
    '96.25 in = 8′ 0¼″',
    '/data/validation-examples.csv',
    'hello@layoutmath.com',
    '/editorial-policy/',
    '/contact/',
  ]) {
    assert.ok(page.includes(figure), `methodology page is missing: ${figure}`);
  }
});

test('guides feed and reference CSVs match the guides on disk', () => {
  const siteDir = path.join(repoRoot, 'site');
  const guideDirs = fs
    .readdirSync(path.join(siteDir, 'guides'))
    .filter((d) => fs.statSync(path.join(siteDir, 'guides', d)).isDirectory());
  const feedPath = path.join(siteDir, 'feed.xml');
  if (fs.existsSync(feedPath)) {
    const feed = fs.readFileSync(feedPath, 'utf8');
    assert.ok(feed.startsWith('<?xml'), 'feed.xml should be XML');
    for (const slug of guideDirs) {
      assert.ok(
        feed.includes(`https://layoutmath.com/guides/${slug}/`),
        `feed.xml missing entry for ${slug}`,
      );
    }
    const entries = feed.match(/<entry>/g) || [];
    const hub = fs.readFileSync(path.join(siteDir, 'guides', 'index.html'), 'utf8');
    for (const m of hub.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const parsed = JSON.parse(m[1]);
      if (parsed['@type'] === 'CollectionPage') {
        assert.equal(parsed.mainEntity.itemListElement.length, guideDirs.length);
      }
    }
    assert.equal(entries.length, guideDirs.length, 'one feed entry per guide');
  }
  for (const csv of ['fraction-conversions.csv', 'gravel-densities.csv']) {
    const csvPath = path.join(siteDir, 'data', csv);
    if (!fs.existsSync(csvPath)) continue;
    const lines = fs.readFileSync(csvPath, 'utf8').trim().split('\n');
    assert.ok(lines.length >= 4, `${csv} should have a header and data rows`);
    const cols = lines[0].split(',').length;
    for (const line of lines) assert.equal(line.split(',').length, cols, `${csv} ragged row`);
  }
});
