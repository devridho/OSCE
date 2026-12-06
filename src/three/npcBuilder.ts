import * as THREE from 'three';
import { NpcRole } from '../types/osce';

export interface NpcBuildOptions {
  gender?: 'male' | 'female';
  name?: string;
  variantSeed?: number;
  wearingHijab?: boolean;
}

export interface BuiltNpc {
  group: THREE.Group;
  mouth: THREE.Mesh;
  headGroup: THREE.Group;
  upperBody: THREE.Group;
  eyelids: THREE.Mesh[];
}

function addShadow(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function makeMat(
  params: THREE.MeshStandardMaterialParameters,
  disposables: Array<{ dispose: () => void }>,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  disposables.push(m);
  return m;
}

function hexToRgb(hex: number): { r: number; g: number; b: number } {
  return {
    r: (hex >> 16) & 255,
    g: (hex >> 8) & 255,
    b: hex & 255,
  };
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
}

function shiftColor(hex: number, dr: number, dg: number, db: number, a = 1): string {
  const c = hexToRgb(hex);
  return rgbStr(c.r + dr, c.g + dg, c.b + db, a);
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates a woven cloth/linen CanvasTexture with subtle fiber grain & vertical seam shading
 * so clothing looks like soft fabric rather than flat plastic.
 */
function createFabricTexture(
  baseHex: number,
  pattern: 'solid' | 'subtle_stripe' | 'batik_accent' | 'knit',
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const c = hexToRgb(baseHex);

  ctx.fillStyle = rgbStr(c.r, c.g, c.b);
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical drape shading
  const drapeGrad = ctx.createLinearGradient(0, 0, 256, 0);
  drapeGrad.addColorStop(0, 'rgba(0,0,0,0.06)');
  drapeGrad.addColorStop(0.25, 'rgba(255,255,255,0.04)');
  drapeGrad.addColorStop(0.5, 'rgba(0,0,0,0.03)');
  drapeGrad.addColorStop(0.75, 'rgba(255,255,255,0.04)');
  drapeGrad.addColorStop(1, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = drapeGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine textile weave
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.032)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
    ctx.fillRect(x, 0, 1, 256);
  }

  if (pattern === 'subtle_stripe') {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let x = 8; x < 256; x += 24) {
      ctx.fillRect(x, 0, 2, 256);
    }
  } else if (pattern === 'knit') {
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.2;
    for (let y = 6; y < 256; y += 10) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const yOff = (x / 8) % 2 === 0 ? -2 : 2;
        if (x === 0) ctx.moveTo(x, y + yOff);
        else ctx.lineTo(x, y + yOff);
      }
      ctx.stroke();
    }
  } else if (pattern === 'batik_accent') {
    // Refined understated Indonesian geometric kawung-inspired motif
    ctx.strokeStyle = 'rgba(255,248,236,0.14)';
    ctx.fillStyle = 'rgba(255,248,236,0.08)';
    ctx.lineWidth = 1.2;
    for (let gy = 16; gy < 256; gy += 32) {
      for (let gx = 16; gx < 256; gx += 32) {
        ctx.beginPath();
        ctx.arc(gx, gy, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  disposables.push(tex);
  return tex;
}

/**
 * Generates a realistic 512x512 procedural human face CanvasTexture mapped onto a
 * SphereGeometry(phiStart = -Math.PI/2, phiLength = Math.PI*2), where u = 0.5 (x = 256)
 * faces directly forward (+Z) and the UV seam is hidden cleanly at the back (-Z).
 */
function createHumanFaceTexture(
  params: {
    skinHex: number;
    hairHex: number;
    gender: 'male' | 'female';
    elderly?: boolean;
    sleeping?: boolean;
  },
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const { skinHex, hairHex, gender, elderly = false, sleeping = false } = params;
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const skin = hexToRgb(skinHex);
  const hair = hexToRgb(hairHex);

  // 1. Base warm skin tone
  ctx.fillStyle = rgbStr(skin.r, skin.g, skin.b);
  ctx.fillRect(0, 0, W, H);

  // 2. Soft anatomical skin shading (forehead light, jaw/neck shadow, temples slightly shaded)
  const vGrad = ctx.createLinearGradient(0, 60, 0, 440);
  vGrad.addColorStop(0, shiftColor(skinHex, 10, 7, 5, 0.35));
  vGrad.addColorStop(0.35, shiftColor(skinHex, 14, 10, 7, 0.22));
  vGrad.addColorStop(0.68, shiftColor(skinHex, 0, -2, -3, 0.08));
  vGrad.addColorStop(0.88, shiftColor(skinHex, -22, -20, -18, 0.36));
  vGrad.addColorStop(1, shiftColor(skinHex, -34, -30, -26, 0.55));
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle side-face contour shading so face feels dimensional
  const sideGrad = ctx.createRadialGradient(256, 255, 42, 256, 260, 175);
  sideGrad.addColorStop(0, 'rgba(255,244,235,0.12)');
  sideGrad.addColorStop(0.65, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(1, shiftColor(skinHex, -26, -24, -22, 0.32));
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, W, H);

  // 3. Natural healthy cheek warmth / subsurface blush
  const blushAlpha = gender === 'female' ? 0.24 : 0.14;
  [214, 298].forEach((cx) => {
    const blush = ctx.createRadialGradient(cx, 286, 4, cx, 286, 26);
    blush.addColorStop(0, `rgba(218, 118, 106, ${blushAlpha})`);
    blush.addColorStop(0.6, `rgba(210, 112, 98, ${blushAlpha * 0.4})`);
    blush.addColorStop(1, 'rgba(210, 112, 98, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, 286, 26, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft brow-ridge / eye-socket ambient shadow
  [226, 286].forEach((ex) => {
    const socket = ctx.createRadialGradient(ex, 248, 4, ex, 248, 22);
    socket.addColorStop(0, shiftColor(skinHex, -26, -24, -22, 0.26));
    socket.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = socket;
    ctx.beginPath();
    ctx.ellipse(ex, 248, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle nose bridge highlight & soft under-nose shadow
  const noseHi = ctx.createLinearGradient(256, 244, 256, 294);
  noseHi.addColorStop(0, 'rgba(255,248,240,0.04)');
  noseHi.addColorStop(0.55, 'rgba(255,248,240,0.22)');
  noseHi.addColorStop(1, 'rgba(255,248,240,0.06)');
  ctx.fillStyle = noseHi;
  ctx.beginPath();
  ctx.ellipse(256, 272, 5.5, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = shiftColor(skinHex, -36, -32, -28, 0.34);
  ctx.beginPath();
  ctx.ellipse(256, 297, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Subtle nostrils
  ctx.fillStyle = shiftColor(skinHex, -65, -58, -50, 0.42);
  ctx.beginPath();
  ctx.ellipse(250, 296, 2.8, 1.8, -0.2, 0, Math.PI * 2);
  ctx.ellipse(262, 296, 2.8, 1.8, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // 4. Expressive realistic eyes
  const eyePositions = [
    { x: 227, dir: -1 },
    { x: 285, dir: 1 },
  ];

  eyePositions.forEach(({ x: ex, dir }) => {
    const ey = 250;
    if (sleeping) {
      // Calm resting closed eyelids
      ctx.strokeStyle = shiftColor(skinHex, -65, -56, -48, 0.85);
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 13, ey - 1);
      ctx.quadraticCurveTo(ex, ey + 6, ex + 13, ey - 1);
      ctx.stroke();
      return;
    }

    // Almond sclera shape
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - 14, ey + 1);
    ctx.quadraticCurveTo(ex, ey - 9.5, ex + 14, ey + 1);
    ctx.quadraticCurveTo(ex, ey + 7.5, ex - 14, ey + 1);
    ctx.closePath();

    // Off-white natural sclera with soft edge shading
    const scleraGrad = ctx.createRadialGradient(ex, ey, 3, ex, ey, 14);
    scleraGrad.addColorStop(0, '#f7f4ef');
    scleraGrad.addColorStop(0.75, '#ebe5dc');
    scleraGrad.addColorStop(1, '#d3c5ba');
    ctx.fillStyle = scleraGrad;
    ctx.fill();
    ctx.clip();

    // Soft upper eyelid shadow cast onto top of eyeball
    ctx.fillStyle = 'rgba(40, 24, 18, 0.18)';
    ctx.fillRect(ex - 16, ey - 11, 32, 6);

    // Rich dark-brown Indonesian iris with radial depth
    const irisR = gender === 'female' ? 6.6 : 6.0;
    const irisGrad = ctx.createRadialGradient(ex, ey + 0.5, 1.2, ex, ey, irisR);
    irisGrad.addColorStop(0, '#120b07');
    irisGrad.addColorStop(0.42, '#2d1a10');
    irisGrad.addColorStop(0.82, '#4c2e1e');
    irisGrad.addColorStop(1, '#1d100a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey + 0.3, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#090605';
    ctx.beginPath();
    ctx.arc(ex, ey + 0.3, irisR * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Specular eye catchlights (brings warmth and life!)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(ex - 2.1, ey - 1.9, 1.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.beginPath();
    ctx.arc(ex + 2.3, ey + 2.0, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Upper lash line (gracefully slightly thicker for female)
    ctx.strokeStyle = '#1f1612';
    ctx.lineWidth = gender === 'female' ? 2.6 : 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 14.5, ey + 1.2);
    ctx.quadraticCurveTo(ex, ey - 9.8, ex + 14.5, ey + 1.2);
    ctx.stroke();

    // Subtle outer lash flick for female
    if (gender === 'female') {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex + dir * 13, ey);
      ctx.lineTo(ex + dir * 16.5, ey - 2.6);
      ctx.stroke();
    }

    // Soft lower lid crease
    ctx.strokeStyle = shiftColor(skinHex, -42, -38, -34, 0.45);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ex - 11, ey + 3.2);
    ctx.quadraticCurveTo(ex, ey + 8.5, ex + 11, ey + 3.2);
    ctx.stroke();

    // Natural upper eyelid fold crease
    ctx.strokeStyle = shiftColor(skinHex, -46, -40, -34, 0.42);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ex - 13, ey - 7);
    ctx.quadraticCurveTo(ex, ey - 14.5, ex + 13, ey - 6.5);
    ctx.stroke();
  });

  // 5. Natural eyebrows (hair-colored feathered arch)
  const browColor = elderly
    ? 'rgba(135, 138, 145, 0.78)'
    : rgbStr(hair.r * 0.85, hair.g * 0.85, hair.b * 0.85, 0.82);
  ctx.strokeStyle = browColor;
  ctx.lineCap = 'round';
  eyePositions.forEach(({ x: ex, dir }) => {
    const browY = gender === 'female' ? 231 : 233;
    ctx.lineWidth = gender === 'female' ? 3.2 : 4.6;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 14, browY + 1.5);
    ctx.quadraticCurveTo(ex + dir * 2, browY - (gender === 'female' ? 5.2 : 3.2), ex + dir * 16, browY + 2.2);
    ctx.stroke();
  });

  // 6. Natural friendly lips (soft blended lip base behind subtle 3D animated mouth)
  const lipY = 323;
  const lipColorUpper = gender === 'female' ? 'rgba(176, 92, 92, 0.82)' : 'rgba(156, 96, 86, 0.68)';
  const lipColorLower = gender === 'female' ? 'rgba(196, 110, 108, 0.78)' : 'rgba(168, 108, 96, 0.62)';

  // Upper lip Cupid's bow
  ctx.fillStyle = lipColorUpper;
  ctx.beginPath();
  ctx.moveTo(239, lipY + 1);
  ctx.quadraticCurveTo(249, lipY - 5.5, 256, lipY - 3);
  ctx.quadraticCurveTo(263, lipY - 5.5, 273, lipY + 1);
  ctx.quadraticCurveTo(256, lipY + 2.5, 239, lipY + 1);
  ctx.fill();

  // Lower lip
  ctx.fillStyle = lipColorLower;
  ctx.beginPath();
  ctx.moveTo(241, lipY + 1);
  ctx.quadraticCurveTo(256, lipY + 10.5, 271, lipY + 1);
  ctx.quadraticCurveTo(256, lipY + 2.5, 241, lipY + 1);
  ctx.fill();

  // Gentle smile crease
  ctx.strokeStyle = 'rgba(98, 46, 42, 0.62)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(239, lipY + 0.5);
  ctx.quadraticCurveTo(256, lipY + 3.2, 273, lipY + 0.5);
  ctx.stroke();

  // Soft lower-lip highlight
  ctx.fillStyle = 'rgba(255, 238, 234, 0.28)';
  ctx.beginPath();
  ctx.ellipse(256, lipY + 5, 6.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle chin indentation shadow
  ctx.fillStyle = shiftColor(skinHex, -30, -26, -24, 0.25);
  ctx.beginPath();
  ctx.ellipse(256, 336, 11, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 7. Gentle character lines for elderly patients (warm & dignified, not harsh)
  if (elderly) {
    ctx.strokeStyle = shiftColor(skinHex, -42, -38, -32, 0.34);
    ctx.lineWidth = 1.25;
    // Soft laugh lines (nasolabial folds)
    ctx.beginPath();
    ctx.moveTo(238, 294);
    ctx.quadraticCurveTo(231, 308, 234, 323);
    ctx.moveTo(274, 294);
    ctx.quadraticCurveTo(281, 308, 278, 323);
    ctx.stroke();

    // Subtle forehead creases
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(228, 206);
    ctx.quadraticCurveTo(256, 203, 284, 206);
    ctx.moveTo(234, 214);
    ctx.quadraticCurveTo(256, 212, 278, 214);
    ctx.stroke();
  }

  // Soft subtle beard shadow for male adults (non-elderly / subtle grooming)
  if (gender === 'male' && !elderly) {
    const jawShadow = ctx.createRadialGradient(256, 332, 8, 256, 332, 34);
    jawShadow.addColorStop(0, 'rgba(35, 30, 28, 0.08)');
    jawShadow.addColorStop(1, 'rgba(35, 30, 28, 0)');
    ctx.fillStyle = jawShadow;
    ctx.beginPath();
    ctx.ellipse(256, 332, 32, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

/**
 * Creates a subtly sculpted anatomical human head BufferGeometry (oval cranium,
 * tapered chin, gentle cheekbones, and natural back-of-head curvature) with the
 * UV seam cleanly positioned on the back (-Z) and front face centered at u = 0.5 (+Z).
 */
function createSculptedHeadGeometry(
  radius: number,
  gender: 'male' | 'female',
  disposables: Array<{ dispose: () => void }>,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 28, 22, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  const widthFactor = gender === 'female' ? 0.85 : 0.88;
  const heightFactor = 1.09;
  const depthFactor = 0.94;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / radius;
    const ny = v.y / radius;
    const nz = v.z / radius;

    let x = v.x * widthFactor;
    let y = v.y * heightFactor;
    let z = v.z * depthFactor;

    // Taper lower jaw and refine chin for natural face silhouette
    if (ny < -0.05) {
      const t = Math.min(1, (-ny - 0.05) / 0.95);
      const jawNarrow = gender === 'female' ? 0.24 : 0.16;
      x *= 1 - t * jawNarrow;
      if (nz > 0) {
        // Gentle forward chin projection
        z += radius * 0.055 * Math.sin(t * Math.PI) * Math.max(0, nz);
      } else {
        // Subtle inward taper under back of skull/nape
        z *= 1 - t * 0.12;
      }
    }

    // Subtle cheekbone fullness
    if (ny > -0.25 && ny < 0.1 && nz > 0.2) {
      const cheekMask = Math.exp(-Math.pow((ny + 0.07) / 0.16, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.52) / 0.28, 2));
      x += Math.sign(nx) * radius * 0.032 * cheekMask;
      z += radius * 0.025 * cheekMask;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  disposables.push(geo);
  return geo;
}

/**
 * Creates a smooth contoured torso mesh using LatheGeometry scaled into an
 * elliptical cross-section (shoulders -> chest -> waist -> hips).
 */
function createTorsoGeometry(
  gender: 'male' | 'female',
  pregnant: boolean,
  disposables: Array<{ dispose: () => void }>,
): THREE.BufferGeometry {
  // Profile from pelvis (y = 0) up to base of neck (y = 0.56)
  const shoulderW = gender === 'female' ? 0.195 : 0.222;
  const chestW = gender === 'female' ? 0.176 : 0.195;
  const waistW = gender === 'female' ? (pregnant ? 0.185 : 0.146) : 0.168;
  const hipW = gender === 'female' ? 0.188 : 0.174;

  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(hipW * 0.92, 0.015),
    new THREE.Vector2(hipW, 0.09),
    new THREE.Vector2(waistW, 0.22),
    new THREE.Vector2(chestW, 0.37),
    new THREE.Vector2(shoulderW, 0.48),
    new THREE.Vector2(shoulderW * 0.72, 0.535),
    new THREE.Vector2(0.075, 0.56),
    new THREE.Vector2(0.01, 0.565),
  ];

  const geo = new THREE.LatheGeometry(pts, 22);
  // Elliptical chest-to-back ratio (wider along X, slimmer along Z)
  geo.scale(1.0, 1.0, 0.62);

  // If pregnant, smoothly sculpt a natural belly curve on the front (+Z)
  if (pregnant) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      if (pz > 0.01 && py > 0.04 && py < 0.36) {
        const yMask = Math.sin(((py - 0.04) / 0.32) * Math.PI);
        const xMask = Math.max(0, 1 - (px / 0.19) * (px / 0.19));
        pos.setZ(i, pz + 0.105 * yMask * xMask);
      }
    }
    pos.needsUpdate = true;
  }

  geo.computeVertexNormals();
  disposables.push(geo);
  return geo;
}

/**
 * Helper to construct a realistic 2-segment articulated arm (shoulder cap, upper arm,
 * elbow, tapered forearm, cuff, and sculpted hand) anchored at the shoulder joint.
 */
function buildArticulatedArm(
  side: -1 | 1,
  seated: boolean,
  sleeveMat: THREE.Material,
  skinMat: THREE.Material,
  cuffMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const armPivot = new THREE.Group();

  // Rounded shoulder cap
  const shoulderGeo = new THREE.SphereGeometry(0.056, 12, 10);
  const upperGeo = new THREE.CylinderGeometry(0.049, 0.043, 0.25, 12);
  const elbowGeo = new THREE.SphereGeometry(0.042, 10, 10);
  const forearmGeo = new THREE.CylinderGeometry(0.041, 0.032, 0.23, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.035, 0.034, 0.025, 12);
  const handGeo = new THREE.SphereGeometry(0.034, 12, 10);
  const thumbGeo = new THREE.CapsuleGeometry(0.009, 0.022, 4, 6);
  disposables.push(shoulderGeo, upperGeo, elbowGeo, forearmGeo, cuffGeo, handGeo, thumbGeo);

  const shoulder = addShadow(new THREE.Mesh(shoulderGeo, sleeveMat));
  armPivot.add(shoulder);

  const upper = addShadow(new THREE.Mesh(upperGeo, sleeveMat));
  upper.position.y = -0.125;
  armPivot.add(upper);

  // Forearm pivot at elbow
  const elbowPivot = new THREE.Group();
  elbowPivot.position.y = -0.25;
  armPivot.add(elbowPivot);

  const elbow = addShadow(new THREE.Mesh(elbowGeo, sleeveMat));
  elbowPivot.add(elbow);

  const forearm = addShadow(new THREE.Mesh(forearmGeo, sleeveMat));
  forearm.position.y = -0.115;
  elbowPivot.add(forearm);

  const cuff = new THREE.Mesh(cuffGeo, cuffMat);
  cuff.position.y = -0.222;
  elbowPivot.add(cuff);

  // Sculpted hand (slightly flattened palm + subtle thumb)
  const hand = addShadow(new THREE.Mesh(handGeo, skinMat));
  hand.scale.set(0.75, 1.3, 0.95);
  hand.position.set(0, -0.268, 0.006);
  elbowPivot.add(hand);

  const thumb = new THREE.Mesh(thumbGeo, skinMat);
  thumb.position.set(-side * 0.022, -0.255, 0.024);
  thumb.rotation.z = side * 0.55;
  thumb.rotation.x = 0.35;
  elbowPivot.add(thumb);

  if (seated) {
    // Relaxed seated posture: hands resting toward lap/desk/clipboard
    armPivot.rotation.x = -0.34;
    armPivot.rotation.z = side * 0.12;
    elbowPivot.rotation.x = -0.82;
    elbowPivot.rotation.z = -side * 0.16;
  } else {
    // Natural standing posture with gentle elbow flexion
    armPivot.rotation.x = -0.06;
    armPivot.rotation.z = side * 0.08;
    elbowPivot.rotation.x = -0.22;
    elbowPivot.rotation.z = -side * 0.04;
  }

  return armPivot;
}

/**
 * Builds sculpted leather/clinical footwear sitting flush on y = 0.
 */
function buildShoe(
  shoeMat: THREE.Material,
  soleMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const shoe = new THREE.Group();
  const soleGeo = new THREE.BoxGeometry(0.088, 0.02, 0.21);
  const upperGeo = new THREE.CapsuleGeometry(0.042, 0.11, 6, 10);
  const heelGeo = new THREE.CylinderGeometry(0.039, 0.042, 0.055, 10);
  disposables.push(soleGeo, upperGeo, heelGeo);

  const sole = addShadow(new THREE.Mesh(soleGeo, soleMat));
  sole.position.set(0, 0.01, 0.032);
  shoe.add(sole);

  const upper = addShadow(new THREE.Mesh(upperGeo, shoeMat));
  upper.rotation.x = Math.PI / 2;
  upper.scale.set(1.0, 1.0, 0.72);
  upper.position.set(0, 0.04, 0.045);
  shoe.add(upper);

  const heel = addShadow(new THREE.Mesh(heelGeo, shoeMat));
  heel.position.set(0, 0.048, -0.028);
  shoe.add(heel);

  return shoe;
}

/**
 * Builds slim realistic eyeglasses for penguji, dokter_dpjp, or pasien_lansia.
 */
function buildEyeglasses(
  frameMat: THREE.Material,
  lensMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const glasses = new THREE.Group();
  const rimGeo = new THREE.TorusGeometry(0.027, 0.0028, 8, 18);
  const lensGeo = new THREE.CircleGeometry(0.0255, 16);
  const bridgeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.024, 6);
  const templeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.125, 6);
  disposables.push(rimGeo, lensGeo, bridgeGeo, templeGeo);

  [-0.04, 0.04].forEach((rx) => {
    const rim = new THREE.Mesh(rimGeo, frameMat);
    rim.scale.set(1.15, 0.82, 1);
    rim.position.set(rx, 0, 0);
    glasses.add(rim);

    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.scale.set(1.12, 0.78, 1);
    lens.position.set(rx, 0, 0.0005);
    glasses.add(lens);

    const temple = new THREE.Mesh(templeGeo, frameMat);
    temple.rotation.x = Math.PI / 2;
    temple.position.set(rx < 0 ? -0.072 : 0.072, 0.004, -0.062);
    glasses.add(temple);
  });

  const bridge = new THREE.Mesh(bridgeGeo, frameMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.004, 0.001);
  glasses.add(bridge);

  return glasses;
}

/**
 * Builds realistic layered hair or a gracefully draped Indonesian hijab onto the headGroup.
 */
function addHairOrHijab(
  headGroup: THREE.Group,
  upperBody: THREE.Group,
  params: {
    gender: 'male' | 'female';
    wearingHijab: boolean;
    isChemo?: boolean;
    hairMat: THREE.Material;
    hijabMat: THREE.Material;
    hijabInnerMat: THREE.Material;
    disposables: Array<{ dispose: () => void }>;
  },
): void {
  const { gender, wearingHijab, isChemo, hairMat, hijabMat, hijabInnerMat, disposables } = params;

  if (isChemo) {
    // Soft comfortable clinical knit beanie/headwrap
    const capGeo = new THREE.SphereGeometry(0.149, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const bandGeo = new THREE.TorusGeometry(0.132, 0.017, 10, 24);
    disposables.push(capGeo, bandGeo);
    const cap = addShadow(new THREE.Mesh(capGeo, hijabMat));
    cap.scale.set(0.9, 1.08, 0.98);
    cap.position.set(0, 0.014, -0.008);
    cap.rotation.x = -0.58;
    headGroup.add(cap);

    const band = new THREE.Mesh(bandGeo, hijabInnerMat);
    band.rotation.x = Math.PI / 2 - 0.58;
    band.scale.set(0.9, 0.98, 1);
    band.position.set(0, 0.042, -0.014);
    headGroup.add(band);
    return;
  }

  if (gender === 'female' && wearingHijab) {
    // Inner ciput band cleanly framing the forehead above eyebrows
    const ciputGeo = new THREE.SphereGeometry(0.145, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.53);
    disposables.push(ciputGeo);
    const ciput = new THREE.Mesh(ciputGeo, hijabInnerMat);
    ciput.scale.set(0.89, 1.08, 0.96);
    ciput.position.set(0, 0.014, -0.006);
    ciput.rotation.x = -0.54;
    headGroup.add(ciput);

    // Outer contoured hijab wrap enclosing crown, sides, and back of head (leaving face oval cleanly open)
    const wrapGeo = new THREE.SphereGeometry(0.156, 26, 20, -Math.PI * 0.5, Math.PI * 2, 0, Math.PI * 0.56);
    disposables.push(wrapGeo);
    const wrap = addShadow(new THREE.Mesh(wrapGeo, hijabMat));
    wrap.scale.set(0.94, 1.12, 1.03);
    wrap.position.set(0, 0.016, -0.016);
    wrap.rotation.x = -0.64;
    headGroup.add(wrap);

    // Soft side-cheek framing folds + under-chin tuck
    const cheekFoldGeo = new THREE.CapsuleGeometry(0.03, 0.13, 6, 10);
    const chinWrapGeo = new THREE.TorusGeometry(0.098, 0.024, 10, 22, Math.PI * 1.15);
    disposables.push(cheekFoldGeo, chinWrapGeo);

    [-0.108, 0.108].forEach((fx) => {
      const fold = addShadow(new THREE.Mesh(cheekFoldGeo, hijabMat));
      fold.position.set(fx, -0.032, 0.012);
      fold.rotation.z = fx < 0 ? -0.14 : 0.14;
      fold.rotation.x = 0.06;
      headGroup.add(fold);
    });

    const chinWrap = addShadow(new THREE.Mesh(chinWrapGeo, hijabMat));
    chinWrap.position.set(0, -0.132, 0.006);
    chinWrap.rotation.x = Math.PI / 2 + 0.14;
    chinWrap.rotation.z = -Math.PI * 0.08;
    headGroup.add(chinWrap);

    // Subtle back hair bun volume beneath hijab
    const bunVolGeo = new THREE.SphereGeometry(0.068, 12, 10);
    disposables.push(bunVolGeo);
    const bunVol = addShadow(new THREE.Mesh(bunVolGeo, hijabMat));
    bunVol.position.set(0, -0.02, -0.135);
    headGroup.add(bunVol);

    // Draped fabric shawl flowing cleanly over collarbone & shoulders on upperBody
    const drapePts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.175, 0.02),
      new THREE.Vector2(0.205, 0.09),
      new THREE.Vector2(0.18, 0.17),
      new THREE.Vector2(0.105, 0.235),
    ];
    const drapeGeo = new THREE.LatheGeometry(drapePts, 20);
    drapeGeo.scale(1.06, 1.0, 0.72);
    disposables.push(drapeGeo);
    const drape = addShadow(new THREE.Mesh(drapeGeo, hijabMat));
    drape.position.set(0, 0.37, 0.005);
    upperBody.add(drape);
    return;
  }

  if (gender === 'female') {
    // Realistic styled female hair: full sculpted crown, side-swept bangs, framing locks & neat low clinical bun
    const crownGeo = new THREE.SphereGeometry(0.151, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const bangLeftGeo = new THREE.SphereGeometry(0.066, 14, 12);
    const bangRightGeo = new THREE.SphereGeometry(0.052, 12, 10);
    const sideLockGeo = new THREE.CapsuleGeometry(0.034, 0.14, 6, 10);
    const backHairGeo = new THREE.SphereGeometry(0.136, 18, 14);
    const bunGeo = new THREE.SphereGeometry(0.064, 14, 12);
    disposables.push(crownGeo, bangLeftGeo, bangRightGeo, sideLockGeo, backHairGeo, bunGeo);

    const crown = addShadow(new THREE.Mesh(crownGeo, hairMat));
    crown.scale.set(0.92, 1.1, 0.99);
    crown.position.set(0, 0.018, -0.012);
    crown.rotation.x = -0.58;
    headGroup.add(crown);

    // Graceful asymmetrical side-swept bangs above eyebrows
    const bangL = addShadow(new THREE.Mesh(bangLeftGeo, hairMat));
    bangL.scale.set(1.35, 0.54, 0.68);
    bangL.position.set(-0.042, 0.098, 0.088);
    bangL.rotation.set(0.28, -0.22, 0.24);
    headGroup.add(bangL);

    const bangR = addShadow(new THREE.Mesh(bangRightGeo, hairMat));
    bangR.scale.set(1.22, 0.5, 0.65);
    bangR.position.set(0.064, 0.092, 0.082);
    bangR.rotation.set(0.25, 0.32, -0.34);
    headGroup.add(bangR);

    // Soft side-framing hair locks
    [-0.106, 0.106].forEach((sx) => {
      const lock = addShadow(new THREE.Mesh(sideLockGeo, hairMat));
      lock.position.set(sx, -0.022, -0.016);
      lock.rotation.z = sx < 0 ? 0.08 : -0.08;
      headGroup.add(lock);
    });

    // Back hair volume & neat clinical bun
    const backHair = addShadow(new THREE.Mesh(backHairGeo, hairMat));
    backHair.scale.set(0.92, 1.05, 0.82);
    backHair.position.set(0, -0.015, -0.048);
    headGroup.add(backHair);

    const bun = addShadow(new THREE.Mesh(bunGeo, hairMat));
    bun.scale.set(1.05, 0.95, 0.85);
    bun.position.set(0, -0.045, -0.145);
    headGroup.add(bun);
    return;
  }

  // Male layered neat parted hair (crown + sculpted swept front quiff + clean tapered temples & nape)
  const crownGeo = new THREE.SphereGeometry(0.148, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.53);
  const quiffGeo = new THREE.SphereGeometry(0.066, 14, 12);
  const sideGeo = new THREE.BoxGeometry(0.024, 0.085, 0.105);
  const backGeo = new THREE.SphereGeometry(0.13, 16, 12);
  disposables.push(crownGeo, quiffGeo, sideGeo, backGeo);

  const crown = addShadow(new THREE.Mesh(crownGeo, hairMat));
  crown.scale.set(0.91, 1.08, 0.97);
  crown.position.set(0, 0.02, -0.01);
  crown.rotation.x = -0.58;
  headGroup.add(crown);

  const quiff = addShadow(new THREE.Mesh(quiffGeo, hairMat));
  quiff.scale.set(1.5, 0.48, 0.82);
  quiff.position.set(0.012, 0.106, 0.072);
  quiff.rotation.set(0.18, 0.12, -0.14);
  headGroup.add(quiff);

  [-0.116, 0.116].forEach((sx) => {
    const side = new THREE.Mesh(sideGeo, hairMat);
    side.position.set(sx, 0.025, -0.02);
    headGroup.add(side);
  });

  const back = addShadow(new THREE.Mesh(backGeo, hairMat));
  back.scale.set(0.88, 0.86, 0.78);
  back.position.set(0, 0.0, -0.042);
  headGroup.add(back);
}

/**
 * Adds a realistic clinical stethoscope draped smoothly around the doctor's neck.
 */
function addStethoscope(
  upperBody: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
): void {
  const tubeMat = makeMat({ color: 0x1e293b, roughness: 0.36, metalness: 0.15 }, disposables);
  const metalMat = makeMat({ color: 0xdbe4ee, roughness: 0.2, metalness: 0.82 }, disposables);

  // Smooth curve looping behind neck and draping over front chest lapels
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.088, 0.31, 0.128),
    new THREE.Vector3(-0.095, 0.44, 0.112),
    new THREE.Vector3(-0.082, 0.545, 0.03),
    new THREE.Vector3(0.0, 0.562, -0.068),
    new THREE.Vector3(0.082, 0.545, 0.03),
    new THREE.Vector3(0.095, 0.44, 0.112),
    new THREE.Vector3(0.085, 0.28, 0.132),
  ]);
  const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.0085, 8, false);
  const chestPieceGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.011, 16);
  const earTipGeo = new THREE.SphereGeometry(0.011, 8, 8);
  disposables.push(tubeGeo, chestPieceGeo, earTipGeo);

  upperBody.add(new THREE.Mesh(tubeGeo, tubeMat));

  // Brushed metallic diaphragm chestpiece on right chest
  const chestPiece = new THREE.Mesh(chestPieceGeo, metalMat);
  chestPiece.rotation.x = Math.PI / 2;
  chestPiece.position.set(0.085, 0.275, 0.138);
  upperBody.add(chestPiece);

  // Subtle binaural earpiece tips on left chest
  [-0.014, 0.014].forEach((ox) => {
    const tip = new THREE.Mesh(earTipGeo, metalMat);
    tip.position.set(-0.088 + ox, 0.304, 0.132);
    upperBody.add(tip);
  });
}

/**
 * Adds a crisp official ID badge lanyard around the neck (for doctors, examiners, witnesses, examinees).
 */
function addIdLanyard(
  upperBody: THREE.Group,
  strapColor: number,
  disposables: Array<{ dispose: () => void }>,
): void {
  const strapMat = makeMat({ color: strapColor, roughness: 0.72 }, disposables);
  const cardMat = makeMat({ color: 0xf8fafc, roughness: 0.35 }, disposables);
  const accentMat = makeMat({ color: strapColor, roughness: 0.45 }, disposables);

  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.055, 0.545, 0.03),
    new THREE.Vector3(-0.042, 0.44, 0.118),
    new THREE.Vector3(0.0, 0.34, 0.135),
    new THREE.Vector3(0.042, 0.44, 0.118),
    new THREE.Vector3(0.055, 0.545, 0.03),
  ]);
  const strapGeo = new THREE.TubeGeometry(strapCurve, 18, 0.0055, 6, false);
  const cardGeo = new THREE.BoxGeometry(0.058, 0.082, 0.006);
  const stripeGeo = new THREE.BoxGeometry(0.054, 0.016, 0.007);
  disposables.push(strapGeo, cardGeo, stripeGeo);

  upperBody.add(new THREE.Mesh(strapGeo, strapMat));

  const card = new THREE.Mesh(cardGeo, cardMat);
  card.position.set(0.0, 0.295, 0.138);
  upperBody.add(card);

  const stripe = new THREE.Mesh(stripeGeo, accentMat);
  stripe.position.set(0.0, 0.322, 0.139);
  upperBody.add(stripe);
}

/**
 * Core realistic multi-part procedural human character builder.
 */
function buildRealisticHuman(
  config: {
    gender: 'male' | 'female';
    seated: boolean;
    skinHex: number;
    hairHex: number;
    coatHex: number;
    coatPattern: 'solid' | 'subtle_stripe' | 'batik_accent' | 'knit';
    innerHex: number;
    pantsHex: number;
    shoeHex: number;
    hijabHex?: number;
    wearingHijab: boolean;
    hasGlasses: boolean;
    hasStethoscope: boolean;
    lanyardColor?: number;
    isPregnant?: boolean;
    isElderly?: boolean;
    isChemo?: boolean;
    holdClipboard?: boolean;
    isLabCoat?: boolean;
  },
  disposables: Array<{ dispose: () => void }>,
): BuiltNpc {
  const group = new THREE.Group();

  // Textures & PBR Materials (with >= 0.25 roughness separation between cloth, skin, hair, and glossy metal/shoes)
  const faceTex = createHumanFaceTexture(
    {
      skinHex: config.skinHex,
      hairHex: config.hairHex,
      gender: config.gender,
      elderly: config.isElderly,
    },
    disposables,
  );
  const coatTex = createFabricTexture(config.coatHex, config.coatPattern, disposables);
  const pantsTex = createFabricTexture(config.pantsHex, 'solid', disposables);

  const faceMat = makeMat({ map: faceTex, roughness: 0.56, metalness: 0.0 }, disposables);
  const skinMat = makeMat({ color: config.skinHex, roughness: 0.56, metalness: 0.0 }, disposables);
  const coatMat = makeMat({ map: coatTex, roughness: 0.86, metalness: 0.0 }, disposables);
  const innerMat = makeMat({ color: config.innerHex, roughness: 0.82, metalness: 0.0 }, disposables);
  const pantsMat = makeMat({ map: pantsTex, roughness: 0.88, metalness: 0.0 }, disposables);
  const hairMat = makeMat({ color: config.hairHex, roughness: 0.44, metalness: 0.06 }, disposables);
  const shoeMat = makeMat({ color: config.shoeHex, roughness: 0.24, metalness: 0.14 }, disposables);
  const soleMat = makeMat({ color: 0x111827, roughness: 0.72, metalness: 0.04 }, disposables);
  const beltMat = makeMat({ color: 0x1e1b18, roughness: 0.3, metalness: 0.2 }, disposables);
  const buttonMat = makeMat({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.25 }, disposables);
  const lipColor = config.gender === 'female' ? 0xb45e60 : 0x9b6258;
  const mouthMat = makeMat({ color: lipColor, roughness: 0.46, metalness: 0.0 }, disposables);

  const hijabBase = config.hijabHex ?? 0xc8a2b0;
  const hijabTex = createFabricTexture(hijabBase, 'solid', disposables);
  const hijabMat = makeMat({ map: hijabTex, roughness: 0.87, metalness: 0.0 }, disposables);
  const hijabInnerMat = makeMat(
    { color: new THREE.Color(hijabBase).multiplyScalar(0.75), roughness: 0.88 },
    disposables,
  );

  // =========================================================================
  // 1. LOWER BODY (Anatomical Seated vs Standing Posture, Feet Flush on y = 0)
  // =========================================================================
  const hipY = config.seated ? 0.5 : 0.84;

  const pelvisGeo = new THREE.SphereGeometry(0.165, 16, 12);
  disposables.push(pelvisGeo);
  const pelvis = addShadow(new THREE.Mesh(pelvisGeo, pantsMat));
  pelvis.scale.set(config.gender === 'female' ? 1.12 : 1.04, 0.56, 0.78);
  pelvis.position.set(0, hipY, config.seated ? -0.02 : 0);
  group.add(pelvis);

  if (config.seated) {
    // Seated posture: horizontal thighs resting cleanly on chair seat (y = 0.48),
    // rounded knees, vertical calves descending cleanly to flat shoes on floor (y = 0)
    const thighGeo = new THREE.CylinderGeometry(0.072, 0.06, 0.34, 12);
    const kneeGeo = new THREE.SphereGeometry(0.059, 10, 10);
    const calfGeo = new THREE.CylinderGeometry(0.057, 0.044, 0.42, 12);
    disposables.push(thighGeo, kneeGeo, calfGeo);

    [-0.1, 0.1].forEach((lx) => {
      const thigh = addShadow(new THREE.Mesh(thighGeo, pantsMat));
      thigh.rotation.x = Math.PI / 2 - 0.04;
      thigh.position.set(lx, 0.525, 0.14);
      group.add(thigh);

      const knee = addShadow(new THREE.Mesh(kneeGeo, pantsMat));
      knee.position.set(lx, 0.515, 0.31);
      group.add(knee);

      const calf = addShadow(new THREE.Mesh(calfGeo, pantsMat));
      calf.position.set(lx, 0.285, 0.325);
      calf.rotation.x = 0.04;
      group.add(calf);

      const shoe = buildShoe(shoeMat, soleMat, disposables);
      shoe.position.set(lx, 0, 0.335);
      group.add(shoe);
    });
  } else {
    // Standing posture: sculpted tapered thighs, knees, calves, and shoes flush on y = 0
    const thighGeo = new THREE.CylinderGeometry(0.076, 0.058, 0.4, 12);
    const kneeGeo = new THREE.SphereGeometry(0.056, 10, 10);
    const calfGeo = new THREE.CylinderGeometry(0.055, 0.041, 0.39, 12);
    disposables.push(thighGeo, kneeGeo, calfGeo);

    [-0.095, 0.095].forEach((lx) => {
      const thigh = addShadow(new THREE.Mesh(thighGeo, pantsMat));
      thigh.position.set(lx, 0.64, 0);
      group.add(thigh);

      const knee = addShadow(new THREE.Mesh(kneeGeo, pantsMat));
      knee.position.set(lx, 0.44, 0.008);
      group.add(knee);

      const calf = addShadow(new THREE.Mesh(calfGeo, pantsMat));
      calf.position.set(lx, 0.245, -0.005);
      group.add(calf);

      const shoe = buildShoe(shoeMat, soleMat, disposables);
      shoe.position.set(lx, 0, 0.008);
      group.add(shoe);
    });
  }

  // =========================================================================
  // 2. UPPER BODY GROUP (Pivots at hips for natural gentle breathing!)
  // =========================================================================
  const upperBody = new THREE.Group();
  upperBody.position.set(0, hipY, config.seated ? -0.02 : 0);
  group.add(upperBody);

  // Contoured torso (LatheGeometry)
  const torsoGeo = createTorsoGeometry(config.gender, Boolean(config.isPregnant), disposables);
  const torso = addShadow(new THREE.Mesh(torsoGeo, coatMat));
  upperBody.add(torso);

  // Coat skirt/hem extension for lab coats, blazers, or maternity tunics
  if (config.isLabCoat || config.isPregnant) {
    const hemPts = [
      new THREE.Vector2(config.gender === 'female' ? 0.215 : 0.2, 0.0),
      new THREE.Vector2(config.gender === 'female' ? 0.195 : 0.184, 0.18),
    ];
    const hemGeo = new THREE.LatheGeometry(hemPts, 20);
    hemGeo.scale(1.0, 1.0, 0.66);
    disposables.push(hemGeo);
    const hem = addShadow(new THREE.Mesh(hemGeo, coatMat));
    hem.position.y = config.seated ? -0.04 : -0.14;
    if (config.seated) {
      hem.scale.set(1.04, 0.65, 1.15);
      hem.position.z = 0.04;
    }
    upperBody.add(hem);
  } else {
    // Neat waistband / belt accent
    const beltGeo = new THREE.TorusGeometry(0.172, 0.015, 8, 22);
    disposables.push(beltGeo);
    const belt = new THREE.Mesh(beltGeo, beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.0, 0.65, 1.0);
    belt.position.y = 0.04;
    upperBody.add(belt);
  }

  // V-neck inner shirt front panel + folded shirt collar + tailored coat lapels
  const vShape = new THREE.Shape();
  vShape.moveTo(0, -0.22);
  vShape.lineTo(0.068, 0.06);
  vShape.lineTo(-0.068, 0.06);
  vShape.closePath();
  const vGeo = new THREE.ExtrudeGeometry(vShape, { depth: 0.018, bevelEnabled: false });
  disposables.push(vGeo);
  const vShirt = new THREE.Mesh(vGeo, innerMat);
  vShirt.position.set(0, 0.46, 0.106);
  vShirt.rotation.x = -0.12;
  upperBody.add(vShirt);

  // Folded shirt collar ring around neck base
  const collarGeo = new THREE.TorusGeometry(0.068, 0.015, 8, 18);
  disposables.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, innerMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.558, 0.005);
  upperBody.add(collar);

  // Left & Right tailored lapels
  const lapelGeo = new THREE.BoxGeometry(0.048, 0.24, 0.014);
  disposables.push(lapelGeo);
  [-1, 1].forEach((side) => {
    const lapel = new THREE.Mesh(lapelGeo, coatMat);
    lapel.position.set(side * 0.056, 0.39, 0.124);
    lapel.rotation.z = side * 0.24;
    lapel.rotation.y = -side * 0.22;
    lapel.rotation.x = -0.08;
    upperBody.add(lapel);
  });

  // Subtle coat buttons & left breast pocket
  const btnGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.006, 10);
  const pocketGeo = new THREE.BoxGeometry(0.062, 0.01, 0.012);
  disposables.push(btnGeo, pocketGeo);
  [0.14, 0.21].forEach((by) => {
    const btn = new THREE.Mesh(btnGeo, buttonMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0.008, by, 0.122);
    upperBody.add(btn);
  });
  const pocket = new THREE.Mesh(pocketGeo, innerMat);
  pocket.position.set(0.092, 0.365, 0.114);
  upperBody.add(pocket);

  // Articulated Left & Right Arms
  const shoulderOffsetX = config.gender === 'female' ? 0.2 : 0.228;
  const leftArm = buildArticulatedArm(-1, config.seated, coatMat, skinMat, innerMat, disposables);
  leftArm.position.set(-shoulderOffsetX, 0.475, 0.0);
  upperBody.add(leftArm);

  const rightArm = buildArticulatedArm(1, config.seated, coatMat, skinMat, innerMat, disposables);
  rightArm.position.set(shoulderOffsetX, 0.475, 0.0);
  upperBody.add(rightArm);

  // Optional clipboard on lap (examiner / corridor examinees)
  if (config.holdClipboard && config.seated) {
    const clipMat = makeMat({ color: 0x334155, roughness: 0.42, metalness: 0.1 }, disposables);
    const paperMat = makeMat({ color: 0xfdf9ee, roughness: 0.85 }, disposables);
    const clipGeo = new THREE.BoxGeometry(0.24, 0.012, 0.3);
    const paperGeo = new THREE.BoxGeometry(0.205, 0.014, 0.255);
    disposables.push(clipGeo, paperGeo);

    const clip = addShadow(new THREE.Mesh(clipGeo, clipMat));
    clip.position.set(0, 0.12, 0.26);
    clip.rotation.x = 0.24;
    upperBody.add(clip);

    const paper = new THREE.Mesh(paperGeo, paperMat);
    paper.position.set(0, 0.126, 0.26);
    paper.rotation.x = 0.24;
    upperBody.add(paper);
  }

  // Optional Stethoscope & ID Lanyard
  if (config.hasStethoscope) {
    addStethoscope(upperBody, disposables);
  }
  if (config.lanyardColor !== undefined) {
    addIdLanyard(upperBody, config.lanyardColor, disposables);
  }

  // =========================================================================
  // 3. NECK & SCULPTED HEAD GROUP (Pivots at neck base for natural head motion!)
  // =========================================================================
  const neckPts = [
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.056, 0.045),
    new THREE.Vector2(0.052, 0.095),
    new THREE.Vector2(0.055, 0.125),
  ];
  const neckGeo = new THREE.LatheGeometry(neckPts, 16);
  disposables.push(neckGeo);
  const neck = addShadow(new THREE.Mesh(neckGeo, skinMat));
  neck.position.set(0, 0.545, 0.002);
  upperBody.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.735, 0.008);
  upperBody.add(headGroup);

  const headRadius = 0.136;
  const headGeo = createSculptedHeadGeometry(headRadius, config.gender, disposables);
  const headMesh = addShadow(new THREE.Mesh(headGeo, faceMat));
  headGroup.add(headMesh);

  // Subtle 3D sculpted nose (casts delicate shadow & eliminates flat-sphere look)
  const nosePts = [
    new THREE.Vector2(0.002, 0.03),
    new THREE.Vector2(0.011, 0.012),
    new THREE.Vector2(0.015, -0.012),
    new THREE.Vector2(0.012, -0.022),
    new THREE.Vector2(0.002, -0.024),
  ];
  const noseGeo = new THREE.LatheGeometry(nosePts, 10);
  noseGeo.scale(0.85, 1.0, 1.25);
  disposables.push(noseGeo);
  const nose = addShadow(new THREE.Mesh(noseGeo, skinMat), false, true);
  nose.position.set(0, -0.012, headRadius * 0.91);
  nose.rotation.x = 0.2;
  headGroup.add(nose);

  // Sculpted ears (when not covered by hijab)
  if (!config.wearingHijab) {
    const earGeo = new THREE.SphereGeometry(0.024, 10, 10);
    disposables.push(earGeo);
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.scale.set(0.45, 1.15, 0.72);
      ear.position.set(side * headRadius * 0.84, -0.006, -0.008);
      ear.rotation.y = side * 0.2;
      headGroup.add(ear);
    });
  }

  // Subtle upper eyelids aligned precisely with painted eyes for natural periodic blinking
  const eyelids: THREE.Mesh[] = [];
  const lidGeo = new THREE.SphereGeometry(0.019, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  disposables.push(lidGeo);
  [-0.041, 0.041].forEach((ex) => {
    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.scale.set(1.16, 0.24, 0.55);
    lid.position.set(ex, 0.007, 0.121);
    lid.visible = false; // Flashed closed briefly during blink cycle
    headGroup.add(lid);
    eyelids.push(lid);
  });

  // Subtle 3D sculpted lip-sync mouth mesh (horizontal geometry baked so scale.y opens vertically!)
  const mouthGeo = new THREE.CapsuleGeometry(0.0055, 0.024, 4, 8);
  mouthGeo.rotateZ(Math.PI / 2);
  disposables.push(mouthGeo);
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.scale.set(1.0, 0.72, 0.42);
  mouth.position.set(0, -0.058, 0.121);
  headGroup.add(mouth);

  // Hair or Hijab
  addHairOrHijab(headGroup, upperBody, {
    gender: config.gender,
    wearingHijab: config.wearingHijab,
    isChemo: config.isChemo,
    hairMat,
    hijabMat,
    hijabInnerMat,
    disposables,
  });

  // Optional slim eyeglasses centered over painted eyes
  if (config.hasGlasses) {
    const frameMat = makeMat(
      { color: config.isElderly ? 0x927248 : 0x1e293b, roughness: 0.22, metalness: 0.65 },
      disposables,
    );
    const lensMat = makeMat(
      { color: 0xe0f2fe, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.24 },
      disposables,
    );
    const glasses = buildEyeglasses(frameMat, lensMat, disposables);
    glasses.position.set(0, 0.006, 0.132);
    headGroup.add(glasses);
  }

  return { group, mouth, headGroup, upperBody, eyelids };
}

/**
 * Builds a realistic fellow OSCE examinee seated in the corridor waiting chairs.
 */
export function buildExamineeNpc(
  variantIndex: number,
  disposables: Array<{ dispose: () => void }>,
): BuiltNpc {
  const isFemale = variantIndex % 2 === 1;
  const wearingHijab = isFemale && variantIndex % 4 === 1;
  const innerPalettes = [0x5b7692, 0xd8a8b7, 0x465e78, 0x8ea4ba, 0xc792a3, 0x5c7690, 0x6f89a3, 0xb88999, 0x3f566e];
  const skinTones = [0xe4b595, 0xd9a484, 0xe7bc9e, 0xd29c7b, 0xebbda0];
  const hairTones = [0x1c1917, 0x29211d, 0x18181b, 0x36241b, 0x231b18];
  const hijabTones = [0xc99ba9, 0x6d86a1, 0x8c7a8e, 0x566f87];

  return buildRealisticHuman(
    {
      gender: isFemale ? 'female' : 'male',
      seated: true,
      skinHex: skinTones[variantIndex % skinTones.length],
      hairHex: hairTones[variantIndex % hairTones.length],
      coatHex: 0xfbf9f4,
      coatPattern: 'solid',
      innerHex: innerPalettes[variantIndex % innerPalettes.length],
      pantsHex: 0x243242,
      shoeHex: 0x1e1b18,
      hijabHex: hijabTones[variantIndex % hijabTones.length],
      wearingHijab,
      hasGlasses: variantIndex % 3 === 0,
      hasStethoscope: false,
      lanyardColor: 0x465e78,
      holdClipboard: true,
      isLabCoat: true,
    },
    disposables,
  );
}

/**
 * Builds a realistic clinical/patient/examiner NPC tailored by role, gender, and name.
 */
export function buildNpcCharacter(
  role: NpcRole,
  seated: boolean,
  disposables: Array<{ dispose: () => void }>,
  options?: NpcBuildOptions,
): BuiltNpc {
  const seed = options?.variantSeed ?? hashString(`${role}:${options?.name || ''}`);

  // Determine natural gender matching voice/role
  const gender: 'male' | 'female' =
    options?.gender ??
    (role === 'pasien_hamil'
      ? 'female'
      : role === 'saksi_dinkes'
        ? 'male'
        : role === 'penguji'
          ? seed % 2 === 0
            ? 'female'
            : 'male'
          : 'female');

  const isElderly = role === 'pasien_lansia';
  const isPregnant = role === 'pasien_hamil';
  const isChemo = role === 'pasien_kemo';

  const defaultHijab =
    gender === 'female' &&
    !isChemo &&
    (options?.wearingHijab !== undefined
      ? options.wearingHijab
      : role === 'pasien_dewasa' || role === 'pasien_lansia' || (role === 'penguji' && seed % 2 === 0));

  const roleConfigs: Record<
    NpcRole,
    {
      coatHex: number;
      coatPattern: 'solid' | 'subtle_stripe' | 'batik_accent' | 'knit';
      innerHex: number;
      pantsHex: number;
      skinHex: number;
      hairHex: number;
      shoeHex: number;
      hijabHex: number;
      hasGlasses: boolean;
      hasStethoscope: boolean;
      lanyardColor?: number;
      isLabCoat: boolean;
      holdClipboard: boolean;
    }
  > = {
    penguji: {
      coatHex: 0x263547,
      coatPattern: 'subtle_stripe',
      innerHex: 0xfaf3e3,
      pantsHex: 0x1a2431,
      skinHex: 0xe3b496,
      hairHex: 0x1f1d1b,
      shoeHex: 0x1c1917,
      hijabHex: 0x708399,
      hasGlasses: true,
      hasStethoscope: false,
      lanyardColor: 0x465e78,
      isLabCoat: false,
      holdClipboard: true,
    },
    dokter_dpjp: {
      coatHex: 0xfcfaf5,
      coatPattern: 'solid',
      innerHex: 0x5c7894,
      pantsHex: 0x293548,
      skinHex: 0xe0b092,
      hairHex: 0x1c1a18,
      shoeHex: 0x271e1a,
      hijabHex: 0x627c96,
      hasGlasses: true,
      hasStethoscope: true,
      lanyardColor: 0x0f766e,
      isLabCoat: true,
      holdClipboard: false,
    },
    pasien_dewasa: {
      coatHex: gender === 'female' ? 0x6b849e : 0x526b84,
      coatPattern: gender === 'female' ? 'knit' : 'batik_accent',
      innerHex: 0xfaf3e5,
      pantsHex: 0x2f3e4e,
      skinHex: 0xdfa989,
      hairHex: 0x221b18,
      shoeHex: 0x3b2820,
      hijabHex: 0xc99ca9,
      hasGlasses: false,
      hasStethoscope: false,
      isLabCoat: false,
      holdClipboard: false,
    },
    pasien_hamil: {
      coatHex: 0xd9a7b6,
      coatPattern: 'knit',
      innerHex: 0xfef8ec,
      pantsHex: 0x475569,
      skinHex: 0xe6b99c,
      hairHex: 0x2b1d16,
      shoeHex: 0x5c4338,
      hijabHex: 0xb58695,
      hasGlasses: false,
      hasStethoscope: false,
      isLabCoat: false,
      holdClipboard: false,
    },
    pasien_lansia: {
      coatHex: 0x6a7f91,
      coatPattern: 'batik_accent',
      innerHex: 0xf8efdc,
      pantsHex: 0x334155,
      skinHex: 0xd9ab8d,
      hairHex: 0xc4c9d0,
      shoeHex: 0x3f2e25,
      hijabHex: 0xa69888,
      hasGlasses: true,
      hasStethoscope: false,
      isLabCoat: false,
      holdClipboard: false,
    },
    pasien_kemo: {
      coatHex: 0x866e8f,
      coatPattern: 'knit',
      innerHex: 0xf6f2fa,
      pantsHex: 0x334155,
      skinHex: 0xe7c1a8,
      hairHex: 0x64748b,
      shoeHex: 0x475569,
      hijabHex: 0xb8a3c4,
      hasGlasses: false,
      hasStethoscope: false,
      isLabCoat: false,
      holdClipboard: false,
    },
    saksi_dinkes: {
      coatHex: 0x9c8b6e,
      coatPattern: 'solid',
      innerHex: 0xfaf5e8,
      pantsHex: 0x3b352c,
      skinHex: 0xdba786,
      hairHex: 0x1a1918,
      shoeHex: 0x1c1917,
      hijabHex: 0x7c6e58,
      hasGlasses: false,
      hasStethoscope: false,
      lanyardColor: 0x991b1b,
      isLabCoat: false,
      holdClipboard: false,
    },
  };

  const cfg = roleConfigs[role];
  return buildRealisticHuman(
    {
      gender,
      seated,
      skinHex: cfg.skinHex,
      hairHex: cfg.hairHex,
      coatHex: cfg.coatHex,
      coatPattern: cfg.coatPattern,
      innerHex: cfg.innerHex,
      pantsHex: cfg.pantsHex,
      shoeHex: cfg.shoeHex,
      hijabHex: cfg.hijabHex,
      wearingHijab: defaultHijab,
      hasGlasses: cfg.hasGlasses,
      hasStethoscope: cfg.hasStethoscope,
      lanyardColor: cfg.lanyardColor,
      isPregnant,
      isElderly,
      isChemo,
      holdClipboard: cfg.holdClipboard,
      isLabCoat: cfg.isLabCoat,
    },
    disposables,
  );
}

/**
 * Builds a realistic resting/sleeping patient head & upper shoulders for the hospital bed.
 */
export function buildBedPatientHead(
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const faceTex = createHumanFaceTexture(
    { skinHex: 0xdfb092, hairHex: 0x26201c, gender: 'male', elderly: true, sleeping: true },
    disposables,
  );
  const faceMat = makeMat({ map: faceTex, roughness: 0.58 }, disposables);
  const skinMat = makeMat({ color: 0xdfb092, roughness: 0.58 }, disposables);
  const hairMat = makeMat({ color: 0x4b5563, roughness: 0.52 }, disposables);
  const gownMat = makeMat({ color: 0x99d5cf, roughness: 0.85 }, disposables);

  const headGeo = createSculptedHeadGeometry(0.132, 'male', disposables);
  const head = addShadow(new THREE.Mesh(headGeo, faceMat));
  // Face looks upward toward ceiling while resting on pillow
  head.rotation.x = -Math.PI / 2 + 0.18;
  g.add(head);

  const hairGeo = new THREE.SphereGeometry(0.14, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.53);
  const neckGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.09, 12);
  const shouldersGeo = new THREE.CapsuleGeometry(0.085, 0.24, 6, 12);
  disposables.push(hairGeo, neckGeo, shouldersGeo);

  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.scale.set(0.91, 1.07, 0.96);
  hair.position.set(0, 0.018, -0.01);
  hair.rotation.x = -0.58;
  head.add(hair);

  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, -0.04, 0.12);
  g.add(neck);

  const shoulders = addShadow(new THREE.Mesh(shouldersGeo, gownMat));
  shoulders.rotation.z = Math.PI / 2;
  shoulders.scale.set(0.85, 1.0, 0.65);
  shoulders.position.set(0, -0.055, 0.22);
  g.add(shoulders);

  return g;
}
