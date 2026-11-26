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

export function createFloorTexture(
  style: 'lab' | 'sterile' | 'warehouse' | 'pharmacy' | 'hospital' | 'lounge',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (style === 'lounge') {
    // Warm modern oak laminate planks
    ctx.fillStyle = '#d8c2a5';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      const y = i * 64;
      ctx.fillStyle = i % 2 === 0 ? '#d2ba9b' : '#dcc7ab';
      ctx.fillRect(0, y, 512, 62);
      ctx.fillStyle = 'rgba(110, 82, 52, 0.08)';
      for (let g = 0; g < 14; g++) {
        ctx.fillRect(0, y + g * 4.2, 512, 1);
      }
      ctx.fillStyle = '#b49876';
      ctx.fillRect(0, y + 62, 512, 2);
      const splitX = (i * 190 + 90) % 512;
      ctx.fillRect(splitX, y, 2, 64);
    }
    return finishTexture(canvas, maxAnisotropy, 5, 5);
  }

  const palette: Record<typeof style, { base: string; alt: string; grout: string }> = {
    lab: { base: '#e9eff5', alt: '#e2eaf2', grout: '#cbd5e1' },
    sterile: { base: '#e4f1f4', alt: '#dcecef', grout: '#bfd6dc' },
    warehouse: { base: '#d5dce3', alt: '#ced6de', grout: '#aeb8c2' },
    pharmacy: { base: '#f3f1eb', alt: '#ece9e1', grout: '#d6d2c8' },
    hospital: { base: '#e8f1ee', alt: '#e0ebe7', grout: '#c3d5cf' },
  };
  const p = palette[style];

  ctx.fillStyle = p.grout;
  ctx.fillRect(0, 0, 512, 512);
  const tiles = 4;
  const step = 512 / tiles;
  for (let gx = 0; gx < tiles; gx++) {
    for (let gy = 0; gy < tiles; gy++) {
      ctx.fillStyle = (gx + gy) % 2 === 0 ? p.base : p.alt;
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
      // Subtle speckle
      ctx.fillStyle = 'rgba(15, 23, 42, 0.025)';
      for (let s = 0; s < 16; s++) {
        const sx = gx * step + 6 + ((s * 37 + gx * 19) % (step - 12));
        const sy = gy * step + 6 + ((s * 53 + gy * 23) % (step - 12));
        ctx.fillRect(sx, sy, 3, 3);
      }
    }
  }
  return finishTexture(canvas, maxAnisotropy, 6, 6);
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

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 640, 180);
  ctx.fillStyle = '#0d9488';
  ctx.fillRect(0, 0, 16, 180);

  ctx.fillStyle = '#5eead4';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText(`DAY ${station.day} · STATION ${station.stationNumber} · TEMPLATE ${station.templateId}`, 40, 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(station.title.slice(0, 32), 40, 110);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(station.templateName.slice(0, 48), 40, 148);

  return finishTexture(canvas, maxAnisotropy);
}

export function createDoorPaperTexture(station: StationConfig, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 680);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 512, 74);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`SOAL OSCE · STATION ${station.stationNumber}`, 28, 46);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(station.title.slice(0, 34), 28, 120);

  ctx.fillStyle = '#334155';
  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  const words = station.doorInstruction.scenario.split(' ');
  let line = '';
  let y = 164;
  for (const w of words) {
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 450) {
      ctx.fillText(line, 28, y);
      line = w + ' ';
      y += 28;
      if (y > 380) break;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, 28, y);

  ctx.fillStyle = '#0f766e';
  ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TUGAS PESERTA:', 28, 430);

  ctx.fillStyle = '#1e293b';
  ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
  station.doorInstruction.tasks.slice(0, 4).forEach((t, idx) => {
    ctx.fillText(`${idx + 1}. ${t.slice(0, 46)}`, 28, 466 + idx * 36);
  });

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(28, 610, 456, 44);
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 16px "IBM Plex Mono", monospace';
  ctx.fillText('FASE 1: 1 MENIT BACA SOAL · FASE 2: 9 MENIT', 42, 638);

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
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, 24, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(line1, 24, 124);
    ctx.fillStyle = '#475569';
    ctx.font = '400 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(line2, 24, 168);
    ctx.fillStyle = '#0f766e';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText('Blueprint UKAI OSCE: Station 5 Istirahat', 24, 260);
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

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 384, 512);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 384, 86);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(heading.slice(0, 26), 24, 54);

  ctx.fillStyle = '#1e293b';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  lines.forEach((ln, i) => {
    ctx.fillStyle = accent;
    ctx.fillRect(24, 120 + i * 64, 8, 34);
    ctx.fillStyle = '#0f172a';
    ctx.fillText(ln.slice(0, 28), 44, 145 + i * 64);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI · UKMPPAI OSCE', 24, 480);

  return finishTexture(canvas, maxAnisotropy);
}
