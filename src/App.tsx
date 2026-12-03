import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Crosshair,
  DoorOpen,
  Droplets,
  Eye,
  FileText,
  Home,
  Mic,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GodotRoom } from './godot/GodotRoom';
import { INITIAL_LEADERBOARD } from './data/bankData';
import { getStationsByDay, INITIAL_STATIONS } from './data/stationsData';
import { InspectionModal, InspectorTarget } from './components/InspectionModal';
import { LobbyView } from './components/LobbyView';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { ReferenceModal } from './components/ReferenceModal';
import { ReportView } from './components/ReportView';
import { WorksheetModal } from './components/WorksheetModal';
import { InteractiveMeta } from './three/builders';
import { CameraPreset, OsceSceneCanvas } from './three/OsceSceneCanvas';
import {
  CompetencyKey,
  DayId,
  DialoguePrompt,
  LeaderboardEntry,
  PhaseType,
  StationConfig,
  StationResultSummary,
  StationRuntimeState,
  WasteColor,
} from './types/osce';
import { createInitialRuntime, evaluateStationResult } from './utils/evaluator';
import {
  playAccApproved,
  playDoorOpen,
  playHandwashSound,
  playPhaseBell,
  playRubricChime,
  playWarningBuzz,
} from './utils/sound';

const PHASE_DURATIONS: Record<PhaseType, number> = {
  phase1_read: 60, // 1 menit baca soal di pintu
  phase2_work: 540, // 9 menit mengerjakan
  phase3_transition: 60, // 1 menit pindah ruangan
};

const STERILE_APD_SEQUENCE = [
  'Tutup Kepala Steril',
  'Masker Medis',
  'Coverall Steril',
  'Penutup Sepatu',
  'Sarung Tangan Steril',
];

function formatTimer(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const [useGodot, setUseGodot] = useState(() => new URLSearchParams(window.location.search).get('renderer') === 'godot');
  // Persistent User & Gamification State
  const [participantName, setParticipantName] = useState<string>(() => {
    return localStorage.getItem('osce_participant_name') || 'Calon Apoteker';
  });
  const [totalXp, setTotalXp] = useState<number>(() => {
    return Number(localStorage.getItem('osce_total_xp') || '180');
  });
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('osce_badges') || '[]');
    } catch {
      return [];
    }
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('osce_leaderboard') || 'null');
      return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_LEADERBOARD;
    } catch {
      return INITIAL_LEADERBOARD;
    }
  });

  // Data-driven Stations Bank (customizable in CMS)
  const [stations, setStations] = useState<StationConfig[]>(INITIAL_STATIONS);

  // Navigation & Exam Session State
  const [view, setView] = useState<'lobby' | 'station' | 'report'>('lobby');
  const [selectedDay, setSelectedDay] = useState<DayId>(1);
  const [examQueue, setExamQueue] = useState<StationConfig[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [phase, setPhase] = useState<PhaseType>('phase1_read');
  const [timeLeft, setTimeLeft] = useState<number>(PHASE_DURATIONS.phase1_read);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('door');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [entryTrigger, setEntryTrigger] = useState(0);
  const [isEnteringRoom, setIsEnteringRoom] = useState(false);
  const [lockTrigger, setLockTrigger] = useState(0);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);

  const selectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  // Station Runtime & Modals
  const [runtime, setRuntime] = useState<StationRuntimeState>(() => createInitialRuntime('D1-S1'));
  const [sessionResults, setSessionResults] = useState<StationResultSummary[]>([]);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<string[]>([]);
  const [latestResult, setLatestResult] = useState<StationResultSummary | null>(null);
  const [npcSpeaking, setNpcSpeaking] = useState(false);

  const [openModal, setOpenModal] = useState<'none' | 'worksheet' | 'reference' | 'calculator' | 'npc'>('none');
  const [inspectorTarget, setInspectorTarget] = useState<InspectorTarget | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const currentStation = useMemo<StationConfig | null>(() => {
    return examQueue[queueIndex] || null;
  }, [examQueue, queueIndex]);

  // Persist user profile
  useEffect(() => {
    localStorage.setItem('osce_participant_name', participantName);
  }, [participantName]);

  useEffect(() => {
    localStorage.setItem('osce_total_xp', String(totalXp));
  }, [totalXp]);

  useEffect(() => {
    localStorage.setItem('osce_badges', JSON.stringify(unlockedBadges));
  }, [unlockedBadges]);

  useEffect(() => {
    localStorage.setItem('osce_leaderboard', JSON.stringify(leaderboard));
  }, [leaderboard]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Keyboard shortcut H to toggle bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (view !== 'station' || openModal !== 'none' || inspectorTarget) return;
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, openModal, inspectorTarget]);

  const recordTrigger = useCallback(
    (competency: CompetencyKey, label: string, points: number, xp: number) => {
      setRuntime((prev) => {
        if (prev.triggers.some((t) => t.label === label)) return prev;
        return {
          ...prev,
          triggers: [
            ...prev.triggers,
            {
              id: `${Date.now()}-${Math.random()}`,
              stationId: prev.stationId,
              competency,
              label,
              points,
              xp,
              timestamp: Date.now(),
            },
          ],
        };
      });
      showToast(`+${xp} XP · ${label}`);
    },
    [showToast],
  );

  // Start station helper
  const enterStationAtIndex = useCallback((queue: StationConfig[], idx: number) => {
    const st = queue[idx];
    if (!st) return;
    setQueueIndex(idx);
    setRuntime(createInitialRuntime(st.id));
    setLatestResult(null);
    setOpenModal('none');
    setInspectorTarget(null);
    setNpcSpeaking(false);
    setIsEnteringRoom(false);

    if (st.isRestStation) {
      setPhase('phase2_work');
      setTimeLeft(600); // 10 min rest
      selectCameraPreset('overview');
    } else {
      setPhase('phase1_read');
      setTimeLeft(PHASE_DURATIONS.phase1_read);
      selectCameraPreset('door');
    }
    if (!muted) playPhaseBell();
  }, [muted, selectCameraPreset]);

  const handleStartFullExam = (day: DayId) => {
    const queue = getStationsByDay(stations, day);
    setSelectedDay(day);
    setExamQueue(queue);
    setSessionResults([]);
    setNewlyUnlockedBadges([]);
    setView('station');
    enterStationAtIndex(queue, 0);
  };

  const handleStartSingleStation = (station: StationConfig) => {
    setSelectedDay(station.day);
    const queue = [station];
    setExamQueue(queue);
    setSessionResults([]);
    setNewlyUnlockedBadges([]);
    setView('station');
    enterStationAtIndex(queue, 0);
  };

  const enterPhase2Work = useCallback(() => {
    setPhase('phase2_work');
    setTimeLeft(PHASE_DURATIONS.phase2_work);
    setIsEnteringRoom(!useGodot);
    setCameraPreset('overview');
    setEntryTrigger((n) => n + 1);
    if (!muted) playDoorOpen();
  }, [muted, useGodot]);

  const handleDoorEntryComplete = useCallback(() => {
    setIsEnteringRoom(false);
    showToast('Selamat mengerjakan (9 menit) · Gunakan WASD untuk berjalan & E / Klik untuk interaksi');
  }, [showToast]);

  const finalizeCurrentStation = useCallback(() => {
    if (!currentStation) return;
    const summary = evaluateStationResult(currentStation, runtime);
    setLatestResult(summary);
    setOpenModal('none');
    setInspectorTarget(null);

    setSessionResults((prev) => {
      const exists = prev.findIndex((r) => r.stationId === summary.stationId);
      if (exists >= 0) {
        const next = [...prev];
        next[exists] = summary;
        return next;
      }
      return [...prev, summary];
    });

    // Update XP & Badges
    setTotalXp((prev) => prev + summary.earnedXp);
    if (currentStation.targetBadgeId && summary.scorePercent >= 80) {
      const badgeId = currentStation.targetBadgeId;
      setUnlockedBadges((prev) => {
        if (prev.includes(badgeId)) return prev;
        setNewlyUnlockedBadges((nb) => (nb.includes(badgeId) ? nb : [...nb, badgeId]));
        return [...prev, badgeId];
      });
    }

    setPhase('phase3_transition');
    setTimeLeft(PHASE_DURATIONS.phase3_transition);
    if (!muted) playPhaseBell();
  }, [currentStation, runtime, muted]);

  const finishExamAndShowReport = useCallback(
    (finalResults: StationResultSummary[]) => {
      const graded = finalResults.filter((r) => !r.isRestStation);
      const avgScore =
        graded.length > 0
          ? Math.round(graded.reduce((acc, r) => acc + r.scorePercent, 0) / graded.length)
          : 0;
      const sessionXp = finalResults.reduce((acc, r) => acc + r.earnedXp, 0);
      const updatedTotalXp = totalXp + sessionXp;

      const newEntry: LeaderboardEntry = {
        id: `lb-${Date.now()}`,
        name: participantName.trim() || 'Peserta OSCE',
        avatarColor: '#0f766e',
        day: selectedDay,
        scorePercent: avgScore,
        xp: updatedTotalXp,
        levelTitle: avgScore >= 85 ? 'Apoteker Muda Kompeten' : 'Kandidat UKMPPAI Siap Uji',
        badgesCount: unlockedBadges.length,
        date: 'Hari ini',
      };
      setLeaderboard((prev) =>
        [...prev.filter((e) => e.name !== newEntry.name || e.day !== newEntry.day), newEntry]
          .sort((a, b) => b.scorePercent - a.scorePercent || b.xp - a.xp)
          .slice(0, 10),
      );
      setView('report');
    },
    [participantName, selectedDay, totalXp, unlockedBadges.length],
  );

  const goToNextStation = useCallback(() => {
    const nextIdx = queueIndex + 1;
    if (nextIdx < examQueue.length) {
      enterStationAtIndex(examQueue, nextIdx);
    } else {
      finishExamAndShowReport(sessionResults);
    }
  }, [queueIndex, examQueue, enterStationAtIndex, finishExamAndShowReport, sessionResults]);

  // 3-Phase Real-Time Timer Tick
  useEffect(() => {
    if (view !== 'station' || !currentStation) return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev > 1) return prev - 1;
        // Phase auto-transition
        if (phase === 'phase1_read') {
          enterPhase2Work();
          return PHASE_DURATIONS.phase2_work;
        }
        if (phase === 'phase2_work') {
          if (currentStation.isRestStation) {
            goToNextStation();
            return 60;
          }
          finalizeCurrentStation();
          return PHASE_DURATIONS.phase3_transition;
        }
        if (phase === 'phase3_transition') {
          goToNextStation();
          return PHASE_DURATIONS.phase1_read;
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [view, currentStation, phase, enterPhase2Work, finalizeCurrentStation, goToNextStation]);

  // 3D Object Click Handler
  const handleSelect3DObject = useCallback(
    (meta: InteractiveMeta) => {
      if (!currentStation) return;

      if (meta.actionType === 'door_paper') {
        setInspectorTarget({ kind: 'door_paper' });
        return;
      }

      if (phase === 'phase1_read') {
        showToast('Masih di Fase 1 (Baca Soal di Depan Pintu). Klik "Masuk Ruangan" untuk mulai.');
        return;
      }

      if (meta.actionType === 'rest_board') {
        finalizeCurrentStation();
        return;
      }

      if (meta.actionType === 'wash_hands') {
        if (!muted) playHandwashSound();
        setRuntime((prev) => ({ ...prev, washedHands: true }));
        recordTrigger('sikap_profesional', 'Cuci Tangan 6 Langkah / Hand Sanitizer', 15, 20);
        return;
      }

      if (meta.actionType === 'apd') {
        setInspectorTarget({ kind: 'apd' });
        return;
      }

      if (meta.actionType === 'reference') {
        setOpenModal('reference');
        const firstRef = currentStation.allowedReferences[0] || 'iso_mims';
        setRuntime((prev) => ({
          ...prev,
          openedReferences: prev.openedReferences.includes(firstRef)
            ? prev.openedReferences
            : [...prev.openedReferences, firstRef],
        }));
        recordTrigger('pengumpulan_data', 'Membuka Buku Referensi Digital', 15, 15);
        return;
      }

      if (meta.actionType === 'worksheet' || meta.actionType === 'waste_bin') {
        setOpenModal('worksheet');
        return;
      }

      if (meta.actionType === 'npc') {
        selectCameraPreset('npc');
        setOpenModal('npc');
        return;
      }

      if (meta.actionType === 'examiner') {
        if (currentStation.hasStagedAcc) {
          setOpenModal('worksheet');
          showToast('Buka Worksheet 1 lalu klik "Ajukan ACC Penguji" untuk membuka Worksheet 2.');
        } else {
          showToast('Penguji OSCE sedang mencatat checklist 6 kompetensi UKAI secara real-time.');
        }
        return;
      }

      if (meta.actionType === 'drug' && meta.drugId) {
        const drug = currentStation.drugs.find((d) => d.id === meta.drugId);
        if (drug) {
          setRuntime((prev) => ({
            ...prev,
            inspectedObjectIds: prev.inspectedObjectIds.includes(drug.id)
              ? prev.inspectedObjectIds
              : [...prev.inspectedObjectIds, drug.id],
          }));
          setInspectorTarget({ kind: 'drug', drug });
          if (drug.condition !== 'baik') {
            recordTrigger('penetapan_masalah', `Inspeksi Kondisi Obat: ${drug.name}`, 10, 15);
          }
        }
        return;
      }

      if (meta.actionType === 'equipment' && meta.equipmentInfo) {
        setInspectorTarget({
          kind: 'equipment',
          title: meta.equipmentInfo.title,
          detail: meta.equipmentInfo.detail,
        });
        recordTrigger('pengumpulan_data', `Inspeksi Alat: ${meta.label}`, 10, 10);
      }
    },
    [currentStation, phase, muted, recordTrigger, showToast, finalizeCurrentStation],
  );

  // Handlers for Inspection / APD / Worksheet / NPC Dialogue
  const handleEquipApdItem = (item: string) => {
    if (!currentStation) return;
    setRuntime((prev) => {
      if (prev.apdEquipped.includes(item)) return prev;
      const nextList = [...prev.apdEquipped, item];
      let orderOk = true;
      if (currentStation.requiresSterileApd) {
        orderOk = nextList.every((val, idx) => STERILE_APD_SEQUENCE[idx] === val);
      }
      if (!muted) {
        if (orderOk) playRubricChime();
        else playWarningBuzz();
      }
      return {
        ...prev,
        apdEquipped: nextList,
        apdCorrectOrder: orderOk,
      };
    });
    recordTrigger('sikap_profesional', `Mengenakan APD: ${item}`, 10, 15);
  };

  const handleResetApd = () => {
    setRuntime((prev) => ({ ...prev, apdEquipped: [], apdCorrectOrder: true }));
  };

  const handleSetQuarantine = (drugId: string, status: 'layak' | 'karantina') => {
    setRuntime((prev) => ({
      ...prev,
      quarantineSelections: { ...prev.quarantineSelections, [drugId]: status },
    }));
    if (!muted) playRubricChime();
    recordTrigger('penetapan_masalah', 'Pemilahan Obat Karantina vs Layak', 10, 10);
  };

  const handleSetWaste = (drugId: string, color: WasteColor) => {
    setRuntime((prev) => ({
      ...prev,
      wasteSelections: { ...prev.wasteSelections, [drugId]: color },
    }));
    if (!muted) playRubricChime();
    recordTrigger('penyelesaian_masalah', 'Klasifikasi Limbah Medis B3', 10, 10);
  };

  const handleToggleSelectDrug = (drugId: string) => {
    setRuntime((prev) => {
      const exists = prev.selectedDrugIds.includes(drugId);
      return {
        ...prev,
        selectedDrugIds: exists
          ? prev.selectedDrugIds.filter((id) => id !== drugId)
          : [...prev.selectedDrugIds, drugId],
      };
    });
    if (!muted) playRubricChime();
  };

  const handleDemonstrateDevice = () => {
    setRuntime((prev) => ({ ...prev, demonstratedDevice: true }));
    if (!muted) playRubricChime();
    recordTrigger('komunikasi_efektif', 'Demonstrasi Alat Peraga Khusus ke Pasien', 15, 25);
  };

  const handleSetReconstitutionVolume = (vol: number) => {
    setRuntime((prev) => ({ ...prev, reconstitutionVolumeMl: vol }));
    if (vol === 60) {
      if (!muted) playRubricChime();
      recordTrigger('penyelesaian_masalah', 'Rekonstitusi Pelarut Tepat Garis Batas 60 mL', 15, 25);
    }
  };

  const handleRequestStage1Acc = () => {
    if (!currentStation) return;
    const batch = String(runtime.worksheetAnswers['w1_batch'] || '').trim().toUpperCase();
    const lt = runtime.worksheetAnswers['w1_longterm'];
    const acc = runtime.worksheetAnswers['w1_accel'];

    if (!batch.includes('ST-2601') && !batch.includes('ST2601')) {
      if (!muted) playWarningBuzz();
      setRuntime((prev) => ({
        ...prev,
        stage1AccFeedback: 'Nomor batch belum sesuai sampel di meja (ST-2601). Periksa kembali label sampel.',
      }));
      return;
    }
    if (lt !== '30_75' || acc !== '40_75') {
      if (!muted) playWarningBuzz();
      setRuntime((prev) => ({
        ...prev,
        stage1AccFeedback:
          'Kondisi Climatic Chamber belum sesuai Zona Iklim IVb Indonesia (ICH Q1A(R2): Long Term 30°C/75%RH & Accelerated 40°C/75%RH).',
      }));
      return;
    }

    if (!muted) playAccApproved();
    setRuntime((prev) => ({
      ...prev,
      stage1AccApproved: true,
      stage1AccFeedback: undefined,
    }));
    recordTrigger('pencatatan_pelaporan', 'ACC Penguji Tahap 1 — Worksheet 2 Terbuka!', 20, 40);
  };

  const handleSendNpcUtterance = (
    utterance: string,
    forcedPrompt?: DialoguePrompt,
  ): { npcReply: string; unlockedClueLabel?: string } => {
    if (!currentStation?.npc) return { npcReply: '' };
    const npc = currentStation.npc;
    const low = utterance.toLowerCase();
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    let matchedClue = forcedPrompt?.unlocksClueId
      ? npc.hiddenClues.find((c) => c.id === forcedPrompt.unlocksClueId)
      : npc.hiddenClues.find((c) => c.keywords.some((kw) => low.includes(kw.toLowerCase())));

    const npcReply =
      forcedPrompt?.npcReply ||
      matchedClue?.npcResponse ||
      npc.fallbackReply;

    let newlyUnlockedLabel: string | undefined;
    if (matchedClue && !runtime.unlockedClueIds.includes(matchedClue.id)) {
      newlyUnlockedLabel = matchedClue.label;
      if (!muted) playRubricChime();
      recordTrigger(matchedClue.competency, `Clue NPC Terbuka: ${matchedClue.label}`, 20, 30);
    }

    setRuntime((prev) => ({
      ...prev,
      unlockedClueIds:
        matchedClue && !prev.unlockedClueIds.includes(matchedClue.id)
          ? [...prev.unlockedClueIds, matchedClue.id]
          : prev.unlockedClueIds,
      transcript: [
        ...prev.transcript,
        { speaker: 'peserta', text: utterance, time: nowTime },
        { speaker: 'npc', text: npcReply, time: nowTime, clueUnlocked: newlyUnlockedLabel },
      ],
    }));

    return { npcReply, unlockedClueLabel: newlyUnlockedLabel };
  };

  const handleUpdateStation = (updated: StationConfig) => {
    setStations((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  // =========================================================================
  // RENDER VIEWS
  // =========================================================================
  if (view === 'lobby') {
    return (
      <LobbyView
        participantName={participantName}
        onChangeName={setParticipantName}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
        stations={stations}
        onUpdateStation={handleUpdateStation}
        onStartFullExam={handleStartFullExam}
        onStartSingleStation={handleStartSingleStation}
        totalXp={totalXp}
        unlockedBadges={unlockedBadges}
        leaderboard={leaderboard}
      />
    );
  }

  if (view === 'report') {
    return (
      <ReportView
        participantName={participantName}
        day={selectedDay}
        results={sessionResults}
        totalXp={totalXp}
        newlyUnlockedBadges={newlyUnlockedBadges}
        allUnlockedBadges={unlockedBadges}
        leaderboard={leaderboard}
        onReplayDay={() => handleStartFullExam(selectedDay)}
        onBackToLobby={() => setView('lobby')}
      />
    );
  }

  if (!currentStation) return null;

  const phaseLabel =
    phase === 'phase1_read'
      ? 'Fase 1 · Baca Soal di Pintu'
      : phase === 'phase2_work'
        ? currentStation.isRestStation
          ? 'Waktu Istirahat (Station 5)'
          : 'Fase 2 · Mengerjakan di Ruangan'
        : 'Fase 3 · Auto-Save & Pindah Ruangan';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-900">
      {/* FULL-SCREEN 3D SCENE VIEWPORT (100% Unobstructed Center) */}
      {useGodot && !currentStation.isRestStation ? <GodotRoom key={currentStation.id}
        station={currentStation}
        active={phase === 'phase2_work' && openModal === 'none' && !inspectorTarget}
        onSelect={handleSelect3DObject}
        onToggleDock={() => setDockCollapsed(c => !c)}
        onFallback={() => {
          setUseGodot(false);
          showToast('Godot tidak tersedia. Melanjutkan dengan Three.js.');
        }}
      /> : <OsceSceneCanvas
        station={currentStation}
        phase={phase}
        cameraPreset={cameraPreset}
        presetTrigger={presetTrigger}
        entryTrigger={entryTrigger}
        npcSpeaking={npcSpeaking}
        modalOpen={openModal !== 'none' || inspectorTarget !== null || phase === 'phase3_transition'}
        muted={muted}
        lockTrigger={lockTrigger}
        onSelectObject={handleSelect3DObject}
        onEntryComplete={handleDoorEntryComplete}
        onPointerLockChange={setIsPointerLocked}
      />}

      {/* TOP BAR HUD (Minimal Top-Left Spec + Top-Right Timer — Solid rgba, NO backdrop-blur over WebGL!) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-20 flex items-start justify-between gap-4">
        <div
          className="pointer-events-auto rounded-xl border border-slate-700/80 px-4 py-2.5 text-white shadow-lg max-w-lg"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
        >
          <div className="flex items-center gap-2 text-[11px] font-mono text-teal-300">
            <span>DAY {currentStation.day}</span>
            <span aria-hidden="true">·</span>
            <span>STATION {currentStation.stationNumber}/{examQueue.length === 10 ? 10 : currentStation.stationNumber}</span>
            <span aria-hidden="true">·</span>
            <span>TEMPLATE {currentStation.templateId}</span>
          </div>
          <div className="text-sm font-semibold text-white truncate mt-0.5">{currentStation.title}</div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {!currentStation.isRestStation && <button
            className="rounded-xl bg-slate-900 px-3 py-2 text-xs text-white border border-slate-700"
            disabled={isEnteringRoom} onClick={() => setUseGodot(value => !value)}>
            {useGodot ? 'Gunakan Three.js' : 'Coba Godot'}
          </button>}
          {/* 3-Phase Timer Readout */}
          <div
            className="rounded-xl border border-slate-700/80 px-4 py-2 text-white shadow-lg flex items-center gap-3"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            <Clock className={`w-4 h-4 shrink-0 ${timeLeft <= 30 ? 'text-rose-400' : 'text-teal-300'}`} />
            <div>
              <div className="text-[10px] font-medium text-slate-300 leading-none">{phaseLabel}</div>
              <div className="text-lg font-mono font-bold tabular-nums leading-tight mt-0.5">
                {formatTimer(timeLeft)}
              </div>
            </div>
          </div>

          <button
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
            className="p-2.5 rounded-xl border border-slate-700/80 text-white hover:bg-slate-800 transition-colors"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-teal-300" />}
          </button>

          <button
            onClick={() => {
              if (sessionResults.length > 0) {
                finishExamAndShowReport(sessionResults);
              } else {
                setView('lobby');
              }
            }}
            title="Keluar ke Lobby / Rapor"
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-700/80 text-xs font-semibold text-slate-200 hover:text-white hover:bg-slate-800 transition-colors"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>

      {/* STATIC RUBRIC FEEDBACK TOAST (Zero pulsing dots!) */}
      {toastMsg && (
        <div
          className="pointer-events-none absolute top-22 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg border border-teal-500/60 text-xs font-semibold text-teal-200 shadow-lg"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.95)' }}
        >
          {toastMsg}
        </div>
      )}

      {/* PHASE 1: DOOR INSTRUCTION SHEET OVERLAY */}
      {phase === 'phase1_read' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-xl bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-xs font-mono text-teal-300">
                  FASE 1 · BACA SOAL DI DEPAN PINTU ({formatTimer(timeLeft)})
                </div>
                <h2 className="text-base font-bold mt-0.5">
                  Station {currentStation.stationNumber}: {currentStation.title}
                </h2>
              </div>
              <FileText className="w-5 h-5 text-teal-300 shrink-0" />
            </div>
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              <p className="text-sm text-slate-800 leading-relaxed">{currentStation.doorInstruction.scenario}</p>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs font-semibold text-slate-600">Data Ringkas</div>
                {currentStation.doorInstruction.patientOrProductData.map((d, i) => (
                  <div key={i} className="text-xs text-slate-800">
                    • {d}
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-teal-800">Instruksi Tugas</div>
                {currentStation.doorInstruction.tasks.map((t, i) => (
                  <div key={i} className="text-xs text-slate-700">
                    {i + 1}. {t}
                  </div>
                ))}
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">Pintu ruangan terbuka otomatis saat waktu habis.</span>
              <button
                onClick={enterPhase2Work}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap"
              >
                <DoorOpen className="w-4 h-4" />
                Masuk Ruangan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 3: AUTO-SAVE & STATION TRANSITION SUMMARY */}
      {phase === 'phase3_transition' && latestResult && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-xs font-mono text-teal-300">
                  FASE 3 · AUTO-SAVE & PINDAH RUANGAN ({formatTimer(timeLeft)})
                </div>
                <h2 className="text-base font-bold mt-0.5">Ringkasan Station {latestResult.stationNumber}</h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-2xl font-bold text-teal-300">{latestResult.scorePercent}%</div>
                <div className="text-[11px] text-slate-300">+{latestResult.earnedXp} XP</div>
              </div>
            </div>
            <div className="p-6 space-y-4 max-h-[58vh] overflow-y-auto">
              <p className="text-xs text-slate-700 leading-relaxed">{latestResult.pembahasan}</p>
              {latestResult.highlights.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-emerald-800">Pemicu Rubrik Tercatat</div>
                  {latestResult.highlights.map((h, i) => (
                    <div key={i} className="text-xs text-slate-700">
                      • {h}
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Feedback Penguji: </span>
                {latestResult.feedback}
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={goToNextStation}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
              >
                {queueIndex + 1 < examQueue.length ? (
                  <>
                    Pindah ke Station {examQueue[queueIndex + 1].stationNumber}
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Lihat Rapor Evaluasi OSCE
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK (Zero side-panel clutter! Appears smoothly after door walk-in) */}
      {phase === 'phase2_work' && !isEnteringRoom && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200"
          style={{ maxWidth: 'min(960px, 95vw)' }}
        >
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 px-3.5 py-1 rounded-t-lg border border-b-0 border-slate-700 text-[11px] font-medium text-slate-200 hover:text-white transition-colors"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Tampilkan Kontrol (H)' : 'Sembunyikan Kontrol (H)'}
          </button>

          {!dockCollapsed && (
            <div
              className="w-full rounded-xl border border-slate-700/90 px-3.5 py-2.5 shadow-2xl flex flex-wrap items-center justify-center gap-2"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
            >
              {/* First-Person Mode & Quick Walk-To Spots */}
              {(!useGodot || currentStation.isRestStation) && <div className="flex items-center gap-1 pr-2 border-r border-slate-700/80">
                <button
                  onClick={() => setLockTrigger((n) => n + 1)}
                  title="Kunci kursor mouse untuk kontrol POV First-Person penuh (atau klik ganda layar)"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    isPointerLocked
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-800 text-teal-300 hover:bg-slate-700'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {isPointerLocked ? 'POV Aktif (ESC)' : 'Mode POV'}
                </button>
                <Eye className="w-3.5 h-3.5 text-slate-400 mx-0.5 hidden sm:block" />
                {(
                  [
                    { id: 'overview', label: 'Ruangan' },
                    { id: 'desk', label: 'Meja Obat' },
                    { id: 'equipment', label: 'Alat/Rak' },
                    ...(currentStation.hasMicInteraction ? [{ id: 'npc', label: 'NPC' }] : []),
                  ] as Array<{ id: CameraPreset; label: string }>
                ).map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => selectCameraPreset(cam.id)}
                    className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      cameraPreset === cam.id
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>}

              {/* Clinical Station Actions */}
              {currentStation.isRestStation ? (
                <button
                  onClick={finalizeCurrentStation}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-500 whitespace-nowrap"
                >
                  Selesai Istirahat & Lanjut Station 6
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    onClick={() => setInspectorTarget({ kind: 'door_paper' })}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-medium whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-300" />
                    Soal
                  </button>

                  <button
                    onClick={() => {
                      if (!muted) playHandwashSound();
                      setRuntime((prev) => ({ ...prev, washedHands: true }));
                      recordTrigger('sikap_profesional', 'Cuci Tangan 6 Langkah / Hand Sanitizer', 15, 20);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      runtime.washedHands
                        ? 'bg-emerald-800/90 text-emerald-100 border border-emerald-500/50'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    {runtime.washedHands ? 'Sudah Cuci Tangan' : 'Cuci Tangan'}
                  </button>

                  <button
                    onClick={() => setInspectorTarget({ kind: 'apd' })}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      runtime.apdEquipped.length > 0
                        ? 'bg-emerald-800/90 text-emerald-100 border border-emerald-500/50'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    APD ({runtime.apdEquipped.length})
                  </button>

                  <button
                    onClick={() => {
                      setOpenModal('reference');
                      const firstRef = currentStation.allowedReferences[0] || 'iso_mims';
                      setRuntime((prev) => ({
                        ...prev,
                        openedReferences: prev.openedReferences.includes(firstRef)
                          ? prev.openedReferences
                          : [...prev.openedReferences, firstRef],
                      }));
                      recordTrigger('pengumpulan_data', 'Membuka Buku Referensi Digital', 15, 15);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-medium whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                    Referensi
                  </button>

                  <button
                    onClick={() => setOpenModal('calculator')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs font-medium whitespace-nowrap"
                  >
                    <Calculator className="w-3.5 h-3.5 text-amber-300" />
                    Kalkulator
                  </button>

                  {currentStation.hasMicInteraction && currentStation.npc && (
                    <button
                      onClick={() => {
                        selectCameraPreset('npc');
                        setOpenModal('npc');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 text-white hover:bg-sky-600 text-xs font-semibold whitespace-nowrap"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      Mic & NPC ({runtime.unlockedClueIds.length}/{currentStation.npc.hiddenClues.length})
                    </button>
                  )}

                  <button
                    onClick={() => setOpenModal('worksheet')}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-500 text-xs font-semibold whitespace-nowrap"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    Worksheet & Kirim
                  </button>
                </div>
              )}

              {/* Subtle Compact First-Person Keybind Legend inside Dock */}
              <div className="w-full pt-1.5 mt-0.5 border-t border-slate-800/90 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[10px]">WASD</kbd> Jalan
                </span>
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[10px]">Shift</kbd> Jalan Cepat
                </span>
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[10px]">Geser Mouse / Mode POV</kbd> Lihat Sekitar
                </span>
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[10px]">E / Klik</kbd> Interaksi Objek
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
      {(openModal === 'reference' || openModal === 'calculator') && (
        <ReferenceModal
          station={currentStation}
          initialTab={openModal === 'calculator' ? 'calculator' : 'books'}
          onOpenBook={(bookId) => {
            setRuntime((prev) => ({
              ...prev,
              openedReferences: prev.openedReferences.includes(bookId)
                ? prev.openedReferences
                : [...prev.openedReferences, bookId],
            }));
          }}
          onClose={() => setOpenModal('none')}
        />
      )}

      {openModal === 'npc' && currentStation.npc && (
        <NpcDialogueModal
          station={currentStation}
          runtime={runtime}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onSpeakingChange={setNpcSpeaking}
          onSendUtterance={handleSendNpcUtterance}
          onClose={() => setOpenModal('none')}
        />
      )}

      {openModal === 'worksheet' && (
        <WorksheetModal
          station={currentStation}
          runtime={runtime}
          onUpdateAnswer={(fieldId, value) =>
            setRuntime((prev) => ({
              ...prev,
              worksheetAnswers: { ...prev.worksheetAnswers, [fieldId]: value },
            }))
          }
          onRequestStage1Acc={handleRequestStage1Acc}
          onSetQuarantine={handleSetQuarantine}
          onSetWaste={handleSetWaste}
          onSubmitStation={finalizeCurrentStation}
          onClose={() => setOpenModal('none')}
        />
      )}

      {inspectorTarget && (
        <InspectionModal
          station={currentStation}
          runtime={runtime}
          target={inspectorTarget}
          onEquipApdItem={handleEquipApdItem}
          onResetApd={handleResetApd}
          onSetQuarantine={handleSetQuarantine}
          onSetWaste={handleSetWaste}
          onToggleSelectDrug={handleToggleSelectDrug}
          onDemonstrateDevice={handleDemonstrateDevice}
          onSetReconstitutionVolume={handleSetReconstitutionVolume}
          onClose={() => setInspectorTarget(null)}
        />
      )}
    </div>
  );
}