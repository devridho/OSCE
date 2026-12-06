import * as THREE from 'three';
import { StationConfig } from '../types/osce';
import {
  addShadow,
  buildChair,
  buildExamineeNpc,
  buildPottedPlant,
  BuiltRoom,
  makeMat,
  tagClickable,
} from './builders';
import {
  createCeilingTileTexture,
  createCorridorBannerTexture,
  createCorridorDoorPlaqueTexture,
  createCorridorFloorTexture,
  createCorridorWallBrandTexture,
  createCorridorWallTexture,
  createDoorPaperTexture,
  createPosterTexture,
  createWoodGrainTexture,
} from './textures';

export const CORRIDOR_BAY_SPACING = 4.4;
export const CORRIDOR_HALF_WIDTH = 3.15;
export const CORRIDOR_HEIGHT = 3.45;

export interface CorridorStationPose {
  index: number;
  bayIndex: number;
  /** -1 = Left Wall (Odd stations 1,3,5,7,9), +1 = Right Wall (Even stations 2,4,6,8,10) */
  side: -1 | 1;
  z: number;
  doorX: number;
  standX: number;
}

export function getCorridorStationPose(index: number): CorridorStationPose {
  const safeIdx = Math.max(0, index);
  const bayIndex = Math.floor(safeIdx / 2);
  const side: -1 | 1 = safeIdx % 2 === 0 ? -1 : 1;
  const z = -bayIndex * CORRIDOR_BAY_SPACING;
  const doorX = side * (CORRIDOR_HALF_WIDTH - 0.12);
  const standX = side * 0.92;
  return { index: safeIdx, bayIndex, side, z, doorX, standX };
}

export function getCorridorStationZ(index: number): number {
  return getCorridorStationPose(index).z;
}

export function getCorridorMinZ(stationCount: number): number {
  const maxBay = Math.max(0, Math.floor((Math.max(1, stationCount) - 1) / 2));
  return -maxBay * CORRIDOR_BAY_SPACING - 2.3;
}

function createSeatLabelTexture(stationNum: number, isVacant: boolean, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isVacant ? '#f5dde4' : '#182433';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = isVacant ? '#13202e' : '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 84);

  ctx.textAlign = 'center';
  ctx.fillStyle = isVacant ? '#13202e' : '#ffffff';
  ctx.font = 'bold 21px "IBM Plex Mono", monospace';
  ctx.fillText(`KURSI ST ${String(stationNum).padStart(2, '0')}`, 128, 34);

  ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(isVacant ? 'KURSI ANDA' : 'PESERTA MENUNGGU', 128, 58);

  ctx.fillStyle = isVacant ? '#1e2f42' : '#ffe0ea';
  ctx.font = 'bold 13px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI OSCE', 128, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createBaySignTexture(leftNum: number, rightNum: number | null, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#e6c3cd';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillStyle = '#6d86a1';
  ctx.fillRect(0, 120, 512, 8);

  // Center divider
  ctx.fillStyle = '#8aa4bf';
  ctx.fillRect(254, 18, 4, 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`◄ ST ${String(leftNum).padStart(2, '0')}`, 128, 62);
  if (rightNum !== null) {
    ctx.fillText(`ST ${String(rightNum).padStart(2, '0')} ►`, 384, 62);
  }

  ctx.fillStyle = '#ffe0ea';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.fillText('TEMAN FARMASI · LORONG OSCE UKMPPAI', 256, 104);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function buildCorridorScene(
  stations: StationConfig[],
  activeStationIndex: number,
  completedStationIds: string[],
  maxAnisotropy: number,
): BuiltRoom {
  const root = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const npcGroups: BuiltRoom['npcGroups'] = [];
  const spinners: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const count = Math.max(1, stations.length);
  const bayCount = Math.ceil(count / 2);
  const zStart = 3.8;
  const zEnd = -(bayCount - 1) * CORRIDOR_BAY_SPACING - 3.4;
  const totalLength = zStart - zEnd;
  const zMid = (zStart + zEnd) / 2;
  const W = CORRIDOR_HALF_WIDTH * 2;
  const H = CORRIDOR_HEIGHT;

  // Realistic Architectural Corridor Materials (textured plaster, acoustic ceiling, oak trim, brushed stainless)
  const corridorWallTex = createCorridorWallTexture(maxAnisotropy);
  const ceilingTex = createCeilingTileTexture(maxAnisotropy, 3, Math.max(6, Math.round(totalLength / 1.8)));
  const oakTrimTex = createWoodGrainTexture('#b38f6a', '#856443', maxAnisotropy, 4, 1);
  const doorWoodTex = createWoodGrainTexture('#8c6b4e', '#654932', maxAnisotropy, 1, 2);
  disposables.push(corridorWallTex, ceilingTex, oakTrimTex, doorWoodTex);

  const wallMat = makeMat({ map: corridorWallTex, roughness: 0.88, metalness: 0.0 }, disposables);
  const dadoMat = makeMat({ color: 0xdce2e8, roughness: 0.72, metalness: 0.02 }, disposables);
  const deepSlateMat = makeMat({ color: 0x3b4d61, roughness: 0.4, metalness: 0.34 }, disposables);
  const oakRailMat = makeMat({ map: oakTrimTex, roughness: 0.54, metalness: 0.04 }, disposables);
  const blushMat = makeMat({ color: 0xd9b8c2, roughness: 0.58 }, disposables);
  const blushGlowMat = makeMat(
    { color: 0xe6c3cd, emissive: 0xe6c3cd, emissiveIntensity: 0.28, roughness: 0.38 },
    disposables,
  );
  const ceilingMat = makeMat({ map: ceilingTex, roughness: 0.92, metalness: 0.02 }, disposables);
  const steelMat = makeMat({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.84 }, disposables);
  const ledMat = makeMat({ color: 0xffffff, emissive: 0xfffaf0, emissiveIntensity: 0.92 }, disposables);
  const transomGlassMat = makeMat(
    { color: 0xf1f5f9, emissive: 0xfefce8, emissiveIntensity: 0.16, roughness: 0.16, transparent: true, opacity: 0.62 },
    disposables,
  );

  // Corridor Polished Granite/Terrazzo Floor with Architectural Runner
  const floorTex = createCorridorFloorTexture(maxAnisotropy);
  disposables.push(floorTex);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, totalLength),
    makeMat({ map: floorTex, roughness: 0.34, metalness: 0.08 }, disposables),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, zMid);
  floor.receiveShadow = true;
  root.add(floor);

  // Acoustic Drop-Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, totalLength), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, H, zMid);
  root.add(ceiling);

  // Left Wall (-X, Odd Stations 1,3,5,7,9) & Right Wall (+X, Even Stations 2,4,6,8,10)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, totalLength), wallMat);
  leftWall.position.set(-CORRIDOR_HALF_WIDTH, H / 2, zMid);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, totalLength), wallMat);
  rightWall.position.set(CORRIDOR_HALF_WIDTH, H / 2, zMid);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // End Walls (Entrance & Far End)
  const entryEndWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, H, 0.2), wallMat);
  entryEndWall.position.set(0, H / 2, zStart);
  root.add(entryEndWall);

  const farEndWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, H, 0.2), wallMat);
  farEndWall.position.set(0, H / 2, zEnd);
  root.add(farEndWall);

  // Architectural Baseboards, Stone-Gray Lower Wainscoting & Warm Oak Handrail Trim
  [-CORRIDOR_HALF_WIDTH + 0.1, CORRIDOR_HALF_WIDTH - 0.1].forEach((wx) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, totalLength), deepSlateMat);
    base.position.set(wx, 0.07, zMid);
    root.add(base);

    const dado = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.86, totalLength), dadoMat);
    dado.position.set(wx, 0.56, zMid);
    root.add(dado);

    const oakRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, totalLength), oakRailMat);
    oakRail.position.set(wx, 1.02, zMid);
    root.add(oakRail);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, totalLength), deepSlateMat);
    crown.position.set(wx, H - 0.05, zMid);
    root.add(crown);
  });

  // Main Overhead Banner at Entrance & Far Wall
  const activeStationNum = Math.min(count, activeStationIndex + 1);
  const bannerTex = createCorridorBannerTexture(
    stations[0]?.day || 1,
    activeStationNum,
    completedStationIds.length,
    maxAnisotropy,
  );
  disposables.push(bannerTex);
  const bannerMat = makeMat({ map: bannerTex, roughness: 0.4 }, disposables);

  const entryBanner = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.82, 0.07), bannerMat);
  entryBanner.position.set(0, 2.9, 2.15);
  root.add(entryBanner);
  [-1.65, 1.65].forEach((rx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), deepSlateMat);
    rod.position.set(rx, 3.28, 2.15);
    root.add(rod);
  });

  const farBanner = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.92, 0.06), bannerMat);
  farBanner.position.set(0, 2.25, zEnd + 0.16);
  root.add(farBanner);

  // OSCE Rules Board on Far Wall below banner
  const rulesTex = createPosterTexture(
    'TATA TERTIB LORONG OSCE',
    [
      '1. Masuk berurutan Station 1 -> 10',
      '2. Kiri: Station Ganjil (1,3,5,7,9)',
      '3. Kanan: Station Genap (2,4,6,8,10)',
      '4. Baca soal di pintu dahulu (1 mnt)',
      '5. Lalu klik Masuk Ruangan Station',
    ],
    '#465e78',
    maxAnisotropy,
  );
  disposables.push(rulesTex);
  const rulesBoard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.38, 0.05), makeMat({ map: rulesTex, roughness: 0.55 }, disposables));
  rulesBoard.position.set(0, 1.0, zEnd + 0.15);
  root.add(rulesBoard);

  // Decorative potted plants flanking the corridor entrance and far end
  [
    [-2.5, 2.9],
    [2.5, 2.9],
    [-2.45, zEnd + 0.85],
    [2.45, zEnd + 0.85],
  ].forEach(([px, pz]) => {
    const plant = buildPottedPlant(disposables);
    plant.position.set(px, 0, pz);
    root.add(plant);
  });

  // Shared Geometries for Bays & 10 Facing Stations
  const beamGeo = new THREE.BoxGeometry(W - 0.18, 0.16, 0.24);
  const pilasterGeo = new THREE.BoxGeometry(0.16, H, 0.24);
  const ledGeo = new THREE.BoxGeometry(1.45, 0.04, 0.62);
  const doorLeafGeo = new THREE.BoxGeometry(0.08, 2.34, 1.38);
  const doorKickGeo = new THREE.BoxGeometry(0.09, 0.24, 1.3);
  const glassTrimGeo = new THREE.BoxGeometry(0.095, 0.78, 0.24);
  const glassPaneGeo = new THREE.BoxGeometry(0.1, 0.72, 0.18);
  const plaqueGeo = new THREE.PlaneGeometry(1.48, 0.46);
  const paperGeo = new THREE.PlaneGeometry(0.46, 0.62);
  const seatLblGeo = new THREE.PlaneGeometry(0.56, 0.21);
  const baySignGeo = new THREE.BoxGeometry(1.7, 0.36, 0.05);
  const transomGeo = new THREE.BoxGeometry(0.06, 0.32, 1.44);
  disposables.push(
    beamGeo,
    pilasterGeo,
    ledGeo,
    doorLeafGeo,
    doorKickGeo,
    glassTrimGeo,
    glassPaneGeo,
    plaqueGeo,
    paperGeo,
    seatLblGeo,
    baySignGeo,
    transomGeo,
  );

  // Build Architectural Bays (5 facing bays: 1↔2, 3↔4, 5↔6, 7↔8, 9↔10)
  for (let b = 0; b < bayCount; b++) {
    const bayZ = -b * CORRIDOR_BAY_SPACING;
    const activeBay = Math.floor(activeStationIndex / 2) === b;

    // Arch beam & side pilasters framing each bay
    const beamZ = bayZ + CORRIDOR_BAY_SPACING * 0.5;
    const beam = new THREE.Mesh(beamGeo, deepSlateMat);
    beam.position.set(0, H - 0.08, beamZ);
    root.add(beam);

    [-CORRIDOR_HALF_WIDTH + 0.1, CORRIDOR_HALF_WIDTH - 0.1].forEach((px) => {
      const pilaster = new THREE.Mesh(pilasterGeo, activeBay ? blushMat : dadoMat);
      pilaster.position.set(px, H / 2, beamZ);
      root.add(pilaster);
    });

    // Recessed overhead ceiling LED panel
    const ledFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.72), deepSlateMat);
    ledFrame.position.set(0, H - 0.03, bayZ);
    root.add(ledFrame);
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0, H - 0.055, bayZ);
    root.add(led);

    // Overhead Bay Directional Sign (◄ ST 01 | ST 02 ►)
    const leftSt = stations[b * 2];
    const rightSt = stations[b * 2 + 1];
    if (leftSt) {
      const signTex = createBaySignTexture(leftSt.stationNumber, rightSt ? rightSt.stationNumber : null, maxAnisotropy);
      disposables.push(signTex);
      const signMat = makeMat({ map: signTex, roughness: 0.38 }, disposables);
      const sign = new THREE.Mesh(baySignGeo, [
        deepSlateMat,
        deepSlateMat,
        deepSlateMat,
        deepSlateMat,
        signMat,
        signMat,
      ]);
      sign.position.set(0, H - 0.42, bayZ + 1.05);
      root.add(sign);
      [-0.65, 0.65].forEach((rx) => {
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), deepSlateMat);
        hanger.position.set(rx, H - 0.14, bayZ + 1.05);
        root.add(hanger);
      });
    }
  }

  // Repeated Architectural TEMAN FARMASI Wall Brand Plaques along both corridor walls
  const brandTex = createCorridorWallBrandTexture(maxAnisotropy);
  disposables.push(brandTex);
  const brandMat = makeMat({ map: brandTex, roughness: 0.42 }, disposables);
  const brandGeo = new THREE.PlaneGeometry(1.18, 0.34);
  disposables.push(brandGeo);

  for (let b = 0; b < bayCount; b++) {
    const wallBrandZ = -b * CORRIDOR_BAY_SPACING + 1.24;
    const leftBrand = new THREE.Mesh(brandGeo, brandMat);
    leftBrand.rotation.y = Math.PI / 2;
    leftBrand.position.set(-CORRIDOR_HALF_WIDTH + 0.11, 2.28, wallBrandZ);
    root.add(leftBrand);

    const rightBrand = new THREE.Mesh(brandGeo, brandMat);
    rightBrand.rotation.y = -Math.PI / 2;
    rightBrand.position.set(CORRIDOR_HALF_WIDTH - 0.11, 2.28, wallBrandZ);
    root.add(rightBrand);
  }

  // Build 10 Facing Stations + 10 Waiting Chairs Directly in Front of Each Station (9 Seated NPCs + 1 Vacant Player Chair)
  stations.forEach((st, idx) => {
    const pose = getCorridorStationPose(idx);
    const { side, z } = pose;
    const isDone = completedStationIds.includes(st.id) || idx < activeStationIndex;
    const isActive = idx === activeStationIndex;
    const status: 'active' | 'locked' | 'done' = isActive ? 'active' : isDone ? 'done' : 'locked';

    // -----------------------------------------------------------------------
    // STATION DOOR ASSEMBLY (Left Wall for Odd Stations, Right Wall for Even Stations)
    // Local convention: built for Right Wall (+X) facing inward (-X); rotated PI around Y for Left Wall!
    // -----------------------------------------------------------------------
    const doorGroup = new THREE.Group();
    doorGroup.position.set(side * (CORRIDOR_HALF_WIDTH - 0.09), 0, z);
    if (side === -1) {
      doorGroup.rotation.y = Math.PI;
    }

    const frameColorMat = isActive ? blushGlowMat : deepSlateMat;
    const fLeft = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.42, 0.08), frameColorMat));
    fLeft.position.set(-0.02, 1.21, -0.73);
    doorGroup.add(fLeft);
    const fRight = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.42, 0.08), frameColorMat));
    fRight.position.set(-0.02, 1.21, 0.73);
    doorGroup.add(fRight);
    const fTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.54), frameColorMat));
    fTop.position.set(-0.02, 2.42, 0);
    doorGroup.add(fTop);

    // Architectural glowing transom glass window above door frame
    const transom = new THREE.Mesh(transomGeo, transomGlassMat);
    transom.position.set(-0.03, 2.6, 0);
    doorGroup.add(transom);

    const leafTint = isActive ? 0xffffff : isDone ? 0xe5dfd7 : 0xd0c9c0;
    const leafMat = makeMat({ map: doorWoodTex, color: leafTint, roughness: 0.52, metalness: 0.04 }, disposables);
    const leaf = addShadow(new THREE.Mesh(doorLeafGeo, leafMat));
    leaf.position.set(-0.04, 1.17, 0);
    doorGroup.add(leaf);

    const kick = new THREE.Mesh(doorKickGeo, steelMat);
    kick.position.set(-0.04, 0.15, 0);
    doorGroup.add(kick);

    const gTrim = new THREE.Mesh(glassTrimGeo, deepSlateMat);
    gTrim.position.set(-0.04, 1.68, -0.44);
    doorGroup.add(gTrim);

    const gPane = new THREE.Mesh(
      glassPaneGeo,
      makeMat(
        {
          color: isActive ? 0xfff8e6 : 0xcbe5f6,
          emissive: isActive ? 0xfff3d4 : 0x000000,
          emissiveIntensity: isActive ? 0.25 : 0,
          roughness: 0.12,
          transparent: true,
          opacity: 0.65,
        },
        disposables,
      ),
    );
    gPane.position.set(-0.04, 1.68, -0.44);
    doorGroup.add(gPane);

    // Brushed stainless steel rose plate & ergonomic lever door handle
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), steelMat);
    rose.rotation.z = Math.PI / 2;
    rose.position.set(-0.085, 1.04, -0.52);
    doorGroup.add(rose);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.15), steelMat);
    handle.position.set(-0.115, 1.04, -0.57);
    doorGroup.add(handle);

    // Pinned Station Question Sheet on door
    const paperTex = createDoorPaperTexture(st, maxAnisotropy);
    disposables.push(paperTex);
    const paper = new THREE.Mesh(paperGeo, makeMat({ map: paperTex, roughness: 0.72 }, disposables));
    paper.rotation.y = -Math.PI / 2;
    paper.position.set(-0.09, 1.48, 0.12);
    doorGroup.add(paper);

    // Station Status Plaque above transom
    const plaqueTex = createCorridorDoorPlaqueTexture(st, status, maxAnisotropy);
    disposables.push(plaqueTex);
    const plaque = new THREE.Mesh(plaqueGeo, makeMat({ map: plaqueTex, roughness: 0.4 }, disposables));
    plaque.rotation.y = -Math.PI / 2;
    plaque.position.set(-0.08, 3.0, 0);
    doorGroup.add(plaque);

    // Active station welcome mat (#e6c3cd highlight right in front of the unlocked door)
    if (isActive) {
      const matMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 1.58),
        makeMat(
          { color: 0xe6c3cd, emissive: 0xe6c3cd, emissiveIntensity: 0.24, roughness: 0.55 },
          disposables,
        ),
      );
      matMesh.rotation.x = -Math.PI / 2;
      matMesh.position.set(-0.58, 0.01, 0);
      doorGroup.add(matMesh);
    }

    root.add(doorGroup);

    const sideLabel = side === -1 ? 'Sisi Kiri' : 'Sisi Kanan';
    const doorMetaSubtitle =
      status === 'active'
        ? `${sideLabel} · Klik / E untuk membaca soal di pintu Station ${st.stationNumber} dahulu`
        : status === 'done'
          ? `${sideLabel} · Station ${st.stationNumber} selesai · Lanjut ke Station ${activeStationNum}`
          : `${sideLabel} · Terkunci · Selesaikan Station ${activeStationNum} terlebih dahulu`;

    tagClickable(
      doorGroup,
      {
        id: `corridor-door-${st.stationNumber}`,
        label: `Pintu Station ${st.stationNumber} (${status === 'active' ? 'BACA SOAL' : status === 'done' ? 'SELESAI' : 'TERKUNCI'})`,
        subtitle: doorMetaSubtitle,
        actionType: 'corridor_door',
        stationIndex: idx,
        corridorStatus: status,
      },
      clickables,
    );

    // -----------------------------------------------------------------------
    // WAITING CHAIR & SEATED EXAMINEE NPC RIGHT IN FRONT OF EACH STATION
    // Seated facing across the corridor toward the opposite station & NPC!
    // -----------------------------------------------------------------------
    const chairX = side * (CORRIDOR_HALF_WIDTH - 0.66);
    const chairZ = z + 1.24;
    const faceInwardYaw = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    const chairColor = isActive ? 0xe6c3cd : 0x6d86a1;
    const chair = buildChair(chairColor, disposables);
    chair.position.set(chairX, 0, chairZ);
    chair.rotation.y = faceInwardYaw;
    root.add(chair);

    // Seat plaque mounted on the wall directly behind this station's waiting chair
    const seatTex = createSeatLabelTexture(st.stationNumber, isActive, maxAnisotropy);
    disposables.push(seatTex);
    const seatLbl = new THREE.Mesh(seatLblGeo, makeMat({ map: seatTex, roughness: 0.48 }, disposables));
    seatLbl.rotation.y = faceInwardYaw;
    seatLbl.position.set(side * (CORRIDOR_HALF_WIDTH - 0.11), 1.48, chairZ);
    root.add(seatLbl);

    // Seat fellow examinee NPC on all 9 other chairs (leaving the active station's chair vacant for the player!)
    if (!isActive) {
      const examinee = buildExamineeNpc(idx, disposables);
      examinee.group.position.set(chairX - side * 0.02, 0, chairZ);
      examinee.group.rotation.y = faceInwardYaw + (idx % 3 === 0 ? 0.08 : idx % 3 === 1 ? -0.08 : 0);
      root.add(examinee.group);
      npcGroups.push({
        group: examinee.group,
        mouth: examinee.mouth,
        headGroup: examinee.headGroup,
        upperBody: examinee.upperBody,
        eyelids: examinee.eyelids,
        baseY: 0,
        isPrimary: false,
      });
    }
  });

  // Dummy pivots (corridor doors navigate into station room on click)
  const doorPivot = new THREE.Group();
  const doorHandlePivot = new THREE.Group();

  return {
    root,
    clickables,
    doorPivot,
    doorHandlePivot,
    npcGroups,
    spinners,
    colliders: [],
    disposables,
  };
}
