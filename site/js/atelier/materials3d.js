import * as THREE from 'three';

/**
 * High-detail procedural PBR CanvasTexture & architectural material library.
 * Zero external asset dependencies; color maps use SRGBColorSpace, bump maps stay linear.
 */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { isColor = true, repeat = [1, 1], anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createWoodTextures(baseHex, midHex, grainHex, seed, anisotropy) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = seededRand(seed);

  // Subtle plank tonal base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, baseHex);
  baseGrad.addColorStop(0.5, midHex);
  baseGrad.addColorStop(1, baseHex);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Broad earlywood / latewood cathedral bands
  for (let i = 0; i < 42; i++) {
    const y = rand() * h;
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.09 + rand() * 0.14;
    ctx.lineWidth = 4 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (rand() - 0.5) * 14;
    ctx.bezierCurveTo(w * 0.35, y + wave, w * 0.65, y - wave, w, y);
    ctx.stroke();
  }

  // Crisp longitudinal fiber striations
  for (let i = 0; i < 320; i++) {
    const y = rand() * h;
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.12 + rand() * 0.22;
    ctx.lineWidth = 0.7 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (rand() - 0.5) * 8;
    ctx.bezierCurveTo(w * 0.33, y + wave, w * 0.66, y - wave, w, y);
    ctx.stroke();
  }

  // Tight natural heartwood pin knots
  for (let k = 0; k < 3; k++) {
    const kx = 70 + rand() * (w - 140);
    const ky = 50 + rand() * (h - 100);
    ctx.globalAlpha = 0.22;
    for (let r = 3; r <= 24; r += 4.5) {
      ctx.strokeStyle = grainHex;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 2.4, r * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Matching linear bump map
  const bc = makeCanvas(w, h);
  const bctx = bc.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  const bRand = seededRand(seed + 19);
  for (let i = 0; i < 360; i++) {
    const y = bRand() * h;
    const shade = Math.floor(82 + bRand() * 90);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(0, y, w, 1 + bRand() * 2.2);
  }

  return {
    map: finalizeTexture(c, { isColor: true, repeat: [2, 1], anisotropy }),
    bumpMap: finalizeTexture(bc, { isColor: false, repeat: [2, 1], anisotropy }),
  };
}

function createConcreteTextures(anisotropy) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = seededRand(4109);

  // Architectural Portland concrete mid-gray (never washed-out cream)
  ctx.fillStyle = '#9aa1a8';
  ctx.fillRect(0, 0, w, h);

  // Soft trowel variation clouds
  for (let i = 0; i < 48; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 30 + rand() * 85;
    const shade = Math.floor(132 + rand() * 44);
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(${shade},${shade + 3},${shade + 6},0.22)`);
    g.addColorStop(1, `rgba(${shade},${shade + 3},${shade + 6},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine mineral sand & stone aggregate speckles
  for (let i = 0; i < 3600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = Math.floor(108 + rand() * 82);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.36)`;
    ctx.fillRect(x, y, 1 + rand() * 2.2, 1 + rand() * 2.2);
  }

  // Subtle architectural form reveal seams & tie-rod dimples
  ctx.strokeStyle = 'rgba(48, 54, 62, 0.22)';
  ctx.lineWidth = 1.5;
  for (let y = 64; y < h; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    for (let x = 64; x < w; x += 128) {
      ctx.fillStyle = 'rgba(42, 48, 56, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y - 32, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const bc = makeCanvas(w, h);
  const bctx = bc.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  const bRand = seededRand(4117);
  for (let i = 0; i < 3200; i++) {
    const v = Math.floor(86 + bRand() * 88);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(bRand() * w, bRand() * h, 2.2, 2.2);
  }

  return {
    map: finalizeTexture(c, { isColor: true, repeat: [2, 2], anisotropy }),
    bumpMap: finalizeTexture(bc, { isColor: false, repeat: [2, 2], anisotropy }),
  };
}

function createShingleTextures(anisotropy) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = seededRand(9021);

  ctx.fillStyle = '#333b44';
  ctx.fillRect(0, 0, w, h);

  const rowH = 42;
  for (let row = 0; row < Math.ceil(h / rowH); row++) {
    const y = row * rowH;
    const offset = (row % 2) * 48;
    for (let x = -64; x < w + 64; x += 96) {
      const tone = Math.floor(46 + rand() * 24);
      ctx.fillStyle = `rgb(${tone}, ${tone + 6}, ${tone + 13})`;
      ctx.fillRect(x + offset, y, 93, rowH - 3);
      // Architectural dimensional tab shadow strip
      ctx.fillStyle = 'rgba(14, 18, 24, 0.72)';
      ctx.fillRect(x + offset, y + rowH - 5, 96, 5);
      // Subtle top bevel highlight
      ctx.fillStyle = 'rgba(160, 178, 198, 0.14)';
      ctx.fillRect(x + offset, y, 93, 2);
    }
  }

  for (let i = 0; i < 3200; i++) {
    const v = Math.floor(44 + rand() * 68);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 10},0.28)`;
    ctx.fillRect(rand() * w, rand() * h, 1.8, 1.8);
  }

  const bc = makeCanvas(w, h);
  const bctx = bc.getContext('2d');
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, w, h);
  for (let row = 0; row < Math.ceil(h / rowH); row++) {
    const y = row * rowH;
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, y + rowH - 5, w, 5);
  }

  return {
    map: finalizeTexture(c, { isColor: true, repeat: [3, 2], anisotropy }),
    bumpMap: finalizeTexture(bc, { isColor: false, repeat: [3, 2], anisotropy }),
  };
}

function createTapeRulerTexture(anisotropy) {
  const w = 1024;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Satin yellow carpenter steel blade with calibrated contrast
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#eab92f');
  grad.addColorStop(0.45, '#f4d259');
  grad.addColorStop(1, '#d39f1e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed metal specular band
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.46);
  ctx.lineTo(w, h * 0.46);
  ctx.stroke();

  // Top imperial 1/16" ticks across 4 inches
  ctx.fillStyle = '#14171c';
  const total16ths = 64;
  for (let i = 0; i <= total16ths; i++) {
    const x = (i / total16ths) * w;
    let tickH = 28;
    let lw = 2.2;
    if (i % 16 === 0) {
      tickH = 88;
      lw = 5.5;
    } else if (i % 8 === 0) {
      tickH = 66;
      lw = 3.8;
    } else if (i % 4 === 0) {
      tickH = 50;
      lw = 3.2;
    } else if (i % 2 === 0) {
      tickH = 38;
      lw = 2.6;
    }
    ctx.fillRect(x - lw / 2, 0, lw, tickH);

    if (i > 0 && i % 16 === 0) {
      ctx.font = '700 46px "IBM Plex Mono", monospace';
      ctx.fillText(String(i / 16) + '"', x + 12, 76);
    } else if (i % 8 === 0 && i % 16 !== 0) {
      ctx.font = '600 22px "IBM Plex Mono", monospace';
      ctx.fillText('1/2', x - 16, 88);
    }
  }

  // Bottom metric millimeter ticks (0..100 mm)
  ctx.fillStyle = '#8f1d1d';
  for (let m = 0; m <= 100; m++) {
    const x = (m / 100) * w;
    const tickH = m % 10 === 0 ? 58 : m % 5 === 0 ? 40 : 24;
    const lw = m % 10 === 0 ? 3.5 : 1.8;
    ctx.fillRect(x - lw / 2, h - tickH, lw, tickH);
    if (m > 0 && m % 10 === 0) {
      ctx.font = '600 26px "IBM Plex Mono", monospace';
      ctx.fillText(String(m), x - 16, h - 68);
    }
  }

  return finalizeTexture(c, { isColor: true, repeat: [1, 1], anisotropy });
}

function createSoilAndMulchTexture(baseHex, speckA, speckB, seed, anisotropy) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? speckA : speckB;
    ctx.globalAlpha = 0.32 + rand() * 0.45;
    ctx.save();
    ctx.translate(rand() * w, rand() * h);
    ctx.rotate(rand() * Math.PI);
    ctx.fillRect(-5, -2, 5 + rand() * 11, 2.2 + rand() * 4.2);
    ctx.restore();
  }

  return finalizeTexture(c, { isColor: true, repeat: [3, 3], anisotropy });
}

/**
 * Engraved architectural drafting mat texture for the studio plinth base.
 * Clean, understated drafting grid without harsh wireframe lines.
 */
export function createDraftingPlinthTexture(isDark, accentHex, anisotropy = 4) {
  const s = 512;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');

  ctx.fillStyle = isDark ? '#19212c' : '#e6ebf1';
  ctx.fillRect(0, 0, s, s);

  // Subtle fine sub-grid (every 32px)
  ctx.strokeStyle = isDark ? 'rgba(180, 198, 222, 0.07)' : 'rgba(30, 44, 62, 0.065)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= s; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }

  // Major 128px drafting lines
  ctx.strokeStyle = isDark ? 'rgba(196, 214, 238, 0.14)' : 'rgba(30, 44, 62, 0.13)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= s; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }

  // Subtle registration crosshairs at major intersections
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = isDark ? 0.35 : 0.32;
  ctx.lineWidth = 1.6;
  for (let x = 128; x < s; x += 128) {
    for (let y = 128; y < s; y += 128) {
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y + 6);
      ctx.stroke();
    }
  }

  return finalizeTexture(c, { isColor: true, repeat: [2, 2], anisotropy });
}

export function createContactShadowTexture() {
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(s / 2, s / 2, s * 0.06, s / 2, s / 2, s * 0.48);
  grad.addColorStop(0, 'rgba(10, 14, 20, 0.42)');
  grad.addColorStop(0.5, 'rgba(10, 14, 20, 0.18)');
  grad.addColorStop(1, 'rgba(10, 14, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp high-DPI 3D architectural dimension & calculated-answer plaque sprite.
 * Supports single-line dimension callouts and 2-line answer plaques (`subtext`).
 * Marked for automatic disposal in clearModel().
 */
export function make3DCalloutSprite(text, { subtext = '', accent = '#255299', dark = false, scale = 1.0 } = {}) {
  const isTwoLine = Boolean(subtext);
  const padX = 28;
  const h = isTwoLine ? 116 : 66;
  const tmp = makeCanvas(16, 16).getContext('2d');
  tmp.font = '700 34px "IBM Plex Mono", ui-monospace, monospace';
  const mainW = Math.ceil(tmp.measureText(text).width);
  let subW = 0;
  if (isTwoLine) {
    tmp.font = '600 24px "IBM Plex Mono", ui-monospace, monospace';
    subW = Math.ceil(tmp.measureText(subtext).width);
  }
  const w = Math.max(152, Math.max(mainW, subW) + padX * 2 + 20);

  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Crisp high-contrast architectural slate plaque (legible over both light & dark scenes)
  const r = 9;
  ctx.beginPath();
  ctx.moveTo(r, 2);
  ctx.lineTo(w - r, 2);
  ctx.quadraticCurveTo(w - 2, 2, w - 2, r);
  ctx.lineTo(w - 2, h - r);
  ctx.quadraticCurveTo(w - 2, h - 2, w - r, h - 2);
  ctx.lineTo(r, h - 2);
  ctx.quadraticCurveTo(2, h - 2, 2, h - r);
  ctx.lineTo(2, r);
  ctx.quadraticCurveTo(2, 2, r, 2);
  ctx.closePath();

  ctx.fillStyle = dark ? 'rgba(15, 22, 32, 0.96)' : 'rgba(15, 22, 32, 0.94)';
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.52)' : 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  // Vivid trade accent vertical indicator bar along left edge
  ctx.fillStyle = accent;
  ctx.fillRect(11, 15, 7, h - 30);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (isTwoLine) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(text, 28, h * 0.35);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 24px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(subtext, 28, h * 0.72);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 30px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(text, 28, h / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const narrowScale = typeof window !== 'undefined' && window.innerWidth <= 480 ? 0.8 : 1.0;
  const worldH = (isTwoLine ? 0.78 : 0.42) * scale * narrowScale;
  sprite.scale.set((w / h) * worldH, worldH, 1);
  sprite.renderOrder = 25;
  sprite.userData.isCallout = true;
  sprite.userData.disposeMaterial = true;
  sprite.userData.disposeTexture = true;
  return sprite;
}

export function createMaterialLibrary(renderer, accentHex = '#9a431d') {
  const anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const textures = [];
  const materials = {};

  // Richer, physically grounded lumber, concrete & architectural material albedos
  const cedar = createWoodTextures('#b4693a', '#c37947', '#5a2b10', 101, anisotropy);
  const framing = createWoodTextures('#cca067', '#d8b077', '#7f5525', 202, anisotropy);
  const darkWood = createWoodTextures('#623c22', '#73482b', '#2c1709', 303, anisotropy);
  const concrete = createConcreteTextures(anisotropy);
  const shingle = createShingleTextures(anisotropy);
  const mulchTex = createSoilAndMulchTexture('#3f2616', '#5e3b23', '#24140a', 505, anisotropy);
  const soilTex = createSoilAndMulchTexture('#5c4938', '#423326', '#745e4a', 606, anisotropy);
  const tapeTex = createTapeRulerTexture(anisotropy);
  const shadowTex = createContactShadowTexture();

  textures.push(
    cedar.map,
    cedar.bumpMap,
    framing.map,
    framing.bumpMap,
    darkWood.map,
    darkWood.bumpMap,
    concrete.map,
    concrete.bumpMap,
    shingle.map,
    shingle.bumpMap,
    mulchTex,
    soilTex,
    tapeTex,
    shadowTex,
  );

  materials.cedar = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cedar.map,
    bumpMap: cedar.bumpMap,
    bumpScale: 0.024,
    roughness: 0.74,
    metalness: 0.02,
  });

  materials.framing = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: framing.map,
    bumpMap: framing.bumpMap,
    bumpScale: 0.02,
    roughness: 0.8,
    metalness: 0.02,
  });

  materials.darkWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: darkWood.map,
    bumpMap: darkWood.bumpMap,
    bumpScale: 0.024,
    roughness: 0.68,
    metalness: 0.04,
  });

  materials.concrete = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: concrete.map,
    bumpMap: concrete.bumpMap,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.03,
  });

  materials.concreteCutaway = new THREE.MeshStandardMaterial({
    color: 0x9aa4ae,
    map: concrete.map,
    roughness: 0.68,
    metalness: 0.06,
    transparent: true,
    opacity: 0.62,
  });

  materials.wallPlaster = new THREE.MeshStandardMaterial({
    color: 0xd8dde3,
    roughness: 0.9,
    metalness: 0.0,
  });

  materials.shingle = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shingle.map,
    bumpMap: shingle.bumpMap,
    bumpScale: 0.028,
    roughness: 0.84,
    metalness: 0.06,
  });

  materials.galvanized = new THREE.MeshStandardMaterial({
    color: 0xb6c0ca,
    roughness: 0.3,
    metalness: 0.84,
  });

  materials.anodizedDark = new THREE.MeshStandardMaterial({
    color: 0x222831,
    roughness: 0.38,
    metalness: 0.72,
  });

  materials.rebarSteel = new THREE.MeshStandardMaterial({
    color: 0x454d57,
    roughness: 0.42,
    metalness: 0.82,
  });

  materials.brass = new THREE.MeshStandardMaterial({
    color: 0xcf9b3e,
    roughness: 0.24,
    metalness: 0.88,
  });

  materials.copperFlashing = new THREE.MeshStandardMaterial({
    color: 0xb06b42,
    roughness: 0.32,
    metalness: 0.78,
  });

  materials.vaporBarrier = new THREE.MeshStandardMaterial({
    color: 0x263342,
    roughness: 0.52,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  materials.accent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.38,
    metalness: 0.22,
  });

  materials.okGlow = new THREE.MeshStandardMaterial({
    color: 0x169c66,
    emissive: 0x0c5c3b,
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.14,
  });

  materials.failGlow = new THREE.MeshStandardMaterial({
    color: 0xd14334,
    emissive: 0x8f2419,
    emissiveIntensity: 0.38,
    roughness: 0.28,
    metalness: 0.14,
  });

  materials.laser = new THREE.MeshBasicMaterial({
    color: 0x16a36b,
  });

  materials.stringLine = new THREE.MeshBasicMaterial({
    color: 0xd98a1e,
  });

  materials.dimLine = new THREE.LineBasicMaterial({
    color: new THREE.Color(accentHex),
    transparent: true,
    opacity: 0.78,
  });

  materials.gravelStone = new THREE.MeshStandardMaterial({
    color: 0x7e8790,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });

  materials.geotextile = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  materials.soil = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: soilTex,
    roughness: 0.95,
    metalness: 0.0,
  });

  materials.mulch = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mulchTex,
    roughness: 0.92,
    metalness: 0.0,
  });

  materials.foliage = new THREE.MeshStandardMaterial({
    color: 0x34623e,
    roughness: 0.84,
    metalness: 0.0,
    flatShading: true,
  });

  materials.tapeBlade = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tapeTex,
    roughness: 0.34,
    metalness: 0.4,
    side: THREE.DoubleSide,
  });

  materials.concreteBag = new THREE.MeshStandardMaterial({
    color: 0xd4b68c,
    roughness: 0.88,
    metalness: 0.02,
  });

  materials.shinglePack = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.82,
    metalness: 0.06,
  });

  materials.mulchBag = new THREE.MeshStandardMaterial({
    color: 0x30583c,
    roughness: 0.72,
    metalness: 0.04,
  });

  materials.looseOverlay = new THREE.MeshStandardMaterial({
    color: 0x9aa4b0,
    roughness: 0.6,
    metalness: 0.05,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  materials.edgeLine = new THREE.LineBasicMaterial({
    color: 0x1a222b,
    transparent: true,
    opacity: 0.28,
  });

  materials.shadowTex = shadowTex;

  return {
    materials,
    syncAccent(hex) {
      if (!hex) return;
      materials.accent.color.set(hex);
      materials.dimLine.color.set(hex);
    },
    dispose() {
      Object.values(materials).forEach((m) => {
        if (m && typeof m.dispose === 'function') m.dispose();
      });
      textures.forEach((t) => {
        if (t && typeof t.dispose === 'function') t.dispose();
      });
    },
  };
}
