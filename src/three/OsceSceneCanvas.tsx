import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PhaseType, StationConfig } from '../types/osce';
import { getFloorSurfaceForTemplate, playFootstep, unlockAudioContext } from '../utils/sound';
import { buildStationRoom, BuiltRoom, ColliderBox, InteractiveMeta } from './builders';

export type CameraPreset = 'door' | 'overview' | 'desk' | 'equipment' | 'npc';

interface OsceSceneCanvasProps {
  station: StationConfig;
  phase: PhaseType;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  entryTrigger: number;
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
): boolean {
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
  station,
  phase,
  cameraPreset,
  presetTrigger,
  entryTrigger,
  npcSpeaking,
  modalOpen,
  muted,
  lockTrigger,
  onSelectObject,
  onEntryComplete,
  onPointerLockChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ label: string; subtitle: string; x: number; y: number } | null>(null);
  const [aimTarget, setAimTarget] = useState<InteractiveMeta | null>(null);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [isWalking, setIsWalking] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // Refs synced from React props into stable WebGL loop
  const onSelectRef = useRef(onSelectObject);
  onSelectRef.current = onSelectObject;
  const onEntryCompleteRef = useRef(onEntryComplete);
  onEntryCompleteRef.current = onEntryComplete;
  const onLockChangeRef = useRef(onPointerLockChange);
  onLockChangeRef.current = onPointerLockChange;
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
  const presetRef = useRef(cameraPreset);
  presetRef.current = cameraPreset;

  const sceneApiRef = useRef<{
    loadStation: (st: StationConfig, initialPreset: CameraPreset) => void;
    setPreset: (preset: CameraPreset) => void;
    startDoorEntry: () => void;
    clearKeys: () => void;
    requestLock: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL guard (probe renderer string, never UA)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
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
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdde6ee);
    scene.fog = new THREE.FogExp2(0xdde6ee, 0.028);

    // Mandatory studio environment map via RoomEnvironment on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // First-Person Perspective Camera (YXZ Euler for natural FPS Yaw/Pitch)
    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.08,
      50,
    );
    camera.rotation.order = 'YXZ';

    // 3-Point Warm/Cool Studio Clinical Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xb8c5d0, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.25);
    keyLight.position.set(2.4, 4.6, 2.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    rimLight.position.set(-3.2, 2.8, -3.5);
    scene.add(rimLight);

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

    const loadStation = (st: StationConfig, initialPreset: CameraPreset) => {
      disposeCurrentRoom();
      currentRoom = buildStationRoom(st, maxAniso);
      // Rest station starts inside with door open; exam stations start outside with door closed
      currentRoom.doorPivot.rotation.y = st.isRestStation ? Math.PI * 0.58 : 0;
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
      if (modalOpenRef.current) return;
      try {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        } else {
          renderer.domElement.requestPointerLock?.();
        }
      } catch {
        // Pointer lock may be blocked in restricted contexts; drag-to-look remains active
      }
    };

    sceneApiRef.current = { loadStation, setPreset, startDoorEntry, clearKeys, requestLock };
    loadStation(stationRef.current, presetRef.current);

    // =========================================================================
    // RAYCASTING, HOVER HIGHLIGHT & AIM RETICLE
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    let hoveredMesh: THREE.Mesh | null = null;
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
          mat.emissive.setHex(0x0f766e);
        }
      }
    };

    // =========================================================================
    // INPUT LISTENERS (WASD + ARROW + E + DRAG-LOOK + POINTER LOCK)
    // =========================================================================
    let isDragging = false;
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
      isDragging = false;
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
      // In Pointer Lock mode, Left Click directly interacts with center crosshair target
      if (pointerLockedNow) {
        if (ev.button === 0 && currentAimMeta) {
          document.exitPointerLock?.();
          onSelectRef.current(currentAimMeta);
        }
        return;
      }
      isDragging = true;
      dragStartX = ev.clientX;
      dragStartY = ev.clientY;
      lastDragX = ev.clientX;
      lastDragY = ev.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (pointerLockedNow || modalOpenRef.current) return;

      if (isDragging) {
        const dx = ev.clientX - lastDragX;
        const dy = ev.clientY - lastDragY;
        lastDragX = ev.clientX;
        lastDragY = ev.clientY;
        if (Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY) > 3) {
          glideActive = false;
          yaw -= dx * 0.0042;
          pitch = THREE.MathUtils.clamp(pitch - dy * 0.0036, -1.22, 1.22);
          setHoverInfo(null);
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverTime < 45 || !currentRoom) return;
      lastHoverTime = now;

      updateMouseNdc(ev);
      raycaster.setFromCamera(_mouse, camera);
      raycaster.far = 7.5;
      const hits = raycaster.intersectObjects(currentRoom.clickables, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const meta = hitMesh.userData.interactive as InteractiveMeta | undefined;
        if (meta) {
          highlightMesh(hitMesh);
          renderer.domElement.style.cursor = 'pointer';
          const rect = container.getBoundingClientRect();
          setHoverInfo({
            label: meta.label,
            subtitle: meta.subtitle,
            x: ev.clientX - rect.left,
            y: ev.clientY - rect.top,
          });
          return;
        }
      }
      highlightMesh(null);
      renderer.domElement.style.cursor = 'grab';
      setHoverInfo(null);
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (pointerLockedNow) return;
      const wasDragging = isDragging;
      isDragging = false;
      renderer.domElement.style.cursor = 'grab';
      if (!wasDragging || !currentRoom || modalOpenRef.current) return;

      const dist = Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY);
      if (dist > 6) return; // Dragged to look around, not a click

      updateMouseNdc(ev);
      raycaster.setFromCamera(_mouse, camera);
      raycaster.far = 7.5;
      const hits = raycaster.intersectObjects(currentRoom.clickables, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.interactive as InteractiveMeta | undefined;
        if (meta) {
          onSelectRef.current(meta);
        }
      }
    };

    const onDoubleClick = () => {
      if (!modalOpenRef.current && !pointerLockedNow) {
        requestLock();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('pointerlockchange', onPointerLockChangeEvent);
    document.addEventListener('mousemove', onMouseMoveLocked);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.style.cursor = 'grab';

    // Resize listener
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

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

        // 2. NPC gentle breathing & lip-sync
        for (let i = 0; i < currentRoom.npcGroups.length; i++) {
          const n = currentRoom.npcGroups[i];
          n.group.position.y = n.baseY + Math.sin(elapsed * 2.1 + i) * 0.008;
          if (n.mouth) {
            const talkScale = n.isPrimary && speakingRef.current ? 1.0 + Math.abs(Math.sin(elapsed * 16)) * 2.2 : 1.0;
            n.mouth.scale.y = THREE.MathUtils.damp(n.mouth.scale.y, talkScale, 14, dt);
          }
        }

        // 3. Dissolution paddles spin
        for (let i = 0; i < currentRoom.spinners.length; i++) {
          currentRoom.spinners[i].rotation.y += dt * 2.2;
        }
      }

      // 4. First-Person Choreographed Walk-Through, Preset Glide, or WASD Locomotion
      let entryBobY = 0;
      let entryBobSide = 0;
      let movedDistThisFrame = 0;
      const isSprintingNow = Boolean(keys.ShiftLeft || keys.ShiftRight);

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
      } else if (!modalOpenRef.current) {
        const moveF =
          (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
        const moveR =
          (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);

        let desiredVx = 0;
        let desiredVz = 0;
        if (moveF !== 0 || moveR !== 0) {
          const len = Math.hypot(moveF, moveR);
          const nf = moveF / len;
          const nr = moveR / len;
          const speed = isSprintingNow ? SPRINT_SPEED : WALK_SPEED;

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

          const nextX = playerX + velX * dt;
          if (!isPositionBlocked(nextX, playerZ, currentRoom.colliders, phaseRef.current)) {
            playerX = nextX;
          } else {
            velX = 0;
          }

          const nextZ = playerZ + velZ * dt;
          if (!isPositionBlocked(playerX, nextZ, currentRoom.colliders, phaseRef.current)) {
            playerZ = nextZ;
          } else {
            velZ = 0;
          }

          movedDistThisFrame = Math.hypot(playerX - prevX, playerZ - prevZ);
        }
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
            const surface = getFloorSurfaceForTemplate(stationRef.current.templateId, playerZ);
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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChangeEvent);
      document.removeEventListener('mousemove', onMouseMoveLocked);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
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

  // Reload 3D room dynamically when station changes (Data-Driven architecture)
  const firstStationLoadRef = useRef(true);
  useEffect(() => {
    if (firstStationLoadRef.current) {
      firstStationLoadRef.current = false;
      return;
    }
    sceneApiRef.current?.loadStation(station, station.isRestStation ? 'overview' : 'door');
  }, [station]);

  // Smoothly walk/glide player only when user explicitly clicks a quick viewpoint button
  const firstPresetRef = useRef(true);
  useEffect(() => {
    if (firstPresetRef.current) {
      firstPresetRef.current = false;
      return;
    }
    if (presetTrigger > 0) {
      sceneApiRef.current?.setPreset(presetRef.current);
    }
  }, [presetTrigger]);

  // Trigger choreographed smooth 3D door opening & first-person walk-in on Phase 1 -> Phase 2
  useEffect(() => {
    if (entryTrigger > 0) {
      sceneApiRef.current?.startDoorEntry();
    }
  }, [entryTrigger]);

  // Clear keys & unlock pointer whenever a modal opens
  useEffect(() => {
    if (modalOpen) {
      sceneApiRef.current?.clearKeys();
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
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-100 p-8 text-center">
        <p className="text-lg font-semibold mb-2">Tampilan WebGL 3D Tidak Tersedia di Browser Ini</p>
        <p className="text-sm text-slate-400 max-w-md">
          Anda tetap dapat menyelesaikan seluruh simulasi OSCE melalui tombol Worksheet, Referensi, Inspeksi Obat, dan Dialog NPC pada panel kontrol di bawah.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-200 select-none">
      {/* Isolated WebGL canvas mount node */}
      <div ref={mountRef} className="w-full h-full" />

      {/* FIRST-PERSON CENTER CROSSHAIR RETICLE (Minimal, static, zero pulsing dots) */}
      {!modalOpen && phase !== 'phase3_transition' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div
              className={`rounded-full border transition-all duration-150 ${
                aimTarget
                  ? 'w-5 h-5 border-2 border-teal-300'
                  : isWalking
                    ? 'w-2.5 h-2.5 border border-white/80'
                    : 'w-2 h-2 border border-white/75'
              }`}
              style={{
                backgroundColor: aimTarget ? 'rgba(20, 184, 166, 0.25)' : 'rgba(15, 23, 42, 0.45)',
              }}
            />
            <div
              className={`absolute w-1 h-1 rounded-full ${
                aimTarget ? 'bg-teal-300' : 'bg-white'
              }`}
            />

            {/* Center Aim Interaction Prompt */}
            {aimTarget && (
              <div
                className="absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1.5 rounded-lg border border-teal-500/60 text-white shadow-lg text-center"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-teal-300">
                  <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white font-mono text-[10px]">
                    {isPointerLocked ? 'KLIK / E' : 'E'}
                  </span>
                  <span>{aimTarget.label}</span>
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5 max-w-[260px] truncate">{aimTarget.subtitle}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pointer Lock Active Banner (top-center subtle cue so user knows ESC unlocks cursor) */}
      {isPointerLocked && !modalOpen && (
        <div
          className="pointer-events-none absolute top-18 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg border border-teal-500/50 text-[11px] font-medium text-teal-100 shadow"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
        >
          Mode First-Person Aktif · WASD Jalan · Shift Lari · Klik / E Interaksi · ESC Lepas Kursor
        </div>
      )}

      {/* Crisp Mouse-Hover Tooltip when unlocked (solid rgba surface, no backdrop-filter over WebGL) */}
      {hoverInfo && !isPointerLocked && !modalOpen && (
        <div
          className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg border border-teal-500/40 text-white shadow-lg max-w-xs"
          style={{
            left: Math.min(hoverInfo.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 280),
            top: Math.max(12, hoverInfo.y - 54),
            backgroundColor: 'rgba(15, 23, 42, 0.94)',
          }}
        >
          <div className="text-xs font-semibold text-teal-300 leading-tight">{hoverInfo.label}</div>
          <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{hoverInfo.subtitle}</div>
        </div>
      )}
    </div>
  );
};
