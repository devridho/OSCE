import React, { useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lock,
  Mic,
  Send,
  X,
} from 'lucide-react';
import { LabDataVisual, StationConfig, StationRuntimeState, WorksheetField } from '../types/osce';

interface WorksheetModalProps {
  station: StationConfig;
  runtime: StationRuntimeState;
  isLastStation?: boolean;
  isCalculatorOpen?: boolean;
  hasGatheredNpcInfo?: boolean;
  onOpenNpc?: () => void;
  onToggleCalculator?: () => void;
  onFocusField?: (field: { id: string; label: string }) => void;
  onUpdateAnswer: (fieldId: string, value: string) => void;
  onRequestStage1Acc: () => void;
  onSetQuarantine: (drugId: string, status: 'layak' | 'karantina') => void;
  onSetWaste: (drugId: string, color: string) => void;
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
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 bg-slate-950 rounded border-2 border-[#465e78]">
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
              <rect x={x} y={y} width={barW} height={barH} rx={2} fill={p.y >= 85 ? '#10b981' : '#ef4444'} />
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
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 bg-slate-950 rounded border-2 border-[#465e78]">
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

function renderTypedField(
  field: WorksheetField,
  val: string,
  onUpdateAnswer: (fieldId: string, value: string) => void,
  onFocusField?: (field: { id: string; label: string }) => void,
) {
  const isNumeric = field.type === 'number' || Boolean(field.numericTarget);
  const isLongAnswer = field.type === 'select' || field.type === 'textarea' || field.type === 'radio' || field.type === 'multiselect';

  if (isNumeric) {
    return (
      <input
        type="number"
        step="any"
        value={val}
        onFocus={() => onFocusField?.({ id: field.id, label: field.label })}
        onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
        placeholder={field.placeholder || 'Ketik hasil perhitungan angka...'}
        className="w-full px-3.5 py-2.5 text-sm font-mono rounded sim-inset text-[#233142] focus:outline-none focus:border-[#465e78]"
      />
    );
  }

  if (isLongAnswer) {
    return (
      <textarea
        rows={2}
        value={val}
        onFocus={() => onFocusField?.({ id: field.id, label: field.label })}
        onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
        placeholder={field.placeholder || 'Ketik jawaban lengkap secara mandiri sesuai analisis kefarmasian Anda...'}
        className="w-full px-3.5 py-2.5 text-sm rounded sim-inset text-[#233142] focus:outline-none focus:border-[#465e78] resize-y"
      />
    );
  }

  return (
    <input
      type="text"
      value={val}
      onFocus={() => onFocusField?.({ id: field.id, label: field.label })}
      onChange={(e) => onUpdateAnswer(field.id, e.target.value)}
      placeholder={field.placeholder || 'Ketik jawaban secara mandiri...'}
      className="w-full px-3.5 py-2.5 text-sm font-mono rounded sim-inset text-[#233142] focus:outline-none focus:border-[#465e78]"
    />
  );
}

export const WorksheetModal: React.FC<WorksheetModalProps> = ({
  station,
  runtime,
  isLastStation = false,
  isCalculatorOpen = false,
  hasGatheredNpcInfo = true,
  onOpenNpc,
  onToggleCalculator,
  onFocusField,
  onUpdateAnswer,
  onRequestStage1Acc,
  onSetQuarantine,
  onSetWaste,
  onSubmitStation,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'form' | 'data'>(station.labData && !station.hasStagedAcc ? 'data' : 'form');
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  const stage1Fields = station.worksheetFields.filter((f) => !f.stage || f.stage === 1);
  const stage2Fields = station.worksheetFields.filter((f) => f.stage === 2);
  const activeWorksheetFields = station.hasStagedAcc && !runtime.stage1AccApproved
    ? stage1Fields
    : station.worksheetFields;
  const answeredCount = activeWorksheetFields.filter((f) => {
    const val = runtime.worksheetAnswers[f.id];
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  const totalFieldsCount = activeWorksheetFields.length;
  const unansweredCount = Math.max(0, totalFieldsCount - answeredCount);
  const selectedDrugNames = station.drugs
    .filter((d) => runtime.selectedDrugIds.includes(d.id))
    .map((d) => `${d.name} (${d.strength})`);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2836]/80 p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90dvh] sim-console rounded-md flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#e6c3cd]">
              TEMAN FARMASI · LEMBAR KERJA RESMI OSCE (KETIK MANDIRI)
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#fbf0d4] truncate mt-0.5">
              {station.worksheetTitle}
            </h2>
            <p className="text-xs text-[#d6e0ea] mt-0.5 font-mono">
              Hari {station.day} · Station {station.stationNumber}/10 · {station.templateName}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onToggleCalculator && (
              <button
                type="button"
                onClick={onToggleCalculator}
                className={`sim-btn px-3 py-1.5 text-xs whitespace-nowrap ${
                  isCalculatorOpen ? 'sim-btn-blush' : ''
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kalkulator Scientific</span>
                <span className="sm:hidden">Calc</span>
              </button>
            )}
            {station.labData && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('form')}
                  className={`sim-btn px-3 py-1.5 text-xs whitespace-nowrap ${
                    activeTab === 'form' ? 'sim-btn-blush' : ''
                  }`}
                >
                  Lembar Jawaban
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('data')}
                  className={`sim-btn px-3 py-1.5 text-xs whitespace-nowrap ${
                    activeTab === 'data' ? 'sim-btn-blush' : ''
                  }`}
                >
                  Data Lab / Tabel
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup worksheet"
              className="sim-btn px-2.5 py-1.5 text-xs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5 bg-[#fdf8ec]">
          {/* Clinical Flow Notice for Mic Stations */}
          {station.hasMicInteraction && station.npc && (
            <div
              className={`p-3.5 rounded border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                hasGatheredNpcInfo
                  ? 'bg-emerald-50 border-emerald-700/45 text-emerald-950'
                  : 'bg-amber-50 border-amber-700/55 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                {hasGatheredNpcInfo ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">
                    {hasGatheredNpcInfo
                      ? 'Anamnesis Pasien Sudah Dilakukan — Siap Meresepkan & Mengisi Worksheet'
                      : 'Alur Klinis: Gali Informasi Pasien Terlebih Dahulu'}
                  </div>
                  <div className="mt-0.5">
                    {hasGatheredNpcInfo
                      ? selectedDrugNames.length > 0
                        ? `Sediaan terpilih/diresepkan: ${selectedDrugNames.join(', ')}. Lengkapi dokumentasi KIE/resep di bawah secara mandiri.`
                        : 'Anda sudah menggali informasi pasien. Lengkapi dokumentasi terapi/resep secara mandiri di bawah ini.'
                      : 'Sebelum menentukan terapi atau meresepkan obat, lakukan wawancara klinis bersama NPC terlebih dahulu.'}
                  </div>
                </div>
              </div>
              {onOpenNpc && (
                <button
                  type="button"
                  onClick={onOpenNpc}
                  className="sim-btn sim-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  <Mic className="w-3.5 h-3.5 text-[#e6c3cd]" />
                  {hasGatheredNpcInfo ? 'Lanjut Wawancara' : 'Wawancara Pasien (Mic)'}
                </button>
              )}
            </div>
          )}

          {/* Tab: Data Lab / Tabel */}
          {activeTab === 'data' && station.labData && (
            <div className="space-y-4">
              {station.hasStagedAcc && !runtime.stage1AccApproved ? (
                <div className="p-6 rounded border-2 border-amber-700/50 bg-amber-50 text-center space-y-2.5">
                  <Lock className="w-7 h-7 text-amber-800 mx-auto" />
                  <div className="text-sm font-bold text-amber-950">
                    Data Hasil Stabilitas (Worksheet 2) Masih Terkunci
                  </div>
                  <p className="text-xs text-amber-900 max-w-md mx-auto">
                    Sesuai aturan Template 1 (Studi Stabilitas), lengkapi Worksheet 1 (ketik identitas batch &amp; kondisi Climatic Chamber Zona IVb) lalu klik &ldquo;Ajukan ACC Penguji&rdquo; terlebih dahulu.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('form')}
                    className="sim-btn sim-btn-primary px-4 py-2 text-xs"
                  >
                    Buka Worksheet 1
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-base font-bold text-[#233142]">{station.labData.title}</h3>
                    <p className="text-xs text-[#465e78] mt-0.5">{station.labData.subtitle}</p>
                  </div>

                  <LabChartSvg labData={station.labData} />

                  <div className="border-2 border-[#6d86a1]/45 rounded overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-[#f2e5c8] border-b-2 border-[#6d86a1]/45">
                        <tr>
                          <th className="text-left px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#233142]">
                            Parameter
                          </th>
                          <th className="text-right px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#233142]">
                            Nilai / Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#6d86a1]/25">
                        {station.labData.summaryRows.map((row, idx) => (
                          <tr key={idx} className="bg-[#fffdf7]">
                            <td className="px-4 py-2.5 text-[#233142]">{row.label}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              <span
                                className={
                                  row.status === 'critical'
                                    ? 'text-rose-700 font-bold'
                                    : row.status === 'warning'
                                      ? 'text-amber-700 font-bold'
                                      : 'text-[#233142] font-semibold'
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
                    <div className="p-3 rounded bg-[#233142] text-[#e6c3cd] font-mono text-xs border-2 border-[#465e78]">
                      Rumus Acuan: {station.labData.equation}
                    </div>
                  )}
                  {station.labData.specLimit && (
                    <div className="p-3 rounded bg-[#fbf0d4] border-2 border-[#6d86a1]/45 text-xs text-[#233142] font-semibold">
                      Spesifikasi: {station.labData.specLimit}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab: Form Worksheet (100% Free-Text Typed — Zero Dropdowns) */}
          {activeTab === 'form' && (
            <>
              {/* Inline Quarantine Sorting Table for Template 5 Pemusnahan */}
              {station.requiresQuarantineSorting && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#233142]">
                    1. Pemilahan Kondisi Fisik &amp; ED Obat (Layak vs Rak Karantina)
                  </h3>
                  <div className="border-2 border-[#6d86a1]/45 rounded divide-y divide-[#6d86a1]/30 bg-[#fffdf7]">
                    {station.drugs.map((drug) => {
                      const sel = runtime.quarantineSelections[drug.id];
                      return (
                        <div key={drug.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-bold text-[#233142]">{drug.name}</div>
                            <div className="text-xs text-[#465e78] font-mono">
                              Batch {drug.batch} · ED {drug.ed}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onSetQuarantine(drug.id, 'layak')}
                              className={`sim-btn px-3 py-1.5 text-xs ${
                                sel === 'layak' ? 'sim-btn-accent' : ''
                              }`}
                            >
                              Layak Edar
                            </button>
                            <button
                              type="button"
                              onClick={() => onSetQuarantine(drug.id, 'karantina')}
                              className={`sim-btn px-3 py-1.5 text-xs ${
                                sel === 'karantina' ? 'sim-btn-danger' : ''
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

              {/* Inline Waste Classification — Typed Free-Text (No Dropdowns) */}
              {station.requiresWasteSorting && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#233142]">
                    1. Klasifikasi Item ke Kantong Limbah Medis B3 (Ketik Warna / Jenis Kantong)
                  </h3>
                  <div className="border-2 border-[#6d86a1]/45 rounded divide-y divide-[#6d86a1]/30 bg-[#fffdf7]">
                    {station.drugs.map((drug) => {
                      const sel = runtime.wasteSelections[drug.id] || '';
                      return (
                        <div key={drug.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-bold text-[#233142]">{drug.name}</div>
                            <div className="text-xs text-[#465e78]">{drug.genericName} · {drug.strength}</div>
                          </div>
                          <input
                            type="text"
                            value={sel}
                            onChange={(e) => onSetWaste(drug.id, e.target.value)}
                            placeholder="Ketik: Kuning / Cokelat / Ungu / Merah / Hitam / Safety Box"
                            className="w-full sm:w-72 px-3 py-2 text-xs font-mono rounded sim-inset text-[#233142] focus:outline-none focus:border-[#465e78]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Stage 1 (or Standard) Worksheet Fields — ALL TYPED */}
              <div className="space-y-4">
                {station.hasStagedAcc && (
                  <div className="flex items-center justify-between pb-2 border-b-2 border-[#6d86a1]/35">
                    <h3 className="text-sm font-bold text-[#233142] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#465e78]" />
                      Worksheet 1 — Identitas Produk &amp; Kondisi Climatic Chamber (Ketik Mandiri)
                    </h3>
                    {runtime.stage1AccApproved && (
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Disetujui (ACC) Penguji
                      </span>
                    )}
                  </div>
                )}

                {stage1Fields.map((field, index) => {
                  const val = (runtime.worksheetAnswers[field.id] as string) || '';
                  return (
                    <div key={field.id} className="space-y-1.5">
                      <label className="block text-sm font-bold text-[#233142]">
                        {index + 1}. {field.label}
                        {field.unit && (
                          <span className="text-xs font-mono text-[#465e78] ml-1.5">({field.unit})</span>
                        )}
                      </label>
                      {renderTypedField(field, val, onUpdateAnswer, onFocusField)}
                      {field.hint && (
                        <div className="text-xs text-[#465e78] font-mono">Petunjuk rumus: {field.hint}</div>
                      )}
                    </div>
                  );
                })}

                {/* Template 1 ACC Gate Button */}
                {station.hasStagedAcc && !runtime.stage1AccApproved && (
                  <div className="p-4 rounded border-2 border-[#6d86a1]/55 bg-[#f4e8cd] space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#233142]">
                          Validasi Bertahap Penguji (ACC Tahap 1)
                        </div>
                        <div className="text-xs text-[#465e78]">
                          Penguji akan memeriksa Batch &amp; Kondisi Climatic Chamber Zona IVb (contoh: 30°C / 75% RH dan 40°C / 75% RH) sebelum membuka Data &amp; Worksheet 2.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onRequestStage1Acc}
                        className="sim-btn sim-btn-primary px-4 py-2 text-xs whitespace-nowrap"
                      >
                        <ClipboardCheck className="w-4 h-4 text-[#e6c3cd]" />
                        Ajukan ACC Penguji
                      </button>
                    </div>
                    {runtime.stage1AccFeedback && (
                      <div className="text-xs font-semibold text-rose-800 bg-[#fffdf7] px-3 py-2 rounded border border-rose-300">
                        Catatan Penguji: {runtime.stage1AccFeedback}
                      </div>
                    )}
                  </div>
                )}

                {/* Stage 2 Fields (Unlocked after Penguji ACC) — ALL TYPED */}
                {station.hasStagedAcc && stage2Fields.length > 0 && (
                  <div className={`space-y-4 pt-4 border-t-2 border-[#6d86a1]/35 ${!runtime.stage1AccApproved ? 'opacity-55' : ''}`}>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="text-sm font-bold text-[#233142] flex items-center gap-2">
                        {runtime.stage1AccApproved ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#6d86a1]" />
                        )}
                        Worksheet 2 — Evaluasi Hasil Akselerasi &amp; Long Term + Umur Simpan
                      </h3>
                      {runtime.stage1AccApproved && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('data')}
                          className="sim-btn px-3 py-1 text-xs"
                        >
                          Lihat Data Hasil Stabilitas →
                        </button>
                      )}
                    </div>

                    {runtime.stage1AccApproved ? (
                      stage2Fields.map((field, index) => {
                        const val = (runtime.worksheetAnswers[field.id] as string) || '';
                        return (
                          <div key={field.id} className="space-y-1.5">
                            <label className="block text-sm font-bold text-[#233142]">
                              {index + 1}. {field.label}
                              {field.unit && (
                                <span className="text-xs font-mono text-[#465e78] ml-1.5">({field.unit})</span>
                              )}
                            </label>
                            {renderTypedField(field, val, onUpdateAnswer, onFocusField)}
                            {field.hint && (
                              <div className="text-xs text-[#465e78] font-mono">Petunjuk rumus: {field.hint}</div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-4 rounded bg-[#f2e5c8] border border-[#6d86a1]/40 text-xs text-[#465e78]">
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
        <div className="px-5 py-3.5 border-t-2 border-[#536b84]/45 bg-[#f2e5c8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#233142]">
            <span className="font-mono font-bold text-[#465e78]">TEMAN FARMASI OSCE · </span>
            {isLastStation
              ? 'Station terakhir (10/10). Kirim jawaban untuk melihat Rapor Evaluasi.'
              : 'Seluruh jawaban diketik mandiri dan tersimpan otomatis. Kirim untuk kembali ke lorong.'}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="sim-btn px-4 py-2 text-xs"
            >
              Simpan &amp; Kembali ke 3D
            </button>
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="sim-btn sim-btn-primary px-5 py-2 text-xs whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5 text-[#e6c3cd]" />
              {isLastStation ? 'Kirim Jawaban & Lihat Rapor' : 'Kirim & Kembali ke Lorong'}
            </button>
          </div>
        </div>
      </div>

      {/* CONFIRMATION POPUP BEFORE SUBMITTING WORKSHEET (PREVENT ACCIDENTAL TAP) */}
      {confirmSubmitOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f1722]/78 p-4"
          onClick={() => setConfirmSubmitOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#fdf7e9] rounded-xl border-2 border-[#465e78] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-[#ffe0ea] shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ffe0ea]">
                  TEMAN FARMASI · HIMBAUAN KONFIRMASI
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Kirim Worksheet Station {station.stationNumber}?
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-3.5 text-xs sm:text-sm text-[#233142]">
              <p className="leading-relaxed">
                Pastikan seluruh jawaban dan perhitungan Anda pada{' '}
                <span className="font-bold">Station {station.stationNumber}</span> sudah diperiksa dengan teliti. Setelah dikirim, Anda akan keluar dari ruangan dan jawaban tidak dapat diubah lagi.
              </p>

              {totalFieldsCount > 0 && (
                <div
                  className={`p-3 rounded-lg border text-xs leading-snug ${
                    unansweredCount > 0
                      ? 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-emerald-50 border-emerald-400 text-emerald-950'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span>Progres Pengisian Worksheet</span>
                    <span className="font-mono tabular-nums">
                      {answeredCount}/{totalFieldsCount} kolom terisi
                    </span>
                  </div>
                  {unansweredCount > 0 ? (
                    <p className="mt-1">
                      Himbauan: Masih ada <span className="font-bold">{unansweredCount} kolom</span> yang belum diisi. Pilih <span className="font-bold">Nanti</span> jika masih ingin melengkapi jawaban.
                    </p>
                  ) : (
                    <p className="mt-1">
                      Seluruh kolom worksheet sudah terisi dan siap dinilai oleh penguji.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#fbf0d4] border-t border-[#6d86a1]/35 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="sim-btn px-4 py-2.5 min-h-[42px] text-xs font-bold"
              >
                Nanti, Periksa Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmSubmitOpen(false);
                  onSubmitStation();
                }}
                className="sim-btn sim-btn-primary px-5 py-2.5 min-h-[42px] text-xs font-bold"
              >
                <Send className="w-3.5 h-3.5 text-[#e6c3cd]" />
                {isLastStation ? 'Ya, Kirim & Lihat Rapor' : 'Ya, Kirim Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
