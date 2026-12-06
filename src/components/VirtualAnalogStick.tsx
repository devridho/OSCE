import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

interface VirtualAnalogStickProps {
  onChange: (x: number, y: number, magnitude: number) => void;
  onStart?: () => void;
  isTablet?: boolean;
  bottomOffsetPx?: number;
}

const DEADZONE = 0.11;

export const VirtualAnalogStick: React.FC<VirtualAnalogStickProps> = ({
  onChange,
  onStart,
  isTablet = false,
  bottomOffsetPx = 112,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);

  // Larger, comfortable thumb radius for Tablet / iPad vs Phone
  const maxRadius = isTablet ? 44 : 34;

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    setActive(false);
    setSprinting(false);
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    onChange(0, 0, 0);
  }, [onChange]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const base = baseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        const ratio = maxRadius / dist;
        dx *= ratio;
        dy *= ratio;
      }

      if (knobRef.current) {
        knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
      }

      const rawMag = Math.min(1, dist / maxRadius);
      if (rawMag < DEADZONE) {
        setSprinting(false);
        onChange(0, 0, 0);
        return;
      }

      const scaledMag = (rawMag - DEADZONE) / (1 - DEADZONE);
      const nx = (dx / Math.max(0.001, dist)) * scaledMag;
      const ny = (-dy / Math.max(0.001, dist)) * scaledMag;

      setSprinting(rawMag >= 0.85);
      onChange(nx, ny, scaledMag);
    },
    [maxRadius, onChange],
  );

  // Window-level pointer fallback guarantees smooth thumb dragging on iOS Safari & iPadOS
  // even when finger slides outside the circular analog pad
  useEffect(() => {
    const onWinMove = (e: PointerEvent) => {
      if (activePointerIdRef.current === null || e.pointerId !== activePointerIdRef.current) return;
      e.preventDefault();
      updateFromClientPos(e.clientX, e.clientY);
    };
    const onWinEnd = (e: PointerEvent) => {
      if (activePointerIdRef.current === null || e.pointerId !== activePointerIdRef.current) return;
      resetStick();
    };
    const onWinBlur = () => {
      if (activePointerIdRef.current !== null) resetStick();
    };

    window.addEventListener('pointermove', onWinMove, { passive: false });
    window.addEventListener('pointerup', onWinEnd);
    window.addEventListener('pointercancel', onWinEnd);
    window.addEventListener('blur', onWinBlur);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinEnd);
      window.removeEventListener('pointercancel', onWinEnd);
      window.removeEventListener('blur', onWinBlur);
      onChange(0, 0, 0);
    };
  }, [updateFromClientPos, resetStick, onChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Window listeners handle tracking on Safari/iOS when capture is unavailable
    }
    setActive(true);
    onStart?.();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerIdRef.current !== e.pointerId) return;
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerIdRef.current !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    resetStick();
  };

  return (
    <div
      className="fixed z-30 flex flex-col items-center select-none touch-none transition-all duration-200"
      style={{
        left: isTablet ? 'max(1.5rem, env(safe-area-inset-left))' : 'max(0.875rem, env(safe-area-inset-left))',
        bottom: `calc(${bottomOffsetPx}px + env(safe-area-inset-bottom))`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      {/* Circular Analog Base (Tablet/iPad: 128px, Phone: 100px — solid rgba, zero backdrop-blur) */}
      <div
        ref={baseRef}
        role="application"
        aria-label="Analog Navigasi Jalan First-Person"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        className={`relative rounded-full border-2 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-2xl transition-colors ${
          isTablet ? 'w-32 h-32' : 'w-24 h-24'
        } ${
          sprinting
            ? 'border-[#e6c3cd]'
            : active
              ? 'border-[#fbf0d4]/85'
              : 'border-[#6d86a1]/85'
        }`}
        style={{ backgroundColor: 'rgba(36, 50, 66, 0.84)' }}
      >
        <div className="pointer-events-none absolute inset-3 rounded-full border border-[#6d86a1]/50" />

        <ChevronUp className="pointer-events-none absolute top-1.5 w-3.5 h-3.5 text-[#fbf0d4]/80" />
        <ChevronDown className="pointer-events-none absolute bottom-1.5 w-3.5 h-3.5 text-[#fbf0d4]/80" />
        <ChevronLeft className="pointer-events-none absolute left-1.5 w-3.5 h-3.5 text-[#fbf0d4]/80" />
        <ChevronRight className="pointer-events-none absolute right-1.5 w-3.5 h-3.5 text-[#fbf0d4]/80" />

        {/* Movable Analog Thumb Knob */}
        <div
          ref={knobRef}
          className={`pointer-events-none rounded-full border-2 shadow-lg flex items-center justify-center transition-colors ${
            isTablet ? 'w-14 h-14' : 'w-11 h-11'
          } ${
            sprinting
              ? 'bg-[#e6c3cd] border-[#fbf0d4]'
              : active
                ? 'bg-[#6d86a1] border-[#e6c3cd]'
                : 'bg-[#465e78] border-[#6d86a1]'
          }`}
          style={{ willChange: 'transform' }}
        >
          <div className={`rounded-full ${isTablet ? 'w-4 h-4' : 'w-3 h-3'} ${sprinting ? 'bg-[#243242]' : 'bg-[#fbf0d4]'}`} />
        </div>
      </div>

      {/* Compact static status label */}
      <div
        className="pointer-events-none mt-1.5 px-2.5 py-0.5 rounded-md border border-[#6d86a1]/70 text-[10px] font-mono font-semibold text-[#fbf0d4] tracking-wide"
        style={{ backgroundColor: 'rgba(36, 50, 66, 0.92)' }}
      >
        {sprinting ? 'JALAN CEPAT' : active ? 'BERJALAN' : isTablet ? 'ANALOG TABLET' : 'ANALOG'}
      </div>
    </div>
  );
};
