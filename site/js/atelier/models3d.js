import * as THREE from 'three';
import { compute3DSpec } from './layout3d.js?v=20261216e';
import { make3DCalloutSprite } from './materials3d.js?v=20261216e';
import { formatDim } from './geometry.js?v=20261216e';

function makeBox(w, h, d, mat, { x = 0, y = 0, z = 0, edges = false, edgeMat = null } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (edges && edgeMat) {
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), edgeMat));
  }
  return mesh;
}

function makeLayer(name, explodeOffset) {
  const g = new THREE.Group();
  g.name = name;
  g.userData.explodeOffset = explodeOffset;
  return g;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Architectural 3D Dimension Line with extension witness lines, ticks, and floating badge.
 */
function add3DDimension(parent, pA, pB, label, mats, opts = {}) {
  const { accent = '#255299', isDark = false, extOffset = [0, 0, 0], labelOffset = [0, 0.24, 0], scale = 0.92 } = opts;
  const a = new THREE.Vector3(...pA);
  const b = new THREE.Vector3(...pB);
  const ext = new THREE.Vector3(...extOffset);
  const da = a.clone().add(ext);
  const db = b.clone().add(ext);

  const dir = db.clone().sub(da).normalize();
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const perp = new THREE.Vector3().crossVectors(dir, up).normalize().multiplyScalar(0.08);
  const tickDir = up.clone().multiplyScalar(0.08);

  const pts = [
    da, db,
    a, da.clone().addScaledVector(ext.lengthSq() > 0 ? ext.clone().normalize() : new THREE.Vector3(0, 0, 0), 0.08),
    b, db.clone().addScaledVector(ext.lengthSq() > 0 ? ext.clone().normalize() : new THREE.Vector3(0, 0, 0), 0.08),
    da.clone().sub(tickDir).sub(perp), da.clone().add(tickDir).add(perp),
    db.clone().sub(tickDir).sub(perp), db.clone().add(tickDir).add(perp),
  ];

  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const lines = new THREE.LineSegments(geo, mats.dimLine);
  lines.userData.isCallout = true;
  parent.add(lines);

  const mid = da.clone().add(db).multiplyScalar(0.5);
  const badge = make3DCalloutSprite(label, { accent, dark: isDark, scale });
  badge.position.set(mid.x + labelOffset[0], mid.y + labelOffset[1], mid.z + labelOffset[2]);
  parent.add(badge);
}

/**
 * Physical 3D stacked material pallet (concrete bags, shingle bundles, or mulch bags)
 * visually scaled to the exact calculated quantity answer.
 */
function addMaterialPallet(parent, { x, z, count, mat, mats, cols = 2, rows = 2, itemSize = [0.36, 0.11, 0.24] }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const palW = cols * (itemSize[0] + 0.04) + 0.12;
  const palD = rows * (itemSize[2] + 0.04) + 0.12;
  // Wooden shipping pallet base with runner stringers
  g.add(makeBox(palW, 0.04, palD, mats.framing, { x: 0, y: 0.09, z: 0, edges: true, edgeMat: mats.edgeLine }));
  [-palD * 0.35, 0, palD * 0.35].forEach((rz) => {
    g.add(makeBox(palW - 0.06, 0.07, 0.06, mats.darkWood, { x: 0, y: 0.035, z: rz }));
  });

  // Stacked packages proportional to calculated count (capped cleanly at 20 visible items)
  const vis = Math.min(20, Math.max(2, Math.round(count / 4) + 2));
  const perLayer = cols * rows;
  const bagGeo = new THREE.BoxGeometry(itemSize[0], itemSize[1], itemSize[2]);
  const bandGeo = new THREE.BoxGeometry(itemSize[0] + 0.006, itemSize[1] + 0.004, 0.032);
  for (let i = 0; i < vis; i++) {
    const layer = Math.floor(i / perLayer);
    const rem = i % perLayer;
    const c = rem % cols;
    const r = Math.floor(rem / cols);
    const bx = -(cols - 1) * 0.5 * (itemSize[0] + 0.035) + c * (itemSize[0] + 0.035);
    const bz = -(rows - 1) * 0.5 * (itemSize[2] + 0.035) + r * (itemSize[2] + 0.035);
    const by = 0.11 + itemSize[1] / 2 + layer * (itemSize[1] + 0.008);
    const bag = new THREE.Mesh(bagGeo, mat);
    bag.position.set(bx, by, bz);
    bag.rotation.y = (layer % 2 === 0 ? 0.02 : -0.02) * (c - 0.5);
    bag.add(new THREE.LineSegments(new THREE.EdgesGeometry(bagGeo, 24), mats.edgeLine));
    const band = new THREE.Mesh(bandGeo, mats.accent);
    band.position.set(0, 0, 0);
    bag.add(band);
    g.add(bag);
  }
  parent.add(g);
  return 0.12 + Math.ceil(vis / perLayer) * (itemSize[1] + 0.01);
}

/**
 * 1. DECK FRAMING: Architectural cutaway with tapered footings, galvanized standoff bases,
 *    doubled structural beams with carriage bolts, house wall + copper flashing + lagged ledger,
 *    Simpson joist hangers, solid mid-span blocking, chamfered cedar decking boards & stainless screws.
 */
function buildDeckModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { W, D, deckElevation, joistH, plankH, plankRows, joistCount, postCount, beamLines, dir, attached } = spec;

  const footingsLayer = makeLayer('footings', [0, -0.5, 0]);
  const postsBeamLayer = makeLayer('postsBeam', [0, 0.0, 0]);
  const joistsLayer = makeLayer('joists', [0, 0.72, 0]);
  const boardsLayer = makeLayer('boards', [0, 1.48, 0]);
  const calloutLayer = makeLayer('callouts', [0, 0.0, 0]);

  const beamH = joistH * 1.06;
  const postTopY = deckElevation - joistH - beamH;
  const pierH = 0.28;
  const postH = Math.max(0.26, postTopY - pierH);

  // Attached house wall cutaway with siding planks, flashing & lagged ledger board
  if (attached) {
    const wallH = deckElevation + 1.12;
    const wall = makeBox(W + 0.52, wallH, 0.24, mats.wallPlaster, {
      x: 0,
      y: wallH / 2,
      z: -D / 2 - 0.14,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const foundationStrip = makeBox(W + 0.56, 0.34, 0.28, mats.concrete, {
      x: 0,
      y: 0.17,
      z: -D / 2 - 0.14,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const ledger = makeBox(W, joistH, 0.085, mats.darkWood, {
      x: 0,
      y: deckElevation - joistH / 2,
      z: -D / 2 - 0.01,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const flashing = makeBox(W + 0.08, 0.032, 0.13, mats.copperFlashing, {
      x: 0,
      y: deckElevation + 0.012,
      z: -D / 2 - 0.005,
    });
    postsBeamLayer.add(wall, foundationStrip, ledger, flashing);

    // Subtle siding reveal battens on house wall
    for (let s = 0; s < 5; s++) {
      const sy = 0.55 + s * 0.28;
      if (sy < wallH - 0.1) {
        postsBeamLayer.add(makeBox(W + 0.53, 0.025, 0.02, mats.galvanized, {
          x: 0,
          y: sy,
          z: -D / 2 - 0.015,
        }));
      }
    }
  }

  // Tapered concrete footings, galvanized post standoff brackets, 6x6 posts & doubled beams
  const beamZs = beamLines >= 2 ? [-D * 0.34, D * 0.36] : [D * 0.36];
  const pierBaseGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.14, 18);
  const pierColGeo = new THREE.CylinderGeometry(0.15, 0.165, pierH, 18);
  const baseGeo = new THREE.BoxGeometry(0.17, 0.07, 0.17);
  const postGeo = new THREE.BoxGeometry(0.145, postH, 0.145);
  const boltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8);
  boltGeo.rotateX(Math.PI / 2);

  beamZs.forEach((bz) => {
    for (let i = 0; i < postCount; i++) {
      const t = postCount === 1 ? 0.5 : i / (postCount - 1);
      const px = -W * 0.43 + t * (W * 0.86);

      const pierBell = new THREE.Mesh(pierBaseGeo, mats.concrete);
      pierBell.position.set(px, 0.07, bz);
      const pierCol = new THREE.Mesh(pierColGeo, mats.concrete);
      pierCol.position.set(px, pierH / 2 + 0.04, bz);
      footingsLayer.add(pierBell, pierCol);

      const pBase = new THREE.Mesh(baseGeo, mats.galvanized);
      pBase.position.set(px, pierH + 0.055, bz);
      const post = new THREE.Mesh(postGeo, mats.darkWood);
      post.position.set(px, pierH + 0.04 + postH / 2, bz);
      post.add(new THREE.LineSegments(new THREE.EdgesGeometry(postGeo, 25), mats.edgeLine));
      // Post-to-beam steel saddle cap
      const saddle = makeBox(0.18, 0.09, 0.19, mats.galvanized, {
        x: px,
        y: deckElevation - joistH - beamH + 0.02,
        z: bz,
      });
      postsBeamLayer.add(pBase, post, saddle);
    }

    // Double-ply structural beam with galvanized carriage bolts
    const beamY = deckElevation - joistH - beamH / 2;
    const beam1 = makeBox(W * 0.99, beamH, 0.078, mats.darkWood, {
      x: 0,
      y: beamY,
      z: bz - 0.043,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const beam2 = makeBox(W * 0.99, beamH, 0.078, mats.darkWood, {
      x: 0,
      y: beamY,
      z: bz + 0.043,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    postsBeamLayer.add(beam1, beam2);
    for (let b = 0; b < 5; b++) {
      const bx = -W * 0.4 + (b / 4) * (W * 0.8);
      const bolt = new THREE.Mesh(boltGeo, mats.galvanized);
      bolt.position.set(bx, beamY, bz);
      postsBeamLayer.add(bolt);
    }
  });

  // Rim joists, spaced floor joists, Simpson joist hangers, hurricane ties & mid-span blocking
  const joistThick = 0.052;
  const frontRim = makeBox(W, joistH, joistThick, mats.framing, {
    x: 0,
    y: deckElevation - joistH / 2,
    z: D / 2 - joistThick / 2,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  const backRim = makeBox(W, joistH, joistThick, mats.framing, {
    x: 0,
    y: deckElevation - joistH / 2,
    z: -D / 2 + joistThick / 2,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  joistsLayer.add(frontRim, backRim);

  for (let i = 0; i < joistCount; i++) {
    const t = joistCount === 1 ? 0.5 : i / (joistCount - 1);
    const jx = -W / 2 + joistThick / 2 + t * (W - joistThick);
    const joist = makeBox(joistThick, joistH, D - joistThick * 2, mats.framing, {
      x: jx,
      y: deckElevation - joistH / 2,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    joistsLayer.add(joist);

    // Galvanized Simpson joist hangers at house ledger
    if (attached && i > 0 && i < joistCount - 1) {
      const hanger = makeBox(0.088, joistH * 0.78, 0.068, mats.galvanized, {
        x: jx,
        y: deckElevation - joistH * 0.58,
        z: -D / 2 + 0.072,
      });
      joistsLayer.add(hanger);
    }
    // Galvanized hurricane tie at main beam crossing
    const hTie = makeBox(0.082, 0.14, 0.085, mats.galvanized, {
      x: jx,
      y: deckElevation - joistH - 0.03,
      z: beamZs[beamZs.length - 1],
    });
    joistsLayer.add(hTie);

    // Solid mid-span staggered blocking between joists
    if (i < joistCount - 1) {
      const nextX = -W / 2 + joistThick / 2 + ((i + 1) / (joistCount - 1)) * (W - joistThick);
      const blkW = Math.max(0.04, nextX - jx - joistThick);
      const blk = makeBox(blkW, joistH * 0.92, joistThick, mats.framing, {
        x: (jx + nextX) / 2,
        y: deckElevation - joistH / 2,
        z: i % 2 === 0 ? -0.04 : 0.04,
      });
      joistsLayer.add(blk);
    }
  }

  // Cedar decking planks (InstancedMesh) with natural heartwood plank variation + stainless fastener dots
  const boardGap = 0.022;
  if (dir === 'along') {
    const boardD = Math.max(0.045, (D - boardGap * (plankRows - 1)) / plankRows);
    const boardGeo = new THREE.BoxGeometry(W + 0.06, plankH, boardD);
    const inst = new THREE.InstancedMesh(boardGeo, mats.cedar, plankRows);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const rand = seededRand(77);
    for (let r = 0; r < plankRows; r++) {
      const bz = -D / 2 + boardD / 2 + r * (boardD + boardGap);
      dummy.position.set(0, deckElevation + plankH / 2 + 0.008, bz);
      dummy.updateMatrix();
      inst.setMatrixAt(r, dummy.matrix);
      const v = 0.86 + rand() * 0.22;
      col.setRGB(v, v * 0.96, v * 0.92);
      inst.setColorAt(r, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    boardsLayer.add(inst);
  } else {
    const cols = Math.min(34, Math.max(10, Math.round(plankRows * (W / D))));
    const boardW = Math.max(0.045, (W - boardGap * (cols - 1)) / cols);
    const boardGeo = new THREE.BoxGeometry(boardW, plankH, D + 0.06);
    const inst = new THREE.InstancedMesh(boardGeo, mats.cedar, cols);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const rand = seededRand(88);
    for (let c = 0; c < cols; c++) {
      const bx = -W / 2 + boardW / 2 + c * (boardW + boardGap);
      dummy.position.set(bx, deckElevation + plankH / 2 + 0.008, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(c, dummy.matrix);
      const v = 0.86 + rand() * 0.22;
      col.setRGB(v, v * 0.96, v * 0.92);
      inst.setColorAt(c, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    boardsLayer.add(inst);
  }

  // Crisp fascia picture-frame trim around front edge
  boardsLayer.add(makeBox(W + 0.09, joistH * 0.42, 0.032, mats.darkWood, {
    x: 0,
    y: deckElevation - joistH * 0.14,
    z: D / 2 + 0.018,
  }));

  // Architectural 3D dimension lines & live calculated-answer 3D plaque
  const lenLbl = formatDim(analytics.length || 192, ctx.system);
  const widLbl = formatDim(analytics.width || 144, ctx.system);
  const areaSqFt = Math.round(((analytics.length || 192) * (analytics.width || 144)) / 144);
  const joistCode = (analytics.selectedJoist || '2x10').replace('x', '×');
  const totalPosts = (analytics.beamLines || beamLines) * (analytics.postsPerLine || postCount);
  const oc = analytics.spacing || 16;

  add3DDimension(calloutLayer, [-W / 2, 0.04, D / 2], [W / 2, 0.04, D / 2], `${lenLbl} LENGTH`, mats, {
    ...ctx,
    extOffset: [0, 0, 0.42],
    labelOffset: [0, 0.16, 0.12],
  });
  add3DDimension(calloutLayer, [W / 2, 0.04, -D / 2], [W / 2, 0.04, D / 2], `${widLbl} WIDTH`, mats, {
    ...ctx,
    extOffset: [0.42, 0, 0],
    labelOffset: [0.24, 0.18, 0],
  });

  const answerTag = make3DCalloutSprite(
    `${analytics.rows || plankRows} ROWS · ${analytics.joistLines || joistCount} JOISTS (${joistCode})`,
    {
      subtext: `${areaSqFt} FT² · ${oc}″ OC · ${analytics.beamLines || beamLines} BEAM · ${totalPosts} PIERS`,
      accent: ctx.accent,
      dark: ctx.isDark,
      scale: 0.96,
    },
  );
  answerTag.position.set(0, deckElevation + 0.85, -D * 0.08);
  boardsLayer.add(answerTag);

  root.add(footingsLayer, postsBeamLayer, joistsLayer, boardsLayer, calloutLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Decking', value: `${analytics.rows || plankRows} rows (${areaSqFt} ft²)` },
      { label: 'Framing', value: `${analytics.joistLines || joistCount} × ${joistCode} @ ${oc}″ OC` },
      { label: 'Support', value: `${analytics.beamLines || beamLines} beam · ${totalPosts} posts & piers` },
    ],
  };
}

/**
 * 2. STAIR STRINGERS: True sawtooth ExtrudeGeometry 2x12 carriages, rounded bullnose treads,
 *    upper deck ledger header with galvanized hangers, concrete landing pad with expansion seam,
 *    architectural back guardrail with balusters, and live Rise/Run 3D dimension callouts.
 */
function buildStairModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { risers, treads, stepH, stepD, stairW, totalRise, totalRun, stringerCount } = spec;

  const padLayer = makeLayer('pad', [0, -0.32, 0]);
  const stringerLayer = makeLayer('stringers', [0, 0.0, 0]);
  const treadLayer = makeLayer('treads', [0, 0.75, 0.22]);
  const railLayer = makeLayer('handrail', [0, 1.18, -0.35]);
  const calloutLayer = makeLayer('callouts', [0, 0, 0]);

  const startX = -totalRun / 2 - 0.22;
  const endX = startX + totalRun;

  // Lower concrete landing pad with expansion joint seam
  const padW = 1.45;
  const pad = makeBox(padW, 0.14, stairW + 0.65, mats.concrete, {
    x: endX + padW / 2 - 0.12,
    y: 0.07,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  const kickerCleat = makeBox(0.11, 0.08, stairW, mats.darkWood, {
    x: endX - 0.18,
    y: 0.18,
    z: 0,
  });
  padLayer.add(pad, kickerCleat);

  // Upper deck landing cutaway + posts with galvanized bases
  const upperDeck = makeBox(1.12, 0.24, stairW + 0.56, mats.darkWood, {
    x: startX - 0.56,
    y: totalRise - 0.12,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  const upperDeckTop = makeBox(1.14, 0.055, stairW + 0.58, mats.cedar, {
    x: startX - 0.56,
    y: totalRise + 0.028,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  const postH = Math.max(0.2, totalRise - 0.24);
  [-stairW / 2 - 0.12, stairW / 2 + 0.12].forEach((pz) => {
    padLayer.add(
      makeBox(0.14, postH, 0.14, mats.darkWood, {
        x: startX - 0.92,
        y: postH / 2,
        z: pz,
        edges: true,
        edgeMat: mats.edgeLine,
      }),
      makeBox(0.18, 0.07, 0.18, mats.galvanized, { x: startX - 0.92, y: 0.035, z: pz }),
    );
  });
  padLayer.add(upperDeck, upperDeckTop);

  // True sawtooth 2x12 notched stringer geometry
  const throat = Math.min(0.42, Math.max(0.24, stepH * 0.95));
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0, totalRise);
  for (let i = 0; i < treads; i++) {
    const xCur = i * stepD;
    const yCur = totalRise - (i + 1) * stepH;
    shape.lineTo(xCur, yCur);
    shape.lineTo(xCur + stepD, yCur);
  }
  shape.lineTo(totalRun, 0);
  const heelX = Math.max(0.12, totalRun - throat * 1.42);
  shape.lineTo(heelX, 0);
  shape.lineTo(0, Math.max(0.1, totalRise - throat * 1.42));
  shape.closePath();

  const stringerGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });

  for (let s = 0; s < stringerCount; s++) {
    const t = stringerCount === 1 ? 0.5 : s / (stringerCount - 1);
    const sz = -stairW / 2 + 0.06 + t * (stairW - 0.12) - 0.0375;
    const mesh = new THREE.Mesh(stringerGeo, mats.framing);
    mesh.position.set(startX, 0, sz);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(stringerGeo, 24), mats.edgeLine));
    stringerLayer.add(mesh);

    // Top galvanized stair stringer hanger at deck rim
    stringerLayer.add(makeBox(0.08, 0.24, 0.11, mats.galvanized, {
      x: startX + 0.02,
      y: totalRise - 0.14,
      z: sz + 0.0375,
    }));
  }

  // Bullnose cedar treads + solid vertical riser boards
  const treadThick = 0.058;
  const nosing = 0.048;
  const noseCylGeo = new THREE.CylinderGeometry(treadThick / 2, treadThick / 2, stairW + 0.08, 12);
  noseCylGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < treads; i++) {
    const xLeft = startX + i * stepD;
    const yTop = totalRise - (i + 1) * stepH;
    const tread = makeBox(stepD + nosing, treadThick, stairW + 0.08, mats.cedar, {
      x: xLeft + stepD / 2 + nosing / 2,
      y: yTop + treadThick / 2,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const nose = new THREE.Mesh(noseCylGeo, mats.cedar);
    nose.position.set(xLeft + stepD + nosing, yTop + treadThick / 2, 0);
    const riserBoard = makeBox(0.032, stepH - treadThick, stairW, mats.framing, {
      x: xLeft + 0.016,
      y: yTop + stepH / 2,
      z: 0,
    });
    treadLayer.add(tread, nose, riserBoard);
  }
  treadLayer.add(makeBox(0.032, stepH, stairW, mats.framing, {
    x: startX + totalRun - 0.016,
    y: stepH / 2,
    z: 0,
  }));

  // Complete architectural back guardrail (newel posts + pyramidal caps + molded top/bottom rails + iron balusters)
  const railZ = -stairW / 2 - 0.06;
  const railH = 1.05;
  const addNewel = (nx, baseY) => {
    const post = makeBox(0.115, railH + 0.2, 0.115, mats.darkWood, {
      x: nx,
      y: baseY + railH / 2 + 0.02,
      z: railZ,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.08, 4), mats.darkWood);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(nx, baseY + railH + 0.16, railZ);
    railLayer.add(post, cap);
  };
  addNewel(startX - 0.06, totalRise - 0.04);
  addNewel(endX + 0.04, 0.1);

  const pTop = new THREE.Vector3(startX - 0.06, totalRise + railH - 0.02, railZ);
  const pBot = new THREE.Vector3(endX + 0.04, railH + 0.1, railZ);
  const pSubTop = new THREE.Vector3(startX - 0.06, totalRise + 0.18, railZ);
  const pSubBot = new THREE.Vector3(endX + 0.04, 0.28, railZ);

  railLayer.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(pTop, pBot), 8, 0.04, 10, false), mats.anodizedDark),
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(pSubTop, pSubBot), 8, 0.022, 8, false), mats.anodizedDark),
  );

  // Evenly spaced vertical iron guardrail spindles along the rake
  const balN = Math.max(5, treads * 2);
  const balGeo = new THREE.BoxGeometry(0.026, railH - 0.2, 0.026);
  const balInst = new THREE.InstancedMesh(balGeo, mats.anodizedDark, balN);
  const dummy = new THREE.Object3D();
  for (let b = 0; b < balN; b++) {
    const t = (b + 0.5) / balN;
    const bx = THREE.MathUtils.lerp(pTop.x, pBot.x, t);
    const by = THREE.MathUtils.lerp(pTop.y + pSubTop.y, pBot.y + pSubBot.y, t) * 0.5;
    dummy.position.set(bx, by, railZ);
    dummy.updateMatrix();
    balInst.setMatrixAt(b, dummy.matrix);
  }
  balInst.instanceMatrix.needsUpdate = true;
  balInst.computeBoundingSphere();
  railLayer.add(balInst);

  // Highlighted 3D calculated stringer hypotenuse pitch line directly along front carriage
  const pStrTop = new THREE.Vector3(startX, totalRise, stairW / 2 + 0.06);
  const pStrBot = new THREE.Vector3(endX, 0.08, stairW / 2 + 0.06);
  const pitchRod = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.LineCurve3(pStrTop, pStrBot), 4, 0.022, 8, false),
    mats.accent,
  );
  pitchRod.userData.noWireframe = true;
  stringerLayer.add(pitchRod);

  // Architectural 3D Dimension Callouts & 2-Line Calculated Answer Plaque
  const riseLbl = `${formatDim(analytics.totalRise || 36, ctx.system)} RISE`;
  const runLbl = `${formatDim(analytics.totalRun || 40, ctx.system)} RUN`;
  const strLenLbl = formatDim(analytics.stringerLength || 54, ctx.system);
  const riserDim = formatDim(analytics.riser || 7.5, ctx.system);
  const treadDim = formatDim(analytics.tread || 10, ctx.system);

  add3DDimension(calloutLayer, [startX, 0.04, stairW / 2], [endX, 0.04, stairW / 2], runLbl, mats, {
    ...ctx,
    extOffset: [0, 0, 0.42],
    labelOffset: [0, 0.16, 0.1],
  });
  add3DDimension(calloutLayer, [startX - 1.12, 0.04, stairW / 2], [startX - 1.12, totalRise, stairW / 2], riseLbl, mats, {
    ...ctx,
    extOffset: [-0.32, 0, 0],
    labelOffset: [-0.42, 0, 0],
  });

  const answerTag = make3DCalloutSprite(`STRINGER ${strLenLbl}`, {
    subtext: `${risers}R @ ${riserDim} · ${treads}T @ ${treadDim} · ${(analytics.angleDeg || 36.9).toFixed(1)}°`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.94,
  });
  answerTag.position.set((startX + endX) / 2 + 0.15, totalRise + railH + 0.56, 0.1);
  calloutLayer.add(answerTag);

  root.add(padLayer, stringerLayer, treadLayer, railLayer, calloutLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Stringer', value: `${strLenLbl} (${stringerCount} carriages)` },
      { label: 'Steps', value: `${risers}R @ ${riserDim} · ${treads}T @ ${treadDim}` },
      { label: 'Slope', value: `${(analytics.angleDeg || 36.9).toFixed(1)}° · 2R+G = ${(analytics.blondelIn || 25).toFixed(1)}″` },
    ],
  };
}

/**
 * 3. BALUSTER GUARDRAIL: Deck rim cutaway, 4x4 newel posts with decorative caps & galvanized collars,
 *    molded drink-cap rail, shoe rail, architectural spindles with mounting shoes, calibrated 4" IRC sphere gauge.
 */
function buildBalusterModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { railSpan, railH, postSize, balusterCount, balW, sphereRadius, codePass } = spec;

  const rimLayer = makeLayer('rim', [0, -0.4, 0]);
  const postsLayer = makeLayer('posts', [0, 0.0, 0]);
  const spindlesLayer = makeLayer('spindles', [0, 0.58, 0]);
  const sphereLayer = makeLayer('sphereGauge', [0, 0.58, 0.78]);
  const calloutLayer = makeLayer('callouts', [0, 0, 0]);

  const deckTop = 0.34;
  rimLayer.add(
    makeBox(railSpan + postSize * 2 + 0.85, deckTop * 0.76, 0.92, mats.framing, {
      x: 0,
      y: deckTop * 0.38,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
    makeBox(railSpan + postSize * 2 + 0.9, deckTop * 0.24, 0.98, mats.cedar, {
      x: 0,
      y: deckTop * 0.88,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
  );

  [-railSpan / 2 - postSize / 2, railSpan / 2 + postSize / 2].forEach((px) => {
    const collar = makeBox(postSize + 0.07, 0.09, postSize + 0.07, mats.galvanized, {
      x: px,
      y: deckTop + 0.045,
      z: 0,
    });
    const post = makeBox(postSize, railH + 0.14, postSize, mats.darkWood, {
      x: px,
      y: deckTop + (railH + 0.14) / 2,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    const capBase = makeBox(postSize + 0.09, 0.048, postSize + 0.09, mats.darkWood, {
      x: px,
      y: deckTop + railH + 0.16,
      z: 0,
    });
    const capPyr = new THREE.Mesh(new THREE.ConeGeometry(postSize * 0.74, 0.12, 4), mats.darkWood);
    capPyr.rotation.y = Math.PI / 4;
    capPyr.position.set(px, deckTop + railH + 0.24, 0);
    postsLayer.add(collar, post, capBase, capPyr);
  });

  const shoeY = deckTop + 0.2;
  const topY = deckTop + railH - 0.12;
  spindlesLayer.add(
    makeBox(railSpan, 0.09, 0.14, mats.cedar, { x: 0, y: shoeY, z: 0, edges: true, edgeMat: mats.edgeLine }),
    makeBox(railSpan, 0.1, 0.18, mats.cedar, { x: 0, y: topY, z: 0, edges: true, edgeMat: mats.edgeLine }),
    makeBox(railSpan + 0.08, 0.06, 0.26, mats.darkWood, {
      x: 0,
      y: topY + 0.08,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
  );

  // Matte architectural iron balusters + shoe brackets
  const balH = topY - shoeY - 0.08;
  const balGeo = new THREE.BoxGeometry(balW, balH, balW);
  const inst = new THREE.InstancedMesh(balGeo, mats.anodizedDark, balusterCount);
  const dummy = new THREE.Object3D();
  const step = railSpan / (balusterCount + 1);
  for (let i = 0; i < balusterCount; i++) {
    const bx = -railSpan / 2 + step * (i + 1);
    dummy.position.set(bx, shoeY + 0.04 + balH / 2, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  spindlesLayer.add(inst);

  // Calibrated 4-inch IRC Inspection Sphere + machined brass ring
  const midIdx = Math.floor(balusterCount / 2);
  const gapCenterX = -railSpan / 2 + step * (midIdx + 0.5);
  const sphereMat = codePass ? mats.okGlow : mats.failGlow;
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(sphereRadius, 24, 20), sphereMat);
  sphere.position.set(gapCenterX, shoeY + balH * 0.52, codePass ? 0.2 : 0.0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(sphereRadius + 0.025, 0.016, 10, 28), mats.brass);
  ring.position.copy(sphere.position);
  const gapLbl = formatDim(analytics.gap || 3.7, ctx.system);
  const sphereTag = make3DCalloutSprite(`${balusterCount} BALUSTERS · ${gapLbl} GAP`, {
    subtext: `${codePass ? 'IRC 4″ SPHERE PASS' : 'FAILS 4″ SPHERE LIMIT'} · OC ${formatDim(analytics.oc || 5.2, ctx.system)}`,
    accent: codePass ? '#1b6e44' : '#b4362c',
    dark: ctx.isDark,
    scale: 0.94,
  });
  sphereTag.position.set(0, deckTop + railH + 0.68, 0.15);
  sphereLayer.add(sphere, ring, sphereTag);

  add3DDimension(calloutLayer, [-railSpan / 2, 0.04, 0.48], [railSpan / 2, 0.04, 0.48], `${formatDim(analytics.clearOpening || 72, ctx.system)} CLEAR`, mats, {
    ...ctx,
    extOffset: [0, 0, 0.36],
    labelOffset: [0, 0.16, 0.1],
  });

  root.add(rimLayer, postsLayer, spindlesLayer, sphereLayer, calloutLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Spindles', value: `${balusterCount} balusters` },
      { label: 'Clear gap', value: `${gapLbl} (${codePass ? 'IRC Pass' : 'Exceeds Max'})` },
      { label: 'Layout OC', value: formatDim(analytics.oc || 5.2, ctx.system) },
    ],
  };
}

/**
 * 4. ROOF PITCH: Framed gable truss bays with steel gusset plates, ridge beam, collar tie,
 *    and machined brushed-brass Speed Square resting against the front rafter slope.
 */
function buildRoofPitchModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { angleRad, halfSpan, rise, rafterLen, depth, pitch } = spec;

  const wallsLayer = makeLayer('walls', [0, -0.4, 0]);
  const raftersLayer = makeLayer('rafters', [0, 0.32, 0]);
  const ridgeLayer = makeLayer('ridge', [0, 0.95, 0]);
  const squareLayer = makeLayer('speedSquare', [0, 0.85, 0.68]);

  const wallH = 0.88;
  [-halfSpan, halfSpan].forEach((wx) => {
    wallsLayer.add(
      makeBox(0.26, 0.12, depth, mats.darkWood, { x: wx, y: wallH, z: 0, edges: true, edgeMat: mats.edgeLine }),
      makeBox(0.24, wallH - 0.06, depth, mats.wallPlaster, {
        x: wx,
        y: (wallH - 0.06) / 2,
        z: 0,
        edges: true,
        edgeMat: mats.edgeLine,
      }),
    );
  });
  for (let i = 0; i < 4; i++) {
    const z = -depth / 2 + 0.16 + (i / 3) * (depth - 0.32);
    wallsLayer.add(makeBox(halfSpan * 2 + 0.26, 0.15, 0.068, mats.framing, {
      x: 0,
      y: wallH + 0.135,
      z,
      edges: true,
      edgeMat: mats.edgeLine,
    }));
  }

  const plateTop = wallH + 0.08;
  const fullLen = rafterLen + 0.48;
  for (let i = 0; i < 4; i++) {
    const z = -depth / 2 + 0.16 + (i / 3) * (depth - 0.32);
    const leftR = makeBox(fullLen, 0.17, 0.068, mats.framing, { edges: true, edgeMat: mats.edgeLine });
    leftR.position.set(-halfSpan / 2 - 0.08, plateTop + rise / 2 + 0.06, z);
    leftR.rotation.z = angleRad;
    const rightR = makeBox(fullLen, 0.17, 0.068, mats.framing, { edges: true, edgeMat: mats.edgeLine });
    rightR.position.set(halfSpan / 2 + 0.08, plateTop + rise / 2 + 0.06, z);
    rightR.rotation.z = -angleRad;
    raftersLayer.add(leftR, rightR);
  }

  // Ridge beam + collar tie + steel gusset connector plate
  const ridgeY = plateTop + rise + 0.06;
  const ridge = makeBox(0.085, 0.3, depth + 0.24, mats.darkWood, {
    x: 0,
    y: ridgeY,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  const gusset = makeBox(0.42, 0.22, 0.025, mats.galvanized, {
    x: 0,
    y: ridgeY - 0.04,
    z: depth / 2 - 0.11,
  });
  const collarY = plateTop + rise * 0.56;
  const collar = makeBox(halfSpan * 0.94, 0.14, 0.068, mats.cedar, {
    x: 0,
    y: collarY,
    z: depth / 2 - 0.16,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  ridgeLayer.add(ridge, gusset, collar);

  // Machined 3D Brass Speed Square
  const sqSize = 1.15;
  const sqShape = new THREE.Shape();
  sqShape.moveTo(0, 0);
  sqShape.lineTo(sqSize, 0);
  sqShape.lineTo(0, sqSize);
  sqShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(0.24, 0.22);
  hole.lineTo(0.68, 0.22);
  hole.lineTo(0.24, 0.66);
  hole.closePath();
  sqShape.holes.push(hole);

  const sqGeo = new THREE.ExtrudeGeometry(sqShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  const sqMesh = new THREE.Mesh(sqGeo, mats.brass);
  sqMesh.position.set(-halfSpan * 0.68, plateTop + rise * 0.36, depth / 2 + 0.05);
  sqMesh.add(makeBox(sqSize + 0.07, 0.048, 0.15, mats.brass, { x: sqSize / 2, y: 0, z: 0.02 }));
  squareLayer.add(sqMesh);

  // 3D Protractor Angle Sector Wedge visualizing exact calculated slope degrees
  const wedgeR = 0.85;
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 0);
  wedgeShape.lineTo(wedgeR, 0);
  wedgeShape.absarc(0, 0, wedgeR, 0, angleRad, false);
  wedgeShape.closePath();
  const wedgeMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(wedgeShape, { depth: 0.024, bevelEnabled: false }),
    mats.accent,
  );
  wedgeMesh.position.set(-halfSpan, plateTop + 0.08, depth / 2 - 0.06);
  squareLayer.add(wedgeMesh);

  const mult = analytics.multiplier || Math.hypot(12, pitch) / 12;
  const gradePct = analytics.gradePct || (pitch / 12) * 100;
  const pitchTag = make3DCalloutSprite(`${pitch.toFixed(1)}:12 PITCH · ${spec.angleDeg.toFixed(1)}°`, {
    subtext: `×${mult.toFixed(3)} SLOPE MULT · ${gradePct.toFixed(1)}% GRADE`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.96,
  });
  pitchTag.position.set(0, ridgeY + 0.65, depth / 2);
  ridgeLayer.add(pitchTag);

  root.add(wallsLayer, raftersLayer, ridgeLayer, squareLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Pitch', value: `${pitch.toFixed(1)}:12 (${spec.angleDeg.toFixed(1)}°)` },
      { label: 'Multiplier', value: `×${mult.toFixed(3)} sec(θ)` },
      { label: 'Grade', value: `${gradePct.toFixed(1)}% slope` },
    ],
  };
}

/**
 * 5. ROOF AREA: Architectural house volume with plinth, wall reveal bands, roof sheathing deck,
 *    dimensional charcoal shingle slopes, fascia trim, copper ridge cap, and live area callouts.
 */
function buildRoofAreaModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { L, W, wallH, roofH, overhang, type, pitch } = spec;

  const wallsLayer = makeLayer('walls', [0, -0.32, 0]);
  const deckLayer = makeLayer('roofDeck', [0, 0.48, 0]);
  const shingleLayer = makeLayer('shingles', [0, 1.12, 0]);

  const plinth = makeBox(L + 0.18, 0.24, W + 0.18, mats.concrete, {
    x: 0,
    y: 0.12,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  const body = makeBox(L, wallH, W, mats.wallPlaster, {
    x: 0,
    y: 0.24 + wallH / 2,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  });
  // Architectural recessed window bands on front facade for realistic building scale
  const winW = Math.min(0.62, L * 0.18);
  [-L * 0.26, L * 0.26].forEach((wx) => {
    wallsLayer.add(makeBox(winW, 0.58, 0.04, mats.anodizedDark, {
      x: wx,
      y: 0.24 + wallH * 0.56,
      z: W / 2 + 0.01,
    }));
  });
  wallsLayer.add(plinth, body);

  const eaveY = 0.24 + wallH;
  const rL = L + overhang * 2;
  const rW = W + overhang * 2;

  if (type === 'shed') {
    const slopeAngle = Math.atan2(roofH, rW);
    const slopeLen = Math.hypot(rW, roofH);
    const deck = makeBox(rL, 0.11, slopeLen, mats.framing, { x: 0, y: eaveY + roofH / 2, z: 0 });
    deck.rotation.x = slopeAngle;
    const shing = makeBox(rL + 0.05, 0.065, slopeLen + 0.05, mats.shingle, {
      x: 0,
      y: eaveY + roofH / 2 + 0.088,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    shing.rotation.x = slopeAngle;
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-W / 2, 0);
    gableShape.lineTo(W / 2, 0);
    gableShape.lineTo(-W / 2, roofH * (W / rW));
    gableShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gableShape, { depth: L, bevelEnabled: false });
    gGeo.rotateY(Math.PI / 2);
    gGeo.translate(-L / 2, eaveY, 0);
    wallsLayer.add(new THREE.Mesh(gGeo, mats.wallPlaster));
    deckLayer.add(deck);
    shingleLayer.add(shing);
  } else if (type === 'hip') {
    const ridgeHalf = Math.max(0.2, (rL - rW) / 2);
    const hw = rW / 2;
    const hl = rL / 2;
    const verts = new Float32Array([
      -hl, 0, hw, hl, 0, hw, ridgeHalf, roofH, 0,
      -hl, 0, hw, ridgeHalf, roofH, 0, -ridgeHalf, roofH, 0,
      hl, 0, -hw, -hl, 0, -hw, -ridgeHalf, roofH, 0,
      hl, 0, -hw, -ridgeHalf, roofH, 0, ridgeHalf, roofH, 0,
      -hl, 0, -hw, -hl, 0, hw, -ridgeHalf, roofH, 0,
      hl, 0, hw, hl, 0, -hw, ridgeHalf, roofH, 0,
    ]);
    const hipGeo = new THREE.BufferGeometry();
    hipGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    hipGeo.computeVertexNormals();
    const hipUvs = new Float32Array((verts.length / 3) * 2);
    for (let i = 0; i < verts.length / 3; i++) {
      hipUvs[i * 2] = verts[i * 3] * 0.4;
      hipUvs[i * 2 + 1] = verts[i * 3 + 2] * 0.4;
    }
    hipGeo.setAttribute('uv', new THREE.BufferAttribute(hipUvs, 2));

    const deckPlate = makeBox(rL, 0.1, rW, mats.framing, { x: 0, y: eaveY + 0.05, z: 0 });
    const hipMesh = new THREE.Mesh(hipGeo, mats.shingle);
    hipMesh.position.y = eaveY + 0.09;
    hipMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(hipGeo, 15), mats.edgeLine));
    const ridgeCap = makeBox(ridgeHalf * 2 + 0.1, 0.08, 0.15, mats.copperFlashing, {
      x: 0,
      y: eaveY + roofH + 0.11,
      z: 0,
    });
    deckLayer.add(deckPlate);
    shingleLayer.add(hipMesh, ridgeCap);
  } else {
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-W / 2, 0);
    gableShape.lineTo(W / 2, 0);
    gableShape.lineTo(0, roofH);
    gableShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gableShape, { depth: L, bevelEnabled: false });
    gGeo.rotateY(Math.PI / 2);
    gGeo.translate(-L / 2, eaveY, 0);
    wallsLayer.add(new THREE.Mesh(gGeo, mats.wallPlaster));

    const slopeAngle = Math.atan2(roofH, W / 2);
    const slopeLen = Math.hypot(rW / 2, roofH * (rW / W)) + 0.08;
    const midY = eaveY + roofH * 0.5;
    const midZ = rW * 0.25;

    [-1, 1].forEach((side) => {
      const deck = makeBox(rL, 0.1, slopeLen, mats.framing, { x: 0, y: midY, z: side * midZ });
      deck.rotation.x = side * slopeAngle;
      deckLayer.add(deck);

      const shing = makeBox(rL + 0.05, 0.065, slopeLen + 0.04, mats.shingle, {
        x: 0,
        y: midY + 0.08,
        z: side * midZ,
        edges: true,
        edgeMat: mats.edgeLine,
      });
      shing.rotation.x = side * slopeAngle;
      shingleLayer.add(shing);
    });

    const ridgeCap = makeBox(rL + 0.1, 0.09, 0.19, mats.copperFlashing, {
      x: 0,
      y: eaveY + roofH + 0.11,
      z: 0,
    });
    shingleLayer.add(ridgeCap);
  }

  // Physical 3D stacked shingle bundles pallet next to eaves visualizing calculated bundles!
  const bundles = analytics.bundles || Math.ceil((analytics.squares || spec.squares) * 3);
  const sqFt = Math.round(analytics.totalOrderSqFt || (analytics.squares || spec.squares) * 100);
  const sqVal = (analytics.squares || spec.squares).toFixed(1);
  addMaterialPallet(shingleLayer, {
    x: L / 2 + 1.05,
    z: W / 2 - 0.15,
    count: bundles,
    mat: mats.shinglePack,
    mats,
    cols: 2,
    rows: 2,
    itemSize: [0.42, 0.09, 0.24],
  });

  const areaTag = make3DCalloutSprite(`${sqFt.toLocaleString()} FT² · ${sqVal} SQUARES`, {
    subtext: `${bundles} SHINGLE BUNDLES · ${pitch.toFixed(0)}:12 PITCH (+${analytics.waste || 10}% WASTE)`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.96,
  });
  areaTag.position.set(0, eaveY + roofH + 0.68, 0);
  shingleLayer.add(areaTag);

  root.add(wallsLayer, deckLayer, shingleLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Roof area', value: `${sqFt.toLocaleString()} ft² (${sqVal} squares)` },
      { label: 'Bundles', value: `${bundles} bundles staged` },
      { label: 'Slope', value: `${pitch.toFixed(1)}:12 (${type})` },
    ],
  };
}

/**
 * 6. COMMON RAFTER & BIRDSMOUTH: Exterior stud wall with doubled top plate, structural ridge beam,
 *    ExtrudeGeometry common rafters with true birdsmouth seat & heel plumb notch, Simpson hurricane ties,
 *    fascia board, and live Birdsmouth Seat 3D callout.
 */
function buildRafterModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { angleRad, run, rise, tail, rafterDepth, seatCut } = spec;

  const wallLayer = makeLayer('studWall', [0, -0.32, 0]);
  const ridgeLayer = makeLayer('ridgeBeam', [-0.36, 0.5, 0]);
  const rafterLayer = makeLayer('commonRafters', [0.22, 0.88, 0]);

  const wallH = 1.42;
  const wallX = run / 2;
  const ridgeX = -run / 2;
  const depth = 2.4;

  wallLayer.add(
    makeBox(0.32, 0.08, depth, mats.framing, { x: wallX, y: 0.04, z: 0, edges: true, edgeMat: mats.edgeLine }),
    makeBox(0.32, 0.08, depth, mats.darkWood, { x: wallX, y: wallH - 0.12, z: 0 }),
    makeBox(0.32, 0.08, depth, mats.darkWood, {
      x: wallX,
      y: wallH - 0.04,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const z = -depth / 2 + 0.18 + (i / 3) * (depth - 0.36);
    wallLayer.add(makeBox(0.28, wallH - 0.24, 0.075, mats.framing, {
      x: wallX,
      y: wallH / 2 - 0.04,
      z,
      edges: true,
      edgeMat: mats.edgeLine,
    }));
  }

  const ridgeTopY = wallH + rise + rafterDepth * 0.85;
  ridgeLayer.add(
    makeBox(0.15, 0.58, depth + 0.24, mats.darkWood, {
      x: ridgeX - 0.075,
      y: ridgeTopY - 0.29,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
    makeBox(0.16, ridgeTopY - 0.58, 0.16, mats.darkWood, {
      x: ridgeX - 0.075,
      y: (ridgeTopY - 0.58) / 2,
      z: -depth / 2 + 0.25,
    }),
  );

  const tanA = Math.tan(angleRad);
  const cosA = Math.cos(angleRad);
  const plumbH = rafterDepth / cosA;
  const yPlate = wallH;
  const xOuter = wallX + 0.16;
  const xSeatInner = xOuter - seatCut;
  const yRidgeBot = yPlate + (xSeatInner - ridgeX) * tanA;
  const yRidgeTop = yRidgeBot + plumbH;
  const xTail = xOuter + tail;
  const yTailTop = yRidgeTop - (xTail - ridgeX) * tanA;
  const yTailBot = yTailTop - plumbH;

  const rShape = new THREE.Shape();
  rShape.moveTo(ridgeX, yRidgeTop);
  rShape.lineTo(xTail, yTailTop);
  rShape.lineTo(xTail, yTailBot);
  const yHeelBot = yRidgeBot - (xOuter - ridgeX) * tanA;
  rShape.lineTo(xOuter, Math.min(yPlate - 0.02, yHeelBot));
  rShape.lineTo(xOuter, yPlate);
  rShape.lineTo(xSeatInner, yPlate);
  rShape.lineTo(ridgeX, yRidgeBot);
  rShape.closePath();

  const rGeo = new THREE.ExtrudeGeometry(rShape, {
    depth: 0.088,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });

  for (let i = 0; i < 3; i++) {
    const z = -depth / 2 + 0.35 + (i / 2) * (depth - 0.7) - 0.044;
    const rafter = new THREE.Mesh(rGeo, i === 2 ? mats.cedar : mats.framing);
    rafter.position.z = z;
    rafter.add(new THREE.LineSegments(new THREE.EdgesGeometry(rGeo, 20), mats.edgeLine));
    rafterLayer.add(rafter);

    rafterLayer.add(makeBox(0.11, 0.25, 0.13, mats.galvanized, {
      x: xOuter + 0.02,
      y: yPlate + 0.03,
      z: z + 0.044,
    }));
  }

  // Fascia board at eave tail + brass seat-cut indicator bar
  rafterLayer.add(
    makeBox(0.055, plumbH * 0.96, depth + 0.1, mats.darkWood, {
      x: xTail + 0.03,
      y: (yTailTop + yTailBot) / 2,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
    makeBox(seatCut, 0.036, 0.14, mats.brass, {
      x: xOuter - seatCut / 2,
      y: yPlate + 0.018,
      z: depth / 2 - 0.35,
    }),
  );

  // Glowing 3D pitch-line cut spine along front rafter showing calculated rafter length
  const pRTop = new THREE.Vector3(ridgeX, yRidgeTop + 0.04, depth / 2 - 0.31);
  const pRTail = new THREE.Vector3(xTail, yTailTop + 0.04, depth / 2 - 0.31);
  const spine = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.LineCurve3(pRTop, pRTail), 4, 0.022, 8, false),
    mats.accent,
  );
  spine.userData.noWireframe = true;
  rafterLayer.add(spine);

  const totalLenLbl = formatDim(analytics.totalLength || 152, ctx.system);
  const seatLbl = formatDim(analytics.seat || 3.5, ctx.system);
  const hapLbl = formatDim(analytics.hap || 6.1, ctx.system);
  const stockFt = analytics.chosenStockFt || 14;
  const seatTag = make3DCalloutSprite(`RAFTER ${totalLenLbl} · BUY ${stockFt}′`, {
    subtext: `SEAT ${seatLbl} · HAP ${hapLbl} · PLUMB ${(analytics.angleDeg || 30).toFixed(1)}°`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.94,
  });
  seatTag.position.set((ridgeX + xOuter) * 0.5 + 0.3, yRidgeTop + 0.45, depth / 2 - 0.1);
  rafterLayer.add(seatTag);

  root.add(wallLayer, ridgeLayer, rafterLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Total rafter', value: `${totalLenLbl} (buy ${stockFt}′ stock)` },
      { label: 'Birdsmouth', value: `Seat ${seatLbl} · HAP ${hapLbl}` },
      { label: 'Plumb cut', value: `${(analytics.angleDeg || 30).toFixed(1)}°` },
    ],
  };
}

/**
 * 7. FOUNDATION SQUARING: Excavated earth pad, concrete footing outline, 4 L-shaped timber batter boards,
 *    taut amber mason strings with brass plumb bobs, glowing laser cross-diagonals & 3-4-5 proof triangle.
 */
function buildSquaringModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { W, D, skew, isSquare, proofW, proofD } = spec;

  const padLayer = makeLayer('pad', [0, -0.32, 0]);
  const batterLayer = makeLayer('batterBoards', [0, 0.0, 0]);
  const stringsLayer = makeLayer('strings', [0, 0.58, 0]);
  const laserLayer = makeLayer('lasers', [0, 1.05, 0]);
  const calloutLayer = makeLayer('callouts', [0, 0, 0]);

  padLayer.add(
    makeBox(W + 1.45, 0.16, D + 1.45, mats.soil, { x: 0, y: 0.08, z: 0 }),
    makeBox(W + 0.12, 0.07, D + 0.12, mats.concrete, {
      x: 0,
      y: 0.195,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
  );

  const strY = 0.74;
  const corners = [
    new THREE.Vector3(-W / 2, strY, -D / 2),
    new THREE.Vector3(W / 2 + skew, strY, -D / 2),
    new THREE.Vector3(W / 2 + skew, strY, D / 2),
    new THREE.Vector3(-W / 2, strY, D / 2),
  ];

  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
    const cx = sx * (W / 2 + 0.54);
    const cz = sz * (D / 2 + 0.54);
    batterLayer.add(
      makeBox(0.085, 0.96, 0.085, mats.darkWood, { x: cx, y: 0.48, z: cz }),
      makeBox(0.085, 0.96, 0.085, mats.darkWood, { x: cx - sx * 0.65, y: 0.48, z: cz }),
      makeBox(0.085, 0.96, 0.085, mats.darkWood, { x: cx, y: 0.48, z: cz - sz * 0.65 }),
      makeBox(0.76, 0.14, 0.044, mats.framing, { x: cx - sx * 0.32, y: strY, z: cz, edges: true, edgeMat: mats.edgeLine }),
      makeBox(0.044, 0.14, 0.76, mats.framing, { x: cx, y: strY, z: cz - sz * 0.32, edges: true, edgeMat: mats.edgeLine }),
    );
  });

  const addLine = (a, b, mat, radius, target) => {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, radius, 6, false), mat);
    tube.userData.noWireframe = true;
    target.add(tube);
  };

  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const dir = b.clone().sub(a).normalize();
    addLine(a.clone().addScaledVector(dir, -0.54), b.clone().addScaledVector(dir, 0.54), mats.stringLine, 0.016, stringsLayer);

    const bob = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.17, 14), mats.brass);
    bob.rotation.x = Math.PI;
    bob.position.set(a.x, strY - 0.17, a.z);
    stringsLayer.add(bob);
  }

  const diagMat = isSquare ? mats.okGlow : mats.failGlow;
  addLine(corners[0], corners[2], diagMat, 0.025, laserLayer);
  addLine(corners[1], corners[3], diagMat, 0.025, laserLayer);

  const mid = corners[0].clone().add(corners[2]).multiplyScalar(0.5);
  const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 28), diagMat);
  lockRing.rotation.x = Math.PI / 2;
  lockRing.position.set(mid.x, strY + 0.02, mid.z);
  laserLayer.add(lockRing);

  const triShape = new THREE.Shape();
  triShape.moveTo(0, 0);
  triShape.lineTo(proofW, 0);
  triShape.lineTo(0, proofD);
  triShape.closePath();
  const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.045, bevelEnabled: false });
  triGeo.rotateX(Math.PI / 2);
  const triMesh = new THREE.Mesh(triGeo, mats.brass);
  triMesh.position.set(corners[0].x, strY - 0.03, corners[0].z);
  laserLayer.add(triMesh);

  // When out of square, show a bold 3D directional rack-shift cone at the skewed corner!
  if (!isSquare && Math.abs(skew) > 0.005) {
    const dirSign = skew > 0 ? -1 : 1;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 14), mats.failGlow);
    cone.rotation.z = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2;
    cone.position.set(corners[1].x + dirSign * 0.28, strY + 0.18, corners[1].z);
    laserLayer.add(cone);
  }

  const targetDiagLbl = formatDim(analytics.targetDiag || 240, ctx.system);
  const shiftLbl = formatDim(Math.abs(analytics.cornerShift || 0), ctx.system);
  const diagTag = make3DCalloutSprite(`DIAGONAL ${targetDiagLbl}`, {
    subtext: isSquare ? 'SQUARE · WITHIN TOLERANCE' : `RACK CORNER SHIFT ${shiftLbl}`,
    accent: isSquare ? '#15694b' : '#b4362c',
    dark: ctx.isDark,
    scale: 0.96,
  });
  diagTag.position.set(mid.x, strY + 0.72, mid.z);
  laserLayer.add(diagTag);

  add3DDimension(calloutLayer, [-W / 2, 0.18, D / 2], [W / 2, 0.18, D / 2], formatDim(analytics.b || 192, ctx.system), mats, {
    ...ctx,
    extOffset: [0, 0, 0.72],
    labelOffset: [0, 0.16, 0.12],
  });

  root.add(padLayer, batterLayer, stringsLayer, laserLayer, calloutLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Target diag', value: targetDiagLbl },
      { label: 'Status', value: isSquare ? 'True square (pass)' : `Shift corner ${shiftLbl}` },
      { label: '3-4-5 check', value: `${formatDim(analytics.tri345?.legA || 36, ctx.system)} × ${formatDim(analytics.tri345?.legB || 48, ctx.system)}` },
    ],
  };
}

/**
 * 8. FEET & INCHES TAPE BLADE: Curved satin-yellow steel blade, anodized housing with rubber grip
 *    & thumb lock, riveted stainless hook tip, sliding brass vernier caliper cursor + live reading.
 */
function buildTapeModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { bladeLen, bladeW, markerX } = spec;

  const housingLayer = makeLayer('housing', [-0.62, 0, 0]);
  const bladeLayer = makeLayer('blade', [0, 0.34, 0]);
  const cursorLayer = makeLayer('cursor', [0, 0.92, 0]);

  const bladeGeo = new THREE.PlaneGeometry(bladeLen, bladeW, 36, 12);
  const pos = bladeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const norm = y / (bladeW / 2);
    pos.setZ(i, norm * norm * 0.15);
  }
  bladeGeo.computeVertexNormals();
  bladeGeo.rotateX(-Math.PI / 2);

  const blade = new THREE.Mesh(bladeGeo, mats.tapeBlade);
  blade.position.set(0.25, 0.44, 0);
  bladeLayer.add(blade);

  const tipX = 0.25 + bladeLen / 2;
  bladeLayer.add(
    makeBox(0.34, 0.036, bladeW * 0.96, mats.galvanized, { x: tipX - 0.15, y: 0.47, z: 0 }),
    makeBox(0.058, 0.38, bladeW * 0.96, mats.galvanized, { x: tipX + 0.02, y: 0.34, z: 0 }),
  );
  [-0.26, 0.26].forEach((rz) => {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.062, 14), mats.brass);
    rivet.position.set(tipX - 0.17, 0.48, rz);
    bladeLayer.add(rivet);
  });

  const caseX = 0.25 - bladeLen / 2 - 0.56;
  housingLayer.add(
    makeBox(1.22, 1.08, bladeW + 0.42, mats.anodizedDark, {
      x: caseX,
      y: 0.64,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
    makeBox(0.95, 0.78, bladeW + 0.46, mats.darkWood, { x: caseX - 0.04, y: 0.64, z: 0 }),
    makeBox(0.34, 0.22, 0.38, mats.brass, { x: caseX + 0.48, y: 1.12, z: 0 }),
    makeBox(0.14, 0.52, bladeW + 0.45, mats.galvanized, { x: caseX + 0.6, y: 0.48, z: 0 }),
  );

  cursorLayer.add(
    makeBox(0.12, 0.24, bladeW + 0.3, mats.brass, { x: markerX + 0.25, y: 0.64, z: 0 }),
    makeBox(0.028, 0.34, bladeW + 0.08, mats.accent, { x: markerX + 0.25, y: 0.58, z: 0 }),
  );
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.17, 16), mats.brass);
  cap.position.set(markerX + 0.25, 0.83, 0);
  cursorLayer.add(cap);

  // 3D Proportional Lumber Comparison Bars behind the tape blade showing operands vs Result
  const ops = Array.isArray(analytics.operands) ? analytics.operands.slice(0, 3) : [];
  const resIn = Number(analytics.result || spec.totalIn || 0);
  const maxVal = Math.max(Math.abs(resIn), ...ops.map((o) => Math.abs(o.value || 0)), 1);
  const rows = [...ops.map((o) => ({ val: Math.abs(o.value || 0), isRes: false })), { val: Math.abs(resIn), isRes: true }];
  rows.forEach((row, idx) => {
    const barL = Math.max(0.35, (row.val / maxVal) * (bladeLen * 0.85));
    const bz = -bladeW * 0.85 - idx * 0.28;
    const bar = makeBox(barL, 0.14, 0.18, row.isRes ? mats.accent : mats.framing, {
      x: 0.25 - bladeLen / 2 + barL / 2,
      y: 0.08,
      z: bz,
      edges: true,
      edgeMat: mats.edgeLine,
    });
    bladeLayer.add(bar);
  });

  const resDim = formatDim(resIn, ctx.system);
  const mmVal = (resIn * 25.4).toFixed(1);
  const readTag = make3DCalloutSprite(`RESULT ${resDim}`, {
    subtext: `${mmVal} mm · EXACT ${resIn.toFixed(4)}″`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.96,
  });
  readTag.position.set(markerX + 0.25, 1.48, 0);
  cursorLayer.add(readTag);

  root.add(housingLayer, bladeLayer, cursorLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Answer', value: resDim },
      { label: 'Metric', value: `${mmVal} mm` },
      { label: 'Decimal', value: `${resIn.toFixed(4)} in` },
    ],
  };
}

/**
 * 9. CONCRETE FORMWORK & ARCHITECTURAL CUTAWAY POUR:
 *    - Slab: Compacted crushed stone subbase, poly vapor barrier, 2x6 chamfered formwork + stakes + kickers,
 *      #4 deformed steel rebar grid on dobies, and a 3/4 solid + 1/4 cutaway concrete pour exposing rebar inside!
 *    - Column: Partially peeled cutaway Sonotube spiral form revealing internal 4-bar rebar cage & stirrups,
 *      flared bell base & galvanized J-bolt post bracket.
 *    - Steps: Monolithic stepped concrete pour on compacted stone bed with timber risers & diagonal rebar.
 */
function buildConcreteModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { form, W, D, slabH, columnCount } = spec;

  const baseLayer = makeLayer('gravelBase', [0, -0.42, 0]);
  const formLayer = makeLayer('formwork', [0, 0.0, 0]);
  const rebarLayer = makeLayer('rebar', [0, 0.65, 0]);
  const pourLayer = makeLayer('pour', [0, 1.32, 0]);
  const calloutLayer = makeLayer('callouts', [0, 0, 0]);

  const bags80 = (analytics.bagComparison && analytics.bagComparison[2] && analytics.bagComparison[2].bags) || Math.ceil((analytics.cubicYards || 1.5) * 45);
  const yd3 = (analytics.cubicYards || 1.5).toFixed(2);
  const wtLb = Math.round(analytics.weightLbs || 6000).toLocaleString();
  const truckPct = (analytics.truckPct || 15).toFixed(1);

  if (form === 'column') {
    const cols = Math.min(4, Math.max(1, columnCount));
    const spacing = 1.35;
    const startX = -((cols - 1) * spacing) / 2;
    for (let i = 0; i < cols; i++) {
      const cx = startX + i * spacing;
      const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.16, 22), mats.gravelStone);
      bed.position.set(cx, 0.08, 0);
      baseLayer.add(bed);

      const tubeMat = mats.framing.clone();
      tubeMat.side = THREE.DoubleSide;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 1.48, 24, 1, true, 0.75, Math.PI * 1.45),
        tubeMat,
      );
      tube.userData.disposeMaterial = true;
      tube.position.set(cx, 0.9, 0);
      formLayer.add(tube);

      for (let r = 0; r < 4; r++) {
        const a = (r * Math.PI) / 2 + Math.PI / 4;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.9, 8), mats.rebarSteel);
        bar.position.set(cx + Math.cos(a) * 0.23, 1.06, Math.sin(a) * 0.23);
        rebarLayer.add(bar);
      }
      [0.45, 0.95, 1.45].forEach((hy) => {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 8, 20), mats.rebarSteel);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(cx, hy, 0);
        rebarLayer.add(hoop);
      });

      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.52, 0.28, 24), mats.concrete);
      bell.position.set(cx, 0.3, 0);
      const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 1.46, 24), mats.concrete);
      pour.position.set(cx, 1.08, 0);
      const bracket = makeBox(0.24, 0.14, 0.24, mats.galvanized, { x: cx, y: 1.88, z: 0 });
      const jBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 10), mats.brass);
      jBolt.position.set(cx, 1.97, 0);
      pourLayer.add(bell, pour, bracket, jBolt);
    }

    const palH = addMaterialPallet(pourLayer, {
      x: Math.min(2.8, Math.max(1.45, cols * 0.68 + 0.55)),
      z: 0.2,
      count: bags80,
      mat: mats.concreteBag,
      mats,
    });
    const colTag = make3DCalloutSprite(`${yd3} YD³ · ${bags80} × 80 LB BAGS`, {
      subtext: `${columnCount} SONOTUBE PIERS · ${wtLb} LB`,
      accent: ctx.accent,
      dark: ctx.isDark,
      scale: 0.96,
    });
    colTag.position.set(0, Math.max(2.45, palH + 0.7), 0);
    pourLayer.add(colTag);
  } else if (form === 'steps' || form === 'stairs') {
    const steps = Math.min(6, Math.max(2, spec.steps || 4));
    const stepD = Math.min(0.75, 2.9 / steps);
    const stepH = Math.min(0.38, 1.55 / steps);
    const stepW = 2.65;
    baseLayer.add(makeBox(stepW + 0.52, 0.18, steps * stepD + 0.52, mats.gravelStone, { x: 0, y: 0.09, z: 0 }));

    for (let s = 0; s < steps; s++) {
      const h = (s + 1) * stepH;
      const z = -((steps - 1) * stepD) / 2 + s * stepD;
      pourLayer.add(makeBox(stepW, h, stepD + 0.01, mats.concrete, {
        x: 0,
        y: 0.18 + h / 2,
        z: -z,
        edges: true,
        edgeMat: mats.edgeLine,
      }));
      formLayer.add(makeBox(stepW + 0.22, stepH * 0.9, 0.06, mats.framing, {
        x: 0,
        y: 0.18 + h - stepH / 2,
        z: -z + stepD / 2 + 0.04,
      }));
    }
    for (let r = -1; r <= 1; r++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.8, 8), mats.rebarSteel);
      bar.rotation.x = Math.PI / 3;
      bar.position.set(r * 0.8, 0.85, 0);
      rebarLayer.add(bar);
    }
    addMaterialPallet(pourLayer, {
      x: 2.1,
      z: 0.1,
      count: bags80,
      mat: mats.concreteBag,
      mats,
    });
    const stepTag = make3DCalloutSprite(`${yd3} YD³ · ${bags80} × 80 LB BAGS`, {
      subtext: `${steps} CONCRETE STEPS · ${wtLb} LB`,
      accent: ctx.accent,
      dark: ctx.isDark,
      scale: 0.96,
    });
    stepTag.position.set(0, steps * stepH + 0.72, 0);
    pourLayer.add(stepTag);
  } else {
    // Slab Architectural Cutaway + Physical 3D Concrete Bags Pallet right beside the formwork!
    const gravelH = 0.22;
    baseLayer.add(
      makeBox(W + 0.52, gravelH, D + 0.52, mats.gravelStone, {
        x: 0,
        y: gravelH / 2,
        z: 0,
        edges: true,
        edgeMat: mats.edgeLine,
      }),
      makeBox(W + 0.14, 0.018, D + 0.14, mats.vaporBarrier, {
        x: 0,
        y: gravelH + 0.01,
        z: 0,
      }),
    );

    const formY = gravelH + 0.02 + slabH / 2;
    const ft = 0.09;
    formLayer.add(
      makeBox(W + ft * 2, slabH + 0.04, ft, mats.framing, { x: 0, y: formY, z: D / 2 + ft / 2, edges: true, edgeMat: mats.edgeLine }),
      makeBox(W + ft * 2, slabH + 0.04, ft, mats.framing, { x: 0, y: formY, z: -D / 2 - ft / 2, edges: true, edgeMat: mats.edgeLine }),
      makeBox(ft, slabH + 0.04, D, mats.framing, { x: W / 2 + ft / 2, y: formY, z: 0, edges: true, edgeMat: mats.edgeLine }),
      makeBox(ft, slabH + 0.04, D, mats.framing, { x: -W / 2 - ft / 2, y: formY, z: 0, edges: true, edgeMat: mats.edgeLine }),
    );
    [-W * 0.36, 0, W * 0.36].forEach((sx) => {
      formLayer.add(
        makeBox(0.085, slabH + 0.32, 0.085, mats.darkWood, { x: sx, y: formY, z: D / 2 + ft + 0.05 }),
        makeBox(0.085, slabH + 0.32, 0.085, mats.darkWood, { x: sx, y: formY, z: -D / 2 - ft - 0.05 }),
      );
    });
    [-D * 0.3, D * 0.3].forEach((sz) => {
      formLayer.add(
        makeBox(0.085, slabH + 0.32, 0.085, mats.darkWood, { x: W / 2 + ft + 0.05, y: formY, z: sz }),
        makeBox(0.085, slabH + 0.32, 0.085, mats.darkWood, { x: -W / 2 - ft - 0.05, y: formY, z: sz }),
      );
    });

    const barY = gravelH + 0.02 + slabH * 0.45;
    const nx = 7;
    const nz = 6;
    for (let i = 0; i < nx; i++) {
      const bx = -W * 0.44 + (i / (nx - 1)) * (W * 0.88);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, D * 0.92, 8), mats.rebarSteel);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(bx, barY, 0);
      rebarLayer.add(bar);
    }
    for (let j = 0; j < nz; j++) {
      const bz = -D * 0.44 + (j / (nz - 1)) * (D * 0.88);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, W * 0.92, 8), mats.rebarSteel);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, barY + 0.036, bz);
      rebarLayer.add(bar);
    }

    const cutShape = new THREE.Shape();
    const hw = W / 2 - 0.015;
    const hd = D / 2 - 0.015;
    const cutX = W * 0.1;
    const cutZ = D * 0.05;
    cutShape.moveTo(-hw, -hd);
    cutShape.lineTo(hw, -hd);
    cutShape.lineTo(hw, cutZ);
    cutShape.lineTo(cutX, cutZ);
    cutShape.lineTo(cutX, hd);
    cutShape.lineTo(-hw, hd);
    cutShape.closePath();

    const slabGeo = new THREE.ExtrudeGeometry(cutShape, {
      depth: slabH,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 1,
    });
    slabGeo.rotateX(Math.PI / 2);
    const slabMesh = new THREE.Mesh(slabGeo, mats.concrete);
    slabMesh.position.y = gravelH + 0.02 + slabH;
    slabMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo, 24), mats.edgeLine));
    pourLayer.add(slabMesh);

    pourLayer.add(
      makeBox(W * 0.56, 0.014, 0.022, mats.anodizedDark, {
        x: -W * 0.21,
        y: gravelH + 0.02 + slabH + 0.014,
        z: 0,
      }),
      makeBox(0.022, 0.014, D - 0.05, mats.anodizedDark, {
        x: -W * 0.18,
        y: gravelH + 0.02 + slabH + 0.014,
        z: 0,
      }),
    );

    // Physical 3D pallet of 80 lb concrete mix bags staged beside the slab!
    addMaterialPallet(pourLayer, {
      x: W / 2 + 0.92,
      z: -D * 0.12,
      count: bags80,
      mat: mats.concreteBag,
      mats,
    });

    const dims = analytics.dims || {};
    add3DDimension(calloutLayer, [-W / 2, 0.06, D / 2], [W / 2, 0.06, D / 2], formatDim(dims.length || 144, ctx.system), mats, {
      ...ctx,
      extOffset: [0, 0, 0.44],
      labelOffset: [0, 0.16, 0.12],
    });
    add3DDimension(calloutLayer, [-W / 2, 0.06, -D / 2], [-W / 2, 0.06, D / 2], formatDim(dims.width || 120, ctx.system), mats, {
      ...ctx,
      extOffset: [-0.44, 0, 0],
      labelOffset: [-0.34, 0.18, 0],
    });

    const answerTag = make3DCalloutSprite(`${yd3} YD³ · ${bags80} × 80 LB BAGS`, {
      subtext: `${formatDim(dims.depth || 4, ctx.system)} POUR · #4 REBAR · ${wtLb} LB (${truckPct}% TRUCK)`,
      accent: ctx.accent,
      dark: ctx.isDark,
      scale: 0.96,
    });
    answerTag.position.set(0.2, gravelH + slabH + 0.92, 0);
    pourLayer.add(answerTag);
  }

  root.add(baseLayer, formLayer, rebarLayer, pourLayer, calloutLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Volume', value: `${yd3} yd³ (${(analytics.totalCuFt || 40).toFixed(1)} ft³)` },
      { label: '80 lb bags', value: `${bags80} bags staged` },
      { label: 'Weight', value: `${wtLb} lb · ${truckPct}% mixer truck` },
    ],
  };
}

/**
 * 10. GRAVEL SUBBASE SECTION: Cutaway geotechnical driveway strata showing compacted clay subgrade,
 *     folded geotextile fabric, dense-grade road base lift, spiked timber curb edging, and angular crushed stone.
 */
function buildGravelModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { W, D, subgradeH, baseLiftH, topStoneH, stoneCount } = spec;

  const subLayer = makeLayer('subgrade', [0, -0.4, 0]);
  const geoLayer = makeLayer('geotextile', [0, 0.18, 0]);
  const baseLayer = makeLayer('baseLift', [0, 0.7, 0]);
  const topLayer = makeLayer('crushedStone', [0, 1.3, 0]);

  subLayer.add(makeBox(W, subgradeH, D, mats.soil, {
    x: 0,
    y: subgradeH / 2,
    z: 0,
    edges: true,
    edgeMat: mats.edgeLine,
  }));

  geoLayer.add(makeBox(W + 0.16, 0.028, D + 0.16, mats.geotextile, {
    x: 0,
    y: subgradeH + 0.022,
    z: 0,
  }));

  const baseY = subgradeH + 0.045 + baseLiftH / 2;
  baseLayer.add(
    makeBox(W - 0.04, baseLiftH, D - 0.04, mats.concrete, {
      x: 0,
      y: baseY,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
    makeBox(0.15, baseLiftH + topStoneH + 0.1, D + 0.04, mats.darkWood, {
      x: -W / 2 - 0.075,
      y: subgradeH + (baseLiftH + topStoneH) / 2 + 0.06,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
    makeBox(0.15, baseLiftH + topStoneH + 0.1, D + 0.04, mats.darkWood, {
      x: W / 2 + 0.075,
      y: subgradeH + (baseLiftH + topStoneH) / 2 + 0.06,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }),
  );

  const topBedY = subgradeH + 0.055 + baseLiftH + topStoneH / 2;
  topLayer.add(makeBox(W - 0.08, topStoneH, D - 0.08, mats.gravelStone, { x: 0, y: topBedY, z: 0 }));

  const stoneGeo = new THREE.DodecahedronGeometry(0.135, 0);
  const inst = new THREE.InstancedMesh(stoneGeo, mats.gravelStone, stoneCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const rand = seededRand(515);
  const surfaceY = subgradeH + 0.055 + baseLiftH + topStoneH;
  for (let i = 0; i < stoneCount; i++) {
    dummy.position.set(
      (rand() - 0.5) * (W - 0.34),
      surfaceY + (rand() - 0.3) * 0.08,
      (rand() - 0.5) * (D - 0.34),
    );
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(0.65 + rand() * 0.85, 0.45 + rand() * 0.5, 0.65 + rand() * 0.85);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    const tone = 0.52 + rand() * 0.36;
    col.setRGB(tone, tone * 1.01, tone * 1.05);
    inst.setColorAt(i, col);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  topLayer.add(inst);

  // Translucent 3D uncompacted loose-fill lift cap showing exact compaction delta
  const looseCapH = Math.max(0.08, topStoneH * ((analytics.compaction || 15) / 100));
  topLayer.add(makeBox(W - 0.1, looseCapH, D - 0.1, mats.looseOverlay, {
    x: 0,
    y: surfaceY + looseCapH / 2 + 0.02,
    z: 0,
    edges: true,
    edgeMat: mats.dimLine,
  }));

  const looseYd = (analytics.looseYd3 || 3.0).toFixed(2);
  const tonsVal = (analytics.tons || 4.2).toFixed(2);
  const depthTag = make3DCalloutSprite(`${looseYd} YD³ · ${tonsVal} TONS`, {
    subtext: `${formatDim(analytics.depth || 4, ctx.system)} COMPACTED · ${analytics.pickupLoads || 4} PICKUPS`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.96,
  });
  depthTag.position.set(0, surfaceY + looseCapH + 0.68, 0);
  topLayer.add(depthTag);

  root.add(subLayer, geoLayer, baseLayer, topLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Loose volume', value: `${looseYd} yd³ (+${analytics.compaction || 15}% compaction)` },
      { label: 'Weight', value: `${tonsVal} tons` },
      { label: 'Haulage', value: `~${analytics.pickupLoads || 4} pickup loads` },
    ],
  };
}

/**
 * 11. MULCH LANDSCAPE BED: Rectangular, circular, or annular tree-ring bed with loam topsoil,
 *     cobblestone border blocks, shredded bark mulch + chips, and tapered tree trunk with root-flare collar.
 */
function buildMulchModel(spec, analytics, mats, ctx) {
  const root = new THREE.Group();
  const { shape, bedW, bedD, bedR, innerR, mulchH, chipCount } = spec;

  const soilLayer = makeLayer('soil', [0, -0.36, 0]);
  const borderLayer = makeLayer('border', [0, 0.14, 0]);
  const mulchLayer = makeLayer('mulch', [0, 0.68, 0]);
  const floraLayer = makeLayer('flora', [0, 1.2, 0]);

  const soilH = 0.32;

  if (shape === 'circle' || shape === 'ring') {
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(bedR + 0.15, bedR + 0.2, soilH, 32), mats.soil);
    soil.position.y = soilH / 2;
    soilLayer.add(soil);

    const stones = 24;
    for (let i = 0; i < stones; i++) {
      const a = (i / stones) * Math.PI * 2;
      const b = makeBox(0.36, mulchH + 0.16, 0.24, mats.concrete, {
        x: Math.cos(a) * bedR,
        y: soilH + (mulchH + 0.16) / 2,
        z: Math.sin(a) * bedR,
        edges: true,
        edgeMat: mats.edgeLine,
      });
      b.rotation.y = -a + Math.PI / 2;
      borderLayer.add(b);
    }

    if (shape === 'ring') {
      const ringShape = new THREE.Shape();
      ringShape.absarc(0, 0, bedR - 0.12, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
      ringShape.holes.push(hole);
      const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
        depth: mulchH,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.05,
        bevelSegments: 2,
      });
      ringGeo.rotateX(-Math.PI / 2);
      const ringMesh = new THREE.Mesh(ringGeo, mats.mulch);
      ringMesh.position.y = soilH + 0.02;
      mulchLayer.add(ringMesh);

      const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 0.36, 16), mats.darkWood);
      flare.position.y = soilH + 0.18;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.5, 16), mats.darkWood);
      trunk.position.y = soilH + 1.02;
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 1), mats.foliage);
      c1.position.set(0, soilH + 2.08, 0);
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 1), mats.foliage);
      c2.position.set(0.45, soilH + 1.85, 0.28);
      const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), mats.foliage);
      c3.position.set(-0.42, soilH + 1.9, -0.25);
      floraLayer.add(flare, trunk, c1, c2, c3);
    } else {
      const mDisc = new THREE.Mesh(new THREE.CylinderGeometry(bedR - 0.16, bedR - 0.1, mulchH, 32), mats.mulch);
      mDisc.position.y = soilH + mulchH / 2 + 0.01;
      mulchLayer.add(mDisc);

      [[-0.75, 0.4], [0.65, -0.35], [0.1, 0.55]].forEach(([sx, sz], idx) => {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + idx * 0.06, 1), mats.foliage);
        bush.position.set(sx, soilH + mulchH + 0.32, sz);
        floraLayer.add(bush);
      });
    }
  } else {
    soilLayer.add(makeBox(bedW + 0.3, soilH, bedD + 0.3, mats.soil, {
      x: 0,
      y: soilH / 2,
      z: 0,
      edges: true,
      edgeMat: mats.edgeLine,
    }));

    const edgH = mulchH + 0.16;
    const edgY = soilH + edgH / 2;
    borderLayer.add(
      makeBox(bedW + 0.24, edgH, 0.14, mats.concrete, { x: 0, y: edgY, z: bedD / 2 + 0.07, edges: true, edgeMat: mats.edgeLine }),
      makeBox(bedW + 0.24, edgH, 0.14, mats.concrete, { x: 0, y: edgY, z: -bedD / 2 - 0.07, edges: true, edgeMat: mats.edgeLine }),
      makeBox(0.14, edgH, bedD, mats.concrete, { x: bedW / 2 + 0.07, y: edgY, z: 0, edges: true, edgeMat: mats.edgeLine }),
      makeBox(0.14, edgH, bedD, mats.concrete, { x: -bedW / 2 - 0.07, y: edgY, z: 0, edges: true, edgeMat: mats.edgeLine }),
    );

    mulchLayer.add(makeBox(bedW - 0.04, mulchH, bedD - 0.04, mats.mulch, {
      x: 0,
      y: soilH + mulchH / 2 + 0.01,
      z: 0,
    }));

    const chipGeo = new THREE.BoxGeometry(0.16, 0.04, 0.09);
    const chips = new THREE.InstancedMesh(chipGeo, mats.darkWood, chipCount);
    const dummy = new THREE.Object3D();
    const rand = seededRand(812);
    for (let i = 0; i < chipCount; i++) {
      dummy.position.set(
        (rand() - 0.5) * (bedW - 0.3),
        soilH + mulchH + 0.02 + rand() * 0.03,
        (rand() - 0.5) * (bedD - 0.3),
      );
      dummy.rotation.set(rand() * 0.5, rand() * Math.PI, rand() * 0.5);
      dummy.updateMatrix();
      chips.setMatrixAt(i, dummy.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
    chips.computeBoundingSphere();
    mulchLayer.add(chips);

    [[-1.35, -0.3], [0, 0.25], [1.35, -0.2]].forEach(([sx, sz], idx) => {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46 + (idx === 1 ? 0.12 : 0), 1), mats.foliage);
      bush.position.set(sx, soilH + mulchH + 0.36, sz);
      floraLayer.add(bush);
    });
  }

  // Physical 3D stacked bark-mulch bags beside bed visualizing calculated bag answer!
  const bagCount = analytics.bags || 18;
  const ydVal = (analytics.cubicYards || 1.2).toFixed(2);
  const bedOffsetX = shape === 'circle' || shape === 'ring' ? bedR + 0.95 : bedW / 2 + 0.95;
  addMaterialPallet(mulchLayer, {
    x: bedOffsetX,
    z: 0.15,
    count: bagCount,
    mat: mats.mulchBag,
    mats,
    cols: 2,
    rows: 2,
    itemSize: [0.36, 0.11, 0.24],
  });

  const mTag = make3DCalloutSprite(`${ydVal} YD³ BULK · ${bagCount} BAGS`, {
    subtext: `${formatDim(analytics.depth || 3, ctx.system)} DEPTH · ${Math.round(analytics.areaSqFt || 140)} FT² BED`,
    accent: ctx.accent,
    dark: ctx.isDark,
    scale: 0.96,
  });
  mTag.position.set(0, shape === 'ring' ? soilH + 3.05 : soilH + mulchH + 1.28, 0);
  floraLayer.add(mTag);

  root.add(soilLayer, borderLayer, mulchLayer, floraLayer);
  return {
    group: root,
    answerSummary: [
      { label: 'Bulk mulch', value: `${ydVal} yd³ (${(analytics.cubicFeet || 32).toFixed(1)} ft³)` },
      { label: 'Bagged', value: `${bagCount} bags @ ${analytics.bagSize || 2} ft³` },
      { label: 'Coverage', value: `${Math.round(analytics.areaSqFt || 140)} ft² @ ${formatDim(analytics.depth || 3, ctx.system)}` },
    ],
  };
}

export function build3DModel(slug, analytics, mats, opts = {}) {
  const spec = compute3DSpec(slug, analytics);
  const ctx = {
    system: opts.system || 'imperial',
    isDark: Boolean(opts.isDark),
    accent: opts.accent || '#255299',
  };
  let built;
  switch (slug) {
    case 'deck':
      built = buildDeckModel(spec, analytics, mats, ctx);
      break;
    case 'stair':
      built = buildStairModel(spec, analytics, mats, ctx);
      break;
    case 'baluster':
      built = buildBalusterModel(spec, analytics, mats, ctx);
      break;
    case 'roof-pitch':
      built = buildRoofPitchModel(spec, analytics, mats, ctx);
      break;
    case 'roof-area':
      built = buildRoofAreaModel(spec, analytics, mats, ctx);
      break;
    case 'rafter':
      built = buildRafterModel(spec, analytics, mats, ctx);
      break;
    case 'squaring':
      built = buildSquaringModel(spec, analytics, mats, ctx);
      break;
    case 'feet-and-inches':
      built = buildTapeModel(spec, analytics, mats, ctx);
      break;
    case 'concrete':
      built = buildConcreteModel(spec, analytics, mats, ctx);
      break;
    case 'gravel':
      built = buildGravelModel(spec, analytics, mats, ctx);
      break;
    case 'mulch':
      built = buildMulchModel(spec, analytics, mats, ctx);
      break;
    default:
      built = { group: new THREE.Group() };
      break;
  }
  return { ...built, spec };
}
