import React, { useMemo, useState } from 'react';
import { BookOpen, Calculator, Search, X } from 'lucide-react';
import { REFERENCE_BOOKS } from '../data/bankData';
import { StationConfig } from '../types/osce';
import { ScientificCalculator, ScientificCalculatorController } from './ScientificCalculator';

interface ReferenceModalProps {
  station: StationConfig;
  initialTab?: 'books' | 'calculator';
  calculatorController?: ScientificCalculatorController;
  onOpenBook: (bookId: string) => void;
  onClose: () => void;
}

export const ReferenceModal: React.FC<ReferenceModalProps> = ({
  station,
  initialTab = 'books',
  calculatorController,
  onOpenBook,
  onClose,
}) => {
  const [tab, setTab] = useState<'books' | 'calculator'>(initialTab);
  const [selectedBookId, setSelectedBookId] = useState<string>(
    station.allowedReferences[0] || REFERENCE_BOOKS[0].id,
  );
  const [query, setQuery] = useState('');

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2836]/80 p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[88vh] sim-console rounded-md flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-3.5 bg-[#233142] text-[#fbf0d4] border-b-4 border-[#e6c3cd] shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#e6c3cd]">
              TEMAN FARMASI · PUSTAKA DIGITAL &amp; KALKULATOR OSCE
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#fbf0d4] truncate mt-0.5">
              Referensi Digital &amp; Kalkulator Scientific
            </h2>
            <p className="text-xs text-[#d6e0ea] mt-0.5 font-mono truncate">
              Lampiran D · {allowedBooks.map((b) => b.shortName).join(' · ')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('books')}
              className={`sim-btn px-3 py-1.5 text-xs whitespace-nowrap ${
                tab === 'books' ? 'sim-btn-blush' : ''
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Buku Referensi
            </button>
            <button
              type="button"
              onClick={() => setTab('calculator')}
              className={`sim-btn px-3 py-1.5 text-xs whitespace-nowrap ${
                tab === 'calculator' ? 'sim-btn-blush' : ''
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              Kalkulator Scientific
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel referensi"
              className="sim-btn px-2.5 py-1.5 text-xs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {tab === 'books' ? (
          <div className="flex flex-1 min-h-0 flex-col md:flex-row">
            {/* Book list sidebar */}
            <div className="w-full md:w-64 min-h-0 border-b md:border-b-0 md:border-r border-[#6d86a1]/35 bg-[#fbf0d4] p-4 overflow-y-auto overscroll-contain shrink-0">
              <div className="text-xs font-medium text-[#465e78] mb-2">Pustaka Diizinkan di Station Ini</div>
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
                          ? 'bg-[#465e78] text-[#fbf0d4] font-semibold'
                          : 'bg-[#fdf7e9] border border-[#6d86a1]/35 text-[#233142] hover:border-[#465e78]'
                      }`}
                    >
                      <div className="leading-snug">{book.shortName}</div>
                      <div className={`text-[11px] mt-0.5 ${active ? 'text-[#e6c3cd]' : 'text-[#465e78]'}`}>
                        {book.category}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search + Entries */}
            <div className="flex-1 flex flex-col min-h-0 p-6 overflow-y-auto overscroll-contain">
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
                        <div className="mt-3 px-3 py-2 rounded-md bg-[#243242] text-[#e6c3cd] font-mono text-xs tabular-nums">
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
          /* Built-in Scientific Pharmacy Calculator */
          <div className="p-4 sm:p-6 flex flex-col items-center justify-start flex-1 overflow-y-auto bg-[#fbf0d4]/55">
            <div className="w-full max-w-lg bg-[#fdf7e9] rounded-xl border border-[#6d86a1]/45 p-4 sm:p-5 shadow-sm">
              <ScientificCalculator controller={calculatorController} enableKeyboard={true} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
