import React from 'react';
import {
  Droplets,
  Lock,
  Mic,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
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
  hasGatheredNpcInfo?: boolean;
  onOpenNpc?: () => void;
  onEquipApdItem: (item: string) => void;
  onResetApd: () => void;
  onSetQuarantine: (drugId: string, status: 'layak' | 'karantina') => void;
  onSetWaste: (drugId: string, color: string) => void;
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

export const InspectionModal: React.FC<InspectionModalProps> = ({
  station,
  runtime,
  target,
  hasGatheredNpcInfo = true,
  onOpenNpc,
  onEquipApdItem,
  onResetApd,
  onSetQuarantine,
  onSetWaste,
  onToggleSelectDrug,
  onDemonstrateDevice,
  onSetReconstitutionVolume,
  onClose,
}) => {
  const requiresInterviewBeforePrescribing = Boolean(station.hasMicInteraction && station.npc);
  const canPrescribeNow = !requiresInterviewBeforePrescribing || hasGatheredNpcInfo;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2836]/80 p-3 sm:p-4">
      <div className="w-full max-w-xl sim-console rounded-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd]">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#e6c3cd]">
              TEMAN FARMASI · MEJA INSPEKSI STATION {station.stationNumber}
            </div>
            <h3 className="text-base font-bold text-[#fbf0d4] truncate mt-0.5">
              {target.kind === 'drug'
                ? `Inspeksi Sediaan — ${target.drug.name}`
                : target.kind === 'apd'
                  ? station.requiresSterileApd
                    ? 'Prosedur Urutan Pemakaian APD Steril'
                    : 'Alat Pelindung Diri (APD)'
                  : target.kind === 'door_paper'
                    ? `Lembar Soal — Station ${station.stationNumber}`
                    : target.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup inspeksi"
            className="sim-btn px-2.5 py-1.5 text-xs shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[75vh] overflow-y-auto overscroll-contain space-y-4 bg-[#fdf8ec]">
          {target.kind === 'door_paper' && (
            <>
              <div className="text-sm text-[#233142] leading-relaxed">{station.doorInstruction.scenario}</div>
              <div className="p-4 rounded border-2 border-[#6d86a1]/45 bg-[#fffdf7] space-y-1.5">
                <div className="text-xs font-mono font-bold uppercase text-[#465e78]">Data Kasus / Produk</div>
                {station.doorInstruction.patientOrProductData.map((d, i) => (
                  <div key={i} className="text-sm text-[#233142]">
                    • {d}
                  </div>
                ))}
              </div>
            </>
          )}

          {target.kind === 'equipment' && (
            <div className="space-y-3">
              <p className="text-sm text-[#233142] leading-relaxed">{target.detail}</p>
              <div className="p-3 rounded bg-[#f4e8cd] border-2 border-[#6d86a1]/45 text-xs text-[#233142] font-medium">
                Data inspeksi alat telah dicatat sebagai bagian dari Pengumpulan Data &amp; Informasi.
              </div>
            </div>
          )}

          {target.kind === 'apd' && (
            <div className="space-y-4">
              <p className="text-sm text-[#233142]">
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
                      type="button"
                      key={item}
                      onClick={() => onEquipApdItem(item)}
                      disabled={equipped}
                      className={`sim-btn justify-between px-4 py-3 text-sm ${
                        equipped ? 'sim-btn-accent' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" />
                        {item}
                      </span>
                      <span className="text-xs font-mono">
                        {equipped ? `Dipakai #${idx + 1}` : 'Pakai'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {runtime.apdEquipped.length > 0 && (
                <div className="flex items-center justify-between pt-2 border-t border-[#6d86a1]/35">
                  <div className="text-xs text-[#233142]">
                    Status urutan:{' '}
                    <span className={runtime.apdCorrectOrder ? 'font-bold text-emerald-700' : 'font-bold text-amber-800'}>
                      {runtime.apdCorrectOrder ? 'Urutan Tepat' : 'Urutan Belum Sesuai SOP Steril'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onResetApd}
                    className="sim-btn px-3 py-1 text-xs"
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
              <div className="p-4 rounded border-2 border-[#6d86a1]/45 bg-[#fffdf7] space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono font-bold uppercase text-[#465e78]">
                      TEMAN FARMASI · ETIKET SEDIAAN
                    </div>
                    <div className="text-base font-bold text-[#233142]">{target.drug.name}</div>
                    <div className="text-xs text-[#465e78]">
                      {target.drug.genericName} · {target.drug.strength} · Golongan:{' '}
                      {target.drug.golongan.replace('_', ' ').toUpperCase()}
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#233142] tabular-nums shrink-0 px-2 py-1 rounded bg-[#f4e8cd] border border-[#6d86a1]/45">
                    ED {target.drug.ed}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono text-[#465e78] pt-2 border-t border-[#6d86a1]/25">
                  <div>No. Batch: {target.drug.batch}</div>
                  <div>Bentuk: {target.drug.shape.replace('_', ' ')}</div>
                </div>

                <p className="text-xs text-[#465e78] leading-relaxed">
                  Amati tampilan fisik kemasan 3D, tanggal kedaluwarsa (ED), nomor batch, serta informasi pada soal &amp; buku referensi untuk menilai kondisi dan kesesuaian sediaan.
                </p>
              </div>

              {/* Action 1: Quarantine Sorting */}
              {station.requiresQuarantineSorting && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#233142]">Klasifikasi Pemilahan Gudang:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSetQuarantine(target.drug.id, 'layak')}
                      className={`sim-btn px-3 py-2.5 text-xs ${
                        runtime.quarantineSelections[target.drug.id] === 'layak' ? 'sim-btn-accent' : ''
                      }`}
                    >
                      Simpan di Rak Layak Edar
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetQuarantine(target.drug.id, 'karantina')}
                      className={`sim-btn px-3 py-2.5 text-xs ${
                        runtime.quarantineSelections[target.drug.id] === 'karantina' ? 'sim-btn-danger' : ''
                      }`}
                    >
                      Pisahkan ke Rak Karantina
                    </button>
                  </div>
                </div>
              )}

              {/* Action 2: 5-Color Waste Classification */}
              {station.requiresWasteSorting && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#233142] flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5" />
                    Masukkan Item Ini ke Kantong/Tong Limbah Medis:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {WASTE_OPTIONS.map((w) => {
                      const active = runtime.wasteSelections[target.drug.id] === w.color;
                      return (
                        <button
                          type="button"
                          key={w.color}
                          onClick={() => onSetWaste(target.drug.id, w.color)}
                          className={`sim-btn justify-start px-3 py-2 text-left ${
                            active ? 'sim-btn-active' : ''
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/30"
                            style={{ backgroundColor: w.swatch }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{w.label}</div>
                            <div className={`text-[10px] truncate ${active ? 'text-[#e6c3cd]' : 'text-[#465e78]'}`}>
                              {w.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action 3: Dry Syrup Reconstitution Gauge */}
              {station.id === 'D1-S7' && (
                <div className="p-4 rounded border-2 border-[#6d86a1]/50 bg-[#f4e8cd] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#233142] flex items-center gap-1.5">
                      <Droplets className="w-4 h-4 text-[#465e78]" />
                      Rekonstitusi Pelarut Hingga Tepat Garis Batas (60 mL)
                    </span>
                    <span className="text-xs font-mono font-bold text-[#233142] tabular-nums">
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
                    className="w-full accent-[#465e78]"
                  />
                  <div className="text-xs text-[#233142]">
                    {runtime.reconstitutionVolumeMl === 60
                      ? 'Tepat pada garis batas kalibrasi 60 mL! Kocok hingga suspensi homogen.'
                      : runtime.reconstitutionVolumeMl > 60
                        ? 'Melebihi garis batas 60 mL (konsentrasi menjadi encer/subterapi)! Kurangi ke tepat 60 mL.'
                        : 'Tambahkan air matang/aquadest bertahap hingga tepat mencapai garis batas 60 mL.'}
                  </div>
                </div>
              )}

              {/* Action 4: Prescribing / Drug Selection Gated by Clinical Info Gathering */}
              {(station.templateId === 6 || station.templateId === 7 || station.templateId === 9) && (
                <div className="space-y-3 pt-1">
                  {!canPrescribeNow && (
                    <div className="p-3.5 rounded border-2 border-amber-700/55 bg-amber-50 space-y-2.5">
                      <div className="flex items-start gap-2 text-xs text-amber-950">
                        <Lock className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">Gali Informasi Pasien Sebelum Meresepkan Obat</div>
                          <div className="mt-0.5 leading-relaxed">
                            Sesuai alur klinis OSCE, Anda wajib mewawancarai pasien terlebih dahulu sebelum memilih atau menyerahkan sediaan obat ini.
                          </div>
                        </div>
                      </div>
                      {onOpenNpc && (
                        <button
                          type="button"
                          onClick={onOpenNpc}
                          className="sim-btn sim-btn-primary px-4 py-2 text-xs w-full sm:w-auto"
                        >
                          <Mic className="w-3.5 h-3.5 text-[#e6c3cd]" />
                          Buka Wawancara Pasien (Mic) Dahulu
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!canPrescribeNow}
                      onClick={() => onToggleSelectDrug(target.drug.id)}
                      className={`sim-btn px-4 py-2 text-xs ${
                        runtime.selectedDrugIds.includes(target.drug.id)
                          ? 'sim-btn-accent'
                          : 'sim-btn-primary'
                      }`}
                    >
                      {runtime.selectedDrugIds.includes(target.drug.id)
                        ? 'Terpilih & Diresepkan untuk Pasien'
                        : 'Resepkan / Pilih Sediaan Ini untuk Pasien'}
                    </button>
                    {station.templateId === 9 && (
                      <button
                        type="button"
                        disabled={!canPrescribeNow}
                        onClick={onDemonstrateDevice}
                        className={`sim-btn px-4 py-2 text-xs ${
                          runtime.demonstratedDevice ? 'sim-btn-blush' : ''
                        }`}
                      >
                        {runtime.demonstratedDevice
                          ? 'Alat Peraga Sudah Didemonstrasikan'
                          : 'Demonstrasikan Cara Pakai ke Pasien'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t-2 border-[#536b84]/45 bg-[#f2e5c8] flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono font-bold text-[#465e78]">TEMAN FARMASI · OSCE SIMULATOR</span>
          <button
            type="button"
            onClick={onClose}
            className="sim-btn sim-btn-primary px-4 py-1.5 text-xs"
          >
            Selesai Inspeksi
          </button>
        </div>
      </div>
    </div>
  );
};
