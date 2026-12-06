import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Hand, MessageCircle, Search } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VirtualAnalogStick } from '../components/VirtualAnalogStick';
import { PhaseType, StationConfig } from '../types/osce';
import { useDeviceProfile, detectDeviceProfile } from '../utils/device';
import { getFloorSurfaceForTemplate, playFootstep, unlockAudioContext } from '../utils/sound';
import { buildStationRoom, BuiltRoom, ColliderBox, InteractiveMeta } from './builders';
import { buildCorridorScene, getCorridorMinZ, getCorridorStationPose } from './corridorBuilder';

export type CameraPreset = 'door' | 'overview' | 'desk' | 'equipment' | 'npc';

type InteractionCursorKind = 'inspect' | 'interact' | 'talk';

function buildSvgCursor(svg: string, hotX: number, hotY: number, fallback: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}") ${hotX} ${hotY}, ${fallback}`;
}

// Crisp 32x32 magnifying-lens cursor for inspectable clinical objects (obat, kertas soal, referensi, alat)
const INSPECT_LENS_CURSOR = buildSvgCursor(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <line x1="20.2" y1="20.2" x2="28.5" y2="28.5" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
    <circle cx="13" cy="13" r="10.2" fill="#ffffff"/>
    <circle cx="13" cy="13" r="8.6" fill="#e6c3cd" fill-opacity="0.34" stroke="#13202e" stroke-width="2.4"/>
    <path d="M8.4 10.2 A5.8 5.8 0 0 1 13.6 7.4" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.92"/>
    <line x1="13" y1="9.6" x2="13" y2="16.4" stroke="#13202e" stroke-width="1.6" stroke-linecap="round"/>
    <line x1="9.6" y1="13" x2="16.4" y2="13" stroke="#13202e" stroke-width="1.6" stroke-linecap="round"/>
    <line x1="20.2" y1="20.2" x2="28" y2="28" stroke="#13202e" stroke-width="3.4" stroke-linecap="round"/>
    <line x1="22.8" y1="22.8" x2="27.2" y2="27.2" stroke="#e6c3cd" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,
  13,
  13,
  'zoom-in',
);

// Crisp 32x32 tactile interaction target cursor for actionable clinical stations (APD, wastafel, worksheet, pintu, limbah)
const INTERACT_ACTION_CURSOR = buildSvgCursor(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="11.5" fill="#ffffff" fill-opacity="0.92"/>
    <circle cx="16" cy="16" r="9.5" fill="#13202e" fill-opacity="0.88" stroke="#e6c3cd" stroke-width="2.2"/>
    <line x1="16" y1="2.5" x2="16" y2="7.5" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="16" y1="24.5" x2="16" y2="29.5" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="2.5" y1="16" x2="7.5" y2="16" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="24.5" y1="16" x2="29.5" y2="16" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="16" y1="3" x2="16" y2="7.5" stroke="#13202e" stroke-width="1.8" stroke-linecap="round"/>
    <line x1="16" y1="24.5" x2="16" y2="29" stroke="#13202e" stroke-width="1.8" stroke-linecap="round"/>
    <line x1="3" y1="16" x2="7.5" y2="16" stroke="#13202e" stroke-width="1.8" stroke-linecap="round"/>
    <line x1="24.5" y1="16" x2="29" y2="16" stroke="#13202e" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="3.2" fill="#e6c3cd"/>
    <circle cx="16" cy="16" r="1.2" fill="#13202e"/>
  </svg>`,
  16,
  16,
  'pointer',
);

// Crisp 32x32 dialogue bubble cursor for interactive NPCs (pasien / penguji)
const TALK_INTERACT_CURSOR = buildSvgCursor(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <path d="M5 14.5 C5 8.5 9.8 4.5 16 4.5 C22.2 4.5 27 8.5 27 14.5 C27 20.3 22.2 24.3 16 24.3 C14.3 24.3 12.7 24 11.2 23.4 L6.2 26.8 L7.5 21.3 C5.9 19.5 5 17.2 5 14.5 Z" fill="#13202e" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M6.4 14.5 C6.4 9.3 10.6 5.9 16 5.9 C21.4 5.9 25.6 9.3 25.6 14.5 C25.6 19.5 21.4 22.9 16 22.9 C14.4 22.9 12.8 22.6 11.4 22 L7.8 24.5 L8.8 20.6 C7.3 19 6.4 16.9 6.4 14.5 Z" fill="none" stroke="#e6c3cd" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="11.6" cy="14.5" r="1.65" fill="#e6c3cd"/>
    <circle cx="16" cy="14.5" r="1.65" fill="#ffffff"/>
    <circle cx="20.4" cy="14.5" r="1.65" fill="#e6c3cd"/>
  </svg>`,
  16,
  15,
  'pointer',
);

function getInteractionCursorKind(actionType: InteractiveMeta['actionType']): InteractionCursorKind {
  switch (actionType) {
    case 'drug':
    case 'door_paper':
    case 'reference':
    case 'equipment':
    case 'rest_board':
      return 'inspect';
    case 'npc':
    case 'examiner':
      return 'talk';
    case 'apd':
    case 'wash_hands':
    case 'worksheet':
    case 'waste_bin':
    case 'corridor_door':
    default:
      return 'interact';
  }
}

function getCursorForInteractive(actionType: InteractiveMeta['actionType']): string {
  const kind = getInteractionCursorKind(actionType);
  if (kind === 'inspect') return INSPECT_LENS_CURSOR;
  if (kind === 'talk') return TALK_INTERACT_CURSOR;
  return INTERACT_ACTION_CURSOR;
}

function getInteractionHintText(actionType: InteractiveMeta['actionType']): string {
  const kind = getInteractionCursorKind(actionType);
  if (kind === 'inspect') return 'Klik untuk inspeksi';
  if (kind === 'talk') return 'Klik untuk berbicara';
  return 'Klik untuk interaksi';
}

interface OsceSceneCanvasProps {
  sceneMode: 'corridor' | 'station';
  station: StationConfig;
  corridorStations: StationConfig[];
  activeStationIndex: number;
  completedStationIds: string[];
  corridorWalkTrigger?: number;
  phase: PhaseType;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  entryTrigger: number;
  isEnteringRoom?: boolean;
  movementLocked?: boolean;
  dockCollapsed?: boolean;
  npcSpeaking: boolean;
  modalOpen: boolean;
  muted: boolean;
  lockTrigger: number;
  onSelectObject: (meta: InteractiveMeta) => void;
  onEntryComplete?: () => void;
  onPointerLockChange?: (locked: boolean) => void;
}

const EYE_HEIGHT = 1.62;
const PLAYER_RADIUS = 0.34;
const WALK_SPEED = 2.35;
const SPRINT_SPEED = 3.7;
const INTERACT_REACH = 4.6;

interface FpsPose {
  x: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

function getPresetPose(preset: CameraPreset, templateId: number): FpsPose {
  if (preset === 'door') {
    return { x: 0, z: 5.15, lookX: 0, lookY: 1.48, lookZ: 3.7 };
  }
  if (preset === 'desk') {
    return { x: 0, z: 1.48, lookX: 0, lookY: 0.85, lookZ: 0.28 };
  }
  if (preset === 'equipment') {
    if (templateId === 7) {
      return { x: 0.35, z: -0.65, lookX: -1.35, lookY: 1.05, lookZ: -2.05 };
    }
    if (templateId === 10) {
      return { x: 0, z: 1.25, lookX: 0, lookY: 1.55, lookZ: -3.2 };
    }
    return { x: -1.68, z: -0.95, lookX: 0.1, lookY: 1.18, lookZ: -2.75 };
  }
  if (preset === 'npc') {
    if (templateId === 7) {
      return { x: 1.55, z: 0.28, lookX: 1.25, lookY: 1.45, lookZ: -1.25 };
    }
    return { x: 0, z: 1.42, lookX: 0, lookY: 1.38, lookZ: -0.68 };
  }
  // overview (standing just inside the room looking in)
  return { x: 0, z: 2.72, lookX: 0, lookY: 1.28, lookZ: -0.95 };
}

function computeYawPitch(px: number, py: number, pz: number, lx: number, ly: number, lz: number): { yaw: number; pitch: number } {
  const dx = lx - px;
  const dy = ly - py;
  const dz = lz - pz;
  const horiz = Math.max(0.001, Math.hypot(dx, dz));
  const yaw = Math.atan2(-dx, -dz);
  const pitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.22, 1.22);
  return { yaw, pitch };
}

function isPositionBlocked(
  x: number,
  z: number,
  colliders: ColliderBox[],
  currentPhase: PhaseType,
  mode: 'corridor' | 'station',
  corridorCount: number,
): boolean {
  if (mode === 'corridor') {
    const minZ = getCorridorMinZ(corridorCount);
    return x < -1.78 || x > 1.78 || z < minZ || z > 3.15;
  }

  // Phase 1: closed door — player can walk in the OSCE corridor outside the door
  if (currentPhase === 'phase1_read') {
    return x < -2.6 || x > 2.6 || z < 4.18 || z > 6.15;
  }

  // Phase 2 & 3: room interior + open doorway passage (x in [-0.46, 0.46]) + corridor
  if (z <= 3.32) {
    if (x < -3.76 || x > 3.76 || z < -3.26) return true;
  } else if (z > 3.32 && z < 4.16) {
    // Narrow doorway opening in the front wall
    if (Math.abs(x) > 0.44) return true;
  } else {
    // Hallway outside
    if (x < -2.6 || x > 2.6 || z > 6.15) return true;
  }

  // Furniture & NPC AABB colliders
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (
      x > c.minX - PLAYER_RADIUS &&
      x < c.maxX + PLAYER_RADIUS &&
      z > c.minZ - PLAYER_RADIUS &&
      z < c.maxZ + PLAYER_RADIUS
    ) {
      return true;
    }
  }
  return false;
}

// Reusable scratch objects (Zero GC in render loop)
const _mouse = new THREE.Vector2();
const _centerNdc = new THREE.Vector2(0, 0);

export const OsceSceneCanvas: React.FC<OsceSceneCanvasProps> = ({
  sceneMode,
  station,
  corridorStations,
  activeStationIndex,
  completedStationIds,
  corridorWalkTrigger = 0,
  phase,
  cameraPreset,
  presetTrigger,
  entryTrigger,
  isEnteringRoom = false,
  movementLocked = false,
  dockCollapsed = false,
  npcSpeaking,
  modalOpen,
  muted,
  lockTrigger,
  onSelectObject,
  onEntryComplete,
  onPointerLockChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    label: string;
    subtitle: string;
    actionType: InteractiveMeta['actionType'];
    x: number;
    y: number;
  } | null>(null);
  const [aimTarget, setAimTarget] = useState<InteractiveMeta | null>(null);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [isWalking, setIsWalking] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const device = useDeviceProfile();
  const isMobileOrTablet = device.isMobileOrTablet;

  // Zero-re-render analog stick vector ref read directly by the 60fps Three.js loop
  const analogInputRef = useRef<{ x: number; y: number; mag: number }>({ x: 0, y: 0, mag: 0 });

  // Refs synced from React props into stable WebGL loop
  const onSelectRef = useRef(onSelectObject);
  onSelectRef.current = onSelectObject;
  const onEntryCompleteRef = useRef(onEntryComplete);
  onEntryCompleteRef.current = onEntryComplete;
  const onLockChangeRef = useRef(onPointerLockChange);
  onLockChangeRef.current = onPointerLockChange;
  const sceneModeRef = useRef(sceneMode);
  sceneModeRef.current = sceneMode;
  const corridorStationsRef = useRef(corridorStations);
  corridorStationsRef.current = corridorStations;
  const activeStationIdxRef = useRef(activeStationIndex);
  activeStationIdxRef.current = activeStationIndex;
  const completedIdsRef = useRef(completedStationIds);
  completedIdsRef.current = completedStationIds;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const speakingRef = useRef(npcSpeaking);
  speakingRef.current = npcSpeaking;
  const stationRef = useRef(station);
  stationRef.current = station;
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const movementLockedRef = useRef(movementLocked);
  movementLockedRef.current = movementLocked;
  const presetRef = useRef(cameraPreset);
  presetRef.current = cameraPreset;

  const sceneApiRef = useRef<{
    loadStation: (st: StationConfig, initialPreset: CameraPreset) => void;
    loadCorridor: (stations: StationConfig[], activeIdx: number, completedIds: string[]) => void;
    walkToCorridorStation: (idx: number) => void;
    setPreset: (preset: CameraPreset) => void;
    startDoorEntry: () => void;
    clearKeys: () => void;
    clearHover: () => void;
    requestLock: () => void;
  } | null>(null);

  const handleAnalogChange = useCallback((x: number, y: number, mag: number) => {
    analogInputRef.current.x = x;
    analogInputRef.current.y = y;
    analogInputRef.current.mag = mag;
  }, []);

  const handleAnalogStart = useCallback(() => {
    if (!mutedRef.current) unlockAudioContext();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initDevice = detectDeviceProfile();
    const isIOSDevice = initDevice.isIOS;

    // Software WebGL guard (probe renderer string, never UA; supports both WebGL2 & WebGL1 fallback for Safari/iOS)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isIOSDevice ? 'default' : 'high-performance',
        alpha: false,
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    // Cap pixelRatio on iOS to 1.5 to prevent WebGL GPU memory crashes on 3x Retina displays
    const maxDpr = isIOSDevice ? 1.5 : 2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const getViewportSize = () => {
      const w = container.clientWidth || window.visualViewport?.width || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.visualViewport?.height || window.innerHeight);
      return { w, h };
    };
    const initSize = getViewportSize();
    renderer.setSize(initSize.w, initSize.h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe8ecf0);
    scene.fog = new THREE.FogExp2(0xe8ecf0, 0.01);

    // Architectural PBR studio environment reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.62;
    pmrem.dispose();

    // First-Person Perspective Camera with adaptive 3-tier FOV for Portrait Phone / Portrait iPad / Landscape & Desktop
    const initAspect = initSize.w / initSize.h;
    const camera = new THREE.PerspectiveCamera(
      initAspect < 0.75 ? 74 : initAspect < 1.0 ? 68 : 62,
      initAspect,
      0.08,
      65,
    );
    camera.rotation.order = 'YXZ';

    // Realistic Clinical Architectural Daylight Lighting Rig (natural overhead sun/LED key + cool window bounce + soft hemisphere ambient)
    const hemiLight = new THREE.HemisphereLight(0xf9fafb, 0x8b95a2, 0.88);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.28);
    keyLight.position.set(2.8, 5.2, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    const shadowRes = isIOSDevice || initDevice.isPhone ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 2.5;
    scene.add(keyLight);

    const windowFillLight = new THREE.DirectionalLight(0xd9e8f6, 0.46);
    windowFillLight.position.set(-3.6, 2.9, -3.2);
    scene.add(windowFillLight);

    // Active Room Container
    let currentRoom: BuiltRoom | null = null;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const disposeCurrentRoom = () => {
      if (!currentRoom) return;
      scene.remove(currentRoom.root);
      currentRoom.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      currentRoom.disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
      currentRoom = null;
    };

    const loadCorridor = (stationsList: StationConfig[], activeIdx: number, completedIds: string[]) => {
      clearHoverState();
      disposeCurrentRoom();
      currentRoom = buildCorridorScene(stationsList, activeIdx, completedIds, maxAniso);
      scene.add(currentRoom.root);

      entryAnim.active = false;
      glideActive = false;
      velX = 0;
      velZ = 0;

      const clampedIdx = Math.max(0, Math.min(Math.max(0, stationsList.length - 1), activeIdx));
      // Always spawn in the center of the corridor facing straight down the corridor (yaw = 0)
      let spawnX = 0;
      let spawnZ = 2.85;
      if (clampedIdx > 0) {
        const prevPose = getCorridorStationPose(clampedIdx - 1);
        spawnX = 0;
        spawnZ = Math.min(2.6, prevPose.z + 0.75);
      }
      const lookX = 0;
      const lookZ = spawnZ - 16;

      const startAngles = computeYawPitch(spawnX, EYE_HEIGHT, spawnZ, lookX, 1.5, lookZ);
      playerX = spawnX;
      playerZ = spawnZ;
      yaw = startAngles.yaw;
      pitch = startAngles.pitch;
      camera.position.set(playerX, EYE_HEIGHT, playerZ);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };

    const loadStation = (st: StationConfig, initialPreset: CameraPreset) => {
      clearHoverState();
      disposeCurrentRoom();
      currentRoom = buildStationRoom(st, maxAniso);
      // Every station (including Station 5) starts outside the closed door until participant clicks door paper
      currentRoom.doorPivot.rotation.y = initialPreset === 'door' ? 0 : Math.PI * 0.58;
      currentRoom.doorHandlePivot.rotation.z = 0;
      scene.add(currentRoom.root);

      // Snap player cleanly to starting pose for the new station
      entryAnim.active = false;
      glideActive = false;
      velX = 0;
      velZ = 0;
      const startPose = getPresetPose(initialPreset, st.templateId);
      const startAngles = computeYawPitch(
        startPose.x,
        EYE_HEIGHT,
        startPose.z,
        startPose.lookX,
        startPose.lookY,
        startPose.lookZ,
      );
      playerX = startPose.x;
      playerZ = startPose.z;
      yaw = startAngles.yaw;
      pitch = startAngles.pitch;
      camera.position.set(playerX, EYE_HEIGHT, playerZ);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };

    // =========================================================================
    // FIRST-PERSON PLAYER KINEMATICS & CHOREOGRAPHED DOOR ENTRY STATE
    // =========================================================================
    let playerX = 0;
    let playerZ = 5.15;
    let yaw = 0;
    let pitch = -0.08;
    let velX = 0;
    let velZ = 0;
    let walkBobPhase = 0;
    let strideDistAccum = 0.36; // Pre-primed so initial WASD step sounds naturally right away
    let footstepCounter = 0;
    let lastWalkingReport = false;

    // Choreographed Phase 1 -> Phase 2 smooth door opening & walk-in sequence
    const ENTRY_TOTAL_SEC = 1.65;
    const entryAnim = {
      active: false,
      t: 0,
      startX: 0,
      startZ: 5.15,
      startYaw: 0,
      startPitch: -0.06,
      stepPlayed: [false, false, false] as [boolean, boolean, boolean],
    };

    // Smooth preset walk/glide target (cancelled instantly on WASD or mouse drag)
    let glideActive = false;
    let targetX = playerX;
    let targetZ = playerZ;
    let targetYaw = yaw;
    let targetPitch = pitch;

    const setPreset = (preset: CameraPreset) => {
      entryAnim.active = false;
      const pose = getPresetPose(preset, stationRef.current.templateId);
      const angles = computeYawPitch(pose.x, EYE_HEIGHT, pose.z, pose.lookX, pose.lookY, pose.lookZ);
      targetX = pose.x;
      targetZ = pose.z;
      targetYaw = angles.yaw;
      targetPitch = angles.pitch;
      glideActive = true;
    };

    const startDoorEntry = () => {
      glideActive = false;
      velX = 0;
      velZ = 0;
      entryAnim.active = true;
      entryAnim.t = 0;
      entryAnim.startX = playerX;
      entryAnim.startZ = Math.max(4.45, playerZ);
      entryAnim.startYaw = yaw;
      entryAnim.startPitch = pitch;
      entryAnim.stepPlayed = [false, false, false];
    };

    // Keyboard state
    const keys: Record<string, boolean> = {};
    const clearKeys = () => {
      Object.keys(keys).forEach((k) => {
        keys[k] = false;
      });
      velX = 0;
      velZ = 0;
    };

    const requestLock = () => {
      if (modalOpenRef.current || initDevice.isIOS) return;
      try {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        } else if (typeof renderer.domElement.requestPointerLock === 'function') {
          const maybePromise = renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        }
      } catch {
        // Pointer lock may be blocked on Safari/restricted contexts; drag-to-look remains active
      }
    };

    const walkToCorridorStation = (idx: number) => {
      if (movementLockedRef.current) return;
      entryAnim.active = false;
      const pose = getCorridorStationPose(idx);
      const destX = pose.standX;
      const destZ = pose.z;
      const angles = computeYawPitch(destX, EYE_HEIGHT, destZ, pose.doorX, 1.48, pose.z);
      targetX = destX;
      targetZ = destZ;
      targetYaw = angles.yaw;
      targetPitch = angles.pitch;
      glideActive = true;
    };

    sceneApiRef.current = {
      loadStation,
      loadCorridor,
      walkToCorridorStation,
      setPreset,
      startDoorEntry,
      clearKeys,
      clearHover: () => clearHoverState(),
      requestLock,
    };

    // =========================================================================
    // RAYCASTING, HOVER HIGHLIGHT & CUSTOM INSPECT/INTERACT CURSOR
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    let hoveredMesh: THREE.Mesh | null = null;
    let hoveredInteractive: InteractiveMeta | null = null;
    let currentAimMeta: InteractiveMeta | null = null;
    let lastAimId: string | null = null;
    let lastAimCheckTime = 0;
    let lastHoverTime = 0;
    const prevEmissiveHex = new Map<THREE.Mesh, number>();

    const highlightMesh = (mesh: THREE.Mesh | null) => {
      if (hoveredMesh === mesh) return;
      if (hoveredMesh && hoveredMesh.material && !Array.isArray(hoveredMesh.material)) {
        const mat = hoveredMesh.material as THREE.MeshStandardMaterial;
        if (mat.emissive && prevEmissiveHex.has(hoveredMesh)) {
          mat.emissive.setHex(prevEmissiveHex.get(hoveredMesh)!);
        }
      }
      hoveredMesh = mesh;
      if (mesh && mesh.material && !Array.isArray(mesh.material)) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat.emissive) {
          if (!prevEmissiveHex.has(mesh)) {
            prevEmissiveHex.set(mesh, mat.emissive.getHex());
          }
          mat.emissive.setHex(0x6d86a1);
        }
      }
    };

    function clearHoverState() {
      highlightMesh(null);
      prevEmissiveHex.clear();
      hoveredInteractive = null;
      renderer.domElement.style.cursor = 'grab';
      setHoverInfo(null);
    }

    if (sceneModeRef.current === 'corridor') {
      loadCorridor(corridorStationsRef.current, activeStationIdxRef.current, completedIdsRef.current);
    } else {
      loadStation(stationRef.current, presetRef.current);
    }

    // =========================================================================
    // INPUT LISTENERS (WASD + ARROW + E + MULTI-TOUCH DRAG-LOOK + POINTER LOCK)
    // =========================================================================
    let lookPointerId: number | null = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let pointerLockedNow = false;

    const isTextInputFocused = (): boolean => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || (el as HTMLElement).isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current || isTextInputFocused()) return;
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        if (code.startsWith('Arrow')) e.preventDefault();
        keys[code] = true;
        glideActive = false;
        if (!mutedRef.current) unlockAudioContext();
      } else if (code === 'KeyE') {
        if (currentAimMeta) {
          e.preventDefault();
          if (document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }
          onSelectRef.current(currentAimMeta);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onWindowBlur = () => {
      clearKeys();
      analogInputRef.current.x = 0;
      analogInputRef.current.y = 0;
      analogInputRef.current.mag = 0;
      lookPointerId = null;
    };

    const onPointerLockChangeEvent = () => {
      pointerLockedNow = document.pointerLockElement === renderer.domElement;
      setIsPointerLocked(pointerLockedNow);
      onLockChangeRef.current?.(pointerLockedNow);
      if (pointerLockedNow) {
        setHoverInfo(null);
      }
    };

    const onMouseMoveLocked = (ev: MouseEvent) => {
      if (!pointerLockedNow || modalOpenRef.current) return;
      glideActive = false;
      yaw -= ev.movementX * 0.0022;
      pitch = THREE.MathUtils.clamp(pitch - ev.movementY * 0.0022, -1.22, 1.22);
    };

    const updateMouseNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (modalOpenRef.current) return;
      if (!mutedRef.current) unlockAudioContext();
      // In Pointer Lock mode, Left Click directly interacts with center crosshair target
      if (pointerLockedNow) {
        if (ev.button === 0 && currentAimMeta) {
          document.exitPointerLock?.();
          onSelectRef.current(currentAimMeta);
        }
        return;
      }
      // Only start drag-look on primary button (left click / touch) so right-click never sticks
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      // Track a single dedicated pointerId for camera look so multi-touch analog works simultaneously
      if (lookPointerId !== null) return;
      lookPointerId = ev.pointerId;
      dragStartX = ev.clientX;
      dragStartY = ev.clientY;
      lastDragX = ev.clientX;
      lastDragY = ev.clientY;
      // Keep the inspect/interact cursor while clicking an object; switch to grabbing only if dragging
      if (!hoveredInteractive) {
        renderer.domElement.style.cursor = 'grabbing';
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (pointerLockedNow || modalOpenRef.current) return;

      if (lookPointerId !== null && ev.pointerId === lookPointerId) {
        const dx = ev.clientX - lastDragX;
        const dy = ev.clientY - lastDragY;
        lastDragX = ev.clientX;
        lastDragY = ev.clientY;
        if (Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY) > 3) {
          glideActive = false;
          renderer.domElement.style.cursor = 'grabbing';
          // Normalize touch look speed across small iPhones and large iPads so swiping feels identical
          const widthNorm =
            ev.pointerType === 'touch'
              ? Math.min(1.25, Math.max(0.75, 680 / Math.max(360, window.innerWidth)))
              : 1;
          const sensX = (ev.pointerType === 'touch' ? 0.0052 : 0.0042) * widthNorm;
          const sensY = (ev.pointerType === 'touch' ? 0.0044 : 0.0036) * widthNorm;
          yaw -= dx * sensX;
          pitch = THREE.MathUtils.clamp(pitch - dy * sensY, -1.22, 1.22);
          hoveredInteractive = null;
          highlightMesh(null);
          setHoverInfo(null);
        }
        return;
      }

      if (ev.pointerType === 'touch') return;

      const now = performance.now();
      if (now - lastHoverTime < 24 || !currentRoom) return;
      lastHoverTime = now;

      updateMouseNdc(ev);
      raycaster.setFromCamera(_mouse, camera);
      raycaster.far = 7.5;
      const hits = raycaster.intersectObjects(currentRoom.clickables, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const meta = hitMesh.userData.interactive as InteractiveMeta | undefined;
        if (meta) {
          hoveredInteractive = meta;
          highlightMesh(hitMesh);
          renderer.domElement.style.cursor = getCursorForInteractive(meta.actionType);
          const rect = container.getBoundingClientRect();
          setHoverInfo({
            label: meta.label,
            subtitle: meta.subtitle,
            actionType: meta.actionType,
            x: ev.clientX - rect.left,
            y: ev.clientY - rect.top,
          });
          return;
        }
      }
      hoveredInteractive = null;
      highlightMesh(null);
      renderer.domElement.style.cursor = 'grab';
      setHoverInfo(null);
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (pointerLockedNow) return;
      if (lookPointerId === null || ev.pointerId !== lookPointerId) return;
      lookPointerId = null;
      if (!currentRoom || modalOpenRef.current) {
        renderer.domElement.style.cursor = 'grab';
        return;
      }

      const dist = Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY);
      if (dist > 8) {
        renderer.domElement.style.cursor = 'grab';
        return; // Dragged to look around, not a click/tap
      }

      updateMouseNdc(ev);
      raycaster.setFromCamera(_mouse, camera);
      raycaster.far = 7.5;
      const hits = raycaster.intersectObjects(currentRoom.clickables, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.interactive as InteractiveMeta | undefined;
        if (meta) {
          renderer.domElement.style.cursor = getCursorForInteractive(meta.actionType);
          onSelectRef.current(meta);
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
    };

    const onPointerCancel = (ev: PointerEvent) => {
      if (lookPointerId === ev.pointerId) {
        lookPointerId = null;
        renderer.domElement.style.cursor = hoveredInteractive
          ? getCursorForInteractive(hoveredInteractive.actionType)
          : 'grab';
      }
    };

    const onPointerLeaveCanvas = () => {
      if (lookPointerId === null) {
        hoveredInteractive = null;
        highlightMesh(null);
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
    };

    const onDoubleClick = () => {
      if (initDevice.isMobileOrTablet) return;
      if (!modalOpenRef.current && !pointerLockedNow) {
        requestLock();
      }
    };

    const onContextMenu = () => {
      lookPointerId = null;
      renderer.domElement.style.cursor = 'grab';
    };

    // Desktop mouse wheel & MacBook trackpad two-finger scrolling in 3D view
    const onWheel = (ev: WheelEvent) => {
      if (modalOpenRef.current || entryAnim.active) return;
      ev.preventDefault();
      if (!mutedRef.current) unlockAudioContext();

      // Normalize wheel delta across mouse notches (line/page) and MacBook trackpad smooth pixels
      const unitScale = ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? 120 : 1;
      const dx = THREE.MathUtils.clamp(ev.deltaX * unitScale, -160, 160);
      const dy = THREE.MathUtils.clamp(ev.deltaY * unitScale, -160, 160);

      // Mac trackpad pinch-to-zoom (ctrlKey + wheel) -> smooth camera FOV zoom
      if (ev.ctrlKey) {
        camera.fov = THREE.MathUtils.clamp(camera.fov + dy * 0.08, 42, 76);
        camera.updateProjectionMatrix();
        return;
      }

      glideActive = false;

      // Two-finger horizontal trackpad scroll (or Shift + mouse wheel) -> smooth camera look left/right
      if (Math.abs(dx) > 0.5) {
        yaw -= dx * 0.0032;
      }
      if (ev.shiftKey && Math.abs(dy) > 0.5) {
        yaw -= dy * 0.0032;
        return;
      }

      // Vertical scroll -> move smoothly forward/backward along view direction (or tilt view while movement locked)
      if (Math.abs(dy) > 0.5) {
        if (movementLockedRef.current || !currentRoom) {
          pitch = THREE.MathUtils.clamp(pitch - dy * 0.0022, -1.22, 1.22);
          return;
        }
        const step = THREE.MathUtils.clamp(-dy * 0.0065, -0.45, 0.45);
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const modeNow = sceneModeRef.current;
        const corrCount = corridorStationsRef.current.length;

        const nextX = playerX - sinY * step;
        if (!isPositionBlocked(nextX, playerZ, currentRoom.colliders, phaseRef.current, modeNow, corrCount)) {
          playerX = nextX;
        }
        const nextZ = playerZ - cosY * step;
        if (!isPositionBlocked(playerX, nextZ, currentRoom.colliders, phaseRef.current, modeNow, corrCount)) {
          playerZ = nextZ;
        }
      }
    };

    // Prevent iOS Safari rubber-band scrolling while dragging to look around on the 3D canvas
    const onTouchMovePreventScroll = (ev: TouchEvent) => {
      if (!modalOpenRef.current) {
        ev.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('pointerlockchange', onPointerLockChangeEvent);
    document.addEventListener('mousemove', onMouseMoveLocked);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerleave', onPointerLeaveCanvas);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('touchmove', onTouchMovePreventScroll, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.style.cursor = 'grab';

    // Robust cross-device resize listener (Desktop, Mac, iOS Safari visualViewport, iPad split-view & orientation)
    let orientResizeTimer = 0;
    const onResize = () => {
      if (!container) return;
      const { w, h } = getViewportSize();
      const aspect = w / h;
      camera.fov = aspect < 0.75 ? 74 : aspect < 1.0 ? 68 : 62;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const onOrientationChange = () => {
      onResize();
      window.clearTimeout(orientResizeTimer);
      orientResizeTimer = window.setTimeout(onResize, 200);
    };

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onOrientationChange);
    window.visualViewport?.addEventListener('resize', onResize);

    // =========================================================================
    // MAIN ANIMATION LOOP (with Software WebGL afterDraw pacing)
    // =========================================================================
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (gl) gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl?.SIGNALED;
        if (state === gl?.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      if (currentRoom) {
        // 1. Animated Entry Door (Choreographed lever press + smooth inward +104 deg swing)
        if (entryAnim.active) {
          // Stage A (0.00 - 0.55s): Lever handle rotates smoothly downward then releases
          const handleDown = THREE.MathUtils.clamp(entryAnim.t / 0.2, 0, 1);
          const handleRelease = THREE.MathUtils.clamp((entryAnim.t - 0.24) / 0.3, 0, 1);
          const easeDown = 1 - Math.pow(1 - handleDown, 3);
          const easeRel = handleRelease * handleRelease * (3 - 2 * handleRelease);
          currentRoom.doorHandlePivot.rotation.z = (easeDown - easeRel) * 0.54;

          // Stage B (0.14 - 1.12s): Smooth ease-in-out inward door leaf swing (+104 deg into room)
          const pDoor = THREE.MathUtils.clamp((entryAnim.t - 0.14) / 0.98, 0, 1);
          const easeDoor =
            pDoor < 0.5 ? 4 * pDoor * pDoor * pDoor : 1 - Math.pow(-2 * pDoor + 2, 3) / 2;
          currentRoom.doorPivot.rotation.y = easeDoor * (Math.PI * 0.58);
        } else {
          const targetDoorAngle = phaseRef.current === 'phase1_read' ? 0 : Math.PI * 0.58;
          currentRoom.doorPivot.rotation.y = THREE.MathUtils.damp(
            currentRoom.doorPivot.rotation.y,
            targetDoorAngle,
            5.2,
            dt,
          );
          currentRoom.doorHandlePivot.rotation.z = THREE.MathUtils.damp(
            currentRoom.doorHandlePivot.rotation.z,
            0,
            10,
            dt,
          );
        }

        // 2. Lifelike NPC breathing (feet stay planted), subtle head motion, eye blink & speech lip-sync
        for (let i = 0; i < currentRoom.npcGroups.length; i++) {
          const n = currentRoom.npcGroups[i];
          const phase = i * 1.73;
          const isTalking = n.isPrimary && speakingRef.current;

          if (n.upperBody) {
            const breath = Math.sin(elapsed * 1.85 + phase);
            n.upperBody.scale.y = 1 + breath * 0.011;
            n.upperBody.scale.z = 1 + breath * 0.014;
            n.upperBody.rotation.x = isTalking ? Math.sin(elapsed * 2.8) * 0.016 : breath * 0.008;
          } else {
            n.group.position.y = n.baseY + Math.sin(elapsed * 1.9 + phase) * 0.005;
          }

          if (n.headGroup) {
            const targetHeadYaw = isTalking
              ? Math.sin(elapsed * 2.2) * 0.085
              : Math.sin(elapsed * 0.65 + phase) * 0.055;
            const targetHeadPitch = isTalking
              ? Math.sin(elapsed * 4.4) * 0.048 - 0.01
              : Math.sin(elapsed * 0.9 + phase) * 0.02;
            const targetHeadRoll = isTalking
              ? Math.sin(elapsed * 1.6) * 0.032
              : Math.sin(elapsed * 0.45 + phase) * 0.016;
            n.headGroup.rotation.y = THREE.MathUtils.damp(n.headGroup.rotation.y, targetHeadYaw, 5.5, dt);
            n.headGroup.rotation.x = THREE.MathUtils.damp(n.headGroup.rotation.x, targetHeadPitch, 6.0, dt);
            n.headGroup.rotation.z = THREE.MathUtils.damp(n.headGroup.rotation.z, targetHeadRoll, 5.0, dt);
          }

          if (n.eyelids && n.eyelids.length > 0) {
            const blinkPeriod = 3.8 + (i % 3) * 0.85;
            const blinkPhase = (elapsed + phase * 1.4) % blinkPeriod;
            const isBlinking = blinkPhase > blinkPeriod - 0.13;
            for (let e = 0; e < n.eyelids.length; e++) {
              n.eyelids[e].visible = isBlinking;
            }
          }

          if (n.mouth) {
            const speechWave =
              Math.abs(Math.sin(elapsed * 13.5)) * 0.65 + Math.abs(Math.sin(elapsed * 21.0 + 0.8)) * 0.35;
            const talkScale = isTalking ? 0.85 + speechWave * 1.75 : 0.72;
            n.mouth.scale.y = THREE.MathUtils.damp(n.mouth.scale.y, talkScale, 15, dt);
          }
        }

        // 3. Dissolution paddles spin
        for (let i = 0; i < currentRoom.spinners.length; i++) {
          currentRoom.spinners[i].rotation.y += dt * 2.2;
        }
      }

      // 4. First-Person Choreographed Walk-Through, Preset Glide, or WASD + Virtual Analog Locomotion
      let entryBobY = 0;
      let entryBobSide = 0;
      let movedDistThisFrame = 0;
      const analog = analogInputRef.current;
      const analogSprinting = analog.mag >= 0.86;
      const isSprintingNow = Boolean(keys.ShiftLeft || keys.ShiftRight || analogSprinting);

      if (analog.mag > 0.05 && glideActive) {
        glideActive = false;
      }

      if (entryAnim.active) {
        entryAnim.t += dt;
        const overviewPose = getPresetPose('overview', stationRef.current.templateId);
        const endAngles = computeYawPitch(
          overviewPose.x,
          EYE_HEIGHT,
          overviewPose.z,
          overviewPose.lookX,
          overviewPose.lookY,
          overviewPose.lookZ,
        );

        // Gently center player facing doorway during 0.0 -> 0.55s, then walk smoothly inside during 0.55 -> 1.65s
        const pAlign = THREE.MathUtils.clamp(entryAnim.t / 0.55, 0, 1);
        const easeAlign = pAlign * pAlign * (3 - 2 * pAlign);

        const pWalk = THREE.MathUtils.clamp((entryAnim.t - 0.55) / (ENTRY_TOTAL_SEC - 0.55), 0, 1);
        const easeWalk = pWalk < 0.5 ? 2 * pWalk * pWalk : 1 - Math.pow(-2 * pWalk + 2, 2) / 2;

        playerX = THREE.MathUtils.lerp(entryAnim.startX, overviewPose.x, Math.max(easeAlign * 0.65, easeWalk));
        playerZ = THREE.MathUtils.lerp(entryAnim.startZ, overviewPose.z, easeWalk);

        const yawDiff = Math.atan2(
          Math.sin(endAngles.yaw - entryAnim.startYaw),
          Math.cos(endAngles.yaw - entryAnim.startYaw),
        );
        yaw = entryAnim.startYaw + yawDiff * easeAlign;
        pitch = THREE.MathUtils.lerp(entryAnim.startPitch, endAngles.pitch, Math.max(easeAlign * 0.4, easeWalk));

        // Synchronized walking head-bob & footsteps as player steps through open door
        if (pWalk > 0 && pWalk < 1) {
          const env = Math.sin(pWalk * Math.PI);
          entryBobY = Math.sin(pWalk * Math.PI * 5) * 0.024 * env;
          entryBobSide = Math.cos(pWalk * Math.PI * 2.5) * 0.01 * env;

          const stepMarks = [0.22, 0.54, 0.84] as const;
          stepMarks.forEach((mark, idx) => {
            if (pWalk >= mark && !entryAnim.stepPlayed[idx]) {
              entryAnim.stepPlayed[idx] = true;
              if (!mutedRef.current) {
                playFootstep({
                  stepIndex: footstepCounter++,
                  surface: getFloorSurfaceForTemplate(stationRef.current.templateId, playerZ),
                  intensity: 0.82,
                  sprinting: false,
                });
              }
            }
          });
        }

        if (entryAnim.t >= ENTRY_TOTAL_SEC) {
          entryAnim.active = false;
          playerX = overviewPose.x;
          playerZ = overviewPose.z;
          yaw = endAngles.yaw;
          pitch = endAngles.pitch;
          onEntryCompleteRef.current?.();
        }
      } else if (glideActive) {
        playerX = THREE.MathUtils.damp(playerX, targetX, 6.2, dt);
        playerZ = THREE.MathUtils.damp(playerZ, targetZ, 6.2, dt);
        const yawDiff = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
        yaw += yawDiff * (1 - Math.exp(-6.5 * dt));
        pitch = THREE.MathUtils.damp(pitch, targetPitch, 6.5, dt);
        velX = 0;
        velZ = 0;

        if (
          Math.hypot(playerX - targetX, playerZ - targetZ) < 0.025 &&
          Math.abs(yawDiff) < 0.015 &&
          Math.abs(pitch - targetPitch) < 0.015
        ) {
          glideActive = false;
        }
      } else if (!modalOpenRef.current && !movementLockedRef.current) {
        const keyF =
          (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
        const keyR =
          (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);

        let moveF = keyF;
        let moveR = keyR;
        let speedScale = 1;

        if (keyF === 0 && keyR === 0 && analog.mag > 0) {
          moveF = analog.y;
          moveR = analog.x;
          speedScale = analogSprinting ? 1 : Math.max(0.35, analog.mag);
        }

        let desiredVx = 0;
        let desiredVz = 0;
        if (Math.abs(moveF) > 0.001 || Math.abs(moveR) > 0.001) {
          const len = Math.hypot(moveF, moveR);
          const nf = moveF / len;
          const nr = moveR / len;
          const speed = (isSprintingNow ? SPRINT_SPEED : WALK_SPEED) * speedScale;

          // Forward horizontal = (-sin(yaw), -cos(yaw)); Right = (cos(yaw), -sin(yaw))
          const sinY = Math.sin(yaw);
          const cosY = Math.cos(yaw);
          desiredVx = (-sinY * nf + cosY * nr) * speed;
          desiredVz = (-cosY * nf - sinY * nr) * speed;
        }

        const dampRate = desiredVx !== 0 || desiredVz !== 0 ? 12 : 14;
        velX = THREE.MathUtils.damp(velX, desiredVx, dampRate, dt);
        velZ = THREE.MathUtils.damp(velZ, desiredVz, dampRate, dt);

        if (currentRoom && (Math.abs(velX) > 0.002 || Math.abs(velZ) > 0.002)) {
          const prevX = playerX;
          const prevZ = playerZ;
          const modeNow = sceneModeRef.current;
          const corrCount = corridorStationsRef.current.length;

          const nextX = playerX + velX * dt;
          if (!isPositionBlocked(nextX, playerZ, currentRoom.colliders, phaseRef.current, modeNow, corrCount)) {
            playerX = nextX;
          } else {
            velX = 0;
          }

          const nextZ = playerZ + velZ * dt;
          if (!isPositionBlocked(playerX, nextZ, currentRoom.colliders, phaseRef.current, modeNow, corrCount)) {
            playerZ = nextZ;
          } else {
            velZ = 0;
          }

          movedDistThisFrame = Math.hypot(playerX - prevX, playerZ - prevZ);
        }
      } else if (movementLockedRef.current) {
        velX = 0;
        velZ = 0;
        glideActive = false;
      }

      // 5. Realistic First-Person Head Bobbing & Distance-Driven Dynamic Footstep SFX
      const horizSpeed = Math.hypot(velX, velZ);
      const actuallyMoving = movedDistThisFrame > 0.001 && horizSpeed > 0.14 && !glideActive && !entryAnim.active;
      const walkingNow = actuallyMoving || entryAnim.active;
      if (walkingNow !== lastWalkingReport) {
        lastWalkingReport = walkingNow;
        setIsWalking(walkingNow);
      }

      let bobY = entryBobY;
      let bobSide = entryBobSide;
      if (actuallyMoving) {
        const speedNorm = Math.min(1.35, horizSpeed / WALK_SPEED);
        walkBobPhase += dt * (horizSpeed * 3.25);
        bobY = Math.sin(walkBobPhase * 2) * 0.026 * Math.min(1.25, speedNorm);
        bobSide = Math.cos(walkBobPhase) * 0.011 * Math.min(1.2, speedNorm);

        // Accumulate real ground distance traveled (prevents phantom steps when blocked by walls/desks)
        strideDistAccum += movedDistThisFrame;
        const strideLength = isSprintingNow && horizSpeed > WALK_SPEED * 1.1 ? 0.80 : 0.66;
        if (strideDistAccum >= strideLength) {
          strideDistAccum -= strideLength;
          if (!mutedRef.current) {
            const surface =
              sceneModeRef.current === 'corridor'
                ? 'tile'
                : getFloorSurfaceForTemplate(stationRef.current.templateId, playerZ);
            playFootstep({
              stepIndex: footstepCounter++,
              surface,
              intensity: THREE.MathUtils.clamp(0.48 + speedNorm * 0.45, 0.45, 1.18),
              sprinting: isSprintingNow && horizSpeed > WALK_SPEED * 1.08,
            });
          }
        }
      } else if (!entryAnim.active) {
        // Gently prime stride accumulator when idle so the very next WASD step responds crisply
        strideDistAccum = Math.min(strideDistAccum, 0.36);
      }

      // Apply exact First-Person POV camera transform
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      camera.position.set(playerX + cosY * bobSide, EYE_HEIGHT + bobY, playerZ - sinY * bobSide);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');

      // 6. Center Crosshair Raycast (throttled ~18fps, works in both Pointer Lock & WASD walking)
      const nowMs = performance.now();
      if (currentRoom && !modalOpenRef.current && nowMs - lastAimCheckTime > 55) {
        lastAimCheckTime = nowMs;
        raycaster.setFromCamera(_centerNdc, camera);
        raycaster.far = INTERACT_REACH;
        const centerHits = raycaster.intersectObjects(currentRoom.clickables, false);
        if (centerHits.length > 0) {
          const hitMesh = centerHits[0].object as THREE.Mesh;
          const meta = hitMesh.userData.interactive as InteractiveMeta | undefined;
          if (meta) {
            currentAimMeta = meta;
            if (pointerLockedNow) {
              highlightMesh(hitMesh);
            }
            if (lastAimId !== meta.id) {
              lastAimId = meta.id;
              setAimTarget(meta);
            }
          }
        } else {
          currentAimMeta = null;
          if (pointerLockedNow) {
            highlightMesh(null);
          }
          if (lastAimId !== null) {
            lastAimId = null;
            setAimTarget(null);
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.clearTimeout(orientResizeTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('pointerlockchange', onPointerLockChangeEvent);
      document.removeEventListener('mousemove', onMouseMoveLocked);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeaveCanvas);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('touchmove', onTouchMovePreventScroll);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      disposeCurrentRoom();
      envTex.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reload 3D Corridor or Station Room dynamically when mode/station/progress changes
  const firstSceneLoadRef = useRef(true);
  const lastLoadedKeyRef = useRef<string>('');
  useEffect(() => {
    const key =
      sceneMode === 'corridor'
        ? `corridor:${activeStationIndex}:${completedStationIds.join(',')}:${corridorStations.map((s) => s.id).join(',')}`
        : `station:${station.id}`;

    if (firstSceneLoadRef.current) {
      firstSceneLoadRef.current = false;
      lastLoadedKeyRef.current = key;
      return;
    }
    if (lastLoadedKeyRef.current === key) return;
    lastLoadedKeyRef.current = key;

    if (sceneMode === 'corridor') {
      sceneApiRef.current?.loadCorridor(corridorStations, activeStationIndex, completedStationIds);
    } else {
      sceneApiRef.current?.loadStation(station, 'door');
    }
  }, [sceneMode, station, corridorStations, activeStationIndex, completedStationIds]);

  // Smoothly walk down the corridor to the active station door when requested from HUD
  useEffect(() => {
    if (corridorWalkTrigger > 0 && sceneMode === 'corridor') {
      sceneApiRef.current?.walkToCorridorStation(activeStationIndex);
    }
  }, [corridorWalkTrigger, sceneMode, activeStationIndex]);

  // Smoothly walk/glide player only when user explicitly clicks a quick viewpoint button
  const firstPresetRef = useRef(true);
  useEffect(() => {
    if (firstPresetRef.current) {
      firstPresetRef.current = false;
      return;
    }
    if (presetTrigger > 0 && sceneMode === 'station') {
      sceneApiRef.current?.setPreset(presetRef.current);
    }
  }, [presetTrigger, sceneMode]);

  // Trigger choreographed smooth 3D door opening & first-person walk-in when entering room from corridor
  const lastHandledEntryRef = useRef(0);
  useEffect(() => {
    if (entryTrigger > 0 && entryTrigger !== lastHandledEntryRef.current && sceneMode === 'station') {
      lastHandledEntryRef.current = entryTrigger;
      sceneApiRef.current?.startDoorEntry();
    }
  }, [entryTrigger, sceneMode]);

  // Clear keys, hover cursor, analog stick & unlock pointer whenever a modal opens
  useEffect(() => {
    if (modalOpen) {
      analogInputRef.current.x = 0;
      analogInputRef.current.y = 0;
      analogInputRef.current.mag = 0;
      sceneApiRef.current?.clearKeys();
      sceneApiRef.current?.clearHover();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }, [modalOpen]);

  // External Pointer Lock toggle button from bottom dock
  useEffect(() => {
    if (lockTrigger > 0) {
      sceneApiRef.current?.requestLock();
    }
  }, [lockTrigger]);

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#243242] text-[#fbf0d4] p-8 text-center">
        <p className="text-lg font-semibold mb-2">Tampilan WebGL 3D Tidak Tersedia di Browser Ini</p>
        <p className="text-sm text-[#e6c3cd] max-w-md">
          Anda tetap dapat menyelesaikan seluruh simulasi OSCE melalui tombol Worksheet, Referensi, Inspeksi Obat, dan Dialog NPC pada panel kontrol di bawah.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#fbf0d4] select-none touch-none">
      {/* Isolated WebGL canvas mount node */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* FIRST-PERSON CENTER CROSSHAIR RETICLE (Transforms into lens / interaction icon when aimed at clickable objects) */}
      {!modalOpen && (sceneMode === 'corridor' || phase !== 'phase3_transition') && !isEnteringRoom && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            {aimTarget ? (
              <div
                className="w-8 h-8 rounded-full border-2 border-[#e6c3cd] flex items-center justify-center shadow-lg transition-all duration-150"
                style={{ backgroundColor: 'rgba(19, 32, 46, 0.78)' }}
              >
                {getInteractionCursorKind(aimTarget.actionType) === 'inspect' ? (
                  <Search className="w-4 h-4 text-[#e6c3cd]" strokeWidth={2.4} />
                ) : getInteractionCursorKind(aimTarget.actionType) === 'talk' ? (
                  <MessageCircle className="w-4 h-4 text-[#e6c3cd]" strokeWidth={2.4} />
                ) : (
                  <Hand className="w-4 h-4 text-[#e6c3cd]" strokeWidth={2.4} />
                )}
              </div>
            ) : (
              <>
                <div
                  className={`rounded-full border transition-all duration-150 ${
                    isWalking
                      ? 'w-2.5 h-2.5 border border-[#fbf0d4]/85'
                      : 'w-2 h-2 border border-[#fbf0d4]/80'
                  }`}
                  style={{ backgroundColor: 'rgba(36, 50, 66, 0.5)' }}
                />
                <div className="absolute w-1 h-1 rounded-full bg-[#fbf0d4]" />
              </>
            )}

            {/* Center Aim Interaction Prompt (Tap-interactive on Mobile & Tablet!) */}
            {aimTarget && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectObject(aimTarget);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto sim-hud-panel absolute top-10 left-1/2 -translate-x-1/2 whitespace-nowrap px-3.5 py-1.5 rounded-lg border-[#ffe0ea] text-white text-center hover:border-white active:scale-95 transition-transform"
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-white">
                  <span className="px-1.5 py-0.5 rounded bg-[#e6c3cd] text-[#13202e] font-mono font-bold text-[10px]">
                    {isMobileOrTablet ? 'TAP' : isPointerLocked ? 'KLIK / E' : 'E'}
                  </span>
                  <span>{aimTarget.label}</span>
                </div>
                <div className="text-[11px] font-medium text-[#f1f5f9] mt-0.5 max-w-[270px] truncate">{aimTarget.subtitle}</div>
              </button>
            )}
          </div>
        </div>
      )}

      {/* MOBILE & TABLET / iPAD VIRTUAL ANALOG JOYSTICK (Hidden while movementLocked or on Desktop) */}
      {isMobileOrTablet &&
        !modalOpen &&
        !isEnteringRoom &&
        !movementLocked &&
        (sceneMode === 'corridor' || phase === 'phase1_read' || phase === 'phase2_work') && (
          <VirtualAnalogStick
            onChange={handleAnalogChange}
            onStart={handleAnalogStart}
            isTablet={device.isTablet}
            bottomOffsetPx={
              device.isLandscape && device.viewportHeight < 480
                ? 14
                : dockCollapsed
                  ? 22
                  : device.isTablet
                    ? 136
                    : 118
            }
          />
        )}

      {/* Corridor Movement Lock Banner during PA Voice Announcement */}
      {movementLocked && sceneMode === 'corridor' && !modalOpen && (
        <div className="pointer-events-none sim-hud-panel absolute top-20 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-lg border-[#ffe0ea] text-white text-center max-w-[92vw]">
          <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#ffe0ea]">
            TEMAN FARMASI · HIMBAUAN SUARA OSCE BERLANGSUNG
          </div>
          <div className="text-xs font-semibold text-white mt-0.5">
            Harap dengarkan himbauan suara hingga selesai — gerak peserta akan terbuka otomatis setelah himbauan berakhir.
          </div>
        </div>
      )}

      {/* MOBILE & TABLET / iPAD RIGHT-HAND TOUCH INTERACT BUTTON (Positioned cleanly above AssistiveTouch orb) */}
      {isMobileOrTablet &&
        aimTarget &&
        !modalOpen &&
        !isEnteringRoom &&
        (sceneMode === 'corridor' || phase === 'phase1_read' || phase === 'phase2_work') && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectObject(aimTarget);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className={`fixed z-30 rounded-full border-2 border-[#13202e] text-[#13202e] bg-[#e6c3cd] active:scale-95 shadow-2xl font-bold flex flex-col items-center justify-center transition-transform select-none touch-none ${
              device.isTablet ? 'w-18 h-18 text-xs' : 'w-15 h-15 text-[11px]'
            }`}
            style={{
              right: device.isTablet ? 'max(1.1rem, env(safe-area-inset-right))' : 'max(0.875rem, env(safe-area-inset-right))',
              bottom: `calc(${
                device.isLandscape && device.viewportHeight < 480
                  ? 84
                  : device.isTablet
                    ? 104
                    : 96
              }px + env(safe-area-inset-bottom))`,
            }}
          >
            <span className="font-mono text-[10px] tracking-wide">TAP</span>
            <span className="leading-tight">Buka</span>
          </button>
        )}

      {/* Pointer Lock Active Banner */}
      {isPointerLocked && !modalOpen && (
        <div className="pointer-events-none sim-hud-panel absolute top-18 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg border-[#ffe0ea] text-[11px] font-semibold text-white">
          Mode First-Person Aktif · WASD Jalan · Shift Lari · Klik / E Interaksi · ESC Lepas Kursor
        </div>
      )}

      {/* Crisp Mouse-Hover Tooltip when unlocked (solid dark surface with inspect/interact icon badge) */}
      {hoverInfo && !isPointerLocked && !modalOpen && !isMobileOrTablet && (
        <div
          className="pointer-events-none sim-hud-panel absolute z-20 px-3 py-2 rounded-lg border-[#ffe0ea] text-white max-w-xs flex items-start gap-2.5"
          style={{
            left: Math.min(hoverInfo.x + 18, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 295),
            top: Math.max(12, hoverInfo.y - 58),
          }}
        >
          <div className="mt-0.5 w-6 h-6 shrink-0 rounded-md bg-[#e6c3cd] text-[#13202e] flex items-center justify-center">
            {getInteractionCursorKind(hoverInfo.actionType) === 'inspect' ? (
              <Search className="w-3.5 h-3.5" strokeWidth={2.5} />
            ) : getInteractionCursorKind(hoverInfo.actionType) === 'talk' ? (
              <MessageCircle className="w-3.5 h-3.5" strokeWidth={2.5} />
            ) : (
              <Hand className="w-3.5 h-3.5" strokeWidth={2.5} />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#ffe0ea] leading-tight">{hoverInfo.label}</div>
            <div className="text-[11px] font-medium text-white mt-0.5 leading-snug">{hoverInfo.subtitle}</div>
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#e6c3cd] mt-1">
              {getInteractionHintText(hoverInfo.actionType)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
