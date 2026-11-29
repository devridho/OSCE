const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Lampiran A: Bank Obat (35 Kategori)...');
  const drugCount = await prisma.drugBank.count();
  if (drugCount > 0) {
    console.log(`  -> dilewati, sudah ada ${drugCount} obat (seed idempotent)`);
  } else {
  const drugCategories = [
    { cat: 'Analgetik Non-Narkotik', drugs: ['Parasetamol (Sanmol)', 'Ibuprofen (Proris)', 'Asam Mefenamat (Ponstan)'] },
    { cat: 'Analgetik Narkotik', drugs: ['Fentanil (Durogesic)', 'Morfin (MST Continus)', 'Kodein'] },
    { cat: 'Antibiotik Penisilin', drugs: ['Amoksisilin (Amoxsan)', 'Ampisilin (Binotal)'] },
    { cat: 'Antibiotik Sefalosporin', drugs: ['Sefadroksil (Duricef)', 'Sefiksim (Cefspan)'] },
    { cat: 'Antivirus', drugs: ['Asiklovir', 'Oseltamivir (Tamiflu)'] },
    { cat: 'Antifungi', drugs: ['Ketokonazol (Mycorine)', 'Flukonazol (Diflucan)'] },
    { cat: 'Antihipertensi ACE-I', drugs: ['Kaptopril (Capoten)', 'Lisinopril (Zestril)'] },
    { cat: 'Antihipertensi ARB', drugs: ['Valsartan (Diovan)', 'Kandesartan (Blopress)'] },
    { cat: 'Antidiabetes Oral', drugs: ['Metformin (Glucophage)', 'Glibenklamid (Daonil)'] },
    { cat: 'Insulin', drugs: ['Insulin Aspart (Novorapid)', 'Insulin Glargin (Lantus)'] },
    { cat: 'Antihiperlipidemia Statins', drugs: ['Simvastatin', 'Atorvastatin (Lipitor)'] },
    { cat: 'Antipiretika', drugs: ['Parasetamol Drops (Tempra)'] },
    { cat: 'Antispasmodik', drugs: ['Hiosin N-butilbromida (Buscopan)'] },
    { cat: 'Antiasma / Bronkodilator', drugs: ['Salbutamol (Ventolin)', 'Teofilin'] },
    { cat: 'Antikonvulsan / Antiepilepsi', drugs: ['Topiramat (Topamax)', 'Fenitoin (Dilantin)'] },
    { cat: 'Laksatif / Pencahar', drugs: ['Bisakodil (Dulcolax)', 'Laktulosa (Laxadine)', 'Natrium Fosfat (Microlax)'] },
    { cat: 'Antiulkus H2-Blocker', drugs: ['Ranitidin'] },
    { cat: 'Antiulkus PPI', drugs: ['Omeprazol (Prilos)', 'Lansoprazol'] },
    { cat: 'Antiemetik', drugs: ['Ondansetron (Narfoz)', 'Metoklopramid (Primperan)'] },
    { cat: 'Antihistamin H1', drugs: ['Setirizin', 'Loratadin'] },
    { cat: 'Kortikosteroid Oral', drugs: ['Deksametason', 'Metilprednisolon'] },
    { cat: 'Kortikosteroid Topikal', drugs: ['Betametason', 'Hidrokortison'] },
    { cat: 'Obat Mata Antibakteri', drugs: ['Kloramfenikol (Erlamycetin)'] },
    { cat: 'Obat Telinga', drugs: ['Otopain'] },
    { cat: 'Suplemen / Vitamin', drugs: ['Vitamin C (Cebion)', 'Vitamin B Kompleks'] },
    { cat: 'Antianemia', drugs: ['Sulfas Ferosus (Sangobion)'] },
    { cat: 'Antitukak Mukosa', drugs: ['Sukralfat (Inpepsa)'] },
    { cat: 'Obat Batuk Ekspektoran', drugs: ['Guaifenesin'] },
    { cat: 'Obat Batuk Antitusif', drugs: ['Dekstrometorfan'] },
    { cat: 'Antirematik', drugs: ['Natrium Diklofenak (Voltaren)'] },
    { cat: 'Antigout', drugs: ['Alopurinol'] },
    { cat: 'Antivertigo', drugs: ['Betahistin (Merislon)'] },
    { cat: 'Antikoagulan', drugs: ['Warfarin (Simarc)', 'Heparin'] },
    { cat: 'Antiplatelet', drugs: ['Aspilets', 'Klopidogrel (Plavix)'] },
    { cat: 'Hormon Kontrasepsi', drugs: ['Etinilestradiol (Pil KB)'] }
  ];

  for (const c of drugCategories) {
    for (const d of c.drugs) {
      const match = d.match(/(.*) \((.*)\)/);
      const generic = match ? match[1] : d;
      const trade = match ? match[2] : d;
      await prisma.drugBank.create({
        data: {
          categoryName: c.cat,
          genericName: generic,
          tradeName: trade,
          dosageForm: 'TABLET', // default
        }
      });
    }
  }
  }

  console.log('Seeding Lampiran D: Referensi Digital...');
  const refCount = await prisma.referenceBook.count();
  if (refCount > 0) {
    console.log(`  -> dilewati, sudah ada ${refCount} referensi (seed idempotent)`);
  } else {
  const references = [
    { group: 'Regulasi Kebijakan', title: 'Permenkes No 73 Tahun 2016 tentang Standar Pelayanan Kefarmasian di Apotek', type: 'REGULATION' },
    { group: 'Farmakope', title: 'Farmakope Indonesia Edisi VI', type: 'PHARMACOPOEIA' },
    { group: 'Clinical Guideline', title: 'PIONAS (Pusat Informasi Obat Nasional)', type: 'GUIDELINE' },
    { group: 'Clinical Guideline', title: 'MIMS Indonesia', type: 'GUIDELINE' },
    { group: 'Clinical Guideline', title: 'British National Formulary (BNF)', type: 'GUIDELINE' },
    { group: 'Digital Tool', title: 'Medscape Interaction Checker', type: 'DIGITAL_TOOL' },
    { group: 'Digital Tool', title: 'Lexicomp Online', type: 'DIGITAL_TOOL' },
    { group: 'Monograph', title: 'Drug Information Handbook (DIH)', type: 'MONOGRAPH' },
    { group: 'Regulasi Kebijakan', title: 'UU No 17 Tahun 2023 tentang Kesehatan', type: 'REGULATION' },
    { group: 'Clinical Guideline', title: 'ISO (Informasi Spesialite Obat) Indonesia', type: 'GUIDELINE' }
  ];
  for (const ref of references) {
    await prisma.referenceBook.create({ data: ref });
  }
  }

  console.log('Seeding Templates T1-T10 (remap ikut blueprint UKAI, istirahat = T5)...');
  // Urutan kode mengikuti Brief Ilustrasi 3D v2 bagian 3 (Peta Station),
  // dengan pengecualian: ruang istirahat dikunci di T5 agar sama dengan nomor station 5.
  const templates = [
    {
      code: 'T1',
      name: 'Pembuatan 1 — R&D & Studi Stabilitas',
      type: 'TECHNICAL_LAB',
      setting: 'Lab R&D Industri Farmasi (climatic chamber)',
      blueprint: 'Pembuatan 1: R&D',
      description: 'Preformulasi, master formula, studi stabilitas (long term/accelerated), worksheet 1 & 2 dengan gate ACC penguji.'
    },
    {
      code: 'T2',
      name: 'Pembuatan 2 — Produksi Sediaan Farmasi',
      type: 'TECHNICAL_LAB',
      setting: 'Zona Produksi Industri (gowning, LAF, filling)',
      blueprint: 'Pembuatan 2: Produksi',
      description: 'Rencana produksi, perhitungan bahan, teknik aseptis injeksi steril, IPC, batch record.'
    },
    {
      code: 'T3',
      name: 'Pembuatan 3 — QC/QA Lab Industri',
      type: 'TECHNICAL_LAB',
      setting: 'Lab QC (HPLC, spektro, disolusi, LOD)',
      blueprint: 'Pembuatan 3: QC/QA',
      description: 'Analisis instrumen, uji disolusi, LOD, faktor pengenceran, interpretasi vs spesifikasi, form OOS.'
    },
    {
      code: 'T4',
      name: 'Distribusi 1 — Perencanaan, Pengadaan, Penerimaan',
      type: 'ADMINISTRATIVE',
      setting: 'Kantor Gudang Farmasi / Pengadaan',
      blueprint: 'Distribusi 1',
      description: 'RKO, reorder point, pemilihan PBF, surat pesanan per golongan, penerimaan vs faktur, kartu stok.'
    },
    {
      code: 'T5',
      name: 'Istirahat — Ruang Tunggu',
      type: 'BREAK',
      setting: 'Ruang Tunggu (sofa, air, papan arahan)',
      blueprint: 'Istirahat',
      description: 'Tanpa soal. Selalu di station 5 pada Day 1, Day 2, dan Day 3.'
    },
    {
      code: 'T6',
      name: 'Distribusi 2 — Penyimpanan, Penyaluran, Pemusnahan',
      type: 'ADMINISTRATIVE',
      setting: 'Gudang Farmasi + TPS Limbah Medis',
      blueprint: 'Distribusi 2',
      description: 'Pemilahan obat layak/tidak layak, rak karantina, berita acara pemusnahan, saksi, klasifikasi 5 warna tong limbah.'
    },
    {
      code: 'T7',
      name: 'Pelayanan 1 — Swamedikasi',
      type: 'CLINICAL_INTERVIEW',
      setting: 'Apotek (3 rak golongan obat)',
      blueprint: 'Pelayanan 1',
      description: 'Wawancara gejala, alarm symptoms, pilih OTC/OWA, tolak obat keras, PIO. Mic aktif.'
    },
    {
      code: 'T8',
      name: 'Pelayanan 2 — Skrining Resep & DRP',
      type: 'CLINICAL_INTERVIEW',
      setting: 'Bangsal RS / Counter Skrining Apotek',
      blueprint: 'Pelayanan 2',
      description: 'Skrining administratif-farmasetik-klinis, analisis DRP, rekomendasi ke DPJP, NGT/gerus. Mic aktif.'
    },
    {
      code: 'T9',
      name: 'Pelayanan 3 — Compounding Steril & Non-steril',
      type: 'TECHNICAL_LAB',
      setting: 'Ruang Racik + Ruang Aseptis (LAF/BSC)',
      blueprint: 'Pelayanan 3',
      description: 'Rekonstitusi sirup kering, puyer dosis anak, compounding steril meropenem, etiket, BUD, salinan resep.'
    },
    {
      code: 'T10',
      name: 'Pelayanan 4 — Dispensing (KIE), Monev & MESO',
      type: 'CLINICAL_INTERVIEW',
      setting: 'Ruang Konseling Apotek / RS',
      blueprint: 'Pelayanan 4',
      description: 'KIE + teach-back, demo alat bantu (inhaler/insulin pen), monitoring terapi, MESO (Naranjo & WHO). Mic aktif.'
    }
  ];
  for (const t of templates) {
    const { blueprint, ...rest } = t;
    const data = {
      ...rest,
      npcRoles: t.type === 'BREAK'
        ? []
        : [
            { role: 'EXAMINER', label: 'Penguji' },
            ...(t.type === 'CLINICAL_INTERVIEW' ? [{ role: 'PATIENT', label: 'Pasien Standar' }] : []),
            ...(t.code === 'T6' ? [{ role: 'WITNESS', label: 'Saksi (Apoteker/Dinkes/BPOM)' }] : []),
            ...(t.code === 'T8' ? [{ role: 'DPJP', label: 'Dokter Penanggung Jawab' }, { role: 'NURSE', label: 'Perawat' }] : []),
            ...(t.code === 'T3' || t.code === 'T2' ? [{ role: 'ANALYST', label: 'Analis/Operator' }] : [])
          ],
      stationItemsSchema: { blueprint }
    };
    // upsert supaya re-run seed tidak menduplikasi dan kode lama ikut ter-remap
    await prisma.template.upsert({
      where: { code: t.code },
      update: data,
      create: data
    });
  }

  console.log('Seeding 6 Kompetensi UKAI (matriks blueprint)...');
  const competencies = [
    { code: 'C1', name: 'Pengumpulan data dan informasi', minStations: 2, trigger: 'Membuka buku referensi, menggali data dari pasien atau dokumen, mencatat data.' },
    { code: 'C2', name: 'Penetapan masalah', minStations: 3, trigger: 'Menandai masalah (DRP, produk tidak layak, hasil di luar spesifikasi).' },
    { code: 'C3', name: 'Penyelesaian masalah', minStations: 3, trigger: 'Memilih solusi, tindakan, atau rekomendasi yang tepat.' },
    { code: 'C4', name: 'Pencatatan dan pelaporan', minStations: 3, trigger: 'Mengisi form, worksheet, berita acara, surat pesanan, atau form MESO.' },
    { code: 'C5', name: 'Komunikasi efektif', minStations: 4, trigger: 'Dialog dengan pasien atau dokter, memastikan pasien paham.' },
    { code: 'C6', name: 'Sikap dan perilaku profesional', minStations: 9, trigger: 'Cuci tangan, APD, cek identitas pasien, menjaga kerahasiaan, mematuhi regulasi.' }
  ];
  for (const c of competencies) {
    await prisma.competency.upsert({
      where: { code: c.code },
      update: { name: c.name, description: `${c.trigger} Minimal ${c.minStations} station per periode ujian.` },
      create: { code: c.code, name: c.name, description: `${c.trigger} Minimal ${c.minStations} station per periode ujian.` }
    });
  }

  console.log('Seeding Lampiran F: pemetaan soal Day 1-3 ke template...');
  // Nomor template di brief (1-10, istirahat = 10) -> kode template lokal (istirahat = T5)
  const briefToLocal = { 1: 'T1', 2: 'T2', 3: 'T3', 4: 'T4', 5: 'T6', 6: 'T7', 7: 'T8', 8: 'T9', 9: 'T10', 10: 'T5' };
  // Mic hanya aktif di template 6, 7, 9 (brief) = T7, T8, T10 (lokal)
  const micCodes = new Set(['T7', 'T8', 'T10']);

  const lampiranF = [
    { day: 'Day 1', s: 1, title: 'Edukasi pasien (KIE)', t: 9, note: 'Data pasien, buku referensi (ISO, MIMS, DiPiro), rubrik KIE, DRP, PIO.' },
    { day: 'Day 1', s: 2, title: 'Pemusnahan obat', t: 5, note: 'Isi berita acara (ada template), obat ED dan belum ED, saksi, alur regulasi.' },
    { day: 'Day 1', s: 3, title: 'Swamedikasi', t: 6, note: 'Rak obat, tiga jenis obat, clue (hamil atau menyusui), obat keras pengecoh.' },
    { day: 'Day 1', s: 4, title: 'Analisis HPLC', t: 3, note: 'Dummy HPLC, soal dengan spektrum, hitung kadar, interpretasi, worksheet.' },
    { day: 'Day 1', s: 5, title: 'Istirahat', t: 10, note: 'Tanpa soal.' },
    { day: 'Day 1', s: 6, title: 'Studi stabilitas', t: 1, note: 'Climatic chamber, worksheet 1 dan 2, ACC penguji, kondisi akselerasi dan long term.' },
    { day: 'Day 1', s: 7, title: 'Rekonstitusi sirup kering (compounding dan dispensing)', t: 8, note: 'Hitung dosis, volume pelarut sampai garis batas, kebersihan, etiket, BUD, PIO.' },
    { day: 'Day 1', s: 8, title: 'RKO', t: 4, note: 'Data 1 tahun, jumlah pesan, pilih PBF (ada yang tidak eligible), safety stock, waktu tunggu, farmakoekonomi.' },
    { day: 'Day 1', s: 9, title: 'Uji disolusi', t: 3, note: 'Data hasil disolusi, rumus, karantina atau tolak, reformulasi, Farmakope.' },
    { day: 'Day 1', s: 10, title: 'DRP', t: 7, note: 'Kasus dengan interaksi obat, ganti obat, rekomendasi, lalu PIO; referensi ISO, MIMS, drug interaction checker.' },
    { day: 'Day 2', s: 1, title: 'Visite rawat inap (cek DRP)', t: 7, note: 'Buku referensi ISO, MIMS, DiPiro, Stockley.' },
    { day: 'Day 2', s: 2, title: 'Compounding', t: 8, note: 'Timbangan, alat racik, etiket, wadah salep, obat.' },
    { day: 'Day 2', s: 3, title: 'Konseling', t: 9, note: 'Perlengkapan: ISO, MIMS, DiPiro.' },
    { day: 'Day 2', s: 4, title: 'Hitung kadar dari hasil spektro', t: 3, note: 'Kurva hasil spektro.' },
    { day: 'Day 2', s: 5, title: 'Istirahat', t: 10, note: 'Tanpa soal.' },
    { day: 'Day 2', s: 6, title: 'Reorder Point dan Surat Pesanan', t: 4, note: 'Hitung ROP, buat SP.' },
    { day: 'Day 2', s: 7, title: 'Injeksi steril dengan teknik aseptis (produksi industri)', t: 2, note: 'LAF, pembuatan injeksi aseptis.' },
    { day: 'Day 2', s: 8, title: 'Rekonstitusi meropenem (RS)', t: 8, note: 'LAF atau BSC, hitung konsentrasi, ambil volume pelarut, teknik aseptis.' },
    { day: 'Day 2', s: 9, title: 'Swamedikasi ibu hamil', t: 6, note: 'Beberapa obat pilihan, buku referensi; pilih obat aman untuk ibu hamil dan beri PIO.' },
    { day: 'Day 2', s: 10, title: 'Klasifikasi limbah medis', t: 5, note: 'Kantong limbah kuning, cokelat, ungu; obat-obatan yang akan dibuang.' },
    { day: 'Day 3', s: 1, title: 'Pemusnahan obat rusak dan kedaluwarsa', t: 5, note: 'Parasetamol tablet (rusak), Ventolin inhaler (baik), hidrokortison krim (kedaluwarsa), Sanmol sirup (bocor), tablet lain (baik). Memisahkan, menyusun di rak karantina, mengisi berita acara, mengikuti SOP.' },
    { day: 'Day 3', s: 2, title: 'Susut pengeringan (LOD)', t: 3, note: 'Timbang awal, oven, timbang akhir, hitung persen susut pengeringan, simpulkan memenuhi spesifikasi atau tidak.' },
    { day: 'Day 3', s: 3, title: 'KIE pasien konstipasi', t: 9, note: 'Pasien laki-laki konstipasi yang memakai antikoagulan. Pilihan: Microlax, bisakodil supositoria, Laxadine. Menggali riwayat BAB, lama keluhan, obat, tanda bahaya; edukasi serat, air 2-3 L per hari, aktivitas fisik, tidak mengejan.' },
    { day: 'Day 3', s: 4, title: 'Peracikan obat epilepsi anak', t: 8, note: 'BB 15 kg, dosis 1 mg/kgBB, Topamax 25 mg tablet, resep m.f. pulv. dtd. No. LX, S t.d.d. pulv. I. Hitung dosis dan jumlah tablet, pengencer, teknik puyer, kemasan dan etiket.' },
    { day: 'Day 3', s: 5, title: 'Istirahat', t: 10, note: 'Tanpa soal.' },
    { day: 'Day 3', s: 6, title: 'Perhitungan RKO', t: 4, note: 'Captopril dan amlodipin: pemakaian rata-rata, stok tersedia, lead time, safety stock, kebutuhan, jumlah pemesanan.' },
    { day: 'Day 3', s: 7, title: 'Perhitungan faktor (F)', t: 3, note: 'Faktor pengenceran, faktor koreksi bila memakai baku dengan kadar tertentu, aplikasi pada analisis lab atau peracikan.' },
    { day: 'Day 3', s: 8, title: 'DRP pasien stroke', t: 7, note: 'Nifedipin OROS, nikardipin IV, pasien memakai NGT. Nifedipin OROS tidak boleh digerus atau lewat NGT; rekomendasi ke dokter dan monitoring tekanan darah dan nadi.' },
    { day: 'Day 3', s: 9, title: 'MESO', t: 9, note: 'Kanker payudara dengan doksorubisin dan 5-FU; keluhan lemas, pucat, pusing 2 minggu. Identifikasi efek samping, tingkat keparahan, form MESO, rekomendasi ke dokter; monitoring Hb, leukosit, trombosit, fungsi jantung.' },
    { day: 'Day 3', s: 10, title: '(belum diterima dari tim farmasi)', t: null, note: 'Akan dipetakan setelah soalnya ada.' }
  ];

  const templateRows = await prisma.template.findMany({ select: { id: true, code: true } });
  const templateIdByCode = Object.fromEntries(templateRows.map((t) => [t.code, t.id]));

  const dayNames = ['Day 1', 'Day 2', 'Day 3'];
  for (const dayName of dayNames) {
    const foundDay = await prisma.examDay.findFirst({ where: { name: dayName } });
    const day = foundDay || (await prisma.examDay.create({ data: { name: dayName, isActive: true } }));

    for (const row of lampiranF.filter((r) => r.day === dayName)) {
      const code = row.t ? briefToLocal[row.t] : null;
      const npcConfig = {
        briefTemplateNo: row.t,
        localTemplateCode: code,
        micEnabled: code ? micCodes.has(code) : false,
        // T1 (brief 1): worksheet 2 baru terbuka setelah worksheet 1 di-ACC penguji
        requiresAccGate: code === 'T1',
        pending: row.t === null,
        roles: row.t === 10 ? [] : ['EXAMINER', 'PATIENT']
      };
      const data = {
        templateId: templateIdByCode[code || 'T10'],
        examDayId: day.id,
        sequenceNumber: row.s,
        title: row.title,
        scenarioText: row.note,
        npcConfig,
        expectedActions: null,
        stationItemsJson: null
      };

      const existing = await prisma.stationCase.findFirst({
        where: { examDayId: day.id, sequenceNumber: row.s },
        select: { id: true }
      });
      if (existing) {
        await prisma.stationCase.update({ where: { id: existing.id }, data });
      } else {
        await prisma.stationCase.create({ data });
      }
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
