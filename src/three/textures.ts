import * as THREE from 'three';
import { DrugPropConfig, LabDataVisual, StationConfig, WasteColor } from '../types/osce';

function finishTexture(canvas: HTMLCanvasElement, maxAnisotropy = 4, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createWoodGrainTexture(
  baseHex = '#b8946e',
  grainHex = '#8f6b47',
  maxAnisotropy = 4,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Soft plank tonal banding
  const plankH = 128;
  for (let p = 0; p < 4; p++) {
    const py = p * plankH;
    const grad = ctx.createLinearGradient(0, py, 0, py + plankH);
    grad.addColorStop(0, p % 2 === 0 ? 'rgba(255,248,236,0.06)' : 'rgba(60,38,18,0.04)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(52,32,14,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, py, 512, plankH);

    // Organic wood grain fibers
    ctx.strokeStyle = grainHex;
    for (let g = 0; g < 26; g++) {
      const gy = py + 3 + g * 4.8;
      ctx.globalAlpha = 0.08 + ((g * 17 + p * 11) % 10) * 0.015;
      ctx.lineWidth = g % 4 === 0 ? 1.6 : 0.9;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        const wave = Math.sin(x * 0.018 + g * 0.7 + p * 2.1) * 2.2;
        if (x === 0) ctx.moveTo(x, gy + wave);
        else ctx.lineTo(x, gy + wave);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Subtle plank join seam
    ctx.fillStyle = 'rgba(42, 26, 12, 0.14)';
    ctx.fillRect(0, py + plankH - 1.5, 512, 1.5);
  }

  return finishTexture(canvas, maxAnisotropy, repeatX, repeatY);
}

export function createCeilingTileTexture(maxAnisotropy = 4, repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clean matte architectural acoustic ceiling base
  ctx.fillStyle = '#f4f5f6';
  ctx.fillRect(0, 0, 512, 512);

  const tiles = 2;
  const step = 512 / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      const x = gx * step;
      const y = gy * step;
      // Subtle recessed bevel lighting inside each 60x60 acoustic panel
      const panelGrad = ctx.createLinearGradient(x, y, x + step, y + step);
      panelGrad.addColorStop(0, '#f7f8f9');
      panelGrad.addColorStop(1, '#eef0f2');
      ctx.fillStyle = panelGrad;
      ctx.fillRect(x + 4, y + 4, step - 8, step - 8);

      // Fine acoustic pinhole micro-texture
      ctx.fillStyle = 'rgba(100, 116, 139, 0.08)';
      for (let i = 0; i < 65; i++) {
        const px = x + 10 + ((i * 53 + gx * 31) % (step - 20));
        const py = y + 10 + ((i * 89 + gy * 47) % (step - 20));
        ctx.fillRect(px, py, 2, 2);
      }
    }
  }

  // Brushed light-aluminum T-bar grid rails
  ctx.strokeStyle = '#d4d9df';
  ctx.lineWidth = 6;
  for (let i = 0; i <= tiles; i++) {
    const pos = i * step;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(512, pos);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < tiles; i++) {
    ctx.strokeRect(i * step + 4, 4, step - 8, step - 8);
    ctx.strokeRect(i * step + 4, step + 4, step - 8, step - 8);
  }

  return finishTexture(canvas, maxAnisotropy, repeatX, repeatY);
}

export function createUpholsteryTexture(baseHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven linen/mesh fabric grain
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, 0, 1.5, 256);
  }
  return finishTexture(canvas, maxAnisotropy, 3, 3);
}

export function createCorridorWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Realistic warm architectural alabaster plaster wall with ceiling-to-floor ambient shading
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#e8e5df');
  grad.addColorStop(0.14, '#f4f2ec');
  grad.addColorStop(0.66, '#f1eee8');
  grad.addColorStop(1, '#e4e0d8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stucco/plaster micro-texture so wall never looks flat digital
  for (let i = 0; i < 1400; i++) {
    const x = (i * 137) % 512;
    const y = (i * 251) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(110,104,96,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle architectural panel joints
  ctx.strokeStyle = 'rgba(148, 155, 165, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 360);
  ctx.stroke();

  // Soft architectural ambient shadow right under chair rail
  const shadowGrad = ctx.createLinearGradient(0, 355, 0, 385);
  shadowGrad.addColorStop(0, 'rgba(30, 41, 59, 0.1)');
  shadowGrad.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 355, 512, 30);

  return finishTexture(canvas, maxAnisotropy, 6, 1);
}

export function createFloorTexture(
  style: 'lab' | 'sterile' | 'warehouse' | 'pharmacy' | 'hospital' | 'lounge',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (style === 'lounge') {
    // Realistic warm natural European oak laminate planks with subtle wood grain & bevel joins
    ctx.fillStyle = '#c9b08e';
    ctx.fillRect(0, 0, 512, 512);
    const tones = ['#cfb896', '#c5ab87', '#d4be9f', '#c2a782'];
    for (let i = 0; i < 8; i++) {
      const y = i * 64;
      ctx.fillStyle = tones[i % tones.length];
      ctx.fillRect(0, y, 512, 62);
      // Organic grain streaks
      ctx.strokeStyle = 'rgba(112, 82, 52, 0.14)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 12; g++) {
        const gy = y + 4 + g * 4.8;
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 32) {
          const w = Math.sin(x * 0.02 + i * 1.4 + g) * 1.8;
          if (x === 0) ctx.moveTo(x, gy + w);
          else ctx.lineTo(x, gy + w);
        }
        ctx.stroke();
      }
      // Subtle highlight edge & dark bevel groove
      ctx.fillStyle = 'rgba(255, 248, 236, 0.18)';
      ctx.fillRect(0, y + 1, 512, 1.5);
      ctx.fillStyle = 'rgba(84, 60, 38, 0.28)';
      ctx.fillRect(0, y + 62, 512, 2);
      const splitX = (i * 193 + 84) % 480 + 16;
      ctx.fillRect(splitX, y, 2, 64);
    }
    return finishTexture(canvas, maxAnisotropy, 5, 5);
  }

  const palette: Record<
    Exclude<typeof style, 'lounge'>,
    { base: string; alt: string; grout: string; vein: string; speckle: string }
  > = {
    lab: { base: '#eaecef', alt: '#e4e7eb', grout: '#c3c9d1', vein: 'rgba(148,163,184,0.12)', speckle: 'rgba(71,85,105,0.06)' },
    sterile: { base: '#eef3f6', alt: '#e8eef2', grout: '#c5d1dc', vein: 'rgba(100,116,139,0.08)', speckle: 'rgba(51,65,85,0.045)' },
    warehouse: { base: '#d6dbe0', alt: '#cfd5dc', grout: '#aeb6bf', vein: 'rgba(71,85,105,0.14)', speckle: 'rgba(51,65,85,0.09)' },
    pharmacy: { base: '#f2eee7', alt: '#ebe6dd', grout: '#cec7bc', vein: 'rgba(148,136,122,0.14)', speckle: 'rgba(120,108,96,0.05)' },
    hospital: { base: '#edf0ef', alt: '#e7ebea', grout: '#c2cac8', vein: 'rgba(107,124,120,0.1)', speckle: 'rgba(71,85,105,0.055)' },
  };
  const p = palette[style];

  ctx.fillStyle = p.grout;
  ctx.fillRect(0, 0, 512, 512);
  const tiles = 4;
  const step = 512 / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      const tx = gx * step;
      const ty = gy * step;
      const tileGrad = ctx.createLinearGradient(tx, ty, tx + step, ty + step);
      tileGrad.addColorStop(0, (gx + gy) % 2 === 0 ? p.base : p.alt);
      tileGrad.addColorStop(1, (gx + gy) % 2 === 0 ? p.alt : p.base);
      ctx.fillStyle = tileGrad;
      ctx.fillRect(tx + 2, ty + 2, step - 4, step - 4);

      // Soft natural porcelain stone veining inside each tile
      ctx.strokeStyle = p.vein;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const vx0 = tx + 12 + ((gx * 29 + gy * 17) % 36);
      const vy0 = ty + 8 + ((gx * 19 + gy * 41) % 34);
      ctx.moveTo(vx0, vy0);
      ctx.bezierCurveTo(vx0 + 28, vy0 + 22, vx0 + 52, vy0 + 54, tx + step - 10, ty + step - 16);
      ctx.stroke();

      // Delicate mineral terrazzo flecks
      ctx.fillStyle = p.speckle;
      for (let s = 0; s < 22; s++) {
        const sx = tx + 6 + ((s * 37 + gx * 23 + gy * 13) % (step - 12));
        const sy = ty + 6 + ((s * 53 + gy * 29 + gx * 11) % (step - 12));
        ctx.fillRect(sx, sy, 2, 2);
      }

      // Subtle top-left bevel sheen
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(tx + 2, ty + 2, step - 4, 1.5);
      ctx.fillRect(tx + 2, ty + 2, 1.5, step - 4);
    }
  }
  return finishTexture(canvas, maxAnisotropy, 5, 5);
}

export function createCorridorFloorTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Realistic polished warm-stone hospital/campus granite tiles
  ctx.fillStyle = '#c8c3ba';
  ctx.fillRect(0, 0, 512, 512);
  const tiles = 4;
  const step = 512 / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      const tx = gx * step;
      const ty = gy * step;
      const g = ctx.createLinearGradient(tx, ty, tx + step, ty + step);
      g.addColorStop(0, (gx + gy) % 2 === 0 ? '#f0ece4' : '#eae5dc');
      g.addColorStop(1, (gx + gy) % 2 === 0 ? '#e9e4db' : '#efebe3');
      ctx.fillStyle = g;
      ctx.fillRect(tx + 2, ty + 2, step - 4, step - 4);

      // Subtle natural stone grain & terrazzo flecks
      for (let s = 0; s < 22; s++) {
        ctx.fillStyle = s % 3 === 0 ? 'rgba(100, 116, 139, 0.08)' : 'rgba(148, 134, 118, 0.07)';
        const sx = tx + 6 + ((s * 41 + gx * 23) % (step - 12));
        const sy = ty + 6 + ((s * 59 + gy * 17) % (step - 12));
        ctx.fillRect(sx, sy, 2.5, 2.5);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(tx + 2, ty + 2, step - 4, 1.5);
    }
  }

  // Refined architectural stone inlay walkway runner (subtle muted slate + warm stone trim)
  ctx.fillStyle = 'rgba(71, 85, 105, 0.075)';
  ctx.fillRect(148, 0, 216, 512);
  ctx.fillStyle = '#53687e';
  ctx.fillRect(142, 0, 7, 512);
  ctx.fillRect(363, 0, 7, 512);
  ctx.fillStyle = '#d4b8c1';
  ctx.fillRect(153, 0, 4, 512);
  ctx.fillRect(355, 0, 4, 512);

  // Architectural inlaid TEMAN FARMASI floor emblem along the center corridor runner
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(30, 41, 59, 0.58)';
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI', 256, 240);
  ctx.fillStyle = 'rgba(71, 85, 105, 0.62)';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText('OSCE UKMPPAI', 256, 263);
  ctx.restore();

  return finishTexture(canvas, maxAnisotropy, 1, 9);
}

export function createDynamicDrugLabelTexture(drug: DrugPropConfig, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Base background shifts when kedaluwarsa or bocor
  if (drug.condition === 'kedaluwarsa') {
    ctx.fillStyle = '#f5ecd4';
  } else if (drug.condition === 'bocor') {
    ctx.fillStyle = '#f3ece4';
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillRect(0, 0, 512, 320);

  // Header band by golongan
  const bandColors: Record<DrugPropConfig['golongan'], string> = {
    bebas: '#15803d',
    bebas_terbatas: '#1d4ed8',
    owa: '#0f766e',
    keras: '#b91c1c',
    narkotika: '#991b1b',
    psikotropika: '#7e22ce',
    sitotoksik: '#6b21a8',
  };
  ctx.fillStyle = bandColors[drug.golongan] || '#0f766e';
  ctx.fillRect(0, 0, 512, 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TEMAN FARMASI · BANK OBAT UKAI', 20, 35);

  // Golongan circle logo (top right)
  const cx = 460;
  const cy = 112;
  ctx.beginPath();
  ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  if (drug.golongan === 'bebas') {
    ctx.fillStyle = '#22c55e';
    ctx.fill();
  } else if (drug.golongan === 'bebas_terbatas') {
    ctx.fillStyle = '#2563eb';
    ctx.fill();
  } else if (drug.golongan === 'sitotoksik') {
    ctx.fillStyle = '#9333ea';
    ctx.fill();
  } else {
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  if (drug.golongan === 'keras' || drug.golongan === 'owa' || drug.golongan === 'psikotropika') {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('K', cx, cy + 12);
    ctx.textAlign = 'left';
  } else if (drug.golongan === 'narkotika') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+', cx, cy + 12);
    ctx.textAlign = 'left';
  }

  // Drug name & generic
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(drug.name.slice(0, 26), 20, 108);

  ctx.fillStyle = '#475569';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${drug.genericName.slice(0, 32)} · ${drug.strength}`, 20, 142);

  // Divider
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(20, 162, 472, 2);

  // Batch & ED
  ctx.fillStyle = '#334155';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText(`BATCH: ${drug.batch}`, 20, 202);
  ctx.fillStyle = drug.condition === 'kedaluwarsa' ? '#dc2626' : '#0f172a';
  ctx.fillText(`EXP  : ${drug.ed}`, 20, 234);

  // Barcode strips bottom right
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 24; i++) {
    const bw = i % 3 === 0 ? 4 : 2;
    ctx.fillRect(320 + i * 7, 190, bw, 56);
  }

  // Footer warning
  ctx.fillStyle = '#64748b';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  const warnText =
    drug.golongan === 'keras' || drug.golongan === 'psikotropika' || drug.golongan === 'narkotika'
      ? 'HARUS DENGAN RESEP DOKTER'
      : drug.golongan === 'sitotoksik'
        ? 'PERHATIAN: SEDIAAN SITOSTATIKA'
        : 'SIMPAN DI TEMPAT SEJUK & KERING';
  ctx.fillText(warnText, 20, 290);

  // Visual condition overlays!
  if (drug.condition === 'kedaluwarsa') {
    ctx.save();
    ctx.translate(256, 175);
    ctx.rotate(-0.22);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = 6;
    ctx.strokeRect(-145, -36, 290, 72);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
    ctx.font = 'bold 34px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KEDALUWARSA', 0, 12);
    ctx.restore();
  } else if (drug.condition === 'bocor') {
    ctx.fillStyle = 'rgba(180, 83, 9, 0.34)';
    ctx.beginPath();
    ctx.ellipse(340, 210, 95, 58, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(146, 64, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(360, 240, 50, 32, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (drug.condition === 'rusak') {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(40, 70);
    ctx.lineTo(140, 150);
    ctx.lineTo(110, 210);
    ctx.lineTo(220, 290);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,38,38,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 150);
    ctx.lineTo(260, 110);
    ctx.stroke();
  } else if (drug.condition === 'segel_rusak') {
    ctx.fillStyle = 'rgba(217, 119, 6, 0.88)';
    ctx.fillRect(0, 250, 512, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('SEGEL TERBUKA / RUSAK', 20, 273);
  } else if (drug.condition === 'endapan') {
    ctx.fillStyle = 'rgba(120, 113, 108, 0.35)';
    ctx.fillRect(0, 220, 512, 100);
  }

  return finishTexture(canvas, maxAnisotropy);
}

export function createStationPlaqueTexture(station: StationConfig, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 180;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 640, 180);
  ctx.fillStyle = '#e6c3cd';
  ctx.fillRect(0, 0, 18, 180);

  ctx.fillStyle = '#ffe0ea';
  ctx.font = 'bold 21px "IBM Plex Mono", monospace';
  ctx.fillText(`TEMAN FARMASI · DAY ${station.day} OSCE`, 42, 50);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`STATION ${String(station.stationNumber).padStart(2, '0')}`, 42, 112);

  ctx.fillStyle = '#fff4d4';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillText('SIMULATOR OSCE RESMI · TEMAN FARMASI', 42, 152);

  return finishTexture(canvas, maxAnisotropy);
}

export function createCorridorDoorPlaqueTexture(
  station: StationConfig,
  status: 'active' | 'locked' | 'done',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = status === 'active' ? '#182433' : status === 'done' ? '#25394f' : '#2b3645';
  ctx.fillRect(0, 0, 640, 200);

  // Left accent bar in palette
  ctx.fillStyle = status === 'active' ? '#e6c3cd' : status === 'done' ? '#fff4d4' : '#8aa4bf';
  ctx.fillRect(0, 0, 20, 200);

  // Status banner top-right
  const statusText =
    status === 'active' ? 'SIAP MASUK' : status === 'done' ? 'SELESAI' : 'TERKUNCI';
  ctx.fillStyle = status === 'active' ? '#f4d3de' : status === 'done' ? '#fff4d4' : '#111924';
  ctx.fillRect(438, 26, 178, 44);
  ctx.fillStyle = status === 'locked' ? '#ffffff' : '#13202e';
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, 527, 55);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "IBM Plex Mono", monospace';
  ctx.fillText(`STATION ${String(station.stationNumber).padStart(2, '0')}`, 42, 86);

  ctx.fillStyle = status === 'active' ? '#ffe0ea' : '#e2e8f0';
  ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    status === 'active'
      ? 'Klik Pintu & Baca Lembar Soal'
      : status === 'done'
        ? 'Station Telah Diselesaikan'
        : 'Ruang Ujian OSCE · Terkunci',
    42,
    134,
  );

  ctx.fillStyle = '#fff4d4';
  ctx.font = 'bold 17px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI · SIMULATOR OSCE UKMPPAI', 42, 174);

  return finishTexture(canvas, maxAnisotropy);
}

export function createCorridorWallBrandTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 512, 144);
  ctx.fillStyle = '#e6c3cd';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillStyle = '#6d86a1';
  ctx.fillRect(0, 134, 512, 10);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 18, 488, 108);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TEMAN FARMASI', 256, 72);

  ctx.fillStyle = '#ffe0ea';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.fillText('OFFICIAL 3D OSCE UKMPPAI SIMULATOR', 256, 106);

  return finishTexture(canvas, maxAnisotropy);
}

export function createCorridorBannerTexture(
  day: number,
  activeStationNum: number,
  completedCount: number,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#6d86a1';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillStyle = '#e6c3cd';
  ctx.fillRect(0, 238, 1024, 18);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe0ea';
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.fillText(`TEMAN FARMASI · SIMULASI 3D OSCE UKMPPAI · DAY ${day}`, 512, 74);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LORONG UJIAN 10 STATION BERURUTAN', 512, 146);

  ctx.fillStyle = '#fff4d4';
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.fillText(
    `GILIRAN AKTIF: STATION ${activeStationNum}  ·  SELESAI: ${completedCount}/10`,
    512,
    206,
  );

  return finishTexture(canvas, maxAnisotropy);
}

export function createDoorPaperTexture(station: StationConfig, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;

  // Sealed OSCE Door Instruction Cover (no theme or kisi-kisi leaked until participant clicks!)
  ctx.fillStyle = '#fdf7e9';
  ctx.fillRect(0, 0, 512, 680);
  ctx.strokeStyle = '#6d86a1';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 652);

  ctx.fillStyle = '#182433';
  ctx.fillRect(14, 14, 484, 108);
  ctx.fillStyle = '#e6c3cd';
  ctx.fillRect(14, 122, 484, 12);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe0ea';
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.fillText('LEMBAR SOAL PESERTA OSCE', 256, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`STATION ${String(station.stationNumber).padStart(2, '0')}`, 256, 102);

  // Clean document seal lines (redacted preview until clicked)
  ctx.fillStyle = '#fbf0d4';
  ctx.fillRect(46, 170, 420, 260);
  ctx.strokeStyle = '#33485e';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 170, 420, 260);

  ctx.fillStyle = '#13202e';
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SKENARIO & TEMA', 256, 240);
  ctx.fillText('TERSEGEL', 256, 280);

  ctx.fillStyle = '#1e2f42';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Klik / Tap lembar soal di pintu ini', 256, 344);
  ctx.fillText('untuk membuka soal & tema kasus', 256, 376);

  // Action callout box
  ctx.fillStyle = '#182433';
  ctx.fillRect(46, 470, 420, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "IBM Plex Mono", monospace';
  ctx.fillText('KLIK / E : BACA SOAL', 256, 516);

  ctx.fillStyle = '#13202e';
  ctx.font = 'bold 17px "IBM Plex Mono", monospace';
  ctx.fillText('WAKTU BACA: 1 MENIT · KERJA: 9 MENIT', 256, 594);
  ctx.fillStyle = '#1e2f42';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI · SIMULASI OSCE UKMPPAI', 256, 632);

  return finishTexture(canvas, maxAnisotropy);
}

export function createScreenTexture(
  kind: 'climatic' | 'hplc' | 'uv_vis' | 'ecg' | 'simrs' | 'notice',
  title: string,
  line1: string,
  line2: string,
  labData?: LabDataVisual,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'notice') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#243242';
    ctx.fillRect(0, 0, 512, 66);
    ctx.fillStyle = '#fbf0d4';
    ctx.fillRect(0, 66, 512, 7);
    ctx.strokeStyle = '#243242';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 310);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, 24, 43);
    ctx.fillStyle = '#1e293b';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(line1, 24, 128);
    ctx.fillStyle = '#465e78';
    ctx.font = '400 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(line2, 24, 172);
    ctx.fillStyle = '#233142';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText('Blueprint UKAI OSCE: Station 5 Istirahat', 24, 264);
    return finishTexture(canvas, maxAnisotropy);
  }

  // Dark instrument display
  ctx.fillStyle = '#0b1324';
  ctx.fillRect(0, 0, 512, 320);

  // Grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x, 280);
    ctx.stroke();
  }
  for (let y = 64; y < 280; y += 40) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(492, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillText(title.slice(0, 38), 18, 29);

  if (kind === 'climatic') {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 58px "IBM Plex Mono", monospace';
    ctx.fillText(line1, 32, 148);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 48px "IBM Plex Mono", monospace';
    ctx.fillText(line2, 32, 224);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText('ICH Q1A(R2) · LOGGER ACTIVE', 32, 284);
  } else if (kind === 'ecg') {
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const pts = [0, 0, 0, 6, -4, 48, -18, 6, 0, 0, 12, 0, 0, 0, 0, 6, -4, 48, -18, 6, 0, 0];
    pts.forEach((v, i) => {
      const px = 24 + i * 21;
      const py = 160 - v * 1.4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 34px "IBM Plex Mono", monospace';
    ctx.fillText(line1, 24, 246);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 28px "IBM Plex Mono", monospace';
    ctx.fillText(line2, 24, 292);
  } else if (kind === 'hplc' || kind === 'uv_vis') {
    ctx.strokeStyle = kind === 'hplc' ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const pts = labData?.chartPoints || [
      { x: 0, y: 5 },
      { x: 3, y: 8 },
      { x: 4.2, y: 95 },
      { x: 5.5, y: 7 },
      { x: 7, y: 5 },
    ];
    pts.forEach((p, idx) => {
      const px = 40 + (idx / Math.max(1, pts.length - 1)) * 430;
      const maxY = Math.max(...pts.map((pt) => pt.y), 1);
      const py = 240 - (p.y / maxY) * 155;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 17px "IBM Plex Mono", monospace';
    ctx.fillText(line1.slice(0, 44), 24, 274);
    ctx.fillStyle = '#5eead4';
    ctx.fillText(line2.slice(0, 44), 24, 300);
  } else {
    // SIM RS
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(line1.slice(0, 38), 24, 118);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '500 20px "IBM Plex Mono", monospace';
    ctx.fillText(line2.slice(0, 42), 24, 168);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(24, 210, 200, 18);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(24, 242, 310, 18);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 16px "IBM Plex Mono", monospace';
    ctx.fillText('KLIK KOMPUTER UNTUK DETAIL DATA', 24, 294);
  }

  return finishTexture(canvas, maxAnisotropy);
}

export function createWasteBinTexture(color: WasteColor, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const cfg: Record<WasteColor, { bg: string; fg: string; title: string; sub: string }> = {
    kuning: { bg: '#eab308', fg: '#0f172a', title: 'INFEKSIUS', sub: 'Kasa · Sarung Tangan' },
    cokelat: { bg: '#78350f', fg: '#fef3c7', title: 'FARMASI', sub: 'Obat ED · Kimia' },
    ungu: { bg: '#7e22ce', fg: '#f3e8ff', title: 'SITOTOKSIK', sub: 'Sisa Kemoterapi' },
    merah: { bg: '#dc2626', fg: '#fee2e2', title: 'RADIOAKTIF', sub: 'Limbah Radiasi' },
    hitam: { bg: '#1e293b', fg: '#f8fafc', title: 'DOMESTIK', sub: 'Non-Medis Bersih' },
    safety_box: { bg: '#facc15', fg: '#7f1d1d', title: 'SAFETY BOX', sub: 'Spuit & Benda Tajam' },
  };
  const c = cfg[color];

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = c.fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, 224, 288);

  // Hazard triangle icon
  ctx.beginPath();
  ctx.moveTo(128, 56);
  ctx.lineTo(176, 138);
  ctx.lineTo(80, 138);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = c.fg;
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', 128, 126);

  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(c.title, 128, 200);

  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(c.sub, 128, 240);

  return finishTexture(canvas, maxAnisotropy);
}

export function createPosterTexture(heading: string, lines: string[], accent = '#0f766e', maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Crisp bright poster sheet with dark slate frame so wall rules/instructions stand out sharply on #e6c3cd walls
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 384, 512);
  ctx.fillStyle = accent;
  ctx.fillRect(8, 8, 368, 84);
  ctx.fillStyle = '#fbf0d4';
  ctx.fillRect(8, 92, 368, 6);

  ctx.strokeStyle = '#243242';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 374, 502);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(heading.slice(0, 26), 24, 58);

  ctx.fillStyle = '#1e293b';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  lines.forEach((ln, i) => {
    ctx.fillStyle = accent;
    ctx.fillRect(24, 122 + i * 64, 8, 34);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(ln.slice(0, 28), 44, 147 + i * 64);
  });

  ctx.fillStyle = '#465e78';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI · UKMPPAI OSCE', 24, 480);

  return finishTexture(canvas, maxAnisotropy);
}

/**
 * Procedural architectural wall finish tailored realistically to each of the 10 OSCE environments.
 * Uses authentic clinical alabaster, cool cleanroom modular panels, soft hospital sage-stone,
 * warm apotek ivory plaster, and subtle industrial concrete rather than flat neon/pink walls.
 */
export function createRoomWallTexture(templateId: number, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const isSterile = templateId === 2 || templateId === 8;
  const isLab = templateId === 1 || templateId === 3;
  const isWarehouse = templateId === 4 || templateId === 5;
  const isHospital = templateId === 7;
  const isLounge = templateId === 9 || templateId === 10;

  // Domain-authentic natural wall palette with subtle ceiling-to-floor ambient occlusion gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (isSterile) {
    grad.addColorStop(0, '#e3eaef');
    grad.addColorStop(0.18, '#eef2f5');
    grad.addColorStop(0.75, '#e8edf1');
    grad.addColorStop(1, '#dce3e9');
  } else if (isLab) {
    grad.addColorStop(0, '#e8ebee');
    grad.addColorStop(0.16, '#f4f5f6');
    grad.addColorStop(0.72, '#eff1f3');
    grad.addColorStop(1, '#e1e5e9');
  } else if (isWarehouse) {
    grad.addColorStop(0, '#dfe3e6');
    grad.addColorStop(0.18, '#eaedf0');
    grad.addColorStop(0.7, '#e2e6ea');
    grad.addColorStop(1, '#d3d8de');
  } else if (isHospital) {
    grad.addColorStop(0, '#e6ecea');
    grad.addColorStop(0.18, '#f2f5f4');
    grad.addColorStop(0.72, '#ebf0ee');
    grad.addColorStop(1, '#dce3e0');
  } else if (isLounge) {
    grad.addColorStop(0, '#eae4dc');
    grad.addColorStop(0.16, '#f6f2ec');
    grad.addColorStop(0.75, '#f0ebe3');
    grad.addColorStop(1, '#e4ddd3');
  } else {
    // Apotek komunitas (T6): warm architectural ivory plaster
    grad.addColorStop(0, '#ebe6df');
    grad.addColorStop(0.16, '#f7f4ee');
    grad.addColorStop(0.74, '#f2eee7');
    grad.addColorStop(1, '#e6e0d7');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle realistic matte plaster / painted gypsum micro-grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 173) % 512;
    const y = (i * 269) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.24)' : 'rgba(71,85,105,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  if (isSterile) {
    // Modular GMP cleanroom aluminum-framed sandwich panels
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + 2, 0, 2, 512);
    }
    // Hygienic epoxy lower dado + brushed rail + coved skirting
    ctx.fillStyle = '#dde5ec';
    ctx.fillRect(0, 344, 512, 132);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 338, 512, 7);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 474, 512, 38);
  } else if (isLab) {
    // Lower clean ceramic backsplash lab tiles + subtle chair rail
    ctx.fillStyle = '#e5e9ee';
    ctx.fillRect(0, 326, 512, 186);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.4;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 326);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 326; y <= 512; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 318, 512, 8);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 488, 512, 24);
  } else if (isWarehouse) {
    // Painted architectural concrete block seams + protective epoxy wainscot
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
    ctx.lineWidth = 1.2;
    for (let y = 0; y < 340; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 36) % 2 === 0 ? 0 : 48;
      for (let x = offset; x < 512; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 36);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#cfd7df';
    ctx.fillRect(0, 344, 512, 140);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 336, 512, 8);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 482, 512, 30);
    if (templateId === 5) {
      // Understated industrial safety hazard baseboard stripe for B3 area
      ctx.fillStyle = 'rgba(217, 160, 16, 0.72)';
      for (let x = -32; x < 540; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 512);
        ctx.lineTo(x + 14, 512);
        ctx.lineTo(x + 28, 490);
        ctx.lineTo(x + 14, 490);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (isHospital) {
    // Calm modern hospital ward: soft sage-tinted lower vinyl wall guard + oak/slate rail
    ctx.fillStyle = '#d7e2de';
    ctx.fillRect(0, 340, 512, 172);
    ctx.fillStyle = '#5c7c77';
    ctx.fillRect(0, 330, 512, 10);
    ctx.fillStyle = '#e5ded4';
    ctx.fillRect(0, 323, 512, 7);
    ctx.fillStyle = '#3f5250';
    ctx.fillRect(0, 486, 512, 26);
  } else if (isLounge) {
    // Warm modern clinic consultation/lounge: subtle warm stone wainscot + tasteful blush pinstripe
    ctx.fillStyle = '#e6dfd5';
    ctx.fillRect(0, 342, 512, 170);
    ctx.fillStyle = 'rgba(130, 110, 92, 0.1)';
    for (let x = 0; x < 512; x += 28) {
      ctx.fillRect(x, 342, 12, 170);
    }
    ctx.fillStyle = '#b99c80';
    ctx.fillRect(0, 334, 512, 8);
    ctx.fillStyle = '#d8b4bf';
    ctx.fillRect(0, 330, 512, 4);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 486, 512, 26);
  } else {
    // Apotek Komunitas (T6): refined architectural wainscoting + subtle oak trim & brand blush accent line
    ctx.fillStyle = '#e8e2d9';
    ctx.fillRect(0, 340, 512, 172);
    ctx.strokeStyle = 'rgba(120, 113, 104, 0.22)';
    ctx.lineWidth = 2;
    for (let x = 20; x < 492; x += 120) {
      ctx.strokeRect(x, 362, 100, 108);
    }
    ctx.fillStyle = '#5c7288';
    ctx.fillRect(0, 332, 512, 8);
    ctx.fillStyle = '#d8b4bf';
    ctx.fillRect(0, 327, 512, 5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 488, 512, 24);
  }

  return finishTexture(canvas, maxAnisotropy, 2, 1);
}

/**
 * Helper: Paints realistic layered sunlit cumulus clouds & soft atmospheric sky.
 */
function paintRealisticSkyAndClouds(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  topColor = '#6fa2d1',
  midColor = '#b9d6ee',
  horizonColor = '#f4efe6',
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, topColor);
  sky.addColorStop(0.55, midColor);
  sky.addColorStop(1, horizonColor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 12);

  // Soft sunlit volumetric clouds (multi-layered translucent radial puffs)
  const clouds = [
    { x: 135, y: 74, rx: 88, ry: 26 },
    { x: 182, y: 64, rx: 64, ry: 24 },
    { x: 438, y: 62, rx: 98, ry: 28 },
    { x: 492, y: 74, rx: 72, ry: 22 },
    { x: 295, y: 102, rx: 76, ry: 18 },
  ];
  clouds.forEach((c) => {
    const cg = ctx.createRadialGradient(c.x, c.y - 6, 4, c.x, c.y, c.rx);
    cg.addColorStop(0, 'rgba(255, 254, 250, 0.86)');
    cg.addColorStop(0.55, 'rgba(247, 250, 254, 0.45)');
    cg.addColorStop(1, 'rgba(247, 250, 254, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Helper: Paints natural multi-toned tropical tree foliage canopies (shadow, midtone, sunlit crown)
 * instead of flat circles.
 */
function paintNaturalTreeCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
): void {
  // Woody trunk hint
  ctx.fillStyle = '#5c4d41';
  ctx.fillRect(cx - radius * 0.08, cy + radius * 0.25, radius * 0.16, radius * 0.9);

  // Layered organic foliage tufts: deep shade -> olive midtone -> warm sunlit top
  const tufts = [
    { dx: -0.45, dy: 0.18, r: 0.56, col: '#35503e' },
    { dx: 0.42, dy: 0.2, r: 0.54, col: '#385441' },
    { dx: 0.0, dy: 0.1, r: 0.68, col: '#45684f' },
    { dx: -0.32, dy: -0.14, r: 0.52, col: '#52795b' },
    { dx: 0.3, dy: -0.1, r: 0.48, col: '#5a8363' },
    { dx: -0.06, dy: -0.32, r: 0.46, col: '#749c74' },
    { dx: 0.14, dy: -0.26, r: 0.32, col: '#8fb488' },
  ];
  tufts.forEach((t) => {
    const g = ctx.createRadialGradient(
      cx + t.dx * radius - radius * 0.1,
      cy + t.dy * radius - radius * 0.12,
      radius * 0.05,
      cx + t.dx * radius,
      cy + t.dy * radius,
      t.r * radius,
    );
    g.addColorStop(0, t.col);
    g.addColorStop(1, 'rgba(42, 66, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + t.dx * radius, cy + t.dy * radius, t.r * radius, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * Helper: Paints a modern glass-and-concrete university / hospital building facade with depth.
 */
function paintModernBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facadeColor: string,
  glassColor: string,
  floors: number,
  cols: number,
): void {
  const bGrad = ctx.createLinearGradient(x, y, x + w, y);
  bGrad.addColorStop(0, facadeColor);
  bGrad.addColorStop(0.75, facadeColor);
  bGrad.addColorStop(1, 'rgba(51, 65, 85, 0.38)');
  ctx.fillStyle = bGrad;
  ctx.fillRect(x, y, w, h);

  // Rooftop parapet trim
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(x, y, w, 4);

  // Recessed glass window bands
  const padX = 12;
  const padY = 14;
  const cellW = (w - padX * 2) / cols;
  const cellH = (h - padY * 1.5) / floors;
  for (let r = 0; r < floors; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + padX + c * cellW + 3;
      const wy = y + padY + r * cellH + 3;
      const ww = cellW - 6;
      const wh = cellH * 0.56;
      const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      wg.addColorStop(0, glassColor);
      wg.addColorStop(1, 'rgba(226, 240, 252, 0.58)');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(wx, wy, ww, 2);
    }
  }
}

/**
 * Generates realistic architectural window / glass-partition scenic backdrops
 * specific to each of the 10 OSCE pharmacy environments.
 */
export function createRoomWindowBackdropTexture(templateId: number, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  if (templateId === 2 || templateId === 8) {
    // Cleanroom / Dispensing Observation Window overlooking bright ISO Class laboratory corridor
    const bg = ctx.createLinearGradient(0, 0, 0, 360);
    bg.addColorStop(0, '#cfdbe5');
    bg.addColorStop(0.45, '#e7eef4');
    bg.addColorStop(0.75, '#dce5ed');
    bg.addColorStop(1, '#c3cfd9');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 360);

    // Perspective recessed ceiling & HEPA light panels in adjacent cleanroom
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let x = 50; x < 580; x += 175) {
      ctx.fillRect(x, 18, 120, 20);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, 18, 120, 20);
    }
    // Subtle perspective wall columns & brushed stainless cleanroom equipment silhouettes
    ctx.fillStyle = '#c5d1dc';
    ctx.fillRect(0, 120, 640, 2);
    [68, 255, 445].forEach((tx, idx) => {
      const tankGrad = ctx.createLinearGradient(tx, 130, tx + 115, 130);
      tankGrad.addColorStop(0, '#9eb0c2');
      tankGrad.addColorStop(0.42, '#dce5ee');
      tankGrad.addColorStop(0.78, '#a6b7c8');
      tankGrad.addColorStop(1, '#7f93a7');
      ctx.fillStyle = tankGrad;
      ctx.fillRect(tx, 136 + idx * 10, 115, 168);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.fillRect(tx + 12, 152 + idx * 10, 91, 44);
    });
    // Clean frosted safety glass manifestation strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fillRect(0, 286, 640, 48);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 15px "IBM Plex Mono", monospace';
    ctx.fillText(
      templateId === 2
        ? 'OBSERVASI AREA BERSIH CPOB · TEKANAN +15 Pa · ISO CLASS 7'
        : 'JENDELA OBSERVASI PENYERAHAN & RACIK · PASS-THROUGH AKTIF',
      46,
      316,
    );
  } else if (templateId === 4 || templateId === 5) {
    // High warehouse clerestory daylight window with sunlit campus skyline & soft volumetric sunbeam
    paintRealisticSkyAndClouds(ctx, 640, 240, '#7ba4ca', '#c7dced', '#f2ece1');
    paintModernBuilding(ctx, 20, 165, 210, 145, '#b6c2ce', '#7c96b0', 3, 5);
    paintModernBuilding(ctx, 370, 145, 245, 165, '#aab8c6', '#6f8aa6', 4, 5);
    paintNaturalTreeCluster(ctx, 285, 245, 58);
    ctx.fillStyle = '#73828f';
    ctx.fillRect(0, 286, 640, 74);

    // Subtle sunlit atmospheric shaft
    const beam = ctx.createLinearGradient(120, 0, 360, 360);
    beam.addColorStop(0, 'rgba(255, 250, 235, 0.24)');
    beam.addColorStop(1, 'rgba(255, 250, 235, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(90, 0);
    ctx.lineTo(260, 0);
    ctx.lineTo(420, 360);
    ctx.lineTo(190, 360);
    ctx.closePath();
    ctx.fill();
  } else if (templateId === 6) {
    // Modern Apotek Storefront Window with bright daytime urban streetscape & tropical greenery
    paintRealisticSkyAndClouds(ctx, 640, 215, '#76a4ce', '#c3dcef', '#f4efe6');
    paintModernBuilding(ctx, 24, 118, 155, 158, '#d5dde4', '#86a2be', 4, 4);
    paintModernBuilding(ctx, 206, 98, 178, 178, '#c8d3de', '#7a98b6', 5, 4);
    paintModernBuilding(ctx, 412, 128, 196, 148, '#d8dfe6', '#8ca7c2', 4, 5);

    // Layered street trees
    paintNaturalTreeCluster(ctx, 98, 224, 52);
    paintNaturalTreeCluster(ctx, 286, 228, 56);
    paintNaturalTreeCluster(ctx, 496, 222, 54);
    paintNaturalTreeCluster(ctx, 595, 232, 46);

    // Subtle architectural awning overhang shadow + clean frosted lower privacy film
    const awning = ctx.createLinearGradient(0, 0, 0, 48);
    awning.addColorStop(0, 'rgba(30, 41, 59, 0.28)');
    awning.addColorStop(1, 'rgba(30, 41, 59, 0)');
    ctx.fillStyle = awning;
    ctx.fillRect(0, 0, 640, 48);

    ctx.fillStyle = 'rgba(250, 248, 244, 0.88)';
    ctx.fillRect(0, 268, 640, 92);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 266, 640, 2);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('APOTEK TEMAN FARMASI · LAYANAN SWAMEDIKASI & KIE', 38, 320);
  } else if (templateId === 7 || templateId === 10) {
    // Hospital Ward / Lounge Courtyard Window overlooking serene sunlit tropical garden & campus
    paintRealisticSkyAndClouds(ctx, 640, 225, '#6c9dc9', '#bfd9ee', '#f3ede2');

    // Distant sunlit hospital pavilion in soft atmospheric perspective
    paintModernBuilding(ctx, 360, 146, 240, 112, '#cfd9e3', '#96b1ca', 3, 5);
    paintModernBuilding(ctx, 30, 162, 180, 96, '#d6dfe7', '#9fb8cf', 3, 4);

    // Lush layered tropical courtyard canopy
    [65, 160, 265, 365, 470, 570].forEach((tx, i) => {
      paintNaturalTreeCluster(ctx, tx, 232 + (i % 2) * 12, 56 + (i % 3) * 8);
    });

    // Sunlit courtyard lawn
    const lawn = ctx.createLinearGradient(0, 275, 0, 360);
    lawn.addColorStop(0, '#6a8d68');
    lawn.addColorStop(1, '#4c6d4e');
    ctx.fillStyle = lawn;
    ctx.fillRect(0, 278, 640, 82);

    // Subtle crisp translucent aluminum venetian blinds at top of hospital ward window
    if (templateId === 7) {
      for (let y = 10; y < 86; y += 14) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
        ctx.fillRect(0, y, 640, 6);
        ctx.fillStyle = 'rgba(100, 116, 139, 0.22)';
        ctx.fillRect(0, y + 6, 640, 2);
      }
    }
  } else if (templateId === 9) {
    // Private Counseling Room: Architectural Frosted Acid-Etched Glass Partition with soft warm daylight glow
    const bg = ctx.createLinearGradient(0, 0, 640, 360);
    bg.addColorStop(0, '#eef1f3');
    bg.addColorStop(0.5, '#f6f5f2');
    bg.addColorStop(1, '#e6ebef');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 360);

    // Soft blurred exterior pharmacy silhouette behind frosted glass
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fillRect(60, 110, 140, 210);
    ctx.fillRect(420, 130, 160, 190);

    // Acid-etched horizontal privacy frosting stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let y = 44; y < 320; y += 44) {
      ctx.fillRect(0, y, 640, 26);
    }
    ctx.fillStyle = '#334155';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('RUANG KONSELING PRIVASI · APOTEKER BERLISENSI', 76, 188);
  } else {
    // T1 (R&D Lab) & T3 (QC Lab): Sunlit Modern Pharmaceutical Faculty Campus Window
    paintRealisticSkyAndClouds(ctx, 640, 225, '#6e9ec9', '#c0d9ee', '#f3eee4');
    paintModernBuilding(ctx, 42, 128, 220, 152, '#cad5df', '#7d9ab7', 4, 5);
    paintModernBuilding(ctx, 336, 112, 254, 168, '#becbd7', '#7290ae', 4, 6);
    paintNaturalTreeCluster(ctx, 18, 242, 48);
    paintNaturalTreeCluster(ctx, 294, 240, 56);
    paintNaturalTreeCluster(ctx, 610, 245, 50);

    const ground = ctx.createLinearGradient(0, 275, 0, 360);
    ground.addColorStop(0, '#6a896c');
    ground.addColorStop(1, '#4f6d52');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 278, 640, 82);
  }

  // Subtle soft daylight glass reflection streak & frame inner shadow
  const gloss = ctx.createLinearGradient(60, 0, 220, 360);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.moveTo(70, 0);
  ctx.lineTo(195, 0);
  ctx.lineTo(45, 360);
  ctx.lineTo(-40, 360);
  ctx.closePath();
  ctx.fill();

  // Inner glass perimeter ambient shadow
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.16)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 632, 352);

  return finishTexture(canvas, maxAnisotropy);
}
