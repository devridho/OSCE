import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Crosshair,
  DoorOpen,
  Droplets,
  Eye,
  FileText,
  HelpCircle,
  Home,
  Info,
  LayoutGrid,
  Lock,
  Mic,
  Monitor,
  Navigation,
  RotateCcw,
  ShieldCheck,
  UserRound,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { CameraPreset } from '../three/OsceSceneCanvas';
import { StationConfig } from '../types/osce';

interface AssistiveTouchHudProps {
  mode: 'corridor' | 'station';
  isMobileOrTablet: boolean;
  isPointerLocked: boolean;
  corridorMovementLocked: boolean;
  corridorReadingActive: boolean;
  activeCorridorStation: StationConfig;
  examQueue: StationConfig[];
  unlockedStationIndex: number;
  completedStationIds: string[];
  currentStation: StationConfig;
  cameraPreset: CameraPreset;
  washedHands: boolean;
  apdCount: number;
  hasGatheredNpcInfo: boolean;
  floatingCalcOpen: boolean;
  infoPanelOpen: boolean;
  unreadInfoCount: number;
  hasAnnouncement: boolean;
  isAnnouncing: boolean;
  muted: boolean;
  hasResults: boolean;
  externalOpenToggleSignal: number;
  onTogglePointerLock: () => void;
  onWalkToActiveDoor: () => void;
  onOpenDoorQuestion: (idx: number) => void;
  onLockedStationClick: (stationNumber: number) => void;
  onEnterRoom: () => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onOpenStationQuestion: () => void;
  onWashHands: () => void;
  onOpenApd: () => void;
  onOpenReference: () => void;
  onToggleCalculator: () => void;
  onOpenNpc: () => void;
  onOpenWorksheet: () => void;
  onFinishRestStation: () => void;
  onToggleInfoPanel: () => void;
  onReplayAnnouncement: () => void;
  onToggleMute: () => void;
  onOpenTutorial: () => void;
  onExit: () => void;
}

type SubMenu = 'main' | 'camera' | 'stations';

const ORB_SIZE = 54;
const EDGE_MARGIN = 14;

export const AssistiveTouchHud: React.FC<AssistiveTouchHudProps> = ({
  mode,
  isMobileOrTablet,
  isPointerLocked,
  corridorMovementLocked,
  corridorReadingActive,
  activeCorridorStation,
  examQueue,
  unlockedStationIndex,
  completedStationIds,
  currentStation,
  cameraPreset,
  washedHands,
  apdCount,
  hasGatheredNpcInfo,
  floatingCalcOpen,
  infoPanelOpen,
  unreadInfoCount,
  hasAnnouncement,
  isAnnouncing,
  muted,
  hasResults,
  externalOpenToggleSignal,
  onTogglePointerLock,
  onWalkToActiveDoor,
  onOpenDoorQuestion,
  onLockedStationClick,
  onEnterRoom,
  onSelectCameraPreset,
  onOpenStationQuestion,
  onWashHands,
  onOpenApd,
  onOpenReference,
  onToggleCalculator,
  onOpenNpc,
  onOpenWorksheet,
  onFinishRestStation,
  onToggleInfoPanel,
  onReplayAnnouncement,
  onToggleMute,
  onOpenTutorial,
  onExit,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [subMenu, setSubMenu] = useState<SubMenu>('main');
  const getViewportBounds = () => {
    if (typeof window === 'undefined') return { w: 1024, h: 768 };
    const w = window.visualViewport?.width || window.innerWidth;
    const h = window.visualViewport?.height || window.innerHeight;
    return { w, h };
  };

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const { w, h } = getViewportBounds();
    return {
      x: Math.max(EDGE_MARGIN, w - ORB_SIZE - EDGE_MARGIN),
      y: Math.max(84, h - ORB_SIZE - 26),
    };
  });
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  // Sync external keyboard shortcut (H) to toggle AssistiveTouch menu
  const lastToggleRef = useRef(externalOpenToggleSignal);
  useEffect(() => {
    if (externalOpenToggleSignal !== lastToggleRef.current) {
      lastToggleRef.current = externalOpenToggleSignal;
      setExpanded((prev) => {
        const next = !prev;
        if (!next) setSubMenu('main');
        return next;
      });
    }
  }, [externalOpenToggleSignal]);

  // Reset submenu when switching corridor <-> station
  useEffect(() => {
    setSubMenu('main');
  }, [mode]);

  // Keep orb safely inside visualViewport on resize, iOS Safari toolbar collapse, and tablet/phone rotation
  useEffect(() => {
    let timer = 0;
    const clampOrb = () => {
      const { w, h } = getViewportBounds();
      setPos((prev) => {
        const maxX = Math.max(EDGE_MARGIN, w - ORB_SIZE - EDGE_MARGIN);
        const maxY = Math.max(76, h - ORB_SIZE - 20);
        const snappedX = prev.x + ORB_SIZE / 2 < w / 2 ? EDGE_MARGIN : maxX;
        return {
          x: Math.min(Math.max(EDGE_MARGIN, snappedX), maxX),
          y: Math.min(Math.max(76, prev.y), maxY),
        };
      });
    };
    const onOrientation = () => {
      clampOrb();
      window.clearTimeout(timer);
      timer = window.setTimeout(clampOrb, 180);
    };
    window.addEventListener('resize', clampOrb);
    window.addEventListener('orientationchange', onOrientation);
    window.visualViewport?.addEventListener('resize', clampOrb);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', clampOrb);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', clampOrb);
    };
  }, []);

  const handleOrbPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
  };

  const handleOrbPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (!dragRef.current.moved && Math.hypot(dx, dy) > 7) {
      dragRef.current.moved = true;
      setIsDragging(true);
    }
    if (dragRef.current.moved) {
      const { w, h } = getViewportBounds();
      const maxX = Math.max(EDGE_MARGIN, w - ORB_SIZE - EDGE_MARGIN);
      const maxY = Math.max(76, h - ORB_SIZE - 20);
      setPos({
        x: Math.min(Math.max(EDGE_MARGIN, dragRef.current.originX + dx), maxX),
        y: Math.min(Math.max(76, dragRef.current.originY + dy), maxY),
      });
    }
  };

  const handleOrbPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    const wasDrag = dragRef.current.moved;
    dragRef.current = null;
    setIsDragging(false);

    if (wasDrag) {
      const { w, h } = getViewportBounds();
      const maxX = Math.max(EDGE_MARGIN, w - ORB_SIZE - EDGE_MARGIN);
      const maxY = Math.max(76, h - ORB_SIZE - 20);
      setPos((prev) => ({
        x: prev.x + ORB_SIZE / 2 < w / 2 ? EDGE_MARGIN : maxX,
        y: Math.min(Math.max(76, prev.y), maxY),
      }));
    } else {
      setSubMenu('main');
      setExpanded(true);
    }
  };

  const runAndClose = (fn: () => void) => {
    fn();
    setExpanded(false);
    setSubMenu('main');
  };

  const renderIconButton = (opts: {
    key: string;
    icon: React.ReactNode;
    label: string;
    title: string;
    onClick: () => void;
    active?: boolean;
    accent?: boolean;
    done?: boolean;
    disabled?: boolean;
    badge?: string | number;
  }) => {
    const toneClass = opts.disabled
      ? 'bg-white/5 text-white/30 border-white/10'
      : opts.accent
        ? 'bg-[#e6c3cd] text-[#13202e] border-white/85 group-hover:bg-[#f1d6de] shadow-md'
        : opts.done
          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-300/60 group-hover:bg-emerald-500/35'
          : opts.active
            ? 'bg-[#4f6d8c] text-white border-[#ffe0ea] group-hover:bg-[#5e7fa1]'
            : 'bg-white/12 text-white border-white/25 group-hover:bg-white/22 group-hover:border-[#e6c3cd]/80';

    return (
      <button
        key={opts.key}
        type="button"
        disabled={opts.disabled}
        title={opts.title}
        aria-label={opts.title}
        onClick={(e) => {
          e.stopPropagation();
          if (opts.disabled) return;
          opts.onClick();
        }}
        className={`group flex flex-col items-center gap-1 w-[74px] py-0.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe0ea] ${
          opts.disabled ? 'cursor-not-allowed' : 'cursor-pointer active:scale-95 transition-transform'
        }`}
      >
        <span
          className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center transition-colors duration-150 ${toneClass}`}
        >
          {opts.icon}
          {opts.badge !== undefined && opts.badge !== 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e6c3cd] text-[#13202e] text-[10px] font-mono font-extrabold flex items-center justify-center shadow">
              {opts.badge}
            </span>
          )}
        </span>
        <span
          className={`text-[10px] font-semibold leading-tight text-center line-clamp-2 w-full px-0.5 ${
            opts.disabled ? 'text-white/35' : 'text-white/95'
          }`}
        >
          {opts.label}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Click-outside backdrop when AssistiveTouch menu is open */}
      {expanded && (
        <div
          className="fixed inset-0 z-30 bg-[#0b121c]/25"
          onPointerDown={(e) => {
            e.stopPropagation();
            setExpanded(false);
            setSubMenu('main');
          }}
        />
      )}

      {/* COLLAPSED ASSISTIVE TOUCH FLOATING ORB (#e6c3cd) */}
      {!expanded && (
        <button
          type="button"
          onPointerDown={handleOrbPointerDown}
          onPointerMove={handleOrbPointerMove}
          onPointerUp={handleOrbPointerUp}
          onPointerCancel={handleOrbPointerUp}
          title="Menu Kontrol OSCE Teman Farmasi (Ketuk untuk buka, seret untuk pindah posisi)"
          aria-label="Buka Menu Kontrol AssistiveTouch OSCE Teman Farmasi"
          style={{
            left: `${pos.x}px`,
            top: `${pos.y}px`,
            width: `${ORB_SIZE}px`,
            height: `${ORB_SIZE}px`,
            touchAction: 'none',
            backgroundColor: '#e6c3cd',
          }}
          className={`fixed z-30 rounded-[18px] border-2 border-white/90 shadow-[0_8px_24px_rgba(0,0,0,0.42)] flex items-center justify-center overflow-visible select-none p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe0ea] ${
            isDragging ? 'scale-105 cursor-grabbing opacity-95' : 'cursor-grab hover:scale-105 transition-all duration-200'
          }`}
        >
          <svg
            viewBox="0 0 64 64"
            className="w-8 h-8 pointer-events-none select-none"
            fill="none"
            aria-hidden="true"
          >
            {/* Top slider line + left circle */}
            <line x1="12" y1="18" x2="52" y2="18" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="24" cy="18" r="5.5" fill="#e6c3cd" stroke="#ffffff" strokeWidth="4.5" />
            {/* Middle slider line + right circle */}
            <line x1="12" y1="32" x2="52" y2="32" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="40" cy="32" r="5.5" fill="#e6c3cd" stroke="#ffffff" strokeWidth="4.5" />
            {/* Bottom slider line + left circle */}
            <line x1="12" y1="46" x2="52" y2="46" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="24" cy="46" r="5.5" fill="#e6c3cd" stroke="#ffffff" strokeWidth="4.5" />
          </svg>

          {/* Subtle status dot for unread proctor info or active announcement */}
          {(unreadInfoCount > 0 || isAnnouncing || (mode === 'corridor' && corridorReadingActive && !corridorMovementLocked)) && (
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#233142] border-2 border-white" />
          )}
        </button>
      )}

      {/* EXPANDED ASSISTIVE TOUCH MENU — RESPONSIVE CENTERED SO IT NEVER CLIPS ON ANY DEVICE */}
      {expanded && (
        <div
          className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center p-3 sm:p-4"
          style={{
            paddingTop: 'max(4.5rem, env(safe-area-inset-top))',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'rgba(16, 25, 38, 0.93)',
              backdropFilter: 'blur(18px)',
            }}
            className="pointer-events-auto w-full max-w-[min(92vw,308px)] max-h-[82dvh] rounded-3xl border border-[#e6c3cd]/75 shadow-[0_18px_46px_rgba(0,0,0,0.58)] p-3.5 flex flex-col gap-3 select-none overflow-y-auto overscroll-contain"
          >
          {/* Minimal header bar */}
          <div className="flex items-center justify-between gap-1.5 min-h-[24px] px-0.5 shrink-0">
            {subMenu !== 'main' ? (
              <button
                type="button"
                onClick={() => setSubMenu('main')}
                title="Kembali"
                aria-label="Kembali ke menu utama"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-[#e6c3cd] ml-1 shrink-0" aria-hidden="true" />
            )}

            <span className="text-[11px] font-mono font-bold text-[#ffe0ea] truncate text-center flex-1">
              {subMenu === 'camera'
                ? 'Sudut Kamera'
                : subMenu === 'stations'
                  ? 'Daftar Station 1–10'
                  : mode === 'corridor'
                    ? `Menu Lorong · S${activeCorridorStation.stationNumber}`
                    : `Menu Station ${currentStation.stationNumber}`}
            </span>

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setSubMenu('main');
              }}
              title="Tutup Menu"
              aria-label="Tutup Menu AssistiveTouch"
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* SUBMENU: 10-STATION CORRIDOR GRID */}
          {subMenu === 'stations' && mode === 'corridor' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-5 gap-2 place-items-center">
                {examQueue.map((st, idx) => {
                  const isDone = completedStationIds.includes(st.id) || idx < unlockedStationIndex;
                  const isActive = idx === unlockedStationIndex;
                  const sideTag = idx % 2 === 0 ? 'Kiri' : 'Kanan';
                  return (
                    <button
                      key={st.id}
                      type="button"
                      disabled={corridorMovementLocked}
                      title={`Station ${st.stationNumber} (${sideTag})${isDone ? ' · Selesai' : isActive ? ' · Aktif' : ' · Terkunci'}`}
                      aria-label={`Station ${st.stationNumber}`}
                      onClick={() => {
                        if (corridorMovementLocked) return;
                        if (isActive) {
                          runAndClose(() => onOpenDoorQuestion(idx));
                        } else if (idx > unlockedStationIndex) {
                          onLockedStationClick(st.stationNumber);
                        }
                      }}
                      className={`w-11 h-12 rounded-xl border font-mono text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-all ${
                        isActive
                          ? 'bg-[#e6c3cd] text-[#13202e] border-white shadow'
                          : isDone
                            ? 'bg-[#4f6d8c] text-white border-[#9bb5cf]'
                            : 'bg-white/8 text-white/60 border-white/15'
                      } ${corridorMovementLocked ? 'opacity-45 cursor-not-allowed' : 'active:scale-95'}`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : !isActive ? (
                        <Lock className="w-2.5 h-2.5" />
                      ) : null}
                      <span>S{st.stationNumber}</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-[10px] text-white/75 text-center font-mono">
                Ganjil: Sisi Kiri · Genap: Sisi Kanan
              </div>
            </div>
          )}

          {/* SUBMENU: STATION CAMERA ANGLES */}
          {subMenu === 'camera' && mode === 'station' && (
            <div className="grid grid-cols-3 gap-x-1.5 gap-y-2.5 place-items-center">
              {renderIconButton({
                key: 'cam-overview',
                icon: <Eye className="w-5 h-5" />,
                label: 'Ruangan',
                title: 'Kamera Ruangan',
                active: cameraPreset === 'overview',
                onClick: () => runAndClose(() => onSelectCameraPreset('overview')),
              })}
              {renderIconButton({
                key: 'cam-desk',
                icon: <Monitor className="w-5 h-5" />,
                label: 'Meja Obat',
                title: 'Kamera Meja Obat',
                active: cameraPreset === 'desk',
                onClick: () => runAndClose(() => onSelectCameraPreset('desk')),
              })}
              {renderIconButton({
                key: 'cam-equip',
                icon: <Wrench className="w-5 h-5" />,
                label: 'Alat / Rak',
                title: 'Kamera Alat / Rak',
                active: cameraPreset === 'equipment',
                onClick: () => runAndClose(() => onSelectCameraPreset('equipment')),
              })}
              {currentStation.hasMicInteraction &&
                renderIconButton({
                  key: 'cam-npc',
                  icon: <UserRound className="w-5 h-5" />,
                  label: 'Pasien NPC',
                  title: 'Kamera NPC / Pasien',
                  active: cameraPreset === 'npc',
                  onClick: () => runAndClose(() => onSelectCameraPreset('npc')),
                })}
              {!isMobileOrTablet &&
                renderIconButton({
                  key: 'cam-pov',
                  icon: <Crosshair className="w-5 h-5" />,
                  label: isPointerLocked ? 'POV Aktif' : 'Mode POV',
                  title: isPointerLocked ? 'POV Aktif (ESC)' : 'Mode POV First-Person',
                  accent: isPointerLocked,
                  onClick: () => runAndClose(onTogglePointerLock),
                })}
            </div>
          )}

          {/* MAIN GRID: CORRIDOR MODE */}
          {subMenu === 'main' && mode === 'corridor' && (
            <div className="grid grid-cols-3 gap-x-1.5 gap-y-2.5 place-items-center">
              {renderIconButton({
                key: 'corridor-nav',
                icon: <Navigation className="w-5 h-5" />,
                label: `Ke Pintu S${activeCorridorStation.stationNumber}`,
                title: corridorMovementLocked
                  ? 'Menunggu himbauan selesai'
                  : `Arahkan ke Pintu Station ${activeCorridorStation.stationNumber}`,
                disabled: corridorMovementLocked,
                onClick: () => runAndClose(onWalkToActiveDoor),
              })}
              {renderIconButton({
                key: 'corridor-read',
                icon: <FileText className="w-5 h-5" />,
                label: 'Baca Soal',
                title: corridorMovementLocked
                  ? 'Dengarkan himbauan pengawas'
                  : `Baca Soal di Pintu Station ${activeCorridorStation.stationNumber}`,
                accent: !corridorMovementLocked,
                disabled: corridorMovementLocked,
                onClick: () => runAndClose(() => onOpenDoorQuestion(unlockedStationIndex)),
              })}
              {renderIconButton({
                key: 'corridor-enter',
                icon: <DoorOpen className="w-5 h-5" />,
                label: 'Masuk Ruang',
                title:
                  corridorReadingActive && !corridorMovementLocked
                    ? `Masuk Ruangan Station ${activeCorridorStation.stationNumber}`
                    : 'Baca soal di pintu terlebih dahulu',
                active: corridorReadingActive && !corridorMovementLocked,
                disabled: !corridorReadingActive || corridorMovementLocked,
                onClick: () => runAndClose(onEnterRoom),
              })}
              {renderIconButton({
                key: 'corridor-grid',
                icon: <LayoutGrid className="w-5 h-5" />,
                label: 'Station 1–10',
                title: 'Daftar Station 1–10',
                onClick: () => setSubMenu('stations'),
              })}
              {renderIconButton({
                key: 'corridor-info',
                icon: <Info className="w-5 h-5" />,
                label: 'Informasi',
                title: 'Informasi Pengawas OSCE',
                active: infoPanelOpen,
                badge: unreadInfoCount > 0 ? (unreadInfoCount > 9 ? '9+' : unreadInfoCount) : undefined,
                onClick: () => runAndClose(onToggleInfoPanel),
              })}
              {renderIconButton({
                key: 'corridor-replay',
                icon: <RotateCcw className="w-5 h-5" />,
                label: 'Putar Ulang',
                title: 'Putar Ulang Himbauan Pengawas',
                disabled: !hasAnnouncement,
                active: isAnnouncing,
                onClick: () => runAndClose(onReplayAnnouncement),
              })}
              {!isMobileOrTablet &&
                renderIconButton({
                  key: 'corridor-pov',
                  icon: <Crosshair className="w-5 h-5" />,
                  label: isPointerLocked ? 'POV Aktif' : 'Mode POV',
                  title: isPointerLocked ? 'POV Aktif (ESC)' : 'Mode POV First-Person',
                  accent: isPointerLocked,
                  onClick: () => runAndClose(onTogglePointerLock),
                })}
              {renderIconButton({
                key: 'corridor-tutorial',
                icon: <HelpCircle className="w-5 h-5" />,
                label: 'Panduan',
                title: 'Panduan Cara Berjalan (Desktop & Tablet)',
                onClick: () => runAndClose(onOpenTutorial),
              })}
              {renderIconButton({
                key: 'corridor-mute',
                icon: muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />,
                label: muted ? 'Suara Mati' : 'Suara Aktif',
                title: muted ? 'Aktifkan Suara' : 'Matikan Suara',
                active: !muted,
                onClick: () => onToggleMute(),
              })}
              {renderIconButton({
                key: 'corridor-exit',
                icon: <Home className="w-5 h-5" />,
                label: hasResults ? 'Rapor' : 'Keluar',
                title: hasResults ? 'Lihat Rapor OSCE' : 'Kembali ke Lobby',
                onClick: () => runAndClose(onExit),
              })}
            </div>
          )}

          {/* MAIN GRID: REST STATION MODE */}
          {subMenu === 'main' && mode === 'station' && currentStation.isRestStation && (
            <div className="grid grid-cols-3 gap-x-1.5 gap-y-2.5 place-items-center">
              {renderIconButton({
                key: 'rest-calc',
                icon: <Calculator className="w-5 h-5" />,
                label: 'Kalkulator',
                title: 'Kalkulator Scientific',
                accent: floatingCalcOpen,
                onClick: () => runAndClose(onToggleCalculator),
              })}
              {renderIconButton({
                key: 'rest-next',
                icon: <ArrowRight className="w-5 h-5" />,
                label: 'Selesai',
                title: 'Selesai Istirahat & Kembali ke Lorong',
                accent: true,
                onClick: () => runAndClose(onFinishRestStation),
              })}
              {renderIconButton({
                key: 'rest-cam',
                icon: <Eye className="w-5 h-5" />,
                label: 'Kamera',
                title: 'Sudut Kamera',
                onClick: () => setSubMenu('camera'),
              })}
              {renderIconButton({
                key: 'rest-info',
                icon: <Info className="w-5 h-5" />,
                label: 'Informasi',
                title: 'Informasi Pengawas OSCE',
                active: infoPanelOpen,
                badge: unreadInfoCount > 0 ? (unreadInfoCount > 9 ? '9+' : unreadInfoCount) : undefined,
                onClick: () => runAndClose(onToggleInfoPanel),
              })}
              {renderIconButton({
                key: 'rest-replay',
                icon: <RotateCcw className="w-5 h-5" />,
                label: 'Putar Ulang',
                title: 'Putar Ulang Himbauan Pengawas',
                disabled: !hasAnnouncement,
                active: isAnnouncing,
                onClick: () => runAndClose(onReplayAnnouncement),
              })}
              {renderIconButton({
                key: 'rest-tutorial',
                icon: <HelpCircle className="w-5 h-5" />,
                label: 'Panduan',
                title: 'Panduan Cara Berjalan (Desktop & Tablet)',
                onClick: () => runAndClose(onOpenTutorial),
              })}
              {renderIconButton({
                key: 'rest-mute',
                icon: muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />,
                label: muted ? 'Suara Mati' : 'Suara Aktif',
                title: muted ? 'Aktifkan Suara' : 'Matikan Suara',
                active: !muted,
                onClick: () => onToggleMute(),
              })}
              {renderIconButton({
                key: 'rest-exit',
                icon: <Home className="w-5 h-5" />,
                label: hasResults ? 'Rapor' : 'Keluar',
                title: hasResults ? 'Lihat Rapor OSCE' : 'Kembali ke Lobby',
                onClick: () => runAndClose(onExit),
              })}
            </div>
          )}

          {/* MAIN GRID: CLINICAL STATION MODE */}
          {subMenu === 'main' && mode === 'station' && !currentStation.isRestStation && (
            <div className="grid grid-cols-3 gap-x-1.5 gap-y-2.5 place-items-center">
              {renderIconButton({
                key: 'st-soal',
                icon: <FileText className="w-5 h-5" />,
                label: 'Soal',
                title: 'Lihat Soal Station',
                onClick: () => runAndClose(onOpenStationQuestion),
              })}
              {renderIconButton({
                key: 'st-wash',
                icon: <Droplets className="w-5 h-5" />,
                label: washedHands ? 'Sudah Cuci' : 'Cuci Tangan',
                title: washedHands ? 'Cuci Tangan (Selesai)' : 'Cuci Tangan 6 Langkah',
                done: washedHands,
                onClick: () => runAndClose(onWashHands),
              })}
              {renderIconButton({
                key: 'st-apd',
                icon: <ShieldCheck className="w-5 h-5" />,
                label: 'APD',
                title: `Alat Pelindung Diri (${apdCount} terpasang)`,
                done: apdCount > 0,
                badge: apdCount > 0 ? apdCount : undefined,
                onClick: () => runAndClose(onOpenApd),
              })}
              {renderIconButton({
                key: 'st-ref',
                icon: <BookOpen className="w-5 h-5" />,
                label: 'Referensi',
                title: 'Buku Referensi Digital',
                onClick: () => runAndClose(onOpenReference),
              })}
              {renderIconButton({
                key: 'st-calc',
                icon: <Calculator className="w-5 h-5" />,
                label: 'Kalkulator',
                title: 'Kalkulator Scientific',
                accent: floatingCalcOpen,
                onClick: () => runAndClose(onToggleCalculator),
              })}
              {currentStation.hasMicInteraction &&
                currentStation.npc &&
                renderIconButton({
                  key: 'st-mic',
                  icon: <Mic className="w-5 h-5" />,
                  label: 'Mic & NPC',
                  title: 'Wawancara Mic & NPC',
                  accent: !hasGatheredNpcInfo,
                  active: hasGatheredNpcInfo,
                  onClick: () => runAndClose(onOpenNpc),
                })}
              {renderIconButton({
                key: 'st-ws',
                icon: <ClipboardList className="w-5 h-5" />,
                label: 'Worksheet',
                title: 'Worksheet & Kirim Jawaban',
                accent: true,
                onClick: () => runAndClose(onOpenWorksheet),
              })}
              {renderIconButton({
                key: 'st-cam',
                icon: <Eye className="w-5 h-5" />,
                label: 'Kamera',
                title: 'Sudut Kamera & POV',
                onClick: () => setSubMenu('camera'),
              })}
              {renderIconButton({
                key: 'st-replay',
                icon: <RotateCcw className="w-5 h-5" />,
                label: 'Putar Ulang',
                title: 'Putar Ulang Himbauan Pengawas',
                disabled: !hasAnnouncement,
                active: isAnnouncing,
                onClick: () => runAndClose(onReplayAnnouncement),
              })}
              {renderIconButton({
                key: 'st-info',
                icon: <Info className="w-5 h-5" />,
                label: 'Informasi',
                title: 'Informasi Pengawas OSCE',
                active: infoPanelOpen,
                badge: unreadInfoCount > 0 ? (unreadInfoCount > 9 ? '9+' : unreadInfoCount) : undefined,
                onClick: () => runAndClose(onToggleInfoPanel),
              })}
              {renderIconButton({
                key: 'st-tutorial',
                icon: <HelpCircle className="w-5 h-5" />,
                label: 'Panduan',
                title: 'Panduan Cara Berjalan (Desktop & Tablet)',
                onClick: () => runAndClose(onOpenTutorial),
              })}
              {renderIconButton({
                key: 'st-exit',
                icon: <Home className="w-5 h-5" />,
                label: hasResults ? 'Rapor' : 'Keluar',
                title: hasResults ? 'Lihat Rapor OSCE' : 'Kembali ke Lobby',
                onClick: () => runAndClose(onExit),
              })}
            </div>
          )}
          </div>
        </div>
      )}
    </>
  );
};
