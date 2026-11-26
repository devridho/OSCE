import * as THREE from 'three';
import { DrugPropConfig, NpcRole, StationConfig, WasteColor } from '../types/osce';
import {
  createDoorPaperTexture,
  createDynamicDrugLabelTexture,
  createFloorTexture,
  createPosterTexture,
  createScreenTexture,
  createStationPlaqueTexture,
  createWasteBinTexture,
} from './textures';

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
    | 'rest_board';
  drugId?: string;
  equipmentInfo?: { title: string; detail: string };
  wasteColor?: WasteColor;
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
  npcGroups: Array<{ group: THREE.Group; mouth?: THREE.Mesh; baseY: number; isPrimary: boolean }>;
  spinners: THREE.Object3D[];
  colliders: ColliderBox[];
  disposables: Array<{ dispose: () => void }>;
}

function tagClickable(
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

// =========================================================================
// 1. MULTI-PART COMPOSITE NPC BUILDER (Lampiran E)
// =========================================================================
function buildNpcCharacter(
  role: NpcRole,
  seated: boolean,
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; mouth: THREE.Mesh } {
  const group = new THREE.Group();

  const attireColors: Record<NpcRole, { coat: number; inner: number; pants: number; skin: number; hair: number }> = {
    penguji: { coat: 0x1e293b, inner: 0xf8fafc, pants: 0x0f172a, skin: 0xe6b89c, hair: 0x1f2937 },
    dokter_dpjp: { coat: 0xf8fafc, inner: 0x0284c7, pants: 0x334155, skin: 0xe2b49a, hair: 0x1e293b },
    pasien_dewasa: { coat: 0x3b82f6, inner: 0xe0f2fe, pants: 0x334155, skin: 0xe0ac8b, hair: 0x1f2937 },
    pasien_hamil: { coat: 0xec4899, inner: 0xfce7f3, pants: 0x475569, skin: 0xe8bc9e, hair: 0x7c2d12 },
    pasien_lansia: { coat: 0x64748b, inner: 0xf1f5f9, pants: 0x334155, skin: 0xdcb093, hair: 0xd1d5db },
    pasien_kemo: { coat: 0x8b5cf6, inner: 0xf5f3ff, pants: 0x334155, skin: 0xe9c4ab, hair: 0x94a3b8 },
    saksi_dinkes: { coat: 0x0f766e, inner: 0xf0fdfa, pants: 0x1e293b, skin: 0xdba989, hair: 0x111827 },
  };
  const pal = attireColors[role];

  const skinMat = makeMat({ color: pal.skin, roughness: 0.65, metalness: 0.02 }, disposables);
  const coatMat = makeMat({ color: pal.coat, roughness: 0.78, metalness: 0.04 }, disposables);
  const innerMat = makeMat({ color: pal.inner, roughness: 0.75 }, disposables);
  const pantsMat = makeMat({ color: pal.pants, roughness: 0.85 }, disposables);
  const hairMat = makeMat({ color: pal.hair, roughness: 0.8 }, disposables);
  const eyeMat = makeMat({ color: 0x0f172a, roughness: 0.3 }, disposables);
  const mouthMat = makeMat({ color: 0x991b1b, roughness: 0.5 }, disposables);

  const legH = seated ? 0.45 : 0.78;
  const hipY = seated ? 0.52 : 0.82;

  // Legs (2 parts)
  const legGeo = new THREE.CylinderGeometry(0.08, 0.07, legH, 10);
  disposables.push(legGeo);
  [-0.11, 0.11].forEach((lx) => {
    const leg = addShadow(new THREE.Mesh(legGeo, pantsMat));
    leg.position.set(lx, legH / 2, seated ? 0.14 : 0);
    if (seated) leg.rotation.x = 0.25;
    group.add(leg);
  });

  // Torso (primary body)
  const torsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  disposables.push(torsoGeo);
  const torso = addShadow(new THREE.Mesh(torsoGeo, coatMat));
  torso.position.set(0, hipY + 0.28, 0);
  group.add(torso);

  // Inner shirt lapel accent
  const lapelGeo = new THREE.BoxGeometry(0.14, 0.44, 0.25);
  disposables.push(lapelGeo);
  const lapel = new THREE.Mesh(lapelGeo, innerMat);
  lapel.position.set(0, hipY + 0.3, 0.01);
  group.add(lapel);

  // Pregnant belly silhouette if pasien_hamil
  if (role === 'pasien_hamil') {
    const bellyGeo = new THREE.SphereGeometry(0.18, 12, 12);
    disposables.push(bellyGeo);
    const belly = addShadow(new THREE.Mesh(bellyGeo, coatMat));
    belly.position.set(0, hipY + 0.16, 0.11);
    group.add(belly);
  }

  // Stethoscope accent for dokter_dpjp
  if (role === 'dokter_dpjp') {
    const stethMat = makeMat({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }, disposables);
    const stethGeo = new THREE.TorusGeometry(0.13, 0.016, 8, 18, Math.PI * 1.1);
    disposables.push(stethGeo);
    const steth = new THREE.Mesh(stethGeo, stethMat);
    steth.position.set(0, hipY + 0.46, 0.11);
    steth.rotation.z = Math.PI;
    group.add(steth);
  }

  // Arms (2 parts)
  const armGeo = new THREE.CylinderGeometry(0.06, 0.052, 0.5, 10);
  disposables.push(armGeo);
  [-0.27, 0.27].forEach((ax) => {
    const arm = addShadow(new THREE.Mesh(armGeo, coatMat));
    arm.position.set(ax, hipY + 0.28, seated ? 0.08 : 0);
    arm.rotation.z = ax < 0 ? 0.12 : -0.12;
    if (seated) arm.rotation.x = -0.55;
    group.add(arm);
  });

  // Neck + Head
  const neckGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10);
  const headGeo = new THREE.SphereGeometry(0.16, 16, 16);
  const hairGeo = new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
  disposables.push(neckGeo, headGeo, hairGeo);

  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, hipY + 0.6, 0);
  group.add(neck);

  const head = addShadow(new THREE.Mesh(headGeo, skinMat));
  head.position.set(0, hipY + 0.76, 0);
  group.add(head);

  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, hipY + 0.78, -0.01);
  group.add(hair);

  // Eyes + Animated Lip-Sync Mouth
  const eyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const mouthGeo = new THREE.BoxGeometry(0.068, 0.018, 0.02);
  disposables.push(eyeGeo, mouthGeo);
  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, hipY + 0.78, 0.145);
    group.add(eye);
  });
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, hipY + 0.7, 0.15);
  group.add(mouth);

  return { group, mouth };
}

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
// 3. COMMON FURNITURE & PROPS (Section 4 of Brief)
// =========================================================================
function buildDesk(
  width: number,
  depth: number,
  height: number,
  topColor: number,
  legColor: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const topMat = makeMat({ color: topColor, roughness: 0.42, metalness: 0.08 }, disposables);
  const legMat = makeMat({ color: legColor, roughness: 0.35, metalness: 0.65 }, disposables);

  const topGeo = new THREE.BoxGeometry(width, 0.06, depth);
  const legGeo = new THREE.BoxGeometry(0.06, height - 0.06, 0.06);
  const modestyGeo = new THREE.BoxGeometry(width - 0.16, height * 0.48, 0.03);
  disposables.push(topGeo, legGeo, modestyGeo);

  const top = addShadow(new THREE.Mesh(topGeo, topMat));
  top.position.y = height - 0.03;
  g.add(top);

  const offsets = [
    [-width / 2 + 0.08, -depth / 2 + 0.08],
    [width / 2 - 0.08, -depth / 2 + 0.08],
    [-width / 2 + 0.08, depth / 2 - 0.08],
    [width / 2 - 0.08, depth / 2 - 0.08],
  ];
  offsets.forEach(([ox, oz]) => {
    const leg = addShadow(new THREE.Mesh(legGeo, legMat));
    leg.position.set(ox, (height - 0.06) / 2, oz);
    g.add(leg);
  });

  const panel = addShadow(new THREE.Mesh(modestyGeo, topMat));
  panel.position.set(0, height * 0.56, -depth / 2 + 0.1);
  g.add(panel);

  return g;
}

function buildChair(color: number, disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const seatMat = makeMat({ color, roughness: 0.72 }, disposables);
  const frameMat = makeMat({ color: 0x334155, roughness: 0.3, metalness: 0.7 }, disposables);

  const seatGeo = new THREE.BoxGeometry(0.46, 0.06, 0.46);
  const backGeo = new THREE.BoxGeometry(0.46, 0.44, 0.05);
  const legGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.45, 8);
  disposables.push(seatGeo, backGeo, legGeo);

  const seat = addShadow(new THREE.Mesh(seatGeo, seatMat));
  seat.position.y = 0.45;
  g.add(seat);

  const back = addShadow(new THREE.Mesh(backGeo, seatMat));
  back.position.set(0, 0.7, -0.2);
  g.add(back);

  [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, 0.225, lz);
    g.add(leg);
  });
  return g;
}

function buildSinkAndSanitizer(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const cabMat = makeMat({ color: 0xf1f5f9, roughness: 0.55 }, disposables);
  const steelMat = makeMat({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.85 }, disposables);
  const blueGelMat = makeMat({ color: 0x06b6d4, roughness: 0.25, metalness: 0.1 }, disposables);

  const cabGeo = new THREE.BoxGeometry(0.82, 0.84, 0.54);
  const basinGeo = new THREE.BoxGeometry(0.58, 0.06, 0.38);
  const faucetGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10);
  const nozzleGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10);
  const pumpGeo = new THREE.CylinderGeometry(0.04, 0.042, 0.16, 12);
  disposables.push(cabGeo, basinGeo, faucetGeo, nozzleGeo, pumpGeo);

  const cab = addShadow(new THREE.Mesh(cabGeo, cabMat));
  cab.position.y = 0.42;
  g.add(cab);

  const basin = new THREE.Mesh(basinGeo, steelMat);
  basin.position.set(-0.06, 0.85, 0);
  g.add(basin);

  const faucet = new THREE.Mesh(faucetGeo, steelMat);
  faucet.position.set(-0.06, 0.96, -0.16);
  g.add(faucet);

  const nozzle = new THREE.Mesh(nozzleGeo, steelMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(-0.06, 1.06, -0.1);
  g.add(nozzle);

  // Hand sanitizer bottle
  const pump = addShadow(new THREE.Mesh(pumpGeo, blueGelMat));
  pump.position.set(0.28, 0.92, 0.08);
  g.add(pump);

  return g;
}

function buildApdRack(sterile: boolean, disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const metalMat = makeMat({ color: 0x64748b, roughness: 0.3, metalness: 0.75 }, disposables);
  const coatMat = makeMat({ color: sterile ? 0xbae6fd : 0xf8fafc, roughness: 0.75 }, disposables);
  const gloveMat = makeMat({ color: 0x38bdf8, roughness: 0.55 }, disposables);

  const baseGeo = new THREE.BoxGeometry(0.95, 0.06, 0.44);
  const postGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.72, 10);
  const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 10);
  const coatGeo = new THREE.BoxGeometry(0.44, 0.85, 0.14);
  const boxGeo = new THREE.BoxGeometry(0.26, 0.12, 0.16);
  disposables.push(baseGeo, postGeo, barGeo, coatGeo, boxGeo);

  const base = addShadow(new THREE.Mesh(baseGeo, metalMat));
  base.position.y = 0.03;
  g.add(base);

  [-0.42, 0.42].forEach((px) => {
    const post = addShadow(new THREE.Mesh(postGeo, metalMat));
    post.position.set(px, 0.88, 0);
    g.add(post);
  });

  const bar = new THREE.Mesh(barGeo, metalMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.66;
  g.add(bar);

  const coat = addShadow(new THREE.Mesh(coatGeo, coatMat));
  coat.position.set(-0.14, 1.15, 0);
  g.add(coat);

  const gloveBox = addShadow(new THREE.Mesh(boxGeo, gloveMat));
  gloveBox.position.set(0.24, 0.12, 0.06);
  g.add(gloveBox);

  const maskBox = addShadow(new THREE.Mesh(boxGeo, makeMat({ color: 0x10b981, roughness: 0.5 }, disposables)));
  maskBox.position.set(-0.18, 0.12, 0.06);
  g.add(maskBox);

  return g;
}

function buildReferenceBookshelf(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const g = new THREE.Group();
  const woodMat = makeMat({ color: 0x334155, roughness: 0.65 }, disposables);
  const frameGeo = new THREE.BoxGeometry(1.05, 1.55, 0.36);
  disposables.push(frameGeo);
  const back = addShadow(new THREE.Mesh(frameGeo, woodMat));
  back.position.y = 0.775;
  g.add(back);

  const bookColors = [0x0f766e, 0x1d4ed8, 0xb91c1c, 0xd97706, 0x4338ca, 0x047857];
  const bookGeo = new THREE.BoxGeometry(0.09, 0.28, 0.24);
  disposables.push(bookGeo);

  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const bMat = makeMat({ color: bookColors[(row * 2 + i) % bookColors.length], roughness: 0.55 }, disposables);
      const book = addShadow(new THREE.Mesh(bookGeo, bMat));
      book.position.set(-0.36 + i * 0.14, 0.36 + row * 0.42, 0.09);
      g.add(book);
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
  const frameMat = makeMat({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.6 }, disposables);
  const mattressMat = makeMat({ color: 0xf0f9ff, roughness: 0.8 }, disposables);
  const blanketMat = makeMat({ color: 0x0d9488, roughness: 0.85 }, disposables);

  // Bed frame & legs
  const frame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 2.15), frameMat));
  frame.position.y = 0.52;
  g.add(frame);

  const headboard = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.08), frameMat));
  headboard.position.set(0, 0.82, -1.04);
  g.add(headboard);

  const mattress = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 2.02), mattressMat));
  mattress.position.y = 0.67;
  g.add(mattress);

  const pillow = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.38), mattressMat));
  pillow.position.set(0, 0.8, -0.76);
  g.add(pillow);

  const blanket = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 1.3), blanketMat));
  blanket.position.set(0, 0.78, 0.25);
  g.add(blanket);

  // Lying patient figure
  const skinMat = makeMat({ color: 0xe0b294, roughness: 0.65 }, disposables);
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), skinMat));
  head.position.set(0, 0.92, -0.7);
  g.add(head);

  // NGT Tube (if Day 3 S8 or Hospital ward)
  const ngtMat = makeMat({ color: 0x38bdf8, roughness: 0.3 }, disposables);
  const ngtCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.9, -0.6),
    new THREE.Vector3(0.24, 0.96, -0.5),
    new THREE.Vector3(0.46, 0.86, -0.4),
  ]);
  const ngtGeo = new THREE.TubeGeometry(ngtCurve, 14, 0.012, 8, false);
  disposables.push(ngtGeo);
  g.add(new THREE.Mesh(ngtGeo, ngtMat));

  // IV Stand + Infusion Bag
  const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.95, 8), frameMat));
  pole.position.set(-0.76, 0.975, -0.65);
  g.add(pole);
  const ivBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.22, 0.06),
    makeMat({ color: 0xbae6fd, roughness: 0.2, transparent: true, opacity: 0.8 }, disposables),
  );
  ivBag.position.set(-0.68, 1.76, -0.65);
  g.add(ivBag);

  // Bedside Monitor on wall/pole
  const monBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.12), makeMat({ color: 0x1e293b, roughness: 0.4 }, disposables)));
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
    new THREE.PlaneGeometry(0.5, 0.34),
    makeMat({ map: ecgTex, emissive: 0x052e16, emissiveIntensity: 0.35 }, disposables),
  );
  ecgScreen.position.set(0.84, 1.48, -0.755);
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
  const frameMat = makeMat({ color: 0xf8fafc, roughness: 0.5 }, disposables);
  const headerMat = makeMat({ color: accentHex, roughness: 0.4 }, disposables);

  const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 0.08), frameMat));
  back.position.set(0, 1.0, -0.2);
  g.add(back);

  const header = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 0.44), headerMat));
  header.position.set(0, 2.02, 0);
  g.add(header);

  for (let i = 0; i < 4; i++) {
    const shelf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.04, 0.42), frameMat));
    shelf.position.set(0, 0.35 + i * 0.44, 0);
    g.add(shelf);
    // Decorative stock boxes
    for (let b = 0; b < 5; b++) {
      const stock = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.14),
        makeMat({ color: b % 2 === 0 ? 0xe2e8f0 : accentHex, roughness: 0.6 }, disposables),
      );
      stock.position.set(-0.52 + b * 0.26, 0.44 + i * 0.44, -0.02);
      g.add(stock);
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

  // OSCE Hallway / Corridor outside entry door (+Z) for authentic First-Person Phase 1 view
  const corridorFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 2.4, 3.2),
    makeMat({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.04 }, disposables),
  );
  corridorFloor.rotation.x = -Math.PI / 2;
  corridorFloor.position.set(0, -0.005, D / 2 + 1.6);
  corridorFloor.receiveShadow = true;
  root.add(corridorFloor);

  const corridorCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 2.4, 3.2),
    makeMat({ color: 0xf1f5f9, roughness: 0.9 }, disposables),
  );
  corridorCeiling.rotation.x = Math.PI / 2;
  corridorCeiling.position.set(0, H, D / 2 + 1.6);
  root.add(corridorCeiling);

  const corridorBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(W + 2.4, H, 0.16),
    makeMat({ color: 0xe2e8f0, roughness: 0.85 }, disposables),
  );
  corridorBackWall.position.set(0, H / 2, D / 2 + 3.1);
  root.add(corridorBackWall);

  // Walls (soft clinical tone per template)
  const wallColorMap: Record<number, number> = {
    1: 0xf1f5f9,
    2: 0xe6f4f7,
    3: 0xf1f5f9,
    4: 0xe8edf2,
    5: 0xe9eef2,
    6: 0xf8f7f3,
    7: 0xecf5f2,
    8: 0xeaf4f6,
    9: 0xf6f8fa,
    10: 0xf7f3ec,
  };
  const wallMat = makeMat({ color: wallColorMap[station.templateId] || 0xf1f5f9, roughness: 0.85 }, disposables);
  const trimMat = makeMat({ color: 0x0f766e, roughness: 0.5 }, disposables);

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

  // Subtle teal clinical dado stripe along back wall
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.07, 0.03), trimMat);
  stripe.position.set(0, 1.08, -D / 2 + 0.09);
  root.add(stripe);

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

  // Door Frame (Kusen Pintu Aluminium Klinis)
  const frameMat = makeMat({ color: 0x475569, roughness: 0.35, metalness: 0.55 }, disposables);
  const frameLeft = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.42, 0.22), frameMat));
  frameLeft.position.set(-0.8, 1.21, D / 2);
  root.add(frameLeft);
  const frameRight = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.42, 0.22), frameMat));
  frameRight.position.set(0.8, 1.21, D / 2);
  root.add(frameRight);
  const frameTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.22), frameMat));
  frameTop.position.set(0, 2.42, D / 2);
  root.add(frameTop);

  // Animated Entry Door (Composite Multi-Part) + Door Instruction Sheet (Fase 1!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.76, 0, D / 2);
  const doorMat = makeMat({ color: 0x334155, roughness: 0.48, metalness: 0.14 }, disposables);
  const steelMat = makeMat({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 }, disposables);

  const doorLeaf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.38, 0.08), doorMat));
  doorLeaf.position.set(0.76, 1.19, 0);
  doorPivot.add(doorLeaf);

  // Stainless steel bottom kickplate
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

  // Door Instruction Paper pinned outside (+Z face)
  const paperTex = createDoorPaperTexture(station, maxAnisotropy);
  disposables.push(paperTex);
  const doorPaper = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.82), makeMat({ map: paperTex, roughness: 0.7 }, disposables));
  doorPaper.position.set(0.66, 1.52, 0.048);
  doorPivot.add(doorPaper);
  tagClickable(
    doorPaper,
    {
      id: 'door-paper',
      label: `Kertas Soal Station ${station.stationNumber}`,
      subtitle: 'Klik untuk membaca instruksi lengkap soal',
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

  // Ceiling + LED light panels
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), makeMat({ color: 0xf8fafc, roughness: 0.9 }, disposables));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  root.add(ceiling);

  const ledMat = makeMat({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }, disposables);
  [
    [-1.8, -1.2],
    [1.8, -1.2],
    [-1.8, 1.4],
    [1.8, 1.4],
  ].forEach(([lx, lz]) => {
    const led = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.55), ledMat);
    led.position.set(lx, H - 0.02, lz);
    root.add(led);
  });

  // =========================================================================
  // TEMPLATE 10: RUANG ISTIRAHAT (STATION 5)
  // =========================================================================
  if (station.templateId === 10) {
    const sofaMat = makeMat({ color: 0x0f766e, roughness: 0.85 }, disposables);
    const woodMat = makeMat({ color: 0x92400e, roughness: 0.6 }, disposables);

    // Sofa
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
    sofa.position.set(0, 0, -1.7);
    root.add(sofa);

    // Coffee table with water & snack tray
    const coffee = buildDesk(1.4, 0.72, 0.46, 0xb45309, 0x334155, disposables);
    coffee.position.set(0, 0, -0.3);
    root.add(coffee);

    // Water bottles & snack plate
    const waterMat = makeMat({ color: 0x38bdf8, roughness: 0.15, transparent: true, opacity: 0.75 }, disposables);
    [-0.25, 0.25].forEach((wx) => {
      const bottle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 12), waterMat));
      bottle.position.set(wx, 0.56, -0.3);
      root.add(bottle);
    });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.02, 16), makeMat({ color: 0xffffff, roughness: 0.3 }, disposables));
    plate.position.set(0, 0.48, -0.3);
    root.add(plate);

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
        subtitle: 'Lihat progres & bersiap ke Station 6',
        actionType: 'rest_board',
      },
      clickables,
    );

    // Potted plant accent
    const pot = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.34, 12), woodMat));
    pot.position.set(2.4, 0.17, -2.2);
    root.add(pot);
    const bush = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), makeMat({ color: 0x15803d, roughness: 0.8 }, disposables)));
    bush.position.set(2.4, 0.62, -2.2);
    root.add(bush);

    colliders.push(
      { minX: -1.25, maxX: 1.25, minZ: -2.2, maxZ: -1.22 }, // Sofa
      { minX: -0.76, maxX: 0.76, minZ: -0.7, maxZ: 0.1 }, // Coffee table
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

  const examinerNpc = buildNpcCharacter('penguji', true, disposables);
  examinerNpc.group.position.set(3.32, 0, 1.55);
  examinerNpc.group.rotation.y = -Math.PI / 2;
  root.add(examinerNpc.group);
  npcGroups.push({ group: examinerNpc.group, mouth: examinerNpc.mouth, baseY: 0, isPrimary: false });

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
  // TEMPLATE-SPECIFIC 3D ENVIRONMENT & EQUIPMENT (T1 - T9)
  // =========================================================================
  if (station.templateId === 1) {
    // Template 1: Lab R&D — 3 Climatic Chambers along back wall
    const chambers = [
      { title: 'LONG TERM ZONA IVb', temp: '30.0 °C', rh: '75% RH', x: -1.8 },
      { title: 'ACCELERATED CHAMBER', temp: '40.0 °C', rh: '75% RH', x: 0 },
      { title: 'COLD STORAGE / KULKAS', temp: '5.0 °C', rh: '60% RH', x: 1.8 },
    ];
    chambers.forEach((ch, idx) => {
      const unit = buildClimaticChamber(ch.title, ch.temp, ch.rh, maxAnisotropy, disposables);
      unit.position.set(ch.x, 0, -2.85);
      root.add(unit);
      tagClickable(
        unit,
        {
          id: `chamber-${idx}`,
          label: `Climatic Chamber: ${ch.title}`,
          subtitle: `Panel Display: ${ch.temp} / ${ch.rh} (Klik untuk membaca log)`,
          actionType: 'equipment',
          equipmentInfo: {
            title: `Climatic Chamber — ${ch.title}`,
            detail: `Kondisi operasional terkalibrasi: ${ch.temp} ± 2°C dengan kelembaban ${ch.rh} ± 5% RH. Data logger aktif mencatat jadwal tarik sampel 0, 3, 6, 9, 12, 18, 24, 36 bulan sesuai ICH Q1A(R2).`,
          },
        },
        clickables,
      );
    });
  } else if (station.templateId === 2) {
    // Template 2: Zona Produksi Steril & LAF
    const laf = buildLafCabinet(disposables);
    laf.position.set(0, 0, -2.6);
    root.add(laf);
    tagClickable(
      laf,
      {
        id: 'laf-cabinet',
        label: 'Laminar Air Flow (LAF) Kelas A',
        subtitle: 'Filter HEPA & Membran 0,22 µm · Klik untuk inspeksi aseptis',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Laminar Air Flow (LAF) — Zona Kelas A (Latar Belakang Kelas B)',
          detail: 'Kecepatan aliran udara laminar 0,45 m/s terverifikasi. Dilengkapi filter membran 0,22 µm untuk sterilisasi filtrasi zat termolabil. Pastikan APD steril lengkap dan jangan menghalangi aliran udara HEPA.',
        },
      },
      clickables,
    );

    // Pass box on right wall
    const passBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.72), makeMat({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.7 }, disposables)));
    passBox.position.set(W / 2 - 0.25, 1.3, -1.6);
    root.add(passBox);
  } else if (station.templateId === 3) {
    // Template 3: Lab QC (HPLC + UV-Vis + Dissolution + LOD Oven)
    const bench = buildDesk(5.4, 0.96, 0.82, 0x334155, 0x1e293b, disposables);
    bench.position.set(0, 0, -2.75);
    root.add(bench);

    const hplc = buildHplcSystem(station, maxAnisotropy, disposables);
    hplc.position.set(-1.55, 0.82, -2.75);
    root.add(hplc);
    tagClickable(
      hplc,
      {
        id: 'hplc-uv-unit',
        label: station.labData?.type === 'uv_vis' ? 'Spektrofotometer UV-Vis & Kurva' : 'Instrumen HPLC & Kromatogram',
        subtitle: 'Klik untuk membuka data hasil analisis QC',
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
        label: 'Dissolution Tester (6 Vessel Apparatus 2)',
        subtitle: 'Klik untuk membaca % terlarut & nilai Q',
        actionType: 'worksheet',
      },
      clickables,
    );

    // LOD Drying Oven on right bench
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
        label: 'Oven Pengering LOD (105°C) & Desikator',
        subtitle: 'Klik untuk melihat data bobot awal & bobot akhir',
        actionType: 'worksheet',
      },
      clickables,
    );
  } else if (station.templateId === 4) {
    // Template 4: Kantor Gudang Pengadaan (SIM RS Computer + Pallet Rack + Cold Box)
    const comp = new THREE.Group();
    const monitor = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.05), makeMat({ color: 0x0f172a, roughness: 0.4 }, disposables)));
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
    comp.position.set(0.15, 0.78, -0.02);
    root.add(comp);
    tagClickable(
      comp,
      {
        id: 'simrs-pc',
        label: 'Komputer SIM RS (Data RKO/ROP & PBF)',
        subtitle: 'Klik untuk membuka tabel pemakaian & kualifikasi PBF',
        actionType: 'worksheet',
      },
      clickables,
    );

    // Warehouse FIFO/FEFO pallet rack along back wall
    const rack = buildPharmacyShelfUnit('RAK GUDANG FEFO/FIFO', 0x0369a1, disposables);
    rack.position.set(-1.3, 0, -2.9);
    root.add(rack);
    const rack2 = buildPharmacyShelfUnit('AREA KARANTINA PENERIMAAN', 0xd97706, disposables);
    rack2.position.set(1.3, 0, -2.9);
    root.add(rack2);

    // Cold Box with data logger
    const coldBox = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.48), makeMat({ color: 0x0284c7, roughness: 0.4 }, disposables)));
    coldBox.position.set(2.7, 0.26, -2.5);
    root.add(coldBox);
    tagClickable(
      coldBox,
      {
        id: 'cold-box',
        label: 'Cold Box Penerimaan (2–8°C)',
        subtitle: 'Data logger rantai dingin aktif',
        actionType: 'equipment',
        equipmentInfo: {
          title: 'Cold Box Rantai Dingin (CDOB)',
          detail: 'Suhu terukur data logger: 4,2°C (Memenuhi rentang 2–8°C). Cocokkan Surat Pesanan, Faktur, nomor batch, dan tanggal ED sebelum menandatangani penerimaan.',
        },
      },
      clickables,
    );
  } else if (station.templateId === 5) {
    // Template 5: Gudang Pemusnahan & 5 Warna Tong Limbah Medis + Saksi NPC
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
          subtitle: 'Klik untuk membuka klasifikasi limbah / pemusnahan',
          actionType: 'waste_bin',
          wasteColor: wc,
        },
        clickables,
      );
    });

    // Witness NPC (Petugas Dinkes / Apoteker Saksi)
    const witness = buildNpcCharacter('saksi_dinkes', false, disposables);
    witness.group.position.set(2.4, 0, -1.35);
    witness.group.rotation.y = -0.6;
    root.add(witness.group);
    npcGroups.push({ group: witness.group, mouth: witness.mouth, baseY: 0, isPrimary: false });
    tagClickable(
      witness.group,
      {
        id: 'witness-npc',
        label: 'Saksi Pemusnahan (Dinkes / Tenaga Kefarmasian)',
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
    // Template 6: Apotek Swamedikasi — 3 Rak Golongan + NPC Pasien Interaktif
    const shelves = [
      { title: 'OBAT BEBAS & TERBATAS (HIJAU/BIRU)', color: 0x16a34a, x: -2.0 },
      { title: 'OBAT WAJIB APOTEK (OWA)', color: 0x0d9488, x: 0 },
      { title: 'OBAT KERAS LOGO K (PENGECOH)', color: 0xdc2626, x: 2.0 },
    ];
    shelves.forEach((s, idx) => {
      const unit = buildPharmacyShelfUnit(s.title, s.color, disposables);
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
              idx === 2
                ? 'PERINGATAN REGULASI: Rak ini berisi Obat Keras berlogo huruf K dalam lingkaran merah (misal Amoksisilin, Misoprostol) yang DILARANG diserahkan untuk swamedikasi tanpa resep dokter!'
                : 'Pastikan keamanan obat terhadap kondisi khusus pasien (hamil/menyusui/anak/interaksi) sebelum merekomendasikan.',
          },
        },
        clickables,
      );
    });

    if (station.npc) {
      const patient = buildNpcCharacter(station.npc.role, false, disposables);
      patient.group.position.set(0, 0, -0.75);
      root.add(patient.group);
      npcGroups.push({ group: patient.group, mouth: patient.mouth, baseY: 0, isPrimary: true });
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
    // Template 7: Bangsal Rawat Inap RS (Bed + Monitor + NGT + Dokter DPJP)
    const bed = buildHospitalBedAndMonitor(station, maxAnisotropy, disposables);
    bed.position.set(-1.35, 0, -2.05);
    root.add(bed);
    tagClickable(
      bed,
      {
        id: 'hospital-bed',
        label: 'Tempat Tidur Pasien, Selang NGT & Bedside Monitor',
        subtitle: 'Klik untuk melihat rekam medis CPPT, MAR & Hasil Lab',
        actionType: 'worksheet',
      },
      clickables,
    );

    if (station.npc) {
      const doctor = buildNpcCharacter(station.npc.role, false, disposables);
      doctor.group.position.set(1.25, 0, -1.25);
      doctor.group.rotation.y = -0.35;
      root.add(doctor.group);
      npcGroups.push({ group: doctor.group, mouth: doctor.mouth, baseY: 0, isPrimary: true });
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
    // Template 8: Ruang Compounding (Zona Non-Steril Mortir/Timbangan + Zona Steril LAF)
    const mortarScale = buildMortarAndScale(disposables);
    mortarScale.position.set(-0.05, 0.78, 0.15);
    root.add(mortarScale);
    tagClickable(
      mortarScale,
      {
        id: 'mortar-scale',
        label: 'Timbangan Analitik & Mortir-Stamper Porselen',
        subtitle: 'Klik untuk prosedur peracikan & perhitungan compounding',
        actionType: 'worksheet',
      },
      clickables,
    );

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
  } else if (station.templateId === 9) {
    // Template 9: Ruang Konseling Apotek / RS (Meja Konseling + Kursi + NPC Pasien)
    const patientChair = buildChair(0x0f766e, disposables);
    patientChair.position.set(0, 0, -0.68);
    root.add(patientChair);

    if (station.npc) {
      const patient = buildNpcCharacter(station.npc.role, true, disposables);
      patient.group.position.set(0, 0, -0.62);
      root.add(patient.group);
      npcGroups.push({ group: patient.group, mouth: patient.mouth, baseY: 0, isPrimary: true });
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
      'KONSELING & KIE UKAI',
      ['1. Cek Identitas Pasien', '2. Three Prime Questions', '3. Gali Alergi & Obat Lain', '4. Demo Alat Peraga', '5. Verifikasi Teach-Back'],
      '#0284c7',
      maxAnisotropy,
    );
    disposables.push(eduPosterTex);
    const eduPoster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.45), makeMat({ map: eduPosterTex, roughness: 0.6 }, disposables));
    eduPoster.position.set(-2.1, 1.75, -D / 2 + 0.1);
    root.add(eduPoster);
  }

  // Template-specific back-wall equipment & NPC colliders
  if (station.templateId === 1) {
    colliders.push({ minX: -2.6, maxX: 2.6, minZ: -3.7, maxZ: -2.35 });
  } else if (station.templateId === 2 || station.templateId === 8) {
    colliders.push({ minX: -1.12, maxX: 1.12, minZ: -3.7, maxZ: -2.05 });
  } else if (station.templateId === 3) {
    colliders.push({ minX: -2.78, maxX: 2.78, minZ: -3.7, maxZ: -2.2 });
  } else if (station.templateId === 4) {
    colliders.push({ minX: -2.45, maxX: 3.15, minZ: -3.7, maxZ: -2.25 });
  } else if (station.templateId === 5) {
    colliders.push(
      { minX: -2.65, maxX: 2.65, minZ: -3.7, maxZ: -2.35 },
      { minX: 2.05, maxX: 2.75, minZ: -1.7, maxZ: -1.0 },
    );
  } else if (station.templateId === 6) {
    colliders.push(
      { minX: -3.0, maxX: 3.0, minZ: -3.7, maxZ: -2.5 },
      { minX: -0.34, maxX: 0.34, minZ: -1.08, maxZ: -0.42 },
    );
  } else if (station.templateId === 7) {
    colliders.push(
      { minX: -2.42, maxX: -0.28, minZ: -3.15, maxZ: -0.95 },
      { minX: 0.92, maxX: 1.58, minZ: -1.58, maxZ: -0.92 },
    );
  } else if (station.templateId === 9) {
    colliders.push({ minX: -0.42, maxX: 0.42, minZ: -1.08, maxZ: -0.28 });
  }

  return { root, clickables, doorPivot, doorHandlePivot, npcGroups, spinners, colliders, disposables };
}
