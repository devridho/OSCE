import * as THREE from 'three';
import { DrugPropConfig, StationConfig, WasteColor } from '../types/osce';
import { resolveNpcGender } from '../utils/sound';
import {
  buildBedPatientHead,
  buildExamineeNpc,
  buildNpcCharacter,
} from './npcBuilder';
import {
  createCeilingTileTexture,
  createCorridorWallBrandTexture,
  createDoorPaperTexture,
  createDynamicDrugLabelTexture,
  createFloorTexture,
  createPosterTexture,
  createRoomWallTexture,
  createRoomWindowBackdropTexture,
  createScreenTexture,
  createStationPlaqueTexture,
  createUpholsteryTexture,
  createWasteBinTexture,
  createWoodGrainTexture,
} from './textures';

export { buildExamineeNpc, buildNpcCharacter };

export interface InteractiveMeta {
  id: string;
  label: string;
  subtitle: string;
  actionType:
    | 'wash_hands'
    | 'apd'
    | 'reference'
    | 'worksheet'
    | 'drug'
    | 'npc'
    | 'examiner'
    | 'equipment'
    | 'waste_bin'
    | 'door_paper'
    | 'rest_board'
    | 'corridor_door';
  drugId?: string;
  equipmentInfo?: { title: string; detail: string };
  wasteColor?: WasteColor;
  stationIndex?: number;
  corridorStatus?: 'active' | 'locked' | 'done';
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuiltRoom {
  root: THREE.Group;
  clickables: THREE.Object3D[];
  doorPivot: THREE.Group;
  doorHandlePivot: THREE.Group;
  npcGroups: Array<{
    group: THREE.Group;
    mouth?: THREE.Mesh;
    headGroup?: THREE.Group;
    upperBody?: THREE.Group;
    eyelids?: THREE.Mesh[];
    baseY: number;
    isPrimary: boolean;
  }>;
  spinners: THREE.Object3D[];
  colliders: ColliderBox[];
  disposables: Array<{ dispose: () => void }>;
}

export function tagClickable(
  group: THREE.Object3D,
  meta: InteractiveMeta,
  clickables: THREE.Object3D[],
): void {
  group.userData.interactive = meta;
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.interactive = meta;
      obj.userData.parentGroup = group;
      clickables.push(obj);
    }
  });
}

export function addShadow(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function makeMat(
  params: THREE.MeshStandardMaterialParameters,
  disposables: Array<{ dispose: () => void }>,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  disposables.push(m);
  return m;
}

// Realistic NPC builders (`buildExamineeNpc`, `buildNpcCharacter`, `buildBedPatientHead`) live in ./npcBuilder.ts

// =========================================================================
// 2. DYNAMIC 3D MEDICATION MODEL BUILDER (Lampiran B + 6 Visual Conditions)
// =========================================================================
function buildDrugModel(
  drug: DrugPropConfig,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const labelTex = createDynamicDrugLabelTexture(drug, maxAnisotropy);
  disposables.push(labelTex);

  const labelMat = makeMat({ map: labelTex, roughness: 0.45, metalness: 0.05 }, disposables);
  const cardboardMat = makeMat(
    {
      color: drug.condition === 'kedaluwarsa' ? 0xd9cfb8 : 0xf1f5f9,
      roughness: 0.75,
    },
    disposables,
  );

  if (drug.shape === 'bottle_syrup') {
    const glassMat = makeMat(
      {
        color: drug.condition === 'endapan' ? 0x6b4f35 : 0x7c2d12,
        roughness: 0.18,
        metalness: 0.15,
      },
      disposables,
    );
    const bodyGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.18, 16);
    const neckGeo = new THREE.CylinderGeometry(0.032, 0.052, 0.05, 14);
    const capGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.035, 14);
    const labelGeo = new THREE.CylinderGeometry(0.067, 0.067, 0.11, 16, 1, true, -Math.PI * 0.65, Math.PI * 1.3);
    disposables.push(bodyGeo, neckGeo, capGeo, labelGeo);

    const body = addShadow(new THREE.Mesh(bodyGeo, glassMat));
    body.position.y = 0.09;
    g.add(body);

    const neck = new THREE.Mesh(neckGeo, glassMat);
    neck.position.y = 0.205;
    g.add(neck);

    const capMat = makeMat({ color: 0xf8fafc, roughness: 0.4 }, disposables);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.245;
    if (drug.condition === 'segel_rusak' || drug.condition === 'bocor') {
      cap.rotation.z = 0.28;
      cap.position.x = 0.01;
    }
    g.add(cap);

    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = 0.095;
    g.add(labelMesh);

    // Fill-line marker ring for dry syrup
    const ringGeo = new THREE.TorusGeometry(0.067, 0.003, 6, 20);
    disposables.push(ringGeo);
    const ring = new THREE.Mesh(ringGeo, makeMat({ color: 0x0ea5e9, roughness: 0.3 }, disposables));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.145;
    g.add(ring);

    // Liquid spill puddle if bocor!
    if (drug.condition === 'bocor') {
      const puddleGeo = new THREE.CircleGeometry(0.13, 18);
      disposables.push(puddleGeo);
      const puddleMat = makeMat({ color: 0xb45309, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.78 }, disposables);
      const puddle = new THREE.Mesh(puddleGeo, puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(0.04, 0.004, 0.03);
      g.add(puddle);
    }
  } else if (drug.shape === 'inhaler_mdi') {
    const bootMat = makeMat({ color: 0x0284c7, roughness: 0.35, metalness: 0.08 }, disposables);
    const canMat = makeMat({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.88 }, disposables);
    const bodyGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.15, 14);
    const mouthGeo = new THREE.BoxGeometry(0.06, 0.05, 0.085);
    const canGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.09, 14);
    disposables.push(bodyGeo, mouthGeo, canGeo);

    const boot = addShadow(new THREE.Mesh(bodyGeo, bootMat));
    boot.position.set(0, 0.085, 0);
    g.add(boot);

    const mouthpiece = addShadow(new THREE.Mesh(mouthGeo, bootMat));
    mouthpiece.position.set(0, 0.03, 0.045);
    g.add(mouthpiece);

    const canister = addShadow(new THREE.Mesh(canGeo, canMat));
    canister.position.set(0, 0.17, 0);
    g.add(canister);
  } else if (drug.shape === 'vial_injection') {
    const glassMat = makeMat({ color: 0xe0f2fe, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.85 }, disposables);
    const liquidMat = makeMat(
      { color: drug.golongan === 'sitotoksik' ? 0xdc2626 : 0xfef3c7, roughness: 0.2 },
      disposables,
    );
    const crimpMat = makeMat({ color: drug.golongan === 'sitotoksik' ? 0x9333ea : 0x94a3b8, roughness: 0.25, metalness: 0.8 }, disposables);

    const bodyGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.12, 16);
    const liqGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.07, 14);
    const capGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.025, 14);
    const lblGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.07, 14, 1, true, -Math.PI * 0.6, Math.PI * 1.2);
    disposables.push(bodyGeo, liqGeo, capGeo, lblGeo);

    const body = addShadow(new THREE.Mesh(bodyGeo, glassMat));
    body.position.y = 0.06;
    g.add(body);
    const liq = new THREE.Mesh(liqGeo, liquidMat);
    liq.position.y = 0.04;
    g.add(liq);
    const cap = new THREE.Mesh(capGeo, crimpMat);
    cap.position.y = 0.132;
    if (drug.condition === 'segel_rusak') cap.rotation.z = 0.35;
    g.add(cap);
    const lbl = new THREE.Mesh(lblGeo, labelMat);
    lbl.position.y = 0.065;
    g.add(lbl);
  } else if (drug.shape === 'insulin_pen') {
    const penMat = makeMat({ color: 0x0f766e, roughness: 0.32, metalness: 0.25 }, disposables);
    const chromeMat = makeMat({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 }, disposables);
    const bodyGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.24, 14);
    const dialGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.035, 14);
    disposables.push(bodyGeo, dialGeo);

    const pen = addShadow(new THREE.Mesh(bodyGeo, penMat));
    pen.rotation.z = Math.PI / 2;
    pen.position.y = 0.022;
    g.add(pen);
    const dial = new THREE.Mesh(dialGeo, chromeMat);
    dial.rotation.z = Math.PI / 2;
    dial.position.set(0.125, 0.022, 0);
    g.add(dial);
  } else if (drug.shape === 'tube_cream') {
    const tubeMat = makeMat({ color: drug.condition === 'kedaluwarsa' ? 0xfef08a : 0xffffff, roughness: 0.4, metalness: 0.25 }, disposables);
    const tubeGeo = new THREE.CylinderGeometry(0.026, 0.034, 0.18, 14);
    const capGeo = new THREE.CylinderGeometry(0.016, 0.02, 0.03, 12);
    disposables.push(tubeGeo, capGeo);

    const tube = addShadow(new THREE.Mesh(tubeGeo, tubeMat));
    tube.rotation.z = Math.PI / 2;
    tube.position.y = 0.034;
    g.add(tube);
    const cap = new THREE.Mesh(capGeo, makeMat({ color: 0x0284c7, roughness: 0.4 }, disposables));
    cap.rotation.z = Math.PI / 2;
    cap.position.set(-0.105, 0.034, 0);
    g.add(cap);
    // Label strip
    const tagGeo = new THREE.PlaneGeometry(0.13, 0.055);
    disposables.push(tagGeo);
    const tag = new THREE.Mesh(tagGeo, labelMat);
    tag.rotation.x = -Math.PI / 2;
    tag.position.set(0.01, 0.068, 0);
    g.add(tag);
  } else if (drug.shape === 'blister_pack') {
    const foilMat = makeMat({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 }, disposables);
    const baseGeo = new THREE.BoxGeometry(0.18, 0.012, 0.11);
    const pillGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.014, 10);
    disposables.push(baseGeo, pillGeo);
    const base = addShadow(new THREE.Mesh(baseGeo, foilMat));
    base.position.y = 0.008;
    if (drug.condition === 'rusak') base.rotation.z = 0.08;
    g.add(base);

    const pillMat = makeMat({ color: drug.condition === 'rusak' ? 0xa8a29e : 0xffffff, roughness: 0.55 }, disposables);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const pill = new THREE.Mesh(pillGeo, pillMat);
        pill.position.set(-0.06 + c * 0.04, 0.018, -0.025 + r * 0.05);
        if (drug.condition === 'rusak' && (c === 1 || c === 3)) {
          pill.scale.set(0.7, 0.45, 0.8);
          pill.rotation.z = 0.45;
        }
        g.add(pill);
      }
    }
    const lblGeo = new THREE.PlaneGeometry(0.16, 0.06);
    disposables.push(lblGeo);
    const lbl = new THREE.Mesh(lblGeo, labelMat);
    lbl.rotation.x = -Math.PI / 2;
    lbl.position.set(0, 0.016, 0.085);
    g.add(lbl);
  } else {
    // box_tablet / suppository_box
    const boxGeo = new THREE.BoxGeometry(0.22, 0.12, 0.14);
    disposables.push(boxGeo);
    const materials = [
      cardboardMat,
      cardboardMat,
      labelMat,
      cardboardMat,
      labelMat,
      cardboardMat,
    ];
    const box = addShadow(new THREE.Mesh(boxGeo, materials));
    box.position.y = 0.06;
    if (drug.condition === 'rusak') {
      box.rotation.z = 0.09;
      box.scale.set(1.04, 0.86, 1.02);
    }
    g.add(box);
  }

  // Condition warning halo ring underneath damaged/ED/leaking drugs
  if (drug.condition !== 'baik') {
    const warnColor =
      drug.condition === 'kedaluwarsa' ? 0xdc2626 : drug.condition === 'bocor' ? 0xd97706 : 0xea580c;
    const haloGeo = new THREE.RingGeometry(0.13, 0.155, 24);
    disposables.push(haloGeo);
    const halo = new THREE.Mesh(
      haloGeo,
      makeMat({ color: warnColor, side: THREE.DoubleSide, roughness: 0.4 }, disposables),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.005;
    g.add(halo);
  }

  return g;
}

// =========================================================================
// 3. COMMON FURNITURE & PROPS (Realistic Architectural Clinical Assets)
// =========================================================================
export function buildPottedPlant(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const potMat = makeMat({ color: 0xdedad2, roughness: 0.65, metalness: 0.04 }, disposables);
  const rimMat = makeMat({ color: 0xc8c2b7, roughness: 0.55 }, disposables);
  const soilMat = makeMat({ color: 0x3b2d22, roughness: 0.94 }, disposables);
  const stemMat = makeMat({ color: 0x5c4632, roughness: 0.86 }, disposables);
  const leafPalette = [0x3d6647, 0x4b7a54, 0x2f5339, 0x5d8b62];
  const leafMats = leafPalette.map((col) => makeMat({ color: col, roughness: 0.52, metalness: 0.03 }, disposables));

  // Tapered matte ceramic planter with subtle rim & dark soil
  const potPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.17, 0.14),
    new THREE.Vector2(0.205, 0.34),
    new THREE.Vector2(0.195, 0.39),
    new THREE.Vector2(0.175, 0.39),
  ];
  const potGeo = new THREE.LatheGeometry(potPts, 20);
  const rimGeo = new THREE.TorusGeometry(0.198, 0.015, 8, 22);
  const soilGeo = new THREE.CylinderGeometry(0.18, 0.17, 0.04, 16);
  const leafGeo = new THREE.SphereGeometry(0.082, 10, 8);
  leafGeo.scale(0.55, 0.16, 1.48);
  disposables.push(potGeo, rimGeo, soilGeo, leafGeo);

  const pot = addShadow(new THREE.Mesh(potGeo, potMat));
  g.add(pot);

  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.382;
  g.add(rim);

  const soil = new THREE.Mesh(soilGeo, soilMat);
  soil.position.y = 0.355;
  g.add(soil);

  // Multi-stem indoor Ficus / tropical foliage canopy
  const stems = [
    { x: 0, z: 0, h: 0.56, leanX: 0.04, leanZ: 0.02 },
    { x: -0.05, z: 0.04, h: 0.44, leanX: -0.11, leanZ: 0.08 },
    { x: 0.06, z: -0.04, h: 0.48, leanX: 0.12, leanZ: -0.09 },
  ];
  stems.forEach((st, sIdx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(st.x * 0.5, 0.36, st.z * 0.5),
      new THREE.Vector3(st.x + st.leanX * 0.5, 0.36 + st.h * 0.5, st.z + st.leanZ * 0.5),
      new THREE.Vector3(st.x + st.leanX, 0.36 + st.h, st.z + st.leanZ),
    ]);
    const stemGeo = new THREE.TubeGeometry(curve, 8, 0.011, 6, false);
    disposables.push(stemGeo);
    g.add(addShadow(new THREE.Mesh(stemGeo, stemMat), false, true));

    // Clustered arched botanical leaves radiating naturally along upper stem
    for (let l = 0; l < 7; l++) {
      const t = 0.36 + (l / 6) * 0.64;
      const pt = curve.getPoint(t);
      const ang = l * 1.95 + sIdx * 2.1;
      const leaf = addShadow(new THREE.Mesh(leafGeo, leafMats[(l + sIdx) % leafMats.length]));
      const dist = 0.065 + (1 - t) * 0.05;
      leaf.position.set(pt.x + Math.cos(ang) * dist, pt.y + 0.02, pt.z + Math.sin(ang) * dist);
      leaf.rotation.y = -ang + Math.PI / 2;
      leaf.rotation.x = 0.32 + (l % 3) * 0.14;
      const sc = 0.78 + ((l * 7 + sIdx) % 4) * 0.12;
      leaf.scale.setScalar(sc);
      g.add(leaf);
    }
  });

  return g;
}

function buildDesk(
  width: number,
  depth: number,
  height: number,
  topColor: number,
  legColor: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const hexStr = `#${topColor.toString(16).padStart(6, '0')}`;
  const isWarmWood = topColor === 0xd8c3a5 || topColor === 0xfdf7e9 || topColor === 0xfbf0d4;
  const topTex = isWarmWood
    ? createWoodGrainTexture(topColor === 0xd8c3a5 ? '#c6aa88' : '#e6dccb', '#9c7e5d', 4, 1, 1)
    : createWoodGrainTexture(hexStr, '#94a3b8', 4, 1, 1);
  disposables.push(topTex);

  const topMat = makeMat({ map: topTex, roughness: 0.48, metalness: 0.04 }, disposables);
  const edgeMat = makeMat({ color: isWarmWood ? 0x9c8062 : 0x64748b, roughness: 0.45 }, disposables);
  const legMat = makeMat({ color: legColor, roughness: 0.32, metalness: 0.68 }, disposables);
  const handleMat = makeMat({ color: 0xdbe4ee, roughness: 0.22, metalness: 0.82 }, disposables);
  const glideMat = makeMat({ color: 0x1e293b, roughness: 0.8 }, disposables);

  // Beveled-look tabletop + crisp edge band + under-frame apron
  const topGeo = new THREE.BoxGeometry(width, 0.045, depth);
  const apronGeo = new THREE.BoxGeometry(width - 0.14, 0.045, depth - 0.14);
  const legGeo = new THREE.CylinderGeometry(0.024, 0.02, height - 0.055, 10);
  const footGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.015, 10);
  const modestyGeo = new THREE.BoxGeometry(width - 0.18, height * 0.46, 0.024);
  const grommetGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.048, 12);
  disposables.push(topGeo, apronGeo, legGeo, footGeo, modestyGeo, grommetGeo);

  const top = addShadow(new THREE.Mesh(topGeo, topMat));
  top.position.y = height - 0.0225;
  g.add(top);

  const apron = new THREE.Mesh(apronGeo, legMat);
  apron.position.y = height - 0.062;
  g.add(apron);

  // Subtle cable grommet on tabletop
  if (width >= 1.1) {
    const grommet = new THREE.Mesh(grommetGeo, glideMat);
    grommet.position.set(width * 0.34, height - 0.021, -depth * 0.3);
    g.add(grommet);
  }

  const offsets = [
    [-width / 2 + 0.075, -depth / 2 + 0.075],
    [width / 2 - 0.075, -depth / 2 + 0.075],
    [-width / 2 + 0.075, depth / 2 - 0.075],
    [width / 2 - 0.075, depth / 2 - 0.075],
  ];
  offsets.forEach(([ox, oz]) => {
    const leg = addShadow(new THREE.Mesh(legGeo, legMat));
    leg.position.set(ox, (height - 0.045) / 2, oz);
    g.add(leg);
    const foot = new THREE.Mesh(footGeo, glideMat);
    foot.position.set(ox, 0.0075, oz);
    g.add(foot);
  });

  // Modesty panel (only on full-height desks)
  if (height >= 0.65) {
    const panel = addShadow(new THREE.Mesh(modestyGeo, edgeMat));
    panel.position.set(0, height * 0.56, -depth / 2 + 0.1);
    g.add(panel);
  }

  // Side 3-drawer cabinet pedestal for wider work/examiner desks
  if (width >= 1.25 && height >= 0.68) {
    const pedW = 0.38;
    const pedH = height - 0.1;
    const pedD = depth - 0.12;
    const pedGeo = new THREE.BoxGeometry(pedW, pedH, pedD);
    const drawerFaceGeo = new THREE.BoxGeometry(pedW - 0.03, pedH / 3 - 0.025, 0.016);
    const pullGeo = new THREE.BoxGeometry(0.11, 0.014, 0.022);
    disposables.push(pedGeo, drawerFaceGeo, pullGeo);

    const pedX = width / 2 - pedW / 2 - 0.08;
    const ped = addShadow(new THREE.Mesh(pedGeo, topMat));
    ped.position.set(pedX, pedH / 2 + 0.04, 0);
    g.add(ped);

    for (let d = 0; d < 3; d++) {
      const dy = 0.15 + d * (pedH / 3 - 0.01);
      const face = new THREE.Mesh(drawerFaceGeo, edgeMat);
      face.position.set(pedX, dy, pedD / 2 + 0.005);
      g.add(face);
      const pull = new THREE.Mesh(pullGeo, handleMat);
      pull.position.set(pedX, dy + 0.015, pedD / 2 + 0.018);
      g.add(pull);
    }
  }

  return g;
}

export function buildChair(color: number, disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const hexStr = `#${color.toString(16).padStart(6, '0')}`;
  const fabricTex = createUpholsteryTexture(hexStr, 4);
  disposables.push(fabricTex);

  const seatMat = makeMat({ map: fabricTex, roughness: 0.84, metalness: 0.0 }, disposables);
  const shellMat = makeMat({ color: 0x293545, roughness: 0.45, metalness: 0.18 }, disposables);
  const frameMat = makeMat({ color: 0x334155, roughness: 0.28, metalness: 0.72 }, disposables);

  // Contoured padded seat with waterfall front cushion & under-seat pan
  const seatGeo = new THREE.BoxGeometry(0.45, 0.055, 0.44);
  const frontRollGeo = new THREE.CylinderGeometry(0.0275, 0.0275, 0.45, 10);
  const underPanGeo = new THREE.BoxGeometry(0.41, 0.022, 0.4);
  const backPadGeo = new THREE.BoxGeometry(0.43, 0.38, 0.046);
  const backShellGeo = new THREE.BoxGeometry(0.44, 0.4, 0.022);
  const spineGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8);
  const legGeo = new THREE.CylinderGeometry(0.016, 0.013, 0.44, 10);
  const glideGeo = new THREE.CylinderGeometry(0.017, 0.019, 0.016, 10);
  disposables.push(seatGeo, frontRollGeo, underPanGeo, backPadGeo, backShellGeo, spineGeo, legGeo, glideGeo);

  const seat = addShadow(new THREE.Mesh(seatGeo, seatMat));
  seat.position.set(0, 0.452, -0.01);
  g.add(seat);

  const frontRoll = addShadow(new THREE.Mesh(frontRollGeo, seatMat));
  frontRoll.rotation.z = Math.PI / 2;
  frontRoll.position.set(0, 0.452, 0.21);
  g.add(frontRoll);

  const underPan = new THREE.Mesh(underPanGeo, shellMat);
  underPan.position.set(0, 0.415, 0);
  g.add(underPan);

  // Ergonomically angled lumbar backrest + rear shell + twin steel supports
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.7, -0.215);
  backGroup.rotation.x = -0.11;
  g.add(backGroup);

  const backPad = addShadow(new THREE.Mesh(backPadGeo, seatMat));
  backPad.position.z = 0.012;
  backGroup.add(backPad);

  const backShell = addShadow(new THREE.Mesh(backShellGeo, shellMat));
  backShell.position.z = -0.016;
  backGroup.add(backShell);

  [-0.12, 0.12].forEach((sx) => {
    const spine = new THREE.Mesh(spineGeo, frameMat);
    spine.position.set(sx, 0.56, -0.2);
    spine.rotation.x = -0.12;
    g.add(spine);
  });

  // Slightly splayed tapered tubular steel legs with rubber glides
  [
    [-0.185, -0.185, -0.05, -0.05],
    [0.185, -0.185, 0.05, -0.05],
    [-0.185, 0.185, -0.05, 0.05],
    [0.185, 0.185, 0.05, 0.05],
  ].forEach(([lx, lz, rz, rx]) => {
    const leg = addShadow(new THREE.Mesh(legGeo, frameMat));
    leg.position.set(lx, 0.22, lz);
    leg.rotation.z = rz;
    leg.rotation.x = rx;
    g.add(leg);
    const glide = new THREE.Mesh(glideGeo, shellMat);
    glide.position.set(lx * 1.05, 0.008, lz * 1.05);
    g.add(glide);
  });

  return g;
}

function buildSinkAndSanitizer(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const cabMat = makeMat({ color: 0xf4f5f7, roughness: 0.62 }, disposables);
  const counterMat = makeMat({ color: 0xe5e7eb, roughness: 0.34, metalness: 0.08 }, disposables);
  const steelMat = makeMat({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.86 }, disposables);
  const basinDarkMat = makeMat({ color: 0x64748b, roughness: 0.28, metalness: 0.72 }, disposables);
  const mirrorFrameMat = makeMat({ color: 0x475569, roughness: 0.32, metalness: 0.65 }, disposables);
  const mirrorMat = makeMat({ color: 0xdcebf7, roughness: 0.06, metalness: 0.88 }, disposables);
  const blueGelMat = makeMat({ color: 0x0ea5e9, roughness: 0.18, transparent: true, opacity: 0.78 }, disposables);
  const whitePlasticMat = makeMat({ color: 0xf8fafc, roughness: 0.42 }, disposables);

  // Vanity cabinet with twin doors & brushed stainless handles
  const cabGeo = new THREE.BoxGeometry(0.84, 0.82, 0.52);
  const topSlabGeo = new THREE.BoxGeometry(0.88, 0.04, 0.56);
  const doorPanelGeo = new THREE.BoxGeometry(0.38, 0.68, 0.018);
  const handleGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8);
  const basinRimGeo = new THREE.BoxGeometry(0.54, 0.025, 0.36);
  const basinInnerGeo = new THREE.BoxGeometry(0.46, 0.028, 0.28);
  const drainGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12);
  const pumpGeo = new THREE.CylinderGeometry(0.038, 0.042, 0.14, 14);
  const mirrorFrameGeo = new THREE.BoxGeometry(0.68, 0.82, 0.03);
  const mirrorGlassGeo = new THREE.PlaneGeometry(0.62, 0.76);
  disposables.push(
    cabGeo,
    topSlabGeo,
    doorPanelGeo,
    handleGeo,
    basinRimGeo,
    basinInnerGeo,
    drainGeo,
    pumpGeo,
    mirrorFrameGeo,
    mirrorGlassGeo,
  );

  const cab = addShadow(new THREE.Mesh(cabGeo, cabMat));
  cab.position.y = 0.41;
  g.add(cab);

  const topSlab = addShadow(new THREE.Mesh(topSlabGeo, counterMat));
  topSlab.position.y = 0.84;
  g.add(topSlab);

  [-0.2, 0.2].forEach((dx) => {
    const door = new THREE.Mesh(doorPanelGeo, counterMat);
    door.position.set(dx, 0.42, 0.262);
    g.add(door);
    const handle = new THREE.Mesh(handleGeo, steelMat);
    handle.position.set(dx < 0 ? -0.05 : 0.05, 0.56, 0.282);
    g.add(handle);
  });

  // Recessed stainless sink bowl + drain
  const basinRim = new THREE.Mesh(basinRimGeo, steelMat);
  basinRim.position.set(-0.08, 0.862, 0.02);
  g.add(basinRim);

  const basinInner = new THREE.Mesh(basinInnerGeo, basinDarkMat);
  basinInner.position.set(-0.08, 0.865, 0.02);
  g.add(basinInner);

  const drain = new THREE.Mesh(drainGeo, steelMat);
  drain.position.set(-0.08, 0.868, 0.02);
  g.add(drain);

  // Curved clinical gooseneck faucet (TubeGeometry) + side lever
  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.86, -0.17),
    new THREE.Vector3(-0.08, 1.06, -0.17),
    new THREE.Vector3(-0.08, 1.12, -0.11),
    new THREE.Vector3(-0.08, 1.07, -0.03),
  ]);
  const faucetGeo = new THREE.TubeGeometry(faucetCurve, 18, 0.013, 10, false);
  const leverGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.09, 8);
  disposables.push(faucetGeo, leverGeo);
  g.add(new THREE.Mesh(faucetGeo, steelMat));

  const lever = new THREE.Mesh(leverGeo, steelMat);
  lever.rotation.z = Math.PI / 2 - 0.25;
  lever.position.set(-0.015, 0.91, -0.17);
  g.add(lever);

  // Translucent alcohol hand-rub pump bottle with nozzle
  const pump = addShadow(new THREE.Mesh(pumpGeo, blueGelMat));
  pump.position.set(0.3, 0.93, 0.08);
  g.add(pump);
  const pumpNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.045, 10), whitePlasticMat);
  pumpNeck.position.set(0.3, 1.02, 0.08);
  g.add(pumpNeck);
  const pumpSpout = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.055), whitePlasticMat);
  pumpSpout.position.set(0.3, 1.04, 0.102);
  g.add(pumpSpout);

  // Framed architectural wall mirror & wall-mounted soap dispenser above sink
  const mirrorFrame = addShadow(new THREE.Mesh(mirrorFrameGeo, mirrorFrameMat));
  mirrorFrame.position.set(-0.06, 1.62, -0.25);
  g.add(mirrorFrame);
  const mirrorGlass = new THREE.Mesh(mirrorGlassGeo, mirrorMat);
  mirrorGlass.position.set(-0.06, 1.62, -0.233);
  g.add(mirrorGlass);

  const soapBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.085), whitePlasticMat));
  soapBox.position.set(0.35, 1.32, -0.22);
  g.add(soapBox);

  return g;
}

function buildApdRack(sterile: boolean, disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const metalMat = makeMat({ color: 0x94a3b8, roughness: 0.24, metalness: 0.82 }, disposables);
  const darkMat = makeMat({ color: 0x334155, roughness: 0.5 }, disposables);
  const coatMat = makeMat({ color: sterile ? 0xcbe8f6 : 0xfaf9f5, roughness: 0.86 }, disposables);
  const gloveMat = makeMat({ color: 0x0284c7, roughness: 0.52 }, disposables);
  const maskMat = makeMat({ color: 0x0f766e, roughness: 0.52 }, disposables);
  const slotMat = makeMat({ color: 0xf8fafc, roughness: 0.7 }, disposables);

  const baseGeo = new THREE.BoxGeometry(0.96, 0.045, 0.44);
  const postGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.72, 12);
  const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.92, 12);
  const wheelGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10);
  const boxGeo = new THREE.BoxGeometry(0.25, 0.11, 0.14);
  const slotGeo = new THREE.BoxGeometry(0.14, 0.008, 0.045);
  disposables.push(baseGeo, postGeo, barGeo, wheelGeo, boxGeo, slotGeo);

  const base = addShadow(new THREE.Mesh(baseGeo, darkMat));
  base.position.y = 0.07;
  g.add(base);

  [
    [-0.42, -0.17],
    [0.42, -0.17],
    [-0.42, 0.17],
    [0.42, 0.17],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.026, wz);
    g.add(wheel);
  });

  [-0.43, 0.43].forEach((px) => {
    const post = addShadow(new THREE.Mesh(postGeo, metalMat));
    post.position.set(px, 0.92, 0);
    g.add(post);
  });

  const bar = new THREE.Mesh(barGeo, metalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.74;
  g.add(bar);

  // Contoured hanging clinical coat on a curved hanger (instead of a rigid box)
  const hangerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 1.56, 0),
    new THREE.Vector3(-0.14, 1.66, 0),
    new THREE.Vector3(0.06, 1.56, 0),
  ]);
  const hangerGeo = new THREE.TubeGeometry(hangerCurve, 12, 0.008, 6, false);
  const coatPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.22, 0.02),
    new THREE.Vector2(0.19, 0.42),
    new THREE.Vector2(0.21, 0.72),
    new THREE.Vector2(0.07, 0.82),
  ];
  const coatGeo = new THREE.LatheGeometry(coatPts, 18);
  coatGeo.scale(1.0, 1.0, 0.36);
  const sleeveGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.56, 10);
  disposables.push(hangerGeo, coatGeo, sleeveGeo);

  g.add(new THREE.Mesh(hangerGeo, darkMat));
  const coat = addShadow(new THREE.Mesh(coatGeo, coatMat));
  coat.position.set(-0.14, 0.78, 0);
  g.add(coat);
  [-0.32, 0.04].forEach((sx) => {
    const sl = addShadow(new THREE.Mesh(sleeveGeo, coatMat));
    sl.position.set(sx, 1.24, 0);
    sl.rotation.z = sx < -0.14 ? 0.14 : -0.14;
    g.add(sl);
  });

  // Nitrile Gloves & Surgical Mask dispenser boxes on lower tray
  const gloveBox = addShadow(new THREE.Mesh(boxGeo, gloveMat));
  gloveBox.position.set(0.22, 0.148, 0.04);
  g.add(gloveBox);
  const gloveSlot = new THREE.Mesh(slotGeo, slotMat);
  gloveSlot.position.set(0.22, 0.205, 0.04);
  g.add(gloveSlot);

  const maskBox = addShadow(new THREE.Mesh(boxGeo, maskMat));
  maskBox.position.set(-0.18, 0.148, 0.04);
  g.add(maskBox);
  const maskSlot = new THREE.Mesh(slotGeo, slotMat);
  maskSlot.position.set(-0.18, 0.205, 0.04);
  g.add(maskSlot);

  return g;
}

function buildReferenceBookshelf(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const woodTex = createWoodGrainTexture('#6e533d', '#4a3525', 4, 1, 2);
  disposables.push(woodTex);
  const woodMat = makeMat({ map: woodTex, roughness: 0.62, metalness: 0.04 }, disposables);
  const backMat = makeMat({ color: 0x4f3c2d, roughness: 0.78 }, disposables);
  const goldStripeMat = makeMat({ color: 0xe6d3a7, roughness: 0.4 }, disposables);

  // Open architectural walnut bookcase (side panels, back panel, top/bottom + 3 shelves)
  const sideGeo = new THREE.BoxGeometry(0.036, 1.62, 0.34);
  const backGeo = new THREE.BoxGeometry(1.02, 1.6, 0.02);
  const shelfGeo = new THREE.BoxGeometry(1.04, 0.032, 0.34);
  disposables.push(sideGeo, backGeo, shelfGeo);

  [-0.51, 0.51].forEach((sx) => {
    const side = addShadow(new THREE.Mesh(sideGeo, woodMat));
    side.position.set(sx, 0.81, 0);
    g.add(side);
  });
  const back = addShadow(new THREE.Mesh(backGeo, backMat));
  back.position.set(0, 0.81, -0.16);
  g.add(back);

  const shelfYs = [0.05, 0.44, 0.83, 1.22, 1.6];
  shelfYs.forEach((sy) => {
    const sh = addShadow(new THREE.Mesh(shelfGeo, woodMat));
    sh.position.set(0, sy, 0);
    g.add(sh);
  });

  // Realistic varied-height pharmacy reference volumes (Farmakope, ISO, MIMS, Dipiro, Pionas, BNF)
  const bookColors = [0x1e3a5f, 0x7f1d1d, 0x115e59, 0x3f4f63, 0x78350f, 0x312e81, 0x1e4620];
  const bookMats = bookColors.map((col) => makeMat({ color: col, roughness: 0.62 }, disposables));

  for (let row = 0; row < 4; row++) {
    let cursorX = -0.44;
    for (let i = 0; i < 9 && cursorX < 0.42; i++) {
      const bw = 0.048 + ((row * 3 + i * 5) % 4) * 0.014;
      const bh = 0.24 + ((row * 7 + i * 3) % 5) * 0.018;
      const bd = 0.21 + ((i + row) % 3) * 0.015;
      const bGeo = new THREE.BoxGeometry(bw, bh, bd);
      const stripeGeo = new THREE.BoxGeometry(bw * 0.82, 0.016, 0.008);
      disposables.push(bGeo, stripeGeo);

      const book = addShadow(new THREE.Mesh(bGeo, bookMats[(row * 3 + i) % bookMats.length]));
      const by = shelfYs[row] + 0.016 + bh / 2;
      const bx = cursorX + bw / 2;
      book.position.set(bx, by, 0.01);
      // Occasional subtly tilted book for lived-in authenticity
      if (i === 7 && row % 2 === 0) {
        book.rotation.z = -0.14;
        book.position.x += 0.025;
      }
      g.add(book);

      const spineStripe = new THREE.Mesh(stripeGeo, goldStripeMat);
      spineStripe.position.set(book.position.x, by + bh * 0.28, 0.01 + bd / 2 + 0.002);
      spineStripe.rotation.z = book.rotation.z;
      g.add(spineStripe);

      cursorX += bw + 0.012;
    }
  }
  return g;
}

function buildClipboardAndCalculator(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const boardMat = makeMat({ color: 0x0f766e, roughness: 0.5 }, disposables);
  const paperMat = makeMat({ color: 0xffffff, roughness: 0.85 }, disposables);
  const calcMat = makeMat({ color: 0x1e293b, roughness: 0.4 }, disposables);

  const boardGeo = new THREE.BoxGeometry(0.32, 0.015, 0.42);
  const paperGeo = new THREE.BoxGeometry(0.28, 0.018, 0.36);
  const calcGeo = new THREE.BoxGeometry(0.14, 0.025, 0.2);
  disposables.push(boardGeo, paperGeo, calcGeo);

  const board = addShadow(new THREE.Mesh(boardGeo, boardMat));
  board.position.set(-0.1, 0.01, 0);
  g.add(board);
  const paper = new THREE.Mesh(paperGeo, paperMat);
  paper.position.set(-0.1, 0.015, 0);
  g.add(paper);

  const calc = addShadow(new THREE.Mesh(calcGeo, calcMat));
  calc.position.set(0.2, 0.014, 0.05);
  g.add(calc);

  return g;
}

// =========================================================================
// 4. SPECIALIZED TEMPLATE EQUIPMENT BUILDERS (T1 - T10)
// =========================================================================
function buildClimaticChamber(
  title: string,
  tempText: string,
  rhText: string,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.45 }, disposables);
  const doorMat = makeMat({ color: 0x94a3b8, roughness: 0.25, metalness: 0.55 }, disposables);
  const windowMat = makeMat({ color: 0x38bdf8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.42 }, disposables);

  const bodyGeo = new THREE.BoxGeometry(0.96, 1.88, 0.82);
  const winGeo = new THREE.BoxGeometry(0.64, 0.96, 0.04);
  const lcdGeo = new THREE.PlaneGeometry(0.66, 0.38);
  disposables.push(bodyGeo, winGeo, lcdGeo);

  const body = addShadow(new THREE.Mesh(bodyGeo, bodyMat));
  body.position.y = 0.94;
  g.add(body);

  const winFrame = new THREE.Mesh(winGeo, doorMat);
  winFrame.position.set(0, 0.78, 0.4);
  g.add(winFrame);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.05), windowMat);
  glass.position.set(0, 0.78, 0.41);
  g.add(glass);

  const lcdTex = createScreenTexture('climatic', title, tempText, rhText, undefined, maxAnisotropy);
  disposables.push(lcdTex);
  const lcd = new THREE.Mesh(lcdGeo, makeMat({ map: lcdTex, emissive: 0x0c4a6e, emissiveIntensity: 0.25, roughness: 0.3 }, disposables));
  lcd.position.set(0, 1.56, 0.42);
  g.add(lcd);

  return g;
}

function buildLafCabinet(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const steelMat = makeMat({ color: 0xdbeafe, roughness: 0.28, metalness: 0.55 }, disposables);
  const brightSteel = makeMat({ color: 0xf1f5f9, roughness: 0.2, metalness: 0.85 }, disposables);
  const sashMat = makeMat({ color: 0xbae6fd, roughness: 0.1, transparent: true, opacity: 0.35 }, disposables);

  const baseGeo = new THREE.BoxGeometry(1.9, 0.82, 0.88);
  const hoodGeo = new THREE.BoxGeometry(1.9, 1.25, 0.88);
  const deckGeo = new THREE.BoxGeometry(1.76, 0.04, 0.76);
  const sashGeo = new THREE.BoxGeometry(1.76, 0.56, 0.03);
  const uvBarGeo = new THREE.BoxGeometry(1.5, 0.05, 0.08);
  disposables.push(baseGeo, hoodGeo, deckGeo, sashGeo, uvBarGeo);

  const base = addShadow(new THREE.Mesh(baseGeo, steelMat));
  base.position.y = 0.41;
  g.add(base);

  const backWall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 0.12), steelMat));
  backWall.position.set(0, 1.44, -0.38);
  g.add(backWall);

  const topCap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 0.88), steelMat));
  topCap.position.set(0, 1.98, 0);
  g.add(topCap);

  [-0.9, 0.9].forEach((sx) => {
    const side = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.84), steelMat));
    side.position.set(sx, 1.32, 0);
    g.add(side);
  });

  const deck = new THREE.Mesh(deckGeo, brightSteel);
  deck.position.set(0, 0.84, 0.04);
  g.add(deck);

  const sash = new THREE.Mesh(sashGeo, sashMat);
  sash.position.set(0, 1.46, 0.41);
  g.add(sash);

  const uvLight = new THREE.Mesh(
    uvBarGeo,
    makeMat({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.8, roughness: 0.2 }, disposables),
  );
  uvLight.position.set(0, 1.76, -0.1);
  g.add(uvLight);

  return g;
}

function buildHplcSystem(
  station: StationConfig,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const chassisMat = makeMat({ color: 0xf8fafc, roughness: 0.35, metalness: 0.3 }, disposables);
  const darkMat = makeMat({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 }, disposables);
  const bottleMat = makeMat({ color: 0x93c5fd, roughness: 0.15, transparent: true, opacity: 0.72 }, disposables);

  // Stacked HPLC modules (pump, degasser, autosampler, UV detector)
  for (let i = 0; i < 3; i++) {
    const modGeo = new THREE.BoxGeometry(0.62, 0.2, 0.46);
    disposables.push(modGeo);
    const mod = addShadow(new THREE.Mesh(modGeo, chassisMat));
    mod.position.set(-0.32, 0.12 + i * 0.22, 0);
    g.add(mod);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.035, 0.02), darkMat);
    trim.position.set(-0.32, 0.14 + i * 0.22, 0.235);
    g.add(trim);
  }

  // Solvent bottles on top
  const bGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12);
  disposables.push(bGeo);
  [-0.46, -0.32, -0.18].forEach((bx) => {
    const b = new THREE.Mesh(bGeo, bottleMat);
    b.position.set(bx, 0.76, 0);
    g.add(b);
  });

  // Instrument Monitor with live Chromatogram / UV curve
  const monGeo = new THREE.BoxGeometry(0.76, 0.5, 0.04);
  const standGeo = new THREE.CylinderGeometry(0.03, 0.08, 0.2, 10);
  disposables.push(monGeo, standGeo);
  const mon = addShadow(new THREE.Mesh(monGeo, darkMat));
  mon.position.set(0.45, 0.42, 0);
  g.add(mon);
  const stand = new THREE.Mesh(standGeo, darkMat);
  stand.position.set(0.45, 0.1, 0);
  g.add(stand);

  const screenKind = station.labData?.type === 'uv_vis' ? 'uv_vis' : 'hplc';
  const scrTex = createScreenTexture(
    screenKind,
    station.labData?.title || 'HPLC / UV-Vis Analyzer',
    station.labData?.equation || 'Kromatogram Aktif',
    station.labData?.specLimit || 'FI V Ready',
    station.labData,
    maxAnisotropy,
  );
  disposables.push(scrTex);
  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.44),
    makeMat({ map: scrTex, emissive: 0x0f172a, emissiveIntensity: 0.25 }, disposables),
  );
  scr.position.set(0.45, 0.42, 0.025);
  g.add(scr);

  return g;
}

function buildDissolutionTester(
  spinners: THREE.Object3D[],
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const bathMat = makeMat({ color: 0xbae6fd, roughness: 0.15, transparent: true, opacity: 0.48 }, disposables);
  const metalMat = makeMat({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.75 }, disposables);
  const vesselMat = makeMat({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.65 }, disposables);

  const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.56), metalMat));
  base.position.y = 0.12;
  g.add(base);

  const bath = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.26, 0.48), bathMat);
  bath.position.y = 0.36;
  g.add(bath);

  const bridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.46), metalMat));
  bridge.position.y = 0.72;
  g.add(bridge);

  const vesselGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.22, 14);
  const shaftGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8);
  const bladeGeo = new THREE.BoxGeometry(0.06, 0.025, 0.008);
  disposables.push(vesselGeo, shaftGeo, bladeGeo);

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const vx = -0.32 + col * 0.32;
      const vz = -0.11 + row * 0.22;
      const vessel = new THREE.Mesh(vesselGeo, vesselMat);
      vessel.position.set(vx, 0.38, vz);
      g.add(vessel);

      const paddle = new THREE.Group();
      paddle.position.set(vx, 0.5, vz);
      const shaft = new THREE.Mesh(shaftGeo, metalMat);
      paddle.add(shaft);
      const blade = new THREE.Mesh(bladeGeo, metalMat);
      blade.position.y = -0.14;
      paddle.add(blade);
      g.add(paddle);
      spinners.push(paddle);
    }
  }
  return g;
}

function buildHospitalBedAndMonitor(
  station: StationConfig,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const frameMat = makeMat({ color: 0xdbe2ea, roughness: 0.3, metalness: 0.62 }, disposables);
  const boardMat = makeMat({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.1 }, disposables);
  const railMat = makeMat({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.8 }, disposables);
  const darkMat = makeMat({ color: 0x1e293b, roughness: 0.42, metalness: 0.35 }, disposables);
  const mattressMat = makeMat({ color: 0xf6f8fa, roughness: 0.88 }, disposables);
  const blanketTex = createUpholsteryTexture('#2f7a74', maxAnisotropy);
  disposables.push(blanketTex);
  const blanketMat = makeMat({ map: blanketTex, roughness: 0.9 }, disposables);

  // Rolling bed undercarriage + 4 caster legs
  const legGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.46, 10);
  const wheelGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.032, 12);
  disposables.push(legGeo, wheelGeo);
  [
    [-0.48, -0.92],
    [0.48, -0.92],
    [-0.48, 0.92],
    [0.48, 0.92],
  ].forEach(([lx, lz]) => {
    const leg = addShadow(new THREE.Mesh(legGeo, frameMat));
    leg.position.set(lx, 0.28, lz);
    g.add(leg);
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(lx, 0.045, lz);
    g.add(wheel);
  });

  // Main deck frame, contoured headboard & footboard
  const frame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.1, 2.12), frameMat));
  frame.position.y = 0.52;
  g.add(frame);

  const headboard = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.62, 0.065), boardMat));
  headboard.position.set(0, 0.82, -1.04);
  g.add(headboard);
  const headCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 1.1, 6, 10), frameMat);
  headCap.rotation.z = Math.PI / 2;
  headCap.position.set(0, 1.13, -1.04);
  g.add(headCap);

  const footboard = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.42, 0.06), boardMat));
  footboard.position.set(0, 0.72, 1.04);
  g.add(footboard);

  // Tubular side safety rails (TubeGeometry)
  [-0.58, 0.58].forEach((rx) => {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, 0.56, -0.68),
      new THREE.Vector3(rx, 0.9, -0.62),
      new THREE.Vector3(rx, 0.9, 0.34),
      new THREE.Vector3(rx, 0.56, 0.4),
    ]);
    const railGeo = new THREE.TubeGeometry(railCurve, 20, 0.016, 8, false);
    disposables.push(railGeo);
    g.add(addShadow(new THREE.Mesh(railGeo, railMat), false, true));
  });

  // Mattress, plump sculpted pillow & soft folded blanket
  const mattress = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 1.98), mattressMat));
  mattress.position.y = 0.66;
  g.add(mattress);

  const pillowGeo = new THREE.SphereGeometry(0.24, 14, 12);
  disposables.push(pillowGeo);
  const pillow = addShadow(new THREE.Mesh(pillowGeo, mattressMat));
  pillow.scale.set(1.42, 0.32, 0.82);
  pillow.position.set(0, 0.8, -0.76);
  g.add(pillow);

  const blanket = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 1.28), blanketMat));
  blanket.position.set(0, 0.78, 0.25);
  g.add(blanket);
  const foldRim = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.08, 12), mattressMat));
  foldRim.rotation.z = Math.PI / 2;
  foldRim.position.set(0, 0.82, -0.37);
  g.add(foldRim);

  // Lying patient figure (realistic sleeping head, hair, neck & gown shoulders)
  const lyingPatient = buildBedPatientHead(disposables);
  lyingPatient.position.set(0, 0.91, -0.72);
  g.add(lyingPatient);

  // NGT Tube (if Day 3 S8 or Hospital ward)
  const ngtMat = makeMat({ color: 0x38bdf8, roughness: 0.3 }, disposables);
  const ngtCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.9, -0.6),
    new THREE.Vector3(0.24, 0.96, -0.5),
    new THREE.Vector3(0.46, 0.86, -0.4),
  ]);
  const ngtGeo = new THREE.TubeGeometry(ngtCurve, 14, 0.01, 8, false);
  disposables.push(ngtGeo);
  g.add(new THREE.Mesh(ngtGeo, ngtMat));

  // Rolling IV Stand + Translucent Saline Infusion Bag + Drip Line
  const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.94, 10), railMat));
  pole.position.set(-0.76, 0.97, -0.65);
  g.add(pole);
  for (let b = 0; b < 4; b++) {
    const a = (b * Math.PI) / 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.025), railMat);
    arm.position.set(-0.76 + Math.cos(a) * 0.11, 0.04, -0.65 + Math.sin(a) * 0.11);
    arm.rotation.y = -a;
    g.add(arm);
  }
  const ivHook = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.014), railMat);
  ivHook.position.set(-0.76, 1.92, -0.65);
  g.add(ivHook);
  const ivBag = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.055, 0.12, 6, 10),
    makeMat({ color: 0xdbeafe, roughness: 0.16, transparent: true, opacity: 0.78 }, disposables),
  );
  ivBag.scale.set(1.0, 1.0, 0.55);
  ivBag.position.set(-0.68, 1.76, -0.65);
  g.add(ivBag);

  // Thin-bezel Bedside Monitor on articulated wall bracket
  const armBracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.24), darkMat);
  armBracket.position.set(0.84, 1.48, -0.94);
  g.add(armBracket);
  const monBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.4, 0.065), darkMat));
  monBox.position.set(0.84, 1.48, -0.82);
  g.add(monBox);

  const tdRow = station.labData?.summaryRows[0];
  const hrRow = station.labData?.summaryRows[1];
  const ecgTex = createScreenTexture(
    'ecg',
    'BEDSIDE MONITOR · ICU/BANGSAL',
    tdRow ? `${tdRow.label.slice(0, 12)}: ${tdRow.value}` : 'TD: 138/84 mmHg',
    hrRow ? `${hrRow.label.slice(0, 12)}: ${hrRow.value}` : 'HR: 84 bpm',
    station.labData,
    maxAnisotropy,
  );
  disposables.push(ecgTex);
  const ecgScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.51, 0.34),
    makeMat({ map: ecgTex, emissive: 0x052e16, emissiveIntensity: 0.35, roughness: 0.18 }, disposables),
  );
  ecgScreen.position.set(0.84, 1.48, -0.784);
  g.add(ecgScreen);

  return g;
}

function buildWasteBin(
  color: WasteColor,
  maxAnisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const hexMap: Record<WasteColor, number> = {
    kuning: 0xeab308,
    cokelat: 0x78350f,
    ungu: 0x7e22ce,
    merah: 0xdc2626,
    hitam: 0x1e293b,
    safety_box: 0xfacc15,
  };
  const bodyMat = makeMat({ color: hexMap[color], roughness: 0.48, metalness: 0.08 }, disposables);
  const lidMat = makeMat({ color: 0x334155, roughness: 0.4 }, disposables);

  const h = color === 'safety_box' ? 0.46 : 0.72;
  const w = color === 'safety_box' ? 0.32 : 0.42;
  const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bodyMat));
  body.position.y = h / 2;
  g.add(body);

  const lid = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, w + 0.04), lidMat));
  lid.position.y = h + 0.04;
  g.add(lid);

  const lblTex = createWasteBinTexture(color, maxAnisotropy);
  disposables.push(lblTex);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.74), makeMat({ map: lblTex, roughness: 0.5 }, disposables));
  lbl.position.set(0, h / 2, w / 2 + 0.006);
  g.add(lbl);

  return g;
}

function buildPharmacyShelfUnit(
  title: string,
  accentHex: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const frameMat = makeMat({ color: 0xf7f7f5, roughness: 0.52 }, disposables);
  const railMat = makeMat({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.4 }, disposables);
  const headerMat = makeMat({ color: accentHex, roughness: 0.42 }, disposables);
  const amberGlassMat = makeMat({ color: 0x7c2d12, roughness: 0.18, metalness: 0.15 }, disposables);
  const capMat = makeMat({ color: 0xf8fafc, roughness: 0.38 }, disposables);
  const boxPalettes = [0xf8fafc, 0xe2e8f0, accentHex, 0xfef3c7];
  const boxMats = boxPalettes.map((col) => makeMat({ color: col, roughness: 0.62 }, disposables));

  const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.06, 0.06), frameMat));
  back.position.set(0, 1.03, -0.2);
  g.add(back);

  // Clean architectural side upright panels
  [-0.74, 0.74].forEach((sx) => {
    const side = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.06, 0.44), frameMat));
    side.position.set(sx, 1.03, 0);
    g.add(side);
  });

  const header = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.2, 0.45), headerMat));
  header.position.set(0, 2.04, 0);
  g.add(header);

  const bottleGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.11, 10);
  const capGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.022, 10);
  disposables.push(bottleGeo, capGeo);

  for (let i = 0; i < 4; i++) {
    const sy = 0.34 + i * 0.44;
    const shelf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.032, 0.41), frameMat));
    shelf.position.set(0, sy, 0);
    g.add(shelf);
    // Price-tag lip rail on shelf front
    const tagRail = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.026, 0.012), railMat);
    tagRail.position.set(0, sy - 0.004, 0.205);
    g.add(tagRail);

    // Varied authentic pharmacy packs & amber syrup bottles
    for (let b = 0; b < 6; b++) {
      const bx = -0.54 + b * 0.215;
      if ((i + b) % 3 === 1) {
        const bot = new THREE.Mesh(bottleGeo, amberGlassMat);
        bot.position.set(bx, sy + 0.072, 0.02);
        g.add(bot);
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(bx, sy + 0.138, 0.02);
        g.add(cap);
      } else {
        const bh = 0.11 + ((i * 2 + b) % 3) * 0.025;
        const bw = 0.12 + ((i + b) % 2) * 0.035;
        const stock = addShadow(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.12), boxMats[(i + b) % boxMats.length]), false, true);
        stock.position.set(bx, sy + 0.016 + bh / 2, 0.0);
        g.add(stock);
      }
    }
  }
  g.userData.shelfTitle = title;
  return g;
}

function buildMortarAndScale(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const porcelainMat = makeMat({ color: 0xffffff, roughness: 0.22, metalness: 0.05 }, disposables);
  const scaleMat = makeMat({ color: 0x334155, roughness: 0.35, metalness: 0.5 }, disposables);
  const panMat = makeMat({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 }, disposables);

  // Mortar bowl
  const mortar = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.065, 0.11, 16), porcelainMat));
  mortar.position.set(-0.22, 0.055, 0);
  g.add(mortar);
  // Pestle
  const pestle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.19, 10), porcelainMat));
  pestle.position.set(-0.18, 0.13, 0);
  pestle.rotation.z = -0.42;
  g.add(pestle);

  // Analytical balance
  const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.3), scaleMat));
  base.position.set(0.22, 0.035, 0);
  g.add(base);
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.014, 16), panMat);
  pan.position.set(0.22, 0.078, -0.02);
  g.add(pan);
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.045),
    makeMat({ color: 0x10b981, emissive: 0x065f46, emissiveIntensity: 0.5 }, disposables),
  );
  lcd.rotation.x = -0.6;
  lcd.position.set(0.22, 0.055, 0.155);
  g.add(lcd);

  return g;
}

// =========================================================================
// 5. MAIN ROOM BUILDER (10 MODULAR TEMPLATES)
// =========================================================================
export function buildStationRoom(station: StationConfig, maxAnisotropy: number): BuiltRoom {
  const root = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const npcGroups: BuiltRoom['npcGroups'] = [];
  const spinners: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const colliders: ColliderBox[] = [];

  const W = 8.4;
  const D = 7.4;
  const H = 3.2;

  // Floor style per template
  const floorStyleMap: Record<number, 'lab' | 'sterile' | 'warehouse' | 'pharmacy' | 'hospital' | 'lounge'> = {
    1: 'lab',
    2: 'sterile',
    3: 'lab',
    4: 'warehouse',
    5: 'warehouse',
    6: 'pharmacy',
    7: 'hospital',
    8: 'sterile',
    9: 'pharmacy',
    10: 'lounge',
  };
  const floorTex = createFloorTexture(floorStyleMap[station.templateId] || 'lab', maxAnisotropy);
  disposables.push(floorTex);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    makeMat({ map: floorTex, roughness: 0.62, metalness: 0.06 }, disposables),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // OSCE Hallway / Corridor outside entry door (+Z) harmonized with #fbf0d4 / #6d86a1 / #e6c3cd
  const corridorFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 2.4, 3.2),
    makeMat({ color: 0xf3e7cc, roughness: 0.72, metalness: 0.04 }, disposables),
  );
  corridorFloor.rotation.x = -Math.PI / 2;
  corridorFloor.position.set(0, -0.005, D / 2 + 1.6);
  corridorFloor.receiveShadow = true;
  root.add(corridorFloor);

  const corridorCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 2.4, 3.2),
    makeMat({ color: 0xfdf8ec, roughness: 0.9 }, disposables),
  );
  corridorCeiling.rotation.x = Math.PI / 2;
  corridorCeiling.position.set(0, H, D / 2 + 1.6);
  root.add(corridorCeiling);

  const corridorBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(W + 2.4, H, 0.16),
    makeMat({ color: 0xfbf0d4, roughness: 0.85 }, disposables),
  );
  corridorBackWall.position.set(0, H / 2, D / 2 + 3.1);
  root.add(corridorBackWall);

  // Textured Architectural Walls (#e6c3cd primary wall surface so wall posters & rules contrast sharply)
  const wallTex = createRoomWallTexture(station.templateId, maxAnisotropy);
  disposables.push(wallTex);
  const wallMat = makeMat({ map: wallTex, roughness: 0.84, metalness: 0.03 }, disposables);
  const trimMat = makeMat({ color: 0x465e78, roughness: 0.5 }, disposables);
  const deepSlateMat = makeMat({ color: 0x33485e, roughness: 0.42, metalness: 0.25 }, disposables);
  const creamTrimMat = makeMat({ color: 0xfbf0d4, roughness: 0.55 }, disposables);

  // Back wall (-Z), Left wall (-X), Right wall (+X)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.16), wallMat);
  backWall.position.set(0, H / 2, -D / 2);
  backWall.receiveShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, D), wallMat);
  leftWall.position.set(-W / 2, H / 2, 0);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, D), wallMat);
  rightWall.position.set(W / 2, H / 2, 0);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Architectural ceiling crown moldings & baseboards along walls for crisp 3D depth
  const backCrown = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.1, 0.08), deepSlateMat);
  backCrown.position.set(0, H - 0.05, -D / 2 + 0.1);
  root.add(backCrown);
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.11, 0.05), deepSlateMat);
  backBase.position.set(0, 0.055, -D / 2 + 0.09);
  root.add(backBase);

  [-W / 2 + 0.1, W / 2 - 0.1].forEach((wx) => {
    const sideCrown = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, D - 0.14), deepSlateMat);
    sideCrown.position.set(wx, H - 0.05, 0);
    root.add(sideCrown);
    const sideBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, D - 0.14), deepSlateMat);
    sideBase.position.set(wx, 0.055, 0);
    root.add(sideBase);
  });

  // Architectural slate-blue (#465e78) & cream (#fbf0d4) dado rail along #e6c3cd back wall
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.07, 0.03), trimMat);
  stripe.position.set(0, 1.08, -D / 2 + 0.095);
  root.add(stripe);
  const creamStripe = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.032, 0.032), creamTrimMat);
  creamStripe.position.set(0, 1.135, -D / 2 + 0.095);
  root.add(creamStripe);

  // Front wall (+Z) with Entry Doorway gap in center
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(3.4, H, 0.16), wallMat);
  frontLeft.position.set(-2.5, H / 2, D / 2);
  root.add(frontLeft);
  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(3.4, H, 0.16), wallMat);
  frontRight.position.set(2.5, H / 2, D / 2);
  root.add(frontRight);
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.16), wallMat);
  frontTop.position.set(0, H - 0.4, D / 2);
  root.add(frontTop);

  // Door Frame (Kusen Pintu Slate Blue #465e78)
  const frameMat = makeMat({ color: 0x465e78, roughness: 0.35, metalness: 0.42 }, disposables);
  const frameLeft = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.42, 0.22), frameMat));
  frameLeft.position.set(-0.8, 1.21, D / 2);
  root.add(frameLeft);
  const frameRight = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.42, 0.22), frameMat));
  frameRight.position.set(0.8, 1.21, D / 2);
  root.add(frameRight);
  const frameTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.22), frameMat));
  frameTop.position.set(0, 2.42, D / 2);
  root.add(frameTop);

  // Animated Entry Door (Warm Oak Wood-Grain Clinical Door with Recessed Molding) + Door Sheet
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.76, 0, D / 2);
  const doorWoodTex = createWoodGrainTexture('#8c6b4e', '#654932', maxAnisotropy, 1, 2);
  disposables.push(doorWoodTex);
  const doorMat = makeMat({ map: doorWoodTex, roughness: 0.54, metalness: 0.04 }, disposables);
  const steelMat = makeMat({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.22 }, disposables);

  const doorLeaf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.38, 0.08), doorMat));
  doorLeaf.position.set(0.76, 1.19, 0);
  doorPivot.add(doorLeaf);

  // Subtle recessed architectural wood panel border
  const doorPanelMat = makeMat({ color: 0x6d5039, roughness: 0.62 }, disposables);
  const upperTrim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.96, 0.086), doorPanelMat);
  upperTrim.position.set(0.56, 1.66, 0);
  doorPivot.add(upperTrim);
  const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.64, 0.086), doorPanelMat);
  lowerTrim.position.set(0.56, 0.72, 0);
  doorPivot.add(lowerTrim);

  // Brushed stainless steel bottom kickplate
  const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.26, 0.088), steelMat);
  kickPlate.position.set(0.76, 0.16, 0);
  doorPivot.add(kickPlate);

  // Clinical frosted observation glass strip on upper-right side of door
  const glassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.092), frameMat);
  glassTrim.position.set(1.22, 1.68, 0);
  doorPivot.add(glassTrim);
  const glassPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.76, 0.098),
    makeMat({ color: 0xbae6fd, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55 }, disposables),
  );
  glassPane.position.set(1.22, 1.68, 0);
  doorPivot.add(glassPane);

  // Two metallic door hinges on pivot edge
  [0.45, 1.92].forEach((hy) => {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10), steelMat);
    hinge.position.set(0.01, hy, -0.045);
    doorPivot.add(hinge);
  });

  // Backplate rose & animated lever door handle pivot
  const handleRose = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 14), steelMat);
  handleRose.rotation.x = Math.PI / 2;
  handleRose.position.set(1.36, 1.05, 0);
  doorPivot.add(handleRose);

  const doorHandlePivot = new THREE.Group();
  doorHandlePivot.position.set(1.36, 1.05, 0);
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.17, 10), steelMat);
  spindle.rotation.x = Math.PI / 2;
  doorHandlePivot.add(spindle);
  // Outer & inner lever grips extending left from pivot
  [-0.082, 0.082].forEach((hz) => {
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.024), steelMat);
    lever.position.set(-0.065, 0, hz);
    doorHandlePivot.add(lever);
  });
  doorPivot.add(doorHandlePivot);

  // Door Instruction Paper pinned outside (+Z face) with clear click highlight frame
  const paperBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.88, 0.014),
    makeMat({ color: 0xe6c3cd, emissive: 0xe6c3cd, emissiveIntensity: 0.25, roughness: 0.4 }, disposables),
  );
  paperBack.position.set(0.66, 1.52, 0.042);
  doorPivot.add(paperBack);

  const paperTex = createDoorPaperTexture(station, maxAnisotropy);
  disposables.push(paperTex);
  const doorPaper = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.82), makeMat({ map: paperTex, roughness: 0.65 }, disposables));
  doorPaper.position.set(0.66, 1.52, 0.052);
  doorPivot.add(doorPaper);
  tagClickable(
    doorPaper,
    {
      id: 'door-paper',
      label: `Lembar Soal Station ${station.stationNumber}`,
      subtitle: 'Klik / Tap untuk membuka tema & skenario soal OSCE',
      actionType: 'door_paper',
    },
    clickables,
  );
  tagClickable(
    paperBack,
    {
      id: 'door-paper',
      label: `Lembar Soal Station ${station.stationNumber}`,
      subtitle: 'Klik / Tap untuk membuka tema & skenario soal OSCE',
      actionType: 'door_paper',
    },
    clickables,
  );
  root.add(doorPivot);

  // Station Plaque above door (visible from outside & inside)
  const plaqueTex = createStationPlaqueTexture(station, maxAnisotropy);
  disposables.push(plaqueTex);
  const plaqueOut = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), makeMat({ map: plaqueTex, roughness: 0.4 }, disposables));
  plaqueOut.position.set(0, 2.75, D / 2 + 0.09);
  root.add(plaqueOut);

  const plaqueBack = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.6), makeMat({ map: plaqueTex, roughness: 0.4 }, disposables));
  plaqueBack.position.set(0, 2.65, -D / 2 + 0.1);
  root.add(plaqueBack);

  // Interior Side-Wall TEMAN FARMASI Brand Plates inside every OSCE room
  const roomBrandTex = createCorridorWallBrandTexture(maxAnisotropy);
  disposables.push(roomBrandTex);
  const roomBrandMat = makeMat({ map: roomBrandTex, roughness: 0.4 }, disposables);
  const roomBrandGeo = new THREE.PlaneGeometry(1.35, 0.38);
  disposables.push(roomBrandGeo);

  const leftRoomBrand = new THREE.Mesh(roomBrandGeo, roomBrandMat);
  leftRoomBrand.rotation.y = Math.PI / 2;
  leftRoomBrand.position.set(-W / 2 + 0.08, 2.74, 0.65);
  root.add(leftRoomBrand);

  const rightRoomBrand = new THREE.Mesh(roomBrandGeo, roomBrandMat);
  rightRoomBrand.rotation.y = -Math.PI / 2;
  rightRoomBrand.position.set(W / 2 - 0.08, 2.74, 0.65);
  root.add(rightRoomBrand);

  // Ceiling (Realistic 60x60 Acoustic Drop-Ceiling Grid + Recessed LED Troffers & AC/HEPA Diffuser)
  const ceilingTex = createCeilingTileTexture(maxAnisotropy, 5, 4);
  disposables.push(ceilingTex);
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    makeMat({ map: ceilingTex, roughness: 0.92, metalness: 0.02 }, disposables),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  root.add(ceiling);

  const ledMat = makeMat({ color: 0xffffff, emissive: 0xfffaf0, emissiveIntensity: 0.9 }, disposables);
  const ventMat = makeMat({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.65 }, disposables);
  const trofferFrameMat = makeMat({ color: 0xd4dae2, roughness: 0.38, metalness: 0.45 }, disposables);
  [
    [-1.85, -1.35],
    [1.85, -1.35],
    [-1.85, 1.35],
    [1.85, 1.35],
  ].forEach(([lx, lz]) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.036, 0.64), trofferFrameMat);
    housing.position.set(lx, H - 0.018, lz);
    root.add(housing);
    const led = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.032, 0.54), ledMat);
    led.position.set(lx, H - 0.032, lz);
    root.add(led);
  });

  // Central Ceiling AC / Cleanroom HEPA Diffuser Grille
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 0.74), ventMat);
  diffuser.position.set(0, H - 0.02, -0.15);
  root.add(diffuser);
  for (let s = -0.24; s <= 0.24; s += 0.12) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.048, 0.018), deepSlateMat);
    slat.position.set(0, H - 0.028, -0.15 + s);
    root.add(slat);
  }

  // Helper: Recessed 3D Architectural Window with realistic domain backdrop
  const buildArchitecturalWindow = (winW: number, winH: number, mullionCols = 2, withCurtains = false): THREE.Group => {
    const wg = new THREE.Group();
    const frameAlumMat = makeMat({ color: 0x475569, roughness: 0.28, metalness: 0.62 }, disposables);
    const sillMat = makeMat({ color: 0xebe6dd, roughness: 0.42 }, disposables);
    const winTex = createRoomWindowBackdropTexture(station.templateId, maxAnisotropy);
    disposables.push(winTex);
    const paneMat = makeMat(
      { map: winTex, emissive: 0xfffaf2, emissiveIntensity: 0.2, roughness: 0.16, metalness: 0.06 },
      disposables,
    );

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.12, winH - 0.12), paneMat);
    pane.position.set(0, 0, 0.02);
    wg.add(pane);

    // Outer 4-sided 3D anodized aluminum window frame + stone sill
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.065, 0.08), frameAlumMat);
    fTop.position.set(0, winH / 2 - 0.032, 0.03);
    wg.add(fTop);
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.055, 0.14), sillMat);
    fBot.position.set(0, -winH / 2 + 0.028, 0.05);
    wg.add(fBot);
    [-winW / 2 + 0.032, winW / 2 - 0.032].forEach((fx) => {
      const fSide = new THREE.Mesh(new THREE.BoxGeometry(0.065, winH, 0.08), frameAlumMat);
      fSide.position.set(fx, 0, 0.03);
      wg.add(fSide);
    });

    // Vertical mullions
    for (let m = 1; m < mullionCols; m++) {
      const mx = -winW / 2 + (winW / mullionCols) * m;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.036, winH - 0.08, 0.06), frameAlumMat);
      mullion.position.set(mx, 0, 0.04);
      wg.add(mullion);
    }

    // Soft pleated linen architectural curtains (for Hospital Ward T7 & Lounge T10)
    if (withCurtains) {
      const curtainTex = createUpholsteryTexture('#ddd7cd', maxAnisotropy);
      disposables.push(curtainTex);
      const curtainMat = makeMat({ map: curtainTex, roughness: 0.9 }, disposables);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, winW + 0.46, 10), frameAlumMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, winH / 2 + 0.08, 0.09);
      wg.add(rod);
      [-winW / 2 - 0.08, winW / 2 + 0.08].forEach((cx) => {
        for (let p = -1; p <= 1; p++) {
          const pleat = addShadow(
            new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, winH + 0.25, 10), curtainMat),
          );
          pleat.position.set(cx + p * 0.075, -0.04, 0.085);
          wg.add(pleat);
        }
      });
    }

    return wg;
  };

  // =========================================================================
  // REALISTIC ARCHITECTURAL BACKGROUNDS FOR EVERY TEMPLATE (T1 - T10)
  // =========================================================================
  if (station.templateId === 1) {
    // R&D Lab: Upper sunlit campus window above stability chambers + lab overhead cabinets
    const rdWin = buildArchitecturalWindow(2.5, 0.88, 3, false);
    rdWin.position.set(-2.2, 2.38, -D / 2 + 0.09);
    root.add(rdWin);
    const rdWin2 = buildArchitecturalWindow(2.1, 0.88, 2, false);
    rdWin2.position.set(2.35, 2.38, -D / 2 + 0.09);
    root.add(rdWin2);
  } else if (station.templateId === 2) {
    // Cleanroom Production: Sealed Observation Window on right-back wall + Magnehelic Pressure Gauges + CPOB Sign
    const obsWin = buildArchitecturalWindow(2.2, 1.15, 2, false);
    obsWin.position.set(-2.3, 2.15, -D / 2 + 0.09);
    root.add(obsWin);
    const gaugeMat = makeMat({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.7 }, disposables);
    const dialMat = makeMat({ color: 0x0f172a, roughness: 0.35 }, disposables);
    [0.95, 1.3].forEach((gz) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), gaugeMat);
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(W / 2 - 0.1, 1.85, -gz);
      root.add(bezel);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.055, 16), dialMat);
      face.rotation.z = Math.PI / 2;
      face.position.set(W / 2 - 0.105, 1.85, -gz);
      root.add(face);
    });
    const cpobTex = createPosterTexture(
      'AREA PRODUKSI CPOB',
      ['Tekanan Kelas A/B: +15 Pa', 'Suhu: 20 ± 2°C · RH 45–55%', 'Wajib Gowning & Air Shower', 'Verifikasi Line Clearance'],
      '#465e78',
      maxAnisotropy,
    );
    disposables.push(cpobTex);
    const cpobSign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.18), makeMat({ map: cpobTex, roughness: 0.5 }, disposables));
    cpobSign.position.set(2.35, 2.25, -D / 2 + 0.1);
    root.add(cpobSign);
  } else if (station.templateId === 3) {
    // Lab QC/QA: Wide campus lab window + Glassware Drying Pegboard + Farmakope QC Chart
    const qcWin = buildArchitecturalWindow(3.2, 0.96, 3, false);
    qcWin.position.set(-1.55, 2.38, -D / 2 + 0.09);
    root.add(qcWin);
    const pegBoard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.84, 0.04), deepSlateMat);
    pegBoard.position.set(2.35, 2.22, -D / 2 + 0.1);
    root.add(pegBoard);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8), makeMat({ color: 0xfbf0d4 }, disposables));
        peg.rotation.x = Math.PI / 3;
        peg.position.set(2.05 + c * 0.2, 2.0 + r * 0.22, -D / 2 + 0.16);
        root.add(peg);
      }
    }
  } else if (station.templateId === 4 || station.templateId === 5) {
    // Gudang Farmasi / Pemusnahan B3: High clerestory daylight windows + Zone Signage
    const whWin1 = buildArchitecturalWindow(2.6, 0.72, 3, false);
    whWin1.position.set(-2.15, 2.52, -D / 2 + 0.09);
    root.add(whWin1);
    const whWin2 = buildArchitecturalWindow(2.6, 0.72, 3, false);
    whWin2.position.set(2.15, 2.52, -D / 2 + 0.09);
    root.add(whWin2);

    const whSignTex = createPosterTexture(
      station.templateId === 4 ? 'ZONA GUDANG FIFO / FEFO' : 'PROSEDUR LIMBAH B3 & NAPZA',
      station.templateId === 4
        ? ['Cek Faktur, SP, Batch & ED', 'Cold Chain: 2°C – 8°C', 'Karantina Produk Cacat', 'Pencatatan Kartu Stok']
        : ['Kuning: Infeksius · Cokelat: ED', 'Ungu: Sitotoksik · Safety Box', 'Narkotika: Lemari Pintu Ganda', 'Berita Acara + Saksi Dinkes'],
      '#465e78',
      maxAnisotropy,
    );
    disposables.push(whSignTex);
    const whSign = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.25), makeMat({ map: whSignTex, roughness: 0.55 }, disposables));
    whSign.rotation.y = -Math.PI / 2;
    whSign.position.set(W / 2 - 0.1, 2.05, -2.25);
    root.add(whSign);
  } else if (station.templateId === 6) {
    // Apotek Komunitas: Modern Storefront Window on Right Wall + Illuminated Pharmacy Header Fascia
    const storeWin = buildArchitecturalWindow(2.5, 1.38, 3, false);
    storeWin.rotation.y = -Math.PI / 2;
    storeWin.position.set(W / 2 - 0.09, 1.82, -1.65);
    root.add(storeWin);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.34, 0.12), deepSlateMat);
    fascia.position.set(0, 2.75, -D / 2 + 0.14);
    root.add(fascia);
    const fasciaGlow = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.06, 0.14),
      makeMat({ color: 0xe6c3cd, emissive: 0xe6c3cd, emissiveIntensity: 0.55 }, disposables),
    );
    fasciaGlow.position.set(0, 2.57, -D / 2 + 0.15);
    root.add(fasciaGlow);
  } else if (station.templateId === 7) {
    // Bangsal Rawat Inap RS: Scenic Hospital Courtyard Window + Medical Gas Headwall Panel behind bed
    const wardWin = buildArchitecturalWindow(2.4, 1.35, 2, true);
    wardWin.rotation.y = -Math.PI / 2;
    wardWin.position.set(W / 2 - 0.09, 1.86, -1.35);
    root.add(wardWin);

    // Realistic Medical Headwall Console behind patient bed (O2, Vacuum, Air, Nurse Call)
    const headwall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.28, 0.1), deepSlateMat));
    headwall.position.set(-1.55, 1.48, -D / 2 + 0.12);
    root.add(headwall);
    [
      { x: -2.0, col: 0x22c55e }, // O2
      { x: -1.72, col: 0xfacc15 }, // Vacuum
      { x: -1.44, col: 0x38bdf8 }, // Medical Air
      { x: -1.05, col: 0xe6c3cd }, // Nurse Call
    ].forEach((o) => {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), makeMat({ color: o.col, roughness: 0.4 }, disposables));
      port.position.set(o.x, 1.48, -D / 2 + 0.14);
      root.add(port);
    });
  } else if (station.templateId === 8) {
    // Ruang Racik & Dispensing: Pass-Through Observation Window + BUD SOP Chart
    const dispWin = buildArchitecturalWindow(2.15, 1.15, 2, false);
    dispWin.rotation.y = -Math.PI / 2;
    dispWin.position.set(W / 2 - 0.09, 1.98, -0.35);
    root.add(dispWin);

    const budTex = createPosterTexture(
      'PEDOMAN BUD & DISPENSING',
      ['Non-Steril Air: Max 14 Hari', 'Non-Steril Padat: 25% ED/6 Bln', 'Sirup Kering Rekonstitusi: 7–14 Hr', 'Steril IV Admixture: Cek USP 797'],
      '#465e78',
      maxAnisotropy,
    );
    disposables.push(budTex);
    const budChart = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), makeMat({ map: budTex, roughness: 0.52 }, disposables));
    budChart.position.set(-2.55, 1.95, -D / 2 + 0.1);
    root.add(budChart);
  } else if (station.templateId === 9) {
    // Ruang Konseling: Frosted Daylight Partition Window + Natural Oak Acoustic Wood Slats + Realistic Potted Plant
    const consWin = buildArchitecturalWindow(2.4, 1.4, 2, false);
    consWin.rotation.y = -Math.PI / 2;
    consWin.position.set(W / 2 - 0.09, 1.78, -1.2);
    root.add(consWin);

    const oakSlatTex = createWoodGrainTexture('#b6926c', '#8a6845', maxAnisotropy, 1, 2);
    disposables.push(oakSlatTex);
    const slatWoodMat = makeMat({ map: oakSlatTex, roughness: 0.58 }, disposables);
    for (let sx = -1.1; sx <= 1.1; sx += 0.16) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.045), slatWoodMat);
      slat.position.set(sx, 1.6, -D / 2 + 0.11);
      root.add(slat);
    }
    const plant9 = buildPottedPlant(disposables);
    plant9.position.set(-3.1, 0, -2.7);
    root.add(plant9);
  } else if (station.templateId === 10) {
    // Ruang Istirahat (Station 5): Wide Scenic Courtyard Window with curtains + Oak Acoustic Slats + Woven Area Rug
    const loungeWin = buildArchitecturalWindow(2.8, 1.48, 3, true);
    loungeWin.rotation.y = Math.PI / 2;
    loungeWin.position.set(-W / 2 + 0.09, 1.8, -0.8);
    root.add(loungeWin);

    const oakSlatTex = createWoodGrainTexture('#b6926c', '#8a6845', maxAnisotropy, 1, 2);
    disposables.push(oakSlatTex);
    const slatWoodMat = makeMat({ map: oakSlatTex, roughness: 0.58 }, disposables);
    for (let sx = -2.8; sx <= 2.8; sx += 0.22) {
      if (Math.abs(sx) < 1.25) continue; // Keep center clear for notice board
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, 0.045), slatWoodMat);
      slat.position.set(sx, 1.6, -D / 2 + 0.1);
      root.add(slat);
    }

    // Soft woven stone-beige area rug beneath coffee table
    const rugTex = createUpholsteryTexture('#ddd5c8', maxAnisotropy);
    disposables.push(rugTex);
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.3),
      makeMat({ map: rugTex, roughness: 0.94 }, disposables),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.008, -0.65);
    rug.receiveShadow = true;
    root.add(rug);

    // Decorative realistic corner plant in lounge
    const loungePlant = buildPottedPlant(disposables);
    loungePlant.position.set(-3.2, 0, -2.6);
    root.add(loungePlant);
  }

  // =========================================================================
  // TEMPLATE 10: RUANG ISTIRAHAT (STATION 5) — Harmonized #fbf0d4 / #6d86a1 / #e6c3cd
  // =========================================================================
  if (station.templateId === 10) {
    const sofaMat = makeMat({ color: 0x6d86a1, roughness: 0.84 }, disposables);
    const cushionMat = makeMat({ color: 0xe6c3cd, roughness: 0.86 }, disposables);
    const woodMat = makeMat({ color: 0x9c7b5c, roughness: 0.58 }, disposables);

    // Sofa + Blush Cushions
    const sofa = new THREE.Group();
    const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.92), sofaMat));
    base.position.y = 0.24;
    sofa.add(base);
    const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.22), sofaMat));
    back.position.set(0, 0.62, -0.35);
    sofa.add(back);
    [-1.12, 1.12].forEach((ax) => {
      const arm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.92), sofaMat));
      arm.position.set(ax, 0.42, 0);
      sofa.add(arm);
    });
    [-0.65, 0.65].forEach((cx) => {
      const pillow = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), cushionMat));
      pillow.position.set(cx, 0.62, -0.18);
      pillow.rotation.z = cx < 0 ? 0.12 : -0.12;
      sofa.add(pillow);
    });
    sofa.position.set(0, 0, -1.7);
    root.add(sofa);

    // Two cozy lounge chairs in blush (#e6c3cd)
    [-2.05, 2.05].forEach((cx) => {
      const loungeChair = buildChair(0xe6c3cd, disposables);
      loungeChair.position.set(cx, 0, -0.35);
      loungeChair.rotation.y = cx < 0 ? Math.PI / 2.2 : -Math.PI / 2.2;
      root.add(loungeChair);
    });

    // Coffee table with water & snack tray
    const coffee = buildDesk(1.4, 0.72, 0.46, 0xd8c3a5, 0x465e78, disposables);
    coffee.position.set(0, 0, -0.3);
    root.add(coffee);

    // Water bottles & snack plate
    const waterMat = makeMat({ color: 0x38bdf8, roughness: 0.15, transparent: true, opacity: 0.75 }, disposables);
    [-0.25, 0.25].forEach((wx) => {
      const bottle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 12), waterMat));
      bottle.position.set(wx, 0.56, -0.3);
      root.add(bottle);
    });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.02, 16), makeMat({ color: 0xfdf8ec, roughness: 0.3 }, disposables));
    plate.position.set(0, 0.48, -0.3);
    root.add(plate);

    // Wall Clock on right wall
    const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24), makeMat({ color: 0x465e78, roughness: 0.4 }, disposables));
    clockRim.rotation.z = Math.PI / 2;
    clockRim.position.set(W / 2 - 0.11, 2.15, -0.8);
    root.add(clockRim);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.055, 24), makeMat({ color: 0xfbf0d4, roughness: 0.5 }, disposables));
    clockFace.rotation.z = Math.PI / 2;
    clockFace.position.set(W / 2 - 0.115, 2.15, -0.8);
    root.add(clockFace);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.018), makeMat({ color: 0x243242 }, disposables));
    hand.position.set(W / 2 - 0.145, 2.2, -0.8);
    root.add(hand);

    // Notice board on back wall
    const noticeTex = createScreenTexture(
      'notice',
      'RUANG ISTIRAHAT · STATION 5',
      'Tarik napas sejenak, minum air, dan siapkan fokus.',
      'Klik papan ini atau tombol di bawah untuk menuju Station 6.',
      undefined,
      maxAnisotropy,
    );
    disposables.push(noticeTex);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.3, 0.06), makeMat({ map: noticeTex, roughness: 0.5 }, disposables));
    board.position.set(0, 1.78, -D / 2 + 0.12);
    root.add(board);
    tagClickable(
      board,
      {
        id: 'rest-board',
        label: 'Papan Arahan Station Berikutnya',
        subtitle: 'Lihat progres & kembali ke lorong menuju Station 6',
        actionType: 'rest_board',
      },
      clickables,
    );

    // Potted plant accent
    const pot = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.34, 12), woodMat));
    pot.position.set(2.8, 0.17, -2.4);
    root.add(pot);
    const bush = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), makeMat({ color: 0x4d7c5f, roughness: 0.8 }, disposables)));
    bush.position.set(2.8, 0.62, -2.4);
    root.add(bush);

    colliders.push(
      { minX: -1.25, maxX: 1.25, minZ: -2.2, maxZ: -1.22 }, // Sofa
      { minX: -0.76, maxX: 0.76, minZ: -0.7, maxZ: 0.1 }, // Coffee table
      { minX: -2.35, maxX: -1.75, minZ: -0.68, maxZ: 0.02 }, // Left lounge chair
      { minX: 1.75, maxX: 2.35, minZ: -0.68, maxZ: 0.02 }, // Right lounge chair
    );

    return { root, clickables, doorPivot, doorHandlePivot, npcGroups, spinners, colliders, disposables };
  }

  // =========================================================================
  // COMMON EXAM COMPONENTS FOR TEMPLATES 1 - 9
  // =========================================================================

  // 1. Examiner Desk + Seated Penguji NPC (Corner right-front)
  const examinerDesk = buildDesk(1.35, 0.72, 0.76, 0xe2e8f0, 0x334155, disposables);
  examinerDesk.position.set(2.85, 0, 1.55);
  examinerDesk.rotation.y = -Math.PI / 2;
  root.add(examinerDesk);

  const examinerChair = buildChair(0x1e293b, disposables);
  examinerChair.position.set(3.38, 0, 1.55);
  examinerChair.rotation.y = -Math.PI / 2;
  root.add(examinerChair);

  const examinerNpc = buildNpcCharacter('penguji', true, disposables, {
    variantSeed: station.stationNumber,
  });
  examinerNpc.group.position.set(3.35, 0, 1.55);
  examinerNpc.group.rotation.y = -Math.PI / 2;
  root.add(examinerNpc.group);
  npcGroups.push({
    group: examinerNpc.group,
    mouth: examinerNpc.mouth,
    headGroup: examinerNpc.headGroup,
    upperBody: examinerNpc.upperBody,
    eyelids: examinerNpc.eyelids,
    baseY: 0,
    isPrimary: false,
  });

  tagClickable(
    examinerNpc.group,
    {
      id: 'examiner-npc',
      label: 'Penguji OSCE (Examiner)',
      subtitle: station.hasStagedAcc ? 'Klik untuk mengajukan ACC Worksheet 1' : 'Penguji mencatat rubrik 6 kompetensi UKAI',
      actionType: 'examiner',
    },
    clickables,
  );

  // 2. Handwash Sink + Hand Sanitizer (Left wall)
  const sink = buildSinkAndSanitizer(disposables);
  sink.position.set(-W / 2 + 0.36, 0, 1.5);
  sink.rotation.y = Math.PI / 2;
  root.add(sink);
  tagClickable(
    sink,
    {
      id: 'sink-handwash',
      label: 'Wastafel & Hand Sanitizer',
      subtitle: 'Klik untuk Cuci Tangan 6 Langkah (Sikap Profesional)',
      actionType: 'wash_hands',
    },
    clickables,
  );

  // 3. APD Rack (Left wall)
  const apdRack = buildApdRack(Boolean(station.requiresSterileApd), disposables);
  apdRack.position.set(-W / 2 + 0.36, 0, 0.1);
  apdRack.rotation.y = Math.PI / 2;
  root.add(apdRack);
  tagClickable(
    apdRack,
    {
      id: 'apd-rack',
      label: station.requiresSterileApd ? 'Rak APD Steril (Coverall & Sarung Tangan)' : 'Rak APD (Jas Lab, Masker, Sarung Tangan)',
      subtitle: 'Klik untuk mengenakan APD sesuai prosedur',
      actionType: 'apd',
    },
    clickables,
  );

  // 4. Reference Bookshelf (Left-back corner)
  const shelf = buildReferenceBookshelf(disposables);
  shelf.position.set(-W / 2 + 0.32, 0, -1.8);
  shelf.rotation.y = Math.PI / 2;
  root.add(shelf);
  tagClickable(
    shelf,
    {
      id: 'reference-books',
      label: 'Rak Buku Referensi Digital (Lampiran D)',
      subtitle: 'ISO, MIMS, DiPiro, Stockley, FI V, ICH Q1A, PMK 3/2015',
      actionType: 'reference',
    },
    clickables,
  );

  // 5. Main Participant Work Desk (Center) + Worksheet Clipboard & Calculator
  const deskColor = station.templateId === 8 || station.templateId === 2 ? 0xdbeafe : 0xffffff;
  const workDesk = buildDesk(2.4, 1.0, 0.78, deskColor, 0x334155, disposables);
  workDesk.position.set(0, 0, 0.35);
  root.add(workDesk);

  // Common furniture colliders for Templates 1 - 9
  colliders.push(
    { minX: -1.22, maxX: 1.22, minZ: -0.16, maxZ: 0.86 }, // Main work desk
    { minX: 2.42, maxX: 4.15, minZ: 0.82, maxZ: 2.28 }, // Examiner desk & chair
    { minX: -4.2, maxX: -3.52, minZ: 0.95, maxZ: 2.05 }, // Sink
    { minX: -4.2, maxX: -3.52, minZ: -0.45, maxZ: 0.65 }, // APD rack
    { minX: -4.2, maxX: -3.52, minZ: -2.45, maxZ: -1.15 }, // Reference shelf
  );

  const clipboard = buildClipboardAndCalculator(disposables);
  clipboard.position.set(0.72, 0.78, 0.56);
  root.add(clipboard);
  tagClickable(
    clipboard,
    {
      id: 'worksheet-clipboard',
      label: station.worksheetTitle,
      subtitle: 'Klik untuk membuka Worksheet Digital & Kalkulator',
      actionType: 'worksheet',
    },
    clickables,
  );

  // Wall Poster on left wall above sink
  const posterTex = createPosterTexture(
    '6 LANGKAH CUCI TANGAN',
    ['1. Telapak tangan', '2. Punggung tangan', '3. Sela-sela jari', '4. Buku-buku jari', '5. Ibu jari memutar', '6. Ujung kuku'],
    '#0f766e',
    maxAnisotropy,
  );
  disposables.push(posterTex);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), makeMat({ map: posterTex, roughness: 0.6 }, disposables));
  poster.rotation.y = Math.PI / 2;
  poster.position.set(-W / 2 + 0.1, 1.85, 1.5);
  root.add(poster);

  // =========================================================================
  // PLACE DYNAMIC DRUG MODELS ON WORK DESK / SHELF / TROLLEY
  // =========================================================================
  const tableDrugs = station.drugs;
  tableDrugs.forEach((drug, idx) => {
    const model = buildDrugModel(drug, maxAnisotropy, disposables);
    const spread = Math.min(0.42, 1.4 / Math.max(1, tableDrugs.length));
    const startX = -0.82 + idx * spread;
    model.position.set(startX, 0.78, 0.26 + (idx % 2) * 0.18);
    root.add(model);
    tagClickable(
      model,
      {
        id: `drug-${drug.id}`,
        label: drug.name,
        subtitle: `${drug.strength} · Batch ${drug.batch} · ED ${drug.ed}`,
        actionType: 'drug',
        drugId: drug.id,
      },
      clickables,
    );
  });

  // =========================================================================
  // TEMPLATE-SPECIFIC 3D ENVIRONMENT & EQUIPMENT (T1 - T9 Enriched)
  // =========================================================================
  if (station.templateId === 1) {
    // Template 1: Lab R&D & Studi Stabilitas — Climatic Chambers, Photostability, pH Meter, Hot Plate, Microscope, Formula Board
    const chambers = [
      { title: 'LONG TERM ZONA IVb', temp: '30.0 °C', rh: '75% RH', x: -2.15 },
      { title: 'ACCELERATED CHAMBER', temp: '40.0 °C', rh: '75% RH', x: -0.72 },
      { title: 'COLD STORAGE / KULKAS', temp: '5.0 °C', rh: '60% RH', x: 0.72 },
      { title: 'PHOTOSTABILITY / FREEZER', temp: '25.0 °C', rh: 'ICH Q1B', x: 2.15 },
    ];
    chambers.forEach((ch, idx) => {
      const unit = buildClimaticChamber(ch.title, ch.temp, ch.rh, maxAnisotropy, disposables);
      unit.position.set(ch.x, 0, -2.88);
      root.add(unit);
      tagClickable(
        unit,
        {
          id: `chamber-${idx}`,
          label: `Chamber: ${ch.title}`,
          subtitle: `Panel Display: ${ch.temp} / ${ch.rh} (Klik untuk log stabilitas)`,
          actionType: 'equipment',
          equipmentInfo: {
            title: `Unit Stabilitas — ${ch.title}`,
            detail: `Kondisi operasional terkalibrasi: ${ch.temp} dengan ${ch.rh}. Data logger aktif mencatat jadwal tarik sampel 0, 3, 6, 9, 12, 18, 24, 36 bulan sesuai pedoman ICH Q1A(R2) & CPOB.`,
          },
        },
        clickables,
      );
    });

    // Side R&D Formulation Bench on Right Wall (pH meter, hot plate stirrer, microscope, viscometer)
    const rdBench = buildDesk(2.0, 0.72, 0.8, 0xfdf7e9, 0x465e78, disposables);
    rdBench.rotation.y = -Math.PI / 2;
    rdBench.position.set(3.55, 0, -0.75);
    root.add(rdBench);

    const instMat = makeMat({ color: 0x465e78, roughness: 0.35, metalness: 0.45 }, disposables);
    const glassMat = makeMat({ color: 0xbae6fd, roughness: 0.12, transparent: true, opacity: 0.65 }, disposables);
    // Hot plate stirrer + beaker
    const hotPlate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.28), instMat));
    hotPlate.position.set(3.5, 0.84, -1.25);
    root.add(hotPlate);
    const beaker = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 14), glassMat);
    beaker.position.set(3.5, 0.95, -1.25);
    root.add(beaker);
    // Microscope silhouette
    const scopeBase = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.24), instMat));
    scopeBase.position.set(3.5, 0.82, -0.75);
    root.add(scopeBase);
    const scopeArm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.32, 10), instMat));
    scopeArm.position.set(3.55, 0.98, -0.75);
    scopeArm.rotation.z = 0.22;
    root.add(scopeArm);
    // pH Meter & Viscometer
    const phBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.18), makeMat({ color: 0x6d86a1, roughness: 0.4 }, disposables)));
    phBox.position.set(3.5, 0.86, -0.25);
    root.add(phBox);
    tagClickable(
      rdBench,
      {
        id: 'rd-formulation-bench',
        label: 'Meja Formulasi R&D (pH Meter, Hot Plate, Mikroskop, Viskometer)',
        subtitle: 'Alat preformulasi & evaluasi mutu fisik sediaan',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Alat Preformulasi & Evaluasi Mutu R&D',
          detail: 'Tersedia Neraca Analitik, pH Meter terkalibrasi, Viskometer Brookfield, Hot Plate Magnetic Stirrer, Homogenizer, Mortir & Stamper, serta Mikroskop untuk pemeriksaan kristal/emulsi.',
        },
      },
      clickables,
    );

    // Master Formula Wall Board on right wall
    const formulaTex = createPosterTexture(
      'PAPAN MASTER FORMULA R&D',
      ['Zona IVb: 30°C / 75% RH', 'Accelerated: 40°C / 75% RH', 'Tarik: 0,3,6,9,12,24,36 bln', 'Kemasan: Alu-Alu / HDPE'],
      '#465e78',
      maxAnisotropy,
    );
    disposables.push(formulaTex);
    const formulaBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), makeMat({ map: formulaTex, roughness: 0.55 }, disposables));
    formulaBoard.rotation.y = -Math.PI / 2;
    formulaBoard.position.set(W / 2 - 0.1, 1.85, -0.75);
    root.add(formulaBoard);
  } else if (station.templateId === 2) {
    // Template 2: Zona Produksi Sediaan Farmasi — LAF/BSC, Tablet Press & Mixer, WFI Tank, Autoclave, Pass Box, Air Shower
    const laf = buildLafCabinet(disposables);
    laf.position.set(0, 0, -2.65);
    root.add(laf);
    tagClickable(
      laf,
      {
        id: 'laf-cabinet',
        label: 'Laminar Air Flow (LAF/BSC) Kelas A',
        subtitle: 'Filter HEPA & Membran 0,22 µm · Teknik Aseptis Steril',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Laminar Air Flow (LAF/BSC) — Area Steril Kelas A',
          detail: 'Kecepatan aliran udara laminar 0,45 m/s terverifikasi. Dilengkapi filter membran 0,22 µm untuk sterilisasi filtrasi zat termolabil, serta filling & sealing ampul/vial aseptis.',
        },
      },
      clickables,
    );

    // Tablet Press / Granulator (Back-Left)
    const steelMat2 = makeMat({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.78 }, disposables);
    const accentSlate = makeMat({ color: 0x6d86a1, roughness: 0.4, metalness: 0.3 }, disposables);
    const tabletPress = new THREE.Group();
    const tpBase = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.78), steelMat2));
    tpBase.position.y = 0.575;
    tabletPress.add(tpBase);
    const tpHopper = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.08, 0.42, 14), steelMat2));
    tpHopper.position.set(0, 1.36, 0);
    tabletPress.add(tpHopper);
    const tpPanel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.04), accentSlate);
    tpPanel.position.set(0.22, 0.9, 0.4);
    tabletPress.add(tpPanel);
    tabletPress.position.set(-2.25, 0, -2.6);
    root.add(tabletPress);
    tagClickable(
      tabletPress,
      {
        id: 'tablet-press',
        label: 'Mesin Cetak Tablet, Mixer & Granulator + IPC',
        subtitle: 'Zona Produksi Padat · Hardness/Friability/Moisture Analyzer',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Mesin Produksi Padat & Alat In-Process Control (IPC)',
          detail: 'Unit Mixer, Granulator, Fluid Bed Dryer, dan Mesin Cetak Tablet Rotary. Pastikan Line Clearance terverifikasi dan uji IPC (kekerasan, kerapuhan, waktu hancur, LOD) dicatat di Batch Record.',
        },
      },
      clickables,
    );

    // WFI Stainless Tank & Autoclave (Back-Right)
    const wfiTank = new THREE.Group();
    const tankCyl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.45, 18), steelMat2));
    tankCyl.position.y = 0.92;
    wfiTank.add(tankCyl);
    const tankCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steelMat2);
    tankCap.position.y = 1.64;
    wfiTank.add(tankCap);
    wfiTank.position.set(2.15, 0, -2.6);
    root.add(wfiTank);
    tagClickable(
      wfiTank,
      {
        id: 'wfi-autoclave',
        label: 'Tangki WFI, Autoklaf & Oven Depirogenasi',
        subtitle: 'Sistem air steril & sterilisasi akhir CPOB',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Tangki Water for Injection (WFI) & Autoklaf Sterilisasi',
          detail: 'Sirkulasi WFI bersuhu >70°C untuk mencegah pertumbuhan mikroba. Autoklaf tervalidasi 121°C selama 15 menit (F0 >= 12) dan oven depirogenasi 250°C untuk vial kaca steril.',
        },
      },
      clickables,
    );

    // Pass box & Air Shower partition on right wall
    const passBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.72), steelMat2));
    passBox.position.set(W / 2 - 0.25, 1.3, -1.6);
    root.add(passBox);

    const airShowerGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 2.25, 1.1),
      makeMat({ color: 0xbae6fd, roughness: 0.12, transparent: true, opacity: 0.35 }, disposables),
    );
    airShowerGlass.position.set(3.2, 1.125, -0.55);
    root.add(airShowerGlass);
  } else if (station.templateId === 3) {
    // Template 3: Lab QC/QA — HPLC, UV-Vis, Dissolution 6-vessel, LOD Oven, Fume Hood (Lemari Asam), Eyewash, Retain Rack
    const bench = buildDesk(5.4, 0.96, 0.82, 0x3b4d63, 0x243242, disposables);
    bench.position.set(0, 0, -2.75);
    root.add(bench);

    const hplc = buildHplcSystem(station, maxAnisotropy, disposables);
    hplc.position.set(-1.55, 0.82, -2.75);
    root.add(hplc);
    tagClickable(
      hplc,
      {
        id: 'hplc-uv-unit',
        label: station.labData?.type === 'uv_vis' ? 'Spektrofotometer UV-Vis & Kurva' : 'Instrumen HPLC (C18 UV/PDA) & Kromatogram',
        subtitle: 'Klik untuk membuka data hasil analisis QC & OOS',
        actionType: 'worksheet',
      },
      clickables,
    );

    const disso = buildDissolutionTester(spinners, disposables);
    disso.position.set(0.55, 0.82, -2.75);
    root.add(disso);
    tagClickable(
      disso,
      {
        id: 'dissolution-tester',
        label: 'Dissolution Tester (6 Vessel Basket & Paddle)',
        subtitle: 'Klik untuk membaca % terlarut & kriteria keberterimaan Q',
        actionType: 'worksheet',
      },
      clickables,
    );

    // LOD Drying Oven & Desiccator on right bench
    const oven = new THREE.Group();
    const oBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.7, 0.62), makeMat({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.45 }, disposables)));
    oBody.position.y = 0.35;
    oven.add(oBody);
    const oDisplay = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.1),
      makeMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.7 }, disposables),
    );
    oDisplay.position.set(0, 0.56, 0.315);
    oven.add(oDisplay);
    oven.position.set(2.0, 0.82, -2.75);
    root.add(oven);
    tagClickable(
      oven,
      {
        id: 'lod-oven',
        label: 'Oven Pengering LOD (105°C), Desikator & Inkubator',
        subtitle: 'Klik untuk melihat data bobot awal, akhir & susut pengeringan',
        actionType: 'worksheet',
      },
      clickables,
    );

    // Fume Hood (Lemari Asam) & Eyewash Station on Right Wall
    const fumeHood = buildLafCabinet(disposables);
    fumeHood.scale.set(0.75, 0.96, 0.82);
    fumeHood.rotation.y = -Math.PI / 2;
    fumeHood.position.set(W / 2 - 0.45, 0, -0.85);
    root.add(fumeHood);
    tagClickable(
      fumeHood,
      {
        id: 'fume-hood',
        label: 'Lemari Asam (Fume Hood), Eyewash & Sampel Retain',
        subtitle: 'Preparasi fase gerak, baku pembanding & keselamatan lab QC',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Lemari Asam & Ruang Sampel Retain QC/QA',
          detail: 'Digunakan untuk preparasi pelarut organik/fase gerak HPLC, KLT UV 254/366 nm, dan penyimpanan sampel retain batch. Dilengkapi Eyewash darurat dan form investigasi OOS.',
        },
      },
      clickables,
    );
  } else if (station.templateId === 4) {
    // Template 4: Distribusi 1 — SIM RS Computer, Barcode Scanner, Pallet Rack FIFO/FEFO, Quarantine, Cold Room & Cold Box
    const comp = new THREE.Group();
    const monitor = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.05), makeMat({ color: 0x243242, roughness: 0.4 }, disposables)));
    monitor.position.set(0, 0.38, 0);
    comp.add(monitor);
    const scrTex = createScreenTexture(
      'simrs',
      'SIM RS · PENGADAAN & RKO/ROP',
      station.title,
      'Data Konsumsi 12 Bln & Kualifikasi PBF',
      station.labData,
      maxAnisotropy,
    );
    disposables.push(scrTex);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.46), makeMat({ map: scrTex, emissive: 0x0f172a, emissiveIntensity: 0.25 }, disposables));
    scr.position.set(0, 0.38, 0.03);
    comp.add(scr);
    // Barcode scanner beside PC
    const scanner = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.12), makeMat({ color: 0x465e78, roughness: 0.4 }, disposables)));
    scanner.position.set(0.55, 0.08, 0.12);
    comp.add(scanner);
    comp.position.set(0.15, 0.78, -0.02);
    root.add(comp);
    tagClickable(
      comp,
      {
        id: 'simrs-pc',
        label: 'Komputer SIM RS & Barcode Scanner (RKO/ROP/EOQ)',
        subtitle: 'Klik untuk membuka data konsumsi, ABC-VEN & kualifikasi PBF',
        actionType: 'worksheet',
      },
      clickables,
    );

    // Warehouse FIFO/FEFO pallet racks along back wall
    const rack = buildPharmacyShelfUnit('RAK GUDANG PALET FEFO/FIFO', 0x465e78, disposables);
    rack.position.set(-1.35, 0, -2.9);
    root.add(rack);
    const rack2 = buildPharmacyShelfUnit('AREA KARANTINA PENERIMAAN', 0xc97a53, disposables);
    rack2.position.set(1.25, 0, -2.9);
    root.add(rack2);

    // Cold Box + Cold Room Door on right wall
    const coldBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.48), makeMat({ color: 0x6d86a1, roughness: 0.35 }, disposables)));
    coldBox.position.set(2.75, 0.26, -2.5);
    root.add(coldBox);
    const coldRoomDoor = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 1.15), makeMat({ color: 0xdbeafe, roughness: 0.28, metalness: 0.55 }, disposables)));
    coldRoomDoor.position.set(W / 2 - 0.14, 1.1, -0.9);
    root.add(coldRoomDoor);
    tagClickable(
      coldBox,
      {
        id: 'cold-box',
        label: 'Cold Box & Cold Room Penerimaan (2–8°C)',
        subtitle: 'Data logger rantai dingin CDOB aktif',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Cold Box & Cold Room Rantai Dingin (CDOB)',
          detail: 'Suhu terukur data logger: 4,2°C (Memenuhi rentang 2–8°C). Cocokkan Surat Pesanan (Reguler/Prekursor/OOT/Psikotropika/Narkotika), Faktur, nomor batch, dan tanggal ED sebelum penerimaan.',
        },
      },
      clickables,
    );
  } else if (station.templateId === 5) {
    // Template 5: Distribusi 2 — 5 Warna Tong Limbah + Safety Box, Lemari Narkotika Double-Lock, Spill Kit Sitotoksik, Saksi Dinkes
    const wasteColors: WasteColor[] = ['kuning', 'cokelat', 'ungu', 'merah', 'hitam', 'safety_box'];
    wasteColors.forEach((wc, idx) => {
      const bin = buildWasteBin(wc, maxAnisotropy, disposables);
      bin.position.set(-2.25 + idx * 0.88, 0, -2.75);
      root.add(bin);
      tagClickable(
        bin,
        {
          id: `waste-bin-${wc}`,
          label: `Tong Limbah: ${wc.replace('_', ' ').toUpperCase()}`,
          subtitle: 'Klik untuk membuka klasifikasi limbah / pemusnahan B3',
          actionType: 'waste_bin',
          wasteColor: wc,
        },
        clickables,
      );
    });

    // Double-Lock Narcotics & Psychotropics Cabinet + Cytotoxic Spill Kit on right wall
    const narcCab = new THREE.Group();
    const cabBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.75, 1.1), makeMat({ color: 0x465e78, roughness: 0.42, metalness: 0.35 }, disposables)));
    cabBody.position.y = 0.875;
    narcCab.add(cabBody);
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.16), makeMat({ color: 0xe6c3cd, roughness: 0.35 }, disposables));
    lockPlate.position.set(-0.29, 1.05, 0);
    narcCab.add(lockPlate);
    const spillKit = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.44), makeMat({ color: 0x7e22ce, roughness: 0.4 }, disposables)));
    spillKit.position.set(0, 1.87, 0);
    narcCab.add(spillKit);
    narcCab.position.set(W / 2 - 0.38, 0, -0.75);
    root.add(narcCab);
    tagClickable(
      narcCab,
      {
        id: 'narcotics-cabinet',
        label: 'Lemari Narkotika-Psikotropika (Double-Lock) & Spill Kit Sitotoksik',
        subtitle: 'Penyimpanan kunci ganda & peralatan keselamatan sitostatika',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Lemari Narkotika Double-Lock & Spill Kit Sitotoksik',
          detail: 'Lemari khusus berpintu ganda dengan 2 kunci berbeda (dipegang Apoteker Penanggung Jawab & asisten berwenang) sesuai PMK 3/2015. Dilengkapi Spill Kit ungu untuk tumpahan sitotoksik.',
        },
      },
      clickables,
    );

    // Witness NPC (Petugas Dinkes / BPOM Saksi)
    const witness = buildNpcCharacter('saksi_dinkes', false, disposables, {
      gender: 'male',
      name: 'Petugas Dinkes',
    });
    witness.group.position.set(2.35, 0, -1.35);
    witness.group.rotation.y = -0.6;
    root.add(witness.group);
    npcGroups.push({
      group: witness.group,
      mouth: witness.mouth,
      headGroup: witness.headGroup,
      upperBody: witness.upperBody,
      eyelids: witness.eyelids,
      baseY: 0,
      isPrimary: false,
    });
    tagClickable(
      witness.group,
      {
        id: 'witness-npc',
        label: 'Saksi Pemusnahan (Dinkes / Balai POM)',
        subtitle: 'Saksi penandatanganan Berita Acara Pemusnahan',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Saksi Resmi Pemusnahan Obat',
          detail: 'Sesuai PMK 3 Tahun 2015: Pemusnahan Narkotika/Psikotropika wajib disaksikan petugas Dinas Kesehatan Kab/Kota dan/atau Balai POM. Untuk obat keras/bebas non-narkotika di apotek disaksikan tenaga kefarmasian berizin.',
        },
      },
      clickables,
    );
  } else if (station.templateId === 6) {
    // Template 6: Pelayanan 1 Swamedikasi — 4 Kelompok Rak Obat, Etalase Kaca, Kulkas Obat, Alkes, NPC Pasien
    const shelves = [
      { title: 'OBAT BEBAS (LINGKARAN HIJAU)', color: 0x16a34a, x: -2.4 },
      { title: 'BEBAS TERBATAS (BIRU)', color: 0x2563eb, x: -0.8 },
      { title: 'OBAT WAJIB APOTEK (OWA)', color: 0x465e78, x: 0.8 },
      { title: 'OBAT KERAS LOGO K (PENGECOH)', color: 0xdc2626, x: 2.4 },
    ];
    shelves.forEach((s, idx) => {
      const unit = buildPharmacyShelfUnit(s.title, s.color, disposables);
      unit.scale.set(0.92, 1, 0.92);
      unit.position.set(s.x, 0, -3.0);
      root.add(unit);
      tagClickable(
        unit,
        {
          id: `pharmacy-shelf-${idx}`,
          label: s.title,
          subtitle: 'Inspeksi golongan obat di rak swamedikasi',
          actionType: 'equipment',
          equipmentInfo: {
            title: s.title,
            detail:
              idx === 3
                ? 'PERINGATAN REGULASI: Rak ini berisi Obat Keras berlogo huruf K dalam lingkaran merah (misal Amoksisilin, Misoprostol) yang DILARANG diserahkan untuk swamedikasi tanpa resep dokter!'
                : 'Pastikan keamanan obat terhadap kondisi khusus pasien (hamil/menyusui/anak/interaksi) sebelum merekomendasikan.',
          },
        },
        clickables,
      );
    });

    // Pharmacy Fridge & Alkes Display on Right Wall
    const fridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.65, 0.64), makeMat({ color: 0xfdf8ec, roughness: 0.35 }, disposables)));
    fridge.position.set(W / 2 - 0.42, 0.825, -1.1);
    root.add(fridge);
    const alkesTray = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.3), makeMat({ color: 0xe6c3cd, roughness: 0.45 }, disposables)));
    alkesTray.position.set(-0.98, 0.82, 0.52);
    root.add(alkesTray);
    tagClickable(
      alkesTray,
      {
        id: 'alkes-tray',
        label: 'Alkes Swamedikasi (Tensimeter, Termometer, Glukometer, Oximeter)',
        subtitle: 'Cek tanda vital & kadar glukosa pasien',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Perangkat Alat Kesehatan Apotek',
          detail: 'Tersedia Tensimeter Digital, Termometer Inframerah, Glukometer, dan Pulse Oximeter untuk membantu asesmen swamedikasi pasien sebelum pemilihan terapi.',
        },
      },
      clickables,
    );

    if (station.npc) {
      const patient = buildNpcCharacter(station.npc.role, false, disposables, {
        gender: resolveNpcGender(station.npc),
        name: station.npc.name,
      });
      patient.group.position.set(0, 0, -0.75);
      root.add(patient.group);
      npcGroups.push({
        group: patient.group,
        mouth: patient.mouth,
        headGroup: patient.headGroup,
        upperBody: patient.upperBody,
        eyelids: patient.eyelids,
        baseY: 0,
        isPrimary: true,
      });
      tagClickable(
        patient.group,
        {
          id: 'primary-npc',
          label: `${station.npc.name} (${station.npc.roleLabel})`,
          subtitle: 'Klik untuk wawancara via Mikrofon / Dialog Bercabang',
          actionType: 'npc',
        },
        clickables,
      );
    }
  } else if (station.templateId === 7) {
    // Template 7: Bangsal Rawat Inap RS — 2 Bed Pasien + Tirai, Bedside Monitor, NGT, Syringe Pump, Tabung O2, Troli Visite, Dokter DPJP
    const bed = buildHospitalBedAndMonitor(station, maxAnisotropy, disposables);
    bed.position.set(-1.35, 0, -2.05);
    root.add(bed);
    tagClickable(
      bed,
      {
        id: 'hospital-bed',
        label: 'Bed Pasien 1, Selang NGT, Pompa Infus & Bedside Monitor',
        subtitle: 'Klik untuk melihat rekam medis CPPT, MAR & Hasil Lab',
        actionType: 'worksheet',
      },
      clickables,
    );

    // Privacy Curtain & Oxygen Cylinder
    const curtain = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 2.25, 2.2),
      makeMat({ color: 0xe6c3cd, roughness: 0.88, transparent: true, opacity: 0.72 }, disposables),
    );
    curtain.position.set(0.15, 1.55, -2.15);
    root.add(curtain);

    const o2Tank = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.28, 14), makeMat({ color: 0x15803d, roughness: 0.35, metalness: 0.45 }, disposables)));
    o2Tank.position.set(-2.55, 0.64, -2.9);
    root.add(o2Tank);

    // Nurse Station / Visite Trolley on right side
    const visiteTrolley = buildDesk(0.95, 0.56, 0.9, 0xfdf7e9, 0x6d86a1, disposables);
    visiteTrolley.position.set(2.8, 0, -1.65);
    root.add(visiteTrolley);
    tagClickable(
      visiteTrolley,
      {
        id: 'visite-trolley',
        label: 'Troli Visite Farmasi Klinis & Pompa Infus',
        subtitle: 'Rekam medis CPPT, MAR, catatan lab & kalkulasi DRP',
        actionType: 'worksheet',
      },
      clickables,
    );

    if (station.npc) {
      const doctor = buildNpcCharacter(station.npc.role, false, disposables, {
        gender: resolveNpcGender(station.npc),
        name: station.npc.name,
      });
      doctor.group.position.set(1.25, 0, -1.25);
      doctor.group.rotation.y = -0.35;
      root.add(doctor.group);
      npcGroups.push({
        group: doctor.group,
        mouth: doctor.mouth,
        headGroup: doctor.headGroup,
        upperBody: doctor.upperBody,
        eyelids: doctor.eyelids,
        baseY: 0,
        isPrimary: true,
      });
      tagClickable(
        doctor.group,
        {
          id: 'primary-npc',
          label: `${station.npc.name} (${station.npc.roleLabel})`,
          subtitle: 'Klik untuk diskusi SBAR & rekomendasi DRP via Mikrofon',
          actionType: 'npc',
        },
        clickables,
      );
    }
  } else if (station.templateId === 8) {
    // Template 8: Ruang Compounding Steril & Non-Steril — Mortir/Timbangan, Pengisi Kapsul, Gelas Ukur, LAF/BSC, Pass Box, Sharp Container
    const mortarScale = buildMortarAndScale(disposables);
    mortarScale.position.set(-0.05, 0.78, 0.15);
    root.add(mortarScale);
    tagClickable(
      mortarScale,
      {
        id: 'mortar-scale',
        label: 'Zona Non-Steril: Timbangan Analitik, Mortir & Pengisi Kapsul',
        subtitle: 'Klik untuk prosedur peracikan & perhitungan compounding',
        actionType: 'worksheet',
      },
      clickables,
    );

    // Graduated cylinder & manual capsule filler on work desk
    const glassCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.22, 12),
      makeMat({ color: 0xbae6fd, roughness: 0.12, transparent: true, opacity: 0.7 }, disposables),
    );
    glassCyl.position.set(-0.98, 0.89, 0.45);
    root.add(glassCyl);

    const laf = buildLafCabinet(disposables);
    laf.position.set(0, 0, -2.7);
    root.add(laf);
    tagClickable(
      laf,
      {
        id: 'laf-compounding',
        label: 'Zona Steril LAF / BSC (IV Admixture)',
        subtitle: 'Untuk rekonstitusi sediaan steril (misal Meropenem)',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Zona Compounding Steril (LAF/BSC)',
          detail: 'Gunakan APD steril berurutan, usap vial dengan alkohol swab 70%, dan lakukan rekonstitusi secara aseptis. Berikan label pasien, konsentrasi akhir, dan BUD.',
        },
      },
      clickables,
    );

    // Sharp container & Pass box
    const sharpBox = buildWasteBin('safety_box', maxAnisotropy, disposables);
    sharpBox.position.set(1.65, 0, -2.55);
    root.add(sharpBox);
    const passBox8 = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.72), makeMat({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.7 }, disposables)));
    passBox8.position.set(W / 2 - 0.25, 1.3, -1.55);
    root.add(passBox8);
  } else if (station.templateId === 9) {
    // Template 9: Ruang Konseling Apotek/RS — Meja Konseling, 3 Kursi, Display Alat Peraga, Rak Dokumen KIE/MESO, NPC Pasien
    const patientChair = buildChair(0x6d86a1, disposables);
    patientChair.position.set(0, 0, -0.68);
    root.add(patientChair);

    const companionChair = buildChair(0xe6c3cd, disposables);
    companionChair.position.set(-0.85, 0, -0.78);
    companionChair.rotation.y = 0.22;
    root.add(companionChair);

    // Display Tray of Counseling Demo Devices (Inhaler MDI/DPI, Spacer, Insulin Pen, Pill Organizer)
    const demoStand = buildDesk(1.1, 0.5, 0.76, 0xfdf7e9, 0x465e78, disposables);
    demoStand.position.set(2.35, 0, -2.55);
    root.add(demoStand);
    const spacerTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14),
      makeMat({ color: 0xbae6fd, roughness: 0.15, transparent: true, opacity: 0.75 }, disposables),
    );
    spacerTube.rotation.z = Math.PI / 2;
    spacerTube.position.set(2.15, 0.82, -2.55);
    root.add(spacerTube);
    const pillOrg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.12), makeMat({ color: 0xe6c3cd, roughness: 0.45 }, disposables));
    pillOrg.position.set(2.55, 0.79, -2.55);
    root.add(pillOrg);
    tagClickable(
      demoStand,
      {
        id: 'counseling-demo-tray',
        label: 'Display Alat Peraga KIE (Inhaler MDI/DPI, Spacer, Insulin Pen, Pill Organizer)',
        subtitle: 'Alat peraga edukasi teknik penggunaan obat khusus',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Display Alat Peraga Konseling & KIE',
          detail: 'Tersedia dummy Inhaler MDI & DPI, Spacer, Insulin Pen, Glukometer, dan Pill Organizer mingguan untuk demonstrasi langsung ke pasien serta verifikasi teach-back.',
        },
      },
      clickables,
    );

    if (station.npc) {
      const patient = buildNpcCharacter(station.npc.role, true, disposables, {
        gender: resolveNpcGender(station.npc),
        name: station.npc.name,
      });
      patient.group.position.set(0, 0, -0.66);
      root.add(patient.group);
      npcGroups.push({
        group: patient.group,
        mouth: patient.mouth,
        headGroup: patient.headGroup,
        upperBody: patient.upperBody,
        eyelids: patient.eyelids,
        baseY: 0,
        isPrimary: true,
      });
      tagClickable(
        patient.group,
        {
          id: 'primary-npc',
          label: `${station.npc.name} (${station.npc.roleLabel})`,
          subtitle: 'Klik untuk Konseling / KIE / MESO via Mikrofon & Dialog',
          actionType: 'npc',
        },
        clickables,
      );
    }

    const eduPosterTex = createPosterTexture(
      'KONSELING, KIE & MESO',
      ['1. Cek Identitas Pasien', '2. Three Prime Questions', '3. Gali Alergi & Obat Lain', '4. Demo Alat Peraga', '5. Verifikasi Teach-Back'],
      '#465e78',
      maxAnisotropy,
    );
    disposables.push(eduPosterTex);
    const eduPoster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.45), makeMat({ map: eduPosterTex, roughness: 0.6 }, disposables));
    eduPoster.position.set(-2.1, 1.75, -D / 2 + 0.1);
    root.add(eduPoster);
  }

  // Template-specific back-wall equipment & NPC colliders
  if (station.templateId === 1) {
    colliders.push(
      { minX: -2.85, maxX: 2.85, minZ: -3.7, maxZ: -2.35 },
      { minX: 3.05, maxX: 4.15, minZ: -1.85, maxZ: 0.35 },
    );
  } else if (station.templateId === 2) {
    colliders.push(
      { minX: -2.9, maxX: 2.8, minZ: -3.7, maxZ: -2.05 },
      { minX: 3.05, maxX: 4.15, minZ: -1.9, maxZ: 0.1 },
    );
  } else if (station.templateId === 8) {
    colliders.push({ minX: -1.12, maxX: 2.05, minZ: -3.7, maxZ: -2.05 });
  } else if (station.templateId === 3) {
    colliders.push(
      { minX: -2.78, maxX: 2.78, minZ: -3.7, maxZ: -2.2 },
      { minX: 3.1, maxX: 4.15, minZ: -1.75, maxZ: 0.05 },
    );
  } else if (station.templateId === 4) {
    colliders.push({ minX: -2.45, maxX: 3.25, minZ: -3.7, maxZ: -2.25 });
  } else if (station.templateId === 5) {
    colliders.push(
      { minX: -2.65, maxX: 2.65, minZ: -3.7, maxZ: -2.35 },
      { minX: 2.05, maxX: 2.75, minZ: -1.7, maxZ: -1.0 },
      { minX: 3.25, maxX: 4.15, minZ: -1.45, maxZ: -0.05 },
    );
  } else if (station.templateId === 6) {
    colliders.push(
      { minX: -3.25, maxX: 3.25, minZ: -3.7, maxZ: -2.5 },
      { minX: -0.34, maxX: 0.34, minZ: -1.08, maxZ: -0.42 },
      { minX: 3.35, maxX: 4.15, minZ: -1.55, maxZ: -0.65 },
    );
  } else if (station.templateId === 7) {
    colliders.push(
      { minX: -2.8, maxX: -0.28, minZ: -3.15, maxZ: -0.95 },
      { minX: 0.92, maxX: 1.58, minZ: -1.58, maxZ: -0.92 },
      { minX: 2.25, maxX: 3.35, minZ: -2.05, maxZ: -1.25 },
    );
  } else if (station.templateId === 9) {
    colliders.push(
      { minX: -1.2, maxX: 0.42, minZ: -1.12, maxZ: -0.28 },
      { minX: 1.75, maxX: 2.95, minZ: -2.95, maxZ: -2.2 },
    );
  }

  return { root, clickables, doorPivot, doorHandlePivot, npcGroups, spinners, colliders, disposables };
}
