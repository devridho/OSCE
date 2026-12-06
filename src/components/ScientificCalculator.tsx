import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Delete,
  History,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AngleMode,
  CalcHistoryItem,
  DisplayMode,
  evaluateScientificExpression,
  formatScientificResult,
} from '../utils/scientificMath';

export interface ScientificCalculatorController {
  expression: string;
  setExpression: React.Dispatch<React.SetStateAction<string>>;
  result: string;
  setResult: React.Dispatch<React.SetStateAction<string>>;
  errorMsg: string | null;
  setErrorMsg: React.Dispatch<React.SetStateAction<string | null>>;
  lastAnswer: number;
  setLastAnswer: React.Dispatch<React.SetStateAction<number>>;
  memory: number;
  setMemory: React.Dispatch<React.SetStateAction<number>>;
  angleMode: AngleMode;
  setAngleMode: React.Dispatch<React.SetStateAction<AngleMode>>;
  displayMode: DisplayMode;
  setDisplayMode: React.Dispatch<React.SetStateAction<DisplayMode>>;
  history: CalcHistoryItem[];
  setHistory: React.Dispatch<React.SetStateAction<CalcHistoryItem[]>>;
  justEvaluated: boolean;
  setJustEvaluated: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useScientificCalculatorState(): ScientificCalculatorController {
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAnswer, setLastAnswer] = useState(0);
  const [memory, setMemory] = useState(0);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('NORM');
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);
  const [justEvaluated, setJustEvaluated] = useState(false);

  return {
    expression,
    setExpression,
    result,
    setResult,
    errorMsg,
    setErrorMsg,
    lastAnswer,
    setLastAnswer,
    memory,
    setMemory,
    angleMode,
    setAngleMode,
    displayMode,
    setDisplayMode,
    history,
    setHistory,
    justEvaluated,
    setJustEvaluated,
  };
}

interface ScientificCalculatorProps {
  controller?: ScientificCalculatorController;
  compact?: boolean;
  enableKeyboard?: boolean;
  onInsertResult?: (value: string) => void;
  insertTargetLabel?: string | null;
}

const DISPLAY_MODES: DisplayMode[] = ['NORM', 'FIX2', 'FIX4', 'SCI'];

type UnitCategory = 'mass' | 'volume' | 'conc' | 'temp';
type PharmacyFormulaId = 'dilution' | 'uv_curve' | 'stability' | 'ph_buffer' | 'bsa_crcl' | 'lod';

const UNIT_OPTIONS: Record<UnitCategory, Array<{ id: string; label: string; toBase: (v: number) => number; fromBase: (v: number) => number }>> = {
  mass: [
    { id: 'kg', label: 'kg', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { id: 'g', label: 'g', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
    { id: 'mg', label: 'mg', toBase: (v) => v, fromBase: (v) => v },
    { id: 'mcg', label: 'µg (mcg)', toBase: (v) => v / 1e3, fromBase: (v) => v * 1e3 },
  ],
  volume: [
    { id: 'L', label: 'L', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3 },
    { id: 'mL', label: 'mL', toBase: (v) => v, fromBase: (v) => v },
    { id: 'uL', label: 'µL', toBase: (v) => v / 1e3, fromBase: (v) => v * 1e3 },
  ],
  conc: [
    // Base = mg/mL
    { id: 'pct_bv', label: '% b/v', toBase: (v) => v * 10, fromBase: (v) => v / 10 },
    { id: 'mg_ml', label: 'mg/mL', toBase: (v) => v, fromBase: (v) => v },
    { id: 'ppm', label: 'ppm (µg/mL)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { id: 'ppb', label: 'ppb (ng/mL)', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
  ],
  temp: [
    // Base = Celsius
    { id: 'C', label: '°C', toBase: (v) => v, fromBase: (v) => v },
    { id: 'K', label: 'Kelvin (K)', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    { id: 'F', label: '°F', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
  ],
};

export const ScientificCalculator: React.FC<ScientificCalculatorProps> = ({
  controller: externalController,
  compact = false,
  enableKeyboard = true,
  onInsertResult,
  insertTargetLabel,
}) => {
  const internalController = useScientificCalculatorState();
  const ctrl = externalController ?? internalController;

  const [modeTab, setModeTab] = useState<'scientific' | 'pharmacy'>('scientific');
  const [secondMode, setSecondMode] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);

  // Pharmacy Converter state
  const [unitCat, setUnitCat] = useState<UnitCategory>('mass');
  const [unitInput, setUnitInput] = useState('1');
  const [unitFrom, setUnitFrom] = useState('g');
  const [unitTo, setUnitTo] = useState('mg');

  // Pharmacy Quick Formula state
  const [formulaId, setFormulaId] = useState<PharmacyFormulaId>('uv_curve');
  // Dilution
  const [dilC1, setDilC1] = useState('500');
  const [dilV1, setDilV1] = useState('5');
  const [dilV2, setDilV2] = useState('50');
  // UV-Vis calibration
  const [uvY, setUvY] = useState('0.420');
  const [uvA, setUvA] = useState('0.020');
  const [uvB, setUvB] = useState('0.040');
  const [uvF, setUvF] = useState('50');
  // Stability kinetics
  const [stabOrder, setStabOrder] = useState<'0' | '1'>('1');
  const [stabK, setStabK] = useState('0.0044');
  const [stabC0, setStabC0] = useState('100');
  // Henderson-Hasselbalch
  const [hhPka, setHhPka] = useState('4.76');
  const [hhSalt, setHhSalt] = useState('0.1');
  const [hhAcid, setHhAcid] = useState('0.1');
  // BSA & CrCl
  const [ptHeight, setPtHeight] = useState('165');
  const [ptWeight, setPtWeight] = useState('60');
  const [ptAge, setPtAge] = useState('55');
  const [ptScr, setPtScr] = useState('1.2');
  const [ptSex, setPtSex] = useState<'male' | 'female'>('male');
  // LOD
  const [lodInit, setLodInit] = useState('2.0500');
  const [lodFinal, setLodFinal] = useState('1.9680');

  // Live preview evaluation while typing
  const livePreview = useMemo(() => {
    if (!ctrl.expression.trim() || ctrl.justEvaluated) return null;
    try {
      const val = evaluateScientificExpression(ctrl.expression, ctrl.angleMode, ctrl.lastAnswer);
      return formatScientificResult(val, ctrl.displayMode);
    } catch {
      return null;
    }
  }, [ctrl.expression, ctrl.angleMode, ctrl.lastAnswer, ctrl.displayMode, ctrl.justEvaluated]);

  // Re-format current result when displayMode changes
  useEffect(() => {
    if (ctrl.justEvaluated && !ctrl.errorMsg && Number.isFinite(ctrl.lastAnswer)) {
      ctrl.setResult(formatScientificResult(ctrl.lastAnswer, ctrl.displayMode));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctrl.displayMode]);

  const handleEvaluate = useCallback(() => {
    if (!ctrl.expression.trim()) return;
    try {
      const val = evaluateScientificExpression(ctrl.expression, ctrl.angleMode, ctrl.lastAnswer);
      const formatted = formatScientificResult(val, ctrl.displayMode);
      ctrl.setResult(formatted);
      ctrl.setLastAnswer(val);
      ctrl.setErrorMsg(null);
      ctrl.setJustEvaluated(true);
      ctrl.setHistory((prev) => [
        {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          expression: ctrl.expression,
          result: formatted,
          rawValue: val,
          angleMode: ctrl.angleMode,
        },
        ...prev.slice(0, 24),
      ]);
    } catch (err) {
      ctrl.setErrorMsg(err instanceof Error ? err.message : 'Sintaks tidak valid');
      ctrl.setResult('Error');
      ctrl.setJustEvaluated(false);
    }
  }, [ctrl]);

  const appendToken = useCallback(
    (token: string, continueFromAns = false) => {
      ctrl.setErrorMsg(null);
      ctrl.setExpression((prev) => {
        if (ctrl.justEvaluated) {
          ctrl.setJustEvaluated(false);
          if (continueFromAns) {
            return `Ans${token}`;
          }
          return token;
        }
        return prev + token;
      });
    },
    [ctrl],
  );

  const handleClearAll = useCallback(() => {
    ctrl.setExpression('');
    ctrl.setResult('0');
    ctrl.setErrorMsg(null);
    ctrl.setJustEvaluated(false);
  }, [ctrl]);

  const handleBackspace = useCallback(() => {
    ctrl.setErrorMsg(null);
    if (ctrl.justEvaluated) {
      ctrl.setJustEvaluated(false);
    }
    ctrl.setExpression((prev) => {
      if (!prev) return '';
      // Remove whole multi-char token suffixes smoothly
      const multiTokens = [
        'sin⁻¹(',
        'cos⁻¹(',
        'tan⁻¹(',
        'sqrt(',
        'cbrt(',
        'sin(',
        'cos(',
        'tan(',
        'log(',
        'ln(',
        'abs(',
        '10^(',
        'e^(',
        'Ans',
        '×10^(',
      ];
      for (const tok of multiTokens) {
        if (prev.endsWith(tok)) {
          return prev.slice(0, -tok.length);
        }
      }
      return prev.slice(0, -1);
    });
  }, [ctrl]);

  const handleToggleSign = useCallback(() => {
    ctrl.setErrorMsg(null);
    if (ctrl.justEvaluated) {
      const negated = -ctrl.lastAnswer;
      const formatted = formatScientificResult(negated, ctrl.displayMode);
      ctrl.setLastAnswer(negated);
      ctrl.setResult(formatted);
      ctrl.setExpression(formatted);
      return;
    }
    ctrl.setExpression((prev) => {
      if (!prev) return '-';
      if (prev.startsWith('-(') && prev.endsWith(')')) {
        return prev.slice(2, -1);
      }
      if (/^-?[0-9.]+$/.test(prev)) {
        return prev.startsWith('-') ? prev.slice(1) : `-${prev}`;
      }
      return `-(${prev})`;
    });
  }, [ctrl]);

  const getCurrentNumericValue = useCallback((): number | null => {
    if (ctrl.expression.trim()) {
      try {
        return evaluateScientificExpression(ctrl.expression, ctrl.angleMode, ctrl.lastAnswer);
      } catch {
        return null;
      }
    }
    return Number.isFinite(ctrl.lastAnswer) ? ctrl.lastAnswer : 0;
  }, [ctrl.expression, ctrl.angleMode, ctrl.lastAnswer]);

  const handleMemoryOp = useCallback(
    (op: 'MC' | 'MR' | 'M+' | 'M-') => {
      if (op === 'MC') {
        ctrl.setMemory(0);
        return;
      }
      if (op === 'MR') {
        const memText = formatScientificResult(ctrl.memory, 'NORM');
        appendToken(memText, false);
        return;
      }
      const val = getCurrentNumericValue();
      if (val === null) return;
      ctrl.setMemory((prev) => (op === 'M+' ? prev + val : prev - val));
    },
    [ctrl, appendToken, getCurrentNumericValue],
  );

  const cycleDisplayMode = useCallback(() => {
    const idx = DISPLAY_MODES.indexOf(ctrl.displayMode);
    ctrl.setDisplayMode(DISPLAY_MODES[(idx + 1) % DISPLAY_MODES.length]);
  }, [ctrl]);

  const handleCopyResult = useCallback(async () => {
    const textToCopy = ctrl.result !== 'Error' ? ctrl.result : '';
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback for restricted clipboard contexts
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }, [ctrl.result]);

  const sendValueToScientific = useCallback(
    (numValue: number, labelExpr?: string) => {
      if (!Number.isFinite(numValue)) return;
      const formatted = formatScientificResult(numValue, ctrl.displayMode);
      ctrl.setLastAnswer(numValue);
      ctrl.setResult(formatted);
      ctrl.setExpression(labelExpr || formatted);
      ctrl.setErrorMsg(null);
      ctrl.setJustEvaluated(true);
      setModeTab('scientific');
    },
    [ctrl],
  );

  // Physical keyboard support (strictly ignores when typing inside another input/textarea/select)
  useEffect(() => {
    if (!enableKeyboard || modeTab !== 'scientific') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key;
      if (/^[0-9.]$/.test(k)) {
        e.preventDefault();
        appendToken(k, false);
      } else if (k === '+' || k === '-' || k === '*' || k === '/' || k === '^') {
        e.preventDefault();
        const visual = k === '*' ? '×' : k === '/' ? '÷' : k;
        appendToken(visual, true);
      } else if (k === '(' || k === ')') {
        e.preventDefault();
        appendToken(k, false);
      } else if (k === '%') {
        e.preventDefault();
        appendToken('%', true);
      } else if (k === 'Enter' || k === '=') {
        e.preventDefault();
        handleEvaluate();
      } else if (k === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (k === 'Delete') {
        e.preventDefault();
        handleClearAll();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableKeyboard, modeTab, appendToken, handleEvaluate, handleBackspace, handleClearAll]);

  // Unit conversion calculation
  const unitOptions = UNIT_OPTIONS[unitCat];
  const convertedUnitValue = useMemo(() => {
    const num = Number(unitInput.replace(',', '.'));
    if (!Number.isFinite(num)) return null;
    const fromDef = unitOptions.find((u) => u.id === unitFrom) || unitOptions[0];
    const toDef = unitOptions.find((u) => u.id === unitTo) || unitOptions[1] || unitOptions[0];
    return toDef.fromBase(fromDef.toBase(num));
  }, [unitInput, unitOptions, unitFrom, unitTo]);

  const handleSelectUnitCat = (cat: UnitCategory) => {
    setUnitCat(cat);
    const opts = UNIT_OPTIONS[cat];
    setUnitFrom(opts[0].id);
    setUnitTo(opts[1]?.id || opts[0].id);
  };

  // Pharmacy Formula Outputs
  const formulaOutput = useMemo(() => {
    const num = (s: string) => Number(s.replace(',', '.'));
    switch (formulaId) {
      case 'dilution': {
        const c1 = num(dilC1);
        const v1 = num(dilV1);
        const v2 = num(dilV2);
        if (!v1 || !v2 || !Number.isFinite(c1)) return null;
        const c2 = (c1 * v1) / v2;
        const f = v2 / v1;
        return {
          equation: 'C₂ = (C₁ × V₁) / V₂  |  F = V₂ / V₁',
          primaryLabel: 'Konsentrasi Akhir (C₂)',
          primaryValue: c2,
          primaryUnit: '',
          secondaryText: `Faktor Pengenceran (F) = ${formatScientificResult(f, 'NORM')}×`,
        };
      }
      case 'uv_curve': {
        const y = num(uvY);
        const a = num(uvA);
        const b = num(uvB);
        const f = num(uvF) || 1;
        if (!b || !Number.isFinite(y) || !Number.isFinite(a)) return null;
        const x = (y - a) / b;
        const cAktual = x * f;
        return {
          equation: 'x = (y − a) / b  |  C_aktual = x × F',
          primaryLabel: 'Konsentrasi Aktual (x × F)',
          primaryValue: cAktual,
          primaryUnit: 'ppm',
          secondaryText: `x terukur = ${formatScientificResult(x, 'FIX4')} ppm`,
        };
      }
      case 'stability': {
        const k = num(stabK);
        const c0 = num(stabC0);
        if (!k || k <= 0) return null;
        if (stabOrder === '1') {
          const t90 = 0.10536 / k;
          const t50 = Math.LN2 / k;
          return {
            equation: 'Orde 1: t₉₀ = 0,105 / k  |  t₁/₂ = 0,693 / k',
            primaryLabel: 'Umur Simpan (t₉₀)',
            primaryValue: t90,
            primaryUnit: 'satuan waktu',
            secondaryText: `Waktu Paruh (t₁/₂) = ${formatScientificResult(t50, 'FIX2')}`,
          };
        }
        const t90 = (0.1 * c0) / k;
        const t50 = (0.5 * c0) / k;
        return {
          equation: 'Orde 0: t₉₀ = 0,1·C₀ / k  |  t₁/₂ = 0,5·C₀ / k',
          primaryLabel: 'Umur Simpan (t₉₀)',
          primaryValue: t90,
          primaryUnit: 'satuan waktu',
          secondaryText: `Waktu Paruh (t₁/₂) = ${formatScientificResult(t50, 'FIX2')}`,
        };
      }
      case 'ph_buffer': {
        const pka = num(hhPka);
        const salt = num(hhSalt);
        const acid = num(hhAcid);
        if (!salt || !acid || salt <= 0 || acid <= 0 || !Number.isFinite(pka)) return null;
        const ph = pka + Math.log10(salt / acid);
        return {
          equation: 'pH = pKa + log([Garam / A⁻] / [Asam / HA])',
          primaryLabel: 'Nilai pH Dapar',
          primaryValue: ph,
          primaryUnit: 'pH',
          secondaryText: `Rasio [A⁻]/[HA] = ${formatScientificResult(salt / acid, 'FIX4')}`,
        };
      }
      case 'bsa_crcl': {
        const h = num(ptHeight);
        const w = num(ptWeight);
        const age = num(ptAge);
        const scr = num(ptScr);
        if (h <= 0 || w <= 0 || age <= 0 || scr <= 0) return null;
        const bsa = Math.sqrt((h * w) / 3600);
        let crcl = ((140 - age) * w) / (72 * scr);
        if (ptSex === 'female') crcl *= 0.85;
        return {
          equation: 'BSA = √(TB×BB/3600) | CrCl = [(140−Usia)×BB]/(72×SCr) × (0,85 P)',
          primaryLabel: 'Klirens Kreatinin (CrCl)',
          primaryValue: crcl,
          primaryUnit: 'mL/min',
          secondaryText: `BSA Mosteller = ${formatScientificResult(bsa, 'FIX2')} m²`,
        };
      }
      case 'lod': {
        const wInit = num(lodInit);
        const wFinal = num(lodFinal);
        if (!wInit || wInit <= 0 || !Number.isFinite(wFinal)) return null;
        const diff = wInit - wFinal;
        const pct = (diff / wInit) * 100;
        return {
          equation: '% LOD = ((Bobot Awal − Bobot Akhir) / Bobot Awal) × 100%',
          primaryLabel: 'Susut Pengeringan (% LOD)',
          primaryValue: pct,
          primaryUnit: '%',
          secondaryText: `Susut bobot = ${formatScientificResult(diff, 'FIX4')} g`,
        };
      }
    }
  }, [
    formulaId,
    dilC1,
    dilV1,
    dilV2,
    uvY,
    uvA,
    uvB,
    uvF,
    stabOrder,
    stabK,
    stabC0,
    hhPka,
    hhSalt,
    hhAcid,
    ptHeight,
    ptWeight,
    ptAge,
    ptScr,
    ptSex,
    lodInit,
    lodFinal,
  ]);

  const sciKeyClass =
    'min-h-[36px] sm:min-h-[38px] px-1 py-1.5 rounded-lg font-mono text-[11px] sm:text-xs font-semibold transition-colors bg-[#243242] text-[#fbf0d4] hover:bg-[#35485e] border border-[#6d86a1]/35 active:scale-[0.98] whitespace-nowrap select-none';
  const sciActiveKeyClass =
    'min-h-[36px] sm:min-h-[38px] px-1 py-1.5 rounded-lg font-mono text-[11px] sm:text-xs font-semibold transition-colors bg-[#e6c3cd] text-[#233142] hover:bg-[#f0d3dc] border border-[#e6c3cd] active:scale-[0.98] whitespace-nowrap select-none';
  const numKeyClass =
    'min-h-[42px] sm:min-h-[44px] rounded-lg font-mono text-sm sm:text-base font-semibold transition-colors bg-white text-[#233142] hover:bg-[#fbf0d4] border border-[#6d86a1]/35 active:scale-[0.98] select-none';
  const opKeyClass =
    'min-h-[42px] sm:min-h-[44px] rounded-lg font-mono text-sm sm:text-base font-bold transition-colors bg-[#fbf0d4] text-[#243242] hover:bg-[#f0e3c3] border border-[#6d86a1]/45 active:scale-[0.98] select-none';

  return (
    <div className={`w-full ${compact ? '' : 'max-w-lg mx-auto'} flex flex-col gap-3 text-[#233142]`}>
      {/* Top Mode Switcher */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 bg-[#243242]/10 rounded-lg border border-[#6d86a1]/30">
          <button
            type="button"
            onClick={() => setModeTab('scientific')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              modeTab === 'scientific'
                ? 'bg-[#243242] text-[#fbf0d4]'
                : 'text-[#243242]/80 hover:text-[#243242]'
            }`}
          >
            Scientific
          </button>
          <button
            type="button"
            onClick={() => setModeTab('pharmacy')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              modeTab === 'pharmacy'
                ? 'bg-[#243242] text-[#fbf0d4]'
                : 'text-[#243242]/80 hover:text-[#243242]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Konversi & Rumus
          </button>
        </div>

        {modeTab === 'scientific' && (
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              showHistory
                ? 'bg-[#465e78] text-[#fbf0d4] border-[#465e78]'
                : 'bg-white text-[#243242] border-[#6d86a1]/40 hover:bg-[#fbf0d4]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat ({ctrl.history.length})
          </button>
        )}
      </div>

      {modeTab === 'scientific' ? (
        <>
          {/* LCD Display Panel */}
          <div className="rounded-xl bg-[#182330] border border-[#6d86a1]/50 p-3.5 shadow-inner text-[#fbf0d4]">
            {/* LCD Status Indicators (Clean Unboxed Metadata) */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#e6c3cd]/90 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0 truncate">
                <span className="font-bold text-[#fbf0d4]">{ctrl.angleMode}</span>
                <span aria-hidden="true">·</span>
                <span>{ctrl.displayMode}</span>
                {secondMode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#e6c3cd] font-bold">2nd AKTIF</span>
                  </>
                )}
                {ctrl.memory !== 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#fbf0d4] truncate tabular-nums">
                      M = {formatScientificResult(ctrl.memory, 'NORM')}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyResult}
                  title="Salin hasil perhitungan"
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-sans font-semibold text-[#fbf0d4] transition-colors"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Tersalin' : 'Salin'}
                </button>
                {onInsertResult && ctrl.result !== 'Error' && (
                  <button
                    type="button"
                    onClick={() => onInsertResult(ctrl.result)}
                    title={
                      insertTargetLabel
                        ? `Sisipkan hasil ke kolom: ${insertTargetLabel}`
                        : 'Sisipkan hasil ke kolom jawaban aktif'
                    }
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#e6c3cd] hover:bg-[#f0d3dc] text-[10px] font-sans font-bold text-[#233142] transition-colors whitespace-nowrap"
                  >
                    <ArrowRight className="w-3 h-3" />
                    Sisipkan
                  </button>
                )}
              </div>
            </div>

            {/* Expression Input Line */}
            <div className="mt-2 min-h-[22px] text-right font-mono text-xs sm:text-sm text-[#d9e2ec] overflow-x-auto whitespace-nowrap tabular-nums">
              {ctrl.expression || '0'}
            </div>

            {/* Main Output / Live Preview / Error */}
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <div className="text-[11px] font-mono text-[#e6c3cd]/85 truncate">
                {ctrl.errorMsg ? (
                  <span className="text-rose-300">{ctrl.errorMsg}</span>
                ) : livePreview !== null ? (
                  <span className="text-[#9fb3c8] tabular-nums">= {livePreview}</span>
                ) : (
                  <span className="text-[#9fb3c8]/70 tabular-nums">
                    Ans = {formatScientificResult(ctrl.lastAnswer, 'NORM')}
                  </span>
                )}
              </div>
              <div className="text-right font-mono text-2xl sm:text-3xl font-bold text-[#fbf0d4] tabular-nums truncate">
                {ctrl.result}
              </div>
            </div>
          </div>

          {/* Collapsible Calculation History Drawer */}
          {showHistory && (
            <div className="rounded-xl border border-[#6d86a1]/40 bg-white p-3 max-h-44 overflow-y-auto space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#243242]">Riwayat Perhitungan</span>
                {ctrl.history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => ctrl.setHistory([])}
                    className="flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:underline"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                )}
              </div>
              {ctrl.history.length === 0 ? (
                <p className="text-xs text-[#465e78] py-2 text-center">
                  Belum ada riwayat. Tekan = untuk menyimpan perhitungan.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {ctrl.history.map((item) => (
                    <div
                      key={item.id}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          ctrl.setExpression(item.expression);
                          ctrl.setJustEvaluated(false);
                          ctrl.setErrorMsg(null);
                        }}
                        className="text-left text-[#465e78] hover:text-[#243242] truncate flex-1"
                        title="Klik untuk muat ulang ekspresi"
                      >
                        {item.expression}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          appendToken(item.result, false);
                        }}
                        className="font-bold text-[#243242] hover:text-[#465e78] shrink-0 pl-2"
                        title="Klik untuk sisipkan hasil ke ekspresi"
                      >
                        = {item.result}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Memory & Format Control Strip */}
          <div className="grid grid-cols-6 gap-1.5">
            <button
              type="button"
              onClick={() => handleMemoryOp('MC')}
              className="py-1.5 rounded-md font-mono text-[11px] font-semibold bg-[#fbf0d4] hover:bg-[#f0e3c3] text-[#243242] border border-[#6d86a1]/30"
              title="Memory Clear"
            >
              MC
            </button>
            <button
              type="button"
              onClick={() => handleMemoryOp('MR')}
              className="py-1.5 rounded-md font-mono text-[11px] font-semibold bg-[#fbf0d4] hover:bg-[#f0e3c3] text-[#243242] border border-[#6d86a1]/30"
              title="Memory Recall"
            >
              MR
            </button>
            <button
              type="button"
              onClick={() => handleMemoryOp('M+')}
              className="py-1.5 rounded-md font-mono text-[11px] font-semibold bg-[#fbf0d4] hover:bg-[#f0e3c3] text-[#243242] border border-[#6d86a1]/30"
              title="Tambah ke Memori"
            >
              M+
            </button>
            <button
              type="button"
              onClick={() => handleMemoryOp('M-')}
              className="py-1.5 rounded-md font-mono text-[11px] font-semibold bg-[#fbf0d4] hover:bg-[#f0e3c3] text-[#243242] border border-[#6d86a1]/30"
              title="Kurangi dari Memori"
            >
              M-
            </button>
            <button
              type="button"
              onClick={() => ctrl.setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
              className="py-1.5 rounded-md font-mono text-[11px] font-bold bg-[#465e78] hover:bg-[#354b62] text-[#fbf0d4]"
              title="Ubah satuan sudut Derajat / Radian"
            >
              {ctrl.angleMode}
            </button>
            <button
              type="button"
              onClick={cycleDisplayMode}
              className="py-1.5 rounded-md font-mono text-[11px] font-bold bg-[#465e78] hover:bg-[#354b62] text-[#e6c3cd]"
              title="Format angka: NORM / FIX2 / FIX4 / SCI"
            >
              {ctrl.displayMode}
            </button>
          </div>

          {/* Scientific Functions Matrix (5 columns × 4 rows) */}
          <div className="grid grid-cols-5 gap-1.5">
            {/* Row 1: Shift + Trig */}
            <button
              type="button"
              onClick={() => setSecondMode((s) => !s)}
              className={secondMode ? sciActiveKeyClass : sciKeyClass}
              title="Aktifkan fungsi sekunder (invers & kubik)"
            >
              2nd
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? 'sin⁻¹(' : 'sin(', false);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
            >
              {secondMode ? 'sin⁻¹' : 'sin'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? 'cos⁻¹(' : 'cos(', false);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
            >
              {secondMode ? 'cos⁻¹' : 'cos'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? 'tan⁻¹(' : 'tan(', false);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
            >
              {secondMode ? 'tan⁻¹' : 'tan'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? '10^(' : 'log(', false);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
              title={secondMode ? 'Antilog 10^x' : 'Logaritma basis 10 (pH / Absorbansi)'}
            >
              {secondMode ? '10ˣ' : 'log'}
            </button>

            {/* Row 2: Powers, Roots, Ln */}
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? '^3' : '^2', true);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
            >
              {secondMode ? 'x³' : 'x²'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? '^(1/' : '^', true);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
              title={secondMode ? 'Akar pangkat y' : 'Pangkat x^y'}
            >
              {secondMode ? 'ʸ√x' : 'xʸ'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? '∛(' : '√(', false);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
            >
              {secondMode ? '∛x' : '√x'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? '!' : '^-1', true);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
              title={secondMode ? 'Faktorial n!' : 'Kebalikan 1/x'}
            >
              {secondMode ? 'n!' : '1/x'}
            </button>
            <button
              type="button"
              onClick={() => {
                appendToken(secondMode ? 'e^(' : 'ln(', false);
                if (secondMode) setSecondMode(false);
              }}
              className={sciKeyClass}
              title={secondMode ? 'Eksponensial e^x' : 'Logaritma natural (Kinetika Orde 1)'}
            >
              {secondMode ? 'eˣ' : 'ln'}
            </button>

            {/* Row 3: Grouping, Constants, Scientific Notation */}
            <button type="button" onClick={() => appendToken('(', false)} className={sciKeyClass}>
              (
            </button>
            <button type="button" onClick={() => appendToken(')', true)} className={sciKeyClass}>
              )
            </button>
            <button type="button" onClick={() => appendToken('π', false)} className={sciKeyClass}>
              π
            </button>
            <button type="button" onClick={() => appendToken('e', false)} className={sciKeyClass}>
              e
            </button>
            <button
              type="button"
              onClick={() => appendToken('×10^(', true)}
              className={sciKeyClass}
              title="Notasi ilmiah ×10^x"
            >
              ×10ˣ
            </button>

            {/* Row 4: Abs, Percent, Sign, Ans, Reset */}
            <button type="button" onClick={() => appendToken('abs(', false)} className={sciKeyClass}>
              |x|
            </button>
            <button
              type="button"
              onClick={() => appendToken('%', true)}
              className={sciKeyClass}
              title="Persen (dibagi 100)"
            >
              %
            </button>
            <button
              type="button"
              onClick={handleToggleSign}
              className={sciKeyClass}
              title="Ubah tanda positif/negatif"
            >
              ±
            </button>
            <button
              type="button"
              onClick={() => appendToken('Ans', false)}
              className={sciKeyClass}
              title="Sisipkan jawaban sebelumnya"
            >
              Ans
            </button>
            <button
              type="button"
              onClick={() => {
                handleClearAll();
                setSecondMode(false);
              }}
              className="min-h-[36px] sm:min-h-[38px] px-1 py-1.5 rounded-lg font-mono text-[11px] sm:text-xs font-bold transition-colors bg-[#e6c3cd] text-[#233142] hover:bg-[#f0d3dc] border border-[#e6c3cd] active:scale-[0.98]"
              title="Bersihkan layar (AC)"
            >
              AC
            </button>
          </div>

          {/* Primary Numeric & Arithmetic Keypad (4 columns × 4 rows + bottom bar) */}
          <div className="grid grid-cols-4 gap-2">
            <button type="button" onClick={() => appendToken('7', false)} className={numKeyClass}>
              7
            </button>
            <button type="button" onClick={() => appendToken('8', false)} className={numKeyClass}>
              8
            </button>
            <button type="button" onClick={() => appendToken('9', false)} className={numKeyClass}>
              9
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="min-h-[42px] sm:min-h-[44px] rounded-lg flex items-center justify-center font-mono text-sm font-bold transition-colors bg-[#e6c3cd]/65 text-[#233142] hover:bg-[#e6c3cd] border border-[#6d86a1]/35 active:scale-[0.98]"
              title="Hapus satu karakter (Backspace)"
              aria-label="Hapus karakter terakhir"
            >
              <Delete className="w-4 h-4" />
            </button>

            <button type="button" onClick={() => appendToken('4', false)} className={numKeyClass}>
              4
            </button>
            <button type="button" onClick={() => appendToken('5', false)} className={numKeyClass}>
              5
            </button>
            <button type="button" onClick={() => appendToken('6', false)} className={numKeyClass}>
              6
            </button>
            <button type="button" onClick={() => appendToken('÷', true)} className={opKeyClass}>
              ÷
            </button>

            <button type="button" onClick={() => appendToken('1', false)} className={numKeyClass}>
              1
            </button>
            <button type="button" onClick={() => appendToken('2', false)} className={numKeyClass}>
              2
            </button>
            <button type="button" onClick={() => appendToken('3', false)} className={numKeyClass}>
              3
            </button>
            <button type="button" onClick={() => appendToken('×', true)} className={opKeyClass}>
              ×
            </button>

            <button type="button" onClick={() => appendToken('0', false)} className={numKeyClass}>
              0
            </button>
            <button type="button" onClick={() => appendToken('.', false)} className={numKeyClass}>
              .
            </button>
            <button type="button" onClick={() => appendToken('−', true)} className={opKeyClass}>
              −
            </button>
            <button type="button" onClick={() => appendToken('+', true)} className={opKeyClass}>
              +
            </button>

            <button
              type="button"
              onClick={handleEvaluate}
              className="col-span-4 min-h-[44px] rounded-lg font-mono text-base font-bold transition-colors bg-[#465e78] text-[#fbf0d4] hover:bg-[#354b62] active:scale-[0.99] shadow-sm"
            >
              = Hitung Hasil
            </button>
          </div>
        </>
      ) : (
        /* Pharmacy OSCE Quick Converter & Scientific Formulas */
        <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-0.5">
          {/* Section 1: Konversi Satuan Farmasi */}
          <div className="rounded-xl border border-[#6d86a1]/40 bg-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#243242]">Konversi Satuan Farmasi</h3>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'mass', label: 'Massa' },
                    { id: 'volume', label: 'Vol' },
                    { id: 'conc', label: 'Kadar' },
                    { id: 'temp', label: 'Suhu' },
                  ] as Array<{ id: UnitCategory; label: string }>
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectUnitCat(cat.id)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                      unitCat === cat.id
                        ? 'bg-[#243242] text-[#fbf0d4]'
                        : 'bg-[#fbf0d4] text-[#243242] hover:bg-[#e6c3cd]/45'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center">
              <input
                type="text"
                inputMode="decimal"
                value={unitInput}
                onChange={(e) => setUnitInput(e.target.value)}
                placeholder="Nilai"
                className="col-span-4 px-2.5 py-2 rounded-lg border border-[#6d86a1]/45 text-xs font-mono tabular-nums bg-[#fdf7e9] text-[#233142]"
              />
              <select
                value={unitFrom}
                onChange={(e) => setUnitFrom(e.target.value)}
                className="col-span-3 px-2 py-2 rounded-lg border border-[#6d86a1]/45 text-xs bg-white text-[#233142]"
              >
                {unitOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
              <div className="col-span-1 text-center text-xs font-bold text-[#465e78]">→</div>
              <select
                value={unitTo}
                onChange={(e) => setUnitTo(e.target.value)}
                className="col-span-4 px-2 py-2 rounded-lg border border-[#6d86a1]/45 text-xs bg-white text-[#233142]"
              >
                {unitOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            {convertedUnitValue !== null && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#243242] text-[#fbf0d4]">
                <span className="font-mono text-sm font-bold tabular-nums truncate">
                  = {formatScientificResult(convertedUnitValue, 'NORM')}{' '}
                  {unitOptions.find((u) => u.id === unitTo)?.label}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => sendValueToScientific(convertedUnitValue)}
                    className="px-2 py-1 rounded bg-[#e6c3cd] text-[#233142] text-[11px] font-bold hover:bg-[#f0d3dc]"
                  >
                    Ke Layar
                  </button>
                  {onInsertResult && (
                    <button
                      type="button"
                      onClick={() => onInsertResult(formatScientificResult(convertedUnitValue, 'NORM'))}
                      className="px-2 py-1 rounded bg-[#465e78] text-[#fbf0d4] text-[11px] font-semibold hover:bg-[#58728e]"
                    >
                      Sisipkan
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Rumus Cepat OSCE Farmasi */}
          <div className="rounded-xl border border-[#6d86a1]/40 bg-white p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#243242]">Rumus Cepat OSCE</h3>
              <button
                type="button"
                onClick={() => setFormulaId(formulaId)}
                className="text-[11px] text-[#465e78] flex items-center gap-1"
                title="Pilih rumus sesuai kebutuhan station"
              >
                <RotateCcw className="w-3 h-3" />
                Semua Station
              </button>
            </div>

            <select
              value={formulaId}
              onChange={(e) => setFormulaId(e.target.value as PharmacyFormulaId)}
              className="w-full px-3 py-2 rounded-lg border border-[#6d86a1]/45 text-xs font-semibold bg-[#fdf7e9] text-[#233142]"
            >
              <option value="uv_curve">Kurva Kalibrasi UV-Vis (y = bx + a &amp; Pengenceran)</option>
              <option value="dilution">Pengenceran Bertingkat (C₁V₁ = C₂V₂ &amp; Faktor F)</option>
              <option value="stability">Kinetika Stabilitas Orde 0 &amp; Orde 1 (t₉₀ &amp; t₁/₂)</option>
              <option value="ph_buffer">pH Dapar Henderson-Hasselbalch</option>
              <option value="bsa_crcl">BSA Mosteller &amp; CrCl Cockcroft-Gault</option>
              <option value="lod">Susut Pengeringan (% LOD)</option>
            </select>

            {formulaId === 'uv_curve' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-[#465e78]">
                  Absorbansi (y)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={uvY}
                    onChange={(e) => setUvY(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  Intersep (a)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={uvA}
                    onChange={(e) => setUvA(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  Slope (b)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={uvB}
                    onChange={(e) => setUvB(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  Faktor Pengenceran (F)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={uvF}
                    onChange={(e) => setUvF(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
              </div>
            )}

            {formulaId === 'dilution' && (
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-[#465e78]">
                  C₁ Awal
                  <input
                    type="text"
                    inputMode="decimal"
                    value={dilC1}
                    onChange={(e) => setDilC1(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  V₁ Dipipet
                  <input
                    type="text"
                    inputMode="decimal"
                    value={dilV1}
                    onChange={(e) => setDilV1(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  V₂ Akhir
                  <input
                    type="text"
                    inputMode="decimal"
                    value={dilV2}
                    onChange={(e) => setDilV2(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
              </div>
            )}

            {formulaId === 'stability' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStabOrder('1')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-semibold ${
                      stabOrder === '1' ? 'bg-[#243242] text-[#fbf0d4]' : 'bg-[#fbf0d4] text-[#243242]'
                    }`}
                  >
                    Orde 1 (t₉₀ = 0,105/k)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStabOrder('0')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-semibold ${
                      stabOrder === '0' ? 'bg-[#243242] text-[#fbf0d4]' : 'bg-[#fbf0d4] text-[#243242]'
                    }`}
                  >
                    Orde 0 (t₉₀ = 0,1·C₀/k)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-[#465e78]">
                    Konstanta Laju (k)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={stabK}
                      onChange={(e) => setStabK(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                    />
                  </label>
                  <label className="text-[11px] text-[#465e78]">
                    Kadar Awal C₀ {stabOrder === '1' ? '(opsional)' : ''}
                    <input
                      type="text"
                      inputMode="decimal"
                      value={stabC0}
                      onChange={(e) => setStabC0(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                    />
                  </label>
                </div>
              </div>
            )}

            {formulaId === 'ph_buffer' && (
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-[#465e78]">
                  pKa
                  <input
                    type="text"
                    inputMode="decimal"
                    value={hhPka}
                    onChange={(e) => setHhPka(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  [Garam / A⁻]
                  <input
                    type="text"
                    inputMode="decimal"
                    value={hhSalt}
                    onChange={(e) => setHhSalt(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  [Asam / HA]
                  <input
                    type="text"
                    inputMode="decimal"
                    value={hhAcid}
                    onChange={(e) => setHhAcid(e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
              </div>
            )}

            {formulaId === 'bsa_crcl' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-[#465e78]">
                    Tinggi Badan (cm)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ptHeight}
                      onChange={(e) => setPtHeight(e.target.value)}
                      className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                    />
                  </label>
                  <label className="text-[11px] text-[#465e78]">
                    Berat Badan (kg)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ptWeight}
                      onChange={(e) => setPtWeight(e.target.value)}
                      className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                    />
                  </label>
                  <label className="text-[11px] text-[#465e78]">
                    Usia (tahun)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ptAge}
                      onChange={(e) => setPtAge(e.target.value)}
                      className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                    />
                  </label>
                  <label className="text-[11px] text-[#465e78]">
                    SCr (mg/dL)
                    <input
                      type="text"
                      inputMode="decimal"
                      value={ptScr}
                      onChange={(e) => setPtScr(e.target.value)}
                      className="mt-1 w-full px-2 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPtSex('male')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-semibold ${
                      ptSex === 'male' ? 'bg-[#243242] text-[#fbf0d4]' : 'bg-[#fbf0d4] text-[#243242]'
                    }`}
                  >
                    Pria (×1,0)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPtSex('female')}
                    className={`flex-1 py-1.5 rounded-md text-xs font-semibold ${
                      ptSex === 'female' ? 'bg-[#243242] text-[#fbf0d4]' : 'bg-[#fbf0d4] text-[#243242]'
                    }`}
                  >
                    Wanita (×0,85)
                  </button>
                </div>
              </div>
            )}

            {formulaId === 'lod' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-[#465e78]">
                  Bobot Sampel Awal (g)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={lodInit}
                    onChange={(e) => setLodInit(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
                <label className="text-[11px] text-[#465e78]">
                  Bobot Sampel Akhir (g)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={lodFinal}
                    onChange={(e) => setLodFinal(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md border border-[#6d86a1]/40 font-mono text-xs text-[#233142]"
                  />
                </label>
              </div>
            )}

            {formulaOutput && (
              <div className="rounded-lg bg-[#182330] p-3 text-[#fbf0d4] space-y-1.5">
                <div className="text-[10px] font-mono text-[#e6c3cd]">{formulaOutput.equation}</div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[#d9e2ec]">{formulaOutput.primaryLabel}</span>
                  <span className="font-mono text-lg font-bold tabular-nums text-[#fbf0d4]">
                    {formatScientificResult(formulaOutput.primaryValue, 'FIX4')}{' '}
                    <span className="text-xs font-normal text-[#e6c3cd]">{formulaOutput.primaryUnit}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <span className="text-[11px] font-mono text-[#9fb3c8] tabular-nums">
                    {formulaOutput.secondaryText}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => sendValueToScientific(formulaOutput.primaryValue)}
                      className="px-2 py-1 rounded bg-[#e6c3cd] text-[#233142] text-[11px] font-bold hover:bg-[#f0d3dc]"
                    >
                      Ke Layar
                    </button>
                    {onInsertResult && (
                      <button
                        type="button"
                        onClick={() =>
                          onInsertResult(formatScientificResult(formulaOutput.primaryValue, 'NORM'))
                        }
                        className="px-2 py-1 rounded bg-[#465e78] text-[#fbf0d4] text-[11px] font-semibold hover:bg-[#58728e]"
                      >
                        Sisipkan
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
