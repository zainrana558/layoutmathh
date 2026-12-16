import { formatDim, clamp } from './geometry.js?v=20261216e';

/**
 * Precision SVG analytical charts & engineering graphs tailored to each of
 * the 11 LayoutMath calculators.
 */

function renderDeckChart(d, sys) {
  const W = 540;
  const H = 200;
  const left = 56;
  const right = W - 26;
  const barW = right - left;
  const maxRef = Math.max(d.joistSpan * 1.15, ...d.spanBars.map((b) => b.maxSpan), 120);
  const actualX = left + (d.joistSpan / maxRef) * barW;

  const rows = d.spanBars
    .map((b, i) => {
      const y = 32 + i * 38;
      const w = (b.maxSpan / maxRef) * barW;
      const cls = b.selected
        ? b.fitsSingleSpan ? 'ch-bar-accent' : 'ch-bar-fail'
        : 'ch-bar-muted';
      return `<g class="ch-row" data-tip="${b.size}: max ${formatDim(b.maxSpan, sys)} (${b.utilizationPct}% utilized)">
        <text class="ch-lbl ${b.selected ? 'is-bold' : ''}" x="${left - 10}" y="${y + 15}" text-anchor="end">${b.size}</text>
        <rect class="ch-track" x="${left}" y="${y}" width="${barW}" height="22"/>
        <rect class="${cls} anim-bar" style="--d:${(i * 0.05).toFixed(2)}s" x="${left}" y="${y}" width="${w.toFixed(1)}" height="22"/>
        <text class="ch-val" x="${Math.min(right - 4, left + w + 6).toFixed(1)}" y="${y + 15}" text-anchor="${left + w + 68 > right ? 'end' : 'start'}">${formatDim(b.maxSpan, sys)} · ${b.utilizationPct}%</text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="IRC R507.6 joist span utilization chart across 2x6 through 2x12 lumber">
    ${rows}
    <line class="ch-thresh" x1="${actualX.toFixed(1)}" y1="18" x2="${actualX.toFixed(1)}" y2="184"/>
    <text class="ch-thresh-lbl" x="${clamp(actualX, left + 40, right - 40).toFixed(1)}" y="14" text-anchor="middle">DECK SPAN ${formatDim(d.joistSpan, sys)}</text>
  </svg>`;
}

function renderStairChart(d) {
  const W = 540;
  const H = 215;
  const padL = 52;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  // X-axis: Tread (going) 8" -> 14", Y-axis: Riser 5" -> 9"
  const xMap = (t) => padL + ((clamp(t, 8, 14) - 8) / 6) * pw;
  const yMap = (r) => padT + ((9 - clamp(r, 5, 9)) / 4) * ph;

  // Blondel optimal comfort band: 2R + G between 24" and 25.5"
  // At G=8 -> R=8..8.75; at G=14 -> R=5..5.75
  const bandPts = [
    [xMap(8), yMap(8.75)],
    [xMap(14), yMap(5.75)],
    [xMap(14), yMap(5)],
    [xMap(8), yMap(8)],
  ]
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');

  // IRC Legal Box: Tread >= 10, Riser <= 7.75
  const ircX = xMap(10);
  const ircY = yMap(7.75);
  const ircW = xMap(14) - ircX;
  const ircH = yMap(5) - ircY;

  const px = xMap(d.tread);
  const py = yMap(d.riser);
  const labelRight = px < padL + pw * 0.62;
  const labelX = labelRight ? px + 11 : px - 11;
  const labelAnchor = labelRight ? 'start' : 'end';
  const labelY = py < padT + 26 ? py + 18 : py - 11;

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Blondel stair ergonomic comfort zone scatter graph">
    <!-- Grid -->
    ${[9, 10, 11, 12, 13].map((g) => `<line class="ch-grid" x1="${xMap(g).toFixed(1)}" y1="${padT}" x2="${xMap(g).toFixed(1)}" y2="${H - padB}"/><text class="ch-axis" x="${xMap(g).toFixed(1)}" y="${H - 16}" text-anchor="middle">${g}″</text>`).join('')}
    ${[5, 6, 7, 8, 9].map((r) => `<line class="ch-grid" x1="${padL}" y1="${yMap(r).toFixed(1)}" x2="${W - padR}" y2="${yMap(r).toFixed(1)}"/><text class="ch-axis" x="${padL - 8}" y="${(yMap(r) + 4).toFixed(1)}" text-anchor="end">${r}″</text>`).join('')}
    <!-- IRC Compliant Region -->
    <rect class="ch-zone-irc" x="${ircX.toFixed(1)}" y="${ircY.toFixed(1)}" width="${ircW.toFixed(1)}" height="${ircH.toFixed(1)}"/>
    <!-- Blondel Comfort Corridor -->
    <polygon class="ch-zone-comfort" points="${bandPts}"/>
    <!-- Unobstructed Zone Labels -->
    <text class="ch-micro" x="${(ircX + ircW - 8).toFixed(1)}" y="${yMap(5.24).toFixed(1)}" text-anchor="end">IRC LEGAL ZONE (R ≤ 7¾″, T ≥ 10″)</text>
    <text class="ch-micro" x="${xMap(12.2).toFixed(1)}" y="${yMap(6.28).toFixed(1)}" text-anchor="middle">2R + G OPTIMAL (24–25.5″)</text>
    <!-- Live Stair Target Reticle -->
    <line class="ch-thresh" x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${H - padB}"/>
    <line class="ch-thresh" x1="${padL}" y1="${py.toFixed(1)}" x2="${W - padR}" y2="${py.toFixed(1)}"/>
    <circle class="ch-dot-halo" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="9"/>
    <circle class="ch-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5"/>
    <text class="ch-val" x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${labelAnchor}">R ${d.riser.toFixed(2)}″ × T ${d.tread.toFixed(1)}″</text>
    <text class="ch-axis" x="${W / 2}" y="${H - 3}" text-anchor="middle">TREAD DEPTH (GOING)</text>
  </svg>`;
}

function renderBalusterChart(d, sys) {
  const W = 540;
  const H = 200;
  const padL = 46;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const maxGapPlot = Math.max(5.5, ...d.sensitivity.map((s) => s.gap * 1.12));
  const yMap = (g) => padT + ((maxGapPlot - g) / maxGapPlot) * ph;
  const limitY = yMap(d.maxGap);
  const colW = pw / Math.max(d.sensitivity.length, 1);

  const bars = d.sensitivity
    .map((s, i) => {
      const x = padL + i * colW + colW * 0.2;
      const w = colW * 0.6;
      const y = yMap(s.gap);
      const h = H - padB - y;
      const cls = s.selected ? 'ch-bar-accent' : s.passesCode ? 'ch-bar-ok' : 'ch-bar-fail';
      return `<g class="ch-row" data-tip="${s.count} balusters → ${formatDim(s.gap, sys)} clear gap">
        <rect class="${cls} anim-bar" style="--d:${(i * 0.05).toFixed(2)}s" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(2, h).toFixed(1)}"/>
        <text class="ch-val" x="${(x + w / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle">${formatDim(s.gap, sys)}</text>
        <text class="ch-axis ${s.selected ? 'is-bold' : ''}" x="${(x + w / 2).toFixed(1)}" y="${H - 14}" text-anchor="middle">${s.count} pcs${s.selected ? ' ★' : ''}</text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Clear gap sensitivity curve across adjacent baluster counts">
    <line class="ch-grid" x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}"/>
    ${bars}
    <line class="ch-thresh" x1="${padL}" y1="${limitY.toFixed(1)}" x2="${W - padR}" y2="${limitY.toFixed(1)}"/>
    <text class="ch-thresh-lbl" x="${W - padR}" y="${(limitY - 6).toFixed(1)}" text-anchor="end">IRC MAX SPHERE ${formatDim(d.maxGap, sys)}</text>
  </svg>`;
}

function renderPitchChart(d) {
  const W = 540;
  const H = 215;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 64;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const xMap = (p) => padL + (clamp(p, 0, 18) / 18) * pw;
  const yMap = (m) => padT + ((1.85 - clamp(m, 1, 1.85)) / 0.85) * ph;

  const pathPts = d.curve.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xMap(pt.pitch).toFixed(1)} ${yMap(pt.multiplier).toFixed(1)}`).join(' ');
  const areaPts = `${pathPts} L ${xMap(18).toFixed(1)} ${(H - padB).toFixed(1)} L ${xMap(0).toFixed(1)} ${(H - padB).toFixed(1)} Z`;
  const curX = xMap(d.pitch);
  const curY = yMap(d.multiplier);

  // Material minimum pitch bands below the curve
  const bands = [
    { label: 'Metal ≥1:12', min: 1, y: H - 40 },
    { label: 'Low-slope shingle ≥2:12', min: 2, y: H - 24 },
    { label: 'Standard shingle / slate ≥4:12', min: 4, y: H - 8 },
  ]
    .map((b) => {
      const ok = d.pitch >= b.min - 1e-6;
      return `<rect class="${ok ? 'ch-bar-ok' : 'ch-bar-muted'}" x="${xMap(b.min).toFixed(1)}" y="${b.y - 9}" width="${(xMap(18) - xMap(b.min)).toFixed(1)}" height="10" opacity="0.35"/>
        <text class="ch-micro" x="${(xMap(b.min) + 5).toFixed(1)}" y="${b.y - 1}">${ok ? '✓' : '✕'} ${b.label}</text>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Roof slope multiplier curve and material pitch thresholds">
    ${[0, 3, 6, 9, 12, 15, 18].map((p) => `<line class="ch-grid" x1="${xMap(p).toFixed(1)}" y1="${padT}" x2="${xMap(p).toFixed(1)}" y2="${H - padB}"/><text class="ch-axis" x="${xMap(p).toFixed(1)}" y="${H - padB + 14}" text-anchor="middle">${p}:12</text>`).join('')}
    ${[1.0, 1.2, 1.4, 1.6, 1.8].map((m) => `<line class="ch-grid" x1="${padL}" y1="${yMap(m).toFixed(1)}" x2="${W - padR}" y2="${yMap(m).toFixed(1)}"/><text class="ch-axis" x="${padL - 8}" y="${(yMap(m) + 4).toFixed(1)}" text-anchor="end">×${m.toFixed(1)}</text>`).join('')}
    <path class="ch-area" d="${areaPts}"/>
    <path class="ch-line anim-draw" d="${pathPts}"/>
    <line class="ch-thresh" x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - 4}"/>
    <circle class="ch-dot-halo" cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="9"/>
    <circle class="ch-dot" cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="4"/>
    <text class="ch-val" x="${clamp(curX + 10, padL + 8, W - 120).toFixed(1)}" y="${clamp(curY - 10, padT + 12, H - padB - 10).toFixed(1)}">${d.pitch.toFixed(1)}:12 → ×${d.multiplier.toFixed(3)}</text>
    ${bands}
  </svg>`;
}

function renderRoofAreaChart(d) {
  const W = 540;
  const H = 195;
  const left = 24;
  const barW = W - 48;
  const total = Math.max(d.totalOrderSqFt, 1);
  const segs = [
    { label: 'House plan', val: d.houseFootprintSqFt, cls: 'ch-seg-1' },
    { label: 'Overhangs', val: d.overhangPlanSqFt, cls: 'ch-seg-2' },
    { label: 'Slope expansion', val: d.slopeDeltaSqFt, cls: 'ch-seg-3' },
    { label: `Waste (${d.waste}%)`, val: d.wasteSqFt, cls: 'ch-seg-4' },
  ];

  let x = left;
  let barSvg = '';
  let legendSvg = '';
  segs.forEach((s, i) => {
    const w = (s.val / total) * barW;
    barSvg += `<rect class="${s.cls} anim-bar" style="--d:${(i * 0.06).toFixed(2)}s" x="${x.toFixed(1)}" y="46" width="${Math.max(2, w).toFixed(1)}" height="36"/>`;
    x += w;
    const lx = left + (i % 2) * 250;
    const ly = 114 + Math.floor(i / 2) * 34;
    legendSvg += `<rect class="${s.cls}" x="${lx}" y="${ly - 10}" width="12" height="12"/>
      <text class="ch-lbl" x="${lx + 18}" y="${ly}">${s.label}: <tspan class="is-bold">${Math.round(s.val).toLocaleString()} ft²</tspan> (${Math.round((s.val / total) * 100)}%)</text>`;
  });

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Roof area composition breakdown">
    <text class="ch-val" x="${left}" y="28">TOTAL TAKEOFF: ${Math.round(total).toLocaleString()} FT² · ${d.squares.toFixed(1)} SQUARES · ${d.bundles} BUNDLES</text>
    ${barSvg}
    ${legendSvg}
  </svg>`;
}

function renderRafterChart(d, sys) {
  const W = 540;
  const H = 200;
  const left = 56;
  const barW = W - 96;
  const maxFt = Math.max(...d.stockBars.map((b) => b.feet), d.chosenStockFt);

  const rows = d.stockBars
    .map((b, i) => {
      const y = 26 + i * 33;
      const fullW = (b.feet / maxFt) * barW;
      const usedW = Math.min(fullW, ((d.totalLength / 12) / maxFt) * barW);
      return `<g class="ch-row">
        <text class="ch-lbl ${b.selected ? 'is-bold' : ''}" x="${left - 10}" y="${y + 15}" text-anchor="end">${b.feet} ft</text>
        <rect class="ch-track" x="${left}" y="${y}" width="${fullW.toFixed(1)}" height="20"/>
        <rect class="${b.selected ? 'ch-bar-accent' : b.fits ? 'ch-bar-ok' : 'ch-bar-fail'} anim-bar" style="--d:${(i * 0.05).toFixed(2)}s" x="${left}" y="${y}" width="${usedW.toFixed(1)}" height="20"/>
        <text class="ch-micro" x="${(left + fullW + 8).toFixed(1)}" y="${y + 14}">${b.selected ? `BUY · ${Math.round(b.usedPct)}% USED` : b.fits ? `${Math.round(b.usedPct)}%` : 'TOO SHORT'}</text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Rafter stock lumber utilization schedule">
    ${rows}
    <text class="ch-micro" x="${left}" y="${H - 6}">OFFCUT ON ${d.chosenStockFt}′ STOCK: ${formatDim(d.offcutInches, sys)}</text>
  </svg>`;
}

function renderSquaringChart(d, sys) {
  const W = 540;
  const H = 175;
  const cx = W / 2;
  const barW = 440;
  const left = cx - barW / 2;
  const range = Math.max(d.tol * 4, d.absDiff * 1.4, 1);
  const tolW = (d.tol / range) * (barW / 2);
  const needleX = clamp(cx + (d.diff / range) * (barW / 2), left + 6, left + barW - 6);

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Foundation diagonal error vernier meter">
    <text class="ch-val" x="${cx}" y="28" text-anchor="middle">${d.measured == null ? 'ENTER MEASURED DIAGONAL TO CHECK TOLERANCE' : d.withinTol ? 'WITHIN SQUARE TOLERANCE' : `RACK CORRECTION NEEDED: ${formatDim(Math.abs(d.cornerShift), sys)}`}</text>
    <rect class="ch-track" x="${left}" y="68" width="${barW}" height="28"/>
    <rect class="ch-zone-comfort" x="${(cx - tolW).toFixed(1)}" y="68" width="${(tolW * 2).toFixed(1)}" height="28"/>
    <line class="ch-grid" x1="${cx}" y1="54" x2="${cx}" y2="112"/>
    <polygon class="${d.withinTol ? 'ch-dot' : 'ch-bar-fail'}" points="${(needleX - 7).toFixed(1)},56 ${(needleX + 7).toFixed(1)},56 ${needleX.toFixed(1)},69"/>
    <line class="${d.withinTol ? 'ch-thresh' : 'ch-bar-fail'}" x1="${needleX.toFixed(1)}" y1="68" x2="${needleX.toFixed(1)}" y2="106"/>
    <text class="ch-axis" x="${left}" y="128">SHORT (−${formatDim(range, sys)})</text>
    <text class="ch-axis" x="${cx}" y="128" text-anchor="middle">TRUE SQUARE (±${formatDim(d.tol, sys)})</text>
    <text class="ch-axis" x="${left + barW}" y="128" text-anchor="end">LONG (+${formatDim(range, sys)})</text>
  </svg>`;
}

function renderTapeChart(d) {
  const W = 540;
  const H = 190;
  const left = 64;
  const barW = 290;
  const maxErr = 0.0625;

  const rows = d.precisions
    .map((p, i) => {
      const y = 30 + i * 36;
      const w = Math.max(4, (p.errorInches / maxErr) * barW);
      return `<g class="ch-row">
        <text class="ch-lbl ${p.selected ? 'is-bold' : ''}" x="${left - 10}" y="${y + 15}" text-anchor="end">${p.label}</text>
        <rect class="ch-track" x="${left}" y="${y}" width="${barW}" height="20"/>
        <rect class="${p.selected ? 'ch-bar-accent' : 'ch-bar-muted'} anim-bar" style="--d:${(i * 0.05).toFixed(2)}s" x="${left}" y="${y}" width="${w.toFixed(1)}" height="20"/>
        <text class="ch-val" x="${left + barW + 12}" y="${y + 15}">${p.formatted} <tspan class="ch-micro">(±${p.errorMm.toFixed(2)} mm)</tspan></text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Fractional tape rounding precision comparison">
    <text class="ch-micro" x="${left}" y="18">RESIDUAL ROUNDING ERROR VS. EXACT DECIMAL (${d.result.toFixed(4)}″)</text>
    ${rows}
  </svg>`;
}

function renderConcreteChart(d) {
  const W = 540;
  const H = 200;
  const left = 84;
  const barW = 330;
  const maxBags = Math.max(...d.bagComparison.map((b) => b.bags), 1);

  const rows = d.bagComparison
    .map((b, i) => {
      const y = 26 + i * 38;
      const w = (b.bags / maxBags) * barW;
      return `<g class="ch-row">
        <text class="ch-lbl ${b.selected ? 'is-bold' : ''}" x="${left - 10}" y="${y + 16}" text-anchor="end">${b.label}</text>
        <rect class="ch-track" x="${left}" y="${y}" width="${barW}" height="22"/>
        <rect class="${b.selected ? 'ch-bar-accent' : 'ch-bar-muted'} anim-bar" style="--d:${(i * 0.06).toFixed(2)}s" x="${left}" y="${y}" width="${w.toFixed(1)}" height="22"/>
        <text class="ch-val" x="${left + barW + 10}" y="${y + 16}">${b.bags} bags</text>
      </g>`;
    })
    .join('');

  const truckW = (d.truckPct / 100) * barW;
  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Concrete bag size and ready-mix truck load comparison">
    ${rows}
    <text class="ch-lbl" x="${left - 10}" y="168" text-anchor="end">10 yd³ truck</text>
    <rect class="ch-track" x="${left}" y="152" width="${barW}" height="22"/>
    <rect class="ch-bar-ok anim-bar" x="${left}" y="152" width="${Math.max(4, truckW).toFixed(1)}" height="22"/>
    <text class="ch-val" x="${left + barW + 10}" y="168">${d.truckPct.toFixed(1)}% load</text>
  </svg>`;
}

function renderGravelChart(d) {
  const W = 540;
  const H = 200;
  const left = 148;
  const barW = 280;
  const maxT = Math.max(...d.aggregates.map((a) => a.tons), 1);

  const rows = d.aggregates
    .map((a, i) => {
      const y = 26 + i * 38;
      const w = (a.tons / maxT) * barW;
      return `<g class="ch-row">
        <text class="ch-lbl ${a.selected ? 'is-bold' : ''}" x="${left - 10}" y="${y + 16}" text-anchor="end">${a.name}</text>
        <rect class="ch-track" x="${left}" y="${y}" width="${barW}" height="22"/>
        <rect class="${a.selected ? 'ch-bar-accent' : 'ch-bar-muted'} anim-bar" style="--d:${(i * 0.05).toFixed(2)}s" x="${left}" y="${y}" width="${w.toFixed(1)}" height="22"/>
        <text class="ch-val" x="${left + barW + 10}" y="${y + 16}">${a.tons.toFixed(2)} t</text>
      </g>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Aggregate density and tonnage comparison across gravel grades">
    ${rows}
    <text class="ch-micro" x="${left}" y="${H - 8}">HAUL ESTIMATE: ${d.pickupLoads} HALF-TON PICKUP LOADS OR ${d.dumpLoads} DUMP TRUCK LOAD${d.dumpLoads > 1 ? 'S' : ''}</text>
  </svg>`;
}

function renderMulchChart(d) {
  const W = 540;
  const H = 210;
  const padL = 54;
  const padR = 24;
  const padT = 24;
  const padB = 34;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const maxC = Math.max(...d.curvePoints.map((p) => Math.max(p.bulk, p.bagged)), 50);
  const xMap = (yd) => padL + (clamp(yd, 0, d.maxYardsChart) / d.maxYardsChart) * pw;
  const yMap = (c) => padT + ((maxC - c) / maxC) * ph;

  const bulkPath = d.curvePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xMap(p.yd).toFixed(1)} ${yMap(p.bulk).toFixed(1)}`).join(' ');
  const bagPath = d.curvePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xMap(p.yd).toFixed(1)} ${yMap(p.bagged).toFixed(1)}`).join(' ');
  const curX = xMap(d.cubicYards);

  return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="Bulk delivery vs bagged mulch cost break-even curve">
    ${[0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + (1 - t) * ph;
      return `<line class="ch-grid" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"/><text class="ch-axis" x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">$${Math.round(maxC * t)}</text>`;
    }).join('')}
    <path class="ch-line anim-draw" d="${bulkPath}"/>
    <path class="ch-line-alt anim-draw" style="--d:0.12s" d="${bagPath}"/>
    <line class="ch-thresh" x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${H - padB}"/>
    <circle class="ch-dot" cx="${curX.toFixed(1)}" cy="${yMap(d.bulkCost).toFixed(1)}" r="4.5"/>
    <circle class="ch-dot-alt" cx="${curX.toFixed(1)}" cy="${yMap(d.baggedCost).toFixed(1)}" r="4.5"/>
    <text class="ch-val" x="${W - padR}" y="18" text-anchor="end">SOLID: BULK ($${Math.round(d.bulkCost)}) · DASHED: BAGS ($${Math.round(d.baggedCost)})</text>
    <text class="ch-axis" x="${W / 2}" y="${H - 8}" text-anchor="middle">VOLUME (CUBIC YARDS)${d.breakEvenYards > 0 ? ` · BREAK-EVEN AT ${d.breakEvenYards.toFixed(1)} YD³` : ''}</text>
  </svg>`;
}

export function renderChart(slug, analytics, system) {
  switch (slug) {
    case 'deck': return renderDeckChart(analytics, system);
    case 'stair': return renderStairChart(analytics);
    case 'baluster': return renderBalusterChart(analytics, system);
    case 'roof-pitch': return renderPitchChart(analytics);
    case 'roof-area': return renderRoofAreaChart(analytics);
    case 'rafter': return renderRafterChart(analytics, system);
    case 'squaring': return renderSquaringChart(analytics, system);
    case 'feet-and-inches': return renderTapeChart(analytics);
    case 'concrete': return renderConcreteChart(analytics);
    case 'gravel': return renderGravelChart(analytics);
    case 'mulch': return renderMulchChart(analytics);
    default: return '';
  }
}
