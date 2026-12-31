import * as THREE from 'three';

export const AIRFIELD_CONSTANTS = {
  FOOTPRINT: [360, 120],
  RUNWAY_SIZE: [320, 24],
  CLEARED_RADIUS: 180,
  PRESETS: {
    overview:    { pos: [145, 76, 136], target: [0, 6, 0] },
    runway:      { pos: [-168, 8.5, 4], target: [80, 3, 0] },
    hangar:      { pos: [-95, 5.2, -14], target: [-95, 3.6, -40] },
    tower:       { pos: [-18, 14.3, -24.5], target: [-18, 13.0, -37.5] },
    maintenance: { pos: [-55, 4.0, -21], target: [-55, 2.8, -38] },
    warehouse:   { pos: [42, 4.0, -21], target: [42, 2.8, -38] },
    crashed:     { pos: [-62, 7.6, 46], target: [-78, 1.9, 34] },
    fuel:        { pos: [118, 14.0, 38], target: [145, 5.0, 22] },
    vehicles:    { pos: [-44, 5.5, -10], target: [-46, 1.8, -20] },
    top:         { pos: [0, 240, 0.1], target: [0, 0, 0] }
  }
};

// =========================================================================
// Procedural noise, turbulence & canvas texture generators
// =========================================================================
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, oct = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02; amp *= 0.5;
  }
  return v;
}

function turbulence(x, y, oct = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * Math.abs(valueNoise(x * freq, y * freq) * 2 - 1);
    freq *= 2.1; amp *= 0.5;
  }
  return v;
}

function createProceduralPBRSet(baseHex, rustHex, scale = 12, isMetal = false) {
  const size = 256;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const aoC = document.createElement('canvas');
  colC.width = rghC.width = aoC.width = size;
  colC.height = rghC.height = aoC.height = size;
  const cCtx = colC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const aCtx = aoC.getContext('2d');
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aImg = aCtx.createImageData(size, size);

  const cA = new THREE.Color(baseHex);
  const cB = new THREE.Color(rustHex);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = fbm((x / size) * scale, (y / size) * scale, 4);
      const t = turbulence((x / size) * (scale * 0.7), (y / size) * (scale * 0.7), 3);
      const mix = Math.min(1, Math.max(0, t * 0.9 + (n - 0.5) * 0.5));
      cImg.data[i]     = Math.round((cA.r * (1 - mix) + cB.r * mix) * 255);
      cImg.data[i + 1] = Math.round((cA.g * (1 - mix) + cB.g * mix) * 255);
      cImg.data[i + 2] = Math.round((cA.b * (1 - mix) + cB.b * mix) * 255);
      cImg.data[i + 3] = 255;

      const rVal = isMetal ? (0.38 + mix * 0.52) : (0.72 + n * 0.25);
      const rv = Math.round(Math.min(1, rVal) * 255);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;

      const aoVal = Math.round((0.72 + n * 0.28) * 255);
      aImg.data[i] = aImg.data[i + 1] = aImg.data[i + 2] = aoVal;
      aImg.data[i + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const mkTex = (cnv, isSRGB = false) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.channel = 0;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: mkTex(colC, true),
    roughnessMap: mkTex(rghC, false),
    aoMap: mkTex(aoC, false),
    bumpMap: mkTex(rghC, false)
  };
}

function createRunwayTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#4a4744';
  ctx.fillRect(0, 0, c.width, c.height);

  for (let i = 0; i < 650; i++) {
    const px = Math.random() * c.width;
    const py = Math.random() * c.height;
    const pw = 10 + Math.random() * 75;
    const ph = 4 + Math.random() * 20;
    const warm = Math.random() > 0.55;
    ctx.fillStyle = warm ? 'rgba(138, 118, 86, 0.14)' : 'rgba(42, 40, 38, 0.18)';
    ctx.fillRect(px, py, pw, ph);
  }

  ctx.strokeStyle = 'rgba(28, 25, 22, 0.55)';
  ctx.lineWidth = 2;
  for (let x = 80; x < c.width; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 18, c.height);
    ctx.stroke();
  }
  for (let i = 0; i < 45; i++) {
    ctx.beginPath();
    let cx = Math.random() * c.width, cy = Math.random() * c.height;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 32;
      cy += (Math.random() - 0.5) * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(232, 222, 200, 0.72)';
  ctx.fillRect(28, 12, c.width - 56, 7);
  ctx.fillRect(28, c.height - 19, c.width - 56, 7);

  ctx.fillStyle = 'rgba(238, 226, 200, 0.78)';
  for (let x = 230; x < c.width - 230; x += 110) {
    ctx.fillRect(x, c.height / 2 - 4, 64, 8);
  }

  const drawKeys = (startX) => {
    for (let i = 0; i < 6; i++) {
      const y = 30 + i * 35;
      ctx.fillStyle = 'rgba(235, 226, 206, 0.78)';
      ctx.fillRect(startX, y, 76, 17);
    }
  };
  drawKeys(42);
  drawKeys(c.width - 118);

  ctx.save();
  ctx.fillStyle = 'rgba(236, 226, 206, 0.8)';
  ctx.font = '900 72px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(168, c.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('22', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(236, 226, 206, 0.8)';
  ctx.font = '900 72px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(c.width - 168, c.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('22', 0, 0);
  ctx.restore();

  const gTop = ctx.createLinearGradient(0, 0, 0, 34);
  gTop.addColorStop(0, 'rgba(155, 134, 98, 0.62)');
  gTop.addColorStop(1, 'rgba(155, 134, 98, 0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, c.width, 34);

  const gBot = ctx.createLinearGradient(0, c.height, 0, c.height - 34);
  gBot.addColorStop(0, 'rgba(155, 134, 98, 0.62)');
  gBot.addColorStop(1, 'rgba(155, 134, 98, 0)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, c.height - 34, c.width, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createCorrugatedTexture(base = '#7c7366', rust = '#5e3c28') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 3, 256);
    ctx.fillStyle = 'rgba(255,240,220,0.12)';
    ctx.fillRect(x + 3, 0, 2, 256);
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rust;
    ctx.globalAlpha = 0.08 + Math.random() * 0.24;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 44, 18 + Math.random() * 68);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChainLinkTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(130, 122, 110, 0.9)';
  ctx.lineWidth = 3;
  const step = 16;
  for (let i = -128; i < 256; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 128); ctx.lineTo(i + 128, 0); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindsockTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  const cols = ['#d95626', '#f2e8d5'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = cols[i % 2];
    ctx.fillRect(i * (256 / 6), 0, 256 / 6 + 1, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAircraftSkinPBR(baseHex = '#b2a898', grimeHex = '#524234', weathered = false) {
  const size = 256;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const aoC = document.createElement('canvas');
  [colC, rghC, bmpC, aoC].forEach((c) => { c.width = c.height = size; });
  const cCtx = colC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const aCtx = aoC.getContext('2d');

  cCtx.fillStyle = baseHex; cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = weathered ? '#9e9e9e' : '#585858'; rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888'; bCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#f2f2f2'; aCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 4) {
      const n = fbm(x * 0.04, y * 0.04, 3);
      const t = turbulence(x * 0.055 + 7, y * 0.03 + 2, 3);
      if (t > (weathered ? 0.34 : 0.48)) {
        cCtx.fillStyle = grimeHex;
        cCtx.globalAlpha = weathered ? (t - 0.32) * 0.55 : (t - 0.46) * 0.25;
        cCtx.fillRect(x, y, 4, 2);
        rCtx.fillStyle = '#d8d8d8';
        rCtx.globalAlpha = 0.38;
        rCtx.fillRect(x, y, 4, 2);
      } else if (n > 0.55) {
        cCtx.fillStyle = '#d8d0c0';
        cCtx.globalAlpha = 0.08;
        cCtx.fillRect(x, y, 4, 2);
      }
    }
  }
  cCtx.globalAlpha = 1; rCtx.globalAlpha = 1;

  const panels = [0, 64, 128, 192];
  panels.forEach((p) => {
    cCtx.fillStyle = 'rgba(30,24,18,0.45)'; cCtx.fillRect(0, p, size, 2);
    bCtx.fillStyle = '#2a2a2a'; bCtx.fillRect(0, p, size, 2);
    aCtx.fillStyle = '#787878'; aCtx.fillRect(0, p - 1, size, 4);
    rCtx.fillStyle = '#c8c8c8'; rCtx.fillRect(0, p, size, 3);
    cCtx.fillStyle = 'rgba(30,24,18,0.4)'; cCtx.fillRect(p, 0, 2, size);
    bCtx.fillStyle = '#2a2a2a'; bCtx.fillRect(p, 0, 2, size);
    aCtx.fillStyle = '#808080'; aCtx.fillRect(p - 1, 0, 4, size);
    for (let r = 8; r < size; r += 10) {
      bCtx.fillStyle = '#e5e5e5';
      bCtx.fillRect(r, p + 5, 2, 2);
      bCtx.fillRect(p + 5, r, 2, 2);
      aCtx.fillStyle = '#b4b4b4';
      aCtx.fillRect(r, p + 5, 2, 2);
      cCtx.fillStyle = 'rgba(40,34,28,0.32)';
      cCtx.fillRect(r, p + 5, 2, 2);
    }
  });

  for (let i = 0; i < (weathered ? 28 : 12); i++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    const grad = cCtx.createLinearGradient(sx, sy, sx + 48, sy);
    grad.addColorStop(0, weathered ? 'rgba(26,20,14,0.5)' : 'rgba(45,35,24,0.22)');
    grad.addColorStop(1, 'rgba(26,20,14,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(sx, sy, 48, 3 + Math.random() * 6);
  }

  const mk = (cnv, srgb) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.channel = 0;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: mk(colC, true), roughnessMap: mk(rghC, false), bumpMap: mk(bmpC, false), aoMap: mk(aoC, false) };
}

function createCratePBR(isCardboard = false) {
  const s = 256;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const aoC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  [colC, bmpC, aoC, rghC].forEach((c) => { c.width = c.height = s; });
  const cCtx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const aCtx = aoC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  if (!isCardboard) {
    cCtx.fillStyle = '#9c7546'; cCtx.fillRect(0, 0, s, s);
    bCtx.fillStyle = '#888888'; bCtx.fillRect(0, 0, s, s);
    aCtx.fillStyle = '#e8e8e8'; aCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#dcdcdc'; rCtx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      cCtx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,230,190,0.06)';
      cCtx.fillRect(0, y, s, 31);
      cCtx.fillStyle = 'rgba(42,26,12,0.6)'; cCtx.fillRect(0, y, s, 2);
      bCtx.fillStyle = '#202020'; bCtx.fillRect(0, y, s, 2);
      aCtx.fillStyle = '#707070'; aCtx.fillRect(0, y - 2, s, 6);
    }
    cCtx.strokeStyle = '#6a4b29'; cCtx.lineWidth = 22; cCtx.strokeRect(11, 11, s - 22, s - 22);
    cCtx.beginPath(); cCtx.moveTo(22, 22); cCtx.lineTo(s - 22, s - 22); cCtx.lineWidth = 14; cCtx.stroke();
    bCtx.strokeStyle = '#dedede'; bCtx.lineWidth = 22; bCtx.strokeRect(11, 11, s - 22, s - 22);
    aCtx.strokeStyle = '#909090'; aCtx.lineWidth = 28; aCtx.strokeRect(8, 8, s - 16, s - 16);
    cCtx.fillStyle = 'rgba(32,26,18,0.72)';
    cCtx.font = 'bold 28px monospace'; cCtx.textAlign = 'center';
    cCtx.fillText('AF-22', s / 2, 108);
    cCtx.font = 'bold 18px monospace';
    cCtx.fillText('CARGO', s / 2, 168);
    cCtx.fillStyle = '#2a221c';
    [[20,20],[s-20,20],[20,s-20],[s-20,s-20],[128,20],[128,s-20]].forEach(([nx, ny]) => cCtx.fillRect(nx-2, ny-2, 4, 4));
  } else {
    cCtx.fillStyle = '#b48f60'; cCtx.fillRect(0, 0, s, s);
    bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, s, s);
    aCtx.fillStyle = '#ececec'; aCtx.fillRect(0, 0, s, s);
    rCtx.fillStyle = '#eaeaea'; rCtx.fillRect(0, 0, s, s);
    cCtx.fillStyle = '#8f7249'; cCtx.fillRect(0, s / 2 - 12, s, 24);
    rCtx.fillStyle = '#8a8a8a'; rCtx.fillRect(0, s / 2 - 12, s, 24);
    cCtx.fillStyle = 'rgba(28,24,20,0.6)';
    cCtx.font = 'bold 16px monospace'; cCtx.fillText('FRAGILE ↑↑', 28, 66);
    cCtx.fillRect(156, 178, 68, 28);
    cCtx.fillStyle = '#f2ebd9'; cCtx.fillRect(160, 182, 60, 20);
    cCtx.fillStyle = '#1f1c18';
    for (let bx = 164; bx < 216; bx += 5) cCtx.fillRect(bx, 184, (bx % 2) + 2, 16);
  }

  const mk = (cnv, srgb) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.channel = 0;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: mk(colC, true), bumpMap: mk(bmpC, false), aoMap: mk(aoC, false), roughnessMap: mk(rghC, false) };
}

function createDrumPBR(baseHex, bandHex = '#d9b56a') {
  const s = 256;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  [colC, rghC, bmpC].forEach((c) => { c.width = c.height = s; });
  const cCtx = colC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const bCtx = bmpC.getContext('2d');

  cCtx.fillStyle = baseHex; cCtx.fillRect(0, 0, s, s);
  rCtx.fillStyle = '#8c8c8c'; rCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, s, s);
  cCtx.fillStyle = bandHex; cCtx.fillRect(0, 100, s, 54);
  cCtx.fillStyle = 'rgba(20,18,16,0.72)';
  cCtx.font = 'bold 20px monospace'; cCtx.fillText('FUEL / OIL', 52, 134);
  [62, 194].forEach((ry) => {
    bCtx.fillStyle = '#e0e0e0'; bCtx.fillRect(0, ry - 4, s, 8);
    cCtx.fillStyle = 'rgba(255,240,220,0.16)'; cCtx.fillRect(0, ry - 4, s, 3);
    cCtx.fillStyle = 'rgba(0,0,0,0.28)'; cCtx.fillRect(0, ry + 1, s, 3);
  });
  for (let i = 0; i < 42; i++) {
    cCtx.fillStyle = 'rgba(84,42,20,0.34)';
    const rx = Math.random() * s, ry = Math.random() * s;
    cCtx.fillRect(rx, ry, 5 + Math.random() * 14, 14 + Math.random() * 44);
    rCtx.fillStyle = '#e2e2e2';
    rCtx.fillRect(rx, ry, 6 + Math.random() * 12, 12 + Math.random() * 36);
  }
  const mk = (cnv, srgb) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.channel = 0;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: mk(colC, true), roughnessMap: mk(rghC, false), bumpMap: mk(bmpC, false) };
}

function createMetalPaintedPBR(baseHex = '#b53c2e', chipHex = '#a8a298') {
  const s = 256;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  [colC, rghC, bmpC].forEach((c) => { c.width = c.height = s; });
  const cCtx = colC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  cCtx.fillStyle = baseHex; cCtx.fillRect(0, 0, s, s);
  rCtx.fillStyle = '#7c7c7c'; rCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#888888'; bCtx.fillRect(0, 0, s, s);
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    const w = 3 + Math.random() * 18, h = 2 + Math.random() * 8;
    cCtx.fillStyle = i % 3 === 0 ? '#3e2e24' : chipHex;
    cCtx.globalAlpha = 0.52;
    cCtx.fillRect(x, y, w, h);
    rCtx.fillStyle = i % 3 === 0 ? '#dcdcdc' : '#323232';
    rCtx.fillRect(x, y, w, h);
    bCtx.fillStyle = '#505050';
    bCtx.fillRect(x, y, w, h);
  }
  cCtx.globalAlpha = 1;
  const mk = (cnv, srgb) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.channel = 0;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: mk(colC, true), roughnessMap: mk(rghC, false), bumpMap: mk(bmpC, false) };
}

function createTireTreadPBR() {
  const s = 128;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  [colC, bmpC].forEach((c) => { c.width = c.height = s; });
  const cCtx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  cCtx.fillStyle = '#24211e'; cCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#404040'; bCtx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 16) {
    cCtx.fillStyle = '#332f2a'; cCtx.fillRect(4, y + 3, s - 8, 9);
    bCtx.fillStyle = '#e0e0e0'; bCtx.fillRect(4, y + 3, s - 8, 9);
  }
  const mk = (cnv, srgb) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.channel = 0;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: mk(colC, true), bumpMap: mk(bmpC, false) };
}

function createInteriorFloorPBR() {
  const s = 256;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const aoC = document.createElement('canvas');
  [colC, rghC, aoC].forEach((c) => { c.width = c.height = s; });
  const cCtx = colC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const aCtx = aoC.getContext('2d');
  cCtx.fillStyle = '#7c766b'; cCtx.fillRect(0, 0, s, s);
  rCtx.fillStyle = '#c8c8c8'; rCtx.fillRect(0, 0, s, s);
  aCtx.fillStyle = '#e6e6e6'; aCtx.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) {
    const px = Math.random() * s, py = Math.random() * s;
    const n = Math.random();
    cCtx.fillStyle = n > 0.5 ? 'rgba(170,158,136,0.16)' : 'rgba(48,44,38,0.22)';
    cCtx.fillRect(px, py, 6 + Math.random() * 20, 6 + Math.random() * 20);
    if (n < 0.25) {
      rCtx.fillStyle = 'rgba(72,72,72,0.45)';
      rCtx.fillRect(px, py, 14, 14);
    }
  }
  [0, 128].forEach((j) => {
    cCtx.fillStyle = 'rgba(30,27,23,0.5)'; cCtx.fillRect(j, 0, 2, s); cCtx.fillRect(0, j, s, 2);
    aCtx.fillStyle = '#808080'; aCtx.fillRect(j - 1, 0, 4, s); aCtx.fillRect(0, j - 1, s, 4);
  });
  const mk = (cnv, srgb) => {
    const tex = new THREE.CanvasTexture(cnv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.channel = 0;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: mk(colC, true), roughnessMap: mk(rghC, false), aoMap: mk(aoC, false) };
}

function createToolWallTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a3d31'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#2d241d';
  for (let y = 10; y < 122; y += 10) for (let x = 10; x < 248; x += 10) ctx.fillRect(x, y, 2, 2);
  ctx.fillStyle = '#1e426e'; ctx.fillRect(166, 18, 72, 54);
  ctx.strokeStyle = 'rgba(200,232,255,0.85)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(172, 24, 60, 42);
  ctx.beginPath(); ctx.moveTo(178, 45); ctx.lineTo(224, 45); ctx.moveTo(201, 28); ctx.lineTo(201, 60); ctx.stroke();
  ctx.fillStyle = '#c8c0b4';
  [22, 38, 54].forEach((wx, i) => { ctx.fillRect(wx, 22, 5, 36 + i * 8); ctx.beginPath(); ctx.arc(wx + 2.5, 22, 6, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = '#b53c2e'; ctx.fillRect(82, 20, 7, 28); ctx.fillRect(96, 22, 7, 24);
  ctx.fillStyle = '#b0a89b'; ctx.fillRect(84, 48, 3, 24); ctx.fillRect(98, 46, 3, 20);
  ctx.fillStyle = '#8b6844'; ctx.fillRect(126, 26, 6, 48);
  ctx.fillStyle = '#404040'; ctx.fillRect(114, 18, 30, 12);
  ctx.fillStyle = '#b5aea3'; ctx.fillRect(26, 86, 98, 22);
  ctx.fillStyle = '#6c4928'; ctx.fillRect(120, 84, 24, 26);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConsolePanelTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1d1e'; ctx.fillRect(0, 0, 256, 96);
  for (let i = 0; i < 6; i++) {
    const cx = 24 + i * 40;
    ctx.strokeStyle = '#68747c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, 32, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = i % 2 === 0 ? '#55ff99' : '#ffb84d';
    ctx.beginPath(); ctx.moveTo(cx, 32); ctx.lineTo(cx + Math.cos(i * 1.1) * 9, 32 + Math.sin(i * 1.1) * 9); ctx.stroke();
  }
  ctx.fillStyle = '#0e3621'; ctx.fillRect(16, 60, 72, 22);
  ctx.fillStyle = '#42ff96'; ctx.font = 'bold 12px monospace'; ctx.fillText('118.50', 22, 75);
  ctx.fillStyle = '#361a0e'; ctx.fillRect(102, 60, 62, 22);
  ctx.fillStyle = '#ffaa3b'; ctx.fillText('ALT 42', 108, 75);
  for (let l = 0; l < 6; l++) {
    ctx.fillStyle = l === 1 ? '#ff4433' : l % 2 === 0 ? '#42ff8c' : '#ffbf40';
    ctx.beginPath(); ctx.arc(182 + l * 11, 70, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createExitSignTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#153b24'; ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = '#6bff9f'; ctx.lineWidth = 3; ctx.strokeRect(4, 4, 120, 40);
  ctx.fillStyle = '#9dffbf'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 64, 25);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function createHangarBannerTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#735a3e'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#a83c28'; ctx.fillRect(0, 18, 256, 14); ctx.fillRect(0, 96, 256, 14);
  ctx.fillStyle = '#efe1c4'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SQUADRON 22', 128, 64);
  ctx.font = 'bold 16px monospace'; ctx.fillText('HANGAR 01 — WEST', 128, 86);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function createMapBoardTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4c39e'; ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#6e5c42'; ctx.lineWidth = 2; ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = '#4a453f'; ctx.fillRect(26, 68, 204, 24);
  ctx.fillStyle = '#f0e2c6'; ctx.fillRect(36, 79, 184, 2);
  ctx.fillStyle = '#a83a28';
  [[64,44],[118,44],[164,44],[144,112]].forEach(([x,y]) => ctx.fillRect(x, y, 22, 14));
  ctx.fillStyle = '#c42e1b'; ctx.beginPath(); ctx.arc(118, 52, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2b241c'; ctx.font = 'bold 12px monospace'; ctx.fillText('RWY 22 LAYOUT', 18, 26);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function createLiveRadarCanvas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const blips = [[168, 84], [92, 162], [190, 152], [80, 96]];
  function update(elapsed) {
    ctx.fillStyle = 'rgba(4, 24, 14, 0.24)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(56, 242, 139, 0.45)'; ctx.lineWidth = 1.5;
    for (let r = 30; r <= 112; r += 27) { ctx.beginPath(); ctx.arc(128, 128, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(14, 128); ctx.lineTo(242, 128); ctx.moveTo(128, 14); ctx.lineTo(128, 242); ctx.stroke();
    const ang = elapsed * 1.45;
    ctx.strokeStyle = '#9dffbf'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + Math.cos(ang) * 112, 128 + Math.sin(ang) * 112); ctx.stroke();
    blips.forEach(([bx, by]) => {
      const bAng = Math.atan2(by - 128, bx - 128);
      const diff = Math.abs(Math.sin((ang - bAng) * 0.5));
      if (diff < 0.25) {
        ctx.fillStyle = '#c2ffd6';
        ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    });
    tex.needsUpdate = true;
  }
  update(0);
  return { texture: tex, update };
}

function createDecalTexture(kind = 'oil') {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  if (kind === 'oil' || kind === 'scorch') {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    g.addColorStop(0, kind === 'oil' ? 'rgba(14,12,10,0.92)' : 'rgba(22,18,14,0.88)');
    g.addColorStop(0.65, kind === 'oil' ? 'rgba(28,22,16,0.55)' : 'rgba(42,32,24,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(64 + (hash2(i, 3.1) - 0.5) * 28, 64 + (hash2(4.2, i) - 0.5) * 24, 24 + hash2(i, 7) * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tracks') {
    ctx.fillStyle = 'rgba(22,19,16,0.55)';
    for (let y = 4; y < 124; y += 12) {
      ctx.fillRect(22, y, 16, 6);
      ctx.fillRect(90, y, 16, 6);
    }
  } else if (kind === 'roundel') {
    ctx.strokeStyle = 'rgba(38,48,68,0.85)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(64, 64, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(232,222,200,0.82)';
    ctx.beginPath(); ctx.arc(64, 64, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(162,56,42,0.86)';
    ctx.beginPath(); ctx.arc(64, 64, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(232,222,200,0.82)';
    ctx.fillRect(8, 56, 112, 16);
  } else if (kind === 'bullet') {
    for (let i = 0; i < 9; i++) {
      const bx = 26 + hash2(i * 3.1, 1) * 76, by = 26 + hash2(2, i * 4.7) * 76;
      ctx.fillStyle = 'rgba(24,18,12,0.85)'; ctx.beginPath(); ctx.arc(bx, by, 3 + hash2(i, 2) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(155,148,136,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Abandoned Airfield — complete 360 x 120 m compound with 320 x 24 m Runway 22,
 * 4 walk-in interiors (Quonset Hangars, Control Tower, Maintenance Building, Warehouse),
 * 3 crashed planes, radar dome, watchtowers, fuel tank farm, vehicles, WFC ruins,
 * procedural PBR textures, Verlet cloth, dust/spark/smoke particles, and rigged guard.
 */
export function createAirfield(options = {}) {
  const includeTerrain = options.includeTerrain ?? true;
  const includeAmbientDust = options.includeAmbientDust ?? true;
  const decorate = options.decorate || (m => m);

  const mkMat = (hex, rough = 0.86, metal = 0.06, opts = {}) =>
    decorate(new THREE.MeshStandardMaterial({
      color: hex,
      roughness: rough,
      metalness: metal,
      flatShading: true,
      ...opts
    }));

  const pbrRust = createProceduralPBRSet(0x7c7265, 0x5c3e2c, 8, true);
  const pbrConcrete = createProceduralPBRSet(0x948c7e, 0x665e53, 10, false);
  const pbrWood = createProceduralPBRSet(0x87623d, 0x4f3822, 12, false);
  const pbrPlane = createAircraftSkinPBR('#b8afa0', '#5a4938', false);
  const pbrPlaneCrash = createAircraftSkinPBR('#928674', '#382a20', true);
  const pbrCrate = createCratePBR(false);
  const pbrCardboard = createCratePBR(true);
  const pbrDrumBrown = createDrumPBR('#6e4f3a', '#d9b56a');
  const pbrDrumBlue = createDrumPBR('#465d6e', '#e2d7c2');
  const pbrDrumRed = createDrumPBR('#8a3a2d', '#e5c158');
  const pbrRedTool = createMetalPaintedPBR('#b53c2e', '#a8a298');
  const pbrForklift = createMetalPaintedPBR('#d98626', '#9e978e');
  const pbrTire = createTireTreadPBR();
  const pbrFloorInt = createInteriorFloorPBR();
  const toolWallTex = createToolWallTexture();
  const consoleTex = createConsolePanelTexture();
  const exitSignTex = createExitSignTexture();
  const mapBoardTex = createMapBoardTexture();
  const bannerTex = createHangarBannerTexture();
  const liveRadar = createLiveRadarCanvas();
  const corrTex = createCorrugatedTexture('#7b7265', '#5d3926');
  const chainTex = createChainLinkTexture();
  const DECAL_TEX = {
    oil: createDecalTexture('oil'),
    scorch: createDecalTexture('scorch'),
    tracks: createDecalTexture('tracks'),
    roundel: createDecalTexture('roundel'),
    bullet: createDecalTexture('bullet')
  };

  const MAT = {
    ground:      mkMat(0x9b8662, 0.96, 0.0),
    dirt:        mkMat(0x887250, 0.98, 0.0),
    grass:       mkMat(0x5e6b3f, 0.95, 0.0, { emissive: 0x1b240b, emissiveIntensity: 0.14 }),
    grassDark:   mkMat(0x465432, 0.95, 0.0, { emissive: 0x121908, emissiveIntensity: 0.12 }),
    asphalt:     mkMat(0x4a4846, 0.92, 0.02),
    concrete:    decorate(new THREE.MeshStandardMaterial({ map: pbrConcrete.map, roughnessMap: pbrConcrete.roughnessMap, aoMap: pbrConcrete.aoMap, bumpMap: pbrConcrete.bumpMap, bumpScale: 0.08, roughness: 0.9, metalness: 0.03 })),
    interiorConcrete: decorate(new THREE.MeshStandardMaterial({ map: pbrFloorInt.map, roughnessMap: pbrFloorInt.roughnessMap, aoMap: pbrFloorInt.aoMap, bumpMap: pbrFloorInt.roughnessMap, bumpScale: 0.06, roughness: 0.86, metalness: 0.04 })),
    concreteDk:  mkMat(0x69635a, 0.92, 0.02),
    wallStucco:  decorate(new THREE.MeshStandardMaterial({ color: 0xc2b2a2, map: pbrConcrete.map, roughnessMap: pbrConcrete.roughnessMap, aoMap: pbrConcrete.aoMap, bumpMap: pbrConcrete.bumpMap, bumpScale: 0.08, roughness: 0.88 })),
    wallDark:    decorate(new THREE.MeshStandardMaterial({ color: 0x857867, map: pbrConcrete.map, roughnessMap: pbrConcrete.roughnessMap, roughness: 0.92 })),
    metalRust:   decorate(new THREE.MeshStandardMaterial({ map: pbrRust.map, roughnessMap: pbrRust.roughnessMap, aoMap: pbrRust.aoMap, bumpMap: pbrRust.bumpMap, bumpScale: 0.12, roughness: 0.72, metalness: 0.42 })),
    corrugated:  decorate(new THREE.MeshStandardMaterial({ map: corrTex, roughnessMap: pbrRust.roughnessMap, aoMap: pbrRust.aoMap, bumpMap: pbrRust.bumpMap, bumpScale: 0.14, roughness: 0.68, metalness: 0.44, side: THREE.DoubleSide })),
    metalSheet:  decorate(new THREE.MeshStandardMaterial({ color: 0x8f887d, roughnessMap: pbrRust.roughnessMap, bumpMap: pbrRust.bumpMap, bumpScale: 0.05, roughness: 0.48, metalness: 0.62 })),
    metalDark:   decorate(new THREE.MeshStandardMaterial({ color: 0x4b4742, roughnessMap: pbrRust.roughnessMap, roughness: 0.52, metalness: 0.64 })),
    wood:        decorate(new THREE.MeshStandardMaterial({ map: pbrWood.map, roughnessMap: pbrWood.roughnessMap, aoMap: pbrWood.aoMap, bumpMap: pbrWood.bumpMap, bumpScale: 0.09, roughness: 0.86 })),
    woodDark:    mkMat(0x594028, 0.9, 0.0),
    crate:       decorate(new THREE.MeshStandardMaterial({ map: pbrCrate.map, roughnessMap: pbrCrate.roughnessMap, aoMap: pbrCrate.aoMap, bumpMap: pbrCrate.bumpMap, bumpScale: 0.1, roughness: 0.86 })),
    cardboard:   decorate(new THREE.MeshStandardMaterial({ map: pbrCardboard.map, roughnessMap: pbrCardboard.roughnessMap, aoMap: pbrCardboard.aoMap, bumpMap: pbrCardboard.bumpMap, bumpScale: 0.06, roughness: 0.92 })),
    tentCanvas:  mkMat(0x706c4b, 0.92, 0.0, { emissive: 0x3b3519, emissiveIntensity: 0.18, side: THREE.DoubleSide }),
    tarpSSS:     decorate(new THREE.MeshStandardMaterial({ color: 0x6f7553, emissive: 0x5c5222, emissiveIntensity: 0.24, roughness: 0.88, transparent: true, opacity: 0.93, side: THREE.DoubleSide })),
    planeBody:   decorate(new THREE.MeshStandardMaterial({ map: pbrPlane.map, roughnessMap: pbrPlane.roughnessMap, aoMap: pbrPlane.aoMap, bumpMap: pbrPlane.bumpMap, bumpScale: 0.11, roughness: 0.48, metalness: 0.68, flatShading: false })),
    planeBodyCrash: decorate(new THREE.MeshStandardMaterial({ map: pbrPlaneCrash.map, roughnessMap: pbrPlaneCrash.roughnessMap, aoMap: pbrPlaneCrash.aoMap, bumpMap: pbrPlaneCrash.bumpMap, bumpScale: 0.15, roughness: 0.68, metalness: 0.52, flatShading: false })),
    planeStripe: decorate(new THREE.MeshStandardMaterial({ color: 0x6e543c, roughnessMap: pbrPlane.roughnessMap, bumpMap: pbrPlane.bumpMap, bumpScale: 0.06, roughness: 0.62, metalness: 0.28, flatShading: false })),
    planeGlassIntact: decorate(new THREE.MeshPhysicalMaterial({ color: 0x8fb8c4, roughness: 0.1, metalness: 0.12, transparent: true, opacity: 0.34, reflectivity: 0.9, side: THREE.DoubleSide })),
    planeGlassBroken: decorate(new THREE.MeshStandardMaterial({ color: 0x5c686b, roughness: 0.58, metalness: 0.18, transparent: true, opacity: 0.45, side: THREE.DoubleSide })),
    redTool:     decorate(new THREE.MeshStandardMaterial({ map: pbrRedTool.map, roughnessMap: pbrRedTool.roughnessMap, bumpMap: pbrRedTool.bumpMap, bumpScale: 0.08, roughness: 0.45, metalness: 0.48 })),
    forklift:    decorate(new THREE.MeshStandardMaterial({ map: pbrForklift.map, roughnessMap: pbrForklift.roughnessMap, bumpMap: pbrForklift.bumpMap, bumpScale: 0.08, roughness: 0.48, metalness: 0.45 })),
    sandbag:     mkMat(0xa8936e, 0.96, 0.0),
    glass:       mkMat(0x7ca3ad, 0.12, 0.28, { transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
    military:    mkMat(0x6b6546, 0.78, 0.14),
    tire:        decorate(new THREE.MeshStandardMaterial({ map: pbrTire.map, bumpMap: pbrTire.bumpMap, bumpScale: 0.14, roughness: 0.92, metalness: 0.04 })),
    barrel:      decorate(new THREE.MeshStandardMaterial({ map: pbrDrumBrown.map, roughnessMap: pbrDrumBrown.roughnessMap, bumpMap: pbrDrumBrown.bumpMap, bumpScale: 0.09, roughness: 0.58, metalness: 0.44 })),
    barrelBlue:  decorate(new THREE.MeshStandardMaterial({ map: pbrDrumBlue.map, roughnessMap: pbrDrumBlue.roughnessMap, bumpMap: pbrDrumBlue.bumpMap, bumpScale: 0.09, roughness: 0.58, metalness: 0.44 })),
    barrelRed:   decorate(new THREE.MeshStandardMaterial({ map: pbrDrumRed.map, roughnessMap: pbrDrumRed.roughnessMap, bumpMap: pbrDrumRed.bumpMap, bumpScale: 0.09, roughness: 0.58, metalness: 0.42 })),
    hazard:      mkMat(0xd9a12b, 0.68, 0.16),
    lampGlow:    decorate(new THREE.MeshStandardMaterial({ color: 0xffd68a, emissive: 0xffb142, emissiveIntensity: 2.3, roughness: 0.2 })),
    tubeGlow:    decorate(new THREE.MeshStandardMaterial({ color: 0xf4ffe8, emissive: 0xcff5d2, emissiveIntensity: 2.0, roughness: 0.2 })),
    navRed:      decorate(new THREE.MeshStandardMaterial({ color: 0xff4c3d, emissive: 0xff2211, emissiveIntensity: 2.6, roughness: 0.2 })),
    navGreen:    decorate(new THREE.MeshStandardMaterial({ color: 0x4dff7d, emissive: 0x1aff59, emissiveIntensity: 2.6, roughness: 0.2 })),
    beaconRed:   decorate(new THREE.MeshStandardMaterial({ color: 0xff5a4a, emissive: 0xff2b1c, emissiveIntensity: 2.6, roughness: 0.2 })),
    beaconAmber: decorate(new THREE.MeshStandardMaterial({ color: 0xffbf47, emissive: 0xff9900, emissiveIntensity: 2.5, roughness: 0.2 })),
    radarScreen: decorate(new THREE.MeshStandardMaterial({ map: liveRadar.texture, emissive: 0x34e07c, emissiveMap: liveRadar.texture, emissiveIntensity: 1.7, roughness: 0.28 })),
    consolePanel:decorate(new THREE.MeshStandardMaterial({ map: consoleTex, emissive: 0xffffff, emissiveMap: consoleTex, emissiveIntensity: 1.15, roughness: 0.35 })),
    exitSign:    decorate(new THREE.MeshStandardMaterial({ map: exitSignTex, emissive: 0x55ff99, emissiveMap: exitSignTex, emissiveIntensity: 1.5, roughness: 0.25 })),
    toolWall:    decorate(new THREE.MeshStandardMaterial({ map: toolWallTex, roughness: 0.85 })),
    mapBoard:    decorate(new THREE.MeshStandardMaterial({ map: mapBoardTex, roughness: 0.88 })),
    bannerCloth: decorate(new THREE.MeshStandardMaterial({ map: bannerTex, emissive: 0x261a10, emissiveIntensity: 0.16, roughness: 0.9, side: THREE.DoubleSide })),
    fenceMesh:   decorate(new THREE.MeshStandardMaterial({ map: chainTex, alphaTest: 0.25, transparent: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 }))
  };

  // Interior Mapping shader for parallax fake rooms behind shack windows
  const interiorWinMat = new THREE.ShaderMaterial({
    uniforms: { uWarmth: { value: 0.9 } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vViewPos;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uWarmth; varying vec2 vUv; varying vec3 vViewPos;
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        vec2 parallax = p + normalize(vViewPos).xy * 0.22;
        float frame = step(0.82, max(abs(parallax.x), abs(parallax.y)));
        float mullion = step(0.92, 1.0 - abs(p.x)) + step(0.92, 1.0 - abs(p.y));
        vec3 room = mix(vec3(0.24, 0.19, 0.15), vec3(0.95, 0.72, 0.42) * uWarmth, 0.42 * (1.0 - clamp(length(parallax), 0.0, 1.0)));
        vec3 col = mix(room, vec3(0.08, 0.07, 0.06), max(frame * 0.72, clamp(mullion, 0.0, 1.0) * 0.8));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  function box(w, h, d, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  }

  function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    return m;
  }

  function addShadow(obj) {
    obj.traverse((c) => {
      if (c.isMesh && !c.userData.noShadow) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return obj;
  }

  // Registries for airfield.anim.js
  const flowMaterials = [];
  const verletCloths = [];
  const localDustSystems = [];
  const sparkEmitters = [];
  const volumetricCones = [];
  let towerSearchlightPivot = null;
  let forkliftBeaconPivot = null;
  let crashFireCore = null;

  function displaceMeshVertices(mesh, amp = 0.28, freq = 1.6, seed = 1.7) {
    const geo = mesh.geometry.clone();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = fbm(vx * freq + seed, vz * freq + vy * freq * 0.7, 3) - 0.5;
      const dent = (turbulence(vx * freq * 1.4, vy * freq + vz, 2) - 0.35) * amp;
      pos.setXYZ(i, vx + n * amp * 0.55, vy + dent, vz + n * amp * 0.4);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    mesh.geometry = geo;
  }

  function addAlphaDecal(parent, x, y, z, w, d, kind = 'oil', opacity = 0.72, rotX = -Math.PI / 2, rotZ = 0, rotY = 0) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: DECAL_TEX[kind] || DECAL_TEX.oil,
        transparent: true, opacity, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide
      })
    );
    m.position.set(x, y, z);
    m.rotation.set(rotX, rotY, rotZ);
    m.userData.noShadow = true;
    parent.add(m);
    return m;
  }

  function addFlowPuddle(parent, x, y, z, w, d, baseHex = 0x16191e, sheenHex = 0x4b7485) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uBase: { value: new THREE.Color(baseHex) },
        uSheen: { value: new THREE.Color(sheenHex) }
      },
      vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform vec3 uBase; uniform vec3 uSheen; varying vec2 vUv;
        void main(){
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p);
          float edge = smoothstep(0.95, 0.45, d);
          vec2 flow = vec2(sin(p.y * 7.0 + uTime * 2.0), cos(p.x * 7.0 - uTime * 1.6)) * 0.05;
          float irid = 0.5 + 0.5 * sin(length(p + flow) * 16.0 - uTime * 2.4);
          vec3 oil = mix(uBase, uSheen * (0.7 + 0.3 * sin(p.x * 6.0 + uTime)), irid * 0.52);
          gl_FragColor = vec4(oil, edge * 0.82);
        }
      `
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.userData.noShadow = true;
    parent.add(m);
    flowMaterials.push(mat);
    return m;
  }

  function addVolumetricShaft(parent, x, y, z, rTop, rBot, h, rotX, rotZ, colorHex, baseOp, kind = 'sun') {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: baseOp,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 14, 1, true), mat);
    cone.position.set(x, y, z);
    cone.rotation.set(rotX, 0, rotZ);
    cone.userData = { noShadow: true, baseOp, kind };
    parent.add(cone);
    volumetricCones.push(cone);
    return cone;
  }

  function addVerletCloth(parent, { cols = 7, rows = 5, spacing = 0.38, x = 0, y = 4, z = 0, mat, pinMode = 'top', orient = 'xy', wind = [0.008, -0.006, 0.008], sway = 0.014, phase = 0 }) {
    const geo = new THREE.PlaneGeometry(spacing * (cols - 1), spacing * (rows - 1), cols - 1, rows - 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.userData.noShadow = true;
    parent.add(mesh);
    const pts = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx = orient === 'xy' ? (x + c * spacing) : x;
        const lz = orient === 'xy' ? z : (z + c * spacing);
        const ly = y - r * spacing;
        const pinned = (pinMode === 'top' && r === 0) || (pinMode === 'left' && c === 0);
        pts.push({ x: lx, y: ly, z: lz, ox: lx, oy: ly, oz: lz, pin: pinned });
      }
    }
    const links = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1) links.push([i, i + 1, spacing]);
        if (r < rows - 1) links.push([i, i + cols, spacing]);
      }
    }
    verletCloths.push({ geo, pts, links, wind, sway, phase });
    return mesh;
  }

  function addInteriorDust(parent, w, h, d, cy, count = 65, colorHex = 0xffe8bd, size = 0.16) {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * w;
      arr[i * 3 + 1] = cy + (Math.random() - 0.5) * h;
      arr[i * 3 + 2] = (Math.random() - 0.5) * d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: colorHex, size, transparent: true, opacity: 0.62, depthWrite: false }));
    pts.userData.noShadow = true;
    parent.add(pts);
    localDustSystems.push({ geo, w, h, d, cy, count });
  }

  function addSparkEmitter(parent, ox, oy, oz, count = 18, colorHex = 0xffc85a, spread = 2.6, interval = 1.6, phase = 0) {
    const arr = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      arr[i * 3] = ox; arr[i * 3 + 1] = oy; arr[i * 3 + 2] = oz;
      vel.push(new THREE.Vector3(0, 0, 0));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: colorHex, size: 0.22, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.userData.noShadow = true;
    pts.visible = false;
    parent.add(pts);
    sparkEmitters.push({ ox, oy, oz, geo, pts, vel, life: -phase, interval, spread, count });
  }

  function addHangingLamp(parent, x, y, z, lightColor = 0xffcb80, intensity = 14, dist = 22) {
    parent.add(cyl(0.03, 0.03, 1.2, 5, MAT.metalDark, x, y + 0.6, z));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.28, 8, 1, true), MAT.metalDark);
    shade.position.set(x, y, z);
    parent.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), MAT.lampGlow);
    bulb.position.set(x, y - 0.1, z);
    bulb.userData.noShadow = true;
    parent.add(bulb);
    const pt = new THREE.PointLight(lightColor, intensity, dist, 1.7);
    pt.position.set(x, y - 0.45, z);
    parent.add(pt);
    addVolumetricShaft(parent, x, y - 2.3, z, 0.3, 2.7, 4.4, 0, 0, lightColor, 0.045, 'lamp');
  }

  function addFluorescentTube(parent, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(2.6, 0.1, 0.26, MAT.metalDark, 0, 0.06, 0));
    const t = box(2.45, 0.08, 0.12, MAT.tubeGlow, 0, 0, 0);
    t.userData.noShadow = true;
    g.add(t);
    g.position.set(x, y, z); g.rotation.y = rotY;
    parent.add(g);
  }

  function createGasCylinders(x, y, z) {
    const g = new THREE.Group();
    g.add(box(0.9, 0.08, 0.6, MAT.metalDark, 0, 0.04, 0));
    g.add(cyl(0.16, 0.16, 1.45, 10, mkMat(0x2f5e42, 0.45, 0.45), -0.22, 0.78, 0));
    g.add(cyl(0.14, 0.14, 1.15, 10, MAT.barrelRed, 0.22, 0.62, 0));
    g.add(cyl(0.05, 0.05, 0.18, 6, MAT.hazard, -0.22, 1.56, 0));
    g.add(cyl(0.05, 0.05, 0.18, 6, MAT.hazard, 0.22, 1.26, 0));
    g.position.set(x, y, z);
    return addShadow(g);
  }

  function createEngineStand(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(1.5, 0.1, 0.14, MAT.redTool, 0, 0.12, -0.55));
    g.add(box(1.5, 0.1, 0.14, MAT.redTool, 0, 0.12, 0.55));
    g.add(box(0.16, 1.15, 0.16, MAT.redTool, 0, 0.65, -0.42));
    g.add(box(0.95, 0.68, 0.85, MAT.metalSheet, 0, 1.05, 0.08));
    for (let i = -0.3; i <= 0.3; i += 0.3) {
      g.add(cyl(0.1, 0.1, 0.25, 8, MAT.metalDark, i, 1.46, 0.08));
    }
    g.position.set(x, y, z); g.rotation.y = rotY;
    return addShadow(g);
  }

  function createCrewLadder(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    [[-0.36, 0], [0.36, 0]].forEach(([lx, lz]) => {
      const rail = box(0.06, 2.55, 0.06, MAT.hazard, lx, 1.22, lz);
      rail.rotation.x = -0.28;
      g.add(rail);
    });
    for (let s = 0; s < 7; s++) {
      g.add(box(0.76, 0.04, 0.16, MAT.metalDark, 0, 0.3 + s * 0.31, -0.22 + s * 0.09));
    }
    g.add(box(0.82, 0.08, 0.55, MAT.hazard, 0, 2.38, 0.36));
    g.position.set(x, y, z); g.rotation.y = rotY;
    return addShadow(g);
  }

  function createSmallDeskProps(parent, x, y, z) {
    parent.add(box(0.28, 0.03, 0.38, MAT.cardboard, x - 0.35, y + 0.02, z + 0.1));
    parent.add(cyl(0.06, 0.055, 0.12, 8, mkMat(0xe8e2d8, 0.35), x + 0.35, y + 0.06, z - 0.1));
    parent.add(cyl(0.08, 0.1, 0.04, 8, MAT.metalDark, x + 0.05, y + 0.02, z - 0.18));
    parent.add(cyl(0.02, 0.02, 0.34, 6, MAT.metalDark, x + 0.05, y + 0.2, z - 0.18));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), MAT.lampGlow);
    bulb.position.set(x + 0.05, y + 0.38, z - 0.12);
    bulb.userData.noShadow = true;
    parent.add(bulb);
  }

  function createCrate(w = 1.2, h = 1.1, d = 1.2, mat = MAT.crate) {
    const g = new THREE.Group();
    g.add(box(w, h, d, mat, 0, h / 2, 0));
    g.add(box(w + 0.06, 0.08, d + 0.06, MAT.woodDark, 0, 0.08, 0));
    g.add(box(w + 0.06, 0.08, d + 0.06, MAT.woodDark, 0, h - 0.08, 0));
    return addShadow(g);
  }

  function createPallet(x = 0, z = 0) {
    const g = new THREE.Group();
    for (let i = -0.5; i <= 0.5; i += 0.5) g.add(box(1.5, 0.12, 0.12, MAT.woodDark, 0, 0.06, i));
    for (let i = -0.55; i <= 0.55; i += 0.275) g.add(box(1.5, 0.05, 0.18, MAT.wood, 0, 0.145, i));
    g.position.set(x, 0, z);
    return addShadow(g);
  }

  function createBarrel(mat = MAT.barrel, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.add(cyl(0.32, 0.32, 0.92, 10, mat, 0, 0.46, 0));
    g.add(cyl(0.34, 0.34, 0.05, 10, MAT.metalDark, 0, 0.22, 0));
    g.add(cyl(0.34, 0.34, 0.05, 10, MAT.metalDark, 0, 0.7, 0));
    g.position.set(x, y, z);
    return addShadow(g);
  }

  function createWorkbench(w = 3.2, d = 1.0, x = 0, z = 0, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(w, 0.12, d, MAT.wood, 0, 0.92, 0));
    g.add(box(w - 0.2, 0.08, d - 0.15, MAT.woodDark, 0, 0.32, 0));
    [[-w/2+0.12, -d/2+0.12],[w/2-0.12, -d/2+0.12],[-w/2+0.12, d/2-0.12],[w/2-0.12, d/2-0.12]].forEach(([lx, lz]) => {
      g.add(box(0.12, 0.9, 0.12, MAT.metalDark, lx, 0.45, lz));
    });
    g.add(box(0.28, 0.22, 0.22, MAT.metalDark, -w/2 + 0.4, 1.08, d/2 - 0.2));
    g.add(box(0.55, 0.24, 0.28, MAT.redTool, w/2 - 0.65, 1.1, 0));
    g.add(cyl(0.07, 0.08, 0.22, 8, MAT.hazard, -w/2 + 0.95, 1.08, -0.18));
    createSmallDeskProps(g, 0.05, 0.98, 0.05);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createShelfRack(w = 3.4, h = 4.2, d = 1.2, tiers = 4, populate = true) {
    const g = new THREE.Group();
    [[-w/2, -d/2],[w/2, -d/2],[-w/2, d/2],[w/2, d/2]].forEach(([px, pz]) => {
      g.add(box(0.1, h, 0.1, MAT.metalDark, px, h / 2, pz));
    });
    for (let t = 0; t < tiers; t++) {
      const ty = 0.45 + t * ((h - 0.7) / Math.max(1, tiers - 1));
      g.add(box(w, 0.07, d, MAT.metalSheet, 0, ty, 0));
      if (populate) {
        const count = 2 + Math.floor(hash2(w + t * 3.1, ty * 7.2) * 2);
        for (let c = 0; c < count; c++) {
          const bw = 0.55 + hash2(t, c * 4.7) * 0.4;
          const bh = 0.45 + hash2(c, t * 5.3) * 0.35;
          const bx = -w/2 + 0.55 + c * ((w - 1.1) / Math.max(1, count - 1));
          const mat = (t + c) % 3 === 0 ? MAT.crate : (t + c) % 3 === 1 ? MAT.cardboard : MAT.barrelBlue;
          if (mat === MAT.barrelBlue) g.add(cyl(0.24, 0.24, bh, 8, mat, bx, ty + 0.035 + bh/2, 0));
          else g.add(box(bw, bh, d * 0.72, mat, bx, ty + 0.035 + bh/2, 0));
        }
      }
    }
    return addShadow(g);
  }

  function createChair(x = 0, y = 0, z = 0, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(0.5, 0.07, 0.5, MAT.metalDark, 0, 0.48, 0));
    g.add(box(0.5, 0.52, 0.07, MAT.metalDark, 0, 0.74, -0.22));
    [[-0.2,-0.2],[0.2,-0.2],[-0.2,0.2],[0.2,0.2]].forEach(([lx, lz]) => {
      g.add(cyl(0.03, 0.03, 0.48, 6, MAT.metalSheet, lx, 0.24, lz));
    });
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createConcreteBarrier(x, z, rotY = 0, broken = false) {
    const g = new THREE.Group();
    g.add(box(broken ? 2.4 : 3.2, 0.32, 0.72, MAT.concreteDk, 0, 0.16, 0));
    g.add(box(broken ? 2.2 : 3.1, 0.72, 0.42, MAT.concrete, 0, 0.66, 0));
    if (broken) g.add(box(0.55, 0.35, 0.48, MAT.concreteDk, 1.55, 0.18, 0.22));
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  const worldGroup = new THREE.Group();
  worldGroup.name = 'AbandonedAirfield';

  if (includeTerrain) {
    const terrainGeo = new THREE.PlaneGeometry(1050, 1050, 110, 110);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    const tCols = new Float32Array(tPos.count * 3);
    const cDirt = new THREE.Color(0x9b8662);
    const cGrass = new THREE.Color(0x5c683d);
    const cRock = new THREE.Color(0x766c62);
    const cTmp = new THREE.Color();

    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i), vz = tPos.getZ(i);
      const dx = Math.max(0, Math.abs(vx) - 186);
      const dz = Math.max(0, Math.abs(vz) - 64);
      const edgeDist = Math.hypot(dx, dz);
      const blend = Math.min(1, edgeDist / 90);
      const smooth = blend * blend * (3 - 2 * blend);
      const hill = (fbm(vx * 0.008 + 4.1, vz * 0.008 - 2.3, 4) * 44 + turbulence(vx * 0.015, vz * 0.015, 2) * 18 - 6) * smooth;
      tPos.setY(i, Math.max(0, hill));

      const nGrass = fbm(vx * 0.025 + 1.2, vz * 0.025 + 7.4, 3);
      const grassW = Math.max(0, Math.min(1, (nGrass - 0.36) * 2.1));
      const rockW = Math.max(0, Math.min(1, (hill - 14) / 22));
      cTmp.copy(cDirt).lerp(cGrass, grassW * 0.72).lerp(cRock, rockW * 0.85);
      tCols[i * 3] = cTmp.r; tCols[i * 3 + 1] = cTmp.g; tCols[i * 3 + 2] = cTmp.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
    terrainGeo.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughnessMap: pbrConcrete.roughnessMap,
        bumpMap: pbrConcrete.bumpMap,
        bumpScale: 0.14,
        roughness: 0.96,
        metalness: 0.0
      })
    );
    terrainMesh.receiveShadow = true;
    worldGroup.add(terrainMesh);
  }

  // Runway 22 (320 x 24 m)
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 24),
    new THREE.MeshStandardMaterial({ map: createRunwayTexture(), roughness: 0.88, metalness: 0.04 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.y = 0.05;
  runway.receiveShadow = true;
  worldGroup.add(runway);

  [
    [-95, -24, 32, 24], [-55, -24, 28, 22], [-18, -26, 20, 20],
    [42, -24, 28, 22], [38, 24, 28, 22], [145, 22, 24, 18]
  ].forEach(([ax, az, aw, ad]) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(aw, ad), MAT.concrete);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ax, 0.035, az);
    pad.receiveShadow = true;
    worldGroup.add(pad);
  });

  const serviceRoad = new THREE.Mesh(new THREE.PlaneGeometry(330, 8), MAT.dirt);
  serviceRoad.rotation.x = -Math.PI / 2;
  serviceRoad.position.set(0, 0.025, -18.5);
  serviceRoad.receiveShadow = true;
  worldGroup.add(serviceRoad);

  addAlphaDecal(worldGroup, -78, 0.06, 34, 18, 16, 'scorch', 0.82);
  addAlphaDecal(worldGroup, 114, 0.06, -34, 19, 17, 'scorch', 0.86);
  addAlphaDecal(worldGroup, 106, 0.06, 33, 22, 18, 'scorch', 0.8);

  const puddleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(0x283642) },
      uSheen: { value: new THREE.Color(0x7ca2ba) }
    },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uBase; uniform vec3 uSheen; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        float edge = smoothstep(0.95, 0.42, d);
        vec2 flow = vec2(sin(p.y * 8.0 + uTime * 2.2), cos(p.x * 8.0 - uTime * 1.8)) * 0.04;
        float ripple = 0.5 + 0.5 * sin(length(p + flow) * 18.0 - uTime * 2.8);
        vec3 col = mix(uBase, uSheen, ripple * 0.48);
        gl_FragColor = vec4(col, edge * 0.78);
      }
    `
  });
  const puddleMesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 7.5), puddleMat);
  puddleMesh.rotation.x = -Math.PI / 2;
  puddleMesh.position.set(-108, 0.075, -14.5);
  puddleMesh.userData.noShadow = true;
  worldGroup.add(puddleMesh);

  function createWFCRuins(ox, oz) {
    const g = new THREE.Group();
    const cols = 5, rows = 4, cell = 3.2;
    const rules = {
      0: [0, 1, 2, 3, 4],
      1: [0, 1, 2, 3, 4],
      2: [0, 1, 2, 4],
      3: [0, 1, 3, 4],
      4: [0, 1, 2, 3]
    };
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let allowed = [0, 1, 2, 3, 4];
        if (r > 0 && grid[r - 1][c] !== null) allowed = allowed.filter((t) => rules[grid[r - 1][c]].includes(t));
        if (c > 0 && grid[r][c - 1] !== null) allowed = allowed.filter((t) => rules[grid[r][c - 1]].includes(t));
        const pick = allowed.length ? allowed[Math.floor(hash2(c * 3.7 + 1.3, r * 5.9 + 2.1) * allowed.length)] : 1;
        grid[r][c] = pick;
        const tx = (c - (cols - 1) / 2) * cell;
        const tz = (r - (rows - 1) / 2) * cell;
        if (pick >= 1) g.add(box(cell - 0.12, 0.18, cell - 0.12, MAT.concrete, tx, 0.09, tz));
        if (pick === 2) g.add(box(cell - 0.1, 1.55, 0.42, MAT.wallDark, tx, 0.85, tz));
        if (pick === 3) g.add(box(0.42, 1.4, cell - 0.1, MAT.wallDark, tx, 0.78, tz));
        if (pick === 4) {
          g.add(box(cell * 0.65, 1.75, 0.42, MAT.wallStucco, tx - 0.4, 0.96, tz - 0.9));
          g.add(box(0.42, 1.3, cell * 0.6, MAT.wallStucco, tx - 1.1, 0.72, tz - 0.2));
        }
      }
    }
    g.position.set(ox, 0, oz);
    return addShadow(g);
  }
  worldGroup.add(createWFCRuins(76, 42));

  function createAircraft(crashed = false, opts = {}) {
    const g = new THREE.Group();
    const skinMat = crashed ? MAT.planeBodyCrash : MAT.planeBody;
    const glassMat = crashed ? MAT.planeGlassBroken : MAT.planeGlassIntact;

    const fuseGeo = new THREE.CylinderGeometry(1.25, 0.56, 14.5, 18, 8);
    const fuse = new THREE.Mesh(fuseGeo, skinMat);
    fuse.position.set(0, 1.85, 0);
    fuse.rotation.x = Math.PI / 2;
    if (crashed) displaceMeshVertices(fuse, 0.24, 0.85, 2.3 + (opts.seed || 0));
    g.add(fuse);

    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 2.2, 16, 4), MAT.planeStripe);
    nose.position.set(0, 1.85, 8.2); nose.rotation.x = Math.PI / 2;
    if (crashed) displaceMeshVertices(nose, 0.16, 1.1, 5.1);
    g.add(nose);

    g.add(box(1.42, 0.52, 2.6, MAT.metalDark, 0, 2.38, 3.2));
    g.add(box(0.45, 0.62, 0.35, MAT.woodDark, -0.34, 2.68, 2.6));
    g.add(box(0.45, 0.62, 0.35, MAT.woodDark, 0.34, 2.68, 2.6));
    const dash = box(1.26, 0.42, 0.12, MAT.consolePanel, 0, 2.75, 3.92);
    dash.rotation.x = -0.25; g.add(dash);
    g.add(cyl(0.04, 0.04, 0.32, 6, MAT.metalDark, -0.34, 2.62, 3.55));
    g.add(cyl(0.04, 0.04, 0.32, 6, MAT.metalDark, 0.34, 2.62, 3.55));

    const canopy = box(1.56, 0.78, 2.9, glassMat, 0, 2.86, 3.2);
    canopy.userData.noShadow = true;
    g.add(canopy);
    g.add(box(1.64, 0.12, 3.02, MAT.planeStripe, 0, 2.52, 3.2));
    [-0.78, 0, 0.78].forEach((cx) => g.add(box(0.08, 0.8, 0.08, MAT.metalDark, cx, 2.86, 2.2)));
    g.add(box(1.62, 0.08, 0.1, MAT.metalDark, 0, 3.25, 3.2));

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.32, 2.85, 8, 2, 4), skinMat);
    wingL.position.set(-5.4, 1.85, 1.8);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(crashed ? 7.6 : 9.6, 0.32, 2.85, 8, 2, 4), skinMat);
    wingR.position.set(crashed ? 4.4 : 5.4, 1.85, 1.8);
    if (crashed) {
      displaceMeshVertices(wingL, 0.18, 0.7, 3.4);
      displaceMeshVertices(wingR, 0.24, 0.9, 6.2);
      wingL.rotation.z = 0.15;
      wingR.rotation.z = -0.22;
    }
    g.add(wingL, wingR);

    addAlphaDecal(g, -6.2, 2.04, 1.8, 2.1, 2.1, 'roundel', 0.9, -Math.PI / 2);
    if (!crashed) addAlphaDecal(g, 6.2, 2.04, 1.8, 2.1, 2.1, 'roundel', 0.9, -Math.PI / 2);
    else {
      addAlphaDecal(g, -3.2, 2.06, 2.2, 2.4, 2.4, 'bullet', 0.88, -Math.PI / 2);
      addAlphaDecal(g, 0.9, 1.95, 0.3, 3.2, 1.8, 'scorch', 0.8, 0, 0, Math.PI / 2);
    }

    const navL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), MAT.navRed);
    navL.position.set(-10.15, crashed ? 1.15 : 1.92, 2.3); navL.userData.noShadow = true; g.add(navL);
    if (!crashed) {
      const navR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), MAT.navGreen);
      navR.position.set(10.15, 1.92, 2.3); navR.userData.noShadow = true; g.add(navR);
    }

    [-3.3, 3.3].forEach((ex, idx) => {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.56, 2.9, 14), MAT.metalDark);
      nac.position.set(ex, 1.68, 3.1); nac.rotation.x = Math.PI / 2; g.add(nac);
      for (let c = 0; c < 9; c++) {
        const a = (c / 9) * Math.PI * 2;
        const pCyl = cyl(0.08, 0.08, 0.48, 6, MAT.metalSheet, ex + Math.cos(a) * 0.34, 1.68 + Math.sin(a) * 0.34, 4.42);
        pCyl.rotation.z = a - Math.PI / 2;
        g.add(pCyl);
      }
      g.add(cyl(0.24, 0.28, 0.45, 10, MAT.metalRust, ex, 1.68, 4.58).rotateX(Math.PI / 2));
      if (!crashed || idx === 0) {
        const b1 = box(2.8, 0.2, 0.06, MAT.metalDark, ex, 1.68, 4.65);
        const b2 = box(0.2, 2.8, 0.06, MAT.metalDark, ex, 1.68, 4.65);
        if (crashed) { b1.rotation.z = 0.4; b2.rotation.x = 0.35; }
        g.add(b1, b2);
        if (!crashed) {
          g.add(box(0.32, 0.2, 0.07, MAT.hazard, ex - 1.25, 1.68, 4.65));
          g.add(box(0.32, 0.2, 0.07, MAT.hazard, ex + 1.25, 1.68, 4.65));
        }
      }
    });

    g.add(box(0.28, 3.3, 2.6, MAT.planeStripe, 0, 3.3, -6.4));
    g.add(box(0.3, 0.42, 2.62, MAT.hazard, 0, 4.55, -6.4));
    g.add(box(6.4, 0.22, 1.7, skinMat, 0, 2.25, -6.3));

    if (!crashed) {
      [[-3.3, 2.0], [3.3, 2.0], [0, -5.8]].forEach(([gx, gz]) => {
        g.add(cyl(0.08, 0.08, 1.48, 6, MAT.metalDark, gx, 0.75, gz));
        g.add(cyl(0.46, 0.46, 0.28, 12, MAT.tire, gx, 0.46, gz).rotateZ(Math.PI / 2));
        if (opts.parked && gz > 0) g.add(box(0.32, 0.2, 0.26, MAT.hazard, gx, 0.1, gz + 0.42));
      });
      if (opts.parked) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), MAT.lampGlow);
        lamp.position.set(-1.9, 1.72, 3.22); lamp.userData.noShadow = true; g.add(lamp);
        addVolumetricShaft(g, -1.9, 0.9, 7.6, 0.2, 2.4, 9.2, -1.38, 0, 0xffe4ad, 0.055, 'lamp');
        const tarp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.46, 3.1, 4, 2, 4), MAT.tarpSSS);
        tarp.position.set(6.5, 2.0, 1.8); displaceMeshVertices(tarp, 0.1, 1.5, 4.1); tarp.userData.noShadow = true; g.add(tarp);
        g.add(createCrewLadder(-2.1, 0, 3.0, -Math.PI / 2));
        addFlowPuddle(g, 3.3, 0.04, 2.6, 2.2, 1.8, 0x161412, 0x526b80);
        addVerletCloth(g, { cols: 4, rows: 2, spacing: 0.18, x: -0.95, y: 1.55, z: 7.4, mat: MAT.bannerCloth, pinMode: 'top', orient: 'xy', wind: [0.004, -0.006, 0.004], sway: 0.008, phase: 1.1 });
      }
    } else {
      const debris = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.8, 4, 1, 3), MAT.planeBodyCrash);
      debris.position.set(4.8, 0.15, 5.2); debris.rotation.set(0.12, 0.7, -0.08);
      displaceMeshVertices(debris, 0.12, 1.8, 9.2); g.add(debris);
      addFlowPuddle(g, -2.5, 0.08, 3.1, 4.8, 3.6, 0x151310, 0x5c7d94);
      addSparkEmitter(g, -3.2, 1.75, 4.1, 16, 0xffd166, 2.9, 1.8, opts.seed || 0);
      if (opts.burning) {
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7722 }));
        core.position.set(-3.1, 1.85, 3.4); core.userData.noShadow = true; g.add(core);
        const fLight = new THREE.PointLight(0xff7d29, 26, 24, 1.6);
        fLight.position.set(-3.1, 2.6, 3.4); g.add(fLight);
        crashFireCore = { core, light: fLight };
      }
    }
    return addShadow(g);
  }

  function createQuonsetHangar(x, z, rotY = 0, damaged = false) {
    const g = new THREE.Group();
    const radius = 9.5;
    const length = 24;
    const wallGeo = new THREE.CylinderGeometry(radius, radius, length, 20, 6, true, 0, Math.PI);
    wallGeo.rotateZ(Math.PI / 2);
    wallGeo.rotateY(Math.PI / 2);
    const shell = new THREE.Mesh(wallGeo, MAT.corrugated);
    shell.position.y = 0;
    g.add(shell);

    for (let rz = -length / 2 + 1.5; rz <= length / 2 - 1.5; rz += 3.5) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(radius - 0.24, 0.18, 6, 20, Math.PI),
        MAT.metalDark
      );
      rib.position.set(0, 0, rz);
      g.add(rib);
    }

    const rearShape = new THREE.Shape();
    rearShape.absarc(0, 0, radius, 0, Math.PI, false);
    rearShape.lineTo(-radius, 0);
    const rear = new THREE.Mesh(new THREE.ShapeGeometry(rearShape, 18), MAT.corrugated);
    rear.position.z = -length / 2;
    g.add(rear);

    g.add(box(radius * 2, 0.18, length, MAT.interiorConcrete, 0, 0.09, 0));
    g.add(box(0.28, 0.03, length - 2, MAT.hazard, -radius + 2.6, 0.19, 0));
    g.add(box(0.28, 0.03, length - 2, MAT.hazard, radius - 2.6, 0.19, 0));
    addAlphaDecal(g, 0, 0.2, 2.5, 5.2, 16, 'tracks', 0.42);
    addAlphaDecal(g, -2.5, 0.2, 5.8, 3.6, 2.8, 'oil', 0.62);

    g.add(box(3.4, 6.2, 0.25, MAT.metalRust, -radius + 1.9, 3.1, length / 2));
    g.add(box(3.4, 6.2, 0.25, MAT.metalRust, radius - 1.9, 3.1, length / 2));
    g.add(box(radius * 2 - 1.2, 0.45, 0.35, MAT.metalDark, 0, 6.35, length / 2 + 0.1));
    const exit = box(1.3, 0.48, 0.1, MAT.exitSign, 0, 6.42, length / 2 - 0.18);
    exit.userData.noShadow = true; g.add(exit);

    addVolumetricShaft(g, 0, 3.3, 8.8, 3.6, 5.4, 9.2, 0.52, 0, 0xffe4ad, 0.06, 'sun');

    if (damaged) {
      const fallen = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.16, 3.4, 6, 1, 4), MAT.metalRust);
      fallen.position.set(2.4, 0.38, 3.2); fallen.rotation.set(0.08, 0.42, 0.05);
      displaceMeshVertices(fallen, 0.14, 1.5, 7.1); g.add(fallen);
      addFlowPuddle(g, 1.6, 0.2, 2.4, 6.2, 4.4, 0x263440, 0x6ea0c2);
      addVolumetricShaft(g, 1.8, 5.2, 2.5, 1.4, 3.6, 10.4, 0.18, -0.15, 0xffe4ad, 0.075, 'sun');
    } else {
      const plane = createAircraft(false, { parked: true });
      plane.scale.setScalar(0.82);
      plane.position.set(0, 0.18, -1.0);
      g.add(plane);
      addVerletCloth(g, { cols: 7, rows: 4, spacing: 0.65, x: -1.95, y: 8.6, z: 7.8, mat: MAT.bannerCloth, pinMode: 'top', orient: 'xy', wind: [0.004, -0.009, 0.009], sway: 0.015, phase: 0.4 });
    }

    g.add(createPallet(-6.4, -7.2));
    g.add(createCrate(1.4, 1.2, 1.4).translateX(-6.4).translateY(0.18).translateZ(-7.2));
    g.add(createCrate(1.1, 1.0, 1.1).translateX(-6.35).translateY(1.38).translateZ(-7.2));
    g.add(createCrate(1.6, 1.3, 1.5).translateX(-6.5).translateY(0.18).translateZ(-5.1));
    const crateTarp = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.55, 2.0, 3, 2, 3), MAT.tarpSSS);
    crateTarp.position.set(6.4, 0.92, -6.7); displaceMeshVertices(crateTarp, 0.12, 1.9, 1.2); crateTarp.userData.noShadow = true; g.add(crateTarp);
    g.add(createCrate(1.5, 1.0, 1.2).translateX(6.6).translateY(0.18).translateZ(5.5));
    g.add(createBarrel(MAT.barrel, -7.2, 0.18, 4.2));
    g.add(createBarrel(MAT.barrelBlue, -6.4, 0.18, 4.8));
    g.add(createBarrel(MAT.barrelRed, -7.2, 0.18, 5.4));
    g.add(createBarrel(MAT.barrel, 7.1, 0.18, -1.2));
    g.add(createGasCylinders(7.3, 0.18, 3.6));
    g.add(createWorkbench(3.6, 1.1, 6.9, 1.8, -Math.PI / 2));
    const wallTools = box(0.08, 1.8, 3.2, MAT.toolWall, 7.9, 2.1, 1.8); g.add(wallTools);
    const rack = createShelfRack(3.2, 3.6, 1.0, 3, true);
    rack.position.set(-7.5, 0.18, 0.2); rack.rotation.y = Math.PI / 2; g.add(rack);

    addHangingLamp(g, 0, 7.4, -4.5, 0xffd088, 18, 26);
    addHangingLamp(g, 0, 7.4, 4.5, 0xffd088, 18, 26);
    addFluorescentTube(g, -4.6, 6.6, 0, Math.PI / 2);
    addFluorescentTube(g, 4.6, 6.6, 0, Math.PI / 2);
    addInteriorDust(g, 15, 7, 19, 3.8, 70, 0xffe8b5, 0.18);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createControlTower(x, z) {
    const g = new THREE.Group();
    const baseW = 7.4, baseD = 7.4, f1H = 5.0;

    g.add(box(baseW, 0.25, baseD, MAT.interiorConcrete, 0, 0.125, 0));
    addAlphaDecal(g, 0.6, 0.27, 1.2, 3.2, 3.2, 'oil', 0.45);
    g.add(box(baseW, f1H, 0.45, MAT.wallStucco, 0, f1H / 2, -baseD / 2));
    g.add(box(0.45, f1H, baseD, MAT.wallStucco, -baseW / 2, f1H / 2, 0));
    g.add(box(0.45, f1H, baseD, MAT.wallStucco, baseW / 2, f1H / 2, 0));
    g.add(box(2.2, f1H, 0.4, MAT.wallStucco, -baseW / 2 + 1.1, f1H / 2, baseD / 2));
    g.add(box(1.5, f1H, 0.4, MAT.wallStucco, baseW / 2 - 0.75, f1H / 2, baseD / 2));
    g.add(box(3.8, 1.4, 0.4, MAT.wallStucco, 0.35, f1H - 0.7, baseD / 2));

    g.add(box(2.8, 1.75, 0.08, MAT.mapBoard, 1.8, 2.5, -baseD / 2 + 0.28));
    g.add(box(0.75, 1.05, 0.22, MAT.metalDark, -baseW / 2 + 0.34, 2.1, 1.2));
    const ledG = box(0.1, 0.1, 0.04, MAT.navGreen, -baseW / 2 + 0.46, 2.42, 1.28); ledG.userData.noShadow = true; g.add(ledG);
    const ledR = box(0.1, 0.1, 0.04, MAT.navRed, -baseW / 2 + 0.46, 2.24, 1.28); ledR.userData.noShadow = true; g.add(ledR);
    g.add(createShelfRack(2.8, 3.2, 0.9, 3, true).translateX(-1.8).translateY(0.25).translateZ(-2.8));
    g.add(createCrate(1.1, 1.0, 1.1).translateX(2.4).translateY(0.25).translateZ(-2.3));
    g.add(createCrate(0.9, 0.85, 0.9).translateX(2.3).translateY(1.25).translateZ(-2.3));
    g.add(createWorkbench(2.2, 0.9, 2.2, 0.4, -Math.PI / 2));
    g.add(createChair(1.4, 0.25, 0.4, Math.PI / 2));
    addVolumetricShaft(g, 0.3, 2.1, 2.2, 1.5, 2.4, 4.4, 0.55, 0, 0xffe4ad, 0.045, 'sun');

    for (let s = 0; s < 10; s++) {
      g.add(box(1.2, 0.16, 0.55, MAT.wood, -0.4, 0.55 + s * 0.48, 1.8 - s * 0.42));
    }
    const stairRail = box(0.1, 0.1, 5.2, MAT.woodDark, -1.02, 2.9, -0.1);
    stairRail.rotation.x = 0.82;
    g.add(stairRail);
    g.add(box(baseW + 0.6, 0.35, baseD + 0.6, MAT.concreteDk, 0, f1H + 0.18, 0));
    const shaftH = 5.4, shaftY = f1H + 0.35;
    g.add(box(baseW - 1.2, shaftH, baseD - 1.2, MAT.wallDark, 0, shaftY + shaftH / 2, 0));
    g.add(box(1.6, 1.4, 0.18, interiorWinMat, 0, shaftY + 2.8, (baseD - 1.2) / 2 + 0.08));

    const cabY = shaftY + shaftH;
    const cabW = 9.0, cabD = 9.0, cabH = 3.8;
    g.add(box(cabW, 0.4, cabD, MAT.interiorConcrete, 0, cabY + 0.2, 0));
    g.add(box(cabW, 1.1, 0.3, MAT.wallStucco, 0, cabY + 0.95, cabD / 2));
    g.add(box(cabW, 1.1, 0.3, MAT.wallStucco, 0, cabY + 0.95, -cabD / 2));
    g.add(box(0.3, 1.1, cabD, MAT.wallStucco, -cabW / 2, cabY + 0.95, 0));
    g.add(box(0.3, 1.1, cabD, MAT.wallStucco, cabW / 2, cabY + 0.95, 0));
    [[-4.35,-4.35],[4.35,-4.35],[-4.35,4.35],[4.35,4.35]].forEach(([mx, mz]) => {
      g.add(box(0.34, cabH, 0.34, MAT.metalDark, mx, cabY + 2.1, mz));
    });
    [
      box(cabW - 0.5, 2.0, 0.1, MAT.glass, 0, cabY + 2.5, cabD / 2 - 0.05),
      box(cabW - 0.5, 2.0, 0.1, MAT.glass, 0, cabY + 2.5, -cabD / 2 + 0.05),
      box(0.1, 2.0, cabD - 0.5, MAT.glass, -cabW / 2 + 0.05, cabY + 2.5, 0),
      box(0.1, 2.0, cabD - 0.5, MAT.glass, cabW / 2 - 0.05, cabY + 2.5, 0)
    ].forEach((wp) => { wp.userData.noShadow = true; g.add(wp); });

    g.add(box(5.8, 0.9, 1.25, MAT.metalSheet, 0, cabY + 0.85, 2.75));
    g.add(box(2.3, 0.42, 0.08, MAT.consolePanel, 1.35, cabY + 1.48, 3.22));
    g.add(box(1.4, 1.0, 0.72, MAT.metalDark, -1.25, cabY + 1.8, 2.75));
    const crt = box(1.12, 0.82, 0.08, MAT.radarScreen, -1.25, cabY + 1.8, 2.34);
    crt.userData.noShadow = true; g.add(crt);
    g.add(box(1.1, 2.2, 0.85, MAT.metalDark, 3.2, cabY + 1.5, -2.8));
    const rackScr = box(0.75, 0.28, 0.06, MAT.radarScreen, 3.2, cabY + 2.05, -2.35);
    rackScr.userData.noShadow = true; g.add(rackScr);
    const rackLedR = box(0.18, 0.14, 0.06, MAT.beaconRed, 3.45, cabY + 2.38, -2.35);
    rackLedR.userData.noShadow = true; g.add(rackLedR);
    const rackLedG = box(0.18, 0.14, 0.06, MAT.navGreen, 3.15, cabY + 2.38, -2.35);
    rackLedG.userData.noShadow = true; g.add(rackLedG);
    addHangingLamp(g, 0, cabY + cabH - 0.6, 0, 0xffd28c, 20, 22);
    addInteriorDust(g, 7.6, 2.8, 7.6, cabY + 2.0, 32, 0xb8ffd8, 0.12);

    const roofY = cabY + cabH + 0.2;
    g.add(box(cabW + 1.0, 0.42, cabD + 1.0, MAT.concreteDk, 0, roofY, 0));
    g.add(cyl(0.06, 0.14, 6.2, 6, MAT.metalDark, 2.4, roofY + 3.1, -2.2));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), MAT.beaconRed);
    beacon.position.set(2.4, roofY + 6.3, -2.2); beacon.userData.noShadow = true; g.add(beacon);

    const searchPivot = new THREE.Group();
    searchPivot.position.set(0, roofY + 1.1, 3.6);
    searchPivot.add(box(0.85, 0.72, 1.0, MAT.metalDark, 0, 0, 0));
    const searchLens = box(0.66, 0.56, 0.08, MAT.lampGlow, 0, 0, 0.52);
    searchLens.userData.noShadow = true;
    searchPivot.add(searchLens);
    addVolumetricShaft(searchPivot, 0, -1.44, 12.4, 0.38, 3.6, 24, -1.45, 0, 0xffe4ad, 0.055, 'beam');
    g.add(cyl(0.18, 0.24, 0.9, 6, MAT.metalDark, 0, roofY + 0.65, 3.6));
    g.add(searchPivot);
    towerSearchlightPivot = searchPivot;

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.15, 0.55, 10), MAT.metalSheet);
    dish.position.set(-2.2, roofY + 1.2, 1.8); dish.rotation.x = Math.PI / 3; g.add(dish);
    g.add(cyl(0.12, 0.16, 1.0, 6, MAT.metalDark, -2.2, roofY + 0.6, 1.8));

    g.position.set(x, 0, z);
    return { group: addShadow(g), beacon };
  }

  function createMaintenanceBuilding(x, z) {
    const g = new THREE.Group();
    const w = 20, d = 12, h = 7.4;
    g.add(box(w, 0.22, d, MAT.interiorConcrete, 0, 0.11, 0));
    addAlphaDecal(g, 1.5, 0.24, 1.2, 5.2, 3.6, 'oil', 0.68);
    addAlphaDecal(g, 0.2, 0.24, 3.6, 4.4, 7.2, 'tracks', 0.4);
    addFlowPuddle(g, 2.2, 0.245, 1.0, 3.4, 2.6, 0x161412, 0x526b80);

    g.add(box(w, h, 0.45, MAT.wallStucco, 0, h / 2, -d / 2));
    g.add(box(0.45, h, d, MAT.wallStucco, -w / 2, h / 2, 0));
    g.add(box(0.45, h, d, MAT.wallStucco, w / 2, h / 2, 0));
    g.add(box(0.55, 2.0, 2.8, interiorWinMat, w / 2 + 0.04, 3.6, 0));
    g.add(box(w + 0.6, 0.85, 0.6, MAT.metalDark, 0, h - 0.45, d / 2));
    const exit = box(1.3, 0.46, 0.1, MAT.exitSign, 0, h - 0.48, d / 2 - 0.34); exit.userData.noShadow = true; g.add(exit);
    const rL = box(w + 1.2, 0.28, d / 2 + 0.8, MAT.corrugated, 0, h + 0.45, -d / 4 - 0.1); rL.rotation.x = -0.14;
    const rR = box(w + 1.2, 0.28, d / 2 + 0.8, MAT.corrugated, 0, h + 0.45, d / 4 + 0.1); rR.rotation.x = 0.14;
    g.add(rL, rR);

    g.add(box(7.8, 0.24, 5.2, MAT.metalDark, -5.8, 3.5, -3.1));
    g.add(box(0.18, 3.5, 0.18, MAT.metalDark, -2.0, 1.75, -0.65));
    g.add(box(7.8, 0.08, 0.08, MAT.hazard, -5.8, 4.45, -0.55));
    g.add(box(0.08, 0.08, 5.2, MAT.hazard, -1.9, 4.45, -3.1));
    const loftTarp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 1.8, 3, 2, 3), MAT.tarpSSS);
    loftTarp.position.set(-7.1, 4.2, -4.1); displaceMeshVertices(loftTarp, 0.1, 1.8, 3.3); loftTarp.userData.noShadow = true; g.add(loftTarp);
    addVerletCloth(g, { cols: 6, rows: 4, spacing: 0.42, x: -7.8, y: 3.45, z: -0.55, mat: MAT.tarpSSS, pinMode: 'top', orient: 'xy', wind: [0.006, -0.007, 0.005], sway: 0.012, phase: 2.2 });

    for (let s = 0; s < 8; s++) g.add(box(1.1, 0.1, 0.42, MAT.metalSheet, -1.1, 0.45 + s * 0.42, 0.6 - s * 0.42));

    const cab = new THREE.Group();
    cab.add(box(1.8, 1.4, 0.85, MAT.redTool, 0, 0.85, 0));
    [0.4, 0.72, 1.04, 1.32].forEach((dy) => cab.add(box(1.62, 0.04, 0.06, MAT.metalSheet, 0, dy, 0.45)));
    [[-0.7,-0.3],[0.7,-0.3],[-0.7,0.3],[0.7,0.3]].forEach(([wx,wz]) => cab.add(cyl(0.14, 0.14, 0.1, 8, MAT.tire, wx, 0.14, wz).rotateZ(Math.PI / 2)));
    cab.position.set(-7.6, 0.22, 1.8);
    g.add(addShadow(cab));

    g.add(box(4.6, 2.0, 0.08, MAT.toolWall, 2.8, 2.45, -d / 2 + 0.28));
    g.add(createWorkbench(4.2, 1.15, 2.8, -4.6, 0));
    g.add(createWorkbench(3.4, 1.1, 7.6, -1.5, -Math.PI / 2));
    g.add(createEngineStand(2.2, 0.22, 0.2, 0.4));
    g.add(createGasCylinders(4.6, 0.22, -4.3));
    addSparkEmitter(g, 2.2, 1.65, 0.2, 22, 0xffe296, 3.6, 1.4, 0.5);

    g.add(createShelfRack(3.6, 3.8, 1.1, 4, true).translateX(6.5).translateY(0.22).translateZ(-4.9));
    g.add(createBarrel(MAT.barrelBlue, -8.5, 0.22, -4.2));
    g.add(createBarrel(MAT.barrel, -7.7, 0.22, -4.2));
    g.add(createBarrel(MAT.barrelRed, 8.2, 0.22, 3.0));
    for (let i = 0; i < 3; i++) {
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.16, 8, 14), MAT.tire).translateX(4.4).translateY(0.38 + i * 0.34).translateZ(3.2).rotateX(Math.PI / 2));
    }

    addHangingLamp(g, -3.5, 6.2, 0.8, 0xffd085, 16, 20);
    addHangingLamp(g, 4.2, 6.2, 0.2, 0xffd085, 16, 20);
    addFluorescentTube(g, 2.8, 6.9, -2.5, 0);
    addVolumetricShaft(g, 0, 3.2, 4.2, 4.4, 5.6, 6.8, 0.42, 0, 0xffe4ad, 0.055, 'sun');
    addInteriorDust(g, 17, 6.2, 10, 3.4, 55, 0xffe8bd, 0.15);

    g.position.set(x, 0, z);
    return addShadow(g);
  }

  function createForklift(x = 0, z = 0, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(1.5, 0.9, 2.2, MAT.forklift, 0, 0.72, 0));
    g.add(box(1.45, 0.72, 0.85, MAT.metalDark, 0, 0.75, -1.15));
    [[-0.65,-0.5],[0.65,-0.5],[-0.65,0.65],[0.65,0.65]].forEach(([px, pz]) => {
      g.add(box(0.08, 1.35, 0.08, MAT.metalDark, px, 1.82, pz));
    });
    g.add(box(1.4, 0.08, 1.25, MAT.metalDark, 0, 2.5, 0.07));
    g.add(box(0.58, 0.52, 0.45, MAT.tire, 0, 1.35, -0.15));
    const steerCol = cyl(0.04, 0.04, 0.68, 6, MAT.metalDark, 0, 1.48, 0.48);
    steerCol.rotation.x = -0.35;
    g.add(steerCol);
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 10), MAT.tire).translateY(1.8).translateZ(0.38).rotateX(1.2));
    [-0.5, 0.5].forEach((hx) => {
      const hl = box(0.22, 0.18, 0.08, MAT.lampGlow, hx, 1.15, 1.12);
      hl.userData.noShadow = true;
      g.add(hl);
      addVolumetricShaft(g, hx, 0.8, 3.8, 0.12, 1.25, 5.4, -1.46, 0, 0xffedb8, 0.06, 'lamp');
    });
    g.add(box(0.14, 2.6, 0.14, MAT.metalDark, -0.45, 1.5, 1.28));
    g.add(box(0.14, 2.6, 0.14, MAT.metalDark, 0.45, 1.5, 1.28));
    g.add(box(1.1, 0.35, 0.1, MAT.metalDark, 0, 0.65, 1.35));
    g.add(box(0.16, 0.06, 1.45, MAT.metalSheet, -0.36, 0.38, 2.05));
    g.add(box(0.16, 0.06, 1.45, MAT.metalSheet, 0.36, 0.38, 2.05));
    g.add(createCrate(1.12, 0.96, 1.12).translateY(0.42).translateZ(2.05));

    [[-0.82,0.75,0.42],[0.82,0.75,0.42],[-0.82,-0.85,0.34],[0.82,-0.85,0.34]].forEach(([wx,wz,r]) => {
      g.add(cyl(r, r, 0.26, 12, MAT.tire, wx, r, wz).rotateZ(Math.PI / 2));
    });
    const bp = new THREE.Group(); bp.position.set(0, 2.64, -0.3);
    const bpLens = cyl(0.12, 0.12, 0.2, 8, MAT.beaconAmber, 0, 0, 0);
    bpLens.userData.noShadow = true;
    bp.add(bpLens);
    const bpLight = new THREE.PointLight(0xff9f1a, 10, 12, 1.6);
    bpLight.position.set(0.35, 0.2, 0);
    bp.add(bpLight);
    g.add(bp); forkliftBeaconPivot = bp;

    g.position.set(x, 0.22, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createWarehouse(x, z) {
    const g = new THREE.Group();
    const w = 20, d = 12, h = 7.6;
    g.add(box(w, 0.22, d, MAT.interiorConcrete, 0, 0.11, 0));
    addAlphaDecal(g, 1.4, 0.24, 2.4, 5.4, 8.2, 'tracks', 0.48, -Math.PI / 2, -0.5);
    addAlphaDecal(g, 7.6, 0.24, 3.2, 2.8, 2.4, 'oil', 0.6);
    addFlowPuddle(g, 7.6, 0.245, 3.2, 2.2, 1.8, 0x16242b, 0x4ca69a);

    g.add(box(w, h, 0.45, MAT.wallStucco, 0, h / 2, -d / 2));
    g.add(box(0.45, h, d, MAT.wallStucco, -w / 2, h / 2, 0));
    g.add(box(0.45, h, d, MAT.wallStucco, w / 2, h / 2, 0));
    g.add(box(w + 0.6, 0.85, 0.6, MAT.metalDark, 0, h - 0.45, d / 2));
    const whExit = box(1.3, 0.46, 0.1, MAT.exitSign, 0, h - 0.48, d / 2 - 0.34);
    whExit.userData.noShadow = true;
    g.add(whExit);
    const rL = box(w + 1.2, 0.28, d / 2 + 0.8, MAT.corrugated, 0, h + 0.45, -d / 4 - 0.1);
    rL.rotation.x = -0.14;
    const rR = box(w + 1.2, 0.28, d / 2 + 0.8, MAT.corrugated, 0, h + 0.45, d / 4 + 0.1);
    rR.rotation.x = 0.14;
    g.add(rL, rR);

    addVerletCloth(g, { cols: 6, rows: 3, spacing: 0.48, x: -7.5, y: h - 0.9, z: d / 2 - 0.4, mat: MAT.tarpSSS, pinMode: 'top', orient: 'xy', wind: [0.004, -0.008, 0.006], sway: 0.014, phase: 3.1 });

    g.add(createShelfRack(4.6, 5.2, 1.3, 4, true).translateX(-6.8).translateY(0.22).translateZ(-4.8));
    g.add(createShelfRack(4.6, 5.2, 1.3, 4, true).translateX(-1.4).translateY(0.22).translateZ(-4.8));
    g.add(createShelfRack(4.6, 5.2, 1.3, 4, true).translateX(4.4).translateY(0.22).translateZ(-4.8));
    const sideRack = createShelfRack(4.2, 4.8, 1.2, 4, true);
    sideRack.position.set(-8.9, 0.22, 0.8); sideRack.rotation.y = Math.PI / 2; g.add(sideRack);
    const whBoard = box(1.9, 1.2, 0.08, MAT.mapBoard, w / 2 - 0.28, 2.5, -2.5);
    whBoard.rotation.y = -Math.PI / 2;
    g.add(whBoard);
    g.add(createPallet(-4.8, 1.6));
    g.add(createCrate(1.3, 1.1, 1.3).translateX(-4.8).translateY(0.38).translateZ(1.6));
    g.add(createCrate(1.1, 1.0, 1.1).translateX(-4.7).translateY(1.48).translateZ(1.6));
    const whTarp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.6, 3, 2, 3), MAT.tarpSSS);
    whTarp.position.set(-7.6, 1.0, 3.6); displaceMeshVertices(whTarp, 0.1, 1.8, 5.1); whTarp.userData.noShadow = true; g.add(whTarp);
    g.add(createWorkbench(3.2, 1.0, 7.6, 0.2, -Math.PI / 2));
    g.add(createBarrel(MAT.barrelBlue, 8.2, 0.22, 3.2));
    g.add(createBarrel(MAT.barrel, 7.4, 0.22, 3.4));
    g.add(createForklift(3.2, 1.8, -0.58));

    addHangingLamp(g, -4.0, 6.4, 0.6, 0xffd288, 16, 22);
    addHangingLamp(g, 4.2, 6.4, 0.6, 0xffd288, 16, 22);
    addFluorescentTube(g, 0, 7.0, -2.2, 0);
    addVolumetricShaft(g, 0, 3.2, 4.2, 4.4, 5.6, 6.8, 0.42, 0, 0xffe4ad, 0.055, 'sun');
    addInteriorDust(g, 17, 6.4, 10, 3.5, 55, 0xffe8bd, 0.15);

    g.position.set(x, 0, z);
    return addShadow(g);
  }

  function createShack() {
    const g = new THREE.Group();
    g.add(box(6.4, 3.6, 4.8, MAT.wood, 0, 1.8, 0));
    g.add(box(1.1, 2.2, 0.15, MAT.woodDark, -1.2, 1.1, 2.44));
    g.add(box(1.2, 1.05, 0.15, interiorWinMat, 1.4, 2.0, 2.44));
    const rL = box(7.0, 0.22, 3.0, MAT.metalRust, 0, 4.0, -1.25);
    rL.rotation.x = -0.26;
    const rR = box(7.0, 0.22, 3.0, MAT.metalRust, 0, 4.0, 1.25);
    rR.rotation.x = 0.26;
    g.add(rL, rR);
    return addShadow(g);
  }

  function createTent(x, z, rotY = 0) {
    const g = new THREE.Group();
    const w = 6.2, d = 8.4, wallH = 1.9, peakH = 3.8;
    g.add(box(0.12, wallH, d, MAT.tentCanvas, -w / 2, wallH / 2, 0));
    g.add(box(0.12, wallH, d, MAT.tentCanvas, w / 2, wallH / 2, 0));
    g.add(box(w, wallH, 0.12, MAT.tentCanvas, 0, wallH / 2, -d / 2));
    const slopeLen = Math.hypot(w / 2 + 0.35, peakH - wallH);
    const slopeAng = Math.atan2(peakH - wallH, w / 2 + 0.35);
    const rL = box(slopeLen, 0.1, d + 0.3, MAT.tentCanvas, -w / 4 - 0.1, (wallH + peakH) / 2, 0);
    rL.rotation.z = slopeAng;
    const rR = box(slopeLen, 0.1, d + 0.3, MAT.tentCanvas, w / 4 + 0.1, (wallH + peakH) / 2, 0);
    rR.rotation.z = -slopeAng;
    g.add(rL, rR);
    g.add(box(0.85, 0.42, 2.0, MAT.woodDark, -1.7, 0.21, -1.6));
    g.add(createCrate(0.95, 0.85, 0.95).translateX(1.6).translateZ(-2.0));
    g.add(cyl(0.06, 0.06, peakH, 6, MAT.woodDark, 0, peakH / 2, d / 2 - 0.1));
    g.add(cyl(0.06, 0.06, peakH, 6, MAT.woodDark, 0, peakH / 2, -d / 2 + 0.1));
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createRadarDomeTower(x, z) {
    const g = new THREE.Group();
    const h = 15;
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx, sz]) => {
      const leg = cyl(0.18, 0.3, h, 6, MAT.metalDark, sx * 2.1, h / 2, sz * 2.1);
      leg.rotation.z = sx * 0.14;
      leg.rotation.x = -sz * 0.14;
      g.add(leg);
    });
    [4, 8, 12].forEach((by) => {
      const bw = 5.4 - by * 0.18;
      g.add(box(bw, 0.16, bw, MAT.metalDark, 0, by, 0));
    });
    g.add(box(4.8, 0.45, 4.8, MAT.concreteDk, 0, h, 0));
    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.2, 1),
      mkMat(0xd4cbbd, 0.52, 0.15)
    );
    dome.position.set(0, h + 3.0, 0);
    g.add(dome);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), MAT.beaconRed);
    beacon.position.set(0, h + 6.3, 0);
    g.add(beacon);
    g.position.set(x, 0, z);
    return { group: addShadow(g), beacon };
  }

  function createWatchtower(x, z, rotY = 0) {
    const g = new THREE.Group();
    const h = 10.5;
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx, sz]) => {
      g.add(cyl(0.15, 0.22, h, 6, MAT.woodDark, sx * 1.9, h / 2, sz * 1.9));
    });
    [3.2, 6.8].forEach((by) => {
      g.add(box(4.1, 0.14, 0.14, MAT.woodDark, 0, by, 1.9));
      g.add(box(4.1, 0.14, 0.14, MAT.woodDark, 0, by, -1.9));
      g.add(box(0.14, 0.14, 4.1, MAT.woodDark, 1.9, by, 0));
      g.add(box(0.14, 0.14, 4.1, MAT.woodDark, -1.9, by, 0));
    });
    g.add(box(4.8, 0.3, 4.8, MAT.wood, 0, h, 0));
    g.add(box(3.4, 1.1, 3.4, MAT.wood, 0, h + 0.7, 0));
    [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]].forEach(([px, pz]) => {
      g.add(box(0.2, 2.7, 0.2, MAT.woodDark, px, h + 1.5, pz));
    });
    g.add(box(4.6, 0.32, 4.6, MAT.metalRust, 0, h + 2.95, 0));
    g.add(createCrate(0.8, 0.7, 0.8).translateX(-0.8).translateY(h + 0.15).translateZ(-0.6));
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createFuelTankFarm(x, z) {
    const g = new THREE.Group();
    g.add(box(22, 1.1, 0.65, MAT.concreteDk, 0, 0.55, -7.8));
    g.add(box(22, 1.1, 0.65, MAT.concreteDk, 0, 0.55, 7.8));
    g.add(box(0.65, 1.1, 16.2, MAT.concreteDk, -10.7, 0.55, 0));
    g.add(box(0.65, 1.1, 16.2, MAT.concreteDk, 10.7, 0.55, 0));
    [[-6.0, -1.0, 3.2, 9.6], [1.4, -1.2, 3.2, 10.4], [7.2, 1.5, 2.2, 6.8]].forEach(([sx, sz, r, h]) => {
      g.add(cyl(r, r, h, 16, MAT.metalSheet, sx, h / 2, sz));
      g.add(cyl(r + 0.08, r + 0.08, 0.45, 16, MAT.hazard, sx, 2.2, sz));
      g.add(cyl(r - 0.1, r + 0.08, 0.35, 16, MAT.metalRust, sx, h + 0.18, sz));
      g.add(box(0.08, h, 0.08, MAT.metalDark, sx - 0.25, h / 2, sz + r + 0.16));
      g.add(box(0.08, h, 0.08, MAT.metalDark, sx + 0.25, h / 2, sz + r + 0.16));
    });
    const pipe = cyl(0.22, 0.22, 15, 8, MAT.metalRust, 0.6, 4.4, -1.1);
    pipe.rotation.z = Math.PI / 2;
    g.add(pipe);
    g.add(createBarrel(MAT.barrelRed, -8.5, 0, 5.2));
    g.add(createBarrel(MAT.barrelRed, -7.6, 0, 5.2));
    g.position.set(x, 0, z);
    return addShadow(g);
  }

  function createTruck(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(2.5, 0.52, 7.6, MAT.metalDark, 0, 0.85, 0));
    g.add(box(2.4, 1.55, 2.1, MAT.military, 0, 1.85, 1.4));
    g.add(box(2.2, 1.05, 1.75, MAT.military, 0, 1.55, 3.05));
    g.add(box(2.05, 0.72, 0.1, MAT.glass, 0, 2.18, 2.48));
    g.add(box(2.55, 0.36, 0.35, MAT.metalDark, 0, 0.96, 3.92));
    g.add(box(0.24, 0.22, 0.1, MAT.lampGlow, -0.78, 1.38, 3.95));
    g.add(box(0.24, 0.22, 0.1, MAT.lampGlow, 0.78, 1.38, 3.95));
    g.add(box(2.5, 0.22, 4.4, MAT.woodDark, 0, 1.2, -1.5));
    g.add(box(0.16, 1.15, 4.4, MAT.military, -1.2, 1.82, -1.5));
    g.add(box(0.16, 1.15, 4.4, MAT.military, 1.2, 1.82, -1.5));
    g.add(box(2.5, 1.15, 0.16, MAT.military, 0, 1.82, -3.65));
    g.add(createCrate(1.1, 0.95, 1.1).translateX(-0.45).translateY(1.31).translateZ(-1.2));
    g.add(createCrate(0.9, 0.85, 0.9).translateX(0.45).translateY(1.31).translateZ(-2.5));
    [[-1.32,2.7],[1.32,2.7],[-1.32,-1.1],[1.32,-1.1],[-1.32,-2.65],[1.32,-2.65]].forEach(([wx,wz]) => {
      g.add(cyl(0.56, 0.56, 0.38, 12, MAT.tire, wx, 0.56, wz).rotateZ(Math.PI / 2));
      g.add(cyl(0.24, 0.24, 0.42, 8, MAT.metalDark, wx, 0.56, wz).rotateZ(Math.PI / 2));
    });
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createJeep(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(1.9, 0.65, 3.8, MAT.military, 0, 0.78, 0));
    g.add(box(1.75, 0.52, 1.45, MAT.military, 0, 1.28, 1.05));
    const ws = box(1.75, 0.72, 0.1, MAT.glass, 0, 1.72, 0.36);
    ws.rotation.x = -0.22;
    g.add(ws);
    g.add(box(0.2, 0.18, 0.08, MAT.lampGlow, -0.58, 1.2, 1.8));
    g.add(box(0.2, 0.18, 0.08, MAT.lampGlow, 0.58, 1.2, 1.8));
    g.add(box(0.62, 0.52, 0.5, MAT.woodDark, -0.45, 1.2, -0.35));
    g.add(box(0.62, 0.52, 0.5, MAT.woodDark, 0.45, 1.2, -0.35));
    g.add(cyl(0.4, 0.4, 0.24, 10, MAT.tire, 0, 1.15, -2.02).rotateX(Math.PI / 2));
    [[-1.02,1.25],[1.02,1.25],[-1.02,-1.25],[1.02,-1.25]].forEach(([wx,wz]) => {
      g.add(cyl(0.44, 0.44, 0.3, 10, MAT.tire, wx, 0.44, wz).rotateZ(Math.PI / 2));
    });
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createTree(x, z, scale = 1) {
    const g = new THREE.Group();
    function growBranch(parent, len, rad, depth) {
      parent.add(cyl(rad * 0.68, rad, len, 5, MAT.woodDark, 0, len / 2, 0));
      if (depth <= 0) {
        const leaf = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.95 * scale, 0),
          depth % 2 === 0 ? MAT.grass : MAT.grassDark
        );
        leaf.position.set(0, len, 0);
        parent.add(leaf);
        return;
      }
      const branches = depth === 2 ? 3 : 2;
      for (let b = 0; b < branches; b++) {
        const pivot = new THREE.Group();
        pivot.position.set(0, len * 0.92, 0);
        pivot.rotation.y = (b / branches) * Math.PI * 2 + (x * 0.13);
        pivot.rotation.z = 0.42 + (b % 2) * 0.16;
        parent.add(pivot);
        growBranch(pivot, len * 0.68, rad * 0.68, depth - 1);
      }
    }
    growBranch(g, 2.3 * scale, 0.24 * scale, 2);
    g.position.set(x, 0, z);
    return addShadow(g);
  }

  function createLightTower(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.add(box(1.1, 0.4, 1.1, MAT.concreteDk, 0, 0.2, 0));
    g.add(cyl(0.16, 0.28, 13.0, 6, MAT.metalDark, 0, 6.7, 0));
    g.add(box(3.4, 0.35, 0.5, MAT.metalDark, 0, 13.2, 0));
    [-1.1, 0, 1.1].forEach((lx) => {
      g.add(box(0.65, 0.45, 0.35, MAT.metalSheet, lx, 13.5, 0.2));
      g.add(box(0.55, 0.35, 0.08, MAT.lampGlow, lx, 13.5, 0.39));
    });
    addVolumetricShaft(g, 0, 6.2, 7.2, 0.35, 8.5, 22, -0.58, 0, 0xffd596, 0.055, 'beam');
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createSandbagEmplacement(x, z, rotY = 0) {
    const g = new THREE.Group();
    for (let row = 0; row < 3; row++) {
      for (let i = -3; i <= 3; i++) {
        const bag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.52), MAT.sandbag);
        bag.position.set(i * 0.85 + (row % 2) * 0.25, 0.16 + row * 0.28, Math.abs(i) * 0.12);
        g.add(bag);
      }
    }
    g.add(createCrate(0.9, 0.8, 0.9).translateX(-1.1).translateZ(-1.3));
    g.add(createBarrel(MAT.barrel, 1.2, 0, -1.2));
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return addShadow(g);
  }

  function createPerimeterFence() {
    const g = new THREE.Group();
    const postMat = MAT.metalDark;
    const runSegment = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const count = Math.max(1, Math.round(len / 8));
      const dx = (x2 - x1) / count, dz = (z2 - z1) / count;
      const ang = Math.atan2(x2 - x1, z2 - z1);
      for (let i = 0; i <= count; i++) {
        g.add(cyl(0.08, 0.08, 3.2, 5, postMat, x1 + dx * i, 1.6, z1 + dz * i));
      }
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.8), MAT.fenceMesh);
      mesh.position.set((x1 + x2) / 2, 1.5, (z1 + z2) / 2);
      mesh.rotation.y = ang + Math.PI / 2;
      mesh.userData.noShadow = true;
      g.add(mesh);
    };
    runSegment(-176, -58, 176, -58);
    runSegment(-176, 58, 176, 58);
    runSegment(-176, -58, -176, -12);
    runSegment(-176, 12, -176, 58);
    runSegment(176, -58, 176, -12);
    runSegment(176, 12, 176, 58);
    return g;
  }

  // Assemble the complete airfield
  worldGroup.add(createQuonsetHangar(-95, -36, 0, false));
  worldGroup.add(createQuonsetHangar(38, 36, Math.PI, true));
  const towerObj = createControlTower(-18, -38);
  worldGroup.add(towerObj.group);
  worldGroup.add(createMaintenanceBuilding(-55, -36));
  worldGroup.add(createWarehouse(42, -36));

  const crashSW = createAircraft(true, { seed: 1.1 });
  crashSW.position.set(-78, 0.2, 34); crashSW.rotation.set(0.14, 0.65, -0.18);
  worldGroup.add(crashSW);

  const crashNE = createAircraft(true, { seed: 3.7, burning: true });
  crashNE.position.set(114, 0.25, -34); crashNE.rotation.set(-0.08, -2.35, 0.2);
  worldGroup.add(crashNE);

  const crashSE = createAircraft(true, { seed: 6.4 });
  crashSE.position.set(106, 0.3, 33); crashSE.scale.setScalar(1.18); crashSE.rotation.set(0.1, -0.55, -0.14);
  worldGroup.add(crashSE);

  const radarObj = createRadarDomeTower(142, -42);
  worldGroup.add(radarObj.group);
  worldGroup.add(createWatchtower(-158, -44, 0.4));
  worldGroup.add(createWatchtower(162, -38, -2.2));
  worldGroup.add(createFuelTankFarm(145, 22));

  [[-136, -32, 0], [-120, 32, Math.PI], [-22, 32, Math.PI], [12, 34, Math.PI], [78, -36, 0], [136, -18, -Math.PI / 2]].forEach(([sx, sz, r]) => {
    const sh = createShack(); sh.position.set(sx, 0, sz); sh.rotation.y = r; worldGroup.add(sh);
  });
  worldGroup.add(createTent(14, -38, 0));
  worldGroup.add(createTent(-44, 34, 0.25));

  worldGroup.add(createTruck(-54, -18, Math.PI / 2 + 0.08));
  worldGroup.add(createJeep(-34, -20, 0.6));

  worldGroup.add(createPerimeterFence());
  [
    [-168, -14, 0, false], [-168, 14, 0.1, true], [-108, -20, 0.05, false],
    [-4, -21, 0, true], [64, -22, -0.1, false], [126, 18, 0.3, false], [18, 22, 0.05, true]
  ].forEach(([bx, bz, r, brk]) => worldGroup.add(createConcreteBarrier(bx, bz, r, brk)));

  worldGroup.add(createLightTower(-122, -16, 0));
  worldGroup.add(createLightTower(6, -16, 0));
  worldGroup.add(createLightTower(96, -16, 0));
  worldGroup.add(createLightTower(-46, 16, Math.PI));
  for (let rx = -152; rx <= 152; rx += 38) {
    [-12.8, 12.8].forEach((rz) => {
      worldGroup.add(cyl(0.08, 0.08, 0.55, 6, MAT.metalDark, rx, 0.28, rz));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), MAT.lampGlow);
      bulb.position.set(rx, 0.6, rz);
      bulb.userData.noShadow = true;
      worldGroup.add(bulb);
    });
  }

  worldGroup.add(createSandbagEmplacement(-134, 24, 2.5));
  worldGroup.add(createSandbagEmplacement(66, 26, -2.6));
  worldGroup.add(createSandbagEmplacement(90, -24, 0.2));
  [[-128, -22], [58, -28]].forEach(([gx, gz]) => {
    const gen = new THREE.Group();
    gen.add(box(2.6, 1.5, 1.4, MAT.military, 0, 0.75, 0));
    gen.add(cyl(0.1, 0.1, 1.2, 6, MAT.metalDark, 0.9, 1.9, 0.3));
    gen.position.set(gx, 0, gz);
    worldGroup.add(addShadow(gen));
  });

  for (let px = -140; px <= 130; px += 45) {
    worldGroup.add(addShadow(cyl(0.16, 0.22, 9.2, 6, MAT.woodDark, px, 4.6, -26)));
    worldGroup.add(addShadow(box(2.8, 0.18, 0.18, MAT.woodDark, px, 8.7, -26)));
  }

  // Animated Windsock
  const windsockGroup = new THREE.Group();
  windsockGroup.add(cyl(0.08, 0.12, 8.5, 6, MAT.metalDark, 0, 4.25, 0));
  const sockGeo = new THREE.CylinderGeometry(0.45, 0.2, 3.2, 12, 1, true);
  sockGeo.rotateZ(-Math.PI / 2);
  sockGeo.translate(1.6, 0, 0);
  const windsockCone = new THREE.Mesh(
    sockGeo,
    new THREE.MeshStandardMaterial({ map: createWindsockTexture(), side: THREE.DoubleSide, roughness: 0.9 })
  );
  windsockCone.position.set(0, 8.3, 0);
  windsockGroup.add(windsockCone);
  windsockGroup.position.set(-145, 0, -18);
  worldGroup.add(addShadow(windsockGroup));

  // Smoke puffs rising from North-East Crashed Plane
  const smokePuffs = [];
  for (let i = 0; i < 14; i++) {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({ color: 0x3a3632, transparent: true, opacity: 0.48, roughness: 1.0, flatShading: true })
    );
    puff.userData = { t: i / 14, noShadow: true };
    worldGroup.add(puff);
    smokePuffs.push(puff);
  }

  // Boulders & scrub bushes
  for (let i = 0; i < 38; i++) {
    const bx = (hash2(i * 3.7, 1.1) - 0.5) * 340;
    const bz = (hash2(2.3, i * 4.9) > 0.5 ? 1 : -1) * (17 + hash2(i, 9.2) * 36);
    const r = 0.65 + hash2(i * 7.1, 4.3) * 1.4;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), MAT.concreteDk);
    rock.position.set(bx, r * 0.42, bz);
    rock.scale.set(1.2, 0.72, 1.0);
    worldGroup.add(addShadow(rock));
  }
  for (let i = 0; i < 42; i++) {
    const sx = (hash2(i * 5.2, 8.1) - 0.5) * 344;
    const sz = (hash2(i * 1.9, 6.7) > 0.5 ? 1 : -1) * (16 + hash2(4.4, i * 3.3) * 40);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + hash2(i, 2.2) * 0.6, 0), i % 2 === 0 ? MAT.grass : MAT.grassDark);
    bush.position.set(sx, 0.35, sz);
    bush.scale.y = 0.68;
    worldGroup.add(addShadow(bush));
  }

  // Fractal trees framing perimeter & approaches
  [
    [-152, -50, 1.25], [-118, -48, 1.1], [-76, -48, 1.3], [-36, -50, 1.05],
    [2, -49, 1.2], [62, -50, 1.28], [98, -48, 1.15], [160, -50, 1.25],
    [-154, 48, 1.2], [-102, 50, 1.3], [-60, 49, 1.1], [-6, 48, 1.22],
    [58, 50, 1.18], [126, 48, 1.3], [162, 46, 1.15]
  ].forEach(([tx, tz, ts]) => worldGroup.add(createTree(tx, tz, ts)));

  // Exterior flag using Verlet cloth
  const flagPoleX = -10, flagPoleZ = -23.5;
  worldGroup.add(addShadow(cyl(0.08, 0.12, 11.5, 6, MAT.metalDark, flagPoleX, 5.75, flagPoleZ)));
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xb8472e, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x3b1208, emissiveIntensity: 0.2 });
  addVerletCloth(worldGroup, { cols: 8, rows: 5, spacing: 0.42, x: flagPoleX + 0.12, y: 11.2, z: flagPoleZ, mat: clothMat, pinMode: 'left', orient: 'xy', wind: [0.032, -0.008, 0.0], sway: 0.022, phase: 0 });

  // Airborne golden dust motes
  let ambientDustPoints = null;
  if (includeAmbientDust) {
    const pCount = 420;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 320;
      pPos[i * 3 + 1] = 0.8 + Math.random() * 24;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    ambientDustPoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0xffe0aa, size: 0.48, transparent: true, opacity: 0.55 })
    );
    ambientDustPoints.userData.noShadow = true;
    worldGroup.add(ambientDustPoints);
  }

  // Articulated bone-joint patrolling guard
  const guard = new THREE.Group();
  const gHip = new THREE.Group(); gHip.position.y = 0.98; guard.add(gHip);
  gHip.add(box(0.46, 0.62, 0.26, MAT.military, 0, 0.34, 0));
  const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mkMat(0xd4ad8c, 0.85));
  gHead.position.set(0, 0.82, 0); gHip.add(gHead);
  const gHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), MAT.metalDark);
  gHelmet.position.set(0, 0.85, 0); gHip.add(gHelmet);
  const gLegL = new THREE.Group(); gLegL.position.set(-0.14, 0, 0); gLegL.add(box(0.16, 0.92, 0.16, MAT.woodDark, 0, -0.46, 0)); gHip.add(gLegL);
  const gLegR = new THREE.Group(); gLegR.position.set(0.14, 0, 0);  gLegR.add(box(0.16, 0.92, 0.16, MAT.woodDark, 0, -0.46, 0)); gHip.add(gLegR);
  const gArmL = new THREE.Group(); gArmL.position.set(-0.31, 0.58, 0); gArmL.add(box(0.13, 0.64, 0.13, MAT.military, 0, -0.28, 0)); gHip.add(gArmL);
  const gArmR = new THREE.Group(); gArmR.position.set(0.31, 0.58, 0);  gArmR.add(box(0.13, 0.64, 0.13, MAT.military, 0, -0.28, 0)); gHip.add(gArmR);
  guard.position.set(-18, 0, -19.5);
  worldGroup.add(addShadow(guard));

  return {
    root: worldGroup,
    radius: AIRFIELD_CONSTANTS.CLEARED_RADIUS,
    constants: AIRFIELD_CONSTANTS,
    materials: MAT,
    parts: {
      puddleMat,
      liveRadar,
      flowMaterials,
      verletCloths,
      towerSearchlightPivot,
      forkliftBeaconPivot,
      crashFireCore,
      localDustSystems,
      sparkEmitters,
      smokePuffs,
      windsockCone,
      volumetricCones,
      ambientDustPoints,
      guard,
      gHip,
      gLegL,
      gLegR,
      gArmL,
      gArmR
    }
  };
}
