import { StationConfig } from '../types/osce';

export function isPatientNpc(npc: StationConfig['npc']): boolean {
  if (!npc) return false;
  return (
    npc.role === 'pasien_dewasa' ||
    npc.role === 'pasien_hamil' ||
    npc.role === 'pasien_lansia' ||
    npc.role === 'pasien_kemo'
  );
}

export function extractPatientAge(station: StationConfig): string | null {
  const npc = station.npc;
  if (!npc) return null;
  const sources = [
    npc.roleLabel || '',
    npc.clinicalProfile || '',
    ...(station.doorInstruction?.patientOrProductData || []),
    station.doorInstruction?.scenario || '',
  ];
  for (const src of sources) {
    const match = src.match(/(?:usia|umur|\()\s*(\d{1,3})\s*(?:th\b|thn\b|tahun\b)/i) || src.match(/(\d{1,3})\s*(?:th\b|thn\b|tahun\b)/i);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

export function getCleanChiefComplaint(station: StationConfig): string {
  const npc = station.npc;
  if (!npc) return '';
  if (station.id === 'D1-S1') {
    return 'Keluhan saya sesak napas sejak 3 hari lalu, Apoteker. Disertai batuk kering, napas agak mengi, dan dada terasa berat.';
  }
  const stripped = npc.greeting
    .replace(/^(?:selamat\s+(?:pagi|siang|sore|malam)|halo|hai|permisi|assalamualaikum)[\s,!.]+(?:sejawat\s+)?(?:apoteker[\s,!.]+)?/i, '')
    .trim();
  if (!stripped) return npc.greeting;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

export function getNameAndAgeReply(station: StationConfig): string {
  const npc = station.npc;
  if (!npc) return '';
  if (!isPatientNpc(npc)) {
    return `Saya ${npc.name}, ${npc.roleLabel}.`;
  }
  const age = extractPatientAge(station);
  if (age) {
    return `Nama saya ${npc.name}, umur saya ${age} tahun, Apoteker.`;
  }
  return `Nama saya ${npc.name}, Apoteker.`;
}

export function getGreetingReply(station: StationConfig, lowUtterance = ''): string {
  const isPatient = isPatientNpc(station.npc);
  if (lowUtterance.includes('assalam')) {
    return isPatient
      ? 'Waalaikumsalam Apoteker, terima kasih. Silakan, ada yang ingin Apoteker tanyakan kepada saya?'
      : 'Waalaikumsalam sejawat Apoteker, terima kasih. Silakan, ada yang ingin kita diskusikan?';
  }
  if (lowUtterance.includes('siang')) {
    return isPatient
      ? 'Selamat siang Apoteker, terima kasih. Silakan, ada yang ingin Apoteker tanyakan kepada saya?'
      : 'Selamat siang sejawat Apoteker, terima kasih. Silakan, ada yang ingin kita diskusikan?';
  }
  if (lowUtterance.includes('sore')) {
    return isPatient
      ? 'Selamat sore Apoteker, terima kasih. Silakan, ada yang ingin Apoteker tanyakan kepada saya?'
      : 'Selamat sore sejawat Apoteker, terima kasih. Silakan, ada yang ingin kita diskusikan?';
  }
  if (lowUtterance.includes('malam')) {
    return isPatient
      ? 'Selamat malam Apoteker, terima kasih. Silakan, ada yang ingin Apoteker tanyakan kepada saya?'
      : 'Selamat malam sejawat Apoteker, terima kasih. Silakan, ada yang ingin kita diskusikan?';
  }
  return isPatient
    ? 'Selamat pagi Apoteker, terima kasih. Silakan, ada yang ingin Apoteker tanyakan kepada saya?'
    : 'Selamat pagi sejawat Apoteker, terima kasih. Silakan, ada yang ingin kita diskusikan?';
}

export function getUnderstandingReply(station: StationConfig): string {
  if (station.id === 'D1-S1') {
    return 'Dokter hanya bilang obat semprot ini untuk meredakan sesak asma saya, tapi belum menjelaskan detail cara pakainya, Apoteker.';
  }
  return 'Dokter baru menjelaskan singkat saja, Apoteker, jadi saya masih belum terlalu paham detail cara pakai dan aturan obatnya.';
}

/**
 * Returns the exact spoken phrases to pre-warm in browser/server TTS cache
 * right when the consultation modal opens, enabling 0ms voice playback!
 */
export function getStationPrefetchLines(station: StationConfig): string[] {
  const npc = station.npc;
  if (!npc) return [];
  const lines: string[] = [
    getGreetingReply(station, 'selamat pagi'),
    getGreetingReply(station, 'selamat siang'),
    getNameAndAgeReply(station),
    getCleanChiefComplaint(station),
    getUnderstandingReply(station),
  ];

  const allergyClue = npc.hiddenClues.find((c) => c.keywords.some((k) => k.toLowerCase().includes('alergi')));
  if (allergyClue) {
    lines.push(allergyClue.npcResponse);
  } else if (isPatientNpc(npc)) {
    lines.push('Sejauh ini saya tidak memiliki riwayat alergi obat maupun makanan, Apoteker.');
  }

  for (const clue of npc.hiddenClues.slice(0, 4)) {
    if (clue.npcResponse && !lines.includes(clue.npcResponse)) {
      lines.push(clue.npcResponse);
    }
  }

  return Array.from(new Set(lines.filter((l) => l.trim().length > 0))).slice(0, 8);
}

/**
 * Checks whether the patient's name has already been disclosed in the conversation transcript.
 */
export function hasDisclosedPatientName(
  station: StationConfig,
  transcript: Array<{ speaker: 'peserta' | 'npc'; text: string }>,
): boolean {
  const npc = station.npc;
  if (!npc) return false;
  if (!isPatientNpc(npc)) return true;
  const cleanName = npc.name
    .replace(/^(tn\.|ny\.|dr\.|bpk\.|ibu|bapak)\s+/i, '')
    .trim()
    .toLowerCase();
  const firstToken = cleanName.split(/\s+/)[0] || '';
  if (!firstToken) return false;
  return transcript.some(
    (m) => m.speaker === 'npc' && m.text.toLowerCase().includes(firstToken),
  );
}

/**
 * Ultra-fast 0ms instant responder for standard OSCE consultation turns
 * (greeting/intro, name & age confirmation, chief complaint, drug allergy, understanding, and direct clue queries).
 * Returns null for nuanced/multi-topic/counseling utterances so they route to the fast Gemini NPC server.
 */
export function buildInstantNpcReply(
  station: StationConfig,
  utterance: string,
): { npcReply: string; unlockedClueIds: string[] } | null {
  const npc = station.npc;
  if (!npc) return null;

  const low = utterance.toLowerCase().trim();
  const wordCount = low.split(/\s+/).filter(Boolean).length;
  const unlockedIds = new Set<string>();

  const localMatchedClues = npc.hiddenClues.filter((c) =>
    c.keywords.some((kw) => low.includes(kw.toLowerCase())),
  );

  // Strip pharmacist self-introduction ("nama saya ...") before checking if asking patient's name
  const withoutSelfIntro = low
    .replace(/perkenalkan\s+nama\s+saya(?:\s+[a-z.]+){0,3}/g, '')
    .replace(/nama\s+saya(?:\s+[a-z.]+){0,3}/g, '')
    .replace(/saya\s+apoteker(?:\s+[a-z.]+){0,3}/g, '');

  const bareNameTokens = npc.name
    .replace(/^(tn\.|ny\.|dr\.|bpk\.|ibu|bapak)\s+/i, '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const mentionsPatientName = bareNameTokens.some((tok) => withoutSelfIntro.includes(tok));
  const asksPatientName =
    /(nama\s*(bapak|ibu|pasien|lengkap|anda|nya)|siapa\s*nama|namanya\s*siapa|dengan\s*(bapak|ibu|pasien)?\s*siapa|atas\s*nama|konfirmasi\s*(nama|identitas)|identitas\s*(bapak|ibu|pasien)|boleh\s*tahu\s*nama|benar\s*dengan|betul\s*dengan)/.test(
      withoutSelfIntro,
    ) || mentionsPatientName;
  const asksPatientAge = /(umur|usia|berapa\s*tahun)/.test(withoutSelfIntro);
  const asksComplaint =
    /(keluhan|keluhannya|sakit\s*apa|gejala\s*(apa|nya)|apa\s*yang\s*(dirasa|dirasakan|dikeluhkan)|merasakan\s*apa|kenapa\s*(bapak|ibu)|ada\s*keluhan|beli\s*obat\s*apa|butuh\s*obat\s*apa|tebus\s*resep)/.test(
      low,
    );
  const asksAllergy = /(alergi|riwayat\s*alergi)/.test(low);
  const asksTeachBack = /(ulangi|coba\s*jelaskan|bisa\s*diulang|teach\s*back|praktek|sudah\s*paham|sudah\s*mengerti|ada\s*yang\s*kurang\s*jelas)/.test(
    low,
  );
  const asksInitialUnderstanding =
    /(dokter.*(jelas|sampai|bilang|kata|info)|apa\s*yang\s*(bapak|ibu|anda)\s*(tahu|ketahui|pahami)|pemahaman|harapan.*(dokter|obat|terapi)|sudah\s*tahu\s*cara\s*pakai|pernah\s*dijelaskan)/.test(
      low,
    );
  const isGreetingOrIntro =
    /(selamat\s*(pagi|siang|sore|malam)|halo|hai|assalam|permisi|perkenalkan|saya\s*apoteker|ada\s*yang\s*bisa\s*(saya\s*)?bantu|apa\s*kabar|silakan\s*duduk)/.test(
      low,
    );

  // 1. Name & Age inquiry ONLY (never leaks complaint/allergy/understanding!)
  if (
    (asksPatientName || asksPatientAge) &&
    !asksComplaint &&
    !asksAllergy &&
    !asksTeachBack &&
    !asksInitialUnderstanding &&
    localMatchedClues.length === 0
  ) {
    return {
      npcReply: getNameAndAgeReply(station),
      unlockedClueIds: [],
    };
  }

  // 2. Pure Greeting / Self-Introduction ONLY (never leaks name, age, or complaint!)
  if (
    isGreetingOrIntro &&
    !asksPatientName &&
    !asksPatientAge &&
    !asksComplaint &&
    !asksAllergy &&
    !asksTeachBack &&
    !asksInitialUnderstanding &&
    localMatchedClues.length === 0 &&
    wordCount <= 22
  ) {
    return {
      npcReply: getGreetingReply(station, low),
      unlockedClueIds: [],
    };
  }

  // 3. Station 1 (D1-S1) detailed instant clinical sub-questions
  if (station.id === 'D1-S1' && !asksPatientName && !asksPatientAge) {
    const s1Parts: string[] = [];
    if (/(sejak kapan|berapa lama|mulai kapan)/.test(low)) {
      s1Parts.push('Sesak napas saya mulai terasa sejak 3 hari lalu, Apoteker, dan makin mengganggu sejak kemarin malam.');
      unlockedIds.add('clue-keluhan-d1s1');
    }
    if (/(tiba-tiba|tiba tiba|mendadak|bertahap)/.test(low)) {
      s1Parts.push('Sesaknya muncul agak tiba-tiba saat kena debu atau dingin, lalu makin berat kalau saya beraktivitas.');
      unlockedIds.add('clue-keluhan-d1s1');
    }
    if (/(batuk|mengi|berbunyi|ngik|dada.*berat|dada terasa)/.test(low)) {
      s1Parts.push('Iya, disertai batuk kering ringan, napas kadang berbunyi ngik-ngik, dan dada terasa berat.');
      unlockedIds.add('clue-keluhan-d1s1');
    }
    if (/(malam hari|malam|memburuk|beraktivitas|naik tangga)/.test(low) && !/(alergi|pemicu|pencetus|merokok)/.test(low)) {
      s1Parts.push('Benar, sesaknya makin parah pada malam hari menjelang tidur dan saat saya naik tangga atau jalan cepat.');
      unlockedIds.add('clue-keluhan-d1s1');
    }
    if (/(masih.*sesak|saat ini.*sesak|sekarang.*sesak|masih terasa)/.test(low)) {
      s1Parts.push('Saat ini masih terasa sedikit sesak ringan dan dada agak berat, tapi masih bisa berbicara lancar.');
      unlockedIds.add('clue-keluhan-d1s1');
    }
    if (/(didiagnosis|diagnosis).*asma|pernah.*asma/.test(low)) {
      s1Parts.push('Baru hari ini saya resmi didiagnosis asma oleh dokter, sebelumnya belum pernah.');
      unlockedIds.add('clue-riwayat-penyakit-d1s1');
    }
    if (/(keluhan serupa|sebelumnya pernah mengalami|pernah serupa)/.test(low)) {
      s1Parts.push('Dulu sesekali pernah napas pendek saat dingin atau kena debu, tapi reda sendiri jadi belum pernah periksa.');
      unlockedIds.add('clue-riwayat-penyakit-d1s1');
    }
    if (/(jantung|paru|tbc|ppok)/.test(low)) {
      s1Parts.push('Tidak ada riwayat penyakit jantung maupun paru-paru lain, cuma kadang jantung berdebar kalau kurang tidur.');
      unlockedIds.add('clue-riwayat-penyakit-d1s1');
    }
    if (asksAllergy) {
      s1Parts.push('Saya tidak alergi obat maupun makanan, tapi sangat sensitif terhadap debu, udara dingin, dan bulu kucing.');
      unlockedIds.add('clue-alergi-d1s1');
    }
    if (/(obat lain|mengonsumsi obat|konsumsi obat|minum obat|propranolol)/.test(low)) {
      s1Parts.push('Kadang saat jantung berdebar saya ikut minum Propranolol 10 mg punya kakak saya, terakhir kemarin sore. Boleh tetap diminum ya?');
      unlockedIds.add('clue-obat-lain-d1s1');
    }
    if (/(pernah.*inhaler|pakai inhaler|menggunakan inhaler)/.test(low)) {
      s1Parts.push('Saya belum pernah memakai inhaler sebelumnya, ini pertama kalinya.');
      unlockedIds.add('clue-obat-lain-d1s1');
    }
    if (/(salbutamol|ventolin)/.test(low) && /(pernah|sebelumnya|menggunakan|pakai)/.test(low)) {
      s1Parts.push('Saya belum pernah memakai obat salbutamol sebelumnya, baik tablet maupun semprot.');
      unlockedIds.add('clue-obat-lain-d1s1');
    }
    if (/(merokok|rokok|pencetus|pemicu|asap)/.test(low)) {
      s1Parts.push('Saya tidak merokok, tapi sesak saya mudah terpicu debu, asap rokok sekitar, udara dingin, dan aktivitas fisik.');
      unlockedIds.add('clue-alergi-d1s1');
    }
    if (asksTeachBack) {
      s1Parts.push('Baik saya ulangi: kocok inhaler 3 sampai 5 kali, buang napas, rapatkan bibir, semprot sambil tarik napas dalam, tahan 10 detik, dan hentikan Propranolol.');
      unlockedIds.add('clue-teachback-d1s1');
    }

    if (s1Parts.length > 0 && s1Parts.length <= 2) {
      return {
        npcReply: s1Parts.join(' '),
        unlockedClueIds: Array.from(unlockedIds),
      };
    }
  }

  // 4. Direct Drug Allergy question (across all stations)
  if (asksAllergy && !asksComplaint && !asksPatientName && !asksTeachBack) {
    const allergyClue = npc.hiddenClues.find((c) => c.keywords.some((k) => k.toLowerCase().includes('alergi')));
    if (allergyClue) {
      return {
        npcReply: allergyClue.npcResponse,
        unlockedClueIds: [allergyClue.id],
      };
    }
    return {
      npcReply: 'Sejauh ini saya tidak memiliki riwayat alergi obat maupun makanan, Apoteker.',
      unlockedClueIds: [],
    };
  }

  // 5. Direct Chief Complaint question (across all stations — ONLY revealed when asked!)
  if (asksComplaint && !asksAllergy && !asksTeachBack && !asksInitialUnderstanding && !asksPatientName && wordCount <= 18) {
    const complaintClue = npc.hiddenClues.find((c) =>
      c.keywords.some((k) => k.toLowerCase().includes('keluhan')),
    );
    return {
      npcReply: getCleanChiefComplaint(station),
      unlockedClueIds: complaintClue ? [complaintClue.id] : [],
    };
  }

  // 6. Initial Understanding / Three Prime Questions (across all stations)
  if (asksInitialUnderstanding && !asksComplaint && !asksAllergy && !asksPatientName && wordCount <= 20) {
    return {
      npcReply: getUnderstandingReply(station),
      unlockedClueIds: [],
    };
  }

  // 7. Teach-back / Final understanding verification (across all stations)
  if (asksTeachBack && !asksComplaint && !asksAllergy && !asksPatientName && wordCount <= 20) {
    const teachClue = npc.hiddenClues.find((c) =>
      c.keywords.some((k) => /(ulangi|paham|teach|mengerti)/i.test(k)),
    );
    if (teachClue) {
      return {
        npcReply: teachClue.npcResponse,
        unlockedClueIds: [teachClue.id],
      };
    }
    return {
      npcReply: 'Baik Apoteker, saya sudah paham aturan pakai dan penjelasannya. Terima kasih banyak.',
      unlockedClueIds: [],
    };
  }

  // 8. Clean single-clue clinical question match (0ms instant response across all stations)
  if (localMatchedClues.length === 1 && !asksPatientName && !asksPatientAge && wordCount <= 18) {
    return {
      npcReply: localMatchedClues[0].npcResponse,
      unlockedClueIds: [localMatchedClues[0].id],
    };
  }

  return null;
}
