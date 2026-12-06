import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  DoorOpen,
  FileText,
  Home,
  Info,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { INITIAL_LEADERBOARD } from './data/bankData';
import { getStationsByDay, INITIAL_STATIONS } from './data/stationsData';
import { AssistiveTouchHud } from './components/AssistiveTouchHud';
import { ControlsTutorialModal } from './components/ControlsTutorialModal';
import { FloatingCalculatorOverlay } from './components/FloatingCalculatorOverlay';
import { InspectionModal, InspectorTarget } from './components/InspectionModal';
import { LobbyView } from './components/LobbyView';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { ReferenceModal } from './components/ReferenceModal';
import { ReportView } from './components/ReportView';
import { useScientificCalculatorState } from './components/ScientificCalculator';
import { WorksheetModal } from './components/WorksheetModal';
import { InteractiveMeta } from './three/builders';
import { CameraPreset, OsceSceneCanvas } from './three/OsceSceneCanvas';
import {
  CompetencyKey,
  DayId,
  LeaderboardEntry,
  PhaseType,
  StationConfig,
  StationResultSummary,
  StationRuntimeState,
} from './types/osce';
import { createInitialRuntime, evaluateStationResult } from './utils/evaluator';
import { useDeviceProfile } from './utils/device';
import { buildInstantNpcReply, extractPatientAge, isPatientNpc } from './utils/npcConsultation';
import {
  announceOsceInfo,
  playAccApproved,
  playDoorOpen,
  playHandwashSound,
  playRubricChime,
  playWarningBuzz,
  resolveNpcGender,
  stopSpeech,
  unlockAudioContext,
} from './utils/sound';

function buildDoorReadAnnouncement(stationNumber: number): string {
  return `Peserta membaca lembar soal Station ${stationNumber} di depan pintu. Waktu membaca soal satu menit, dimulai dari sekarang. Setelah selesai membaca, klik tombol Masuk Ruangan.`;
}

function buildEnterStationAnnouncement(station: StationConfig): string {
  if (station.isRestStation) {
    return `Peserta dipersilakan memasuki ruangan Station ${station.stationNumber}, ruang istirahat OSCE Teman Farmasi. Silakan beristirahat sejenak sebelum melanjutkan ke Station ${station.stationNumber + 1}.`;
  }
  return `Waktu membaca soal selesai. Peserta dipersilakan memasuki ruangan Station ${station.stationNumber} OSCE Teman Farmasi. Waktu mengerjakan sembilan menit, dimulai dari sekarang.`;
}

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
  const device = useDeviceProfile();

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
  const [view, setView] = useState<'lobby' | 'corridor' | 'station' | 'report'>('lobby');
  const [selectedDay, setSelectedDay] = useState<DayId>(1);
  const [examQueue, setExamQueue] = useState<StationConfig[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [unlockedStationIndex, setUnlockedStationIndex] = useState(0);
  const [corridorWalkTrigger, setCorridorWalkTrigger] = useState(0);
  const [phase, setPhase] = useState<PhaseType>('phase1_read');
  const [timeLeft, setTimeLeft] = useState<number>(PHASE_DURATIONS.phase1_read);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('door');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [entryTrigger, setEntryTrigger] = useState(0);
  const [isEnteringRoom, setIsEnteringRoom] = useState(false);
  const [lockTrigger, setLockTrigger] = useState(0);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [assistiveToggleSignal, setAssistiveToggleSignal] = useState(0);
  const [muted, setMuted] = useState(false);
  // Pre-entry Phase 1 reading state while STILL OUTSIDE in the 3D corridor!
  const [corridorReadingActive, setCorridorReadingActive] = useState(false);
  const [corridorReadingModalOpen, setCorridorReadingModalOpen] = useState(false);
  const [announcementText, setAnnouncementText] = useState<string | null>(null);
  const [isAnnouncing, setIsAnnouncing] = useState(false);
  const [corridorMovementLocked, setCorridorMovementLocked] = useState(false);
  const [showControlsTutorial, setShowControlsTutorial] = useState(false);
  const [tutorialIsInitial, setTutorialIsInitial] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [sceneFade, setSceneFade] = useState<{
    active: boolean;
    visible: boolean;
    label: string;
    sublabel: string;
  }>({ active: false, visible: false, label: '', sublabel: '' });
  const sceneFadeTimersRef = useRef<number[]>([]);
  const transitionInProgressRef = useRef(false);
  const corridorLockTimerRef = useRef<number | null>(null);

  const clearSceneFadeTimers = useCallback(() => {
    sceneFadeTimersRef.current.forEach((id) => window.clearTimeout(id));
    sceneFadeTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearSceneFadeTimers();
    };
  }, [clearSceneFadeTimers]);

  const runSceneFadeTransition = useCallback(
    (label: string, sublabel: string, onMidpoint: () => void) => {
      if (transitionInProgressRef.current) return;
      transitionInProgressRef.current = true;
      clearSceneFadeTimers();

      // Step 1: Mount overlay transparent, then trigger smooth fade-out (500ms)
      setSceneFade({ active: true, visible: false, label, sublabel });
      const tFrame = window.setTimeout(() => {
        setSceneFade({ active: true, visible: true, label, sublabel });
      }, 16);

      // Step 2: Swap 3D room/station seamlessly while fully opaque
      const tMid = window.setTimeout(() => {
        onMidpoint();
      }, 560);

      // Step 3: Hold briefly so scene settles, then smooth fade-in (500ms)
      const tFadeIn = window.setTimeout(() => {
        setSceneFade((prev) => ({ ...prev, visible: false }));
      }, 1450);

      // Step 4: Unmount overlay cleanly at 2.0 seconds total
      const tDone = window.setTimeout(() => {
        setSceneFade({ active: false, visible: false, label: '', sublabel: '' });
        transitionInProgressRef.current = false;
      }, 2000);

      sceneFadeTimersRef.current = [tFrame, tMid, tFadeIn, tDone];
    },
    [clearSceneFadeTimers],
  );

  const selectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  // Station Runtime & Modals
  const [runtime, setRuntime] = useState<StationRuntimeState>(() => createInitialRuntime('D1-S1'));
  const [sessionResults, setSessionResults] = useState<StationResultSummary[]>([]);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<string[]>([]);
  const [latestResult, setLatestResult] = useState<StationResultSummary | null>(null);
  const [showCorridorResultBanner, setShowCorridorResultBanner] = useState(false);
  const [showResultDetailModal, setShowResultDetailModal] = useState(false);
  const [npcSpeaking, setNpcSpeaking] = useState(false);

  const [openModal, setOpenModal] = useState<'none' | 'worksheet' | 'reference' | 'calculator' | 'npc'>('none');
  const [floatingCalcOpen, setFloatingCalcOpen] = useState(false);

  // Calculator is only available inside station rooms, never in the corridor or lobby
  useEffect(() => {
    if (view !== 'station') {
      setFloatingCalcOpen(false);
    }
  }, [view]);
  const [activeWorksheetField, setActiveWorksheetField] = useState<{ id: string; label: string } | null>(null);
  const calculatorController = useScientificCalculatorState();
  const [inspectorTarget, setInspectorTarget] = useState<InspectorTarget | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [infoPanelOpen, setInfoPanelOpen] = useState(false);
  const [unreadInfoCount, setUnreadInfoCount] = useState(0);
  const [infoFeed, setInfoFeed] = useState<
    Array<{
      id: string;
      title: string;
      detail: string;
      time: string;
    }>
  >([]);
  const infoPanelOpenRef = useRef(false);
  useEffect(() => {
    infoPanelOpenRef.current = infoPanelOpen;
  }, [infoPanelOpen]);

  const currentStation = useMemo<StationConfig | null>(() => {
    return examQueue[queueIndex] || examQueue[0] || null;
  }, [examQueue, queueIndex]);

  const completedStationIds = useMemo<string[]>(() => {
    return sessionResults.map((r) => r.stationId);
  }, [sessionResults]);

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

  const unlockCorridorMovement = useCallback(() => {
    if (corridorLockTimerRef.current) {
      window.clearTimeout(corridorLockTimerRef.current);
      corridorLockTimerRef.current = null;
    }
    setCorridorMovementLocked(false);
  }, []);

  const pushInfoEntry = useCallback(
    (entry: { title: string; detail: string }) => {
      const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setInfoFeed((prev) => [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...entry, time },
        ...prev.slice(0, 29),
      ]);
      if (!infoPanelOpenRef.current) {
        setUnreadInfoCount((n) => n + 1);
      }
    },
    [],
  );

  // Official OSCE Center female voice announcer + synced live subtitle bar & Informasi feed
  const speakOsceAnnouncement = useCallback(
    (message: string, withChime = true, options?: { lockCorridorUntilDone?: boolean; skipLog?: boolean }) => {
      setAnnouncementText(message);
      if (!options?.skipLog) {
        pushInfoEntry({
          title: 'Himbauan Pengawas OSCE',
          detail: message,
        });
      }
      const shouldLock = Boolean(options?.lockCorridorUntilDone && !muted);
      if (corridorLockTimerRef.current) {
        window.clearTimeout(corridorLockTimerRef.current);
        corridorLockTimerRef.current = null;
      }
      if (shouldLock) {
        setCorridorMovementLocked(true);
        // Safety fallback so participant can never get stuck if audio fails to emit end event
        corridorLockTimerRef.current = window.setTimeout(() => {
          setCorridorMovementLocked(false);
          corridorLockTimerRef.current = null;
        }, 20000);
      } else {
        setCorridorMovementLocked(false);
      }
      announceOsceInfo(message, {
        muted,
        withChime,
        onStart: () => setIsAnnouncing(true),
        onEnd: () => {
          setIsAnnouncing(false);
          if (shouldLock) {
            unlockCorridorMovement();
          }
        },
      });
    },
    [muted, unlockCorridorMovement, pushInfoEntry],
  );

  useEffect(() => {
    if (muted) {
      stopSpeech();
      setIsAnnouncing(false);
      unlockCorridorMovement();
    }
  }, [muted, unlockCorridorMovement]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Keyboard shortcut H to toggle AssistiveTouch control menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((view !== 'station' && view !== 'corridor') || openModal !== 'none' || inspectorTarget) return;
      if (e.key.toLowerCase() === 'h') {
        setAssistiveToggleSignal((n) => n + 1);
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
    },
    [],
  );

  // Step 1 (OUTSIDE IN CORRIDOR): Open pinned door question sheet & start 1-minute reading timer BEFORE entering room!
  const openCorridorDoorQuestion = useCallback(
    (queue: StationConfig[], idx: number) => {
      const st = queue[idx];
      if (!st) return;
      unlockAudioContext();
      if (!muted) playRubricChime();

      // If already reading this same station in the corridor, simply re-open the reading sheet without resetting timer
      if (corridorReadingActive && queueIndex === idx) {
        setCorridorReadingModalOpen(true);
        return;
      }

      setQueueIndex(idx);
      setRuntime(createInitialRuntime(st.id));
      setShowCorridorResultBanner(false);
      setShowResultDetailModal(false);
      setOpenModal('none');
      setInspectorTarget(null);
      setNpcSpeaking(false);
      setIsEnteringRoom(false);

      setPhase('phase1_read');
      setTimeLeft(PHASE_DURATIONS.phase1_read);
      setCorridorReadingActive(true);
      setCorridorReadingModalOpen(true);
      setCorridorWalkTrigger((n) => n + 1);

      speakOsceAnnouncement(buildDoorReadAnnouncement(st.stationNumber), true);
    },
    [corridorReadingActive, queueIndex, muted, speakOsceAnnouncement],
  );

  const handleConfirmControlsTutorial = useCallback(() => {
    const wasInitial = tutorialIsInitial;
    setShowControlsTutorial(false);
    setTutorialIsInitial(false);
    if (wasInitial) {
      unlockAudioContext();
      speakOsceAnnouncement(
        'Selamat datang di uji kompetensi OSCE Teman Farmasi. Harap dengarkan himbauan ini hingga selesai. Peserta ujian dipersilakan menuju pintu Station 1 di sisi kiri lorong, lalu klik lembar soal di pintu untuk membaca soal sebelum masuk ruangan.',
        true,
        { lockCorridorUntilDone: true },
      );
    }
  }, [tutorialIsInitial, speakOsceAnnouncement]);

  const handleStartFullExam = (day: DayId) => {
    unlockAudioContext();
    const queue = getStationsByDay(stations, day);
    setSelectedDay(day);
    setExamQueue(queue);
    setQueueIndex(0);
    setUnlockedStationIndex(0);
    setSessionResults([]);
    setLatestResult(null);
    setShowCorridorResultBanner(false);
    setShowResultDetailModal(false);
    setNewlyUnlockedBadges([]);
    setOpenModal('none');
    setInspectorTarget(null);
    setIsEnteringRoom(false);
    setCorridorReadingActive(false);
    setCorridorReadingModalOpen(false);
    setPhase('phase1_read');
    setTimeLeft(PHASE_DURATIONS.phase1_read);
    setCorridorMovementLocked(true);
    setTutorialIsInitial(true);
    setShowControlsTutorial(true);
    setView('corridor');
  };

  // Strict sequential start: clicking Station 1 opens the 3D corridor starting at Station 1
  const handleStartSingleStation = (station: StationConfig) => {
    if (station.stationNumber > 1) {
      if (!muted) playWarningBuzz();
      showToast('Alur ujian wajib berurutan mulai dari Station 1 di Lorong OSCE.');
      return;
    }
    handleStartFullExam(station.day);
  };

  // Step 2 (AFTER READING QUESTION AT CORRIDOR DOOR): Smooth fade transition into Station Room Phase 2!
  const enterPhase2Work = useCallback(() => {
    const targetStation = examQueue[unlockedStationIndex] || currentStation;
    if (!targetStation) return;

    unlockAudioContext();
    setCorridorReadingModalOpen(false);
    setOpenModal('none');
    setInspectorTarget(null);
    if (!muted) playDoorOpen();

    runSceneFadeTransition(
      `Memasuki Station ${targetStation.stationNumber}`,
      targetStation.isRestStation ? 'Ruang Istirahat OSCE Teman Farmasi' : targetStation.title,
      () => {
        setQueueIndex(unlockedStationIndex);
        setCorridorReadingActive(false);
        setShowCorridorResultBanner(false);
        setShowResultDetailModal(false);
        setView('station');
        setPhase('phase2_work');
        setTimeLeft(targetStation.isRestStation ? 600 : PHASE_DURATIONS.phase2_work);
        setIsEnteringRoom(true);
        setCameraPreset('overview');
        setEntryTrigger((n) => n + 1);

        // Active OSCE Proctor PA announcement with chime for EVERY station (Stations 1-10 including Rest Station)
        speakOsceAnnouncement(buildEnterStationAnnouncement(targetStation), true);
      },
    );
  }, [examQueue, unlockedStationIndex, currentStation, muted, speakOsceAnnouncement, runSceneFadeTransition]);

  const handleDoorEntryComplete = useCallback(() => {
    setIsEnteringRoom(false);
    showToast(
      device.isMobileOrTablet
        ? 'Selamat mengerjakan · Gunakan analog kiri untuk berjalan & geser layar untuk melihat sekitar'
        : 'Selamat mengerjakan · Gunakan WASD untuk berjalan & E / Klik untuk interaksi',
    );
  }, [showToast, device.isMobileOrTablet]);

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
        avatarColor: '#465e78',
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
      setShowCorridorResultBanner(false);
      setShowResultDetailModal(false);
      setView('report');
    },
    [participantName, selectedDay, totalXp, unlockedBadges.length],
  );

  // Automatic evaluation & smooth fade return to 3D corridor for next station (or Report after Station 10)
  const finalizeCurrentStation = useCallback(() => {
    if (!currentStation) return;
    const summary = evaluateStationResult(currentStation, runtime);
    setLatestResult(summary);
    setOpenModal('none');
    setInspectorTarget(null);
    setNpcSpeaking(false);
    setIsEnteringRoom(false);

    const existingIdx = sessionResults.findIndex((r) => r.stationId === summary.stationId);
    const updatedResults =
      existingIdx >= 0
        ? sessionResults.map((r, i) => (i === existingIdx ? summary : r))
        : [...sessionResults, summary];
    setSessionResults(updatedResults);

    // Update internal totals & Badges
    setTotalXp((prev) => prev + summary.earnedXp);
    if (currentStation.targetBadgeId && summary.scorePercent >= 80) {
      const badgeId = currentStation.targetBadgeId;
      setUnlockedBadges((prev) => {
        if (prev.includes(badgeId)) return prev;
        setNewlyUnlockedBadges((nb) => (nb.includes(badgeId) ? nb : [...nb, badgeId]));
        return [...prev, badgeId];
      });
    }

    const nextIdx = queueIndex + 1;
    if (nextIdx < examQueue.length) {
      const nextStation = examQueue[nextIdx];
      runSceneFadeTransition(
        `Station ${currentStation.stationNumber} Selesai`,
        `Kembali ke Lorong OSCE · Menuju Station ${nextStation.stationNumber}`,
        () => {
          setQueueIndex(nextIdx);
          setUnlockedStationIndex((prev) => Math.max(prev, nextIdx));
          setShowCorridorResultBanner(true);
          setShowResultDetailModal(false);
          setCorridorReadingActive(false);
          setCorridorReadingModalOpen(false);
          setPhase('phase1_read');
          setTimeLeft(PHASE_DURATIONS.phase1_read);
          setView('corridor');
          speakOsceAnnouncement(
            `Waktu Station ${currentStation.stationNumber} telah selesai. Peserta ujian kembali ke lorong OSCE Teman Farmasi dan dipersilakan menuju pintu Station ${nextStation.stationNumber} setelah himbauan ini selesai.`,
            true,
            { lockCorridorUntilDone: true },
          );
        },
      );
    } else {
      runSceneFadeTransition(
        'Seluruh Station Selesai',
        'Menyusun Rapor Evaluasi Kompetensi OSCE Teman Farmasi',
        () => {
          speakOsceAnnouncement(
            'Seluruh sepuluh station ujian OSCE Teman Farmasi telah selesai. Silakan melihat hasil evaluasi rapor kompetensi Anda.',
            true,
          );
          finishExamAndShowReport(updatedResults);
        },
      );
    }
  }, [
    currentStation,
    runtime,
    sessionResults,
    queueIndex,
    examQueue,
    finishExamAndShowReport,
    speakOsceAnnouncement,
    runSceneFadeTransition,
  ]);

  const goToNextStation = useCallback(() => {
    const nextIdx = queueIndex + 1;
    if (nextIdx < examQueue.length) {
      const nextStation = examQueue[nextIdx];
      const finishedNum = examQueue[queueIndex]?.stationNumber;
      runSceneFadeTransition(
        `Beralih ke Station ${nextStation.stationNumber}`,
        'Kembali ke Lorong OSCE Teman Farmasi',
        () => {
          setQueueIndex(nextIdx);
          setUnlockedStationIndex((prev) => Math.max(prev, nextIdx));
          setOpenModal('none');
          setInspectorTarget(null);
          setIsEnteringRoom(false);
          setCorridorReadingActive(false);
          setCorridorReadingModalOpen(false);
          setPhase('phase1_read');
          setTimeLeft(PHASE_DURATIONS.phase1_read);
          setView('corridor');
          speakOsceAnnouncement(
            `Station ${finishedNum} selesai. Setelah himbauan ini selesai, silakan menuju pintu Station ${nextStation.stationNumber} dan baca lembar soal di pintu.`,
            true,
            { lockCorridorUntilDone: true },
          );
        },
      );
    } else {
      runSceneFadeTransition(
        'Seluruh Station Selesai',
        'Membuka Rapor Evaluasi Kompetensi OSCE',
        () => {
          finishExamAndShowReport(sessionResults);
        },
      );
    }
  }, [queueIndex, examQueue, finishExamAndShowReport, sessionResults, speakOsceAnnouncement, runSceneFadeTransition]);

  // Real-Time Timer Tick:
  // - Phase 1 (1 min reading) runs while OUTSIDE at the corridor door (`view === 'corridor' && corridorReadingActive`)
  // - Phase 2 (9 min working) runs while INSIDE the station room (`view === 'station'`)
  useEffect(() => {
    const isReadingAtCorridorDoor = view === 'corridor' && corridorReadingActive;
    const isWorkingInStation = view === 'station';
    if ((!isReadingAtCorridorDoor && !isWorkingInStation) || !currentStation) return;

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (isReadingAtCorridorDoor && prev === 16) {
          speakOsceAnnouncement(
            `Perhatian. Waktu membaca soal Station ${currentStation.stationNumber} tersisa lima belas detik lagi. Bersiap memasuki ruangan.`,
            true,
          );
        }
        if (isWorkingInStation && phase === 'phase2_work') {
          if (!currentStation.isRestStation && prev === 301) {
            speakOsceAnnouncement(
              `Perhatian peserta OSCE Teman Farmasi. Waktu mengerjakan Station ${currentStation.stationNumber} tersisa lima menit lagi.`,
              true,
            );
          } else if (!currentStation.isRestStation && prev === 121) {
            speakOsceAnnouncement(
              `Perhatian. Waktu mengerjakan Station ${currentStation.stationNumber} tersisa dua menit lagi. Pastikan seluruh jawaban worksheet sudah dilengkapi.`,
              true,
            );
          } else if (prev === 61) {
            speakOsceAnnouncement(
              currentStation.isRestStation
                ? `Perhatian. Waktu istirahat di Station ${currentStation.stationNumber} tersisa satu menit lagi. Bersiap melanjutkan ke Station ${currentStation.stationNumber + 1}.`
                : `Perhatian. Waktu mengerjakan Station ${currentStation.stationNumber} tersisa satu menit lagi.`,
              true,
            );
          }
        }
        if (prev > 1) return prev - 1;
        // Phase auto-transition
        if (isReadingAtCorridorDoor) {
          enterPhase2Work();
          return currentStation.isRestStation ? 600 : PHASE_DURATIONS.phase2_work;
        }
        if (phase === 'phase2_work') {
          if (currentStation.isRestStation) {
            finalizeCurrentStation();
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
  }, [view, corridorReadingActive, currentStation, phase, enterPhase2Work, finalizeCurrentStation, goToNextStation, speakOsceAnnouncement]);

  // 3D Object Click Handler (Corridor Doors -> Read Question First! + Station Room Objects)
  const handleSelect3DObject = useCallback(
    (meta: InteractiveMeta) => {
      // Corridor 10-Station Sequential Door Selection -> Opens Pre-Entry Door Question Sheet in Corridor!
      if (meta.actionType === 'corridor_door' && typeof meta.stationIndex === 'number') {
        if (corridorMovementLocked) {
          showToast('Harap tunggu himbauan suara selesai sebelum menuju pintu station.');
          return;
        }
        const idx = meta.stationIndex;
        const targetSt = examQueue[idx];
        if (!targetSt) return;

        if (idx === unlockedStationIndex) {
          openCorridorDoorQuestion(examQueue, idx);
          return;
        }
        if (idx > unlockedStationIndex) {
          if (!muted) playWarningBuzz();
          const activeNum = examQueue[unlockedStationIndex]?.stationNumber || unlockedStationIndex + 1;
          showToast(
            `Station ${targetSt.stationNumber} masih terkunci! Anda harus masuk berurutan mulai dari Station ${activeNum}.`,
          );
          return;
        }
        const activeNum = examQueue[unlockedStationIndex]?.stationNumber || unlockedStationIndex + 1;
        showToast(
          `Station ${targetSt.stationNumber} sudah selesai. Silakan menuju Pintu Station ${activeNum}.`,
        );
        return;
      }

      if (!currentStation) return;

      if (meta.actionType === 'door_paper') {
        setInspectorTarget({ kind: 'door_paper' });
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
    [
      corridorMovementLocked,
      currentStation,
      examQueue,
      unlockedStationIndex,
      openCorridorDoorQuestion,
      muted,
      recordTrigger,
      showToast,
      finalizeCurrentStation,
      selectCameraPreset,
    ],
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

  const handleSetWaste = (drugId: string, color: string) => {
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
    const ltStr = String(runtime.worksheetAnswers['w1_longterm'] || '').toLowerCase();
    const accStr = String(runtime.worksheetAnswers['w1_accel'] || '').toLowerCase();

    if (!batch.includes('ST-2601') && !batch.includes('ST2601')) {
      if (!muted) playWarningBuzz();
      setRuntime((prev) => ({
        ...prev,
        stage1AccFeedback: 'Nomor batch belum sesuai sampel di meja (ST-2601). Periksa kembali label sampel.',
      }));
      return;
    }
    const ltOk = ltStr === '30_75' || (ltStr.includes('30') && ltStr.includes('75'));
    const accOk = accStr === '40_75' || (accStr.includes('40') && accStr.includes('75'));
    if (!ltOk || !accOk) {
      if (!muted) playWarningBuzz();
      setRuntime((prev) => ({
        ...prev,
        stage1AccFeedback:
          'Kondisi Climatic Chamber belum sesuai Zona Iklim IVb Indonesia (ICH Q1A(R2): Long Term 30°C / 75% RH & Accelerated 40°C / 75% RH).',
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

  const handleSendNpcUtterance = async (
    utterance: string,
  ): Promise<{ npcReply: string; unlockedClueLabels?: string[] }> => {
    if (!currentStation?.npc) return { npcReply: '' };
    const npc = currentStation.npc;
    const low = utterance.toLowerCase();
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    const localMatchedClues = npc.hiddenClues.filter((c) =>
      c.keywords.some((kw) => low.includes(kw.toLowerCase())),
    );
    const unlockedIds = new Set<string>();
    let npcReply = '';

    // 1. Zero-delay (0ms) instant clinical responder for standard OSCE consultation turns
    //    (greeting/intro, name & age confirmation, keluhan, alergi obat, pemahaman pasien, and direct clue queries)
    const instant = buildInstantNpcReply(currentStation, utterance);
    if (instant) {
      npcReply = instant.npcReply;
      instant.unlockedClueIds.forEach((id) => unlockedIds.add(id));
    }

    // 2. Ultra-fast server-side Gemini NPC engine for nuanced, multi-topic, or open-ended clinical utterances
    if (!npcReply) {
      localMatchedClues.forEach((c) => unlockedIds.add(c.id));
      npcReply = localMatchedClues[0]?.npcResponse || npc.fallbackReply;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch('/api/npc-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            stationId: currentStation.id,
            stationTitle: currentStation.title,
            scenario: currentStation.doorInstruction.scenario,
            patientOrProductData: currentStation.doorInstruction.patientOrProductData,
            npcName: npc.name,
            npcRoleLabel: npc.roleLabel,
            npcGender: resolveNpcGender(npc),
            patientAge: extractPatientAge(currentStation),
            isPatient: isPatientNpc(npc),
            clinicalProfile: npc.clinicalProfile || '',
            greeting: npc.greeting,
            hiddenClues: npc.hiddenClues.map((c) => ({
              id: c.id,
              label: c.label,
              detail: c.detail,
              npcResponse: c.npcResponse,
            })),
            unlockedClueIds: runtime.unlockedClueIds,
            transcript: runtime.transcript.slice(-6).map((t) => ({ speaker: t.speaker, text: t.text })),
            utterance,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { replyText?: string; unlockedClueIds?: string[] };
          if (data.replyText && data.replyText.trim().length > 0) {
            npcReply = data.replyText.trim();
          }
          if (Array.isArray(data.unlockedClueIds)) {
            data.unlockedClueIds.forEach((id) => {
              if (npc.hiddenClues.some((c) => c.id === id)) {
                unlockedIds.add(id);
              }
            });
          }
        }
      } catch {
        // Fallback already populated cleanly above
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    const newlyUnlockedClues = npc.hiddenClues.filter(
      (c) => unlockedIds.has(c.id) && !runtime.unlockedClueIds.includes(c.id),
    );
    const newlyUnlockedLabels = newlyUnlockedClues.map((c) => c.label);

    if (newlyUnlockedClues.length > 0) {
      if (!muted) playRubricChime();
      newlyUnlockedClues.forEach((clue) => {
        recordTrigger(clue.competency, `Data Klinis Tergali: ${clue.label}`, 20, 30);
      });
    }

    setRuntime((prev) => {
      const mergedClues = Array.from(new Set([...prev.unlockedClueIds, ...Array.from(unlockedIds)]));
      return {
        ...prev,
        unlockedClueIds: mergedClues,
        transcript: [
          ...prev.transcript,
          { speaker: 'peserta', text: utterance, time: nowTime },
          {
            speaker: 'npc',
            text: npcReply,
            time: nowTime,
            clueUnlocked: newlyUnlockedLabels.length > 0 ? newlyUnlockedLabels.join(', ') : undefined,
          },
        ],
      };
    });

    return { npcReply, unlockedClueLabels: newlyUnlockedLabels };
  };

  const handleUpdateStation = (updated: StationConfig) => {
    setStations((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const sceneFadeOverlay = sceneFade.active ? (
    <div
      aria-live="polite"
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#121c29] px-6 text-center transition-opacity duration-500 ease-in-out ${
        sceneFade.visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        className={`flex flex-col items-center gap-2 max-w-md transition-all duration-500 ease-out ${
          sceneFade.visible ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-2 scale-[0.98] opacity-0'
        }`}
      >
        <div className="w-10 h-1 rounded-full bg-[#e6c3cd]" />
        <div className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-[#e6c3cd]">
          TEMAN FARMASI · OSCE 3D
        </div>
        <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
          {sceneFade.label}
        </div>
        {sceneFade.sublabel && (
          <div className="text-xs sm:text-sm text-[#cbd5e1] leading-snug">
            {sceneFade.sublabel}
          </div>
        )}
      </div>
    </div>
  ) : null;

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
      <>
        <ReportView
          participantName={participantName}
          day={selectedDay}
          results={sessionResults}
          totalXp={totalXp}
          newlyUnlockedBadges={newlyUnlockedBadges}
          allUnlockedBadges={unlockedBadges}
          leaderboard={leaderboard}
          onReplayDay={() => handleStartFullExam(selectedDay)}
          onBackToLobby={() => {
            stopSpeech();
            setView('lobby');
          }}
        />
        {sceneFadeOverlay}
      </>
    );
  }

  if (!currentStation) return null;

  const isCorridor = view === 'corridor';
  const activeCorridorStation = examQueue[unlockedStationIndex] || currentStation;
  const hasGatheredNpcInfo =
    !currentStation.hasMicInteraction ||
    runtime.unlockedClueIds.length >= 1 ||
    runtime.transcript.filter((t) => t.speaker === 'peserta').length >= 2;

  const phaseLabel =
    isCorridor
      ? corridorReadingActive
        ? 'Fase 1 · Membaca Soal'
        : corridorMovementLocked
          ? 'Lorong OSCE · Himbauan Audio'
          : 'Lorong OSCE · Pilih Pintu'
      : phase === 'phase2_work'
        ? currentStation.isRestStation
          ? 'Ruang Istirahat'
          : 'Fase 2 · Mengerjakan'
        : 'Fase 3 · Auto-Save';

  const stationModalOpen =
    showControlsTutorial ||
    confirmExitOpen ||
    (!isCorridor && device.isPhone && floatingCalcOpen) ||
    (isCorridor
      ? showResultDetailModal || corridorReadingModalOpen
      : openModal !== 'none' ||
        inspectorTarget !== null ||
        phase === 'phase3_transition');

  return (
    <div className="osce-viewport bg-[#243242]">
      {/* FULL-SCREEN 3D SCENE VIEWPORT (Corridor OR Station Room inside 1 WebGL context) */}
      <OsceSceneCanvas
        sceneMode={isCorridor ? 'corridor' : 'station'}
        station={currentStation}
        corridorStations={examQueue}
        activeStationIndex={unlockedStationIndex}
        completedStationIds={completedStationIds}
        corridorWalkTrigger={corridorWalkTrigger}
        phase={phase}
        cameraPreset={cameraPreset}
        presetTrigger={presetTrigger}
        entryTrigger={entryTrigger}
        isEnteringRoom={isEnteringRoom}
        dockCollapsed={true}
        npcSpeaking={npcSpeaking}
        modalOpen={stationModalOpen}
        movementLocked={isCorridor && corridorMovementLocked}
        muted={muted}
        lockTrigger={lockTrigger}
        onSelectObject={handleSelect3DObject}
        onEntryComplete={handleDoorEntryComplete}
        onPointerLockChange={setIsPointerLocked}
      />

      {/* MINIMAL CLEAN TOP HUD (Compact Status + Pure Icon-Only Quick Controls — Safe for Phone/iOS/Tablet/Desktop) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 safe-top safe-x flex items-start justify-between gap-1.5 sm:gap-2">
        <div className="pointer-events-auto sim-hud-panel rounded-xl px-2.5 sm:px-3 py-1.5 text-white min-w-0 max-w-[46vw] sm:max-w-sm">
          {isCorridor ? (
            <>
              <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-mono text-[#ffe0ea] truncate">
                <span className="font-bold tracking-wider text-white">TEMAN FARMASI</span>
                <span aria-hidden="true">·</span>
                <span>D{selectedDay}</span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline tabular-nums text-[#fff4d4]">{completedStationIds.length}/10</span>
              </div>
              <div className="text-[11px] sm:text-xs font-bold text-white truncate mt-0.5">
                {corridorMovementLocked
                  ? 'Himbauan Pengawas...'
                  : corridorReadingActive
                    ? `Baca Soal S${activeCorridorStation.stationNumber}`
                    : `Lorong · Target S${activeCorridorStation.stationNumber}`}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-mono text-[#ffe0ea] truncate">
                <span className="font-bold tracking-wider text-white">TEMAN FARMASI</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#fff4d4]">S{currentStation.stationNumber}/10</span>
              </div>
              <div className="text-[11px] sm:text-xs font-bold text-white truncate mt-0.5">
                {currentStation.title}
              </div>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isCorridor && !corridorReadingActive ? (
            <div className="sim-hud-panel rounded-xl px-2 sm:px-2.5 h-10 sm:h-11 text-white flex items-center gap-1 sm:gap-1.5">
              <DoorOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ffe0ea] shrink-0" />
              <span className="text-xs sm:text-sm font-mono font-bold text-white tabular-nums">
                {activeCorridorStation.stationNumber}/10
              </span>
            </div>
          ) : (
            <div className="sim-hud-panel rounded-xl px-2 sm:px-2.5 h-10 sm:h-11 text-white flex items-center gap-1 sm:gap-1.5">
              <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${timeLeft <= 30 ? 'text-rose-300' : 'text-[#ffe0ea]'}`} />
              <span className="text-xs sm:text-base font-mono font-bold text-white tabular-nums">
                {formatTimer(timeLeft)}
              </span>
            </div>
          )}

          {!isCorridor && (
            <button
              type="button"
              onClick={() => setFloatingCalcOpen((open) => !open)}
              title="Kalkulator Scientific"
              aria-label="Buka atau tutup Kalkulator Scientific"
              className={`sim-btn w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center p-0 ${
                floatingCalcOpen ? 'sim-btn-blush' : ''
              }`}
            >
              <Calculator className="w-4 h-4 text-[#233142]" />
            </button>
          )}

          {announcementText && (
            <button
              type="button"
              onClick={() => speakOsceAnnouncement(announcementText, true, { skipLog: true })}
              title="Putar Ulang Himbauan Pengawas OSCE"
              aria-label="Putar Ulang Himbauan Pengawas OSCE"
              className={`sim-btn w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center p-0 ${
                isAnnouncing ? 'sim-btn-blush' : ''
              }`}
            >
              <RotateCcw className="w-4 h-4 text-[#233142]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setInfoPanelOpen((open) => {
                const next = !open;
                if (next) setUnreadInfoCount(0);
                return next;
              });
            }}
            title="Informasi & Putar Ulang Himbauan Pengawas OSCE"
            aria-label="Buka Informasi Pengawas OSCE"
            className={`sim-btn relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center p-0 ${
              infoPanelOpen || unreadInfoCount > 0 || isAnnouncing ? 'sim-btn-blush' : ''
            }`}
          >
            <Info className="w-4 h-4 text-[#233142]" />
            {unreadInfoCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#233142] text-[#ffe0ea] text-[10px] font-mono font-bold tabular-nums flex items-center justify-center">
                {unreadInfoCount > 9 ? '9+' : unreadInfoCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Aktifkan Suara Informasi' : 'Matikan Suara Informasi'}
            aria-label={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
            className="hidden sm:flex sim-btn w-11 h-11 rounded-xl items-center justify-center p-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-600" /> : <Volume2 className="w-4 h-4 text-[#233142]" />}
          </button>

          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            title={sessionResults.length > 0 ? 'Keluar / Lihat Rapor Evaluasi OSCE' : 'Kembali ke Beranda'}
            aria-label={sessionResults.length > 0 ? 'Keluar atau Lihat Rapor' : 'Kembali ke Beranda'}
            className="hidden sm:flex sim-btn w-11 h-11 rounded-xl items-center justify-center p-0"
          >
            <Home className="w-4 h-4 text-[#233142]" />
          </button>
        </div>
      </div>

      {/* ON-SCREEN INFORMASI DRAWER: HIMBAUAN PENGAWAS OSCE (CLICK ANY ITEM TO REPLAY) */}
      {infoPanelOpen && (
        <div
          className="fixed right-3 sm:right-4 z-40 w-[92vw] max-w-md sim-hud-panel rounded-2xl border-[#e6c3cd] flex flex-col overflow-hidden"
          style={{
            top: 'calc(4.4rem + env(safe-area-inset-top))',
            maxHeight: 'min(70dvh, 520px)',
          }}
        >
          <div className="px-4 py-3 bg-[#0e1620] border-b border-[#4d6782] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Info className="w-4 h-4 text-[#ffe0ea] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ffe0ea]">
                  TEMAN FARMASI · INFORMASI OSCE
                </div>
                <div className="text-xs font-bold text-white truncate">
                  Himbauan Pengawas (Ketuk untuk Putar Ulang)
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInfoPanelOpen(false)}
              aria-label="Tutup panel informasi"
              title="Tutup"
              className="sim-btn w-8 h-8 rounded-lg flex items-center justify-center p-0 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {announcementText && (
            <button
              type="button"
              onClick={() => speakOsceAnnouncement(announcementText, true, { skipLog: true })}
              title="Ketuk untuk memutar ulang himbauan pengawas aktif"
              className="w-full text-left px-4 py-3 bg-[#1d2c3d] hover:bg-[#25374c] border-b border-[#4d6782]/80 flex items-start justify-between gap-2.5 shrink-0 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase text-[#ffe0ea] flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  Himbauan Aktif · Ketuk untuk Putar Ulang
                </div>
                <p className="text-xs text-white leading-snug mt-1">{announcementText}</p>
              </div>
              <span className="sim-btn sim-btn-blush w-9 h-9 rounded-xl flex items-center justify-center p-0 shrink-0">
                <RotateCcw className="w-4 h-4 text-[#13202e]" />
              </span>
            </button>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-2">
            {infoFeed.length === 0 ? (
              <div className="text-xs text-[#cbd5e1] text-center py-6">
                Belum ada himbauan pengawas pada sesi ini.
              </div>
            ) : (
              infoFeed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => speakOsceAnnouncement(item.detail, true, { skipLog: true })}
                  title="Putar ulang himbauan ini"
                  className="w-full text-left p-2.5 rounded-xl border bg-[#172433] hover:bg-[#223449] border-[#6d86a1]/60 hover:border-[#e6c3cd] text-white text-xs transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-mono font-bold uppercase flex items-center gap-1.5 text-[#ffe0ea]">
                      <RotateCcw className="w-3 h-3 shrink-0 group-hover:rotate-[-45deg] transition-transform" />
                      {item.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#cbd5e1] tabular-nums">{item.time}</span>
                  </div>
                  <p className="text-xs text-white/95 leading-snug">{item.detail}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* NON-BLOCKING AUTO-RETURN STATION SUMMARY BANNER IN CORRIDOR */}
      {isCorridor && showCorridorResultBanner && latestResult && (
        <div className="pointer-events-none absolute top-20 sm:top-22 left-1/2 -translate-x-1/2 z-30 w-[94vw] max-w-2xl">
          <div
            className="pointer-events-auto rounded-xl border border-[#e6c3cd] px-4 py-3 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#fbf0d4]"
            style={{ backgroundColor: 'rgba(36, 50, 66, 0.96)' }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#e6c3cd] tabular-nums">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#e6c3cd]" />
                <span>STATION {latestResult.stationNumber} SELESAI & TERSIMPAN</span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-[#fbf0d4]">SKOR {latestResult.scorePercent}%</span>
              </div>
              <p className="text-xs text-[#d9e2ec] mt-1 line-clamp-2">{latestResult.feedback}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setShowResultDetailModal(true)}
                className="px-3 py-1.5 rounded-lg bg-[#465e78] text-[#fbf0d4] hover:bg-[#58728e] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Lihat Pembahasan
              </button>
              <button
                onClick={() => setShowCorridorResultBanner(false)}
                aria-label="Tutup ringkasan station"
                className="p-1.5 rounded-lg text-[#e6c3cd] hover:bg-[#35485e] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OPTIONAL DETAIL MODAL FOR JUST-COMPLETED STATION PEMBAHASAN */}
      {isCorridor && showResultDetailModal && latestResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#243242]/80 p-4">
          <div className="w-full max-w-lg bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/50 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#243242] text-[#fbf0d4] border-b-4 border-[#e6c3cd] flex items-center justify-between">
              <div>
                <div className="text-xs font-mono text-[#e6c3cd]">
                  PEMBAHASAN STATION {latestResult.stationNumber} · TERSIMPAN OTOMATIS
                </div>
                <h2 className="text-base font-bold mt-0.5 text-white">{latestResult.title}</h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-2xl font-bold text-[#e6c3cd]">{latestResult.scorePercent}%</div>
              </div>
            </div>
            <div className="p-6 space-y-4 max-h-[58vh] overflow-y-auto">
              <p className="text-xs text-[#233142] leading-relaxed">{latestResult.pembahasan}</p>
              {latestResult.highlights.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#465e78]">Pemicu Rubrik Tercatat</div>
                  {latestResult.highlights.map((h, i) => (
                    <div key={i} className="text-xs text-[#233142]">
                      • {h}
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 rounded-lg bg-[#fbf0d4] border border-[#6d86a1]/35 text-xs text-[#233142]">
                <span className="font-semibold text-[#243242]">Feedback Penguji: </span>
                {latestResult.feedback}
              </div>
            </div>
            <div className="px-6 py-3.5 bg-[#fbf0d4] border-t border-[#6d86a1]/30 flex justify-end">
              <button
                onClick={() => setShowResultDetailModal(false)}
                className="px-4 py-2 rounded-lg bg-[#465e78] text-[#fbf0d4] text-xs font-semibold hover:bg-[#354b62]"
              >
                Kembali ke Lorong OSCE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COMPACT LIVE AUDIO SUBTITLE BAR (ONLY WHILE ANNOUNCING OR CLICKABLE TO REPLAY) */}
      {announcementText &&
        isAnnouncing &&
        !(isCorridor && corridorReadingActive && corridorReadingModalOpen) &&
        !(isCorridor && showResultDetailModal) &&
        !(!isCorridor && phase === 'phase3_transition') && (
          <div
            className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-xl px-1"
            style={{
              top:
                isCorridor && showCorridorResultBanner
                  ? 'calc(9.5rem + env(safe-area-inset-top))'
                  : 'calc(4.4rem + env(safe-area-inset-top))',
            }}
          >
            <div className="pointer-events-auto sim-hud-panel rounded-2xl border-[#e6c3cd]/80 px-3.5 py-2 flex items-center justify-between gap-2.5 text-white">
              <button
                type="button"
                onClick={() => speakOsceAnnouncement(announcementText, true, { skipLog: true })}
                title="Ketuk untuk memutar ulang audio pengawas"
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer flex-1"
              >
                <Volume2 className="w-4 h-4 shrink-0 text-[#ffe0ea]" />
                <p className="text-xs leading-snug text-white font-medium line-clamp-2">
                  {announcementText}
                </p>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => speakOsceAnnouncement(announcementText, true, { skipLog: true })}
                  title="Putar ulang suara pengawas"
                  aria-label="Putar ulang suara pengawas"
                  className="sim-btn w-8 h-8 rounded-lg flex items-center justify-center p-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#233142]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    unlockCorridorMovement();
                    setIsAnnouncing(false);
                  }}
                  aria-label="Hentikan suara pengumuman"
                  title="Tutup"
                  className="sim-btn w-8 h-8 rounded-lg flex items-center justify-center p-0"
                >
                  <X className="w-3.5 h-3.5 text-[#233142]" />
                </button>
              </div>
            </div>
          </div>
        )}

      {/* CLEAN NON-XP SYSTEM NOTICE TOAST (e.g., locked station warning) */}
      {toastMsg && !(isCorridor && showCorridorResultBanner) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 sim-hud-panel px-4 py-2 rounded-xl border-[#ffe0ea]/80 text-xs font-semibold text-white text-center max-w-[90vw]"
          style={{
            top: isAnnouncing
              ? 'calc(8.1rem + env(safe-area-inset-top))'
              : 'calc(4.6rem + env(safe-area-inset-top))',
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* PHASE 1 (PRE-ENTRY IN CORRIDOR): DOOR INSTRUCTION SHEET MODAL — MUST READ OUTSIDE BEFORE CLICKING MASUK RUANGAN! */}
      {isCorridor && corridorReadingActive && corridorReadingModalOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#243242]/70">
          <div className="w-full max-w-xl max-h-[88dvh] bg-[#fdf7e9] rounded-lg border-2 border-[#465e78] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#243242] text-[#fbf0d4] border-b-4 border-[#e6c3cd] flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <div className="text-[11px] font-mono text-[#e6c3cd]">
                  TEMAN FARMASI OSCE · FASE 1 · BACA SOAL STATION {activeCorridorStation.stationNumber} ({formatTimer(timeLeft)})
                </div>
                <h2 className="text-sm sm:text-base font-bold mt-0.5 text-white truncate">
                  Station {activeCorridorStation.stationNumber}: {activeCorridorStation.title}
                </h2>
              </div>
              <FileText className="w-5 h-5 text-[#e6c3cd] shrink-0" />
            </div>
            {announcementText && (
              <div className="px-4 sm:px-6 py-2 bg-[#1a2634] text-white border-b border-[#465e78] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Volume2 className={`w-3.5 h-3.5 shrink-0 ${isAnnouncing ? 'text-[#ffe0ea]' : 'text-white/75'}`} />
                  <span className="text-[11px] leading-snug text-white/95 line-clamp-1">
                    <span className="font-mono font-bold text-[#ffe0ea] mr-1.5">PENGAWAS:</span>
                    {announcementText}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => speakOsceAnnouncement(announcementText, true, { skipLog: true })}
                  title="Putar ulang suara pengawas"
                  className="sim-btn px-2 py-1 rounded text-[10px] whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Putar Ulang
                </button>
              </div>
            )}
            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              <p className="text-xs sm:text-sm text-[#233142] leading-relaxed">
                {activeCorridorStation.doorInstruction.scenario}
              </p>
              <div className="p-3.5 rounded-md bg-[#fbf0d4] border border-[#6d86a1]/45 space-y-1">
                <div className="text-xs font-semibold text-[#465e78]">Data Ringkas</div>
                {activeCorridorStation.doorInstruction.patientOrProductData.map((d, i) => (
                  <div key={i} className="text-xs text-[#233142]">
                    • {d}
                  </div>
                ))}
              </div>
            </div>
            <div className="px-4 sm:px-6 py-3.5 bg-[#fbf0d4] border-t border-[#6d86a1]/35 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setCorridorReadingModalOpen(false)}
                className="sim-btn px-3.5 py-2 rounded-md text-xs whitespace-nowrap"
              >
                Tutup Sementara
              </button>
              <button
                type="button"
                onClick={enterPhase2Work}
                className="sim-btn sim-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-md text-xs whitespace-nowrap"
              >
                <DoorOpen className="w-4 h-4 text-[#e6c3cd]" />
                Masuk Ruangan Station {activeCorridorStation.stationNumber}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 3: AUTO-SAVE & RETURN TO CORRIDOR SUMMARY (Station Mode) */}
      {!isCorridor && phase === 'phase3_transition' && latestResult && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#243242]/80 p-4">
          <div className="w-full max-w-lg bg-[#fdf7e9] rounded-lg border-2 border-[#465e78] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#243242] text-[#fbf0d4] border-b-4 border-[#e6c3cd] flex items-center justify-between">
              <div>
                <div className="text-xs font-mono text-[#e6c3cd]">
                  TEMAN FARMASI OSCE · FASE 3 · AUTO-SAVE ({formatTimer(timeLeft)})
                </div>
                <h2 className="text-base font-bold mt-0.5 text-white">Ringkasan Station {latestResult.stationNumber}</h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-2xl font-bold text-[#e6c3cd]">{latestResult.scorePercent}%</div>
              </div>
            </div>
            <div className="p-6 space-y-4 max-h-[58vh] overflow-y-auto">
              <p className="text-xs text-[#233142] leading-relaxed">{latestResult.pembahasan}</p>
              {latestResult.highlights.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#465e78]">Pemicu Rubrik Tercatat</div>
                  {latestResult.highlights.map((h, i) => (
                    <div key={i} className="text-xs text-[#233142]">
                      • {h}
                    </div>
                  ))}
                </div>
              )}
              <div className="p-3 rounded-md bg-[#fbf0d4] border border-[#6d86a1]/45 text-xs text-[#233142]">
                <span className="font-semibold text-[#243242]">Feedback Penguji: </span>
                {latestResult.feedback}
              </div>
            </div>
            <div className="px-6 py-4 bg-[#fbf0d4] border-t border-[#6d86a1]/35 flex justify-end">
              <button
                onClick={goToNextStation}
                className="sim-btn sim-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-md text-xs"
              >
                {queueIndex + 1 < examQueue.length ? (
                  <>
                    Keluar ke Lorong (Menuju Station {examQueue[queueIndex + 1].stationNumber})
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

      {/* DRAGGABLE iOS ASSISTIVE-TOUCH STYLE ICON-ONLY FLOATING CONTROLLER */}
      {(isCorridor || (phase === 'phase2_work' && !isEnteringRoom)) && (
        <AssistiveTouchHud
          mode={isCorridor ? 'corridor' : 'station'}
          isMobileOrTablet={device.isMobileOrTablet}
          isPointerLocked={isPointerLocked}
          corridorMovementLocked={corridorMovementLocked}
          corridorReadingActive={corridorReadingActive}
          activeCorridorStation={activeCorridorStation}
          examQueue={examQueue}
          unlockedStationIndex={unlockedStationIndex}
          completedStationIds={completedStationIds}
          currentStation={currentStation}
          cameraPreset={cameraPreset}
          washedHands={runtime.washedHands}
          apdCount={runtime.apdEquipped.length}
          hasGatheredNpcInfo={hasGatheredNpcInfo}
          floatingCalcOpen={floatingCalcOpen}
          infoPanelOpen={infoPanelOpen}
          unreadInfoCount={unreadInfoCount}
          hasAnnouncement={Boolean(announcementText)}
          isAnnouncing={isAnnouncing}
          muted={muted}
          hasResults={sessionResults.length > 0}
          externalOpenToggleSignal={assistiveToggleSignal}
          onTogglePointerLock={() => setLockTrigger((n) => n + 1)}
          onWalkToActiveDoor={() => {
            if (corridorMovementLocked) return;
            setCorridorWalkTrigger((n) => n + 1);
          }}
          onOpenDoorQuestion={(idx) => {
            if (corridorMovementLocked) return;
            openCorridorDoorQuestion(examQueue, idx);
          }}
          onLockedStationClick={(stationNumber) => {
            if (!muted) playWarningBuzz();
            showToast(
              `Station ${stationNumber} terkunci. Selesaikan Station ${activeCorridorStation.stationNumber} secara berurutan.`,
            );
          }}
          onEnterRoom={enterPhase2Work}
          onSelectCameraPreset={selectCameraPreset}
          onOpenStationQuestion={() => setInspectorTarget({ kind: 'door_paper' })}
          onWashHands={() => {
            if (!muted) playHandwashSound();
            setRuntime((prev) => ({ ...prev, washedHands: true }));
            recordTrigger('sikap_profesional', 'Cuci Tangan 6 Langkah / Hand Sanitizer', 15, 20);
          }}
          onOpenApd={() => setInspectorTarget({ kind: 'apd' })}
          onOpenReference={() => {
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
          onToggleCalculator={() => setFloatingCalcOpen((open) => !open)}
          onOpenNpc={() => {
            selectCameraPreset('npc');
            setOpenModal('npc');
          }}
          onOpenWorksheet={() => setOpenModal('worksheet')}
          onFinishRestStation={finalizeCurrentStation}
          onToggleInfoPanel={() => {
            setInfoPanelOpen((open) => {
              const next = !open;
              if (next) setUnreadInfoCount(0);
              return next;
            });
          }}
          onReplayAnnouncement={() => {
            if (announcementText) {
              speakOsceAnnouncement(announcementText, true, { skipLog: true });
            }
          }}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenTutorial={() => {
            setTutorialIsInitial(false);
            setShowControlsTutorial(true);
          }}
          onExit={() => setConfirmExitOpen(true)}
        />
      )}

      {/* PROTECTIVE EXIT CONFIRMATION POPUP (PREVENT ACCIDENTAL HOME / BERANDA TAP) */}
      {confirmExitOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f1722]/78 p-4"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setConfirmExitOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#fdf7e9] rounded-xl border-2 border-[#465e78] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-[#ffe0ea] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ffe0ea]">
                  TEMAN FARMASI · HIMBAUAN KELUAR SIMULASI
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  {sessionResults.length > 0
                    ? 'Akhiri Simulasi & Lihat Rapor?'
                    : 'Keluar ke Beranda Sekarang?'}
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-3.5 text-xs sm:text-sm text-[#233142]">
              <p className="leading-relaxed">
                {sessionResults.length > 0 ? (
                  <>
                    Anda baru menyelesaikan{' '}
                    <span className="font-bold">{sessionResults.length} dari 10 station</span>. Jika keluar sekarang,
                    sesi simulasi akan diakhiri dan progres station yang sedang berlangsung belum tersimpan.
                  </>
                ) : (
                  <>
                    Sesi simulasi OSCE Anda sedang berjalan. Jika keluar ke beranda sekarang, progres yang sedang
                    dikerjakan tidak tersimpan dan Anda harus memulai ulang dari <span className="font-bold">Station 1</span>.
                  </>
                )}
              </p>

              <div className="p-3 rounded-lg border bg-amber-50 border-amber-400 text-amber-950 text-xs leading-snug">
                <span className="font-bold">Himbauan: </span>
                Jika tombol beranda tertekan secara tidak sengaja, pilih{' '}
                <span className="font-bold">Lanjutkan Simulasi</span> agar sesi ujian Anda tetap aman dan tidak perlu
                mengulang dari awal.
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#fbf0d4] border-t border-[#6d86a1]/35 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmExitOpen(false);
                  stopSpeech();
                  unlockCorridorMovement();
                  setShowControlsTutorial(false);
                  setTutorialIsInitial(false);
                  if (sessionResults.length > 0) {
                    finishExamAndShowReport(sessionResults);
                  } else {
                    setView('lobby');
                  }
                }}
                className="sim-btn sim-btn-danger px-4 py-2.5 min-h-[42px] text-xs font-bold"
              >
                <Home className="w-3.5 h-3.5" />
                {sessionResults.length > 0 ? 'Ya, Akhiri & Lihat Rapor' : 'Ya, Keluar ke Beranda'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="sim-btn sim-btn-primary px-5 py-2.5 min-h-[42px] text-xs font-bold"
              >
                Lanjutkan Simulasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONTROLS TUTORIAL MODAL (DESKTOP & TABLET — SHOWN AT START & VIA ASSISTIVETOUCH PANDUAN) */}
      {showControlsTutorial && (
        <ControlsTutorialModal
          isMobileOrTablet={device.isMobileOrTablet}
          isInitialOnboarding={tutorialIsInitial}
          onConfirm={handleConfirmControlsTutorial}
        />
      )}

      {/* MODALS */}
      {(openModal === 'reference' || openModal === 'calculator') && (
        <ReferenceModal
          station={currentStation}
          initialTab={openModal === 'calculator' ? 'calculator' : 'books'}
          calculatorController={calculatorController}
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
          hasGatheredInfo={hasGatheredNpcInfo}
          onToggleMute={() => setMuted((m) => !m)}
          onSpeakingChange={setNpcSpeaking}
          onSendUtterance={handleSendNpcUtterance}
          onProceedToWorksheet={() => setOpenModal('worksheet')}
          onClose={() => setOpenModal('none')}
        />
      )}

      {openModal === 'worksheet' && (
        <WorksheetModal
          station={currentStation}
          runtime={runtime}
          isLastStation={queueIndex + 1 >= examQueue.length}
          isCalculatorOpen={floatingCalcOpen}
          hasGatheredNpcInfo={hasGatheredNpcInfo}
          onOpenNpc={() => {
            selectCameraPreset('npc');
            setOpenModal('npc');
          }}
          onToggleCalculator={() => setFloatingCalcOpen((open) => !open)}
          onFocusField={(field) => setActiveWorksheetField(field)}
          onUpdateAnswer={(fieldId, value) =>
            setRuntime((prev) => ({
              ...prev,
              worksheetAnswers: { ...prev.worksheetAnswers, [fieldId]: value },
            }))
          }
          onRequestStage1Acc={handleRequestStage1Acc}
          onSetQuarantine={handleSetQuarantine}
          onSetWaste={handleSetWaste}
          onSubmitStation={() => {
            setActiveWorksheetField(null);
            finalizeCurrentStation();
          }}
          onClose={() => {
            setActiveWorksheetField(null);
            setOpenModal('none');
          }}
        />
      )}

      {inspectorTarget && (
        <InspectionModal
          station={currentStation}
          runtime={runtime}
          target={inspectorTarget}
          hasGatheredNpcInfo={hasGatheredNpcInfo}
          onOpenNpc={() => {
            setInspectorTarget(null);
            selectCameraPreset('npc');
            setOpenModal('npc');
          }}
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

      {/* SCIENTIFIC CALCULATOR — ONLY AVAILABLE INSIDE STATION ROOMS (NOT IN CORRIDOR) */}
      {!isCorridor && (
        <FloatingCalculatorOverlay
          open={floatingCalcOpen}
          isPhone={device.isPhone || device.viewportWidth < 680}
          stationLabel={`TEMAN FARMASI · Day ${currentStation.day} · Station ${currentStation.stationNumber}/10`}
          controller={calculatorController}
          insertTargetLabel={
            openModal === 'worksheet'
              ? activeWorksheetField?.label ||
                currentStation.worksheetFields.find(
                  (f) => !currentStation.hasStagedAcc || !f.stage || f.stage === 1 || runtime.stage1AccApproved,
                )?.label ||
                null
              : null
          }
          onInsertResult={
            openModal === 'worksheet'
              ? (val) => {
                  const targetField =
                    activeWorksheetField ||
                    currentStation.worksheetFields.find(
                      (f) => !currentStation.hasStagedAcc || !f.stage || f.stage === 1 || runtime.stage1AccApproved,
                    );
                  if (!targetField) return;
                  setRuntime((prev) => ({
                    ...prev,
                    worksheetAnswers: { ...prev.worksheetAnswers, [targetField.id]: val },
                  }));
                  showToast(`Hasil ${val} disisipkan ke "${targetField.label}"`);
                }
              : undefined
          }
          onClose={() => setFloatingCalcOpen(false)}
        />
      )}

      {/* SMOOTH FADE-OUT / FADE-IN ROOM & STATION TRANSITION CURTAIN */}
      {sceneFadeOverlay}
    </div>
  );
}
