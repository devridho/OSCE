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
