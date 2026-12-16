/**
 * Pure, DOM-free 3D layout & structural dimensioning specs for all 11 calculators.
 * Converts real calculator outputs (inches / feet / angles) from geometry.js into
 * normalized 3D scene units (~4.5 to 6.5 units wide) so every Three.js model frames
 * cleanly, reacts live to every input, and is deterministically unit-testable.
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

export const CAMERA_PRESETS_3D = {
  iso: { label: '3/4 View', pos: [6.4, 4.9, 6.8], target: [0, 0.7, 0] },
  elev: { label: 'Elevation', pos: [0.05, 1.9, 8.2], target: [0, 0.8, 0] },
  plan: { label: 'Top Plan', pos: [0.05, 9.2, 0.45], target: [0, 0.2, 0] },
  detail: { label: 'Close-Up', pos: [3.6, 2.5, 4.0], target: [0, 0.85, 0] },
};

export function compute3DSpec(slug, analytics = {}) {
  switch (slug) {
    case 'deck': {
      const lenIn = clamp(analytics.length ?? 192, 48, 600);
      const widIn = clamp(analytics.width ?? 144, 48, 480);
      const maxDim = Math.max(lenIn, widIn);
      const scale = 5.4 / maxDim;
      const W = lenIn * scale;
      const D = widIn * scale;
      const joistKey = analytics.selectedJoist || analytics.joist || '2x10';
      const joistDepthIn = ({ '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 })[joistKey] || 9.25;
      const joistH = clamp(joistDepthIn * scale * 1.45, 0.2, 0.44);
      const plankRows = clamp(Math.round(analytics.rows ?? 24), 6, 36);
      const joistCount = clamp(Math.round(analytics.joistLines ?? 13), 4, 24);
      const postCount = clamp(Math.round(analytics.postsPerLine ?? 3), 2, 7);
      const attached = analytics.attached !== undefined
        ? Boolean(analytics.attached)
        : analytics.support !== 'free';
      const beamLines = clamp(Math.round(analytics.beamLines ?? (attached ? 1 : 2)), 1, 3);
      const dir = analytics.alongLength !== undefined
        ? (analytics.alongLength ? 'along' : 'across')
        : (analytics.dir === 'across' ? 'across' : 'along');
      const spanOk = analytics.selectedMaxSpan && analytics.joistSpan
        ? analytics.joistSpan <= analytics.selectedMaxSpan + 1e-6
        : analytics.spanOk !== false;
      return {
        slug,
        W,
        D,
        deckElevation: 1.05,
        joistH,
        plankH: 0.065,
        plankRows,
        joistCount,
        postCount,
        beamLines,
        dir,
        attached,
        spanOk,
        layers: ['Footings', 'Posts & Beam', 'Joists', 'Decking Boards'],
      };
    }

    case 'stair': {
      const risers = clamp(Math.round(analytics.risers ?? 5), 2, 16);
      const treads = clamp(Math.round(analytics.treads ?? Math.max(1, risers - 1)), 1, 16);
      const riserIn = clamp(analytics.riser ?? analytics.riserIn ?? 7.2, 4, 9);
      const treadIn = clamp(analytics.tread ?? analytics.treadIn ?? 10.5, 8, 15);
      const widthIn = clamp(analytics.width ?? analytics.widthIn ?? 36, 28, 72);
      const totalRiseIn = analytics.totalRise ?? (risers * riserIn);
      const totalRunIn = analytics.totalRun ?? (treads * treadIn);
      const maxSpan = Math.max(totalRiseIn, totalRunIn, widthIn);
      const scale = 4.9 / maxSpan;
      return {
        slug,
        risers,
        treads,
        stepH: riserIn * scale,
        stepD: treadIn * scale,
        stairW: clamp(widthIn * scale, 1.35, 3.0),
        totalRise: totalRiseIn * scale,
        totalRun: totalRunIn * scale,
        stringerCount: widthIn >= 48 ? 4 : 3,
        hasLanding: Boolean(analytics.landing && analytics.landing !== 'none'),
        comfortOk: analytics.comfortOk !== false,
        layers: ['Landing Pad', 'Notched Stringers', 'Treads & Risers', 'Handrail Assembly'],
      };
    }

    case 'baluster': {
      const clearSpanIn = clamp(analytics.clearOpening ?? analytics.clearIn ?? 72, 24, 180);
      const balusterCount = clamp(Math.round(analytics.count ?? analytics.balusters ?? 14), 3, 28);
      const balWIn = clamp(analytics.balusterWidth ?? 1.5, 0.5, 3.5);
      const gapIn = clamp(analytics.gap ?? analytics.gapIn ?? 3.7, 1.5, 6.5);
      const railSpan = 5.0;
      const scale = railSpan / clearSpanIn;
      const codePass = analytics.spherePasses !== undefined ? Boolean(analytics.spherePasses) : gapIn < 4.0001;
      return {
        slug,
        railSpan,
        railH: 2.35,
        postSize: 0.28,
        balusterCount,
        balW: clamp(balWIn * scale, 0.055, 0.16),
        gapUnits: gapIn * scale,
        sphereRadius: clamp((4.0 * scale) / 2, 0.14, 0.42),
        codePass,
        layers: ['Deck Rim', 'Newel Posts', 'Rails & Spindles', '4" IRC Sphere Gauge'],
      };
    }

    case 'roof-pitch': {
      const pitch = clamp(analytics.pitch ?? 7, 1, 18);
      const angleRad = Math.atan(pitch / 12);
      const run = 2.6;
      const rise = run * (pitch / 12);
      const halfSpan = run;
      const rafterLen = Math.hypot(run, rise);
      return {
        slug,
        pitch,
        angleRad,
        angleDeg: analytics.angleDeg ?? (angleRad * 180) / Math.PI,
        halfSpan,
        rise: clamp(rise, 0.25, 3.2),
        rafterLen,
        depth: 2.6,
        multiplier: analytics.multiplier || Math.hypot(12, pitch) / 12,
        layers: ['Wall Top Plates', 'Gable Rafters', 'Collar Tie & Ridge', 'Brass Speed Square'],
      };
    }

    case 'roof-area': {
      const pitch = clamp(analytics.pitch ?? 6, 1, 16);
      const lenIn = analytics.planL ?? analytics.lengthIn ?? 480;
      const widIn = analytics.planW ?? analytics.widthIn ?? 336;
      const lenFt = clamp(lenIn / 12, 12, 100);
      const widFt = clamp(widIn / 12, 10, 80);
      const maxF = Math.max(lenFt, widFt);
      const scale = 5.0 / maxF;
      const L = lenFt * scale;
      const W = widFt * scale;
      const roofH = clamp((W / 2) * (pitch / 12), 0.3, 2.3);
      const overhangIn = clamp(analytics.overhang ?? 12, 0, 36);
      return {
        slug,
        L,
        W,
        wallH: 1.55,
        roofH,
        overhang: clamp((overhangIn / 12) * scale, 0.1, 0.55),
        pitch,
        type: analytics.type || 'gable',
        squares: analytics.squares || 16,
        layers: ['Footprint Walls', 'Roof Deck Sheathing', 'Shingle Courses', 'Ridge Cap'],
      };
    }

    case 'rafter': {
      const pitch = clamp(analytics.pitch ?? 7, 2, 16);
      const angleRad = Math.atan(pitch / 12);
      const run = 2.9;
      const rise = clamp(run * (pitch / 12), 0.45, 2.6);
      const overhangIn = analytics.overhang ?? analytics.overhangIn ?? 16;
      const seatIn = analytics.seat ?? analytics.seatIn ?? 3.5;
      const hapIn = analytics.hap ?? analytics.hapIn ?? 6.1;
      const tail = clamp((overhangIn / 12) * 0.45, 0.3, 0.9);
      const rafterDepth = clamp(((analytics.depth ?? 9.25) / 9.25) * 0.38, 0.28, 0.5);
      return {
        slug,
        roof: analytics.roof === 'shed' ? 'shed' : 'gable',
        pitch,
        angleRad,
        run,
        rise,
        tail,
        rafterDepth,
        seatCut: clamp(seatIn * 0.085, 0.2, 0.45),
        hap: clamp(hapIn * 0.06, 0.22, 0.48),
        layers: ['Stud Wall & Plate', 'Ridge Beam', 'Common Rafters', 'Birdsmouth Seat & Tie'],
      };
    }

    case 'squaring': {
      const aIn = clamp(analytics.a ?? analytics.aIn ?? 144, 24, 600);
      const bIn = clamp(analytics.b ?? analytics.bIn ?? 192, 24, 600);
      const maxS = Math.max(aIn, bIn);
      const scale = 4.6 / maxS;
      const W = bIn * scale;
      const D = aIn * scale;
      const diffVal = analytics.diff ?? analytics.diffIn ?? 0;
      const skew = clamp(diffVal * 0.06, -0.35, 0.35);
      const isSquare = analytics.withinTol !== undefined
        ? Boolean(analytics.withinTol)
        : analytics.isSquare !== false;
      return {
        slug,
        W,
        D,
        skew,
        isSquare,
        proofW: Math.min(W * 0.45, 1.8),
        proofD: Math.min(D * 0.45, 1.35),
        layers: ['Excavated Pad', 'Corner Batter Boards', 'Mason Strings', 'Laser Cross-Diagonals'],
      };
    }

    case 'feet-and-inches': {
      const totalIn = clamp(Math.abs(analytics.result ?? analytics.resultIn ?? 103.375), 0.5, 600);
      const fracIn = totalIn % 12;
      const windowSpanIn = 4.0;
      const markerNorm = clamp((fracIn % windowSpanIn) / windowSpanIn, 0.08, 0.92);
      return {
        slug,
        totalIn,
        bladeLen: 5.4,
        bladeW: 1.05,
        markerNorm,
        markerX: -2.4 + markerNorm * 4.8,
        layers: ['Tape Housing', 'Curved Steel Blade', 'Hook Tip & Rivets', 'Vernier Caliper Cursor'],
      };
    }

    case 'concrete': {
      const form = analytics.form || 'box';
      const dims = analytics.dims || {};
      const lenIn = clamp(dims.length ?? analytics.lengthIn ?? 144, 24, 480);
      const widIn = clamp(dims.width ?? analytics.widthIn ?? 120, 24, 480);
      const depIn = clamp(dims.depth ?? analytics.depthIn ?? 4, 2, 24);
      const steps = clamp(Math.round(dims.steps ?? analytics.steps ?? 4), 2, 7);
      const maxS = Math.max(lenIn, widIn);
      const scale = 4.6 / maxS;
      const bags80Obj = Array.isArray(analytics.bagComparison)
        ? analytics.bagComparison.find((b) => b.weightLb === 80)
        : null;
      return {
        slug,
        form,
        W: lenIn * scale,
        D: widIn * scale,
        slabH: clamp(depIn * 0.095, 0.28, 0.95),
        columnCount: clamp(Math.round(analytics.count ?? 4), 1, 8),
        steps,
        bags80: bags80Obj?.bags ?? analytics.bags80 ?? 45,
        layers: ['Compacted Gravel Base', 'Timber Formwork', 'Steel Rebar Grid', 'Concrete Pour'],
      };
    }

    case 'gravel': {
      const depIn = clamp(analytics.depth ?? analytics.depthIn ?? 4, 1.5, 14);
      const areaSqFt = clamp(analytics.areaSqFt ?? 240, 20, 4000);
      const aspect = 1.35;
      const W = 4.8;
      const D = W / aspect;
      return {
        slug,
        W,
        D,
        subgradeH: 0.45,
        baseLiftH: clamp(depIn * 0.07, 0.18, 0.6),
        topStoneH: clamp(depIn * 0.055, 0.14, 0.45),
        stoneCount: clamp(Math.round(65 + Math.sqrt(areaSqFt) * 1.4), 70, 140),
        layers: ['Compacted Subgrade', 'Geotextile Fabric', 'Base Aggregate Lift', 'Crushed Top Stone'],
      };
    }

    case 'mulch': {
      const shape = analytics.shape || 'rect';
      const depIn = clamp(analytics.depth ?? analytics.depthIn ?? 3, 1, 8);
      const outerDia = clamp(analytics.outerDia ?? 72, 24, 240);
      const innerDia = clamp(analytics.innerDia ?? 18, 6, outerDia - 8);
      const bedR = 2.15;
      const innerR = clamp(bedR * (innerDia / outerDia), 0.38, bedR * 0.55);
      const len = clamp(analytics.length ?? 240, 24, 480);
      const wid = clamp(analytics.width ?? 60, 24, 360);
      const aspect = clamp(len / wid, 1.0, 2.2);
      const bedW = 4.6;
      const bedD = bedW / aspect;
      return {
        slug,
        shape,
        bedW,
        bedD,
        bedR,
        innerR,
        mulchH: clamp(depIn * 0.09, 0.18, 0.56),
        chipCount: 95,
        layers: ['Loam Soil Horizon', 'Stone Border Edging', 'Bark Mulch Layer', 'Root Flare & Canopy'],
      };
    }

    default:
      return { slug, W: 4, D: 4, layers: ['Base', 'Structure'] };
  }
}
