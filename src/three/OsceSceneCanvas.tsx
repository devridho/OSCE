import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PhaseType, StationConfig } from '../types/osce';
import { buildStationRoom, BuiltRoom, InteractiveMeta } from './builders';

export type CameraPreset = 'door' | 'overview' | 'desk' | 'equipment' | 'npc';

interface OsceSceneCanvasProps {
  station: StationConfig;
  phase: PhaseType;
  cameraPreset: CameraPreset;
  npcSpeaking: boolean;
  onSelectObject: (meta: InteractiveMeta) => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  door: { pos: [0, 1.58, 5.15], target: [0, 1.46, 3.65] },
  overview: { pos: [0.35, 2.35, 3.15], target: [0, 1.0, -0.9] },
  desk: { pos: [0.1, 1.62, 1.85], target: [0, 0.85, 0.25] },
  equipment: { pos: [0.2, 1.75, 0.65], target: [0, 1.1, -2.55] },
  npc: { pos: [0.65, 1.56, 1.25], target: [0.1, 1.18, -0.85] },
};

// Reusable scratch objects (Zero GC in render loop)
const _mouse = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

export const OsceSceneCanvas: React.FC<OsceSceneCanvasProps> = ({
  station,
  phase,
  cameraPreset,
  npcSpeaking,
  onSelectObject,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ label: string; subtitle: string; x: number; y: number } | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Refs to synchronize React props into stable WebGL loop without re-creating renderer
  const onSelectRef = useRef(onSelectObject);
  onSelectRef.current = onSelectObject;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const speakingRef = useRef(npcSpeaking);
  speakingRef.current = npcSpeaking;
  const stationRef = useRef(station);
  stationRef.current = station;

  const sceneApiRef = useRef<{
    loadStation: (st: StationConfig) => void;
    setPreset: (preset: CameraPreset) => void;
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
    scene.fog = new THREE.FogExp2(0xdde6ee, 0.032);

    // Mandatory studio environment map via RoomEnvironment on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      52,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      50,
    );
    camera.position.set(0, 1.58, 5.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.minDistance = 0.9;
    controls.maxDistance = 6.2;
    controls.target.set(0, 1.46, 3.65);

    // 3-Point Warm/Cool Studio Clinical Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xb8c5d0, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.25);
    keyLight.position.set(2.4, 4.6, 2.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    rimLight.position.set(-3.2, 2.8, -3.5);
    scene.add(rimLight);

    // Active room container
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

    const loadStation = (st: StationConfig) => {
      disposeCurrentRoom();
      currentRoom = buildStationRoom(st, maxAniso);
      scene.add(currentRoom.root);
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
    };

    // Camera transition state
    let transitionActive = false;
    const setPreset = (preset: CameraPreset) => {
      const p = CAMERA_PRESETS[preset];
      // Adjust NPC preset for Template 7 (doctor stands slightly right-back)
      if (preset === 'npc' && stationRef.current.templateId === 7) {
        _targetPos.set(1.6, 1.56, 0.75);
        _targetLook.set(0.85, 1.28, -1.25);
      } else {
        _targetPos.set(p.pos[0], p.pos[1], p.pos[2]);
        _targetLook.set(p.target[0], p.target[1], p.target[2]);
      }
      transitionActive = true;
    };

    controls.addEventListener('start', () => {
      transitionActive = false;
    });

    sceneApiRef.current = { loadStation, setPreset };
    loadStation(stationRef.current);
    setPreset(cameraPreset);

    // Raycasting with throttling & drag guard
    const raycaster = new THREE.Raycaster();
    let lastHoverTime = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let hoveredMesh: THREE.Mesh | null = null;
    const prevEmissiveHex = new Map<THREE.Mesh, number>();

    const clearHoverHighlight = () => {
      if (hoveredMesh && hoveredMesh.material && !Array.isArray(hoveredMesh.material)) {
        const mat = hoveredMesh.material as THREE.MeshStandardMaterial;
        if (mat.emissive && prevEmissiveHex.has(hoveredMesh)) {
          mat.emissive.setHex(prevEmissiveHex.get(hoveredMesh)!);
        }
      }
      hoveredMesh = null;
      renderer.domElement.style.cursor = 'grab';
    };

    const updateMouse = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45 || !currentRoom) return;
      lastHoverTime = now;
      updateMouse(ev);
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(currentRoom.clickables, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        const meta = hitMesh.userData.interactive as InteractiveMeta | undefined;
        if (meta) {
          if (hoveredMesh !== hitMesh) {
            clearHoverHighlight();
            hoveredMesh = hitMesh;
            if (hitMesh.material && !Array.isArray(hitMesh.material)) {
              const mat = hitMesh.material as THREE.MeshStandardMaterial;
              if (mat.emissive) {
                if (!prevEmissiveHex.has(hitMesh)) {
                  prevEmissiveHex.set(hitMesh, mat.emissive.getHex());
                }
                mat.emissive.setHex(0x0f766e);
              }
            }
          }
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
      clearHoverHighlight();
      setHoverInfo(null);
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownX = ev.clientX;
      pointerDownY = ev.clientY;
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
      if (dist > 6 || !currentRoom) return; // Ignore orbit drag
      updateMouse(ev);
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(currentRoom.clickables, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData.interactive as InteractiveMeta | undefined;
        if (meta) {
          onSelectRef.current(meta);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop with software WebGL afterDraw pacing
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
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (currentRoom) {
        // Smooth door opening when entering Phase 2
        const targetDoorAngle = phaseRef.current === 'phase1_read' ? 0 : -Math.PI * 0.56;
        currentRoom.doorPivot.rotation.y = THREE.MathUtils.damp(
          currentRoom.doorPivot.rotation.y,
          targetDoorAngle,
          5.5,
          dt,
        );

        // NPC gentle idle breathing & lip-sync animation when speaking
        for (let i = 0; i < currentRoom.npcGroups.length; i++) {
          const n = currentRoom.npcGroups[i];
          n.group.position.y = n.baseY + Math.sin(elapsed * 2.1 + i) * 0.008;
          if (n.mouth) {
            const talkScale = n.isPrimary && speakingRef.current ? 1.0 + Math.abs(Math.sin(elapsed * 16)) * 2.2 : 1.0;
            n.mouth.scale.y = THREE.MathUtils.damp(n.mouth.scale.y, talkScale, 14, dt);
          }
        }

        // Dissolution tester paddles rotation
        for (let i = 0; i < currentRoom.spinners.length; i++) {
          currentRoom.spinners[i].rotation.y += dt * 2.2;
        }
      }

      // Smooth damped camera preset transitions
      if (transitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 5.5, dt);
        if (camera.position.distanceTo(_targetPos) < 0.03 && controls.target.distanceTo(_targetLook) < 0.03) {
          transitionActive = false;
        }
      }

      controls.update();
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
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeCurrentRoom();
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reload 3D room dynamically when station changes (Data-Driven architecture)
  useEffect(() => {
    sceneApiRef.current?.loadStation(station);
  }, [station]);

  // Smoothly glide camera when preset changes
  useEffect(() => {
    sceneApiRef.current?.setPreset(cameraPreset);
  }, [cameraPreset, station.id]);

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

      {/* Crisp hover tooltip (solid rgba surface, no backdrop-filter over WebGL) */}
      {hoverInfo && (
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
