import {
  CompetencyKey,
  StationConfig,
  StationResultSummary,
  StationRuntimeState,
} from '../types/osce';

const ALL_COMPETENCIES: CompetencyKey[] = [
  'pengumpulan_data',
  'penetapan_masalah',
  'penyelesaian_masalah',
  'pencatatan_pelaporan',
  'komunikasi_efektif',
  'sikap_profesional',
];

const ID_STOPWORDS = new Set([
  'dan', 'atau', 'yang', 'pada', 'untuk', 'dengan', 'dari', 'saat', 'oleh', 'bila', 'jika',
  'tidak', 'ada', 'karena', 'agar', 'serta', 'secara', 'dapat', 'bisa', 'dalam', 'ke', 'di',
  'sebagai', 'seperti', 'lebih', 'hanya', 'tetap', 'harus', 'wajib', 'perlu', 'masih', 'sudah',
  'belum', 'obat', 'pasien', 'sediaan', 'terhadap', 'melalui', 'sesuai', 'lain', 'lainnya',
]);

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s.,/%+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeWasteInput(raw: string): string {
  const low = normalizeText(raw);
  if (!low) return '';
  if (low === 'safety_box' || low.includes('safety') || low.includes('tajam') || low.includes('jarum') || low.includes('spuit')) {
    return 'safety_box';
  }
  if (low === 'ungu' || low.includes('ungu') || low.includes('sitotoksik') || low.includes('kemoterapi') || low.includes('kemo')) {
    return 'ungu';
  }
  if (low === 'cokelat' || low.includes('cokelat') || low.includes('coklat') || low.includes('farmasi') || low.includes('kimia') || low.includes('kedaluwarsa') || low.includes('ed')) {
    return 'cokelat';
  }
  if (low === 'kuning' || low.includes('kuning') || low.includes('infeksius') || low.includes('patologi') || low.includes('darah')) {
    return 'kuning';
  }
  if (low === 'merah' || low.includes('merah') || low.includes('radioaktif')) {
    return 'merah';
  }
  if (low === 'hitam' || low.includes('hitam') || low.includes('domestik') || low.includes('non-medis') || low.includes('non medis') || low.includes('umum')) {
    return 'hitam';
  }
  return low;
}

export function evaluateTypedWorksheetText(
  rawAnswer: string,
  correctValues: string[],
  options?: Array<{ value: string; label: string }>,
): boolean {
  const norm = normalizeText(rawAnswer);
  if (!norm || norm.length < 2) return false;

  // 1. Direct match or substring match against correctValues (supporting underscore-separated codes like "30_75" or "tremor_palpitasi")
  for (const cv of correctValues) {
    const cvLow = normalizeText(cv.replace(/_/g, ' '));
    const cvRaw = cv.toLowerCase();
    if (norm === cvRaw || norm === cvLow || (cvLow.length >= 3 && norm.includes(cvLow))) {
      return true;
    }
    const parts = cvLow.split(' ').filter((p) => p.length >= 2 && !ID_STOPWORDS.has(p));
    if (parts.length >= 2 && parts.every((p) => norm.includes(p))) {
      return true;
    }
    if (parts.length === 1 && parts[0].length >= 4 && norm.includes(parts[0])) {
      return true;
    }
  }

  // 2. Semantic keyword matching against the target option's descriptive label (for converted select -> typed fields)
  if (options && options.length > 0) {
    const targetOptions = options.filter((o) =>
      correctValues.some((cv) => cv.toLowerCase() === o.value.toLowerCase()),
    );
    const distractorOptions = options.filter((o) =>
      !correctValues.some((cv) => cv.toLowerCase() === o.value.toLowerCase()),
    );

    const distractorTokens = new Set<string>();
    distractorOptions.forEach((opt) => {
      normalizeText(opt.label)
        .split(' ')
        .filter((t) => t.length >= 4 && !ID_STOPWORDS.has(t))
        .forEach((t) => distractorTokens.add(t));
    });

    for (const opt of targetOptions) {
      const labelNorm = normalizeText(opt.label);
      if (norm === labelNorm || norm.includes(labelNorm)) return true;

      const labelTokens = labelNorm
        .split(' ')
        .map((t) => t.replace(/[.,()/%]/g, ''))
        .filter((t) => (t.length >= 3 || /^\d+$/.test(t)) && !ID_STOPWORDS.has(t));

      const uniqueLabelTokens = Array.from(new Set(labelTokens));
      const matchedTokens = uniqueLabelTokens.filter((t) => norm.includes(t));
      const distinctiveMatched = matchedTokens.filter((t) => !distractorTokens.has(t) || /^\d+$/.test(t));

      if (distinctiveMatched.length >= 2) return true;
      if (distinctiveMatched.length === 1 && distinctiveMatched[0].length >= 6) return true;
      if (uniqueLabelTokens.length <= 3 && matchedTokens.length >= Math.max(1, uniqueLabelTokens.length - 1)) {
        return true;
      }
      // Common clinical abbreviations/synonyms for pharmacy OSCE
      if (opt.value === 'saba' && (norm.includes('saba') || norm.includes('reliever') || norm.includes('pereda') || norm.includes('bronkodilator') || norm.includes('agonis beta'))) {
        return true;
      }
      if (opt.value === 'tremor_palpitasi' && (norm.includes('tremor') || norm.includes('gemetar') || norm.includes('palpitasi') || norm.includes('berdebar') || norm.includes('takikardia'))) {
        return true;
      }
    }
  }

  return false;
}

export function createInitialRuntime(stationId: string): StationRuntimeState {
  return {
    stationId,
    washedHands: false,
    apdEquipped: [],
    apdCorrectOrder: true,
    openedReferences: [],
    inspectedObjectIds: [],
    unlockedClueIds: [],
    transcript: [],
    worksheetAnswers: {},
    stage1AccApproved: false,
    quarantineSelections: {},
    wasteSelections: {},
    selectedDrugIds: [],
    demonstratedDevice: false,
    reconstitutionVolumeMl: 0,
    submitted: false,
    triggers: [],
  };
}

export function evaluateStationResult(
  station: StationConfig,
  runtime: StationRuntimeState,
): StationResultSummary {
  if (station.isRestStation) {
    return {
      stationId: station.id,
      stationNumber: station.stationNumber,
      title: station.title,
      templateId: station.templateId,
      isRestStation: true,
      scorePercent: 100,
      competencyScores: {
        pengumpulan_data: 100,
        penetapan_masalah: 100,
        penyelesaian_masalah: 100,
        pencatatan_pelaporan: 100,
        komunikasi_efektif: 100,
        sikap_profesional: 100,
      },
      earnedXp: 25,
      highlights: ['Mengikuti prosedur istirahat Station 5 sesuai Blueprint UKAI OSCE.'],
      missedItems: [],
      pembahasan: station.pembahasan,
      feedback: station.examinerFeedbackGood,
    };
  }

  const earned: Record<CompetencyKey, number> = {
    pengumpulan_data: 0,
    penetapan_masalah: 0,
    penyelesaian_masalah: 0,
    pencatatan_pelaporan: 0,
    komunikasi_efektif: 0,
    sikap_profesional: 0,
  };
  const possible: Record<CompetencyKey, number> = {
    pengumpulan_data: 0,
    penetapan_masalah: 0,
    penyelesaian_masalah: 0,
    pencatatan_pelaporan: 0,
    komunikasi_efektif: 0,
    sikap_profesional: 0,
  };

  const highlights: string[] = [];
  const missedItems: string[] = [];

  // 1. Sikap & Perilaku Profesional (Cuci tangan + APD)
  possible.sikap_profesional += 15;
  if (runtime.washedHands) {
    earned.sikap_profesional += 15;
    highlights.push('Melakukan cuci tangan 6 langkah / hand sanitizer.');
  } else {
    missedItems.push('Belum melakukan cuci tangan / hand sanitizer di wastafel.');
  }

  if (station.requiresSterileApd || station.templateId === 5 || station.templateId === 8) {
    possible.sikap_profesional += 20;
    if (runtime.apdEquipped.length >= (station.requiresSterileApd ? 5 : 2) && runtime.apdCorrectOrder) {
      earned.sikap_profesional += 20;
      highlights.push(
        station.requiresSterileApd
          ? 'Mengenakan 5 APD steril secara berurutan sesuai CPOB.'
          : 'Mengenakan APD sesuai ruangan.',
      );
    } else if (runtime.apdEquipped.length > 0) {
      earned.sikap_profesional += 10;
      missedItems.push('Kelengkapan atau urutan pemakaian APD belum optimal.');
    } else {
      missedItems.push('Belum mengenakan APD dari rak APD.');
    }
  }

  // 2. Pengumpulan Data (Buka Referensi & Inspeksi Objek 3D)
  if (station.allowedReferences.length > 0) {
    possible.pengumpulan_data += 15;
    if (runtime.openedReferences.length > 0) {
      earned.pengumpulan_data += 15;
      highlights.push('Membuka pustaka referensi digital (Lampiran D) untuk verifikasi.');
    } else {
      missedItems.push('Tidak membuka buku referensi digital yang tersedia di ruangan.');
    }
  }

  // 3. Komunikasi Efektif & Clue Tersembunyi (Interactive Mic Stations)
  if (station.hasMicInteraction && station.npc) {
    const clueWeight = 20;
    station.npc.hiddenClues.forEach((clue) => {
      possible[clue.competency] += clueWeight;
      possible.komunikasi_efektif += 10;
      if (runtime.unlockedClueIds.includes(clue.id)) {
        earned[clue.competency] += clueWeight;
        earned.komunikasi_efektif += 10;
        highlights.push(`Berhasil menggali clue NPC: ${clue.label}.`);
      } else {
        missedItems.push(`Clue NPC belum tergali: ${clue.label}.`);
      }
    });
    if (runtime.transcript.length > 0) {
      possible.komunikasi_efektif += 15;
      earned.komunikasi_efektif += 15;
    } else {
      possible.komunikasi_efektif += 15;
      missedItems.push('Belum melakukan wawancara aktif dengan NPC pasien/dokter.');
    }
  }

  // 4. Template 1 Staged ACC Penguji
  if (station.hasStagedAcc) {
    possible.pencatatan_pelaporan += 20;
    if (runtime.stage1AccApproved) {
      earned.pencatatan_pelaporan += 20;
      highlights.push('Mendapatkan ACC Penguji pada Worksheet 1 untuk membuka Worksheet 2.');
    } else {
      missedItems.push('Belum menyelesaikan ACC Penguji Tahap 1.');
    }
  }

  // 5. Quarantine Sorting (Template 5 Pemusnahan)
  if (station.requiresQuarantineSorting) {
    station.drugs.forEach((d) => {
      possible.penetapan_masalah += 10;
      const expected = d.shouldQuarantine ? 'karantina' : 'layak';
      if (runtime.quarantineSelections[d.id] === expected) {
        earned.penetapan_masalah += 10;
      } else {
        missedItems.push(`Pemilahan ${d.name} seharusnya masuk status ${expected.toUpperCase()}.`);
      }
    });
    if (station.drugs.every((d) => runtime.quarantineSelections[d.id] === (d.shouldQuarantine ? 'karantina' : 'layak'))) {
      highlights.push('Pemilahan seluruh obat layak edar vs rak karantina 100% akurat.');
    }
  }

  // 6. Waste Sorting (Day 2 S10) — supports typed free-text waste color/category
  if (station.requiresWasteSorting) {
    station.drugs.forEach((d) => {
      if (!d.wasteCategory) return;
      possible.penyelesaian_masalah += 15;
      const typed = normalizeWasteInput(runtime.wasteSelections[d.id] || '');
      if (typed === d.wasteCategory) {
        earned.penyelesaian_masalah += 15;
      } else {
        missedItems.push(`Limbah "${d.name}" seharusnya masuk kantong ${d.wasteCategory.replace('_', ' ').toUpperCase()}.`);
      }
    });
    if (
      station.drugs.every(
        (d) => !d.wasteCategory || normalizeWasteInput(runtime.wasteSelections[d.id] || '') === d.wasteCategory,
      )
    ) {
      highlights.push('Klasifikasi seluruh 5 item limbah medis B3 tepat.');
    }
  }

  // 7. Special 3D interactions (Reconstitution gauge / Device Demo)
  if (station.id === 'D1-S7') {
    possible.penyelesaian_masalah += 15;
    if (runtime.reconstitutionVolumeMl === 60) {
      earned.penyelesaian_masalah += 15;
      highlights.push('Rekonstitusi sirup kering tepat pada garis batas 60 mL.');
    } else {
      missedItems.push('Volume rekonstitusi botol sirup kering belum diatur tepat ke garis batas 60 mL.');
    }
  }
  if (station.templateId === 9 && (station.id === 'D1-S1' || station.id === 'D2-S3')) {
    possible.komunikasi_efektif += 15;
    if (runtime.demonstratedDevice) {
      earned.komunikasi_efektif += 15;
      highlights.push('Mendemonstrasikan penggunaan alat peraga khusus kepada pasien.');
    } else {
      missedItems.push('Belum mendemonstrasikan alat peraga (Inhaler / Insulin Pen) di meja.');
    }
  }

  // 8. Worksheet Fields Auto-Grading (supports typed free-text answers across all fields)
  station.worksheetFields.forEach((field) => {
    possible[field.competency] += field.points;
    const raw = runtime.worksheetAnswers[field.id];
    const strVal = Array.isArray(raw) ? raw.join(' ') : (raw || '').trim();

    let isCorrect = false;
    if (field.numericTarget) {
      const numericMatch = strVal.replace(',', '.').match(/-?\d+(\.\d+)?/);
      const parsed = numericMatch ? parseFloat(numericMatch[0]) : NaN;
      if (
        Number.isFinite(parsed) &&
        Math.abs(parsed - field.numericTarget.value) <= field.numericTarget.tolerance
      ) {
        isCorrect = true;
      }
    } else if (field.correctValues && field.correctValues.length > 0) {
      isCorrect = evaluateTypedWorksheetText(strVal, field.correctValues, field.options);
    } else if (strVal.length > 2) {
      isCorrect = true;
    }

    if (isCorrect) {
      earned[field.competency] += field.points;
    } else {
      missedItems.push(`Jawaban worksheet belum tepat pada poin: "${field.label}".`);
    }
  });

  // Compute totals & per-competency percentage
  let totalEarned = 0;
  let totalPossible = 0;
  const competencyScores = {} as Record<CompetencyKey, number>;

  ALL_COMPETENCIES.forEach((c) => {
    totalEarned += earned[c];
    totalPossible += possible[c];
    competencyScores[c] = possible[c] > 0 ? Math.round((earned[c] / possible[c]) * 100) : -1;
  });

  const scorePercent = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;
  const earnedXp = Math.round(scorePercent * 1.4 + runtime.triggers.length * 6);

  return {
    stationId: station.id,
    stationNumber: station.stationNumber,
    title: station.title,
    templateId: station.templateId,
    scorePercent,
    competencyScores,
    earnedXp,
    highlights: highlights.slice(0, 6),
    missedItems: missedItems.slice(0, 5),
    pembahasan: station.pembahasan,
    feedback: scorePercent >= 75 ? station.examinerFeedbackGood : station.examinerFeedbackImprove,
  };
}
