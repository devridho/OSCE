import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  Lock,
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
        setMicTestMsg('Browser tidak mendukung akses mikrofon; Anda tetap dapat mengetik pertanyaan wawancara.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicTestState('ok');
      setMicTestMsg('Mikrofon aktif dan siap digunakan di semua perangkat (Mac, iOS, iPad, Windows).');
    } catch {
      setMicTestState('error');
      setMicTestMsg('Izin mikrofon belum diberikan. Aktifkan izin mikrofon browser atau gunakan input teks.');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#fbf0d4] text-[#233142] flex flex-col">
      {/* Official TEMAN FARMASI Simulator Top Bar (Safe-Area Aware for iPhone/iPad/Desktop) */}
      <header className="sticky top-0 z-30 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] safe-header pb-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 sm:gap-6">
          <div className="min-w-0">
            <div className="text-[9px] sm:text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#e6c3cd] truncate">
              OFFICIAL 3D OSCE UKMPPAI SIMULATOR
            </div>
            <div className="text-sm sm:text-lg font-extrabold tracking-tight text-[#fbf0d4] truncate">
              TEMAN FARMASI · OSCE 3D
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-2 text-xs font-bold shrink-0">
            {[
              { id: 'paket', label: 'Paket Ujian' },
              { id: 'template', label: '10 Template 3D' },
              { id: 'gamifikasi', label: 'Peringkat & Badge' },
              { id: 'cms', label: 'Bank Soal CMS' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id as typeof activeNav)}
                className={`sim-btn px-3 py-2 text-xs whitespace-nowrap shrink-0 ${
                  activeNav === item.id ? 'sim-btn-blush' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={() => onStartFullExam(selectedDay)}
              className="sim-btn sim-btn-accent px-3 sm:px-4 py-2 min-h-[40px] text-xs whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Masuk Lorong Day {selectedDay}</span>
              <span className="sm:hidden">Mulai D{selectedDay}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Tactile Navigation Bar */}
      <div className="lg:hidden sticky top-[62px] sm:top-[68px] z-20 flex items-center gap-2 px-3 sm:px-6 py-2 bg-[#fdf7e9]/95 backdrop-blur-sm border-b-2 border-[#6d86a1]/30 overflow-x-auto">
        {[
          { id: 'paket', label: 'Paket Ujian' },
          { id: 'template', label: '10 Template 3D' },
          { id: 'gamifikasi', label: 'Peringkat & Badge' },
          { id: 'cms', label: 'Bank Soal CMS' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveNav(item.id as typeof activeNav)}
            className={`sim-btn px-3.5 py-2 min-h-[38px] text-xs whitespace-nowrap shrink-0 ${
              activeNav === item.id ? 'sim-btn-blush' : ''
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-8 safe-bottom space-y-5 sm:space-y-8">
        {activeNav === 'paket' && (
          <>
            {/* Hero Briefing & Session Setup */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
              <div className="lg:col-span-8 sim-console rounded-md p-5 sm:p-7 flex flex-col justify-between space-y-5 sm:space-y-6">
                <div className="space-y-3">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#465e78]">
                    TEMAN FARMASI · LORONG 3D OSCE UKMPPAI · 10 STATION BERURUTAN
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-extrabold text-[#233142] tracking-tight leading-tight max-w-2xl [text-wrap:balance]">
                    Simulator OSCE 3D Teman Farmasi — Station 1 sampai 10
                  </h1>
                  <p className="text-sm sm:text-base text-[#465e78] max-w-2xl leading-relaxed">
                    Mulai dari lorong ujian 3D Teman Farmasi dengan 10 ruangan berhadapan, wawancara suara NPC lintas perangkat, kalkulator scientific, dan lembar kerja ketik mandiri sesuai alur resmi OSCE Apoteker.
                  </p>
                </div>

                {/* Participant Setup + Mic Check */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t-2 border-[#6d86a1]/30">
                  <div>
                    <label className="block text-xs font-bold text-[#233142] mb-1.5">
                      Nama Peserta Ujian
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#6d86a1] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={participantName}
                        onChange={(e) => onChangeName(e.target.value)}
                        placeholder="Masukkan nama Anda..."
                        className="w-full pl-9 pr-3 py-2 text-sm rounded sim-inset text-[#233142] focus:outline-none focus:border-[#465e78]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#233142] mb-1.5">
                      Uji Mikrofon Perangkat (Mac, iOS, iPad, Windows)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={runMicTest}
                        className="sim-btn px-3.5 py-2 text-xs whitespace-nowrap"
                      >
                        <Mic className="w-4 h-4 text-[#465e78]" />
                        Tes Mikrofon
                      </button>
                      <span
                        className={`text-xs truncate ${
                          micTestState === 'ok'
                            ? 'text-emerald-800 font-semibold'
                            : micTestState === 'error'
                              ? 'text-amber-800'
                              : 'text-[#465e78]'
                        }`}
                      >
                        {micTestMsg || 'Siap rekam suara langsung atau input teks'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Day Selector & Primary CTA (Flexible Mobile, Tablet & Desktop) */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3.5 pt-4 border-t-2 border-[#6d86a1]/30">
                  <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
                    {([1, 2, 3] as DayId[]).map((d) => (
                      <button
                        type="button"
                        key={d}
                        onClick={() => onSelectDay(d)}
                        className={`sim-btn px-3 sm:px-4 py-2.5 sm:py-2 min-h-[42px] text-xs whitespace-nowrap ${
                          selectedDay === d ? 'sim-btn-active' : ''
                        }`}
                      >
                        Paket Day {d}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartFullExam(selectedDay)}
                    className="sim-btn sim-btn-primary w-full sm:w-auto px-5 sm:px-6 py-3 sm:py-2.5 min-h-[44px] text-xs sm:text-sm text-center"
                  >
                    <Play className="w-4 h-4 text-[#e6c3cd] shrink-0" />
                    <span>Masuk Lorong OSCE Teman Farmasi (Station 1)</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Candidate Badge Progress & 6 Competencies Briefing */}
              <div className="lg:col-span-4 sim-console rounded-md p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#465e78]">TEMAN FARMASI · KOMPETENSI</span>
                    <span className="text-xs font-mono font-bold text-[#233142] tabular-nums">
                      {unlockedBadges.length}/{BADGE_DEFINITIONS.length} Badge
                    </span>
                  </div>
                  <div className="text-lg font-extrabold text-[#233142]">Kandidat OSCE Apoteker</div>
                  <div className="w-full h-2.5 rounded-sm bg-[#e6c3cd]/50 border border-[#6d86a1]/45 overflow-hidden">
                    <div
                      className="h-full bg-[#465e78] transition-all duration-300"
                      style={{
                        width: `${Math.round((unlockedBadges.length / Math.max(1, BADGE_DEFINITIONS.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="text-xs text-[#465e78] flex items-center justify-between tabular-nums">
                    <span>Badge Kompetensi Terbuka</span>
                    <span>Standar Lulus &ge; 70%</span>
                  </div>
                </div>

                <div className="pt-4 border-t-2 border-[#6d86a1]/30 space-y-2.5">
                  <div className="text-xs font-bold text-[#233142]">6 Kompetensi Penilaian UKAI</div>
                  <div className="space-y-2">
                    {Object.entries(COMPETENCY_META).map(([key, meta]) => (
                      <div key={key} className="flex items-center justify-between text-xs">
                        <span className="text-[#233142]">{meta.shortLabel}</span>
                        <span className="font-mono text-[#465e78] tabular-nums">min. {meta.minStations} station</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t-2 border-[#6d86a1]/30 text-xs text-[#465e78] space-y-1">
                  <div>Aturan Berurutan: Wajib masuk mulai Station 1 → 10 melalui lorong OSCE.</div>
                  <div className="font-bold text-[#233142]">
                    Alur Klinis: Dengarkan himbauan lorong → Baca soal di pintu → Gali info pasien → Resepkan obat &amp; ketik worksheet.
                  </div>
                </div>
              </div>
            </section>

            {/* 10-Station Sequential Mapping Table for Selected Day */}
            <section className="sim-console rounded-md overflow-hidden">
              <div className="px-6 py-4 border-b-2 border-[#6d86a1]/35 flex flex-wrap items-center justify-between gap-3 bg-[#e6c3cd]/30">
                <div>
                  <h2 className="text-base font-bold text-[#233142]">
                    TEMAN FARMASI — Urutan 10 Station di Lorong OSCE (Day {selectedDay})
                  </h2>
                  <p className="text-xs text-[#465e78] mt-0.5">
                    Tema dan kisi-kisi seluruh station dirahasiakan. Klik lembar soal di pintu tiap station secara berurutan dari Station 1 hingga 10.
                  </p>
                </div>
                <div className="text-xs font-mono font-bold text-[#465e78] tabular-nums">
                  10 STATION BERURUTAN · TEMAN FARMASI
                </div>
              </div>

              {/* Mobile & Narrow Tablet Card List (Zero Horizontal Scroll Required) */}
              <div className="md:hidden divide-y divide-[#6d86a1]/25">
                {dayStations.map((st) => {
                  const isFirst = st.stationNumber === 1;
                  const sideLabel = st.stationNumber % 2 === 1 ? 'Sisi Kiri Lorong' : 'Sisi Kanan Lorong';
                  return (
                    <div key={st.id} className="p-4 flex flex-col gap-2.5 bg-[#fdfaf2]/70">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-sm text-[#233142] tabular-nums">
                          Station {st.stationNumber}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-[#465e78]">
                          {sideLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#465e78] leading-snug">
                        Tema &amp; soal dirahasiakan — terbuka saat mengklik lembar soal di pintu Station {st.stationNumber}.
                      </p>
                      {isFirst ? (
                        <button
                          type="button"
                          onClick={() => onStartSingleStation(st)}
                          className="sim-btn sim-btn-primary w-full py-2.5 min-h-[42px] text-xs"
                        >
                          <Play className="w-3.5 h-3.5 text-[#e6c3cd]" />
                          Mulai dari Station 1
                        </button>
                      ) : (
                        <div className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#e6c3cd]/45 border border-[#6d86a1]/45 text-xs font-semibold text-[#465e78]">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Terkunci · Selesaikan Station {st.stationNumber - 1}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Tablet Landscape & Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#fbf0d4] border-b border-[#6d86a1]/30 text-xs text-[#465e78]">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">Station</th>
                      <th className="text-left px-5 py-3 font-semibold">Posisi di Lorong</th>
                      <th className="text-left px-5 py-3 font-semibold">Keterangan Soal</th>
                      <th className="text-right px-5 py-3 font-semibold">Status Akses</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#6d86a1]/20">
                    {dayStations.map((st) => {
                      const isFirst = st.stationNumber === 1;
                      const sideLabel = st.stationNumber % 2 === 1 ? 'Sisi Kiri Lorong' : 'Sisi Kanan Lorong';
                      return (
                        <tr key={st.id} className="hover:bg-[#e6c3cd]/20 transition-colors">
                          <td className="px-5 py-3.5 font-mono font-bold text-[#233142] whitespace-nowrap tabular-nums">
                            Station {st.stationNumber}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#465e78] whitespace-nowrap">
                            {sideLabel}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#465e78]">
                            Tema &amp; soal dirahasiakan — terbuka saat mengklik lembar soal di pintu Station {st.stationNumber}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {isFirst ? (
                              <button
                                type="button"
                                onClick={() => onStartSingleStation(st)}
                                className="sim-btn sim-btn-primary px-3.5 py-2 text-xs"
                              >
                                Mulai dari Station 1
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#e6c3cd]/45 border border-[#6d86a1]/45 text-xs font-semibold text-[#465e78]">
                                <Lock className="w-3.5 h-3.5" />
                                Terkunci · Selesaikan Station {st.stationNumber - 1}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
                <h2 className="text-xl font-bold text-[#233142]">Arsitektur Data-Driven: 10 Template Ruangan 3D</h2>
                <p className="text-sm text-[#465e78] mt-1">
                  Ilustrasi 3D dibuat dalam 10 template ruangan farmasi lengkap sesuai blueprint UKAI; data soal, label kemasan, kondisi fisik obat, hasil lab/kurva, dan dialog berganti dinamis untuk Day 1–3.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.values(TEMPLATE_DIRECTORY).map((tpl) => (
                  <div key={tpl.id} className="bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/40 p-5 space-y-3 shadow-sm">
                    <div className="text-xs font-mono font-semibold text-[#465e78]">
                      Template {tpl.id} · {tpl.area} · {tpl.interactiveMic ? 'Mikrofon NPC' : 'Objek & Worksheet'}
                    </div>
                    <h3 className="text-base font-semibold text-[#233142]">{tpl.name}</h3>
                    <div className="text-xs text-[#465e78]">{tpl.roomType}</div>
                    <ul className="space-y-1 pt-2 border-t border-[#6d86a1]/25 text-xs text-[#233142]">
                      {tpl.keyEquipment.map((eq, i) => (
                        <li key={i}>• {eq}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/40 overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-[#6d86a1]/30 bg-[#e6c3cd]/25">
                <h2 className="text-base font-semibold text-[#233142] flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#465e78]" />
                  Lampiran A — Bank Induk 35 Kategori Terapi Obat
                </h2>
              </div>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#fbf0d4] border-b border-[#6d86a1]/30 sticky top-0">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-semibold text-[#465e78]">#</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-[#465e78]">Kategori Terapi</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-[#465e78]">Contoh Zat Aktif</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-[#465e78]">Bentuk Sediaan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#6d86a1]/20">
                    {BANK_OBAT_CATEGORIES.map((cat) => (
                      <tr key={cat.id}>
                        <td className="px-4 py-2.5 font-mono text-[#465e78] tabular-nums">{cat.id}</td>
                        <td className="px-4 py-2.5 font-semibold text-[#233142]">{cat.category}</td>
                        <td className="px-4 py-2.5 text-[#233142]">{cat.examples}</td>
                        <td className="px-4 py-2.5 text-[#465e78]">{cat.forms}</td>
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
            <section className="lg:col-span-7 bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/40 p-6 space-y-4 shadow-sm">
              <h2 className="text-base font-semibold text-[#233142] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#465e78]" />
                Koleksi Badge Kompetensi UKAI
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BADGE_DEFINITIONS.map((b) => {
                  const unlocked = unlockedBadges.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`p-4 rounded-lg border ${
                        unlocked ? 'bg-[#e6c3cd]/35 border-[#6d86a1]' : 'bg-[#fbf0d4]/70 border-[#6d86a1]/30 opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#233142]">{b.title}</span>
                        {unlocked && <CheckCircle2 className="w-4 h-4 text-[#465e78] shrink-0" />}
                      </div>
                      <p className="text-xs text-[#465e78] mt-1.5 leading-relaxed">{b.description}</p>
                      <div className="text-[11px] font-medium text-[#465e78] mt-2">{b.requirement}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/40 p-6 space-y-4 shadow-sm">
              <h2 className="text-base font-semibold text-[#233142] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#6d86a1]" />
                Papan Peringkat (Leaderboard OSCE)
              </h2>
              <div className="divide-y divide-[#6d86a1]/20">
                {leaderboard.map((entry, idx) => (
                  <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-sm font-mono font-bold text-[#465e78] tabular-nums">
                        #{idx + 1}
                      </span>
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[#fbf0d4] text-xs font-bold shrink-0"
                        style={{ backgroundColor: '#465e78' }}
                      >
                        {entry.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#233142] truncate">{entry.name}</div>
                        <div className="text-xs text-[#465e78] truncate">
                          Day {entry.day} · {entry.levelTitle}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-sm font-bold text-[#465e78]">{entry.scorePercent}%</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: Data-Driven CMS Bank Soal */}
        {activeNav === 'cms' && (
          <section className="bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/40 p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#233142] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#465e78]" />
                  CMS Bank Soal Dosen (Arsitektur Data-Driven)
                </h2>
                <p className="text-xs text-[#465e78] mt-1">
                  Tim farmasi/dosen dapat mengubah skenario soal, memetakan Day 3 Station 10 ke salah satu dari 10 template 3D, atau mengganti kondisi obat tanpa mengubah kode 3D.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#e6c3cd]/45 rounded-lg">
                {([1, 2, 3] as DayId[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => onSelectDay(d)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                      selectedDay === d ? 'bg-[#465e78] text-[#fbf0d4] shadow-sm' : 'text-[#233142]'
                    }`}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#6d86a1]/20 border border-[#6d86a1]/35 rounded-lg bg-white/70">
              {dayStations.map((st) => (
                <div key={st.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#233142]">
                      Day {st.day} · Station {st.stationNumber}: {st.title}
                    </div>
                    <div className="text-xs text-[#465e78] mt-0.5">
                      Template {st.templateId} ({st.templateName}) · {st.drugs.length} objek obat · {st.worksheetFields.length} butir rubrik
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!st.isRestStation && (
                      <button
                        onClick={() => setEditingStation(st)}
                        className="px-3 py-1.5 rounded-lg border border-[#6d86a1]/45 bg-[#fdf7e9] text-xs font-semibold text-[#233142] hover:bg-[#e6c3cd]/40"
                      >
                        Edit Soal
                      </button>
                    )}
                    <button
                      onClick={() => onStartFullExam(st.day)}
                      className="px-3 py-1.5 rounded-lg bg-[#465e78] text-[#fbf0d4] text-xs font-semibold hover:bg-[#354b62]"
                    >
                      Buka Lorong Day {st.day}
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
