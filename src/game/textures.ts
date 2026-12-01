import * as THREE from 'three';

export interface ProceduralTextures {
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  trainSideAlbedo: THREE.CanvasTexture;
  buildingFacade: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Wet cyber-asphalt & 3-lane track bed albedo
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;

  rCtx.fillStyle = '#0e1320';
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 12 + Math.floor(Math.random() * 24);
    rCtx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 14})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Three lane beds (centered around x = 85, 256, 427)
  const laneCenters = [86, 256, 426];
  laneCenters.forEach((cx) => {
    // Ballast / track trench shading
    const grad = rCtx.createLinearGradient(cx - 64, 0, cx + 64, 0);
    grad.addColorStop(0, 'rgba(7, 10, 18, 0.8)');
    grad.addColorStop(0.2, 'rgba(20, 28, 46, 0.5)');
    grad.addColorStop(0.5, 'rgba(26, 36, 58, 0.65)');
    grad.addColorStop(0.8, 'rgba(20, 28, 46, 0.5)');
    grad.addColorStop(1, 'rgba(7, 10, 18, 0.8)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(cx - 64, 0, 128, 512);

    // Sleepers / cyber ties
    for (let y = 0; y < 512; y += 32) {
      rCtx.fillStyle = '#1b2438';
      rCtx.fillRect(cx - 52, y + 6, 104, 10);
      rCtx.fillStyle = 'rgba(0, 240, 255, 0.18)';
      rCtx.fillRect(cx - 42, y + 10, 84, 2);
    }
  });

  // Glowing lane separator strips
  [171, 341].forEach((divX) => {
    rCtx.fillStyle = 'rgba(0, 240, 255, 0.55)';
    for (let y = 0; y < 512; y += 64) {
      rCtx.fillRect(divX - 2, y + 8, 4, 36);
    }
  });

  // Outer road shoulder hazard ticks
  [10, 502].forEach((edgeX) => {
    for (let y = 0; y < 512; y += 32) {
      rCtx.fillStyle = y % 64 === 0 ? 'rgba(255, 42, 109, 0.7)' : 'rgba(15, 22, 36, 0.9)';
      rCtx.fillRect(edgeX - 4, y, 8, 22);
    }
  });

  const roadAlbedo = new THREE.CanvasTexture(roadCanvas);
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.repeat.set(1, 2);
  roadAlbedo.anisotropy = maxAnisotropy;

  // 2. Road roughness map (wet puddles + matte asphalt)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rgCtx = roughCanvas.getContext('2d')!;
  rgCtx.fillStyle = '#888888';
  rgCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 28; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const rad = 12 + Math.random() * 30;
    const puddle = rgCtx.createRadialGradient(px, py, 2, px, py, rad);
    puddle.addColorStop(0, '#222222'); // wet smooth reflection
    puddle.addColorStop(1, 'rgba(136,136,136,0)');
    rgCtx.fillStyle = puddle;
    rgCtx.beginPath();
    rgCtx.arc(px, py, rad, 0, Math.PI * 2);
    rgCtx.fill();
  }

  const roadRoughness = new THREE.CanvasTexture(roughCanvas);
  roadRoughness.wrapS = THREE.RepeatWrapping;
  roadRoughness.wrapT = THREE.RepeatWrapping;
  roadRoughness.repeat.set(1, 2);
  roadRoughness.anisotropy = maxAnisotropy;

  // 3. Train armored hull plating texture
  const trainCanvas = document.createElement('canvas');
  trainCanvas.width = 512;
  trainCanvas.height = 256;
  const tCtx = trainCanvas.getContext('2d')!;
  tCtx.fillStyle = '#192134';
  tCtx.fillRect(0, 0, 512, 256);

  // Armor panel seams
  tCtx.strokeStyle = '#0c111d';
  tCtx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    tCtx.beginPath();
    tCtx.moveTo(x, 0);
    tCtx.lineTo(x, 256);
    tCtx.stroke();
  }
  tCtx.beginPath();
  tCtx.moveTo(0, 128);
  tCtx.lineTo(512, 128);
  tCtx.stroke();

  // Rivets & tech vents
  tCtx.fillStyle = '#2b3754';
  for (let x = 16; x < 512; x += 64) {
    tCtx.fillRect(x, 145, 32, 48);
    tCtx.fillStyle = '#121827';
    for (let vy = 152; vy < 188; vy += 8) {
      tCtx.fillRect(x + 4, vy, 24, 3);
    }
    tCtx.fillStyle = '#2b3754';
  }

  // Dark tinted passenger windows row
  for (let x = 22; x < 490; x += 64) {
    tCtx.fillStyle = '#070b14';
    tCtx.fillRect(x, 42, 44, 52);
    tCtx.fillStyle = 'rgba(0, 240, 255, 0.22)';
    tCtx.fillRect(x + 3, 45, 38, 6);
  }

  const trainSideAlbedo = new THREE.CanvasTexture(trainCanvas);
  trainSideAlbedo.colorSpace = THREE.SRGBColorSpace;
  trainSideAlbedo.wrapS = THREE.RepeatWrapping;
  trainSideAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  trainSideAlbedo.anisotropy = maxAnisotropy;

  // 4. Skyscraper facade texture
  const bldgCanvas = document.createElement('canvas');
  bldgCanvas.width = 256;
  bldgCanvas.height = 512;
  const bCtx = bldgCanvas.getContext('2d')!;
  bCtx.fillStyle = '#0a0f1c';
  bCtx.fillRect(0, 0, 256, 512);

  for (let y = 12; y < 500; y += 20) {
    for (let x = 10; x < 246; x += 24) {
      const litRoll = Math.random();
      if (litRoll > 0.72) {
        bCtx.fillStyle = litRoll > 0.9 ? '#00f0ff' : litRoll > 0.82 ? '#ff2a6d' : '#ffd166';
      } else if (litRoll > 0.45) {
        bCtx.fillStyle = '#1e2c4a';
      } else {
        bCtx.fillStyle = '#0e1526';
      }
      bCtx.fillRect(x, y, 14, 10);
    }
  }

  const buildingFacade = new THREE.CanvasTexture(bldgCanvas);
  buildingFacade.colorSpace = THREE.SRGBColorSpace;
  buildingFacade.wrapS = THREE.RepeatWrapping;
  buildingFacade.wrapT = THREE.RepeatWrapping;
  buildingFacade.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sCtx = shCanvas.getContext('2d')!;
  const shGrad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
  shGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = shGrad;
  sCtx.fillRect(0, 0, 128, 128);

  const contactShadow = new THREE.CanvasTexture(shCanvas);

  return {
    roadAlbedo,
    roadRoughness,
    trainSideAlbedo,
    buildingFacade,
    contactShadow,
    dispose: () => {
      roadAlbedo.dispose();
      roadRoughness.dispose();
      trainSideAlbedo.dispose();
      buildingFacade.dispose();
      contactShadow.dispose();
    },
  };
}
