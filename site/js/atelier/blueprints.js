import { formatDim, formatFractionInches, clamp } from './geometry.js';

/**
 * Shared architectural dimension line with 45-degree drafting ticks and witness gaps.
 */
function dimLine(x1, y1, x2, y2, label, offset = 0, vertical = false) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const tick = 4.8;
  const sign = offset === 0 ? 1 : Math.sign(offset);
  const gap = Math.abs(offset) > 5 ? 3 * sign : 0;
  const ext = vertical
    ? `<line class="bp-ext" x1="${(x1 - offset + gap).toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(x1 + 5 * sign).toFixed(1)}" y2="${y1.toFixed(1)}"/>
       <line class="bp-ext" x1="${(x2 - offset + gap).toFixed(1)}" y1="${y2.toFixed(1)}" x2="${(x2 + 5 * sign).toFixed(1)}" y2="${y2.toFixed(1)}"/>`
    : `<line class="bp-ext" x1="${x1.toFixed(1)}" y1="${(y1 - offset + gap).toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(y1 + 5 * sign).toFixed(1)}"/>
       <line class="bp-ext" x1="${x2.toFixed(1)}" y1="${(y2 - offset + gap).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y2 + 5 * sign).toFixed(1)}"/>`;
  const tx = vertical ? mx + 9 : mx;
  const ty = vertical ? my + 3.5 : my - 6;
  const anchor = vertical ? 'start' : 'middle';
  return `<g class="bp-dim-grp">
    ${ext}
    <line class="bp-dim" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>
    <line class="bp-tick" x1="${(x1 - tick).toFixed(1)}" y1="${(y1 + tick).toFixed(1)}" x2="${(x1 + tick).toFixed(1)}" y2="${(y1 - tick).toFixed(1)}"/>
    <line class="bp-tick" x1="${(x2 - tick).toFixed(1)}" y1="${(y2 + tick).toFixed(1)}" x2="${(x2 + tick).toFixed(1)}" y2="${(y2 - tick).toFixed(1)}"/>
    <text class="bp-lbl" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}">${label}</text>
  </g>`;
}

/**
 * Architectural 45° leader callout with target dot and shelf underline.
 */
function cadCallout(x, y, kx, ky, label, align = 'start') {
  const dir = align === 'end' ? -1 : 1;
  const shelf = 22 * dir;
  return `<g class="bp-callout">
    <circle class="bp-callout-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4"/>
    <polyline class="bp-callout-line" points="${x.toFixed(1)},${y.toFixed(1)} ${kx.toFixed(1)},${ky.toFixed(1)} ${(kx + shelf).toFixed(1)},${ky.toFixed(1)}"/>
    <text class="bp-callout-txt" x="${(kx + shelf + 4 * dir).toFixed(1)}" y="${(ky + 3).toFixed(1)}" text-anchor="${align}">${label}</text>
  </g>`;
}

/**
 * 1. DECK: Precision framing & decking plan with wood planks, ledger hatch,
 * beams, footing piers, fastener crossing dots & animated board-seating sequence.
 */
function renderDeckBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;
  const padX = 76;
  const padY = 56;
  const availW = W - padX * 2 - 20;
  const availH = H - padY * 2 - 14;
  const scale = Math.min(availW / d.length, availH / d.width);
  const rw = Math.max(120, d.length * scale);
  const rh = Math.max(92, d.width * scale);
  const x0 = (W - rw) / 2 - 10;
  const y0 = (H - rh) / 2 + 6;

  const showBoards = layer !== 'frame';
  const showFrame = layer !== 'boards';

  const drawRows = Math.min(d.rows, 22);
  const drawJoists = Math.min(d.joistLines, 16);
  let boardsSvg = '';
  if (showBoards) {
    for (let i = 0; i < drawRows; i += 1) {
      const delay = (i * 0.028).toFixed(3);
      if (d.alongLength) {
        const bh = rh / drawRows;
        const y = y0 + i * bh;
        boardsSvg += `<rect class="bp-plank anim-plank" style="--d:${delay}s" x="${x0.toFixed(1)}" y="${(y + 0.8).toFixed(1)}" width="${rw.toFixed(1)}" height="${Math.max(2, bh - 1.6).toFixed(1)}"/>`;
      } else {
        const bw = rw / drawRows;
        const x = x0 + i * bw;
        boardsSvg += `<rect class="bp-plank anim-plank" style="--d:${delay}s" x="${(x + 0.8).toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.max(2, bw - 1.6).toFixed(1)}" height="${rh.toFixed(1)}"/>`;
      }
    }
  }

  let joistsSvg = '';
  let screwsSvg = '';
  if (showFrame) {
    for (let i = 0; i < drawJoists; i += 1) {
      const t = drawJoists === 1 ? 0.5 : i / (drawJoists - 1);
      const delay = (0.12 + i * 0.025).toFixed(3);
      if (d.alongLength) {
        const x = x0 + t * rw;
        joistsSvg += `<line class="bp-joist anim-draw" style="--d:${delay}s" x1="${x.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y0 + rh).toFixed(1)}"/>`;
      } else {
        const y = y0 + t * rh;
        joistsSvg += `<line class="bp-joist anim-draw" style="--d:${delay}s" x1="${x0.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x0 + rw).toFixed(1)}" y2="${y.toFixed(1)}"/>`;
      }
    }
    // Beams & concrete footing piers
    const beams = d.beamLines;
    for (let b = 0; b < beams; b += 1) {
      const frac = d.attached ? (b + 1) / beams : beams === 1 ? 0.5 : b / (beams - 1);
      const inset = d.attached ? 0.88 * frac : 0.08 + 0.84 * frac;
      const posts = Math.min(d.postsPerLine, 7);
      if (d.alongLength) {
        const by = y0 + inset * rh;
        joistsSvg += `<line class="bp-beam" x1="${x0.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(x0 + rw).toFixed(1)}" y2="${by.toFixed(1)}"/>`;
        for (let p = 0; p < posts; p += 1) {
          const px = x0 + (posts === 1 ? 0.5 : p / (posts - 1)) * rw;
          joistsSvg += `<circle class="bp-ripple" style="--d:${(p * 0.35).toFixed(2)}s" cx="${px.toFixed(1)}" cy="${by.toFixed(1)}" r="10"/><circle class="bp-pier" cx="${px.toFixed(1)}" cy="${by.toFixed(1)}" r="6.5"/><rect class="bp-post" x="${(px - 3).toFixed(1)}" y="${(by - 3).toFixed(1)}" width="6" height="6"/>`;
        }
      } else {
        const bx = x0 + inset * rw;
        joistsSvg += `<line class="bp-beam" x1="${bx.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${(y0 + rh).toFixed(1)}"/>`;
        for (let p = 0; p < posts; p += 1) {
          const py = y0 + (posts === 1 ? 0.5 : p / (posts - 1)) * rh;
          joistsSvg += `<circle class="bp-ripple" style="--d:${(p * 0.35).toFixed(2)}s" cx="${bx.toFixed(1)}" cy="${py.toFixed(1)}" r="10"/><circle class="bp-pier" cx="${bx.toFixed(1)}" cy="${py.toFixed(1)}" r="6.5"/><rect class="bp-post" x="${(bx - 3).toFixed(1)}" y="${(py - 3).toFixed(1)}" width="6" height="6"/>`;
        }
      }
    }
    // Fastener sample crosshairs along first 4 joists
    if (showBoards) {
      const stepJ = Math.max(1, Math.floor(drawJoists / 5));
      const stepR = Math.max(1, Math.floor(drawRows / 6));
      for (let j = 0; j < drawJoists; j += stepJ) {
        const tj = drawJoists === 1 ? 0.5 : j / (drawJoists - 1);
        for (let r = 0; r < drawRows; r += stepR) {
          const tr = (r + 0.5) / drawRows;
          const cx = d.alongLength ? x0 + tj * rw : x0 + tr * rw;
          const cy = d.alongLength ? y0 + tr * rh : y0 + tj * rh;
          screwsSvg += `<circle class="bp-screw" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="1.6"/>`;
        }
      }
    }
  }

  // House ledger wall with ANSI concrete foundation hatch when attached
  const ledgerSvg = d.attached
    ? `<rect class="bp-cad-concrete" x="${(x0 - 10).toFixed(1)}" y="${(y0 - 20).toFixed(1)}" width="${(rw + 20).toFixed(1)}" height="14"/>
       <rect class="bp-hatch" x="${(x0 - 10).toFixed(1)}" y="${(y0 - 20).toFixed(1)}" width="${(rw + 20).toFixed(1)}" height="14" opacity="0.45"/>
       <rect class="bp-rim" x="${x0.toFixed(1)}" y="${(y0 - 5).toFixed(1)}" width="${rw.toFixed(1)}" height="5"/>
       <text class="bp-tag" x="${(x0 + rw / 2).toFixed(1)}" y="${(y0 - 26).toFixed(1)}" text-anchor="middle">HOUSE RIM &amp; LEDGER BOARD (FLASHED)</text>`
    : `<text class="bp-tag" x="${(x0 + rw / 2).toFixed(1)}" y="${(y0 - 18).toFixed(1)}" text-anchor="middle">FREESTANDING DECK — ${d.beamLines} DROP BEAM LINES</text>`;

  // Structural architectural callout leaders positioned cleanly inside sheet margins
  let calloutsSvg = '';
  if (showFrame) {
    const oc = d.spacing || 16;
    const beamY = d.alongLength ? y0 + (d.attached ? 0.88 : 0.92) * rh : y0 + rh * 0.5;
    const beamX = d.alongLength ? x0 + rw * 0.16 : x0 + (d.attached ? 0.88 : 0.92) * rw;
    const leftKnee = Math.max(96, x0 - 10);
    calloutsSvg += cadCallout(beamX, beamY, leftKnee, Math.max(52, beamY - 22), 'BEAM + PIER', 'end');
    const jx = d.alongLength ? x0 + rw * 0.28 : x0 + rw * 0.25;
    const jy = d.alongLength ? y0 + rh * 0.28 : y0 + rh * 0.32;
    calloutsSvg += cadCallout(jx, jy, Math.max(114, x0 - 6), Math.max(48, y0 + 26), `${d.selectedJoist.replace('x', '×')} @ ${oc}″ OC`, 'end');
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" data-unit-w="${d.length}" data-unit-h="${d.width}" role="img" aria-label="Scaled deck framing and decking plan">
    ${ledgerSvg}
    <rect class="bp-cad-wood" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" opacity="${showBoards ? '0.65' : '0.18'}"/>
    <g class="bp-boards">${boardsSvg}</g>
    <g class="bp-frame">${joistsSvg}</g>
    <g class="bp-screws">${screwsSvg}</g>
    <rect class="bp-rim-outer" x="${(x0 - 2.5).toFixed(1)}" y="${(y0 - 2.5).toFixed(1)}" width="${(rw + 5).toFixed(1)}" height="${(rh + 5).toFixed(1)}"/>
    <rect class="bp-rim" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}"/>
    ${calloutsSvg}
    ${dimLine(x0, y0 + rh + 24, x0 + rw, y0 + rh + 24, formatDim(d.length, sys), 18, false)}
    ${dimLine(x0 + rw + 22, y0, x0 + rw + 22, y0 + rh, formatDim(d.width, sys), 16, true)}
    <g class="bp-legend" transform="translate(20, ${H - 17})">
      <text class="bp-meta">${d.rows} ROWS · ${d.joistLines} JOISTS (${d.selectedJoist.replace('x', '×')}) · ${d.beamLines} BEAM${d.beamLines > 1 ? 'S' : ''} · ${d.beamLines * d.postsPerLine} POSTS</text>
    </g>
  </svg>`;
}

/**
 * 2. STAIRS: Architectural section elevation with notched 2x12 stringer carriage,
 * tread nosings, handrail line, headroom envelope & animated stride cadence trace.
 */
function renderStairBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;

  if (layer === 'cutout') {
    // Magnified single-step stringer notch geometry (plumb cut, seat cut, throat depth)
    const risePx = 110;
    const treadPx = (d.tread / d.riser) * risePx;
    const clampedTread = clamp(treadPx, 100, 195);
    const sx = 120;
    const sy = 250;
    const nx = sx + clampedTread;
    const ny = sy - risePx;
    const nx2 = nx + clampedTread;
    const ny2 = ny - risePx;
    const diagLen = Math.hypot(clampedTread, risePx);
    const ux = clampedTread / diagLen;
    const uy = -risePx / diagLen;
    // Perpendicular into stringer board (5.5" minimum throat)
    const px = -uy * 82;
    const py = ux * 82;

    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Magnified stair stringer notch geometry showing plumb cut, seat cut, and remaining throat depth">
      <polygon class="bp-fill-accent" points="${sx - 30},${sy + 26} ${sx},${sy} ${sx},${ny} ${nx},${ny} ${nx},${ny2} ${nx2},${ny2} ${nx2 + 20},${ny2} ${nx2 + 20 + px},${ny2 + py} ${sx - 30 + px},${sy + 26 + py}"/>
      <path class="bp-solid-bold anim-draw" d="M ${sx} ${sy} L ${sx} ${ny} L ${nx} ${ny} L ${nx} ${ny2} L ${nx2} ${ny2}"/>
      <line class="bp-accent-dash" x1="${sx - 24}" y1="${sy + 20}" x2="${nx2 + 12}" y2="${ny2 - 8}"/>
      <line class="bp-beam" x1="${nx}" y1="${ny}" x2="${(nx + px * 0.72).toFixed(1)}" y2="${(ny + py * 0.72).toFixed(1)}"/>
      <text class="bp-tag" x="${(nx + px * 0.8).toFixed(1)}" y="${(ny + py * 0.8 + 4).toFixed(1)}">THROAT ≥ 5″</text>
      ${dimLine(sx - 26, ny, sx - 26, sy, `RISE ${formatDim(d.riser, sys)}`, -16, true)}
      ${dimLine(sx, ny - 20, nx, ny - 20, `TREAD ${formatDim(d.tread, sys)}`, -14, false)}
      <text class="bp-meta" x="18" y="${H - 14}">PITCH ${d.angleDeg.toFixed(1)}° · FRAMING SQUARE: ${d.riser.toFixed(2)}″ TONGUE × ${d.tread.toFixed(2)}″ BLADE</text>
    </svg>`;
  }

  if (d.landing !== 'none') {
    const isTurn = d.landing === 'turn';
    const r1 = Math.max(1, Math.round(d.risers / 2));
    const r2 = Math.max(1, d.risers - r1);
    const f1Run = Math.max(20, (r1 - 1) * d.tread);
    const f2Run = Math.max(20, (r2 - 1) * d.tread);
    const landD = Math.max(36, d.width);
    const totalA = isTurn ? f1Run + landD : f1Run + landD + f2Run;
    const totalB = isTurn ? d.width + f2Run : d.width;
    const sc = Math.min(420 / totalA, 195 / totalB);
    const ox = (W - totalA * sc) / 2;
    const oy = (H - totalB * sc) / 2;

    let planSvg = '';
    if (isTurn) {
      const f1Y = oy + f2Run * sc;
      planSvg += `<rect class="bp-fill-soft" x="${ox.toFixed(1)}" y="${f1Y.toFixed(1)}" width="${(f1Run * sc).toFixed(1)}" height="${(d.width * sc).toFixed(1)}"/>`;
      for (let i = 1; i < r1; i += 1) {
        const tx = ox + (i / r1) * f1Run * sc;
        planSvg += `<line class="bp-ext" x1="${tx.toFixed(1)}" y1="${f1Y.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${(f1Y + d.width * sc).toFixed(1)}"/>`;
      }
      const lx = ox + f1Run * sc;
      planSvg += `<rect class="bp-fill-accent" x="${lx.toFixed(1)}" y="${f1Y.toFixed(1)}" width="${(landD * sc).toFixed(1)}" height="${(d.width * sc).toFixed(1)}"/>`;
      const f2X = ox + (f1Run + landD - d.width) * sc;
      planSvg += `<rect class="bp-fill-soft" x="${f2X.toFixed(1)}" y="${oy.toFixed(1)}" width="${(d.width * sc).toFixed(1)}" height="${(f2Run * sc).toFixed(1)}"/>`;
      for (let i = 1; i < r2; i += 1) {
        const ty = oy + (i / r2) * f2Run * sc;
        planSvg += `<line class="bp-ext" x1="${f2X.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(f2X + d.width * sc).toFixed(1)}" y2="${ty.toFixed(1)}"/>`;
      }
      const walkPath = `M ${(ox + 10).toFixed(1)} ${(f1Y + (d.width * sc) / 2).toFixed(1)} L ${(lx + (landD * sc) / 2).toFixed(1)} ${(f1Y + (d.width * sc) / 2).toFixed(1)} L ${(f2X + (d.width * sc) / 2).toFixed(1)} ${(oy + 10).toFixed(1)}`;
      planSvg += `<path class="bp-walk-line anim-draw" d="${walkPath}"/>`;
      planSvg += `<text class="bp-tag" x="${(lx + (landD * sc) / 2).toFixed(1)}" y="${(f1Y + (d.width * sc) / 2 + 4).toFixed(1)}" text-anchor="middle">90° LANDING</text>`;
    } else {
      const f1W = f1Run * sc;
      const lW = landD * sc;
      const f2W = f2Run * sc;
      const h = d.width * sc;
      planSvg += `<rect class="bp-fill-soft" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${f1W.toFixed(1)}" height="${h.toFixed(1)}"/>`;
      planSvg += `<rect class="bp-fill-accent" x="${(ox + f1W).toFixed(1)}" y="${oy.toFixed(1)}" width="${lW.toFixed(1)}" height="${h.toFixed(1)}"/>`;
      planSvg += `<rect class="bp-fill-soft" x="${(ox + f1W + lW).toFixed(1)}" y="${oy.toFixed(1)}" width="${f2W.toFixed(1)}" height="${h.toFixed(1)}"/>`;
      planSvg += `<path class="bp-walk-line anim-draw" d="M ${(ox + 8).toFixed(1)} ${(oy + h / 2).toFixed(1)} L ${(ox + f1W + lW + f2W - 8).toFixed(1)} ${(oy + h / 2).toFixed(1)}"/>`;
      planSvg += `<text class="bp-tag" x="${(ox + f1W + lW / 2).toFixed(1)}" y="${(oy + h / 2 + 4).toFixed(1)}" text-anchor="middle">LANDING</text>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Architectural plan view of stair with landing">
      ${planSvg}
      ${dimLine(ox, oy + totalB * sc + 24, ox + totalA * sc, oy + totalB * sc + 24, `OVERALL ${formatDim(totalA, sys)}`, 16, false)}
      <text class="bp-meta" x="18" y="${H - 14}">FLIGHT 1: ${r1} RISERS · LANDING ${formatDim(landD, sys)} · FLIGHT 2: ${r2} RISERS</text>
    </svg>`;
  }

  // Full straight-flight elevation section
  const n = Math.min(d.risers, 16);
  const scale = Math.min(390 / Math.max(d.tread, (n - 1) * d.tread + 12), 185 / (n * d.riser));
  const xStart = 76;
  const yFloor = 266;
  const stepPts = [`M ${xStart} ${yFloor}`];
  let cx = xStart;
  let cy = yFloor;
  const nosingPts = [];
  for (let i = 0; i < n; i += 1) {
    cy -= d.riser * scale;
    stepPts.push(`L ${cx.toFixed(1)} ${cy.toFixed(1)}`);
    nosingPts.push([cx, cy]);
    if (i < n - 1) {
      cx += d.tread * scale;
      stepPts.push(`L ${cx.toFixed(1)} ${cy.toFixed(1)}`);
    } else {
      cx += 38;
      stepPts.push(`L ${cx.toFixed(1)} ${cy.toFixed(1)}`);
    }
  }
  const topY = cy;
  const endX = cx - 38;
  const throatDx = 24;
  const stringerPoly = `${stepPts.join(' ')} L ${cx.toFixed(1)} ${(topY + 26).toFixed(1)} L ${(endX + throatDx).toFixed(1)} ${(topY + 26).toFixed(1)} L ${(xStart + throatDx * 1.35).toFixed(1)} ${yFloor} Z`;
  const handrailY1 = yFloor - 36 * scale * 0.9;
  const handrailY2 = topY - 36 * scale * 0.9;
  const pitchPath = `M ${xStart} ${yFloor} L ${endX.toFixed(1)} ${topY.toFixed(1)}`;

  // Bullnose tread caps & handrail baluster verticals
  const treadCaps = nosingPts
    .slice(0, -1)
    .map(([nx, ny]) => `<rect class="bp-fill-accent" x="${(nx - 2.5).toFixed(1)}" y="${(ny - 3.2).toFixed(1)}" width="${(d.tread * scale + 2.5).toFixed(1)}" height="3.2" rx="0.8"/>`)
    .join('');

  const railY1 = Math.max(30, handrailY1);
  const railY2 = Math.max(22, handrailY2);
  let balusterTicks = '';
  for (let i = 0; i < nosingPts.length; i += 1) {
    const [nx, ny] = nosingPts[i];
    const t = endX > xStart ? (nx - xStart) / (endX - xStart) : 0;
    const ry = railY1 + t * (railY2 - railY1);
    balusterTicks += `<line class="bp-ext" x1="${(nx + 2).toFixed(1)}" y1="${ny.toFixed(1)}" x2="${(nx + 2).toFixed(1)}" y2="${ry.toFixed(1)}" opacity="0.65"/>`;
  }

  // Angle arc at bottom
  const arcR = 44;
  const rad = (d.angleDeg * Math.PI) / 180;
  const ax = xStart + Math.cos(rad) * arcR;
  const ay = yFloor - Math.sin(rad) * arcR;

  const midIdx = Math.floor(nosingPts.length / 2);
  const [mx, my] = nosingPts[midIdx] || [xStart + 60, yFloor - 60];

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Architectural side elevation of stair stringer">
    <!-- Concrete Ground Pad & Upper Deck Framing -->
    <rect class="bp-cad-concrete" x="24" y="${yFloor}" width="${(endX + 44).toFixed(1)}" height="12"/>
    <line class="bp-ground" x1="20" y1="${yFloor}" x2="${W - 20}" y2="${yFloor}"/>
    <rect class="bp-cad-wood" x="${endX.toFixed(1)}" y="${topY.toFixed(1)}" width="44" height="24"/>
    <rect class="bp-rim" x="${endX.toFixed(1)}" y="${topY.toFixed(1)}" width="44" height="24"/>
    <!-- 2x12 Notched Stringer Carriage -->
    <path class="bp-cad-wood" d="${stringerPoly}"/>
    <path class="bp-fill-soft" d="${stringerPoly}" opacity="0.55"/>
    ${treadCaps}
    <path class="bp-solid-bold anim-draw" d="${stepPts.join(' ')}"/>
    <!-- Handrail & Balusters -->
    ${balusterTicks}
    <line class="bp-beam" x1="${xStart}" y1="${railY1.toFixed(1)}" x2="${endX.toFixed(1)}" y2="${railY2.toFixed(1)}" opacity="0.82"/>
    <path id="stair-pitch-track" class="bp-accent-dash" d="${pitchPath}"/>
    <path class="bp-arc" d="M ${(xStart + arcR).toFixed(1)} ${yFloor} A ${arcR} ${arcR} 0 0 0 ${ax.toFixed(1)} ${ay.toFixed(1)}"/>
    <text class="bp-lbl" x="${(xStart + arcR + 7).toFixed(1)}" y="${(yFloor - 8).toFixed(1)}">${d.angleDeg.toFixed(1)}°</text>
    ${cadCallout(mx + 14, my + 24, mx + 52, my + 48, '2×12 NOTCHED STRINGER', 'start')}
    ${cadCallout(xStart + (endX - xStart) * 0.35, railY1 + (railY2 - railY1) * 0.35, xStart + 22, Math.max(26, railY2 + 6), '36″ GUARDRAIL', 'start')}
    <!-- Continuous Animated Stride Tracer along Pitch Line -->
    <circle class="bp-tracer-glow" r="6"><animateMotion dur="3.4s" repeatCount="indefinite" path="${pitchPath}"/></circle>
    <circle class="bp-tracer" r="3.2"><animateMotion dur="3.4s" repeatCount="indefinite" path="${pitchPath}"/></circle>
    ${dimLine(xStart, yFloor + 26, endX, yFloor + 26, `TOTAL RUN ${formatDim(d.totalRun, sys)}`, 14, false)}
    ${dimLine(cx + 18, topY, cx + 18, yFloor, `RISE ${formatDim(d.totalRise, sys)}`, 14, true)}
    <text class="bp-meta" x="20" y="${H - 17}">${d.risers} RISERS @ ${formatDim(d.riser, sys)} · ${d.treads} TREADS @ ${formatDim(d.tread, sys)} · 2R+G = ${d.blondelIn.toFixed(1)}″</text>
  </svg>`;
}

/**
 * 3. BALUSTERS: Scaled guardrail elevation with animated 4-inch IRC Inspection
 * Sphere rolling/probing the clear gap + Story-Pole Tape mode.
 */
function renderBalusterBlueprint(d, sys, layer) {
  const W = 580;
  const H = 320;
  const showN = Math.min(d.count, 16);
  const runWidth = showN * d.balusterWidth + (showN + 1) * d.gap;
  const railLeft = 56;
  const railW = W - 112;
  const sc = railW / Math.max(runWidth, 1);

  if (layer === 'storypole') {
    let ticks = '';
    const poleY = 148;
    const countMarks = Math.min(d.count, 18);
    const totalSpan = d.clearOpening;
    const pScale = railW / Math.max(totalSpan, 1);
    for (let i = 0; i < countMarks; i += 1) {
      const centerIn = (i + 1) * d.gap + (i + 0.5) * d.balusterWidth;
      const x = railLeft + centerIn * pScale;
      const showLbl = i < 5 || i === countMarks - 1 || i % Math.ceil(countMarks / 6) === 0;
      ticks += `<line class="bp-solid-bold" x1="${x.toFixed(1)}" y1="${poleY - 22}" x2="${x.toFixed(1)}" y2="${poleY + 22}"/>`;
      ticks += `<circle class="bp-pier" cx="${x.toFixed(1)}" cy="${poleY}" r="3.5"/>`;
      if (showLbl) {
        ticks += `<text class="bp-lbl" x="${x.toFixed(1)}" y="${(i % 2 === 0 ? poleY - 30 : poleY + 38).toFixed(1)}" text-anchor="middle">${formatDim(centerIn, sys)}</text>`;
      }
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Story-pole center-to-center baluster layout marks">
      <rect class="bp-fill-soft" x="${railLeft}" y="${poleY - 14}" width="${railW}" height="28"/>
      <line class="bp-rim" x1="${railLeft}" y1="${poleY - 14}" x2="${railLeft + railW}" y2="${poleY - 14}"/>
      <line class="bp-rim" x1="${railLeft}" y1="${poleY + 14}" x2="${railLeft + railW}" y2="${poleY + 14}"/>
      ${ticks}
      <text class="bp-tag" x="${W / 2}" y="52" text-anchor="middle">STORY POLE LAYOUT — ON-CENTER SPACING ${formatDim(d.onCenter, sys)}</text>
      ${dimLine(railLeft, 246, railLeft + railW, 246, `CLEAR OPENING ${formatDim(d.clearOpening, sys)}`, 18, false)}
      <text class="bp-meta" x="18" y="${H - 14}">${d.count} BALUSTERS · CENTER-TO-CENTER ${formatDim(d.onCenter, sys)} · FIRST EDGE AT ${formatDim(d.gap, sys)}</text>
    </svg>`;
  }

  let x = railLeft;
  let spindles = '';
  let probeGapX = railLeft + (d.gap * sc) / 2;
  for (let i = 0; i < showN; i += 1) {
    x += d.gap * sc;
    if (i === 1) probeGapX = x - (d.gap * sc) / 2;
    const bw = Math.max(4, d.balusterWidth * sc);
    spindles += `<rect class="bp-baluster anim-plank" style="--d:${(i * 0.03).toFixed(3)}s" x="${x.toFixed(1)}" y="72" width="${bw.toFixed(1)}" height="162"/>`;
    x += d.balusterWidth * sc;
  }

  const sphereR = clamp((4 * sc) / 2, 11, 34);
  const sphereClass = d.spherePasses ? 'bp-sphere-ok' : 'bp-sphere-fail';
  const sphereStatus = d.spherePasses ? '4″ SPHERE BLOCKED · PASS' : '4″ SPHERE PASSES · FAIL';

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Guardrail elevation with 4-inch IRC inspection sphere">
    <!-- Newel Posts -->
    <rect class="bp-post-col" x="24" y="42" width="32" height="222"/>
    <rect class="bp-post-col" x="${W - 56}" y="42" width="32" height="222"/>
    <!-- Top & Bottom Rails -->
    <rect class="bp-fill-soft" x="${railLeft}" y="54" width="${railW}" height="18"/>
    <rect class="bp-fill-soft" x="${railLeft}" y="234" width="${railW}" height="14"/>
    ${spindles}
    <!-- Animated 4-inch Code Inspection Sphere -->
    <g class="anim-sphere" transform="translate(${probeGapX.toFixed(1)}, 154)">
      <circle class="bp-ripple" cx="0" cy="0" r="${(sphereR + 5).toFixed(1)}"/>
      <circle class="${sphereClass}" cx="0" cy="0" r="${sphereR.toFixed(1)}"/>
      <line class="bp-tick" x1="${(-sphereR + 3).toFixed(1)}" y1="0" x2="${(sphereR - 3).toFixed(1)}" y2="0"/>
      <text class="bp-sphere-txt" x="0" y="3.5" text-anchor="middle">4″</text>
    </g>
    <text class="bp-tag ${d.spherePasses ? 'is-ok' : 'is-fail'}" x="${W / 2}" y="30" text-anchor="middle">${sphereStatus} · CLEAR GAP ${formatDim(d.gap, sys)}</text>
    ${dimLine(railLeft, 280, railLeft + railW, 280, `CLEAR OPENING ${formatDim(d.clearOpening, sys)}`, 16, false)}
    <text class="bp-meta" x="18" y="${H - 12}">${d.count} SPINDLES (${formatDim(d.balusterWidth, sys)} WIDE) · ${d.count + 1} EQUAL GAPS @ ${formatDim(d.gap, sys)}</text>
  </svg>`;
}

/**
 * 4. ROOF PITCH: Machined Carpenter's Speed Square with calibrated protractor arc,
 * live plumb spirit-bubble, and animated slope-velocity runoff streaks.
 */
function renderPitchBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;
  const ox = 92;
  const oy = 258;
  const baseW = 350;
  const rad = (clamp(d.angleDeg, 2, 68) * Math.PI) / 180;
  const riseH = Math.min(188, Math.tan(rad) * baseW);
  const runW = riseH / Math.tan(rad);
  const tx = ox + runW;
  const ty = oy - riseH;

  // Protractor ticks along radius R=106 centered at (ox, oy) — skip labels close to the hypotenuse to avoid overlap
  const R = 106;
  let ticks = '';
  for (let deg = 0; deg <= 75; deg += 5) {
    const a = (deg * Math.PI) / 180;
    const inner = deg % 15 === 0 ? R - 11 : R - 5;
    const x1 = ox + Math.cos(a) * inner;
    const y1 = oy - Math.sin(a) * inner;
    const x2 = ox + Math.cos(a) * R;
    const y2 = oy - Math.sin(a) * R;
    ticks += `<line class="bp-ext" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    if (deg % 15 === 0 && deg > 0 && deg <= 60 && Math.abs(deg - d.angleDeg) > 7) {
      const lx = ox + Math.cos(a) * (R + 15);
      const ly = oy - Math.sin(a) * (R + 15);
      ticks += `<text class="bp-micro" x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle">${deg}°</text>`;
    }
  }

  // Animated rain/runoff droplets moving along roof slope at slope-proportional speed
  const speedSec = clamp(2.4 - d.angleDeg * 0.032, 0.55, 2.2).toFixed(2);
  const slopeDx = ox - tx;
  const slopeDy = oy - ty;
  const runoff = layer === 'triangle'
    ? ''
    : `<g class="bp-runoff">
        <line class="bp-rain anim-runoff" style="--dur:${speedSec}s;--dx:${(slopeDx * 0.45).toFixed(1)}px;--dy:${(slopeDy * 0.45).toFixed(1)}px" x1="${(tx - 16).toFixed(1)}" y1="${(ty - 6).toFixed(1)}" x2="${(tx - 38).toFixed(1)}" y2="${(ty + (-slopeDy / slopeDx) * 22 - 6).toFixed(1)}"/>
        <line class="bp-rain anim-runoff" style="--dur:${speedSec}s;--delay:0.45s;--dx:${(slopeDx * 0.45).toFixed(1)}px;--dy:${(slopeDy * 0.45).toFixed(1)}px" x1="${(tx - 48).toFixed(1)}" y1="${(ty + (-slopeDy / slopeDx) * 32 - 6).toFixed(1)}" x2="${(tx - 70).toFixed(1)}" y2="${(ty + (-slopeDy / slopeDx) * 54 - 6).toFixed(1)}"/>
      </g>`;

  // Speed Square machined cutout inside triangle
  const cx1 = ox + runW * 0.36;
  const cy1 = oy - 16;
  const cx2 = tx - 22;
  const cy2 = oy - 16;
  const cx3 = tx - 22;
  const cy3 = oy - riseH * 0.62;
  const cutout = layer === 'square' && riseH > 55 && runW > 130
    ? `<polygon class="bp-cutout" points="${cx1.toFixed(1)},${cy1.toFixed(1)} ${cx2.toFixed(1)},${cy2.toFixed(1)} ${cx3.toFixed(1)},${cy3.toFixed(1)}"/>`
    : '';

  // Spirit level vial rotated on the hypotenuse
  const midX = (ox + tx) / 2;
  const midY = (oy + ty) / 2;
  const bubbleShift = clamp((d.angleDeg - 26.5) * 0.35, -10, 10);

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Machined framing speed square at ${d.pitch.toFixed(2)} in 12 pitch">
    ${ticks}
    <polygon class="bp-fill-accent" points="${ox},${oy} ${tx.toFixed(1)},${oy} ${tx.toFixed(1)},${ty.toFixed(1)}"/>
    ${cutout}
    <path class="bp-solid-bold anim-draw" d="M ${ox} ${oy} L ${tx.toFixed(1)} ${ty.toFixed(1)}"/>
    <polyline class="bp-rim" points="${tx.toFixed(1)},${ty.toFixed(1)} ${tx.toFixed(1)},${oy} ${ox},${oy}"/>
    <rect class="bp-rim" x="${(tx - 14).toFixed(1)}" y="${(oy - 14).toFixed(1)}" width="14" height="14"/>
    ${runoff}
    <!-- Inclinometer Vial along Slope -->
    <g transform="translate(${midX.toFixed(1)}, ${(midY - 14).toFixed(1)}) rotate(${(-d.angleDeg).toFixed(2)})">
      <rect class="bp-vial" x="-26" y="-7" width="52" height="14" rx="4"/>
      <line class="bp-ext" x1="-8" y1="-7" x2="-8" y2="7"/>
      <line class="bp-ext" x1="8" y1="-7" x2="8" y2="7"/>
      <ellipse class="bp-bubble anim-bubble" cx="${bubbleShift.toFixed(1)}" cy="0" rx="6" ry="4"/>
    </g>
    ${dimLine(ox, oy + 24, tx, oy + 24, `RUN ${formatDim(d.run, sys)}`, 16, false)}
    ${dimLine(tx + 18, ty, tx + 18, oy, `RISE ${formatDim(d.rise, sys)}`, 14, true)}
    <text class="bp-tag" x="20" y="34">PITCH ${d.pitch.toFixed(2)}:12 · ANGLE ${d.angleDeg.toFixed(2)}° · GRADE ${d.gradePct.toFixed(1)}%</text>
    <text class="bp-meta" x="18" y="${H - 12}">SLOPE FACTOR sec(θ) = ×${d.multiplier.toFixed(4)} · HYPOTENUSE ${Math.hypot(d.pitch, 12).toFixed(2)}″ PER FOOT RUN</text>
  </svg>`;
}

/**
 * 5. ROOF AREA: Crisp 3D Isometric Gable Roof Projection + Animated Shingle Course Laying.
 */
function renderRoofAreaBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;

  if (layer === 'plan') {
    const lTot = d.planL + 2 * d.overhang;
    const wTot = d.planW + 2 * d.overhang;
    const sc = Math.min(390 / lTot, 195 / wTot);
    const ow = lTot * sc;
    const oh = wTot * sc;
    const ox = (W - ow) / 2;
    const oy = (H - oh) / 2;
    const ov = d.overhang * sc;
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Roof plan view showing wall footprint and dashed eave overhang">
      <rect class="bp-fill-soft" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${ow.toFixed(1)}" height="${oh.toFixed(1)}"/>
      <rect class="bp-fill-accent" x="${(ox + ov).toFixed(1)}" y="${(oy + ov).toFixed(1)}" width="${(ow - 2 * ov).toFixed(1)}" height="${(oh - 2 * ov).toFixed(1)}"/>
      <line class="bp-solid-bold anim-draw" x1="${ox.toFixed(1)}" y1="${(oy + oh / 2).toFixed(1)}" x2="${(ox + ow).toFixed(1)}" y2="${(oy + oh / 2).toFixed(1)}"/>
      <text class="bp-tag" x="${(ox + ow / 2).toFixed(1)}" y="${(oy + oh / 2 - 8).toFixed(1)}" text-anchor="middle">RIDGE LINE</text>
      ${dimLine(ox, oy + oh + 24, ox + ow, oy + oh + 24, `ROOF LENGTH ${formatDim(lTot, sys)}`, 16, false)}
      ${dimLine(ox + ow + 18, oy, ox + ow + 18, oy + oh, `SPAN ${formatDim(wTot, sys)}`, 14, true)}
      <text class="bp-meta" x="18" y="${H - 12}">OVERHANG ${formatDim(d.overhang, sys)} ALL AROUND · SLOPE MULTIPLIER ×${d.multiplier.toFixed(3)}</text>
    </svg>`;
  }

  // Isometric 3D Gable Roof
  const aspect = clamp(d.planL / d.planW, 0.65, 2.2);
  const pitchFactor = clamp(d.pitch / 12, 0.15, 1.25);
  const depthX = 190 * clamp(aspect * 0.72, 0.7, 1.25);
  const depthY = -depthX * 0.34;
  const halfW = 108;
  const ridgeH = clamp(halfW * pitchFactor * 1.15, 26, 108);

  const fLeft = [132, 230];
  const fRight = [132 + halfW * 2, 230];
  const fRidge = [132 + halfW, 230 - ridgeH];
  const bLeft = [fLeft[0] + depthX, fLeft[1] + depthY];
  const bRight = [fRight[0] + depthX, fRight[1] + depthY];
  const bRidge = [fRidge[0] + depthX, fRidge[1] + depthY];

  // Animated shingle courses across the visible right roof plane
  let courses = '';
  const numCourses = 8;
  for (let i = 1; i < numCourses; i += 1) {
    const t = i / numCourses;
    const sx = fRight[0] + (fRidge[0] - fRight[0]) * t;
    const sy = fRight[1] + (fRidge[1] - fRight[1]) * t;
    const ex = bRight[0] + (bRidge[0] - bRight[0]) * t;
    const ey = bRight[1] + (bRidge[1] - bRight[1]) * t;
    courses += `<line class="bp-shingle anim-draw" style="--d:${(i * 0.055).toFixed(3)}s" x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}"/>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Isometric roof surface projection with shingle courses">
    <!-- Ground footprint shadow projection -->
    <polygon class="bp-footprint" points="${fLeft[0]},${fLeft[1] + 44} ${fRight[0]},${fRight[1] + 44} ${bRight[0].toFixed(1)},${(bRight[1] + 44).toFixed(1)} ${bLeft[0].toFixed(1)},${(bLeft[1] + 44).toFixed(1)}"/>
    <!-- Front Gable Wall -->
    <polygon class="bp-fill-soft" points="${fLeft[0]},${fLeft[1]} ${fRight[0]},${fRight[1]} ${fRidge[0]},${fRidge[1]}"/>
    <rect class="bp-wall" x="${fLeft[0] + 12}" y="${fLeft[1]}" width="${halfW * 2 - 24}" height="44"/>
    <!-- Visible Sloped Roof Plane -->
    <polygon class="bp-fill-accent" points="${fRidge[0]},${fRidge[1]} ${fRight[0]},${fRight[1]} ${bRight[0].toFixed(1)},${bRight[1].toFixed(1)} ${bRidge[0].toFixed(1)},${bRidge[1].toFixed(1)}"/>
    ${courses}
    <!-- Sweeping Aerial Laser Takeoff Tracer along Ridge -->
    <circle class="bp-tracer-glow" r="7"><animateMotion dur="3.6s" repeatCount="indefinite" path="M ${fRidge[0]} ${fRidge[1]} L ${bRidge[0].toFixed(1)} ${bRidge[1].toFixed(1)}"/></circle>
    <circle class="bp-tracer" r="3.4"><animateMotion dur="3.6s" repeatCount="indefinite" path="M ${fRidge[0]} ${fRidge[1]} L ${bRidge[0].toFixed(1)} ${bRidge[1].toFixed(1)}"/></circle>
    <!-- Ridge Cap -->
    <line class="bp-solid-bold" x1="${fRidge[0]}" y1="${fRidge[1]}" x2="${bRidge[0].toFixed(1)}" y2="${bRidge[1].toFixed(1)}"/>
    <polyline class="bp-rim" points="${fLeft[0]},${fLeft[1]} ${fRidge[0]},${fRidge[1]} ${fRight[0]},${fRight[1]} ${bRight[0].toFixed(1)},${bRight[1].toFixed(1)} ${bRidge[0].toFixed(1)},${bRidge[1].toFixed(1)}"/>
    <text class="bp-tag" x="${((fRidge[0] + bRidge[0]) / 2).toFixed(1)}" y="${((fRidge[1] + bRidge[1]) / 2 - 12).toFixed(1)}" text-anchor="middle">${d.squares.toFixed(1)} SQUARES · ${d.bundles} BUNDLES</text>
    <text class="bp-lbl" x="${((fLeft[0] + fRight[0]) / 2).toFixed(1)}" y="${fLeft[1] + 64}" text-anchor="middle">FOOTPRINT ${formatDim(d.planL, sys)} × ${formatDim(d.planW, sys)}</text>
    <text class="bp-meta" x="18" y="${H - 12}">PITCH ${d.pitch.toFixed(1)}:12 (×${d.multiplier.toFixed(3)}) · SLOPED AREA ${Math.round(d.slopedNetSqFt)} FT² · +${d.waste}% WASTE</text>
  </svg>`;
}

/**
 * 6. RAFTER: Common rafter lofting with ridge plumb cut, top plate wall,
 * birdsmouth seat/heel notch zoom, and animated chalk-snap & kerf trace.
 */
function renderRafterBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;

  if (layer === 'birdsmouth') {
    const rad = (clamp(d.angleDeg, 8, 52) * Math.PI) / 180;
    const plateX = 240;
    const plateY = 190;
    const plateW = 92;
    const plateH = 44;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const thick = 68;
    // Top edge passes above plate by HAP
    const hapPx = clamp(d.hap * 7, 34, 72);
    const pInner = [plateX, plateY];
    const pOuter = [plateX + plateW, plateY];
    const heelY = plateY - Math.tan(rad) * plateW;
    const upperX = plateX - 160 * cos;
    const upperY = heelY - 160 * sin;
    const tailX = pOuter[0] + 130 * cos;
    const tailY = plateY + 130 * sin;
    // Parallel top edge shifted upward by thick/cos
    const vOff = thick / cos;

    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Magnified birdsmouth seat and heel cut detail">
      <!-- Top Plate (2x wall) -->
      <rect class="bp-wall" x="${plateX}" y="${plateY}" width="${plateW}" height="${plateH}"/>
      <line class="bp-ext" x1="${plateX}" y1="${plateY}" x2="${plateX + plateW}" y2="${plateY + plateH}"/>
      <line class="bp-ext" x1="${plateX + plateW}" y1="${plateY}" x2="${plateX}" y2="${plateY + plateH}"/>
      <text class="bp-micro" x="${plateX + plateW / 2}" y="${plateY + plateH + 16}" text-anchor="middle">TOP PLATE (${formatDim(d.seat, sys)})</text>
      <!-- Rafter Body with Birdsmouth Cutout -->
      <polygon class="bp-fill-accent" points="${upperX.toFixed(1)},${(upperY - vOff).toFixed(1)} ${tailX.toFixed(1)},${(tailY - vOff).toFixed(1)} ${tailX.toFixed(1)},${tailY.toFixed(1)} ${pOuter[0]},${plateY} ${pInner[0]},${plateY} ${pInner[0]},${heelY.toFixed(1)} ${upperX.toFixed(1)},${upperY.toFixed(1)}"/>
      <!-- Highlighted Seat & Heel Saw Cuts -->
      <polyline class="bp-walk-line anim-draw" points="${pInner[0]},${heelY.toFixed(1)} ${pInner[0]},${plateY} ${pOuter[0]},${plateY}"/>
      ${dimLine(pInner[0] - 26, plateY - hapPx, pInner[0] - 26, plateY, `HAP ${formatDim(d.hap, sys)}`, -14, true)}
      <text class="bp-tag" x="${plateX + plateW / 2}" y="44" text-anchor="middle">BIRDSMOUTH SEAT ${formatDim(d.seat, sys)} · HEEL CUT ${formatDim(d.heelCut, sys)}</text>
      <text class="bp-meta" x="18" y="${H - 12}">RAFTER DEPTH ${formatDim(d.depth, sys)} · PLUMB CUT ANGLE ${(90 - d.angleDeg).toFixed(1)}° · SEAT ANGLE ${d.angleDeg.toFixed(1)}°</text>
    </svg>`;
  }

  // Full common rafter elevation
  const ridgeX = 110;
  const plateX = 420;
  const tailX = 486;
  const plateY = 232;
  const risePx = clamp((d.pitch / 12) * (plateX - ridgeX) * 0.55, 58, 162);
  const ridgeY = plateY - risePx;
  const slope = risePx / (plateX - ridgeX);
  const tailY = plateY + slope * (tailX - plateX);
  const th = 22;

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Common rafter elevation with ridge board, birdsmouth, and tail overhang">
    <!-- Ridge Board -->
    <rect class="bp-post-col" x="${ridgeX - 10}" y="${(ridgeY - th - 6).toFixed(1)}" width="10" height="52"/>
    <!-- Wall Top Plate -->
    <rect class="bp-wall" x="${plateX - 18}" y="${plateY}" width="26" height="44"/>
    <!-- Rafter Timber -->
    <polygon class="bp-fill-accent" points="${ridgeX},${(ridgeY - th).toFixed(1)} ${tailX},${(tailY - th).toFixed(1)} ${tailX},${tailY.toFixed(1)} ${plateX + 8},${plateY} ${plateX - 18},${plateY} ${plateX - 18},${(plateY - 8).toFixed(1)} ${ridgeX},${ridgeY.toFixed(1)}"/>
    <!-- Animated Chalk Line along Theoretical Line Length -->
    <line class="bp-walk-line anim-draw" x1="${ridgeX}" y1="${ridgeY.toFixed(1)}" x2="${tailX}" y2="${tailY.toFixed(1)}"/>
    <!-- Birdsmouth Loupe Ring with Living Target Pulse -->
    <circle class="bp-ripple" cx="${plateX - 6}" cy="${plateY - 2}" r="26"/>
    <circle class="bp-accent-dash" cx="${plateX - 6}" cy="${plateY - 2}" r="24"/>
    <text class="bp-micro" x="${plateX - 6}" y="${plateY - 32}" text-anchor="middle">BIRDSMOUTH</text>
    ${dimLine(ridgeX, plateY + 56, plateX, plateY + 56, `RUN ${formatDim(d.run, sys)}`, 14, false)}
    ${dimLine(plateX, plateY + 56, tailX, plateY + 56, `TAIL ${formatDim(d.overhang, sys)}`, 14, false)}
    ${dimLine(ridgeX - 36, ridgeY, ridgeX - 36, plateY, `RISE ${formatDim(d.rise, sys)}`, -16, true)}
    <text class="bp-tag" x="${((ridgeX + plateX) / 2 + 12).toFixed(1)}" y="${((ridgeY + plateY) / 2 - 28).toFixed(1)}" text-anchor="middle">TOTAL CUT ${formatDim(d.totalLength, sys)} (BUY ${d.chosenStockFt}′)</text>
    <text class="bp-meta" x="18" y="${H - 12}">${d.roof.toUpperCase()} ROOF · ${d.pitch.toFixed(1)}:12 PITCH · LINE ${formatDim(d.commonLength, sys)} + TAIL ${formatDim(d.tailLength, sys)}</text>
  </svg>`;
}

/**
 * 7. SQUARING: Land Surveyor Batter-Boards, Mason Strings & Animated Laser-Transit Diagonals.
 */
function renderSquaringBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;
  const sc = Math.min(340 / d.b, 175 / d.a);
  const rw = Math.max(130, d.b * sc);
  const rh = Math.max(95, d.a * sc);
  const x0 = (W - rw) / 2;
  const y0 = (H - rh) / 2 - 4;
  // Exaggerate shear slightly if out-of-square so builder sees rack direction
  const shear = d.measured != null ? clamp(d.diff * 4, -22, 22) : 0;

  const pTL = [x0 + shear, y0];
  const pTR = [x0 + rw + shear, y0];
  const pBR = [x0 + rw, y0 + rh];
  const pBL = [x0, y0 + rh];

  // Batter boards outside corners
  const batter = (cx, cy, sx, sy) =>
    `<path class="bp-batter" d="M ${(cx + sx * 14).toFixed(1)} ${(cy + sy * 22).toFixed(1)} L ${(cx + sx * 22).toFixed(1)} ${(cy + sy * 22).toFixed(1)} L ${(cx + sx * 22).toFixed(1)} ${(cy + sy * 14).toFixed(1)}"/>`;

  // 3-4-5 corner proof triangle
  const tW = Math.min(rw * 0.56, 130);
  const tH = Math.min(rh * 0.65, tW * 0.75);
  const proofSvg = `<polygon class="bp-proof-tri" points="${pBL[0]},${pBL[1]} ${(pBL[0] + tW).toFixed(1)},${pBL[1]} ${pBL[0]},${(pBL[1] - tH).toFixed(1)}"/>
    <text class="bp-micro" x="${(pBL[0] + tW * 0.42).toFixed(1)}" y="${(pBL[1] - tH * 0.25).toFixed(1)}">3-4-5</text>`;

  const diagStatus = d.measured == null
    ? `TARGET DIAGONAL ${formatDim(d.targetDiag, sys)}`
    : d.withinTol
      ? `SQUARE WITHIN TOLERANCE (Δ ${formatDim(d.absDiff, sys)})`
      : `OUT OF SQUARE BY ${formatDim(d.absDiff, sys)} — RACK CORNER ${formatDim(Math.abs(d.cornerShift), sys)}`;

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Foundation squaring batter boards and cross-diagonals">
    ${batter(x0, y0, -1, -1)}
    ${batter(x0 + rw, y0, 1, -1)}
    ${batter(x0 + rw, y0 + rh, 1, 1)}
    ${batter(x0, y0 + rh, -1, 1)}
    <!-- Mason String Extensions -->
    <line class="bp-ext" x1="${x0 - 24}" y1="${y0}" x2="${x0 + rw + 24}" y2="${y0}"/>
    <line class="bp-ext" x1="${x0 - 24}" y1="${y0 + rh}" x2="${x0 + rw + 24}" y2="${y0 + rh}"/>
    <line class="bp-ext" x1="${x0}" y1="${y0 - 24}" x2="${x0}" y2="${y0 + rh + 24}"/>
    <line class="bp-ext" x1="${x0 + rw}" y1="${y0 - 24}" x2="${x0 + rw}" y2="${y0 + rh + 24}"/>
    <!-- True Square Reference Outline -->
    <rect class="bp-accent-dash" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}"/>
    <!-- Actual Layout Quad -->
    <polygon class="bp-fill-soft" points="${pTL[0].toFixed(1)},${pTL[1]} ${pTR[0].toFixed(1)},${pTR[1]} ${pBR[0].toFixed(1)},${pBR[1]} ${pBL[0].toFixed(1)},${pBL[1]}"/>
    ${layer === 'proof' ? proofSvg : ''}
    <!-- Animated Cross-Diagonal Laser Beams -->
    <line class="bp-laser anim-draw" x1="${pBL[0].toFixed(1)}" y1="${pBL[1]}" x2="${pTR[0].toFixed(1)}" y2="${pTR[1]}"/>
    <line class="bp-laser-alt anim-draw" style="--d:0.2s" x1="${pTL[0].toFixed(1)}" y1="${pTL[1]}" x2="${pBR[0].toFixed(1)}" y2="${pBR[1]}"/>
    <!-- Continuous Laser Transit Target Reticle -->
    <circle class="bp-ripple" cx="${((pBL[0] + pTR[0]) / 2).toFixed(1)}" cy="${((pBL[1] + pTR[1]) / 2).toFixed(1)}" r="15"/>
    <circle class="bp-tracer" cx="${((pBL[0] + pTR[0]) / 2).toFixed(1)}" cy="${((pBL[1] + pTR[1]) / 2).toFixed(1)}" r="3.5"/>
    <circle class="bp-tracer-glow" r="6"><animateMotion dur="3.2s" repeatCount="indefinite" path="M ${pBL[0].toFixed(1)} ${pBL[1]} L ${pTR[0].toFixed(1)} ${pTR[1]}"/></circle>
    <!-- Right Angle Square Marker -->
    <polyline class="bp-rim" points="${pBL[0]},${pBL[1] - 16} ${pBL[0] + 16},${pBL[1] - 16} ${pBL[0] + 16},${pBL[1]}"/>
    <text class="bp-tag ${d.withinTol ? 'is-ok' : 'is-fail'}" x="${W / 2}" y="28" text-anchor="middle">${diagStatus}</text>
    ${dimLine(x0, y0 + rh + 32, x0 + rw, y0 + rh + 32, `SIDE B ${formatDim(d.b, sys)}`, 14, false)}
    ${dimLine(x0 + rw + 28, y0, x0 + rw + 28, y0 + rh, `SIDE A ${formatDim(d.a, sys)}`, 14, true)}
    <text class="bp-meta" x="18" y="${H - 12}">3-4-5 CHECK: ${formatDim(d.tri345.legA, sys)} × ${formatDim(d.tri345.legB, sys)} → ${formatDim(d.tri345.hyp, sys)} · TOLERANCE ±${formatDim(d.tol, sys)}</text>
  </svg>`;
}

/**
 * 8. FEET & INCHES: Calibrated 1/16" Graduated Brass Tape Measure with Sliding Vernier Cursor.
 */
function renderTapeBlueprint(d, sys, layer) {
  const W = 580;
  const H = 310;

  if (layer === 'stack' && d.operands.length > 0) {
    const maxVal = Math.max(Math.abs(d.result), ...d.operands.map((o) => Math.abs(o.value)), 1);
    const barW = 390;
    const rows = [...d.operands, { label: 'RESULT', value: d.result, isResult: true }];
    let bars = '';
    rows.forEach((row, idx) => {
      const y = 48 + idx * 38;
      const w = Math.max(6, (Math.abs(row.value) / maxVal) * barW);
      bars += `<text class="bp-lbl" x="72" y="${y + 16}" text-anchor="end">${row.label}</text>
        <rect class="${row.isResult ? 'bp-fill-accent' : 'bp-fill-soft'} anim-plank" style="--d:${(idx * 0.06).toFixed(2)}s" x="84" y="${y}" width="${w.toFixed(1)}" height="22"/>
        <text class="bp-lbl" x="${(84 + w + 8).toFixed(1)}" y="${y + 16}">${formatDim(row.value, sys)}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Stacked operand length bars">
      <text class="bp-tag" x="${W / 2}" y="28" text-anchor="middle">OPERAND PROPORTION COMPARISON</text>
      ${bars}
      <text class="bp-meta" x="18" y="${H - 12}">EXACT ${d.result.toFixed(4)}″ · METRIC ${(d.result * 25.4).toFixed(1)} mm</text>
    </svg>`;
  }

  // Magnified 2-inch section of a 1/16" architectural tape blade centered on fractional result
  const baseWhole = Math.floor(Math.abs(d.result));
  const frac = Math.abs(d.result) - baseWhole;
  const bladeX = 44;
  const bladeY = 98;
  const bladeW = W - 88;
  const bladeH = 114;
  const inchW = bladeW / 2;
  let ticks = '';
  for (let i = 0; i <= 32; i += 1) {
    const x = bladeX + (i / 32) * bladeW;
    let h = 16;
    if (i % 16 === 0) h = 52;
    else if (i % 8 === 0) h = 40;
    else if (i % 4 === 0) h = 30;
    else if (i % 2 === 0) h = 22;
    ticks += `<line class="${i % 16 === 0 ? 'bp-solid-bold' : 'bp-ext'}" x1="${x.toFixed(1)}" y1="${bladeY}" x2="${x.toFixed(1)}" y2="${bladeY + h}"/>`;
    if (i % 16 === 0) {
      ticks += `<text class="bp-tape-num" x="${x.toFixed(1)}" y="${bladeY + 72}" text-anchor="middle">${baseWhole + i / 16}″</text>`;
    } else if (i % 4 === 0) {
      const q = (i % 16) / 4;
      const lbl = q === 2 ? '½' : q === 1 ? '¼' : '¾';
      ticks += `<text class="bp-micro" x="${x.toFixed(1)}" y="${bladeY + 52}" text-anchor="middle">${lbl}</text>`;
    }
  }
  // Metric bottom edge ticks (50.8 mm across 2 inches)
  for (let mm = 0; mm <= 50; mm += 1) {
    const x = bladeX + (mm / 50.8) * bladeW;
    const h = mm % 10 === 0 ? 22 : mm % 5 === 0 ? 15 : 9;
    ticks += `<line class="bp-ext" x1="${x.toFixed(1)}" y1="${bladeY + bladeH}" x2="${x.toFixed(1)}" y2="${bladeY + bladeH - h}"/>`;
  }

  const cursorX = bladeX + frac * inchW;

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Graduated 1/16 inch tape blade showing exact fractional mark">
    <rect class="bp-tape-blade" x="${bladeX}" y="${bladeY}" width="${bladeW}" height="${bladeH}"/>
    ${ticks}
    <!-- Animated Sliding Brass Caliper Cursor -->
    <g class="anim-cursor" style="--tx:${(cursorX - bladeX).toFixed(1)}px" transform="translate(${cursorX.toFixed(1)}, 0)">
      <line class="bp-laser" x1="0" y1="${bladeY - 22}" x2="0" y2="${bladeY + bladeH + 20}"/>
      <polygon class="bp-cursor-head" points="-9,${bladeY - 24} 9,${bladeY - 24} 0,${bladeY - 8}"/>
      <rect class="bp-cursor-pill" x="-42" y="${bladeY - 52}" width="84" height="24" rx="2"/>
      <text class="bp-cursor-txt" x="0" y="${bladeY - 36}" text-anchor="middle">${formatFractionInches(d.result, d.denom)}</text>
    </g>
    <text class="bp-tag" x="20" y="28">MAGNIFIED TAPE BLADE · ${formatDim(d.result, 'imperial')} (${(d.result * 25.4).toFixed(1)} mm)</text>
    <text class="bp-meta" x="18" y="${H - 12}">TOP EDGE: 1/16″ GRADUATIONS · BOTTOM EDGE: 1 mm METRIC SCALE · SNAP 1/${d.denom}″</text>
  </svg>`;
}

/**
 * 9. CONCRETE: Brutalist 3D Isometric Formwork (Slab / Sonotube Column / Stairs)
 * with animated concrete pour fill & rebar grid overlay.
 */
function renderConcreteBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;

  if (d.form === 'column') {
    const rx = clamp(d.dims.diameter * 3.4, 34, 72);
    const ry = rx * 0.34;
    const colH = clamp(d.dims.height * 3.2, 110, 175);
    const cx = W / 2;
    const topY = 76;
    const botY = topY + colH;
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="3D cylindrical sonotube concrete footing pour">
      <defs><clipPath id="col-clip"><path d="M ${cx - rx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} L ${cx + rx} ${topY} Z"/></clipPath></defs>
      <!-- Formwork Tube Outline -->
      <path class="bp-fill-soft" d="M ${cx - rx} ${topY} L ${cx - rx} ${botY} A ${rx} ${ry} 0 0 0 ${cx + rx} ${botY} L ${cx + rx} ${topY} Z"/>
      <!-- Animated Rising Concrete Pour -->
      <rect class="bp-pour anim-pour" clip-path="url(#col-clip)" x="${cx - rx}" y="${topY}" width="${rx * 2}" height="${colH + ry}"/>
      <!-- Vertical Rebar Cage -->
      <line class="bp-rebar" x1="${cx - rx * 0.52}" y1="${topY - 14}" x2="${cx - rx * 0.52}" y2="${botY - 12}"/>
      <line class="bp-rebar" x1="${cx + rx * 0.52}" y1="${topY - 14}" x2="${cx + rx * 0.52}" y2="${botY - 12}"/>
      <ellipse class="bp-fill-accent" cx="${cx}" cy="${topY}" rx="${rx}" ry="${ry}"/>
      ${dimLine(cx - rx, topY - 26, cx + rx, topY - 26, `Ø ${formatDim(d.dims.diameter, sys)}`, -12, false)}
      ${dimLine(cx + rx + 26, topY, cx + rx + 26, botY, `HEIGHT ${formatDim(d.dims.height, sys)}`, 14, true)}
      <text class="bp-meta" x="18" y="${H - 12}">${d.count} COLUMN${d.count > 1 ? 'S' : ''} · ${d.cubicYards.toFixed(2)} YD³ (${Math.round(d.weightLbs).toLocaleString()} LB)</text>
    </svg>`;
  }

  if (d.form === 'steps') {
    const n = Math.min(d.dims.steps, 6);
    const ox = 110;
    const oy = 250;
    const sw = 44;
    const sh = 28;
    const dx = 120;
    const dy = -48;
    let front = `M ${ox} ${oy}`;
    for (let i = 0; i < n; i += 1) {
      front += ` L ${ox + i * sw} ${oy - (i + 1) * sh} L ${ox + (i + 1) * sw} ${oy - (i + 1) * sh}`;
    }
    const endX = ox + n * sw;
    const topY = oy - n * sh;
    front += ` L ${endX} ${oy} Z`;
    let risersTop = '';
    for (let i = 0; i < n; i += 1) {
      const x1 = ox + i * sw;
      const y1 = oy - (i + 1) * sh;
      risersTop += `<polygon class="bp-fill-accent" points="${x1},${y1} ${x1 + sw},${y1} ${x1 + sw + dx},${y1 + dy} ${x1 + dx},${y1 + dy}"/>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="3D stepped concrete stair pour formwork">
      <path class="bp-pour anim-pour" d="${front}"/>
      ${risersTop}
      <polygon class="bp-fill-soft" points="${endX},${topY} ${endX + dx},${topY + dy} ${endX + dx},${oy + dy} ${endX},${oy}"/>
      ${dimLine(ox, oy + 26, endX, oy + 26, `${d.dims.steps} STEPS · RUN ${formatDim(d.dims.steps * d.dims.run, sys)}`, 14, false)}
      <text class="bp-meta" x="18" y="${H - 12}">WIDTH ${formatDim(d.dims.stepWidth, sys)} · ${d.cubicYards.toFixed(2)} YD³ · ${Math.round(d.weightLbs).toLocaleString()} LB</text>
    </svg>`;
  }

  // Default: Isometric Concrete Slab with Rebar Grid & Rising Pour
  if (layer === 'section') {
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Concrete slab cross-section with rebar, vapor barrier, and gravel subbase">
      <rect class="bp-cad-earth" x="56" y="226" width="468" height="28"/>
      <rect class="bp-cad-gravel" x="68" y="184" width="444" height="42"/>
      <rect class="bp-rim" x="68" y="184" width="444" height="42" opacity="0.5"/>
      <text class="bp-micro" x="290" y="210" text-anchor="middle">COMPACTED GRAVEL SUBBASE (4″–6″)</text>
      <line class="bp-solid-bold" x1="66" y1="183" x2="514" y2="183"/>
      <rect class="bp-cad-concrete anim-pour" x="68" y="106" width="444" height="76"/>
      <line class="bp-rebar" x1="80" y1="144" x2="500" y2="144"/>
      ${[120, 190, 260, 330, 400, 470].map((rx) => `<circle class="bp-rebar-dot" cx="${rx}" cy="144" r="3.8"/>`).join('')}
      <rect class="bp-rim" x="68" y="106" width="444" height="76"/>
      ${cadCallout(260, 144, 290, 82, '#4 REBAR @ MID-DEPTH', 'start')}
      ${cadCallout(156, 183, 128, 250, '6-MIL VAPOR BARRIER', 'end')}
      ${dimLine(526, 106, 526, 182, `SLAB ${formatDim(d.dims.depth, sys)}`, 12, true)}
      <text class="bp-tag" x="290" y="54" text-anchor="middle">SECTION A-A · CONTROL JOINTS EVERY 8′–10′</text>
      <text class="bp-meta" x="20" y="${H - 17}">POUR VOLUME ${d.cubicYards.toFixed(2)} YD³ · ${d.totalCuFt.toFixed(1)} FT³ · APPROX ${Math.round(d.weightLbs).toLocaleString()} LB</text>
    </svg>`;
  }

  const x0 = 112;
  const y0 = 186;
  const wX = 230;
  const dX = 132;
  const dY = -68;
  const slabH = clamp(d.dims.depth * 8, 22, 62);
  let rebar = '';
  for (let i = 1; i < 6; i += 1) {
    const t = i / 6;
    rebar += `<line class="bp-rebar" x1="${(x0 + wX * t).toFixed(1)}" y1="${y0}" x2="${(x0 + wX * t + dX).toFixed(1)}" y2="${y0 + dY}"/>`;
    rebar += `<line class="bp-rebar" x1="${(x0 + dX * t).toFixed(1)}" y1="${(y0 + dY * t).toFixed(1)}" x2="${(x0 + wX + dX * t).toFixed(1)}" y2="${(y0 + dY * t).toFixed(1)}"/>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="3D isometric concrete slab formwork with rebar grid">
    <!-- Gravel Subbase Shadow Bed -->
    <polygon class="bp-cad-gravel" points="${x0 - 8},${y0 + slabH + 8} ${x0 + wX + 6},${y0 + slabH + 8} ${x0 + wX + dX + 8},${y0 + dY + slabH + 8} ${x0 + dX - 6},${y0 + dY + slabH + 8}" opacity="0.65"/>
    <!-- Top Slab Plane -->
    <polygon class="bp-fill-accent" points="${x0},${y0} ${x0 + wX},${y0} ${x0 + wX + dX},${y0 + dY} ${x0 + dX},${y0 + dY}"/>
    <g opacity="0.72">${rebar}</g>
    <!-- Front & Right Formwork Edges with Concrete Stipple -->
    <polygon class="bp-cad-concrete anim-pour" points="${x0},${y0} ${x0 + wX},${y0} ${x0 + wX},${y0 + slabH} ${x0},${y0 + slabH}"/>
    <polygon class="bp-fill-soft" points="${x0 + wX},${y0} ${x0 + wX + dX},${y0 + dY} ${x0 + wX + dX},${y0 + dY + slabH} ${x0 + wX},${y0 + slabH}"/>
    <polyline class="bp-rim" points="${x0},${y0 + slabH} ${x0},${y0} ${x0 + dX},${y0 + dY} ${x0 + wX + dX},${y0 + dY} ${x0 + wX + dX},${y0 + dY + slabH} ${x0 + wX},${y0 + slabH} ${x0},${y0 + slabH}"/>
    <line class="bp-rim" x1="${x0 + wX}" y1="${y0}" x2="${x0 + wX}" y2="${y0 + slabH}"/>
    ${cadCallout(x0 + wX * 0.45 + dX * 0.45, y0 + dY * 0.45, x0 + 68, 86, '#4 REBAR MAT', 'end')}
    ${dimLine(x0, y0 + slabH + 26, x0 + wX, y0 + slabH + 26, `LENGTH ${formatDim(d.dims.length, sys)}`, 14, false)}
    <line class="bp-dim" x1="${x0 + wX + 12}" y1="${y0 + slabH + 10}" x2="${x0 + wX + dX + 12}" y2="${y0 + dY + slabH + 10}"/>
    <text class="bp-lbl" x="${x0 + wX + dX / 2 + 24}" y="${y0 + slabH + dY / 2 + 24}">WIDTH ${formatDim(d.dims.width, sys)}</text>
    ${dimLine(x0 + wX + dX + 20, y0 + dY, x0 + wX + dX + 20, y0 + dY + slabH, `${formatDim(d.dims.depth, sys)}`, 10, true)}
    <text class="bp-tag" x="${x0 + wX / 2 + 48}" y="54" text-anchor="middle">${d.cubicYards.toFixed(2)} YD³ · ${d.bagComparison[2].bags} × 80 LB BAGS</text>
    <text class="bp-meta" x="20" y="${H - 17}">SLAB ${formatDim(d.dims.length, sys)} × ${formatDim(d.dims.width, sys)} × ${formatDim(d.dims.depth, sys)} · +${d.waste}% WASTE · ${Math.round(d.weightLbs).toLocaleString()} LB</text>
  </svg>`;
}

/**
 * 10. GRAVEL: Geotechnical Aggregate Cross-Section with Subgrade, Geotextile Fabric,
 * Compacted vs. Loose Depth Line & Animated Drainage Percolation Streamlines.
 */
function renderGravelBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;

  if (layer === 'plan') {
    const cx = W / 2;
    const cy = H / 2 - 4;
    const shapeSvg = d.shape === 'circle'
      ? `<circle class="bp-fill-accent" cx="${cx}" cy="${cy}" r="88"/>`
      : `<rect class="bp-fill-accent" x="${cx - 160}" y="${cy - 82}" width="320" height="164"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Gravel coverage plan">
      ${shapeSvg}
      <text class="bp-tag" x="${cx}" y="${cy + 4}" text-anchor="middle">${Math.round(d.areaSqFt)} FT² COVERAGE · ${d.tons.toFixed(2)} TONS</text>
      <text class="bp-meta" x="18" y="${H - 12}">COMPACTED DEPTH ${formatDim(d.depth, sys)} · LOOSE FILL ${formatDim(d.looseDepthIn, sys)} · ${d.looseYd3.toFixed(2)} YD³</text>
    </svg>`;
  }

  // Deterministic procedural crushed stone polygon pebbles
  let stones = '';
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 15; col += 1) {
      const sx = 76 + col * 29 + (row % 2) * 13;
      const sy = 104 + row * 21;
      const r = 6 + ((row * 7 + col * 5) % 5);
      stones += `<polygon class="bp-stone" points="${sx},${sy - r * 0.6} ${sx + r},${sy - r * 0.2} ${sx + r * 0.7},${sy + r * 0.7} ${sx - r * 0.6},${sy + r * 0.6} ${sx - r * 0.9},${sy}"/>`;
    }
  }

  // Animated rainwater percolation streamlines descending through gravel voids
  const streams = [140, 240, 340, 440]
    .map((sx, idx) => `<path class="bp-perc anim-flow" style="--d:${(idx * 0.22).toFixed(2)}s" d="M ${sx} 64 Q ${sx + 8} 102 ${sx - 6} 138 T ${sx + 4} 192"/>`)
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Geotechnical gravel subbase cross-section with compaction line and drainage percolation">
    <!-- Loose Uncompacted Fill Reference Line -->
    <line class="bp-accent-dash" x1="60" y1="76" x2="514" y2="76"/>
    <text class="bp-micro" x="62" y="68">LOOSE POUR HEIGHT ${formatDim(d.looseDepthIn, sys)} (+${d.compaction}% COMPACTION)</text>
    <!-- Compacted Crushed Stone Layer -->
    <rect class="bp-fill-accent" x="60" y="92" width="454" height="100"/>
    <g opacity="0.72">${stones}</g>
    <!-- Geotextile Separation Fabric -->
    <line class="bp-walk-line" x1="60" y1="194" x2="514" y2="194"/>
    <text class="bp-micro" x="62" y="210">GEOTEXTILE SEPARATION FABRIC</text>
    <!-- Native Compacted Subgrade Soil -->
    <rect class="bp-soil" x="60" y="218" width="454" height="44"/>
    <text class="bp-micro" x="287" y="244" text-anchor="middle">NATIVE COMPACTED SUBGRADE SOIL</text>
    ${streams}
    ${dimLine(528, 92, 528, 192, `${formatDim(d.depth, sys)}`, 10, true)}
    <text class="bp-meta" x="18" y="${H - 12}">${d.looseYd3.toFixed(2)} YD³ LOOSE · ${d.tons.toFixed(2)} TONS · ~${d.pickupLoads} PICKUP OR ${d.dumpLoads} DUMP LOAD${d.dumpLoads > 1 ? 'S' : ''}</text>
  </svg>`;
}

/**
 * 11. MULCH: Botanical Landscape Bed Plan + Soil Horizon & Root-Flare Clearance Collar.
 */
function renderMulchBlueprint(d, sys, layer) {
  const W = 580;
  const H = 330;

  if (layer === 'collar') {
    return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Tree root-flare mulch collar cross-section">
      <!-- Soil Base -->
      <rect class="bp-soil" x="48" y="220" width="484" height="46"/>
      <!-- Mulch Donut Ring (keeps bark away from trunk) -->
      <path class="bp-fill-accent anim-pour" d="M 56 220 Q 90 176 196 180 L 232 220 Z"/>
      <path class="bp-fill-accent anim-pour" d="M 524 220 Q 490 176 384 180 L 348 220 Z"/>
      <!-- Tree Trunk & Root Flare -->
      <path class="bp-trunk" d="M 262 66 L 266 192 Q 262 216 238 220 L 342 220 Q 318 216 314 192 L 318 66 Z"/>
      ${dimLine(238, 152, 342, 152, 'CLEAR ROOT FLARE (3″–6″ GAP)', -12, false)}
      ${dimLine(534, 180, 534, 220, `${formatDim(d.depth, sys)}`, 10, true)}
      <text class="bp-tag" x="290" y="42" text-anchor="middle">DONUT RING RULE — NEVER VOLCANO-MULCH AGAINST BARK</text>
      <text class="bp-meta" x="18" y="${H - 12}">DEPTH ${formatDim(d.depth, sys)} · ${d.cubicYards.toFixed(2)} YD³ BULK OR ${d.bags} BAGS (${d.bagSize} FT³)</text>
    </svg>`;
  }

  // Dual View: Bed Plan (left) + Soil Horizon Profile (right)
  let bedShape = '';
  if (d.shape === 'ring') {
    const rOut = 74;
    const rIn = clamp((d.innerDia / d.outerDia) * rOut, 16, 48);
    bedShape = `<circle class="bp-fill-accent" cx="152" cy="154" r="${rOut}"/>
      <circle class="bp-cutout" cx="152" cy="154" r="${rIn.toFixed(1)}"/>
      <text class="bp-micro" x="152" y="158" text-anchor="middle">TREE</text>`;
  } else if (d.shape === 'circle') {
    bedShape = `<circle class="bp-fill-accent" cx="152" cy="154" r="74"/>`;
  } else {
    bedShape = `<rect class="bp-fill-accent" x="62" y="96" width="180" height="116" rx="4"/>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" class="bp-svg" role="img" aria-label="Mulch planting bed plan and soil horizon depth profile">
    <text class="bp-tag" x="152" y="42" text-anchor="middle">BED GEOMETRY (${Math.round(d.areaSqFt)} FT²)</text>
    ${bedShape}
    <line class="bp-ext" x1="286" y1="36" x2="286" y2="274"/>
    <text class="bp-tag" x="424" y="42" text-anchor="middle">SOIL HORIZON PROFILE</text>
    <!-- Horizon Layers -->
    <rect class="bp-fill-accent anim-pour" x="316" y="88" width="204" height="58"/>
    <text class="bp-lbl" x="418" y="121" text-anchor="middle">SHREDDED BARK · ${formatDim(d.depth, sys)}</text>
    <rect class="bp-fill-soft" x="316" y="148" width="204" height="44"/>
    <text class="bp-micro" x="418" y="174" text-anchor="middle">ORGANIC LOAM TOPSOIL</text>
    <rect class="bp-soil" x="316" y="194" width="204" height="52"/>
    <text class="bp-micro" x="418" y="224" text-anchor="middle">MOISTURE RETENTION SUBSOIL</text>
    <!-- Animated Moisture Retention Vapor Wavelets -->
    <path class="bp-perc anim-flow" d="M 352 242 Q 346 218 354 196 T 350 156"/>
    <path class="bp-perc anim-flow" style="--d:0.45s" d="M 418 242 Q 424 218 414 196 T 420 156"/>
    <path class="bp-perc anim-flow" style="--d:0.9s" d="M 482 242 Q 476 218 486 196 T 480 156"/>
    ${dimLine(534, 88, 534, 146, `${formatDim(d.depth, sys)}`, 10, true)}
    <text class="bp-meta" x="18" y="${H - 12}">${d.cubicYards.toFixed(2)} YD³ (${d.cubicFeet.toFixed(1)} FT³) · ${d.bags} BAGS @ ${d.bagSize} FT³ · BULK $${Math.round(d.bulkCost)} VS BAGS $${Math.round(d.baggedCost)}</text>
  </svg>`;
}

const BLUEPRINT_STAMPS = {
  deck: 'DWG-01 · IRC R507.6',
  stair: 'DWG-02 · IRC R311.7',
  baluster: 'DWG-03 · IRC R312.1.3',
  'roof-pitch': 'DWG-04 · SEC(θ) SLOPE',
  'roof-area': 'DWG-05 · SHINGLE TAKEOFF',
  rafter: 'DWG-06 · BIRDSMOUTH HAP',
  squaring: 'DWG-07 · 3-4-5 PYTHAGOREAN',
  'feet-and-inches': 'DWG-08 · 1/16″ VERNIER',
  concrete: 'DWG-09 · ACI FORMWORK',
  gravel: 'DWG-10 · SUBBASE PROFILE',
  mulch: 'DWG-11 · SOIL HORIZON',
};

/**
 * Enhances any blueprint SVG with architectural ANSI CAD hatch patterns (wood, concrete,
 * gravel, earth, wall-hatch), double-line sheet border, corner registration ticks,
 * drafting scale graduations, multi-cell engineering title block, and live laser crosshair.
 */
function enhanceBlueprintSvg(svg, slug = '') {
  if (!svg || !svg.includes('</svg>')) return svg;
  const vbMatch = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  const W = vbMatch ? Number(vbMatch[1]) : 580;
  const H = vbMatch ? Number(vbMatch[2]) : 330;
  const m = 6;
  const t = 9;

  const sharedDefs = `<defs class="bp-shared-defs">
    <linearGradient id="bp-grad-accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="var(--at-accent)" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="var(--at-accent)" stop-opacity="0.06"/>
    </linearGradient>
    <linearGradient id="bp-grad-soft" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--at-panel)" stop-opacity="0.96"/>
      <stop offset="100%" stop-color="var(--at-bg)" stop-opacity="0.72"/>
    </linearGradient>
    <pattern id="bp-wall-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="7" class="bp-hatch-line"/>
    </pattern>
    <pattern id="cad-wood" width="24" height="8" patternUnits="userSpaceOnUse">
      <rect width="24" height="8" fill="var(--at-accent-soft)" opacity="0.45"/>
      <path d="M 0 2.5 Q 12 1.2 24 2.5 M 0 6 Q 12 7.2 24 6" fill="none" stroke="var(--at-accent)" stroke-width="0.55" opacity="0.28"/>
    </pattern>
    <pattern id="cad-concrete" width="18" height="18" patternUnits="userSpaceOnUse">
      <rect width="18" height="18" fill="var(--at-panel)" opacity="0.9"/>
      <polygon points="3,5 6,3 5,7" fill="var(--at-line-strong)" opacity="0.62"/>
      <polygon points="12,13 15,11 14,15" fill="var(--at-line-strong)" opacity="0.55"/>
      <circle cx="13" cy="5" r="0.9" fill="var(--at-muted)" opacity="0.6"/>
      <circle cx="5" cy="14" r="0.8" fill="var(--at-muted)" opacity="0.5"/>
      <circle cx="9" cy="9" r="0.65" fill="var(--at-muted)" opacity="0.45"/>
    </pattern>
    <pattern id="cad-gravel" width="14" height="12" patternUnits="userSpaceOnUse">
      <rect width="14" height="12" fill="var(--at-bg)" opacity="0.85"/>
      <polygon points="2,4 5,2 7,5 4,7" fill="none" stroke="var(--at-muted)" stroke-width="0.7" opacity="0.5"/>
      <polygon points="8,8 12,6 13,10 9,11" fill="none" stroke="var(--at-muted)" stroke-width="0.7" opacity="0.48"/>
      <circle cx="11" cy="3" r="0.85" fill="var(--at-muted)" opacity="0.45"/>
    </pattern>
    <pattern id="cad-earth" width="16" height="16" patternUnits="userSpaceOnUse">
      <rect width="16" height="16" fill="var(--at-panel)" opacity="0.55"/>
      <path d="M 0 8 L 8 0 M 4 8 L 8 4 M 8 8 L 16 16 M 8 12 L 12 16" stroke="var(--at-line-strong)" stroke-width="0.7" opacity="0.65"/>
    </pattern>
  </defs>`;

  // Subtle architectural drafting ruler ticks along top and left borders
  let scaleTicks = '';
  for (let x = 32; x <= W - 32; x += 24) {
    const len = x % 72 === 0 ? 5.5 : 3;
    scaleTicks += `<line x1="${x}" y1="${m}" x2="${x}" y2="${m + len}"/>`;
  }
  for (let y = 32; y <= H - 32; y += 24) {
    const len = y % 72 === 0 ? 5.5 : 3;
    scaleTicks += `<line x1="${m}" y1="${y}" x2="${m + len}" y2="${y}"/>`;
  }

  const sheetFrame = `<g class="bp-sheet-chrome" aria-hidden="true">
    <rect class="bp-sheet-border" x="${m}" y="${m}" width="${W - m * 2}" height="${H - m * 2}" rx="1.5"/>
    <g class="bp-reg-marks">
      <path d="M ${m} ${m + t} V ${m} H ${m + t}"/>
      <path d="M ${W - m - t} ${m} H ${W - m} V ${m + t}"/>
      <path d="M ${m} ${H - m - t} V ${H - m} H ${m + t}"/>
      <path d="M ${W - m - t} ${H - m} H ${W - m} V ${H - m - t}"/>
      <g class="bp-scale-ruler">${scaleTicks}</g>
    </g>
  </g>`;

  const stampLabel = BLUEPRINT_STAMPS[slug];
  const stamp = stampLabel
    ? `<g class="bp-stamp" aria-hidden="true">
        <rect x="${W - 154}" y="${H - 27}" width="144" height="17" rx="1"/>
        <line x1="${W - 154}" y1="${H - 27}" x2="${W - 10}" y2="${H - 27}" class="bp-stamp-top"/>
        <text x="${W - 82}" y="${H - 15.5}" text-anchor="middle">${stampLabel}</text>
      </g>`
    : '';

  const crosshair = `<g class="bp-xh" aria-hidden="true">
    <line class="bp-xh-x" x1="0" y1="0" x2="0" y2="${H}"/>
    <line class="bp-xh-y" x1="0" y1="0" x2="${W}" y2="0"/>
    <circle class="bp-xh-ring" cx="0" cy="0" r="8"/>
    <circle class="bp-xh-dot" cx="0" cy="0" r="2"/>
  </g>`;

  return svg
    .replace(/(<svg[^>]*>)/, `$1${sharedDefs}${sheetFrame}`)
    .replace(/<\/svg>\s*$/, `${stamp}${crosshair}</svg>`);
}

export function renderBlueprint(slug, analytics, system, layer) {
  let raw = '';
  switch (slug) {
    case 'deck': raw = renderDeckBlueprint(analytics, system, layer); break;
    case 'stair': raw = renderStairBlueprint(analytics, system, layer); break;
    case 'baluster': raw = renderBalusterBlueprint(analytics, system, layer); break;
    case 'roof-pitch': raw = renderPitchBlueprint(analytics, system, layer); break;
    case 'roof-area': raw = renderRoofAreaBlueprint(analytics, system, layer); break;
    case 'rafter': raw = renderRafterBlueprint(analytics, system, layer); break;
    case 'squaring': raw = renderSquaringBlueprint(analytics, system, layer); break;
    case 'feet-and-inches': raw = renderTapeBlueprint(analytics, system, layer); break;
    case 'concrete': raw = renderConcreteBlueprint(analytics, system, layer); break;
    case 'gravel': raw = renderGravelBlueprint(analytics, system, layer); break;
    case 'mulch': raw = renderMulchBlueprint(analytics, system, layer); break;
    default: return '';
  }
  return enhanceBlueprintSvg(raw, slug);
}

const COVER_META = {
  deck: { img: '/img/covers/deck.webp', alt: 'Western Red Cedar deck framing boards and brass carpenter square', spec: 'IRC R507.6 · 16″ OC' },
  stair: { img: '/img/covers/stair.webp', alt: 'Notched Douglas fir stair stringers and cedar treads with brass framing square', spec: 'IRC R311.7 · 2R + G' },
  baluster: { img: '/img/covers/baluster.webp', alt: 'Western Red Cedar guardrail with matte black steel balusters in evening light', spec: 'IRC R312.1.3 · 4″ MAX' },
  'roof-pitch': { img: '/img/covers/roof-pitch.webp', alt: 'Machined aluminum and brass speed square set against an angled Douglas fir roof rafter', spec: 'SEC(θ) · RISE : 12' },
  'roof-area': { img: '/img/covers/roof-area.webp', alt: 'Dark charcoal slate gable roof planes meeting at a copper ridge flashing', spec: '3 BUNDLES / 100 SQ FT' },
  rafter: { img: '/img/covers/rafter.webp', alt: 'Douglas fir common rafters meeting a structural ridge beam', spec: 'IRC R802.7.1 · HAP CUT' },
  squaring: { img: '/img/covers/squaring.webp', alt: 'Timber batter boards with taut mason strings crossing at 90 degrees over a brass plumb bob', spec: '3–4–5 · ±1/8″ DIAG' },
  'feet-and-inches': { img: '/img/covers/feet-and-inches.webp', alt: 'Architectural drafting bench with precision brass scale rules and timber framing tools', spec: '1/16″ VERNIER · MM' },
  concrete: { img: '/img/covers/concrete.webp', alt: 'Board-formed concrete slab formwork with steel rebar grid and masonry tools', spec: '0.60 FT³ / 80 LB BAG' },
  gravel: { img: '/img/covers/gravel.webp', alt: 'Compacted angular crushed basalt quarry gravel over woven geotextile fabric and timber edging', spec: '1.45 TON / YD³ · 4″ LIFT' },
  mulch: { img: null, alt: 'Architectural botanical soil-horizon and shredded hardwood bark mulch profile', spec: '13.5 BAGS / YD³ · 3″ LIFT' },
};

/**
 * Miniature vector CAD glyph overlaid cleanly over the cover scrim.
 */
export function renderMiniCadGlyph(slug) {
  const map = {
    deck: '<rect x="14" y="16" width="132" height="68" class="m-box"/><path d="M14 28h132M14 40h132M14 52h132M14 64h132M14 76h132" class="m-thin"/><path d="M36 16v68M66 16v68M96 16v68M126 16v68" class="m-dash"/><circle cx="36" cy="70" r="3" class="m-dot"/><circle cx="80" cy="70" r="3" class="m-dot"/><circle cx="126" cy="70" r="3" class="m-dot"/>',
    stair: '<path d="M18 82V66H40V50H62V34H84V18H134" class="m-accent"/><path d="M18 82H134M18 82L84 18" class="m-dash"/><path d="M40 82A22 22 0 0 0 34 66" class="m-thin"/>',
    baluster: '<line x1="14" y1="22" x2="146" y2="22" class="m-accent"/><line x1="14" y1="78" x2="146" y2="78" class="m-accent"/><path d="M30 22v56M52 22v56M74 22v56M96 22v56M118 22v56M138 22v56" class="m-box"/><circle cx="63" cy="50" r="9.5" class="m-sphere"/>',
    'roof-pitch': '<polygon points="22,80 138,80 138,24" class="m-fill"/><path d="M22 80L138 24" class="m-accent"/><path d="M58 80A36 36 0 0 0 54 64" class="m-thin"/><rect x="128" y="70" width="10" height="10" class="m-thin"/>',
    'roof-area': '<polygon points="24,68 80,26 136,68" class="m-fill"/><polygon points="80,26 136,68 148,54 92,12" class="m-box"/><path d="M90 34L138 58M99 44L142 62" class="m-thin"/>',
    rafter: '<rect x="18" y="18" width="8" height="32" class="m-dot"/><polygon points="26,22 142,68 142,78 112,66 112,72 26,34" class="m-fill"/><path d="M26 28L142 74" class="m-accent"/><circle cx="112" cy="68" r="11" class="m-dash"/>',
    squaring: '<rect x="26" y="18" width="108" height="64" class="m-box"/><line x1="26" y1="82" x2="134" y2="18" class="m-accent"/><line x1="26" y1="18" x2="134" y2="82" class="m-dash"/><polyline points="26,70 38,70 38,82" class="m-thin"/>',
    'feet-and-inches': '<rect x="12" y="34" width="136" height="34" class="m-fill"/><path d="M24 34v18M36 34v10M48 34v14M60 34v10M72 34v18M84 34v10M96 34v14M108 34v10M120 34v18M132 34v10" class="m-thin"/><line x1="96" y1="20" x2="96" y2="82" class="m-accent"/>',
    concrete: '<polygon points="24,52 96,52 134,28 62,28" class="m-fill"/><polygon points="24,52 96,52 96,78 24,78" class="m-box"/><polygon points="96,52 134,28 134,54 96,78" class="m-thin"/><path d="M44 52L82 28M68 52L106 28" class="m-dash"/>',
    gravel: '<rect x="14" y="28" width="132" height="34" class="m-fill"/><line x1="14" y1="64" x2="146" y2="64" class="m-accent"/><rect x="14" y="66" width="132" height="16" class="m-box"/><circle cx="38" cy="45" r="4" class="m-thin"/><circle cx="62" cy="40" r="3" class="m-thin"/><circle cx="88" cy="48" r="4.5" class="m-thin"/><circle cx="118" cy="43" r="3.5" class="m-thin"/>',
    mulch: '<circle cx="52" cy="50" r="30" class="m-fill"/><circle cx="52" cy="50" r="11" class="m-box"/><rect x="96" y="24" width="48" height="18" class="m-fill"/><rect x="96" y="44" width="48" height="16" class="m-box"/><rect x="96" y="62" width="48" height="18" class="m-thin"/>',
  };
  return `<svg viewBox="0 0 160 100" class="mini-bp" aria-hidden="true" focusable="false">${map[slug] || ''}</svg>`;
}

/**
 * Rich architectural cover plate for Home & Tools studio showcase cards.
 */
export function renderMiniBlueprint(slug) {
  const meta = COVER_META[slug];
  if (!meta) return renderMiniCadGlyph(slug);
  const media = meta.img
    ? `<img class="at-cover-img" src="${meta.img}" alt="${meta.alt}" width="768" height="432" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : `<svg class="at-cover-plate" viewBox="0 0 768 432" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${meta.alt}">
        <defs>
          <radialGradient id="ml-vig" cx="42%" cy="46%" r="68%"><stop offset="0%" stop-color="#1e2c22"/><stop offset="58%" stop-color="#131b16"/><stop offset="100%" stop-color="#0b100e"/></radialGradient>
          <radialGradient id="ml-bed" cx="38%" cy="48%" r="55%"><stop offset="0%" stop-color="#5a3c25" stop-opacity="0.72"/><stop offset="65%" stop-color="#3a2618" stop-opacity="0.62"/><stop offset="100%" stop-color="#221710" stop-opacity="0.45"/></radialGradient>
          <pattern id="ml-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#9ac4a0" stroke-opacity="0.065" stroke-width="1"/></pattern>
          <pattern id="ml-bark-hatch" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M3 7l6-2M14 5l5 3M7 16l6 2M17 15l4-3M2 21l5-1" stroke="#c89262" stroke-opacity="0.28" stroke-width="1.4" stroke-linecap="round"/>
            <circle cx="12" cy="11" r="1" fill="#8fa888" fill-opacity="0.24"/>
          </pattern>
        </defs>
        <rect width="768" height="432" fill="url(#ml-vig)"/>
        <rect width="768" height="432" fill="url(#ml-grid)"/>
        <g fill="none" stroke="#85ab8a" stroke-opacity="0.16" stroke-width="1">
          <path d="M-20 90 C160 55, 340 120, 520 75 C620 50, 710 68, 790 48"/>
          <path d="M-20 155 C140 125, 360 185, 550 132 C645 106, 715 122, 790 105"/>
          <path d="M-20 340 C190 310, 410 368, 610 318 C690 298, 740 312, 790 300"/>
        </g>
        <path d="M72 78 C210 42, 460 54, 620 128 C704 166, 712 292, 608 334 C462 392, 168 386, 86 306 C28 250, 12 114, 72 78 Z" fill="url(#ml-bed)" stroke="#c59469" stroke-opacity="0.55" stroke-width="1.8"/>
        <path d="M72 78 C210 42, 460 54, 620 128 C704 166, 712 292, 608 334 C462 392, 168 386, 86 306 C28 250, 12 114, 72 78 Z" fill="url(#ml-bark-hatch)"/>
        <path d="M90 96 C214 64, 446 74, 598 142 C672 175, 678 282, 586 318 C450 370, 182 364, 108 292 C58 242, 42 124, 90 96 Z" fill="none" stroke="#e0b58a" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="6 5"/>
        <g transform="translate(278 206)">
          <circle r="118" fill="none" stroke="#8fc99a" stroke-opacity="0.28" stroke-width="1.2" stroke-dasharray="5 5"/>
          <circle r="92" fill="none" stroke="#8fc99a" stroke-opacity="0.42" stroke-width="1.2"/>
          <circle r="54" fill="#17231a" fill-opacity="0.82" stroke="#8fc99a" stroke-opacity="0.72" stroke-width="1.5"/>
          <circle r="34" fill="#3a2517" stroke="#c89468" stroke-opacity="0.78" stroke-width="1.4"/>
          <circle r="22" fill="none" stroke="#e0b58a" stroke-opacity="0.4" stroke-width="1"/>
          <circle r="11" fill="none" stroke="#e0b58a" stroke-opacity="0.5" stroke-width="1"/>
          <circle r="3" fill="#e0b58a"/>
          <line x1="-132" y1="0" x2="132" y2="0" stroke="#c4e5ca" stroke-opacity="0.22" stroke-width="1"/>
          <line x1="0" y1="-132" x2="0" y2="132" stroke="#c4e5ca" stroke-opacity="0.22" stroke-width="1"/>
        </g>
        <g stroke="#d9f0df" stroke-opacity="0.72" fill="none" stroke-width="1.2">
          <line x1="332" y1="152" x2="412" y2="108"/><line x1="412" y1="108" x2="554" y2="108"/><circle cx="332" cy="152" r="2.8" fill="#82d697"/>
          <line x1="486" y1="224" x2="564" y2="188"/><line x1="564" y1="188" x2="692" y2="188"/><circle cx="486" cy="224" r="2.8" fill="#e0a972"/>
          <line x1="278" y1="324" x2="278" y2="366" stroke-opacity="0.45"/>
          <line x1="586" y1="206" x2="586" y2="270" stroke-opacity="0.45"/>
        </g>
        <g fill="#e4f3e8" font-family="IBM Plex Mono, monospace" font-size="11.5" letter-spacing="1.1" opacity="0.88">
          <text x="418" y="100">6″ ROOT-FLARE RING</text>
          <text x="570" y="180">3″ BARK LIFT</text>
          <text x="418" y="124" fill="#9bc7a4" font-size="10">PLAN SCALE 1:24 · BED ZONE A</text>
        </g>
      </svg>`;
  return `${media}<div class="at-cover-scrim" aria-hidden="true"></div><div class="at-cover-bar" aria-hidden="true"><span class="at-cover-spec">${meta.spec}</span>${renderMiniCadGlyph(slug)}</div>`;
}

/**
 * Bespoke animated trade drafting instrument vignette for each calculator hero banner.
 */
export function renderHeroMotif(slug) {
  const glyphs = {
    deck: `<g class="motif-orbit"><circle cx="90" cy="90" r="68" class="motif-dash"/><circle cx="90" cy="90" r="46" class="motif-fine"/></g>
      <path d="M40 54h100M40 72h100M40 90h100M40 108h100M40 126h100" class="motif-fine"/>
      <path d="M62 42v96M90 42v96M118 42v96" class="motif-accent anim-draw"/>
      <circle cx="62" cy="116" r="5" class="motif-dot"/><circle cx="90" cy="116" r="5" class="motif-dot"/><circle cx="118" cy="116" r="5" class="motif-dot"/>`,
    stair: `<g class="motif-orbit"><circle cx="90" cy="90" r="72" class="motif-dash"/></g>
      <path d="M36 134V112H58V90H80V68H102V46H142" class="motif-accent anim-draw"/>
      <line x1="36" y1="134" x2="102" y2="46" class="motif-fine"/>
      <circle cx="69" cy="90" r="4" class="motif-dot"/>`,
    baluster: `<line x1="28" y1="46" x2="152" y2="46" class="motif-accent"/><line x1="28" y1="134" x2="152" y2="134" class="motif-accent"/>
      <path d="M46 46v88M72 46v88M98 46v88M124 46v88" class="motif-fine"/>
      <g class="anim-sphere"><circle cx="85" cy="90" r="14" class="motif-accent"/><circle cx="85" cy="90" r="20" class="motif-dash"/></g>`,
    'roof-pitch': `<g class="motif-orbit"><circle cx="48" cy="132" r="76" class="motif-dash"/></g>
      <polygon points="48,132 146,132 146,56" class="motif-fill"/>
      <path d="M48 132L146 56" class="motif-accent anim-draw"/>
      <rect x="134" y="120" width="12" height="12" class="motif-fine"/>`,
    'roof-area': `<polygon points="34,116 90,52 146,116" class="motif-fill"/>
      <polygon points="90,52 146,116 164,92 108,28" class="motif-fine"/>
      <line x1="90" y1="52" x2="108" y2="28" class="motif-accent anim-draw"/>
      <path d="M104 68L152 106M116 84L158 100" class="motif-dash"/>`,
    rafter: `<g class="motif-orbit"><circle cx="116" cy="108" r="26" class="motif-dash"/></g>
      <path d="M36 52L152 116" class="motif-accent anim-draw"/>
      <path d="M36 66L116 110V122H132L152 132" class="motif-fine"/>
      <circle cx="116" cy="108" r="4.5" class="motif-dot"/>`,
    squaring: `<g class="motif-orbit"><circle cx="90" cy="90" r="68" class="motif-dash"/></g>
      <rect x="44" y="48" width="92" height="84" class="motif-fine"/>
      <line x1="44" y1="132" x2="136" y2="48" class="motif-accent anim-draw"/>
      <line x1="44" y1="48" x2="136" y2="132" class="motif-dash"/>
      <circle cx="90" cy="90" r="6" class="motif-dot"/>`,
    'feet-and-inches': `<rect x="24" y="68" width="132" height="44" class="motif-fill"/>
      <path d="M36 68v22M48 68v12M60 68v16M72 68v12M84 68v22M96 68v12M108 68v16M120 68v12M132 68v22M144 68v12" class="motif-fine"/>
      <line x1="108" y1="42" x2="108" y2="138" class="motif-accent anim-draw"/>
      <circle cx="108" cy="42" r="4.5" class="motif-dot"/>`,
    concrete: `<polygon points="44,94 106,94 140,68 78,68" class="motif-fill"/>
      <polygon points="44,94 106,94 106,132 44,132" class="motif-fine"/>
      <polygon points="106,94 140,68 140,106 106,132" class="motif-fine"/>
      <path d="M64 94L98 68M86 94L120 68" class="motif-accent anim-draw"/>`,
    gravel: `<rect x="30" y="64" width="120" height="48" class="motif-fill"/>
      <line x1="30" y1="116" x2="150" y2="116" class="motif-accent anim-draw"/>
      <g class="motif-orbit"><circle cx="62" cy="88" r="10" class="motif-fine"/><circle cx="94" cy="84" r="7" class="motif-fine"/><circle cx="122" cy="92" r="9" class="motif-fine"/></g>`,
    mulch: `<g class="motif-orbit"><circle cx="90" cy="90" r="66" class="motif-dash"/><circle cx="90" cy="90" r="44" class="motif-fill"/></g>
      <circle cx="90" cy="90" r="18" class="motif-accent"/>
      <path d="M90 28V44M90 136V152M28 90H44M136 90H152" class="motif-fine"/>`,
  };
  return `<svg viewBox="0 0 180 180" class="at-hero-motif" aria-hidden="true" focusable="false">${glyphs[slug] || glyphs.deck}</svg>`;
}
