/**
 * Pure decoupled geometry, engineering telemetry, and analytical chart models
 * for all 11 LayoutMath calculators. Zero DOM dependencies so every formula
 * and chart series is deterministically unit-testable via node:test.
 */

const IRC_DECK_SPANS = {
  sp: { '2x6': [119, 108, 91], '2x8': [157, 142, 116], '2x10': [194, 168, 137], '2x12': [216, 198, 162] },
  df: { '2x6': [114, 100, 82], '2x8': [150, 133, 109], '2x10': [188, 163, 133], '2x12': [216, 189, 154] },
  rw: { '2x6': [106, 96, 82], '2x8': [140, 127, 104], '2x10': [179, 156, 127], '2x12': [209, 181, 148] },
};

const STOCK_FEET = [8, 10, 12, 14, 16, 18, 20, 24];

export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatFractionInches(inches, denom = 16) {
  if (!Number.isFinite(inches)) return '—';
  const sign = inches < 0 ? '−' : '';
  const abs = Math.abs(inches);
  let whole = Math.floor(abs + 1e-8);
  let num = Math.round((abs - whole) * denom);
  if (num === denom) {
    whole += 1;
    num = 0;
  }
  if (num === 0) return `${sign}${whole}″`;
  const d = gcd(num, denom);
  const frac = `${num / d}/${denom / d}`;
  return whole ? `${sign}${whole} ${frac}″` : `${sign}${frac}″`;
}

export function formatDim(inches, system = 'imperial') {
  if (!Number.isFinite(inches)) return '—';
  if (system === 'metric') {
    const mm = inches * 25.4;
    if (Math.abs(mm) >= 1000) return `${(mm / 1000).toFixed(2).replace(/\.?0+$/, '')} m`;
    return `${Math.round(mm)} mm`;
  }
  const abs = Math.abs(inches);
  if (abs < 12) return formatFractionInches(inches, 16);
  const sign = inches < 0 ? '−' : '';
  const rounded = Math.round(abs * 16) / 16;
  let ft = Math.floor(rounded / 12);
  let rem = Math.round((rounded - ft * 12) * 16) / 16;
  if (rem >= 12 - 1e-9) {
    ft += 1;
    rem = 0;
  }
  if (rem < 1e-6) return `${sign}${ft}′`;
  return `${sign}${ft}′ ${formatFractionInches(rem, 16)}`;
}

/**
 * 1. DECK: Span envelope comparison across 2x6..2x12 + structural framing summary
 */
export function computeDeckAnalytics(v) {
  const length = Math.max(12, Number(v.length) || 192);
  const width = Math.max(12, Number(v.width) || 144);
  const alongLength = v.dir !== 'across';
  const boardWidth = Math.max(1, Number(v.boardWidth) || 5.5);
  const gap = Math.max(0, Number(v.gap) || 0.125);
  const spacing = Math.max(6, Number(v.spacing) || 16);
  const postSpacing = Math.max(24, Number(v.postSpacing) || 96);
  const lumber = IRC_DECK_SPANS[v.lumber] ? v.lumber : 'df';
  const selectedJoist = IRC_DECK_SPANS[lumber][v.joist] ? v.joist : '2x10';
  const attached = v.support !== 'free';

  const joistSpan = alongLength ? width : length;
  const beamRun = alongLength ? length : width;
  const rows = Math.max(1, Math.ceil((joistSpan + gap) / (boardWidth + gap) - 1e-9));
  const joistLines = Math.max(2, Math.ceil(beamRun / spacing - 1e-9) + 1);

  const spacingIdx = spacing <= 12 ? 0 : spacing <= 16 ? 1 : 2;
  const maxSpanFor = (size) => {
    const base = IRC_DECK_SPANS[lumber][size][spacingIdx];
    return spacing > 24 ? base * Math.sqrt(24 / spacing) : base;
  };

  const selectedMaxSpan = maxSpanFor(selectedJoist);
  const bays = Math.max(1, Math.ceil(joistSpan / selectedMaxSpan - 1e-9));
  const pieceSpan = joistSpan / bays;
  const beamLines = attached ? bays : bays + 1;
  const postsPerLine = Math.max(2, Math.ceil(beamRun / postSpacing - 1e-9) + 1);

  const spanBars = ['2x6', '2x8', '2x10', '2x12'].map((size) => {
    const maxSpan = maxSpanFor(size);
    const ratio = joistSpan / maxSpan;
    return {
      size: size.replace('x', '×'),
      key: size,
      maxSpan,
      actualSpan: joistSpan,
      utilizationPct: Math.round(ratio * 100),
      fitsSingleSpan: joistSpan <= maxSpan + 1e-6,
      selected: size === selectedJoist,
    };
  });

  return {
    length,
    width,
    alongLength,
    spacing,
    rows,
    joistLines,
    joistSpan,
    pieceSpan,
    bays,
    beamLines,
    postsPerLine,
    attached,
    selectedJoist,
    selectedMaxSpan,
    spanBars,
  };
}

/**
 * 2. STAIRS: Stringer geometry & Blondel 2R + G comfort envelope
 */
export function computeStairAnalytics(v) {
  const totalRise = Math.max(7, Number(v.rise) || 36);
  const target = clamp(Number(v.target) || 7.5, 4, 9);
  const tread = clamp(Number(v.tread) || 10, 6, 18);
  const width = clamp(Number(v.width) || 36, 24, 96);
  const topIsLanding = v.top !== 'tread';
  const landing = v.landing === 'straight' || v.landing === 'turn' ? v.landing : 'none';

  let risers = Math.max(1, Math.round(totalRise / target));
  while (totalRise / risers > 7.7500001 && risers < 40) risers += 1;
  const riser = totalRise / risers;
  const treads = topIsLanding ? Math.max(0, risers - 1) : risers;
  const totalRun = Math.max(tread, treads * tread);
  const stringerLength = Math.hypot(totalRise, totalRun);
  const angleDeg = (Math.atan2(riser, tread) * 180) / Math.PI;
  const blondelIn = 2 * riser + tread;
  const blondelMm = blondelIn * 25.4;

  const ircOk = riser <= 7.7501 && tread >= 9.9999;
  const comfortOk = blondelIn >= 24 && blondelIn <= 25.5;
  const ukComfortOk = blondelMm >= 550 && blondelMm <= 700;

  return {
    totalRise,
    risers,
    riser,
    treads,
    tread,
    totalRun,
    width,
    stringerLength,
    angleDeg,
    blondelIn,
    blondelMm,
    landing,
    ircOk,
    comfortOk,
    ukComfortOk,
  };
}

/**
 * 3. BALUSTERS: Clear opening geometry & sensitivity across N-2..N+2
 */
export function computeBalusterAnalytics(v) {
  const rawRail = Math.max(12, Number(v.rail) || 72);
  const postWidth = Math.max(0, Number(v.postWidth) || 3.5);
  const clearOpening = v.basis === 'oc' ? Math.max(6, rawRail - postWidth) : rawRail;
  const balusterWidth = clamp(Number(v.width) || 1.5, 0.25, 6);
  const maxGap = clamp(Number(v.maxGap) || 4, 1, 8);

  const count = Math.max(1, Math.ceil((clearOpening - maxGap) / (balusterWidth + maxGap) - 1e-9));
  const gap = (clearOpening - count * balusterWidth) / (count + 1);
  const onCenter = balusterWidth + gap;
  const spherePasses = gap < 4.0001;

  const sensitivity = [];
  for (let delta = -2; delta <= 2; delta += 1) {
    const n = count + delta;
    if (n < 1) continue;
    const g = (clearOpening - n * balusterWidth) / (n + 1);
    sensitivity.push({
      count: n,
      gap: Math.max(0, g),
      selected: delta === 0,
      passesCode: g <= maxGap + 1e-6,
    });
  }

  return {
    clearOpening,
    balusterWidth,
    maxGap,
    count,
    gap: Math.max(0, gap),
    onCenter,
    spherePasses,
    sensitivity,
  };
}

/**
 * 4. ROOF PITCH: Angle, multiplier curve & roofing material thresholds
 */
export function computePitchAnalytics(v) {
  const mode = v.mode || 'rise-run';
  let pitch = 6;
  let rise = 6;
  let run = 12;

  if (mode === 'pitch') {
    pitch = clamp(Number(v.pitch) || 6, 0.25, 24);
    rise = pitch;
    run = 12;
  } else if (mode === 'angle') {
    const deg = clamp(Number(v.angle) || 26.57, 1, 75);
    pitch = Math.tan((deg * Math.PI) / 180) * 12;
    rise = pitch;
    run = 12;
  } else {
    rise = Math.max(0.25, Number(v.rise) || 6);
    run = Math.max(0.5, Number(v.run) || 12);
    pitch = (rise / run) * 12;
  }

  const angleDeg = (Math.atan2(pitch, 12) * 180) / Math.PI;
  const gradePct = (pitch / 12) * 100;
  const multiplier = Math.hypot(pitch, 12) / 12;

  const curve = [];
  for (let p = 0; p <= 18; p += 1) {
    curve.push({ pitch: p, multiplier: Math.hypot(p, 12) / 12 });
  }

  const materials = [
    { name: 'TPO / EPDM membrane', minPitch: 0.25, maxPitch: 4 },
    { name: 'Standing-seam metal', minPitch: 1, maxPitch: 18 },
    { name: 'Asphalt shingles (low-slope underlay)', minPitch: 2, maxPitch: 18 },
    { name: 'Standard asphalt shingles', minPitch: 4, maxPitch: 18 },
    { name: 'Wood shakes & slate', minPitch: 4, maxPitch: 18 },
  ].map((m) => ({
    ...m,
    compatible: pitch >= m.minPitch - 1e-6,
  }));

  return { pitch, rise, run, angleDeg, gradePct, multiplier, curve, materials };
}

/**
 * 5. ROOF AREA: Isometric projection & stacked area/bundle breakdown
 */
export function computeRoofAreaAnalytics(v) {
  const pitch = v.mode === 'angle'
    ? Math.tan((clamp(Number(v.angle) || 26.57, 1, 75) * Math.PI) / 180) * 12
    : clamp(Number(v.pitch) || 6, 0.25, 24);
  const planL = Math.max(24, Number(v.planL) || 480);
  const planW = Math.max(24, Number(v.planW) || 360);
  const overhang = Math.max(0, Number(v.overhang) || 12);
  const waste = clamp(Number(v.waste) || 10, 0, 50);
  const bundlesPerSquare = clamp(Number(v.bundlesPerSquare) || 3, 1, 6);

  const multiplier = Math.hypot(pitch, 12) / 12;
  const houseFootprintSqFt = (planL * planW) / 144;
  const totalPlanSqFt = ((planL + 2 * overhang) * (planW + 2 * overhang)) / 144;
  const overhangPlanSqFt = Math.max(0, totalPlanSqFt - houseFootprintSqFt);
  const slopedNetSqFt = totalPlanSqFt * multiplier;
  const slopeDeltaSqFt = Math.max(0, slopedNetSqFt - totalPlanSqFt);
  const wasteSqFt = slopedNetSqFt * (waste / 100);
  const totalOrderSqFt = slopedNetSqFt + wasteSqFt;
  const squares = totalOrderSqFt / 100;
  const bundles = Math.ceil(squares * bundlesPerSquare);

  return {
    pitch,
    planL,
    planW,
    overhang,
    waste,
    multiplier,
    houseFootprintSqFt,
    overhangPlanSqFt,
    slopeDeltaSqFt,
    wasteSqFt,
    slopedNetSqFt,
    totalOrderSqFt,
    squares,
    bundles,
    bundlesPerSquare,
  };
}

/**
 * 6. RAFTER: Cut geometry, birdsmouth HAP & stock lumber utilization
 */
export function computeRafterAnalytics(v) {
  const roof = v.roof === 'shed' ? 'shed' : 'gable';
  const span = Math.max(24, Number(v.span) || 288);
  const pitch = clamp(Number(v.pitch) || 6, 1, 24);
  const overhang = Math.max(0, Number(v.overhang) || 12);
  const ridge = Math.max(0, Number(v.ridge) || 1.5);
  const seat = clamp(Number(v.seat) || 3.5, 1.5, 8);
  const depth = clamp(Number(v.depth) || 9.25, 3.5, 14);

  const run = roof === 'gable' ? span / 2 - ridge / 2 : span;
  const rise = (run * pitch) / 12;
  const angleRad = Math.atan2(pitch, 12);
  const angleDeg = (angleRad * 180) / Math.PI;
  const commonLength = Math.hypot(run, rise);
  const tailLength = overhang / Math.cos(angleRad);
  const totalLength = commonLength + tailLength;

  const heelCut = seat * Math.tan(angleRad);
  const verticalDepth = depth / Math.cos(angleRad);
  const hap = Math.max(0.5, verticalDepth - heelCut);

  const neededFeet = totalLength / 12;
  const stockOptions = STOCK_FEET.filter((ft) => ft >= neededFeet - 0.01 || ft === STOCK_FEET[STOCK_FEET.length - 1]).slice(0, 4);
  const chosenStockFt = stockOptions[0] || Math.ceil(neededFeet / 2) * 2;
  const utilizationPct = clamp((neededFeet / chosenStockFt) * 100, 0, 100);
  const offcutInches = Math.max(0, chosenStockFt * 12 - totalLength);

  return {
    roof,
    span,
    run,
    rise,
    pitch,
    angleDeg,
    overhang,
    seat,
    depth,
    heelCut,
    hap,
    commonLength,
    tailLength,
    totalLength,
    chosenStockFt,
    utilizationPct,
    offcutInches,
    stockBars: STOCK_FEET.filter((ft) => ft >= Math.max(8, Math.floor(neededFeet) - 2)).slice(0, 5).map((ft) => ({
      feet: ft,
      fits: ft * 12 >= totalLength - 1e-6,
      selected: ft === chosenStockFt,
      usedPct: clamp((totalLength / (ft * 12)) * 100, 0, 100),
    })),
  };
}

/**
 * 7. SQUARING: Diagonal proof, 3-4-5 triangle & out-of-square corner deviation
 */
export function computeSquaringAnalytics(v) {
  const a = Math.max(6, Number(v.a) || 144);
  const b = Math.max(6, Number(v.b) || 192);
  const targetDiag = Math.hypot(a, b);
  const tol = clamp(Number(v.tol) || 0.125, 0.03125, 2);
  const measured = Number.isFinite(Number(v.measured)) && Number(v.measured) > 0 ? Number(v.measured) : null;
  const diff = measured != null ? measured - targetDiag : 0;
  const absDiff = Math.abs(diff);
  const withinTol = absDiff <= tol + 1e-6;
  const cornerShift = diff / 2;

  const maxLeg = Math.min(a, b);
  const mult345 = Math.max(1, Math.floor(maxLeg / 36));
  const tri345 = { legA: mult345 * 36, legB: mult345 * 48, hyp: mult345 * 60 };

  return {
    a,
    b,
    targetDiag,
    measured,
    diff,
    absDiff,
    tol,
    withinTol,
    cornerShift,
    tri345,
  };
}

/**
 * 8. FEET & INCHES: Stacked operands, total inches & rounding precision matrix
 */
export function computeTapeAnalytics(v) {
  const a = Number(v.a) || 0;
  const b = Number(v.b) || 0;
  const c = Number(v.c) || 0;
  const d = Number(v.d) || 0;
  const sub = Number(v.sub) || 0;
  const mult = Number(v.mult) || 1;
  const div = Number(v.div) || 1;
  const denom = [8, 16, 32, 64].includes(Number(v.denom)) ? Number(v.denom) : 16;

  const sum = a + b + c + d - sub;
  const result = div !== 0 ? (sum * mult) / div : sum;
  const fracPart = Math.abs(result) - Math.floor(Math.abs(result));

  const precisions = [8, 16, 32, 64].map((den) => {
    const snapped = Math.round(result * den) / den;
    const errIn = Math.abs(result - snapped);
    return {
      denom: den,
      label: `1/${den}″`,
      formatted: formatFractionInches(snapped, den),
      errorInches: errIn,
      errorMm: errIn * 25.4,
      selected: den === denom,
    };
  });

  const operands = [
    { label: 'A', value: a },
    { label: 'B', value: b },
    { label: 'C', value: c },
    { label: 'D', value: d },
    { label: '−Sub', value: -sub },
  ].filter((o) => Math.abs(o.value) > 1e-6);

  return { result, sum, fracPart, denom, operands, precisions };
}

/**
 * 9. CONCRETE: 3D formwork volume, bag yields & ready-mix truck fraction
 */
export function computeConcreteAnalytics(v) {
  const form = ['box', 'column', 'steps'].includes(v.form) ? v.form : 'box';
  const count = Math.max(1, Math.round(Number(v.count) || 1));
  const waste = clamp(Number(v.waste) || 10, 0, 50);

  let cuIn = 0;
  if (form === 'column') {
    const r = Math.max(2, Number(v.diameter) || 12) / 2;
    const h = Math.max(4, Number(v.height) || 48);
    cuIn = Math.PI * r * r * h;
  } else if (form === 'steps') {
    const w = Math.max(12, Number(v.stepWidth) || 48);
    const rise = Math.max(4, Number(v.rise) || 7);
    const run = Math.max(6, Number(v.run) || 11);
    const steps = clamp(Math.round(Number(v.steps) || 3), 1, 12);
    cuIn = w * rise * run * ((steps * (steps + 1)) / 2);
  } else {
    const l = Math.max(12, Number(v.length) || 144);
    const w = Math.max(12, Number(v.width) || 120);
    const d = Math.max(1, Number(v.depth) || 4);
    cuIn = l * w * d;
  }

  const netCuFt = (cuIn * count) / 1728;
  const totalCuFt = netCuFt * (1 + waste / 100);
  const cubicYards = totalCuFt / 27;
  const weightLbs = totalCuFt * 150;
  const truckPct = clamp((cubicYards / 10) * 100, 0, 100);

  const bagComparison = [
    { label: '40 lb bags', yieldCuFt: 0.3, weightLb: 40 },
    { label: '60 lb bags', yieldCuFt: 0.45, weightLb: 60 },
    { label: '80 lb bags', yieldCuFt: 0.6, weightLb: 80 },
  ].map((b) => ({
    ...b,
    bags: Math.ceil(totalCuFt / b.yieldCuFt),
    totalLbs: Math.ceil(totalCuFt / b.yieldCuFt) * b.weightLb,
    selected: Math.abs((Number(v.bagYield) || 0.6) - b.yieldCuFt) < 0.05,
  }));

  return {
    form,
    count,
    waste,
    netCuFt,
    totalCuFt,
    cubicYards,
    weightLbs,
    truckPct,
    bagComparison,
    dims: {
      length: Number(v.length) || 144,
      width: Number(v.width) || 120,
      depth: Number(v.depth) || 4,
      diameter: Number(v.diameter) || 12,
      height: Number(v.height) || 48,
      stepWidth: Number(v.stepWidth) || 48,
      rise: Number(v.rise) || 7,
      run: Number(v.run) || 11,
      steps: clamp(Math.round(Number(v.steps) || 3), 1, 12),
    },
  };
}

/**
 * 10. GRAVEL: Compacted volume, density comparison across aggregates & haul loads
 */
export function computeGravelAnalytics(v) {
  const shape = v.shape || 'rect';
  const depth = clamp(Number(v.depth) || 4, 0.5, 48);
  const density = clamp(Number(v.density) || 1.4, 0.8, 2.2);
  const waste = clamp(Number(v.waste) || 5, 0, 50);
  const compaction = clamp(Number(v.compaction) || 10, 0, 40);

  let areaSqIn = 0;
  if (shape === 'circle') {
    const r = Math.max(6, Number(v.diameter) || 120) / 2;
    areaSqIn = Math.PI * r * r;
  } else if (shape === 'area') {
    areaSqIn = Math.max(144, Number(v.area) || 14400);
  } else {
    areaSqIn = Math.max(12, Number(v.length) || 240) * Math.max(12, Number(v.width) || 120);
  }

  const areaSqFt = areaSqIn / 144;
  const compactedYd3 = (areaSqFt * (depth / 12)) / 27;
  const looseYd3 = compactedYd3 * (1 + compaction / 100) * (1 + waste / 100);
  const looseDepthIn = depth * (1 + compaction / 100);
  const tons = looseYd3 * density;

  const aggregates = [
    { name: 'Pea gravel', density: 1.35 },
    { name: 'Crushed #57 stone', density: 1.4 },
    { name: 'Road base (3/4″ minus)', density: 1.5 },
    { name: 'River rock', density: 1.45 },
  ].map((a) => ({
    ...a,
    tons: looseYd3 * a.density,
    selected: Math.abs(a.density - density) < 0.04,
  }));

  return {
    shape,
    areaSqFt,
    depth,
    looseDepthIn,
    compaction,
    compactedYd3,
    looseYd3,
    tons,
    pickupLoads: Math.max(1, Math.ceil(tons / 0.75)),
    dumpLoads: Math.max(1, Math.ceil(tons / 12)),
    aggregates,
  };
}

/**
 * 11. MULCH: Bed geometry & bulk-vs-bag cost break-even curve
 */
export function computeMulchAnalytics(v) {
  const shape = v.shape || 'rect';
  const depth = clamp(Number(v.depth) || 3, 0.5, 18);
  const waste = clamp(Number(v.waste) || 5, 0, 50);
  const bagSize = clamp(Number(v.bagSize) || 2, 1, 4);
  const ydPrice = Math.max(1, Number(v.ydPrice) || 35);
  const bagPrice = Math.max(0.5, Number(v.bagPrice) || 4.5);
  const delivery = Math.max(0, Number(v.delivery) || 0);

  let areaSqIn = 0;
  if (shape === 'circle') {
    const r = Math.max(6, Number(v.diameter) || 72) / 2;
    areaSqIn = Math.PI * r * r;
  } else if (shape === 'ring') {
    const ro = Math.max(12, Number(v.diameter) || 72) / 2;
    const ri = clamp((Number(v.innerDiameter) || 18) / 2, 2, ro - 2);
    areaSqIn = Math.PI * (ro * ro - ri * ri);
  } else if (shape === 'area') {
    areaSqIn = Math.max(144, Number(v.area) || 14400);
  } else {
    areaSqIn = Math.max(12, Number(v.length) || 240) * Math.max(12, Number(v.width) || 60);
  }

  const areaSqFt = areaSqIn / 144;
  const cubicFeet = areaSqFt * (depth / 12) * (1 + waste / 100);
  const cubicYards = cubicFeet / 27;
  const bags = Math.ceil(cubicFeet / bagSize);
  const bagCostPerYd = (27 / bagSize) * bagPrice;
  const bulkCost = cubicYards * ydPrice + delivery;
  const baggedCost = bags * bagPrice;
  const breakEvenYards = bagCostPerYd > ydPrice && delivery > 0 ? delivery / (bagCostPerYd - ydPrice) : 0;

  const maxYardsChart = Math.max(6, Math.ceil(cubicYards * 1.6));
  const curvePoints = [];
  for (let i = 0; i <= 6; i += 1) {
    const yd = (maxYardsChart * i) / 6;
    curvePoints.push({
      yd,
      bulk: yd * ydPrice + delivery,
      bagged: (yd * 27 / bagSize) * bagPrice,
    });
  }

  return {
    shape,
    areaSqFt,
    depth,
    cubicFeet,
    cubicYards,
    bags,
    bagSize,
    bulkCost,
    baggedCost,
    breakEvenYards,
    maxYardsChart,
    curvePoints,
    outerDia: Number(v.diameter) || 72,
    innerDia: Number(v.innerDiameter) || 18,
    length: Number(v.length) || 240,
    width: Number(v.width) || 60,
  };
}
