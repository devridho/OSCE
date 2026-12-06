import React, { useRef, useState } from 'react';
import { Calculator, GripHorizontal, Maximize2, Minimize2, X } from 'lucide-react';
import { ScientificCalculator, ScientificCalculatorController } from './ScientificCalculator';

interface FloatingCalculatorOverlayProps {
  open: boolean;
  isPhone: boolean;
  stationLabel: string;
  controller: ScientificCalculatorController;
  onInsertResult?: (value: string) => void;
  insertTargetLabel?: string | null;
  onClose: () => void;
}

export const FloatingCalculatorOverlay: React.FC<FloatingCalculatorOverlayProps> = ({
  open,
  isPhone,
  stationLabel,
  controller,
  onInsertResult,
  insertTargetLabel,
  onClose,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  if (!open) return null;

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPhone) return;
    // Ignore button clicks inside header
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxShiftX = Math.max(120, window.innerWidth - 420);
    const maxShiftY = Math.max(120, window.innerHeight - 240);
    setOffset({
      x: Math.max(-maxShiftX, Math.min(24, dragRef.current.originX + dx)),
      y: Math.max(-maxShiftY, Math.min(24, dragRef.current.originY + dy)),
    });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  };

  // Phone layout: clean responsive modal sheet
  if (isPhone) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#243242]/70 p-2 sm:p-4">
        <div className="w-full max-w-md max-h-[90dvh] bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/60 shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-[#243242] text-[#fbf0d4] border-b-2 border-[#e6c3cd]">
            <div className="flex items-center gap-2 min-w-0">
              <Calculator className="w-4 h-4 text-[#e6c3cd] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#fbf0d4] truncate">TEMAN FARMASI · Kalkulator Scientific</div>
                <div className="text-[10px] font-mono text-[#e6c3cd] truncate">{stationLabel}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kalkulator scientific"
              className="p-1.5 rounded-lg text-[#e6c3cd] hover:text-white hover:bg-[#35485e]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {insertTargetLabel && (
            <div className="px-4 py-1.5 bg-[#fbf0d4] border-b border-[#6d86a1]/30 text-[11px] text-[#465e78] truncate">
              Target sisip jawaban: <span className="font-semibold text-[#243242]">{insertTargetLabel}</span>
            </div>
          )}
          <div className="p-3 overflow-y-auto">
            <ScientificCalculator
              controller={controller}
              compact
              enableKeyboard={false}
              onInsertResult={onInsertResult}
              insertTargetLabel={insertTargetLabel}
            />
          </div>
        </div>
      </div>
    );
  }

  // Desktop / Tablet layout: non-blocking draggable floating scientific calculator
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] flex items-end justify-end p-4">
      <div
        className="pointer-events-auto w-[396px] max-w-[calc(100vw-2rem)] bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/70 shadow-2xl flex flex-col overflow-hidden"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
          maxHeight: minimized ? 'auto' : 'min(86vh, 690px)',
        }}
      >
        {/* Draggable Header */}
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#243242] text-[#fbf0d4] border-b-2 border-[#e6c3cd] cursor-grab active:cursor-grabbing select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal className="w-4 h-4 text-[#e6c3cd]/75 shrink-0" />
            <Calculator className="w-4 h-4 text-[#e6c3cd] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#fbf0d4] truncate">TEMAN FARMASI · Kalkulator Scientific</div>
              <div className="text-[10px] font-mono text-[#e6c3cd] truncate">
                {minimized ? `Hasil: ${controller.result}` : stationLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? 'Perbesar kalkulator' : 'Perkecil kalkulator'}
              aria-label={minimized ? 'Perbesar kalkulator' : 'Perkecil kalkulator'}
              className="p-1.5 rounded-md text-[#fbf0d4]/80 hover:text-white hover:bg-[#35485e] transition-colors"
            >
              {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Tutup kalkulator scientific"
              aria-label="Tutup kalkulator scientific"
              className="p-1.5 rounded-md text-[#e6c3cd] hover:text-white hover:bg-[#35485e] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!minimized && (
          <>
            {insertTargetLabel && (
              <div className="px-3.5 py-1.5 bg-[#fbf0d4] border-b border-[#6d86a1]/30 text-[11px] text-[#465e78] truncate">
                Target sisip jawaban: <span className="font-semibold text-[#243242]">{insertTargetLabel}</span>
              </div>
            )}
            <div className="p-3.5 overflow-y-auto">
              <ScientificCalculator
                controller={controller}
                compact
                enableKeyboard={true}
                onInsertResult={onInsertResult}
                insertTargetLabel={insertTargetLabel}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
