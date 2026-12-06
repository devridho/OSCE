import React from 'react';
import {
  Compass,
  Hand,
  HelpCircle,
  Keyboard,
  Laptop,
  MousePointerClick,
  Move,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';

interface ControlsTutorialModalProps {
  isMobileOrTablet: boolean;
  isInitialOnboarding: boolean;
  onConfirm: () => void;
}

export const ControlsTutorialModal: React.FC<ControlsTutorialModalProps> = ({
  isMobileOrTablet,
  isInitialOnboarding,
  onConfirm,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121c29]/82 p-3 sm:p-5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] bg-[#fdf7e9] rounded-2xl border-2 border-[#465e78] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#e6c3cd]/20 border border-[#e6c3cd]/60 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5 text-[#ffe0ea]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ffe0ea]">
                TEMAN FARMASI · PANDUAN KONTROL SIMULATOR 3D
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                Cara Berjalan &amp; Berinteraksi (Desktop &amp; Tablet)
              </h2>
            </div>
          </div>
          {!isInitialOnboarding && (
            <button
              type="button"
              onClick={onConfirm}
              aria-label="Tutup panduan"
              className="sim-btn w-8 h-8 rounded-lg flex items-center justify-center p-0 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Desktop / Mac Card */}
            <div
              className={`rounded-xl border-2 p-4 space-y-3 ${
                !isMobileOrTablet
                  ? 'bg-white border-[#465e78] shadow-sm'
                  : 'bg-[#fbf0d4]/60 border-[#6d86a1]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#6d86a1]/25">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-[#233142] shrink-0" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#233142]">
                    Desktop / Laptop / Mac
                  </h3>
                </div>
                {!isMobileOrTablet && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#233142] text-[#ffe0ea]">
                    PERANGKAT ANDA
                  </span>
                )}
              </div>

              <ul className="space-y-2.5 text-xs text-[#233142]">
                <li className="flex items-start gap-2.5">
                  <Keyboard className="w-4 h-4 text-[#465e78] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold">Berjalan di Lorong &amp; Ruangan</div>
                    <p className="text-[#465e78] leading-snug mt-0.5">
                      Tekan{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-[#233142] text-white font-mono text-[10px] font-bold">
                        W A S D
                      </kbd>{' '}
                      atau tombol{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-[#233142] text-white font-mono text-[10px] font-bold">
                        Panah
                      </kbd>
                      . Tahan{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-[#233142] text-white font-mono text-[10px] font-bold">
                        Shift
                      </kbd>{' '}
                      untuk jalan lebih cepat.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <Compass className="w-4 h-4 text-[#465e78] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold">Melihat Sekitar (Kamera 360°)</div>
                    <p className="text-[#465e78] leading-snug mt-0.5">
                      Klik &amp; tahan lalu geser mouse/trackpad, atau aktifkan{' '}
                      <span className="font-semibold text-[#233142]">Mode POV</span> (tekan{' '}
                      <kbd className="px-1 py-0.5 rounded bg-[#e6c3cd]/70 text-[#233142] font-mono text-[10px] font-bold">
                        ESC
                      </kbd>{' '}
                      untuk keluar POV).
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <MousePointerClick className="w-4 h-4 text-[#465e78] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold">Interaksi Pintu, Obat &amp; NPC</div>
                    <p className="text-[#465e78] leading-snug mt-0.5">
                      Klik langsung objek 3D (lembar soal di pintu, meja obat, wastafel, NPC) atau tekan{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-[#233142] text-white font-mono text-[10px] font-bold">
                        E
                      </kbd>
                      .
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Tablet / iPad / HP Card */}
            <div
              className={`rounded-xl border-2 p-4 space-y-3 ${
                isMobileOrTablet
                  ? 'bg-white border-[#465e78] shadow-sm'
                  : 'bg-[#fbf0d4]/60 border-[#6d86a1]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#6d86a1]/25">
                <div className="flex items-center gap-2">
                  <Tablet className="w-4 h-4 text-[#233142] shrink-0" />
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#233142]">
                    Tablet / iPad / HP
                  </h3>
                </div>
                {isMobileOrTablet && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#233142] text-[#ffe0ea]">
                    PERANGKAT ANDA
                  </span>
                )}
              </div>

              <ul className="space-y-2.5 text-xs text-[#233142]">
                <li className="flex items-start gap-2.5">
                  <Move className="w-4 h-4 text-[#465e78] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold">Analog Kiri (Joystick Layar)</div>
                    <p className="text-[#465e78] leading-snug mt-0.5">
                      Geser lingkaran joystick di pojok kiri bawah untuk berjalan maju, mundur, dan menyamping.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <Hand className="w-4 h-4 text-[#465e78] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold">Geser Layar Sisi Kanan</div>
                    <p className="text-[#465e78] leading-snug mt-0.5">
                      Usap area layar sisi kanan dengan satu jari untuk menoleh ke kiri, kanan, atas, dan bawah.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#465e78] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold">Ketuk Objek / Tombol TAP</div>
                    <p className="text-[#465e78] leading-snug mt-0.5">
                      Ketuk langsung lembar soal di pintu, meja obat, APD, atau pasien/NPC untuk membuka interaksi.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* AssistiveTouch Quick Tip */}
          <div className="rounded-xl bg-[#233142] text-white p-3.5 flex items-center gap-3 border border-[#e6c3cd]/70">
            <div
              className="w-11 h-11 rounded-xl border-2 border-white/85 flex items-center justify-center shrink-0"
              style={{ backgroundColor: '#e6c3cd' }}
            >
              <svg viewBox="0 0 64 64" className="w-7 h-7" fill="none" aria-hidden="true">
                <line x1="12" y1="18" x2="52" y2="18" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="24" cy="18" r="5.5" fill="#e6c3cd" stroke="#ffffff" strokeWidth="4.5" />
                <line x1="12" y1="32" x2="52" y2="32" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="40" cy="32" r="5.5" fill="#e6c3cd" stroke="#ffffff" strokeWidth="4.5" />
                <line x1="12" y1="46" x2="52" y2="46" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="24" cy="46" r="5.5" fill="#e6c3cd" stroke="#ffffff" strokeWidth="4.5" />
              </svg>
            </div>
            <div className="min-w-0 text-xs leading-snug">
              <div className="font-bold text-[#ffe0ea] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                Tombol AssistiveTouch Melayang
              </div>
              <p className="text-white/90 mt-0.5">
                Ketuk tombol melayang di sudut layar untuk membuka menu lengkap (Pintu, Soal, Cuci Tangan, APD, Referensi, Kalkulator, Mic &amp; NPC, Worksheet, Kamera). Tombol juga bisa digeser ke tepi layar mana saja.
              </p>
            </div>
          </div>

          {/* OSCE Flow Summary */}
          <div className="rounded-lg bg-[#e6c3cd]/35 border border-[#6d86a1]/40 px-3.5 py-2.5 text-xs text-[#233142]">
            <span className="font-bold">Alur OSCE: </span>
            Dengarkan himbauan pengawas hingga selesai → Jalan ke pintu Station aktif → Baca soal di pintu (1 menit) → Masuk ruangan &amp; kerjakan station (9 menit).
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#fbf0d4] border-t border-[#6d86a1]/35 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onConfirm}
            className="sim-btn sim-btn-primary px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold"
          >
            {isInitialOnboarding ? 'Saya Mengerti, Mulai Simulasi OSCE' : 'Tutup Panduan'}
          </button>
        </div>
      </div>
    </div>
  );
};
