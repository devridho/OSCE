import React from 'react';
import { AlertTriangle, CheckCircle2, Droplets, ShieldCheck, Trash2, X } from 'lucide-react';
import { DrugPropConfig, StationConfig, StationRuntimeState, WasteColor } from '../types/osce';

export type InspectorTarget =
  | { kind: 'drug'; drug: DrugPropConfig }
  | { kind: 'apd' }
  | { kind: 'equipment'; title: string; detail: string }
  | { kind: 'door_paper' };

interface InspectionModalProps {
  station: StationConfig;
  runtime: StationRuntimeState;
  target: InspectorTarget;
  onEquipApdItem: (item: string) => void;
  onResetApd: () => void;
  onSetQuarantine: (drugId: string, status: 'layak' | 'karantina') => void;
  onSetWaste: (drugId: string, color: WasteColor) => void;
  onToggleSelectDrug: (drugId: string) => void;
  onDemonstrateDevice: () => void;
  onSetReconstitutionVolume: (vol: number) => void;
  onClose: () => void;
}

const STERILE_APD_ORDER = [
  'Tutup Kepala Steril',
  'Masker Medis',
  'Coverall Steril',
  'Penutup Sepatu',
  'Sarung Tangan Steril',
];

const STANDARD_APD_ITEMS = ['Jas Lab / Snelli', 'Masker Medis', 'Sarung Tangan'];

const WASTE_OPTIONS: Array<{ color: WasteColor; label: string; desc: string; swatch: string }> = [
  { color: 'kuning', label: 'Kuning', desc: 'Infeksius & Patologis', swatch: '#eab308' },
  { color: 'cokelat', label: 'Cokelat', desc: 'Kimia & Farmasi (Obat ED)', swatch: '#78350f' },
  { color: 'ungu', label: 'Ungu', desc: 'Sitotoksik / Kemoterapi', swatch: '#7e22ce' },
  { color: 'merah', label: 'Merah', desc: 'Radioaktif', swatch: '#dc2626' },
  { color: 'hitam', label: 'Hitam', desc: 'Domestik Non-Medis', swatch: '#1e293b' },
  { color: 'safety_box', label: 'Safety Box', desc: 'Spuit & Benda Tajam', swatch: '#facc15' },
];

const CONDITION_LABELS: Record<DrugPropConfig['condition'], { text: string; tone: string }> = {
  baik: { text: 'Kondisi Baik (Layak)', tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  rusak: { text: 'Tablet Rusak / Retak / Lembap', tone: 'text-rose-700 bg-rose-50 border-rose-200' },
  bocor: { text: 'Kemasan Bocor & Label Bernoda', tone: 'text-amber-800 bg-amber-50 border-amber-200' },
  kedaluwarsa: { text: 'Kedaluwarsa (Expired / ED)', tone: 'text-rose-700 bg-rose-50 border-rose-200' },
  segel_rusak: { text: 'Segel Rusak / Terbuka', tone: 'text-amber-800 bg-amber-50 border-amber-200' },
  endapan: { text: 'Perubahan Warna / Endapan', tone: 'text-amber-800 bg-amber-50 border-amber-200' },
};

export const InspectionModal: React.FC<InspectionModalProps> = ({
  station,
  runtime,
  target,
  onEquipApdItem,
  onResetApd,
  onSetQuarantine,
  onSetWaste,
  onToggleSelectDrug,
  onDemonstrateDevice,
  onSetReconstitutionVolume,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h3 className="text-base font-semibold text-slate-900">
            {target.kind === 'drug'
              ? `Inspeksi Sediaan — ${target.drug.name}`
              : target.kind === 'apd'
                ? station.requiresSterileApd
                  ? 'Prosedur Urutan Pemakaian APD Steril'
                  : 'Alat Pelindung Diri (APD)'
                : target.kind === 'door_paper'
                  ? `Kertas Instruksi Soal — Station ${station.stationNumber}`
                  : target.title}
          </h3>
          <button
            onClick={onClose}
            aria-label="Tutup inspeksi"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[75vh] overflow-y-auto space-y-4">
          {target.kind === 'door_paper' && (
            <>
              <div className="text-sm text-slate-800 leading-relaxed">{station.doorInstruction.scenario}</div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="text-xs font-semibold text-slate-600">Data Kasus / Produk</div>
                {station.doorInstruction.patientOrProductData.map((d, i) => (
                  <div key={i} className="text-sm text-slate-800">
                    • {d}
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-teal-800">Tugas Peserta OSCE</div>
                {station.doorInstruction.tasks.map((t, i) => (
                  <div key={i} className="text-sm text-slate-700">
                    {i + 1}. {t}
                  </div>
                ))}
              </div>
            </>
          )}

          {target.kind === 'equipment' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-700 leading-relaxed">{target.detail}</p>
              <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
                Data inspeksi alat telah dicatat sebagai bagian dari Pengumpulan Data & Informasi.
              </div>
            </div>
          )}

          {target.kind === 'apd' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700">
                {station.requiresSterileApd
                  ? 'Klik APD sesuai urutan gowning ruang steril (CPOB): Tutup Kepala -> Masker -> Coverall Steril -> Penutup Sepatu -> Sarung Tangan Steril.'
                  : 'Klik perlengkapan APD yang diperlukan di ruangan ini untuk memenuhi rubrik Sikap & Perilaku Profesional.'}
              </p>

              <div className="grid grid-cols-1 gap-2">
                {(station.requiresSterileApd ? STERILE_APD_ORDER : STANDARD_APD_ITEMS).map((item) => {
                  const idx = runtime.apdEquipped.indexOf(item);
                  const equipped = idx !== -1;
                  return (
                    <button
                      key={item}
                      onClick={() => onEquipApdItem(item)}
                      disabled={equipped}
                      className={`flex items-center justify-between px-4 py-3 rounded-lg border text-sm font-medium transition-colors ${
                        equipped
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-teal-600 hover:bg-teal-50/40'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className={`w-4 h-4 ${equipped ? 'text-emerald-600' : 'text-slate-400'}`} />
                        {item}
                      </span>
                      <span className="text-xs font-mono">
                        {equipped ? `Dipakai #${idx + 1}` : 'Klik Pakai'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {runtime.apdEquipped.length > 0 && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <div className="text-xs text-slate-600">
                    Status urutan:{' '}
                    <span className={runtime.apdCorrectOrder ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
                      {runtime.apdCorrectOrder ? 'Urutan Tepat' : 'Urutan Belum Sesuai SOP Steril'}
                    </span>
                  </div>
                  <button
                    onClick={onResetApd}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
                  >
                    Ulangi APD
                  </button>
                </div>
              )}
            </div>
          )}

          {target.kind === 'drug' && (
            <>
              {/* Dynamic Label Details Card */}
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-semibold text-slate-900">{target.drug.name}</div>
                    <div className="text-xs text-slate-500">
                      {target.drug.genericName} · {target.drug.strength} · Golongan: {target.drug.golongan.replace('_', ' ').toUpperCase()}
                    </div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                    ED {target.drug.ed}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-600 pt-2 border-t border-slate-200">
                  <div>No. Batch: {target.drug.batch}</div>
                  <div>Bentuk: {target.drug.shape.replace('_', ' ')}</div>
                </div>

                <div className={`px-3 py-2 rounded-md border text-xs font-medium flex items-center gap-2 ${CONDITION_LABELS[target.drug.condition].tone}`}>
                  {target.drug.condition === 'baik' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{CONDITION_LABELS[target.drug.condition].text}</span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{target.drug.conditionNote}</p>
              </div>

              {/* Action 1: Quarantine Sorting (Template 5 Pemusnahan) */}
              {station.requiresQuarantineSorting && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">Klasifikasi Pemilahan Gudang:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => onSetQuarantine(target.drug.id, 'layak')}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                        runtime.quarantineSelections[target.drug.id] === 'layak'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-600'
                      }`}
                    >
                      Simpan di Rak Layak Edar
                    </button>
                    <button
                      onClick={() => onSetQuarantine(target.drug.id, 'karantina')}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                        runtime.quarantineSelections[target.drug.id] === 'karantina'
                          ? 'bg-rose-700 text-white border-rose-700'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-rose-600'
                      }`}
                    >
                      Pisahkan ke Rak Karantina
                    </button>
                  </div>
                </div>
              )}

              {/* Action 2: 5-Color Waste Classification (Day 2 S10) */}
              {station.requiresWasteSorting && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" />
                    Masukkan Item Ini ke Kantong/Tong Limbah Medis:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {WASTE_OPTIONS.map((w) => {
                      const active = runtime.wasteSelections[target.drug.id] === w.color;
                      return (
                        <button
                          key={w.color}
                          onClick={() => onSetWaste(target.drug.id, w.color)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-slate-400'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/20"
                            style={{ backgroundColor: w.swatch }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{w.label}</div>
                            <div className={`text-[10px] truncate ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                              {w.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action 3: Dry Syrup Reconstitution Interactive Gauge (Day 1 S7) */}
              {station.id === 'D1-S7' && (
                <div className="p-4 rounded-lg border border-sky-200 bg-sky-50/70 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-sky-900 flex items-center gap-1.5">
                      <Droplets className="w-4 h-4 text-sky-600" />
                      Rekonstitusi Pelarut Hingga Tepat Garis Batas (60 mL)
                    </span>
                    <span className="text-xs font-mono font-semibold text-sky-900 tabular-nums">
                      {runtime.reconstitutionVolumeMl} mL / 60 mL
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={70}
                    step={5}
                    value={runtime.reconstitutionVolumeMl}
                    onChange={(e) => onSetReconstitutionVolume(Number(e.target.value))}
                    className="w-full accent-teal-700"
                  />
                  <div className="text-xs text-sky-900">
                    {runtime.reconstitutionVolumeMl === 60
                      ? 'Tepat pada garis batas kalibrasi 60 mL! Kocok hingga suspensi homogen.'
                      : runtime.reconstitutionVolumeMl > 60
                        ? 'Melebihi garis batas 60 mL (konsentrasi menjadi encer/subterapi)! Kurangi ke tepat 60 mL.'
                        : 'Tambahkan air matang/aquadest bertahap hingga tepat mencapai garis batas 60 mL.'}
                  </div>
                </div>
              )}

              {/* Action 4: Select Drug for Patient / Demonstrate Device (T6, T7, T9) */}
              {(station.templateId === 6 || station.templateId === 7 || station.templateId === 9) && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    onClick={() => onToggleSelectDrug(target.drug.id)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      runtime.selectedDrugIds.includes(target.drug.id)
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {runtime.selectedDrugIds.includes(target.drug.id)
                      ? 'Terpilih untuk Rekomendasi / Diserahkan'
                      : 'Pilih Sediaan Ini untuk Pasien'}
                  </button>
                  {station.templateId === 9 && (
                    <button
                      onClick={onDemonstrateDevice}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        runtime.demonstratedDevice
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-300 text-slate-800 hover:border-teal-600'
                      }`}
                    >
                      {runtime.demonstratedDevice
                        ? 'Alat Peraga Sudah Didemonstrasikan'
                        : 'Demonstrasikan Cara Pakai ke Pasien'}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            Selesai Inspeksi
          </button>
        </div>
      </div>
    </div>
  );
};
