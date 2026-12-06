import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardEdit,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { StationConfig, StationRuntimeState } from '../types/osce';
import {
  prefetchSpeech,
  resolveNpcGender,
  speakIndonesian,
  stopNpcSpeechOnly,
  stopSpeech,
  unlockAudioContext,
} from '../utils/sound';
import {
  getStationPrefetchLines,
  hasDisclosedPatientName,
  isPatientNpc,
} from '../utils/npcConsultation';
import {
  isMicSupported,
  transcribeRecordedAudio,
  UniversalMicRecorder,
} from '../utils/micRecorder';

interface NpcDialogueModalProps {
  station: StationConfig;
  runtime: StationRuntimeState;
  muted: boolean;
  hasGatheredInfo: boolean;
  onToggleMute: () => void;
  onSpeakingChange: (speaking: boolean) => void;
  onSendUtterance: (utterance: string) => Promise<{ npcReply: string; unlockedClueLabels?: string[] }>;
  onProceedToWorksheet?: () => void;
  onClose: () => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  station,
  runtime,
  muted,
  hasGatheredInfo,
  onToggleMute,
  onSpeakingChange,
  onSendUtterance,
  onProceedToWorksheet,
  onClose,
}) => {
  const npc = station.npc;
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isNpcThinking, setIsNpcThinking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [speechDetected, setSpeechDetected] = useState(false);
  const [livePreview, setLivePreview] = useState('');
  const [recordedDraft, setRecordedDraft] = useState<string | null>(null);
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micStatus, setMicStatus] = useState<string>(
    'Tekan "Rekam Suara (Mic)" untuk mulai berbicara, lalu tekan "Selesai Rekam" untuk meninjau hasil sebelum dikirim.',
  );

  // Single persistent warm recorder per modal session (<10ms instant mic start on every turn!)
  const recorderRef = useRef<UniversalMicRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const prefetchedStationRef = useRef<string | null>(null);
  const stoppingRef = useRef(false);

  const npcGender = resolveNpcGender(npc);
  const npcGenderLabel = npcGender === 'male' ? 'Laki-laki' : 'Perempuan';
  const isPatient = isPatientNpc(npc);
  const nameConfirmed = hasDisclosedPatientName(station, runtime.transcript);
  const displayNpcName = isPatient && !nameConfirmed ? 'Pasien' : npc?.name || 'Pasien';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [runtime.transcript.length, isNpcThinking, isTranscribing, isRecording, livePreview, pendingUserText, recordedDraft]);

  // Silently pre-warm & pre-decode TTS cache for common consultation answers so NPC replies speak in <5ms!
  // Patient NEVER opens the conversation — participant always initiates first.
  useEffect(() => {
    if (!npc || muted) return;
    const key = `${station.id}:${npc.name}:${npcGender}`;
    if (prefetchedStationRef.current === key) return;
    prefetchedStationRef.current = key;
    const lines = getStationPrefetchLines(station);
    lines.forEach((line, idx) => {
      if (idx < 4) {
        prefetchSpeech(line, npcGender);
      } else {
        window.setTimeout(() => {
          prefetchSpeech(line, npcGender);
        }, (idx - 3) * 60);
      }
    });
  }, [station, npc, npcGender, muted]);

  // Clean up warm mic hardware tracks on modal close; preserve active proctor announcements!
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      recorderRef.current?.dispose();
      recorderRef.current = null;
      stopNpcSpeechOnly();
      onSpeakingChange(false);
    };
  }, [onSpeakingChange]);

  const speakNpcLine = useCallback(
    (line: string) => {
      if (!line.trim()) return;
      unlockAudioContext();
      speakIndonesian(
        line,
        () => onSpeakingChange(true),
        () => onSpeakingChange(false),
        muted,
        { profile: npcGender },
      );
    },
    [muted, npcGender, onSpeakingChange],
  );

  const submitMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      unlockAudioContext();
      setInputText('');
      setLivePreview('');
      setPendingUserText(clean);
      setIsNpcThinking(true);
      try {
        const { npcReply } = await onSendUtterance(clean);
        setPendingUserText(null);
        speakNpcLine(npcReply);
      } finally {
        setPendingUserText(null);
        setIsNpcThinking(false);
      }
    },
    [onSendUtterance, speakNpcLine],
  );

  const stopAndTranscribe = useCallback(async () => {
    if (stoppingRef.current || !recorderRef.current) return;
    stoppingRef.current = true;
    unlockAudioContext();

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    setAudioLevel(0);
    setSpeechDetected(false);
    setIsTranscribing(true);
    setMicStatus('Memproses suara Anda secara cepat...');

    try {
      const clip = await recorderRef.current.stop();
      if (!clip || (clip.durationMs < 220 && !clip.liveTranscript)) {
        setMicStatus('Rekaman terlalu singkat. Tekan "Rekam Suara", bicara dengan jelas, lalu jeda atau tekan "Selesai & Kirim".');
        setIsTranscribing(false);
        setLivePreview('');
        return;
      }

      const transcript = await transcribeRecordedAudio(clip);
      setIsTranscribing(false);
      setLivePreview('');

      if (!transcript) {
        setMicStatus('Suara belum terdengar jelas. Dekatkan mikrofon lalu ulangi pertanyaan Anda.');
        return;
      }

      // Hold transcribed recording for user confirmation (confirm & send, edit, or re-record)
      setRecordedDraft(transcript);
      setMicStatus('Hasil rekaman siap dikonfirmasi — periksa teks di bawah, ubah jika perlu, atau klik Rekam Ulang.');
    } catch {
      setIsTranscribing(false);
      setLivePreview('');
      setMicStatus('Kendala transkripsi suara. Silakan rekam ulang atau ketik pertanyaan di kolom bawah.');
    } finally {
      stoppingRef.current = false;
    }
  }, []);

  const startRecording = async () => {
    if (isRecording || isTranscribing || isNpcThinking) return;
    if (!isMicSupported()) {
      setMicStatus('Perangkat/browser ini tidak mengizinkan akses mikrofon. Anda dapat mengetik pertanyaan di kolom bawah.');
      return;
    }

    // Instant barge-in: immediately stop any playing NPC/proctor voice so mic captures cleanly without echo
    unlockAudioContext();
    stopSpeech();
    onSpeakingChange(false);
    setRecordedDraft(null);

    if (!recorderRef.current) {
      recorderRef.current = new UniversalMicRecorder();
    }

    try {
      stoppingRef.current = false;
      setLivePreview('');
      setSpeechDetected(false);
      setMicStatus('Mengaktifkan mikrofon responsif...');
      await recorderRef.current.start({
        onLevel: (level) => setAudioLevel(level),
        onSpeechDetected: () => {
          setSpeechDetected(true);
          setMicStatus('Suara tertangkap jelas — klik "Selesai Rekam" setelah selesai berbicara untuk mengecek hasil.');
        },
        onLivePreview: (preview) => setLivePreview(preview),
        autoStopOnSilence: false,
      });
      setIsRecording(true);
      setRecordSeconds(0);
      setMicStatus('Mikrofon aktif — silakan bicara sekarang, lalu klik "Selesai Rekam" saat selesai.');
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      setIsRecording(false);
      setAudioLevel(0);
      setSpeechDetected(false);
      const name = (err as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicStatus('Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser (Safari/Chrome), atau ketik pertanyaan.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setMicStatus('Mikrofon tidak terdeteksi di perangkat ini. Anda tetap dapat mengetik pertanyaan.');
      } else {
        setMicStatus('Gagal mengakses mikrofon. Pastikan tidak sedang dipakai aplikasi lain, lalu coba lagi.');
      }
    }
  };

  const confirmAndSendRecordedDraft = async () => {
    const clean = (recordedDraft || '').trim();
    if (!clean || isNpcThinking) return;
    setRecordedDraft(null);
    setMicStatus(`Terkirim: "${clean}"`);
    await submitMessage(clean);
  };

  const handleRerecordDraft = () => {
    setRecordedDraft(null);
    void startRecording();
  };

  const handleDiscardDraft = () => {
    setRecordedDraft(null);
    setMicStatus('Hasil rekaman dibatalkan. Tekan "Rekam Suara (Mic)" untuk merekam ulang.');
  };

  const cancelRecording = () => {
    stoppingRef.current = false;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current?.cancel();
    setIsRecording(false);
    setAudioLevel(0);
    setSpeechDetected(false);
    setLivePreview('');
    setRecordSeconds(0);
    setMicStatus('Rekaman dibatalkan. Mikrofon tetap siap digunakan kapan saja.');
  };

  if (!npc) return null;

  const userTurnCount = runtime.transcript.filter((t) => t.speaker === 'peserta').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2836]/80 p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[90vh] sim-console rounded-md flex flex-col overflow-hidden">
        {/* Console Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#ffe0ea]">
              TEMAN FARMASI · KONSOL WAWANCARA OSCE STATION {station.stationNumber}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate mt-0.5">
              Konsultasi Klinis — {displayNpcName}
            </h2>
            <p className="text-xs text-[#e2e8f0] mt-0.5 font-mono tabular-nums">
              {isPatient && !nameConfirmed ? 'Pasien Menunggu Sapaan Peserta' : npc.roleLabel} · Suara {npcGenderLabel} · Pertanyaan Diajukan: {userTurnCount}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              className={`sim-btn px-3 py-1.5 text-xs ${muted ? '' : 'sim-btn-blush'}`}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{muted ? 'Suara NPC Mati' : 'Suara NPC Aktif'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog NPC"
              className="sim-btn px-2.5 py-1.5 text-xs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Left: Transcript & High-Speed Universal Mic */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 min-h-[210px] sm:min-h-[240px] overflow-y-auto overscroll-contain p-4 sm:p-5 flex flex-col space-y-3 bg-[#f7eed8]">
              {runtime.transcript.length === 0 && !pendingUserText && !isRecording && !isTranscribing && (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-6 select-none">
                  <img
                    src="/assets/aistudio/chat_icon_nobg.png"
                    alt="Ikon obrolan"
                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain opacity-75 mb-3 pointer-events-none"
                  />
                  <p className="text-sm font-semibold text-[#465e78]">
                    Obrolan akan ditampilkan disini
                  </p>
                </div>
              )}

              {runtime.transcript.map((item, idx) => (
                <div key={idx} className={`flex ${item.speaker === 'peserta' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] rounded px-4 py-3 text-sm shadow-sm ${
                      item.speaker === 'peserta'
                        ? 'bg-[#2a3f54] text-white border-2 border-[#182433]'
                        : 'bg-[#fffdf7] border-2 border-[#6d86a1]/55 text-[#162332]'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-3 text-[11px] font-mono font-bold mb-1 pb-1 border-b ${
                        item.speaker === 'peserta'
                          ? 'text-[#ffe0ea] border-white/20'
                          : 'text-[#334b63] border-[#6d86a1]/20'
                      }`}
                    >
                      <span>
                        {item.speaker === 'peserta' ? 'APOTEKER (ANDA)' : displayNpcName.toUpperCase()} · {item.time}
                      </span>
                      {item.speaker === 'npc' && (
                        <button
                          type="button"
                          onClick={() => speakNpcLine(item.text)}
                          title="Putar ulang suara NPC"
                          className="sim-btn px-2 py-0.5 text-[10px]"
                        >
                          <Volume2 className="w-3 h-3" /> Putar
                        </button>
                      )}
                    </div>
                    <div className="leading-relaxed">{item.text}</div>
                  </div>
                </div>
              ))}

              {/* Real-time interactive typed transcript while pharmacist speaks into mic */}
              {(isRecording || (isTranscribing && livePreview)) && (
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded px-4 py-3 text-sm bg-[#2a3f54] text-white border-2 border-[#e6c3cd] shadow-md">
                    <div className="flex items-center justify-between gap-3 text-[10px] font-mono font-bold uppercase text-[#ffe0ea] mb-1 pb-1 border-b border-white/20">
                      <span className="flex items-center gap-1.5">
                        <Mic className="w-3 h-3 text-[#ffe0ea]" />
                        {isRecording ? 'APOTEKER (ANDA) · MENGETIK LANGSUNG DARI MIC' : 'APOTEKER (ANDA) · MEMFINALISASI TRANSKRIP'}
                      </span>
                      {isRecording && (
                        <span className="tabular-nums">00:{String(recordSeconds).padStart(2, '0')}</span>
                      )}
                    </div>
                    <div className="leading-relaxed">
                      {livePreview ? (
                        <>
                          <span>{livePreview}</span>
                          {isRecording && (
                            <span
                              aria-hidden="true"
                              className="inline-block w-1.5 h-4 ml-1 align-middle bg-[#ffe0ea] animate-pulse"
                            />
                          )}
                        </>
                      ) : (
                        <span className="text-[#d6e0ea] italic">
                          {speechDetected
                            ? 'Suara terdeteksi — mengubah ucapan menjadi teks secara langsung...'
                            : 'Silakan mulai berbicara, ucapan Anda akan tertulis langsung di sini...'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Keep pharmacist's just-spoken/typed question visible immediately while NPC prepares reply */}
              {pendingUserText && (
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded px-4 py-3 text-sm bg-[#2a3f54] text-white border-2 border-[#182433] shadow-sm">
                    <div className="text-[11px] font-mono font-bold text-[#ffe0ea] mb-1 pb-1 border-b border-white/20">
                      APOTEKER (ANDA) · TERKIRIM
                    </div>
                    <div className="leading-relaxed">{pendingUserText}</div>
                  </div>
                </div>
              )}

              {(isTranscribing || isNpcThinking) && (
                <div className="flex justify-start">
                  <div className="rounded border-2 border-[#6d86a1]/55 bg-[#fffdf7] px-4 py-2.5 text-xs font-mono font-semibold text-[#233142] flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#233142]" />
                    {isTranscribing
                      ? 'Mengonversi suara Anda menjadi teks...'
                      : `${displayNpcName} sedang menanggapi...`}
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Universal High-Speed Mic Console + Recording Confirmation + Text Input */}
            <div className="p-4 border-t-2 border-[#536b84]/45 bg-[#f2e5c8] space-y-2.5">
              {/* Recording Result Confirmation Box (Review / Edit / Re-record / Confirm & Send) */}
              {recordedDraft !== null && !isRecording && !isTranscribing && (
                <div className="rounded-md border-2 border-[#233142] bg-[#fffdf7] p-3.5 shadow-md space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#233142]">
                        Konfirmasi Hasil Rekaman Suara
                      </div>
                      <div className="text-xs text-[#465e78] mt-0.5">
                        Periksa hasil rekaman di bawah — apakah sudah benar, perlu diubah, atau ingin rekam ulang?
                      </div>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={recordedDraft}
                    onChange={(e) => setRecordedDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void confirmAndSendRecordedDraft();
                      }
                    }}
                    placeholder="Periksa atau edit teks hasil rekaman Anda di sini..."
                    className="w-full px-3 py-2 text-sm rounded sim-inset text-[#162332] focus:outline-none focus:border-[#233142] resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleDiscardDraft}
                      disabled={isNpcThinking}
                      className="sim-btn px-3 py-1.5 text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleRerecordDraft}
                      disabled={isNpcThinking}
                      className="sim-btn sim-btn-primary px-3.5 py-1.5 text-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#ffe0ea]" />
                      Rekam Ulang
                    </button>
                    <button
                      type="button"
                      onClick={() => void confirmAndSendRecordedDraft()}
                      disabled={!recordedDraft.trim() || isNpcThinking}
                      className="sim-btn sim-btn-accent px-4 py-1.5 text-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Sudah Benar &amp; Kirim
                    </button>
                  </div>
                </div>
              )}

              {/* Status & Live VU Audio Meter (Auto-Kirim toggle removed) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#162332] leading-snug">{micStatus}</div>
                {isRecording && (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${
                        speechDetected
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-700/40'
                          : 'bg-rose-100 text-rose-900 border-rose-700/40'
                      }`}
                    >
                      {speechDetected ? 'SUARA JELAS' : 'MENDENGARKAN'} 00:{String(recordSeconds).padStart(2, '0')}
                    </span>
                    <div className="w-24 h-2.5 bg-[#162332]/20 border border-[#162332]/40 rounded-sm overflow-hidden">
                      <div
                        className={`h-full transition-all duration-75 ${
                          speechDetected ? 'bg-emerald-700' : 'bg-rose-700'
                        }`}
                        style={{ width: `${Math.max(10, Math.round(audioLevel * 100))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    disabled={isTranscribing || isNpcThinking}
                    className="sim-btn sim-btn-primary px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap shrink-0"
                  >
                    <Mic className="w-4 h-4 text-[#ffe0ea]" />
                    Rekam Suara (Mic)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void stopAndTranscribe()}
                      className="sim-btn sim-btn-danger px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Selesai Rekam
                    </button>
                    <button
                      type="button"
                      onClick={cancelRecording}
                      className="sim-btn px-3 py-2.5 text-xs whitespace-nowrap shrink-0"
                    >
                      Batal
                    </button>
                  </>
                )}

                <input
                  type="text"
                  value={isRecording ? livePreview : inputText}
                  readOnly={isRecording}
                  disabled={isTranscribing || isNpcThinking}
                  onChange={(e) => {
                    if (!isRecording) setInputText(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isRecording) {
                      e.preventDefault();
                      void submitMessage(inputText);
                    }
                  }}
                  placeholder={
                    isRecording
                      ? 'Mengetik otomatis dari suara mikrofon Anda...'
                      : 'Atau ketik pertanyaan anamnesis langsung kepada pasien...'
                  }
                  className={`flex-1 min-w-[180px] px-3.5 py-2.5 text-sm rounded sim-inset text-[#162332] focus:outline-none focus:border-[#233142] ${
                    isRecording ? 'border-[#825665] bg-[#fff9fb] font-medium' : ''
                  }`}
                />

                <button
                  type="button"
                  disabled={!inputText.trim() || isRecording || isTranscribing || isNpcThinking}
                  onClick={() => void submitMessage(inputText)}
                  className="sim-btn sim-btn-accent px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Kirim
                </button>
              </div>
              {hasGatheredInfo && (
                <div className="pt-2.5 border-t border-[#536b84]/30 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="sim-btn sim-btn-primary px-3.5 py-2 text-xs"
                  >
                    Kembali ke Ruang 3D (Pilih / Resepkan Obat)
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {onProceedToWorksheet && (
                    <button
                      type="button"
                      onClick={onProceedToWorksheet}
                      className="sim-btn sim-btn-accent px-3.5 py-2 text-xs"
                    >
                      <ClipboardEdit className="w-3.5 h-3.5" />
                      Lanjut Isi Worksheet
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
