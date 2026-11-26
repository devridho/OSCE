import React from 'react';
import { Award, CheckCircle2, Home, RotateCcw, Trophy } from 'lucide-react';
import { BADGE_DEFINITIONS, COMPETENCY_META, getLevelFromXp } from '../data/bankData';
import { CompetencyKey, DayId, LeaderboardEntry, StationResultSummary } from '../types/osce';

interface ReportViewProps {
  participantName: string;
  day: DayId;
  results: StationResultSummary[];
  totalXp: number;
  newlyUnlockedBadges: string[];
  allUnlockedBadges: string[];
  leaderboard: LeaderboardEntry[];
  onReplayDay: () => void;
  onBackToLobby: () => void;
}

const COMP_KEYS: CompetencyKey[] = [
  'pengumpulan_data',
  'penetapan_masalah',
  'penyelesaian_masalah',
  'pencatatan_pelaporan',
  'komunikasi_efektif',
  'sikap_profesional',
];

const CompetencyRadarSvg: React.FC<{ averages: Record<CompetencyKey, number> }> = ({ averages }) => {
  const cx = 160;
  const cy = 145;
  const rMax = 96;

  const pointAt = (idx: number, pct: number) => {
    const angle = (Math.PI * 2 * idx) / COMP_KEYS.length - Math.PI / 2;
    const r = (Math.max(5, pct) / 100) * rMax;
    return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
  };

  const polyPoints = COMP_KEYS.map((k, i) => {
    const pt = pointAt(i, averages[k]);
    return `${pt.x},${pt.y}`;
  }).join(' ');

  return (
    <svg viewBox="0 0 320 295" className="w-full max-w-xs mx-auto">
      {[25, 50, 75, 100].map((ring) => (
        <polygon
          key={ring}
          points={COMP_KEYS.map((_, i) => {
            const pt = pointAt(i, ring);
            return `${pt.x},${pt.y}`;
          }).join(' ')}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth={1}
        />
      ))}
      {COMP_KEYS.map((k, i) => {
        const edge = pointAt(i, 100);
        const lbl = pointAt(i, 122);
        return (
          <g key={k}>
            <line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke="#e2e8f0" strokeWidth={1} />
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              fill="#334155"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="Plus Jakarta Sans, sans-serif"
            >
              {COMPETENCY_META[k].shortLabel}
            </text>
          </g>
        );
      })}
      <polygon points={polyPoints} fill="rgba(13, 148, 136, 0.24)" stroke="#0f766e" strokeWidth={2.2} />
      {COMP_KEYS.map((k, i) => {
        const pt = pointAt(i, averages[k]);
        return <circle key={k} cx={pt.x} cy={pt.y} r={3.5} fill="#0f766e" />;
      })}
    </svg>
  );
};

export const ReportView: React.FC<ReportViewProps> = ({
  participantName,
  day,
  results,
  totalXp,
  newlyUnlockedBadges,
  allUnlockedBadges,
  leaderboard,
  onReplayDay,
  onBackToLobby,
}) => {
  const gradedStations = results.filter((r) => !r.isRestStation);
  const overallScore =
    gradedStations.length > 0
      ? Math.round(gradedStations.reduce((sum, r) => sum + r.scorePercent, 0) / gradedStations.length)
      : 0;
  const sessionXp = results.reduce((sum, r) => sum + r.earnedXp, 0);
  const passed = overallScore >= 70;
  const levelInfo = getLevelFromXp(totalXp);

  const compAverages = {} as Record<CompetencyKey, number>;
  COMP_KEYS.forEach((k) => {
    const vals = gradedStations
      .map((r) => r.competencyScores[k])
      .filter((v) => v >= 0);
    compAverages[k] = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-14">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-6">
          <div className="text-lg font-bold text-slate-900 whitespace-nowrap">Rapor Evaluasi OSCE UKMPPAI</div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onReplayDay}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulangi Day {day}
            </button>
            <button
              onClick={onBackToLobby}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              Kembali ke Lobby
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-8 space-y-8">
        {/* Top Summary Strip */}
        <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Peserta · Paket Ujian</div>
            <div className="text-base font-bold text-slate-900 mt-1 truncate">{participantName}</div>
            <div className="text-xs text-slate-500 mt-1">
              Day {day} · {results.length} station selesai
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Nilai Rata-Rata OSCE</div>
            <div className="text-3xl font-mono font-bold text-slate-900 tabular-nums mt-1">{overallScore}%</div>
            <div className={`text-xs font-semibold mt-1 ${passed ? 'text-emerald-700' : 'text-amber-700'}`}>
              {passed ? 'KOMPETEN (Lulus Batas >= 70%)' : 'PERLU LATIHAN LANJUTAN (< 70%)'}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Perolehan XP & Level</div>
            <div className="text-2xl font-mono font-bold text-teal-700 tabular-nums mt-1">+{sessionXp} XP</div>
            <div className="text-xs text-slate-600 mt-1">
              Level {levelInfo.level} · {levelInfo.title}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Badge Kompetensi</div>
            <div className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1">
              {allUnlockedBadges.length}/{BADGE_DEFINITIONS.length}
            </div>
            <div className="text-xs text-teal-700 font-medium mt-1">
              {newlyUnlockedBadges.length > 0
                ? `+${newlyUnlockedBadges.length} badge baru terbuka`
                : 'Terus tingkatkan skor >= 80%'}
            </div>
          </div>
        </section>

        {/* 6 Competencies Radar & Bar Breakdown */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 flex flex-col items-center justify-center">
            <h2 className="text-sm font-semibold text-slate-900 self-start mb-2">Grafik 6 Kompetensi UKAI</h2>
            <CompetencyRadarSvg averages={compAverages} />
          </div>
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Rincian Skor per Kompetensi</h2>
            <div className="space-y-3.5">
              {COMP_KEYS.map((k) => {
                const val = compAverages[k];
                return (
                  <div key={k} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{COMPETENCY_META[k].label}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">{val}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          val >= 80 ? 'bg-emerald-600' : val >= 65 ? 'bg-teal-600' : 'bg-amber-500'
                        }`}
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Station-by-Station Pembahasan & Feedback Penguji */}
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Rincian Skor, Pembahasan & Feedback Penguji per Station
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {results.map((r) => (
              <div key={r.stationId} className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-teal-700 font-semibold">
                      Station {r.stationNumber} · Template {r.templateId}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">{r.title}</h3>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xl font-bold text-slate-900">{r.scorePercent}%</div>
                    <div className="text-xs text-teal-700">+{r.earnedXp} XP</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900">Pembahasan UKMPPAI: </span>
                  {r.pembahasan}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {r.highlights.length > 0 && (
                    <div className="space-y-1">
                      <div className="font-semibold text-emerald-800">Poin Rubrik Tercapai</div>
                      {r.highlights.map((h, i) => (
                        <div key={i} className="text-slate-700 flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          <span>{h}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {r.missedItems.length > 0 && (
                    <div className="space-y-1">
                      <div className="font-semibold text-amber-800">Area Perbaikan</div>
                      {r.missedItems.map((m, i) => (
                        <div key={i} className="text-slate-600">
                          • {m}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Feedback Penguji: </span>
                  {r.feedback}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Newly Unlocked Badges & Leaderboard */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-teal-700" />
              Badge Kompetensi Anda
            </h2>
            <div className="space-y-2">
              {BADGE_DEFINITIONS.filter((b) => allUnlockedBadges.includes(b.id)).map((b) => (
                <div key={b.id} className="p-3 rounded-lg bg-teal-50/70 border border-teal-200">
                  <div className="text-xs font-semibold text-teal-950">{b.title}</div>
                  <div className="text-[11px] text-teal-800 mt-0.5">{b.description}</div>
                </div>
              ))}
              {allUnlockedBadges.length === 0 && (
                <p className="text-xs text-slate-500">
                  Capai skor &ge; 80% pada station KIE, DRP, Steril, Stabilitas, QC, RKO, atau Pemusnahan untuk membuka badge.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600" />
              Papan Peringkat Terbaru
            </h2>
            <div className="divide-y divide-slate-100">
              {leaderboard.slice(0, 6).map((e, i) => (
                <div key={e.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    <span className="font-mono text-slate-400 mr-2">#{i + 1}</span>
                    {e.name} <span className="text-slate-400">· Day {e.day}</span>
                  </span>
                  <span className="font-mono font-semibold text-teal-700 tabular-nums">
                    {e.scorePercent}% · {e.xp} XP
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
