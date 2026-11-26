import React, { useMemo, useState } from 'react';
import { BookOpen, Calculator, Search, X } from 'lucide-react';
import { REFERENCE_BOOKS } from '../data/bankData';
import { StationConfig } from '../types/osce';

interface ReferenceModalProps {
  station: StationConfig;
  initialTab?: 'books' | 'calculator';
  onOpenBook: (bookId: string) => void;
  onClose: () => void;
}

export const ReferenceModal: React.FC<ReferenceModalProps> = ({
  station,
  initialTab = 'books',
  onOpenBook,
  onClose,
}) => {
  const [tab, setTab] = useState<'books' | 'calculator'>(initialTab);
  const [selectedBookId, setSelectedBookId] = useState<string>(
    station.allowedReferences[0] || REFERENCE_BOOKS[0].id,
  );
  const [query, setQuery] = useState('');

  // Working Pharmacy Calculator state
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState<string>('0');

  const allowedBooks = useMemo(() => {
    const allowed = REFERENCE_BOOKS.filter((b) => station.allowedReferences.includes(b.id));
    return allowed.length > 0 ? allowed : REFERENCE_BOOKS;
  }, [station.allowedReferences]);

  const activeBook = useMemo(
    () => allowedBooks.find((b) => b.id === selectedBookId) || allowedBooks[0],
    [allowedBooks, selectedBookId],
  );

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeBook.entries;
    // Search across all allowed books when typing a query
    return allowedBooks.flatMap((book) =>
      book.entries
        .filter(
          (e) =>
            e.topic.toLowerCase().includes(q) ||
            e.content.toLowerCase().includes(q) ||
            e.keywords.some((k) => k.toLowerCase().includes(q)),
        )
        .map((e) => ({ ...e, bookName: book.shortName })),
    );
  }, [activeBook, allowedBooks, query]);

  const handleSelectBook = (id: string) => {
    setSelectedBookId(id);
    onOpenBook(id);
  };

  const evalCalc = (expression: string) => {
    try {
      const sanitized = expression.replace(/[^0-9+\-*/().%\s]/g, '');
      if (!sanitized.trim()) {
        setCalcResult('0');
        return;
      }
      // Safe mathematical evaluation
      const fn = new Function(`"use strict"; return (${sanitized});`);
      const val = fn();
      if (typeof val === 'number' && Number.isFinite(val)) {
        setCalcResult(Number(val.toFixed(4)).toString());
      } else {
        setCalcResult('Error');
      }
    } catch {
      setCalcResult('Error');
    }
  };

  const pressKey = (k: string) => {
    if (k === 'C') {
      setCalcExpr('');
      setCalcResult('0');
    } else if (k === 'DEL') {
      setCalcExpr((prev) => prev.slice(0, -1));
    } else if (k === '=') {
      evalCalc(calcExpr);
    } else {
      setCalcExpr((prev) => prev + k);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Referensi Digital & Kalkulator Farmasi</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lampiran D · {allowedBooks.map((b) => b.shortName).join(' · ')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                onClick={() => setTab('books')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'books' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Buku Referensi
              </button>
              <button
                onClick={() => setTab('calculator')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === 'calculator' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                Kalkulator
              </button>
            </div>
            <button
              onClick={onClose}
              aria-label="Tutup panel referensi"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {tab === 'books' ? (
          <div className="flex flex-1 min-h-0 flex-col md:flex-row">
            {/* Book list sidebar */}
            <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 p-4 overflow-y-auto shrink-0">
              <div className="text-xs font-medium text-slate-500 mb-2">Pustaka Diizinkan di Station Ini</div>
              <div className="space-y-1.5">
                {allowedBooks.map((book) => {
                  const active = book.id === activeBook.id && !query.trim();
                  return (
                    <button
                      key={book.id}
                      onClick={() => {
                        setQuery('');
                        handleSelectBook(book.id);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                        active
                          ? 'bg-teal-700 text-white font-medium'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-teal-400'
                      }`}
                    >
                      <div className="leading-snug">{book.shortName}</div>
                      <div className={`text-[11px] mt-0.5 ${active ? 'text-teal-100' : 'text-slate-400'}`}>
                        {book.category}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search + Entries */}
            <div className="flex-1 flex flex-col min-h-0 p-6 overflow-y-auto">
              <div className="relative mb-5">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari obat, rumus, interaksi, LOD, ROP, Naranjo, atau regulasi..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div className="mb-4">
                <h3 className="text-base font-semibold text-slate-900">
                  {query.trim() ? `Hasil Pencarian untuk "${query}"` : activeBook.fullName}
                </h3>
              </div>

              <div className="space-y-4">
                {filteredEntries.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    Tidak ada entri yang cocok dengan kata kunci tersebut. Coba kata kunci lain (misal: disolusi, nifedipin, hamil, limbah).
                  </p>
                ) : (
                  filteredEntries.map((entry, idx) => (
                    <div key={idx} className="p-4 rounded-lg border border-slate-200 bg-slate-50/60">
                      <div className="text-sm font-semibold text-slate-900">{entry.topic}</div>
                      <p className="text-sm text-slate-700 mt-2 leading-relaxed">{entry.content}</p>
                      {entry.formulaOrRule && (
                        <div className="mt-3 px-3 py-2 rounded-md bg-slate-900 text-teal-300 font-mono text-xs tabular-nums">
                          {entry.formulaOrRule}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Built-in Pharmacy Calculator */
          <div className="p-6 flex flex-col items-center justify-center flex-1 bg-slate-50">
            <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="bg-slate-900 rounded-lg p-4 text-right mb-4">
                <div className="text-xs font-mono text-slate-400 h-5 overflow-x-auto whitespace-nowrap">
                  {calcExpr || '0'}
                </div>
                <div className="text-2xl font-mono font-semibold text-teal-300 tabular-nums mt-1 truncate">
                  {calcResult}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {['C', '(', ')', 'DEL', '7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '=', '+'].map(
                  (btn) => (
                    <button
                      key={btn}
                      onClick={() => pressKey(btn)}
                      className={`py-3 rounded-lg font-mono text-sm font-semibold transition-colors ${
                        btn === '='
                          ? 'bg-teal-700 text-white hover:bg-teal-800'
                          : btn === 'C' || btn === 'DEL'
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                            : ['/', '*', '-', '+', '(', ')'].includes(btn)
                              ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                              : 'bg-white border border-slate-200 text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {btn}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
