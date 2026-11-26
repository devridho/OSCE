import { BadgeDef, CompetencyKey, LeaderboardEntry, ReferenceBook, TemplateId } from '../types/osce';

export const COMPETENCY_META: Record<
  CompetencyKey,
  { label: string; shortLabel: string; minStations: number; description: string }
> = {
  pengumpulan_data: {
    label: 'Pengumpulan Data & Informasi',
    shortLabel: 'Pengumpulan Data',
    minStations: 2,
    description: 'Membuka buku referensi, menggali data pasien/dokumen, dan mencatat data relevan.',
  },
  penetapan_masalah: {
    label: 'Penetapan Masalah',
    shortLabel: 'Penetapan Masalah',
    minStations: 3,
    description: 'Mengidentifikasi DRP, produk tidak layak/ED/rusak, atau hasil uji di luar spesifikasi.',
  },
  penyelesaian_masalah: {
    label: 'Penyelesaian Masalah',
    shortLabel: 'Penyelesaian',
    minStations: 3,
    description: 'Memilih solusi, perhitungan farmasetik/klinis, tindakan, atau rekomendasi terapi yang tepat.',
  },
  pencatatan_pelaporan: {
    label: 'Pencatatan & Pelaporan',
    shortLabel: 'Pencatatan',
    minStations: 3,
    description: 'Mengisi worksheet, berita acara, surat pesanan, etiket/BUD, atau formulir MESO secara lengkap.',
  },
  komunikasi_efektif: {
    label: 'Komunikasi Efektif',
    shortLabel: 'Komunikasi',
    minStations: 4,
    description: 'Wawancara pasien/dokter melalui mikrofon/dialog, empati, PIO lengkap, dan teach-back.',
  },
  sikap_profesional: {
    label: 'Sikap & Perilaku Profesional',
    shortLabel: 'Sikap Profesional',
    minStations: 9,
    description: 'Cuci tangan, urutan APD, cek identitas pasien, menjaga kerahasiaan, dan patuh regulasi.',
  },
};

export const TEMPLATE_DIRECTORY: Record<
  TemplateId,
  {
    id: TemplateId;
    name: string;
    area: 'Pembuatan' | 'Distribusi' | 'Pelayanan' | 'Istirahat';
    roomType: string;
    interactiveMic: boolean;
    keyEquipment: string[];
  }
> = {
  1: {
    id: 1,
    name: 'Pembuatan 1: R&D & Studi Stabilitas',
    area: 'Pembuatan',
    roomType: 'Lab R&D Industri Farmasi',
    interactiveMic: false,
    keyEquipment: ['Climatic Chamber (30°C/75%RH, 40°C/75%RH, 5°C)', 'Data Logger', 'Neraca Analitik', 'Alur ACC Penguji'],
  },
  2: {
    id: 2,
    name: 'Pembuatan 2: Produksi Sediaan Steril',
    area: 'Pembuatan',
    roomType: 'Ruang Bersih & Area LAF',
    interactiveMic: false,
    keyEquipment: ['Laminar Air Flow (LAF)', 'Pass Box', 'Filter Membran 0,22 µm', 'Rak APD Coverall Steril'],
  },
  3: {
    id: 3,
    name: 'Pembuatan 3: QC / QA Lab Industri',
    area: 'Pembuatan',
    roomType: 'Laboratorium Pengawasan Mutu',
    interactiveMic: false,
    keyEquipment: ['HPLC + Monitor Kromatogram', 'Spektrofotometer UV-Vis', 'Dissolution Tester 6 Vessel', 'Oven Pengering LOD'],
  },
  4: {
    id: 4,
    name: 'Distribusi 1: Perencanaan & Pengadaan',
    area: 'Distribusi',
    roomType: 'Kantor Gudang Farmasi & SIM RS',
    interactiveMic: false,
    keyEquipment: ['Komputer SIM RS (RKO/ROP)', 'Rak Palet FIFO/FEFO', 'Cold Box + Data Logger', 'Surat Pesanan & PBF'],
  },
  5: {
    id: 5,
    name: 'Distribusi 2: Penyimpanan & Pemusnahan',
    area: 'Distribusi',
    roomType: 'Gudang Karantina & TPS Limbah B3',
    interactiveMic: false,
    keyEquipment: ['Rak Karantina Obat Rusak/ED', '5 Warna Tong Limbah Medis + Safety Box', 'Lemari Narkotika', 'Saksi Pemusnahan'],
  },
  6: {
    id: 6,
    name: 'Pelayanan 1: Swamedikasi (Apotek)',
    area: 'Pelayanan',
    roomType: 'Apotek 3 Rak Golongan Obat',
    interactiveMic: true,
    keyEquipment: ['Rak Obat Bebas/Terbatas, OWA & Keras (K)', 'Counter Konsultasi', 'NPC Pasien Interaktif', 'Alkes & Buku KIA'],
  },
  7: {
    id: 7,
    name: 'Pelayanan 2: Skrining Resep & DRP',
    area: 'Pelayanan',
    roomType: 'Bangsal Rawat Inap RS / Counter Skrining',
    interactiveMic: true,
    keyEquipment: ['Tempat Tidur & Bedside Monitor', 'Selang NGT & Tiang Infus', 'Troli Visite & Mortir', 'NPC Dokter DPJP'],
  },
  8: {
    id: 8,
    name: 'Pelayanan 3: Compounding Steril & Non-Steril',
    area: 'Pelayanan',
    roomType: 'Ruang Racik Stainless & Zona Aseptis LAF',
    interactiveMic: false,
    keyEquipment: ['Timbangan Analitik & Mortir Stamper', 'Botol Sirup Kering (Garis Batas)', 'LAF Meropenem', 'Etiket Putih/Biru & BUD'],
  },
  9: {
    id: 9,
    name: 'Pelayanan 4: Dispensing (KIE), Monev & MESO',
    area: 'Pelayanan',
    roomType: 'Ruang Konseling Farmasi Klinik',
    interactiveMic: true,
    keyEquipment: ['Meja Konseling & NPC Pasien', 'Peraga Inhaler MDI, Insulin Pen, Supositoria', 'Algoritma Naranjo & Form MESO'],
  },
  10: {
    id: 10,
    name: 'Ruang Istirahat (Station 5)',
    area: 'Istirahat',
    roomType: 'Ruang Tunggu Peserta OSCE',
    interactiveMic: false,
    keyEquipment: ['Sofa & Meja Minuman', 'Jam Timer Istirahat', 'Papan Pengumuman Station Berikutnya'],
  },
};

// Lampiran A: 35 Kategori Bank Obat
export const BANK_OBAT_CATEGORIES: Array<{ id: number; category: string; examples: string; forms: string }> = [
  { id: 1, category: 'Analgesik, Antipiretik, AINS', examples: 'Parasetamol (Sanmol), Ibuprofen, Asam Mefenamat, Na Diklofenak, Meloksikam, Ketorolak, Aspirin', forms: 'Tablet, kaplet, sirup, drop, supositoria, injeksi, gel' },
  { id: 2, category: 'Opioid', examples: 'Morfin, Kodein, Fentanil, Petidin, Tramadol', forms: 'Tablet, injeksi, patch (lemari khusus)' },
  { id: 3, category: 'Antibiotik Penisilin & Sefalosporin', examples: 'Amoksisilin, Amoksisilin-Klavulanat, Ampisilin, Sefadroksil, Sefiksim, Seftriakson, Sefotaksim', forms: 'Kaplet, kapsul, sirup kering, injeksi vial' },
  { id: 4, category: 'Antibiotik Lain', examples: 'Azitromisin, Klaritromisin, Eritromisin, Doksisiklin, Siprofloksasin, Levofloksasin, Metronidazol, Gentamisin', forms: 'Tablet, kapsul, sirup, injeksi, infus, salep' },
  { id: 5, category: 'Karbapenem', examples: 'Meropenem, Imipenem-Silastatin, Ertapenem', forms: 'Vial injeksi steril' },
  { id: 6, category: 'Antituberkulosis', examples: 'Isoniazid, Rifampisin, Pirazinamid, Etambutol, Streptomisin, OAT KDT', forms: 'Tablet KDT, blister kit, injeksi' },
  { id: 7, category: 'Antijamur', examples: 'Flukonazol, Ketokonazol, Itrakonazol, Nistatin, Mikonazol, Klotrimazol', forms: 'Tablet, kapsul, drop oral, krim, ovula, sampo' },
  { id: 8, category: 'Antivirus & Antiparasit', examples: 'Asiklovir, Oseltamivir, ARV (TDF/3TC/EFV), DHP, Albendazol, Pirantel Pamoat, Permetrin', forms: 'Tablet, kapsul, sirup, krim' },
  { id: 9, category: 'Antihipertensi', examples: 'Amlodipin, Nifedipin OROS, Nikardipin IV, Kaptopril, Lisinopril, Kandesartan, Valsartan, Bisoprolol, HCT, Furosemid, Metildopa', forms: 'Tablet, lepas lambat, ampul injeksi' },
  { id: 10, category: 'Kardiak & Antiangina', examples: 'ISDN, Nitrogliserin sublingual, Digoksin, Amiodaron, Diltiazem, Sakubitril-Valsartan', forms: 'Tablet, sublingual, injeksi' },
  { id: 11, category: 'Penurun Lipid', examples: 'Simvastatin, Atorvastatin, Rosuvastatin, Fenofibrat, Gemfibrozil', forms: 'Tablet, kapsul' },
  { id: 12, category: 'Antiplatelet & Antikoagulan', examples: 'Aspirin, Klopidogrel, Warfarin, Rivaroksaban, Heparin, Enoksaparin, Asam Traneksamat', forms: 'Tablet, kapsul, injeksi, prefilled syringe' },
  { id: 13, category: 'Antidiabetes Oral', examples: 'Metformin, Glibenklamid, Glimepirid, Gliklazid, Akarbosa, Sitagliptin, Empagliflozin', forms: 'Tablet, kaplet' },
  { id: 14, category: 'Insulin & GLP-1', examples: 'Insulin Reguler, Aspart, Lispro, NPH, Glargine, Detemir, Premix, Liraglutid', forms: 'Pen, cartridge, vial (kulkas 2–8°C)' },
  { id: 15, category: 'Saluran Napas', examples: 'Salbutamol (Ventolin), Ipratropium, Budesonid, Flutikason, Ambroksol, Asetilsistein, Guaifenesin, Dekstrometorfan', forms: 'Inhaler MDI, DPI, nebulizer, tablet, sirup' },
  { id: 16, category: 'Antihistamin & Alergi', examples: 'CTM, Difenhidramin, Loratadin, Setirizin, Feksofenadin, Epinefrin', forms: 'Tablet, sirup, drop, ampul' },
  { id: 17, category: 'Saluran Cerna', examples: 'Omeprazol, Lansoprazol, Sukralfat, Antasida, Domperidon, Ondansetron, Bisakodil, Laktulosa, Microlax, Laxadine, Oralit, Zinc', forms: 'Tablet, suspensi, supositoria, enema, sachet' },
  { id: 18, category: 'Kortikosteroid', examples: 'Prednison, Metilprednisolon, Deksametason, Hidrokortison, Betametason', forms: 'Tablet, injeksi, krim, salep, semprot nasal' },
  { id: 19, category: 'Hormon & Kontrasepsi', examples: 'Levotiroksin, PTU, Metimazol, Pil KB Kombinasi, Progestin, Oksitosin, Misoprostol', forms: 'Tablet, blister pil KB, injeksi, implan' },
  { id: 20, category: 'Neurologi & Psikiatri', examples: 'Topiramat (Topamax), Fenitoin, Karbamazepin, Asam Valproat, Fenobarbital, Diazepam, Alprazolam, Haloperidol, Levodopa', forms: 'Tablet, kapsul, sirup, injeksi (lemari psikotropika)' },
  { id: 21, category: 'Gout & Muskuloskeletal', examples: 'Allopurinol, Febuxostat, Kolkisin, Eperison, Tizanidin', forms: 'Tablet' },
  { id: 22, category: 'Vitamin, Mineral & Suplemen', examples: 'Vitamin C, B Kompleks, B6, D3, Asam Folat, Kalsium, Zat Besi, Multivitamin Hamil, Zinc', forms: 'Tablet, kapsul, sirup, drop' },
  { id: 23, category: 'Mata, Telinga, Hidung', examples: 'Kloramfenikol & Gentamisin tetes mata, Timolol, Air mata buatan, Ofloksasin tetes telinga, NaCl nasal', forms: 'Tetes mata, tetes telinga, semprot hidung' },
  { id: 24, category: 'Dermatologi & Topikal', examples: 'Hidrokortison krim, Betametason, Gentamisin salep, Asam Fusidat, Mikonazol, Asam Salisilat, Benzoil Peroksida, Kalamin', forms: 'Krim, salep, gel, lotion, bedak' },
  { id: 25, category: 'Antiseptik & Desinfektan', examples: 'Povidone Iodine, Klorheksidin, Alkohol 70%, Hidrogen Peroksida', forms: 'Larutan, swab' },
  { id: 26, category: 'Urologi & Ginekologi', examples: 'Tamsulosin, Finasterid, Metronidazol ovula, Klotrimazol ovula, Nistatin vaginal', forms: 'Tablet, ovula, krim vagina' },
  { id: 27, category: 'Ibu Hamil & Anak', examples: 'Parasetamol, Asam Folat, Zat Besi, Kalsium, Metildopa, Nifedipin, MgSO4, Antasida, ORS, Zinc, Sirup Kering Antibiotik', forms: 'Tablet, sirup, sachet, injeksi' },
  { id: 28, category: 'Sitostatika & Imunosupresan (RS)', examples: 'Doksorubisin, 5-FU, Siklofosfamid, Sisplatin, Paklitaksel, Vinkristin, Metotreksat, Siklosporin', forms: 'Vial injeksi, tablet (label sitotoksik ungu)' },
  { id: 29, category: 'Elektrolit, Cairan, Nutrisi', examples: 'NaCl 0,9%, Dekstrosa 5%, RL, KCl, MgSO4, Kalsium Glukonat, Albumin, Formula Enteral', forms: 'Kantong/botol infus, vial, sachet' },
  { id: 30, category: 'Obat Emergensi, ICU & Antidotum', examples: 'Adrenalin, Atropin, Dopamin, Norepinefrin, Lidokain, Midazolam, Nalokson, Vitamin K, N-Asetilsistein', forms: 'Ampul, vial, prefilled syringe' },
  { id: 31, category: 'Obat OTC & OWA Swamedikasi', examples: 'OBH, Antasida, Antidiare, Laksatif, Antimabuk, Obat Sariawan, Obat Cacing, Tetes Mata Ringan', forms: 'Berbagai sediaan dengan logo golongan' },
  { id: 32, category: 'Herbal, Jamu, Suplemen & Alkes', examples: 'OHT, Fitofarmaka, Jamu, Plester, Kasa, Masker, Termometer, Test Pack', forms: 'Kemasan umum & alkes' },
  { id: 33, category: 'Tulang & Renal', examples: 'Alendronat, Kalsitriol, Eritropoietin, Kalsium Karbonat, Natrium Bikarbonat', forms: 'Tablet, injeksi' },
  { id: 34, category: 'Vaksin, Toksoid & Produk Biologi', examples: 'Vaksin BCG, DPT, Hepatitis B, Campak, Polio, Influenza, HPV, Toksoid Tetanus', forms: 'Vial, prefilled syringe (cold box 2–8°C)' },
  { id: 35, category: 'Terapi Suportif Kemoterapi', examples: 'Ondansetron, Deksametason, Filgrastim, Asam Folat, Obat Kumur Mukositis', forms: 'Tablet, injeksi, larutan' },
];

// Lampiran D: Bank Referensi dan Regulasi Digital
export const REFERENCE_BOOKS: ReferenceBook[] = [
  {
    id: 'fi_v',
    shortName: 'Farmakope Indonesia V/VI',
    fullName: 'Farmakope Indonesia Edisi V & VI — Persyaratan Mutu',
    category: 'Farmakope & Mutu',
    templates: [1, 2, 3, 8],
    entries: [
      {
        topic: 'Uji Disolusi — Tabel Penerimaan (Tahap S1, S2, S3)',
        keywords: ['disolusi', 'q', 's1', 's2', 's3', 'paddle', 'vessel', 'tolak', 'reformulasi'],
        content: 'Tahap S1 (6 unit): Tiap unit sediaan tidak kurang dari Q + 5%. Tahap S2 (tambah 6 unit, total 12): Rata-rata 12 unit >= Q dan tidak ada satu unit pun < Q - 15%. Tahap S3 (total 24 unit): Rata-rata >= Q, maks 2 unit < Q - 15%, tidak ada < Q - 25%. Jika gagal S3: Tolak batch & lakukan investigasi OOS / reformulasi.',
        formulaOrRule: 'Syarat S1: Tiap vessel >= Q + 5% (misal Q=80% -> semua vessel >= 85%)',
      },
      {
        topic: 'Susut Pengeringan (Loss on Drying / LOD)',
        keywords: ['lod', 'susut pengeringan', 'oven', 'bobot awal', 'bobot akhir'],
        content: 'Pengeringan dilakukan pada suhu 105°C hingga bobot tetap. Umumnya persyaratan mutu serbuk/granul berada pada batas <= 5,0% (atau sesuai monografi zat aktif).',
        formulaOrRule: '% LOD = ((Bobot Awal - Bobot Akhir) / Bobot Awal) × 100%',
      },
      {
        topic: 'Kesesuaian Sistem HPLC & Penetapan Kadar',
        keywords: ['hplc', 'kromatogram', 'rsd', 'tailing', 'lempeng', 'kadar', 'label claim'],
        content: 'Parameter kesesuaian sistem: RSD luas puncak <= 2,0%, Tailing Factor (Tf) <= 2,0, Jumlah Lempeng Teoritis (N) >= 2000, Resolusi (Rs) >= 2,0. Persyaratan kadar tablet Parasetamol FI V: 90,0% – 110,0% dari jumlah yang tertera pada etiket.',
        formulaOrRule: '% Kadar = (AUC Sampel / AUC Baku) × (C Baku / C Sampel) × Kemurnian Baku × 100%',
      },
      {
        topic: 'Faktor Pengenceran (F) & Faktor Koreksi Baku',
        keywords: ['faktor', 'pengenceran', 'koreksi', 'spektro', 'uv-vis', 'regresi'],
        content: 'Faktor pengenceran total adalah hasil kali seluruh tahapan pengenceran (V akhir / V pipet). Bila baku pembanding memiliki kemurnian < 100% (misal 98,5%), kalikan konsentrasi baku dengan kemurnian (0,985).',
        formulaOrRule: 'F = (V1 / Vpipet1) × (V2 / Vpipet2) | C_aktual = C_kurva × F',
      },
    ],
  },
  {
    id: 'ich_q1a',
    shortName: 'ICH Q1A(R2) & CPOB',
    fullName: 'Pedoman Uji Stabilitas ICH Q1A(R2) & CPOB (Zona IVb Indonesia)',
    category: 'Farmakope & Mutu',
    templates: [1, 2, 3],
    entries: [
      {
        topic: 'Kondisi Climatic Chamber Zona IVb (Indonesia)',
        keywords: ['stabilitas', 'climatic chamber', 'long term', 'accelerated', 'zona ivb', '30', '40', '75'],
        content: 'Indonesia termasuk Zona Iklim IVb (panas & sangat lembap). Kondisi penyimpanan uji stabilitas: Long Term = 30°C ± 2°C / 75% RH ± 5% RH (min. 12 bulan, uji 0,3,6,9,12,18,24,36 bln); Accelerated (Dipercepat) = 40°C ± 2°C / 75% RH ± 5% RH (6 bulan, uji 0,3,6 bln); Kulkas = 5°C ± 3°C.',
        formulaOrRule: 'Zona IVb: Long Term 30°C/75%RH | Accelerated 40°C/75%RH',
      },
      {
        topic: 'Ekstrapolasi Umur Simpan (Shelf Life / ED)',
        keywords: ['umur simpan', 'ed', 'shelf life', 'ekstrapolasi', 'akselerasi'],
        content: 'Jika tidak terjadi perubahan signifikan pada uji Accelerated 6 bulan dan data Long Term 12 bulan memenuhi syarat, umur simpan sementara dapat ditetapkan hingga 24 bulan (2× data real-time, maks +12 bulan dari data real-time).',
        formulaOrRule: 'Data real-time 12 bln + Accel 6 bln MS -> Umur simpan sementara 24 bulan',
      },
      {
        topic: 'Teknik Aseptis & Kelas Ruangan Steril CPOB',
        keywords: ['aseptis', 'laf', 'kelas a', 'kelas b', 'gowning', 'apd', 'filter', '0.22'],
        content: 'Pembuatan injeksi steril secara aseptis dilakukan di Ruang Kelas A (LAF/BSC) dengan latar belakang Kelas B. Filtrasi sterilisasi menggunakan membran filter 0,22 mikron. Urutan pemakaian APD steril: Cuci tangan bedah -> Tutup kepala -> Masker -> Coverall steril -> Penutup sepatu -> Sarung tangan steril.',
        formulaOrRule: 'Filter sterilisasi: 0,22 µm | Zona kritis: LAF Kelas A',
      },
    ],
  },
  {
    id: 'iso_mims',
    shortName: 'ISO & MIMS Indonesia',
    fullName: 'ISO Indonesia, MIMS & Daftar OWA (Keamanan Kehamilan & Dosis)',
    category: 'Referensi Obat',
    templates: [6, 7, 8, 9],
    entries: [
      {
        topic: 'Keamanan Obat pada Ibu Hamil (FDA / Buku KIA)',
        keywords: ['hamil', 'kehamilan', 'trimester', 'parasetamol', 'ibuprofen', 'dekongestan', 'owa', 'swamedikasi'],
        content: 'Parasetamol (Kategori B) adalah pilihan lini pertama untuk demam/nyeri pada ibu hamil. Hindari AINS (Ibuprofen, Asam Mefenamat, Na Diklofenak — risiko penutupan prematur duktus arteriosus pada TM 3) dan dekongestan sistemik (pseudoefedrin/fenilefrin) tanpa resep dokter. Obat keras logo K merah TIDAK boleh diserahkan tanpa resep dokter.',
        formulaOrRule: 'Aman Ibu Hamil: Parasetamol 500 mg (maks 3–4 g/hari), Oralit, Antasida',
      },
      {
        topic: 'Rekonstitusi Sirup Kering & BUD (USP <795>/<797>)',
        keywords: ['sirup kering', 'amoksisilin', 'bud', 'rekonstitusi', 'meropenem', 'topamax', 'puyer'],
        content: 'Amoksisilin sirup kering 125 mg/5 mL (botol 60 mL): tambahkan air matang/aquadest hingga tanda batas 60 mL, kocok homogen. BUD setelah rekonstitusi: 7 hari pada suhu ruang (atau 14 hari pada suhu kulkas sesuai brosur, standar UKAI umumnya 7 hari untuk amoksisilin). Meropenem 1 g direkonstitusi dengan 20 mL WFI -> konsentrasi 50 mg/mL (stabilitas IV bolus 3 jam suhu ruang / 12 jam suhu 2–8°C).',
        formulaOrRule: 'BUD Amoksisilin sirup kering: 7 hari | Meropenem 1g + 20 mL WFI = 50 mg/mL',
      },
      {
        topic: 'Peracikan Puyer Epilepsi Anak (Topiramat / Topamax)',
        keywords: ['topamax', 'topiramat', 'epilepsi', 'puyer', 'pulv', 'dtd', 'anak', 'lx'],
        content: 'Resep m.f. pulv. dtd. No. LX berarti dibuat 60 bungkus dengan masing-masing dosis sesuai resep. Contoh BB 15 kg, dosis 1 mg/kgBB/pemberian = 15 mg/bungkus. Total zat aktif = 15 mg × 60 = 900 mg. Jika tersedia tablet Topamax 25 mg -> jumlah tablet = 900 / 25 = 36 tablet. Tambahkan pengencer (SL/Laktosa) hingga bobot per bungkus 300–500 mg. Etiket PUTIH (obat dalam).',
        formulaOrRule: 'Dosis = BB × 1 mg/kg = 15 mg | Total 60 bungkus = 900 mg = 36 tablet (25 mg)',
      },
      {
        topic: 'Konstipasi pada Pasien Antikoagulan (Warfarin)',
        keywords: ['konstipasi', 'antikoagulan', 'warfarin', 'microlax', 'bisakodil', 'laxadine', 'supositoria'],
        content: 'Pada pasien yang mengonsumsi antikoagulan (warfarin), hindari sediaan rektal/supositoria invasif bila berisiko melukai mukosa rektal/perdarahan hemoroid, dan waspadai Laxadine (mengandung parafin cair yang dapat mengganggu absorpsi vitamin K -> meningkatkan INR/risiko perdarahan!). Laktulosa oral atau peningkatan serat + cairan 2–3 L/hari + aktivitas fisik + tidak mengejan lebih aman. Jika perlu cepat dan aman lokal tanpa interaksi sistemik vitamin K, perhatikan risiko perdarahan rektal dan edukasi alarm symptoms (BAB berdarah/melena).',
        formulaOrRule: 'Waspada Parafin cair (Laxadine) + Warfarin (risiko absorpsi Vit K terganggu) & trauma rektal',
      },
    ],
  },
  {
    id: 'dipiro_stockley',
    shortName: 'DiPiro & Stockley Interaksi',
    fullName: 'DiPiro Pharmacotherapy & Stockley Drug Interactions',
    category: 'Pedoman Klinis & Interaksi',
    templates: [6, 7, 9],
    entries: [
      {
        topic: 'Sediaan Lepas Lambat (OROS) & Selang NGT (Stroke)',
        keywords: ['nifedipin', 'oros', 'ngt', 'gerus', 'stroke', 'nikardipin', 'amlodipin'],
        content: 'Nifedipin OROS (Osmotic-Controlled Release Oral Delivery System) TIDAK BOLEH digerus, dibelah, atau diberikan melalui selang NGT! Penggerusan merusak matriks lepas lambat sehingga menyebabkan dose dumping -> hipotensi berat mendadak & refleks takikardia yang memperburuk iskemia serebral pada pasien stroke. Rekomendasi ke DPJP: gunakan Nikardipin IV titrasi (lini pertama hipertensi emergensi stroke) atau ganti antihipertensi oral yang dapat disuspensikan via NGT (misal Amlodipin / Kaptopril sesuai klinis) + monitoring TD dan nadi ketat.',
        formulaOrRule: 'LARANGAN MUTLAK: Nifedipin OROS tidak boleh digerus/lewat NGT (Dose Dumping!)',
      },
      {
        topic: 'Interaksi Mayor Statin & Makrolida / Warfarin & AINS',
        keywords: ['simvastatin', 'klaritromisin', 'warfarin', 'ibuprofen', 'drp', 'interaksi', 'rabdomiolisis'],
        content: 'Simvastatin + Klaritromisin: Interaksi MAYOR (kontraindikasi). Klaritromisin adalah inhibitor kuat CYP3A4 yang meningkatkan kadar simvastatin plasma secara drastis -> risiko miopati berat & rabdomiolisis. Solusi: Ganti antibiotik ke Azitromisin (tidak menghambat CYP3A4) atau hentikan sementara simvastatin / ganti ke pravastatin/rosuvastatin.',
        formulaOrRule: 'Simvastatin + Klaritromisin = Kontraindikasi (CYP3A4) -> Ganti Azitromisin',
      },
      {
        topic: 'Penyesuaian Dosis Ginjal (CKD / eGFR) & Obat Nefrotoksik',
        keywords: ['ckd', 'ginjal', 'egfr', 'kreatinin', 'metformin', 'ains', 'nefrotoksik', 'visite'],
        content: 'Pasien CKD dengan eGFR < 30 mL/min/1,73m²: Metformin dikontraindikasikan (risiko asidosis laktat), AINS (Ketorolak/Ibuprofen/Meloksikam) harus dihentikan karena memperburuk perfusi ginjal (nefrotoksik). Alternatif nyeri aman ginjal: Parasetamol; alternatif DM: Insulin atau Linagliptin.',
        formulaOrRule: 'eGFR < 30: Stop Metformin & AINS -> Pertimbangkan Insulin/Linagliptin & Parasetamol',
      },
      {
        topic: 'Teknik Penggunaan Inhaler MDI (Ventolin) & Insulin Pen',
        keywords: ['ventolin', 'inhaler', 'mdi', 'insulin', 'pen', 'konseling', 'teach-back'],
        content: 'Inhaler MDI: (1) Buka tutup & kocok 3–5 kali, (2) Hembuskan napas perlahan, (3) Tempelkan mouthpiece di antara bibir, (4) Tekan kanister bersamaan saat menarik napas dalam perlahan, (5) Tahan napas 10 detik, (6) Kumur jika mengandung kortikosteroid. Insulin Pen: Priming 2 unit, cubit kulit (perut/paha/lengan, rotasi lokasi), suntik 90°, tahan 10 detik sebelum cabut, simpan pen baru di kulkas 2–8°C, pen terpakai di suhu ruang maks 28 hari.',
      },
    ],
  },
  {
    id: 'naranjo_meso',
    shortName: 'Algoritma Naranjo & MESO',
    fullName: 'Algoritma Naranjo, Kausalitas WHO & Manajemen Efek Samping Kemoterapi',
    category: 'Algoritma MESO',
    templates: [9],
    entries: [
      {
        topic: 'Skoring Algoritma Naranjo (Penilaian Kausalitas ESO)',
        keywords: ['naranjo', 'meso', 'kausalitas', 'doksorubisin', '5-fu', 'anemia', 'mielosupresi', 'kardiotoksisitas'],
        content: 'Kategori Skor Naranjo: >= 9 (Sangat Mungkin / Definite), 5–8 (Mungkin / Probable), 1–4 (Cukup Mungkin / Possible), <= 0 (Ragu-ragu / Doubtful). Kasus Doksorubisin + 5-FU dengan keluhan lemas, pucat, pusing 2 minggu pascakemoterapi: mengarah pada Mielosupresi (Anemia / Neutropenia / Trombositopenia, nadir 10–14 hari) serta risiko Kardiotoksisitas kumulatif Doksorubisin.',
        formulaOrRule: 'Skor Naranjo 5–8 = Probable | Monitoring: Hb, Leukosit/ANC, Trombosit, LVEF/EKG',
      },
      {
        topic: 'Pelaporan Form MESO Kuning ke BPOM',
        keywords: ['form meso', 'bpom', 'pelaporan', 'efek samping'],
        content: 'Apoteker wajib mendokumentasikan identitas pasien, manifestasi ESO, obat dicurigai (dosis, rute, tanggal mulai), skor Naranjo, tindakan yang diambil, serta melaporkan ke Pusat Farmakovigilans/MESO Nasional (BPOM) dan menyampaikan rekomendasi ke dokter onkologi.',
      },
    ],
  },
  {
    id: 'regulasi_distribusi',
    shortName: 'PMK 3/2015, CDOB & Limbah B3',
    fullName: 'Regulasi Pengadaan (RKO/ROP), Pemusnahan Obat & Limbah Medis B3',
    category: 'Regulasi Distribusi & Limbah',
    templates: [4, 5],
    entries: [
      {
        topic: 'Rumus Perencanaan RKO & Reorder Point (ROP)',
        keywords: ['rko', 'rop', 'reorder point', 'safety stock', 'lead time', 'captopril', 'amlodipin', 'pbf', 'cdob'],
        content: 'Kebutuhan Pemesanan RKO = (Pemakaian rata-rata × Periode) + Safety Stock + (Pemakaian × Lead Time) - Sisa Stok. Reorder Point (ROP) = (Pemakaian rata-rata per hari × Lead Time) + Safety Stock. Kualifikasi PBF: Wajib memiliki izin PBF aktif dan Sertifikat CDOB (Cara Distribusi Obat yang Baik) yang masih berlaku.',
        formulaOrRule: 'ROP = (d × L) + SS | Pesan = Kebutuhan + SS + Lead Time - Sisa Stok',
      },
      {
        topic: 'Pemusnahan Obat & Saksi Resmi (PMK 3 Tahun 2015 & PMK 73/2016)',
        keywords: ['pemusnahan', 'saksi', 'berita acara', 'narkotika', 'psikotropika', 'ed', 'rusak', 'bocor'],
        content: 'Pemusnahan Obat Rusak/ED selain Narkotika/Psikotropika di Apotek/IFRS dilakukan oleh Apoteker dan disaksikan oleh tenaga kefarmasian lain yang memiliki SIP/STR (atau perwakilan Dinkes/IFRS), dibuat Berita Acara Pemusnahan. Untuk Narkotika/Psikotropika: wajib disaksikan oleh petugas Dinas Kesehatan Kabupaten/Kota dan/atau Balai Besar/Balai POM.',
        formulaOrRule: 'Narkotika/Psikotropika: Saksi Dinkes/BPOM | Obat Keras/Bebas ED: Apoteker + Tenaga Kefarmasian',
      },
      {
        topic: 'Klasifikasi 5 Warna Kantong Limbah Medis B3 (PermenLHK P.56/2015)',
        keywords: ['limbah', 'kuning', 'cokelat', 'ungu', 'merah', 'hitam', 'safety box', 'sitotoksik'],
        content: 'Kuning = Limbah infeksius & patologis (kasa berdarah, sarung tangan terkontaminasi, set infus bekas, masker medis). Cokelat = Limbah kimia & farmasi (obat kedaluwarsa, tablet/sirup/ampul rusak). Ungu = Limbah sitotoksik (sisa doksorubisin, vinkristin, 5-FU, siklofosfamid). Merah = Limbah radioaktif. Hitam = Limbah domestik non-medis (dus luar bersih, kertas, plastik non-kontaminasi). Safety Box Kuning = Benda tajam (spuit, jarum, pecahan ampul).',
        formulaOrRule: 'Kuning: Infeksius | Cokelat: Farmasi | Ungu: Sitotoksik | Merah: Radioaktif | Hitam: Domestik | Safety Box: Tajam',
      },
    ],
  },
];

export const BADGE_DEFINITIONS: BadgeDef[] = [
  {
    id: 'ahli_kie',
    title: 'Ahli KIE & Konseling',
    description: 'Menggali clue tersembunyi pasien via dialog/mikrofon dan melakukan edukasi lengkap + teach-back.',
    competency: 'komunikasi_efektif',
    requirement: 'Skor Komunikasi >= 80% pada station konseling/swamedikasi',
  },
  {
    id: 'zero_drp',
    title: 'Zero DRP Klinis',
    description: 'Berhasil mendeteksi DRP kritis (interaksi mayor / NGT-OROS / CKD) dan merekomendasikan solusi ke DPJP.',
    competency: 'penetapan_masalah',
    requirement: 'Selesaikan station Skrining/DRP dengan skor >= 80%',
  },
  {
    id: 'aseptis_pro',
    title: 'Aseptis Pro LAF',
    description: 'Mengenakan APD steril berurutan dan menyelesaikan teknik aseptis/rekonstitusi tanpa kesalahan.',
    competency: 'sikap_profesional',
    requirement: 'Cuci tangan + APD tepat pada station Produksi Steril / Compounding',
  },
  {
    id: 'detektif_stabilitas',
    title: 'Detektif Stabilitas ICH',
    description: 'Lulus ACC Penguji Tahap 1 dan menetapkan umur simpan studi stabilitas Zona IVb dengan tepat.',
    competency: 'penyelesaian_masalah',
    requirement: 'ACC Penguji & selesaikan Worksheet 2 pada Template 1',
  },
  {
    id: 'penjaga_mutu_qc',
    title: 'Penjaga Mutu QC/QA',
    description: 'Menghitung kadar HPLC/Spektro/LOD/Disolusi dengan presisi dan menetapkan keputusan mutu tepat.',
    competency: 'penyelesaian_masalah',
    requirement: 'Skor >= 80% pada station Laboratorium QC (Template 3)',
  },
  {
    id: 'manajer_logistik',
    title: 'Manajer Logistik CDOB',
    description: 'Menghitung RKO/ROP akurat serta memilih PBF bersertifikat CDOB yang eligible.',
    competency: 'pencatatan_pelaporan',
    requirement: 'Skor >= 80% pada station Perencanaan/Pengadaan (Template 4)',
  },
  {
    id: 'patuh_regulasi',
    title: 'Patuh Regulasi & Limbah B3',
    description: 'Memilah obat layak vs rusak/ED atau 5 warna limbah medis dengan akurat beserta berita acara resmi.',
    competency: 'sikap_profesional',
    requirement: 'Skor >= 80% pada station Pemusnahan/Limbah (Template 5)',
  },
];

export function getLevelFromXp(xp: number): { level: number; title: string; nextLevelXp: number; progressPercent: number } {
  const tiers = [
    { level: 1, minXp: 0, title: 'Mahasiswa Profesi Apoteker' },
    { level: 2, minXp: 250, title: 'Koas Farmasi Klinis' },
    { level: 3, minXp: 600, title: 'Kandidat UKMPPAI Siap Uji' },
    { level: 4, minXp: 1100, title: 'Apoteker Muda Kompeten' },
    { level: 5, minXp: 1800, title: 'Master OSCE UKMPPAI' },
  ];
  let current = tiers[0];
  let next = tiers[1];
  for (let i = 0; i < tiers.length; i++) {
    if (xp >= tiers[i].minXp) {
      current = tiers[i];
      next = tiers[i + 1] ?? { level: 5, minXp: 2500, title: 'Master OSCE UKMPPAI' };
    }
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progressPercent = Math.min(100, Math.round(((xp - current.minXp) / span) * 100));
  return { level: current.level, title: current.title, nextLevelXp: next.minXp, progressPercent };
}

export const INITIAL_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'lb-1',
    name: 'apt. Nadia Kusuma',
    avatarColor: '#0F766E',
    day: 3,
    scorePercent: 94,
    xp: 1480,
    levelTitle: 'Apoteker Muda Kompeten',
    badgesCount: 6,
    date: '25 Nov 2026',
  },
  {
    id: 'lb-2',
    name: 'Raka Pratama, S.Farm',
    avatarColor: '#0369A1',
    day: 1,
    scorePercent: 89,
    xp: 1210,
    levelTitle: 'Apoteker Muda Kompeten',
    badgesCount: 5,
    date: '25 Nov 2026',
  },
  {
    id: 'lb-3',
    name: 'Siti Rahmawati, S.Farm',
    avatarColor: '#7C3AED',
    day: 2,
    scorePercent: 86,
    xp: 980,
    levelTitle: 'Kandidat UKMPPAI Siap Uji',
    badgesCount: 4,
    date: '24 Nov 2026',
  },
  {
    id: 'lb-4',
    name: 'Dimas Aditya, S.Farm',
    avatarColor: '#B45309',
    day: 1,
    scorePercent: 81,
    xp: 790,
    levelTitle: 'Kandidat UKMPPAI Siap Uji',
    badgesCount: 3,
    date: '24 Nov 2026',
  },
];
