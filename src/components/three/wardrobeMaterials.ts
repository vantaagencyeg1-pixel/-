import * as THREE from 'three';

function createPianoEbonyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#131316';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle smoked ebonized walnut grain visible under glossy lacquer
  for (let i = 0; i < 220; i++) {
    const x = (i / 220) * 512;
    const shade =
      i % 5 === 0
        ? '#0B0B0D'
        : i % 3 === 0
          ? '#1B1A1E'
          : i % 2 === 0
            ? '#151418'
            : '#201E22';
    ctx.strokeStyle = shade;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 0.35) * 7,
      170,
      x - Math.cos(i * 0.28) * 7,
      340,
      x,
      512,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createFlutedObsidianTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const slats = 26;
  const w = 512 / slats;

  for (let i = 0; i < slats; i++) {
    const x = i * w;
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#0B0B0D');
    grad.addColorStop(0.22, '#1A191D');
    grad.addColorStop(0.55, '#242228');
    grad.addColorStop(0.88, '#141417');
    grad.addColorStop(1, '#08080A');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, w, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createNeroMarbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#111114';
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal Nero Marquina ivory & subtle champagne mineral veins
  for (let v = 0; v < 18; v++) {
    ctx.strokeStyle = v % 3 === 0 ? '#D4B475' : '#D9D4CA';
    ctx.globalAlpha = v % 3 === 0 ? 0.14 : 0.18;
    ctx.lineWidth = v % 4 === 0 ? 1.8 : 0.9;
    ctx.beginPath();
    const startX = (v * 67) % 512;
    ctx.moveTo(startX, 0);
    ctx.bezierCurveTo(
      (startX + 120) % 512,
      170,
      (startX + 260) % 512,
      340,
      (startX + 380) % 512,
      512,
    );
    ctx.stroke();
  }

  // Subtle architectural dark marble tile grid
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = '#070709';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.strokeRect(257, 257, 254, 254);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function createFabricWeaveBump(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? '#9D9D9D' : '#636363';
    ctx.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 0, 1.5, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function createFabricWeaveTint(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F7F7F7';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic woven yarn mottling so garments feel tactile
  for (let i = 0; i < 650; i++) {
    const x = (i * 37) % 256;
    const y = (i * 73) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#EFEFEF' : '#FFFFFF';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x, y, 3, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

let cachedMaterials: {
  walnutTex: THREE.CanvasTexture;
  flutedOakTex: THREE.CanvasTexture;
  travertineTex: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  fabricTint: THREE.CanvasTexture;
} | null = null;

export function getWardrobeTextures() {
  if (!cachedMaterials) {
    cachedMaterials = {
      walnutTex: createPianoEbonyTexture(),
      flutedOakTex: createFlutedObsidianTexture(),
      travertineTex: createNeroMarbleTexture(),
      fabricBump: createFabricWeaveBump(),
      fabricTint: createFabricWeaveTint(),
    };
  }
  return cachedMaterials;
}
