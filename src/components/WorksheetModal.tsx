import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, FileText, Lock, Send, X } from 'lucide-react';
import { LabDataVisual, StationConfig, StationRuntimeState, WasteColor } from '../types/osce';

interface WorksheetModalProps {
  station: StationConfig;
  runtime: StationRuntimeState;
  onUpdateAnswer: (fieldId: string, value: string) => void;
  onRequestStage1Acc: () => void;
  onSetQuarantine: (drugId: string, status: 'layak' | 'karantina') => void;
  onSetWaste: (drugId: string, color: WasteColor) => void;
  onSubmitStation: () => void;
  onClose: () => void;
}

const LabChartSvg: React.FC<{ labData: LabDataVisual }> = ({ labData }) => {
  const pts = labData.chartPoints;
  if (!pts || pts.length === 0) return null;

  const w = 480;
  const h = 175;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const maxY = Math.max(...pts.map((p) => p.y), labData.type === 'dissolution' ? 100 : 1);
  const minY = 0;

  if (labData.type === 'dissolution') {
    const barW = (w - padL - padR) / pts.length - 12;
    const qLineY = padT + (1 - 85 / maxY) * (h - padT - padB);
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 bg-slate-950 rounded-lg border border-slate-800">
        {/* Q+5% Spec line (85%) */}
        <line x1={padL} y1={qLineY} x2={w - padR} y2={qLineY} stroke="#f59e0b" strokeDasharray="5 4" strokeWidth={1.5} />
        <text x={w - padR - 4} y={qLineY - 5} fill="#fbbf24" fontSize="10" textAnchor="end" fontFamily="IBM Plex Mono">
          Syarat S1: Q+5% = 85%
        </text>
        {pts.map((p, i) => {
          const x = padL + 8 + i * ((w - padL - padR) / pts.length);
          const barH = ((p.y - minY) / (maxY - minY)) * (h - padT - padB);
          const y = h - padB - barH;
          return (
            <g key={i}>
              <rect x={x} y={y} width={barW} height={barH} rx={3} fill={p.y >= 85 ? '#10b981' : '#ef4444'} />
              <text x={x + barW / 2} y={y - 4} fill="#e2e8f0" fontSize="10" textAnchor="middle" fontFamily="IBM Plex Mono">
                {p.y}%
              </text>
              <text x={x + barW / 2} y={h - 10} fill="#94a3b8" fontSize="10" textAnchor="middle" fontFamily="IBM Plex Mono">
                {p.label || `V${i + 1}`}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  const coords = pts.map((p, idx) => {
    const x = padL + (idx / Math.max(1, pts.length - 1)) * (w - padL - padR);
    const y = padT + (1 - (p.y - minY) / Math.max(0.0001, maxY - minY)) * (h - padT - padB);
    return { x, y, label: p.label, val: p.y };
  });
  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 bg-slate-950 rounded-lg border border-slate-800">
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = padT + (1 - f) * (h - padT - padB);
        return <line key={f} x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(148,163,184,0.16)" strokeWidth={1} />;
      })}
      <path d={pathD} fill="none" stroke={labData.type === 'uv_vis' ? '#f59e0b' : '#38bdf8'} strokeWidth={2.5} />
      {coords.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r={3.5} fill="#5eead4" />
          {c.label && (
            <text x={c.x} y={Math.max(14, c.y - 8)} fill="#e2e8f0" fontSize="9.5" textAnchor="middle" fontFamily="IBM Plex Mono">
              {c.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
};

export const WorksheetModal: React.FC<WorksheetModalProps> = ({
  station,
  runtime,
  onUpdateAnswer,
  onRequestStage1Acc,
  onSetQuarantine,
  onSetWaste,
  onSubmitStation,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'form' | 'data'>(station.labData && !station.hasStagedAcc ? 'data' : 'form');

  const stage1Fields = station.worksheetFields.filter((f) => !f.stage || f.stage === 1);
  const stage2Fields = station.worksheetFields.filter((f) => f.stage === 2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{station.worksheetTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Day {station.day} · Station {station.stationNumber} · {station.templateName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {station.labData && (
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                <button
                  onClick={() => setActiveTab('form')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === 'form' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Lembar Jawaban
                </button>
                <button
                  onClick={() => setActiveTab('data')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === 'data' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Data Lab / Tabel
                </button>
              </div>
            )}
            <button
              onClick={onClose}
              aria-label="Tutup worksheet"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Tab: Data Lab / Tabel */}
          {activeTab === 'data' && station.labData && (
            <div className="space-y-4">
              {station.hasStagedAcc && !runtime.stage1AccApproved ? (
                <div className="p-6 rounded-xl border border-amber-200 bg-amber-50 text-center space-y-2">
                  <Lock className="w-7 h-7 text-amber-700 mx-auto" />
                  <div className="text-sm font-semibold text-amber-900">
                    Data Hasil Stabilitas (Worksheet 2) Masih Terkunci
                  </div>
                  <p className="text-xs text-amber-800 max-w-md mx-auto">
                    Sesuai aturan Template 1 (Studi Stabilitas), lengkapi Worksheet 1 (identitas batch & kondisi Climatic Chamber Zona IVb) lalu klik &ldquo;Ajukan ACC Penguji&rdquo; terlebih dahulu.
                  </p>
                  <button
                    onClick={() => setActiveTab('form')}
                    className="mt-2 px-4 py-2 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800"
                  >
                    Buka Worksheet 1
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{station.labData.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{station.labData.subtitle}</p>
                  </div>

                  <LabChartSvg labData={station.labData} />

                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600">Parameter</th>
                          <th className="text-right px-4 py-2.5 text-xs font-semibold text-slate-600">Nilai / Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {station.labData.summaryRows.map((row, idx) => (
                          <tr key={idx} className="bg-white">
                            <td className="px-4 py-2.5 text-slate-700">{row.label}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              <span
                                className={
                                  row.status === 'critical'
                                    ? 'text-rose-700 font-semibold'
                                    : row.status === 'warning'
                                      ? 'text-amber-700 font-semibold'
                                      : 'text-slate-900 font-medium'
                                }
                              >
                                {row.value} {row.unit || ''}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {station.labData.equation && (
                    <div className="p-3 rounded-lg bg-slate-900 text-teal-300 font-mono text-xs">
                      Rumus Acuan: {station.labData.equation}
                    </div>
                  )}
                  {station.labData.specLimit && (
                    <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 font-medium">
                      Spesifikasi: {station.labData.specLimit}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab: Form Worksheet */}
          {activeTab === 'form' && (
            <>
              {/* Inline Quarantine Sorting Table for Template 5 Pemusnahan */}
              {station.requiresQuarantineSorting && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    1. Pemilahan Kondisi Fisik & ED Obat (Layak vs Rak Karantina)
                  </h3>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                    {station.drugs.map((drug) => {
                      const sel = runtime.quarantineSelections[drug.id];
                      return (
                        <div key={drug.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{drug.name}</div>
                            <div className="text-xs text-slate-500">
                              Batch {drug.batch} · ED {drug.ed} · Kondisi: <span className="font-medium text-slate-700">{drug.condition.toUpperCase()}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onSetQuarantine(drug.id, 'layak')}
                              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                                sel === 'layak'
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-600'
                              }`}
                            >
                              Layak Edar
                            </button>
                            <button
                              type="button"
                              onClick={() => onSetQuarantine(drug.id, 'karantina')}
                              className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                                sel === 'karantina'
                                  ? 'bg-rose-700 text-white border-rose-700'
                                  : 'bg-white border-slate-300 text-slate-700 hover:border-rose-600'
                              }`}
                            >
                              Karantina
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Inline 5-Color Waste Classification Table for Day 2 S10 */}
              {station.requiresWasteSorting && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    1. Klasifikasi Item ke Kantong Limbah Medis B3
                  </h3>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                    {station.drugs.map((drug) => {
                      const sel = runtime.wasteSelections[drug.id] || '';
                      return (
                        <div key={drug.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{drug.name}</div>
                            <div className="text-xs text-slate-500">{drug.genericName} · {drug.strength}</div>
                          </div>
                          <select
                            value={sel}
                            onChange={(e) => onSetWaste(drug.id, e.target.value as WasteColor)}
                            className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white font-medium text-slate-800 focus:ring-2 focus:ring-teal-600"
                          >
                            <option value="">-- Pilih Warna Kantong --</option>
                            <option value="kuning">Kuning (Infeksius & Patologis)</option>
                            <option value="cokelat">Cokelat (Kimia & Farmasi / Obat ED)</option>
                            <option value="ungu">Ungu (Sitotoksik / Sitostatika)</option>
                            <option value="merah">Merah (Radioaktif)</option>
                            <option value="hitam">Hitam (Domestik Non-Medis)</option>
                            <option value="safety_box">Safety Box (Spuit & Benda Tajam)</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Stage 1 (or Standard) Worksheet Fields */}
              <div className="space-y-4">
                {station.hasStagedAcc && (
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-teal-700" />
                      Worksheet 1 — Identitas Produk & Pemilihan Kondisi Climatic Chamber
                    </h3>
                    {runtime.stage1AccApproved && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Disetujui (ACC) Penguji
                      </span>
                    )}
                  </div>
                )}

                {stage1Fields.map((field) => {
                  const val = (runtime.worksheetAnswers[field.id] as string) || '';
                  return (
                    <div key={field.id} className="space-y-1.5">
                      <label className="block text-sm font-medium text-slate-800">
                        {field.label}
                        {field.unit && <span className="text-xs font-mono text-slate-500 ml-1.5">({field.unit})</span>}
                      </label>
                      {field.type === 'select' && field.options ? (
                        <select
                          value={val}
                          onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                        >
                          <option value="">-- Pilih jawaban --</option>
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          step="any"
                          value={val}
                          onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
                          placeholder={field.placeholder || 'Isi jawaban...'}
                          className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                      )}
                      {field.hint && <div className="text-xs text-slate-500">Petunjuk rumus: {field.hint}</div>}
                    </div>
                  );
                })}

                {/* Template 1 ACC Gate Button */}
                {station.hasStagedAcc && !runtime.stage1AccApproved && (
                  <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/70 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <div className="text-sm font-semibold text-teal-950">Validasi Bertahap Penguji (ACC Tahap 1)</div>
                        <div className="text-xs text-teal-800">
                          Penguji akan memeriksa Batch & Kondisi Climatic Chamber Zona IVb sebelum membuka Data & Worksheet 2.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onRequestStage1Acc}
                        className="px-4 py-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ClipboardCheck className="w-4 h-4" />
                        Ajukan ACC Penguji
                      </button>
                    </div>
                    {runtime.stage1AccFeedback && (
                      <div className="text-xs font-medium text-rose-700 bg-white px-3 py-2 rounded-md border border-rose-200">
                        Catatan Penguji: {runtime.stage1AccFeedback}
                      </div>
                    )}
                  </div>
                )}

                {/* Stage 2 Fields (Unlocked after Penguji ACC) */}
                {station.hasStagedAcc && stage2Fields.length > 0 && (
                  <div className={`space-y-4 pt-4 border-t border-slate-200 ${!runtime.stage1AccApproved ? 'opacity-50' : ''}`}>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                        {runtime.stage1AccApproved ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Lock className="w-4 h-4 text-slate-400" />
                        )}
                        Worksheet 2 — Evaluasi Hasil Akselerasi & Long Term + Umur Simpan
                      </h3>
                      {runtime.stage1AccApproved && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('data')}
                          className="text-xs font-semibold text-teal-700 hover:underline"
                        >
                          Lihat Data Hasil Stabilitas →
                        </button>
                      )}
                    </div>

                    {runtime.stage1AccApproved ? (
                      stage2Fields.map((field) => {
                        const val = (runtime.worksheetAnswers[field.id] as string) || '';
                        return (
                          <div key={field.id} className="space-y-1.5">
                            <label className="block text-sm font-medium text-slate-800">
                              {field.label}
                              {field.unit && <span className="text-xs font-mono text-slate-500 ml-1.5">({field.unit})</span>}
                            </label>
                            {field.type === 'select' && field.options ? (
                              <select
                                value={val}
                                onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                              >
                                <option value="">-- Pilih jawaban --</option>
                                {field.options.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={field.type === 'number' ? 'number' : 'text'}
                                step="any"
                                value={val}
                                onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
                                placeholder={field.placeholder || 'Isi jawaban...'}
                                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                              />
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-4 rounded-lg bg-slate-100 text-xs text-slate-500">
                        Worksheet 2 terkunci hingga Worksheet 1 mendapat ACC Penguji.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Jawaban tersimpan otomatis. Klik kirim jika sudah selesai mengerjakan station ini.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Simpan & Kembali ke 3D
            </button>
            <button
              onClick={onSubmitStation}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Kirim Jawaban & Nilai Station
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
