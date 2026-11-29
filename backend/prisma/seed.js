const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Lampiran A: Bank Obat (35 Kategori)...');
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

  console.log('Seeding Lampiran D: Referensi Digital...');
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

  console.log('Seeding Templates T1-T10...');
  const templates = [
    { code: 'T1', name: 'Edukasi & Konseling', type: 'CLINICAL_INTERVIEW', setting: 'Ruang Konseling' },
    { code: 'T2', name: 'Pemusnahan & Pelaporan', type: 'ADMINISTRATIVE', setting: 'Gudang Farmasi' },
    { code: 'T3', name: 'Swamedikasi', type: 'CLINICAL_INTERVIEW', setting: 'Area Swalayan Apotek' },
    { code: 'T4', name: 'Analisis Instrumen', type: 'TECHNICAL_LAB', setting: 'Lab QC' },
    { code: 'T5', name: 'Istirahat', type: 'BREAK', setting: 'Ruang Tunggu' },
    { code: 'T6', name: 'Stabilitas & BUD', type: 'TECHNICAL_LAB', setting: 'Area Compounding' },
    { code: 'T7', name: 'Compounding & Dispensing', type: 'TECHNICAL_LAB', setting: 'Ruang Racik' },
    { code: 'T8', name: 'Manajemen Logistik', type: 'ADMINISTRATIVE', setting: 'Gudang / PBF' },
    { code: 'T9', name: 'Uji Disolusi', type: 'TECHNICAL_LAB', setting: 'Unit Disolusi' },
    { code: 'T10', name: 'Skrining & Interaksi', type: 'CLINICAL_INTERVIEW', setting: 'Meja Penyerahan Obat' }
  ];
  for (const t of templates) {
    await prisma.template.create({
      data: {
        ...t,
        npcRoles: t.type === 'BREAK' ? [] : [{ role: 'PATIENT', label: 'Pasien' }, { role: 'EXAMINER', label: 'Asesor' }],
        description: `Template untuk station ${t.name}`
      }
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
