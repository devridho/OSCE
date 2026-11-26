import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, HelpCircle, Mic, MicOff, Send, Volume2, VolumeX, X } from 'lucide-react';
import { DialoguePrompt, StationConfig, StationRuntimeState } from '../types/osce';
import { speakIndonesian } from '../utils/sound';

interface NpcDialogueModalProps {
  station: StationConfig;
  runtime: StationRuntimeState;
  muted: boolean;
  onToggleMute: () => void;
  onSpeakingChange: (speaking: boolean) => void;
  onSendUtterance: (utterance: string, forcedPrompt?: DialoguePrompt) => { npcReply: string; unlockedClueLabel?: string };
  onClose: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  station,
  runtime,
  muted,
  onToggleMute,
  onSpeakingChange,
  onSendUtterance,
  onClose,
}) => {
  const npc = station.npc;
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micStatus, setMicStatus] = useState<string>('');
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [runtime.transcript.length]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      onSpeakingChange(false);
    };
  }, [onSpeakingChange]);

  if (!npc) return null;

  const submitMessage = (text: string, prompt?: DialoguePrompt) => {
    const clean = text.trim();
    if (!clean) return;
    const { npcReply } = onSendUtterance(clean, prompt);
    setInputText('');
    speakIndonesian(
      npcReply,
      () => onSpeakingChange(true),
      () => onSpeakingChange(false),
      muted,
    );
  };

  const toggleMicrophone = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      setMicStatus('Mikrofon berhenti.');
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicStatus('Browser tidak mendukung Web Speech STT. Gunakan input teks atau tombol pertanyaan cepat di bawah.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'id-ID';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let finalStr = '';
        for (let i = 0; i < event.results.length; i++) {
          finalStr += event.results[i][0].transcript;
        }
        setInputText(finalStr);
      };
      rec.onerror = (err) => {
        setIsListening(false);
        setMicStatus(
          err.error === 'not-allowed'
            ? 'Izin mikrofon ditolak browser. Anda tetap bisa mengetik atau memakai tombol pertanyaan wawancara.'
            : `Kendala mikrofon (${err.error}). Coba ulangi atau ketik pertanyaan.`,
        );
      };
      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setMicStatus('Mendengarkan suara Anda (Bahasa Indonesia)... Tekan kirim setelah selesai bicara.');
    } catch {
      setIsListening(false);
      setMicStatus('Tidak dapat mengaktifkan mikrofon. Gunakan input teks atau pertanyaan cepat.');
    }
  };

  const unlockedCount = runtime.unlockedClueIds.length;
  const totalClues = npc.hiddenClues.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Wawancara & Dialog Interaktif — {npc.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {npc.roleLabel} · Clue Terungkap: {unlockedCount}/{totalClues} · Mikrofon STT Bahasa Indonesia
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMute}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-teal-700" />}
              {muted ? 'Suara NPC Mati' : 'Suara NPC Aktif'}
            </button>
            <button
              onClick={onClose}
              aria-label="Tutup dialog NPC"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Left: Transcript & Mic */}
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/50">
              {/* Greeting bubble */}
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-xl px-4 py-3 bg-white border border-slate-200 text-sm text-slate-800">
                  <div className="text-[11px] font-semibold text-teal-700 mb-1">{npc.name}</div>
                  {npc.greeting}
                </div>
              </div>

              {runtime.transcript.map((item, idx) => (
                <div key={idx} className={`flex ${item.speaker === 'peserta' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                      item.speaker === 'peserta'
                        ? 'bg-teal-700 text-white'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-semibold mb-1 ${
                        item.speaker === 'peserta' ? 'text-teal-100' : 'text-teal-700'
                      }`}
                    >
                      {item.speaker === 'peserta' ? 'Anda (Apoteker)' : npc.name} · {item.time}
                    </div>
                    <div>{item.text}</div>
                    {item.clueUnlocked && (
                      <div className="mt-2 pt-2 border-t border-teal-200/60 text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Clue Tersembunyi Terbuka: {item.clueUnlocked}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Interview Prompts */}
            <div className="px-5 py-3 border-t border-slate-200 bg-white">
              <div className="text-[11px] font-medium text-slate-500 mb-2">
                Pertanyaan Wawancara Cepat (atau ucapkan langsung via Mikrofon):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {npc.quickPrompts.map((qp) => (
                  <button
                    key={qp.id}
                    onClick={() => submitMessage(qp.utterance, qp)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-600 hover:text-teal-800 hover:bg-teal-50/50 transition-colors text-left"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mic + Text Input Bar */}
            <div className="p-4 border-t border-slate-200 bg-slate-50">
              {micStatus && <div className="text-xs text-slate-600 mb-2">{micStatus}</div>}
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleMicrophone}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isListening
                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {isListening ? 'Berhenti' : 'Bicara Mic'}
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitMessage(inputText);
                  }}
                  placeholder="Tanyakan gejala, alergi, kehamilan, obat rutin, atau sampaikan rekomendasi..."
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  onClick={() => submitMessage(inputText)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Kirim
                </button>
              </div>
            </div>
          </div>

          {/* Right: Hidden Clues Tracker */}
          <div className="w-full md:w-72 border-t md:border-t-0 md:border-l border-slate-200 bg-slate-50 p-5 overflow-y-auto shrink-0">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Clue Tersembunyi NPC</h3>
            <p className="text-xs text-slate-500 mb-4">
              Sesuai panduan OSCE, informasi krusial baru muncul jika Anda menanyakan poin kuncinya.
            </p>
            <div className="space-y-3">
              {npc.hiddenClues.map((clue) => {
                const unlocked = runtime.unlockedClueIds.includes(clue.id);
                return (
                  <div
                    key={clue.id}
                    className={`p-3 rounded-lg border text-xs ${
                      unlocked
                        ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {unlocked ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span>{unlocked ? clue.label : 'Informasi Belum Digali'}</span>
                    </div>
                    <p className="mt-1.5 leading-relaxed">
                      {unlocked
                        ? clue.detail
                        : 'Gali melalui wawancara (misal: riwayat obat lain, alergi, kondisi hamil/menyusui, atau tanda bahaya).'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
