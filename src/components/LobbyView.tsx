import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  Mic,
  Play,
  SlidersHorizontal,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  BADGE_DEFINITIONS,
  BANK_OBAT_CATEGORIES,
  COMPETENCY_META,
  getLevelFromXp,
  TEMPLATE_DIRECTORY,
} from '../data/bankData';
import { DayId, LeaderboardEntry, StationConfig } from '../types/osce';

interface LobbyViewProps {
  participantName: string;
  onChangeName: (name: string) => void;
  selectedDay: DayId;
  onSelectDay: (day: DayId) => void;
  stations: StationConfig[];
  onUpdateStation: (updated: StationConfig) => void;
  onStartFullExam: (day: DayId) => void;
  onStartSingleStation: (station: StationConfig) => void;
  totalXp: number;
  unlockedBadges: string[];
  leaderboard: LeaderboardEntry[];
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  participantName,
  onChangeName,
  selectedDay,
  onSelectDay,
  stations,
  onUpdateStation,
  onStartFullExam,
  onStartSingleStation,
  totalXp,
  unlockedBadges,
  leaderboard,
}) => {
  const [activeNav, setActiveNav] = useState<'paket' | 'template' | 'gamifikasi' | 'cms'>('paket');
  const [micTestState, setMicTestState] = useState<'idle' | 'ok' | 'error'>('idle');
  const [micTestMsg, setMicTestMsg] = useState('');
  const [editingStation, setEditingStation] = useState<StationConfig | null>(null);

  const dayStations = stations
    .filter((s) => s.day === selectedDay)
    .sort((a, b) => a.stationNumber - b.stationNumber);

  const levelInfo = getLevelFromXp(totalXp);

  const runMicTest = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMicTestState('error');
        setMicTestMsg('Browser tidak mendukung akses mikrofon; mode ketik & pertanyaan cepat tetap aktif.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicTestState('ok');
      setMicTestMsg('Mikrofon aktif dan siap untuk wawancara NPC (Template 6, 7, dan 9).');
    } catch {
      setMicTestState('error');
      setMicTestMsg('Izin mikrofon belum diberikan. Anda tetap dapat mensimulasikan wawancara via teks & prompt.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <div className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Teman Farmasi OSCE 3D
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              { id: 'paket', label: 'Paket Ujian' },
              { id: 'template', label: '10 Template 3D' },
              { id: 'gamifikasi', label: 'Peringkat & Badge' },
              { id: 'cms', label: 'Bank Soal CMS' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id as typeof activeNav)}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 ${
                  activeNav === item.id
                    ? 'text-teal-700 font-semibold border-b-2 border-teal-700'
                    : 'hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={() => onStartFullExam(selectedDay)}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Mulai Ujian Day {selectedDay}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Nav */}
      <div className="md:hidden flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-200 overflow-x-auto">
        {[
          { id: 'paket', label: 'Paket Ujian' },
          { id: 'template', label: '10 Template' },
          { id: 'gamifikasi', label: 'Badge' },
          { id: 'cms', label: 'CMS Soal' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveNav(item.id as typeof activeNav)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              activeNav === item.id ? 'bg-teal-700 text-white' : 'text-slate-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        {activeNav === 'paket' && (
          <>
            {/* Hero Briefing & Session Setup */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="text-xs font-medium text-teal-700">
                    Simulator UKMPPAI Berbasis WebGL · Blueprint UKAI OSCE · 10 Template Modular
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight max-w-2xl [text-wrap:balance]">
                    Simulasi 3D OSCE Apoteker untuk Day 1 sampai Day 3
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
                    Latih seluruh 6 kompetensi UKAI dalam 10 ruangan 3D interaktif dengan timer 3 fase (1 menit baca soal, 9 menit mengerjakan, 1 menit pindah ruangan), wawancara NPC bermikrofon, kondisi visual obat dinamis, dan evaluasi rapor otomatis.
                  </p>
                </div>

                {/* Participant Setup + Mic Check */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nama Peserta Ujian
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={participantName}
                        onChange={(e) => onChangeName(e.target.value)}
                        placeholder="Masukkan nama Anda..."
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Uji Mikrofon Browser (Template 6, 7 & 9)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={runMicTest}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Mic className="w-4 h-4 text-teal-700" />
                        Tes Mikrofon
                      </button>
                      <span
                        className={`text-xs truncate ${
                          micTestState === 'ok'
                            ? 'text-emerald-700 font-medium'
                            : micTestState === 'error'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {micTestMsg || 'Opsional — mode teks & prompt selalu tersedia'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Day Selector & Primary CTA */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {([1, 2, 3] as DayId[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => onSelectDay(d)}
                        className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          selectedDay === d
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Paket Day {d}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => onStartFullExam(selectedDay)}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4" />
                    Mulai 10 Station Day {selectedDay}
                  </button>
                </div>
              </div>

              {/* Right Column: Candidate Progress & 6 Competencies Briefing */}
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Progres Gamifikasi Peserta</span>
                    <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums">
                      Level {levelInfo.level} · {totalXp} XP
                    </span>
                  </div>
                  <div className="text-lg font-bold text-slate-900">{levelInfo.title}</div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 transition-all duration-300"
                      style={{ width: `${levelInfo.progressPercent}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 flex items-center justify-between tabular-nums">
                    <span>Badge Terbuka: {unlockedBadges.length}/{BADGE_DEFINITIONS.length}</span>
                    <span>Target Berikutnya: {levelInfo.nextLevelXp} XP</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">6 Kompetensi Penilaian UKAI</div>
                  <div className="space-y-2">
                    {Object.entries(COMPETENCY_META).map(([key, meta]) => (
                      <div key={key} className="flex items-center justify-between text-xs">
                        <span className="text-slate-700">{meta.shortLabel}</span>
                        <span className="font-mono text-slate-500 tabular-nums">min. {meta.minStations} station</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
                  Aturan Waktu: 1 mnt baca pintu · 9 mnt kerja · 1 mnt pindah (Station 5 selalu Ruang Istirahat).
                </div>
              </div>
            </section>

            {/* 10-Station Mapping Table for Selected Day (Lampiran F) */}
            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Peta 10 Station Paket Ujian — Day {selectedDay}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih &ldquo;Mulai 10 Station&rdquo; untuk putaran penuh atau klik salah satu station untuk latihan langsung.
                  </p>
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  9 Station Soal · 1 Ruang Istirahat (Station 5)
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">Station</th>
                      <th className="text-left px-5 py-3 font-semibold">Judul Kasus</th>
                      <th className="text-left px-5 py-3 font-semibold">Template Ruangan</th>
                      <th className="text-left px-5 py-3 font-semibold">Mode Interaksi</th>
                      <th className="text-right px-5 py-3 font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dayStations.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                          S{st.stationNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{st.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{st.shortSubtitle}</div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-700">
                          <span className="font-mono font-semibold text-teal-700">T{st.templateId}</span> · {st.blueprintArea}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {st.isRestStation
                            ? 'Istirahat (Tanpa Soal)'
                            : st.hasMicInteraction
                              ? 'Interaktif Mic & Dialog NPC'
                              : st.hasStagedAcc
                                ? 'Alur Bertahap ACC Penguji'
                                : 'Objek 3D & Worksheet'}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => onStartSingleStation(st)}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:border-teal-700 hover:text-teal-800 transition-colors"
                          >
                            Masuk Station
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: 10 Modular Room Templates & 35 Drug Bank Categories */}
        {activeNav === 'template' && (
          <div className="space-y-8">
            <section className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Arsitektur Data-Driven: 10 Template Ruangan 3D</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Ilustrasi 3D dibuat sekali dalam 10 template ruangan modular; data soal, label kemasan, kondisi fisik obat, hasil lab/kurva, dan pohon dialog berganti dinamis untuk Day 1, Day 2, dan Day 3.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.values(TEMPLATE_DIRECTORY).map((tpl) => (
                  <div key={tpl.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <div className="text-xs font-mono font-semibold text-teal-700">
                      Template {tpl.id} · {tpl.area} · {tpl.interactiveMic ? 'Mikrofon NPC' : 'Objek & Worksheet'}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{tpl.name}</h3>
                    <div className="text-xs text-slate-500">{tpl.roomType}</div>
                    <ul className="space-y-1 pt-2 border-t border-slate-100 text-xs text-slate-700">
                      {tpl.keyEquipment.map((eq, i) => (
                        <li key={i}>• {eq}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Database className="w-4 h-4 text-teal-700" />
                  Lampiran A — Bank Induk 35 Kategori Terapi Obat
                </h2>
              </div>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-semibold text-slate-600">#</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-slate-600">Kategori Terapi</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-slate-600">Contoh Zat Aktif</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-slate-600">Bentuk Sediaan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {BANK_OBAT_CATEGORIES.map((cat) => (
                      <tr key={cat.id}>
                        <td className="px-4 py-2.5 font-mono text-slate-500 tabular-nums">{cat.id}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{cat.category}</td>
                        <td className="px-4 py-2.5 text-slate-700">{cat.examples}</td>
                        <td className="px-4 py-2.5 text-slate-500">{cat.forms}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: Gamification Badges & Leaderboard */}
        {activeNav === 'gamifikasi' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-teal-700" />
                Koleksi Badge Kompetensi UKAI
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BADGE_DEFINITIONS.map((b) => {
                  const unlocked = unlockedBadges.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`p-4 rounded-lg border ${
                        unlocked ? 'bg-teal-50/60 border-teal-300' : 'bg-slate-50/70 border-slate-200 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{b.title}</span>
                        {unlocked && <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{b.description}</p>
                      <div className="text-[11px] font-medium text-slate-500 mt-2">{b.requirement}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                Papan Peringkat (Leaderboard OSCE)
              </h2>
              <div className="divide-y divide-slate-100">
                {leaderboard.map((entry, idx) => (
                  <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-sm font-mono font-bold text-slate-500 tabular-nums">
                        #{idx + 1}
                      </span>
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                        style={{ backgroundColor: entry.avatarColor }}
                      >
                        {entry.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{entry.name}</div>
                        <div className="text-xs text-slate-500 truncate">
                          Day {entry.day} · {entry.levelTitle}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-sm font-bold text-teal-700">{entry.scorePercent}%</div>
                      <div className="text-[11px] text-slate-500">{entry.xp} XP</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: Data-Driven CMS Bank Soal (Dosen Editor — including Day 3 Station 10!) */}
        {activeNav === 'cms' && (
          <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-teal-700" />
                  CMS Bank Soal Dosen (Arsitektur Data-Driven)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Tim farmasi/dosen dapat mengubah skenario soal, memetakan Day 3 Station 10 ke salah satu dari 10 template 3D, atau mengganti kondisi obat tanpa mengubah kode 3D.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {([1, 2, 3] as DayId[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => onSelectDay(d)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                      selectedDay === d ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {dayStations.map((st) => (
                <div key={st.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Day {st.day} · Station {st.stationNumber}: {st.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Template {st.templateId} ({st.templateName}) · {st.drugs.length} objek obat · {st.worksheetFields.length} butir rubrik
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!st.isRestStation && (
                      <button
                        onClick={() => setEditingStation(st)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:border-teal-700 hover:text-teal-800"
                      >
                        Edit Soal
                      </button>
                    )}
                    <button
                      onClick={() => onStartSingleStation(st)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      Uji di 3D
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* CMS Station Quick Editor Modal */}
      {editingStation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Edit Soal Data-Driven — {editingStation.id}
                </h3>
              </div>
              <button onClick={() => setEditingStation(null)} className="p-1.5 text-slate-500 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Kasus Station</label>
                <input
                  type="text"
                  value={editingStation.title}
                  onChange={(e) => setEditingStation({ ...editingStation, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Template Ruangan 3D (T1–T9)</label>
                <select
                  value={editingStation.templateId}
                  onChange={(e) => {
                    const tid = Number(e.target.value) as StationConfig['templateId'];
                    const meta = TEMPLATE_DIRECTORY[tid];
                    setEditingStation({
                      ...editingStation,
                      templateId: tid,
                      templateName: meta.name,
                      blueprintArea: meta.area,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => (
                    <option key={id} value={id}>
                      Template {id} — {TEMPLATE_DIRECTORY[id as StationConfig['templateId']].name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Skenario Kertas Pintu (Fase 1)</label>
                <textarea
                  rows={3}
                  value={editingStation.doorInstruction.scenario}
                  onChange={(e) =>
                    setEditingStation({
                      ...editingStation,
                      doorInstruction: { ...editingStation.doorInstruction, scenario: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pembahasan & Kunci Evaluasi</label>
                <textarea
                  rows={3}
                  value={editingStation.pembahasan}
                  onChange={(e) => setEditingStation({ ...editingStation, pembahasan: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                onClick={() => setEditingStation(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  onUpdateStation(editingStation);
                  setEditingStation(null);
                }}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
              >
                Simpan Perubahan ke Bank Soal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
