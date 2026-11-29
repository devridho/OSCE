# OSCE Backend — Database (PostgreSQL + Prisma)

Bagian **Gilang (Database Engineer)**. Stack: PostgreSQL 19 + Prisma 6.19.3, multi-schema.

## Struktur folder (schema di DB)

| Folder | Isi tabel |
|---|---|
| `auth` | `users` |
| `master` | `drug_bank`, `reference_books`, `templates`, `competencies` |
| `exam` | `exam_days`, `station_cases`, `station_items`, `case_references`, `npc_dialog_nodes`, `rubric_criteria` |
| `attempt` | `exam_attempts`, `station_submissions`, `action_logs`, `audio_transcripts` |
| `gamification` | `badges`, `user_badges` |
| `public` | kosong (dipakai Prisma untuk `_prisma_migrations`) |

Total 17 tabel + 9 enum. Mapping schema ada di `prisma/schema.prisma` lewat `@@schema("...")`.

## Setup pertama kali

```bash
cd backend
npm install
cp .env.example .env          # lalu isi DATABASE_URL sendiri
npx prisma db push            # bikin schema + tabel
npm run db:seed               # Lampiran A (60 obat), D (10 referensi), T1-T10
```

`.env` **jangan pernah di-commit**. Format:

```
DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/osce?schema=public"
```

## Port (jangan tabrakan)

| Service | Port | Catatan |
|---|---|---|
| Frontend (Vite) | **3000** | `vite.config.ts` script dev sudah pakai `--port=3000` |
| Backend API | **3001** | `PORT=3001` di `.env` |
| Prisma Studio | 5555 | `npm run db:studio` |
| PostgreSQL | 5432 | service `postgresql-x64-19` |

Frontend memanggil API di `http://localhost:3001`, dan `CORS_ORIGIN` harus memuat `http://localhost:3000`.

## Perintah harian

| Perintah | Fungsi |
|---|---|
| `npm run db:studio` | Prisma Studio di http://localhost:5555 (daftar model rata, tanpa folder) |
| `npm run db:verify` | Cek 17 tabel per folder + jumlah baris |
| `npm run db:push` | Sinkron `schema.prisma` → DB |
| `npm run db:seed` | Isi ulang data seed |
| `npm run db:reset` | Hapus semua tabel, push ulang, seed ulang |

Lihat tabel dalam bentuk **folder**: pakai DBeaver (`C:\Users\HP\Tools\dbeaver\dbeaver.exe`) → `Databases > osce > Schemas > auth / master / exam / attempt / gamification`.

Query manual (psql/pgAdmin) wajib prefix schema:

```sql
SELECT * FROM master.drug_bank;
```

## Kontrak yang disepakati tim (jangan diubah tanpa bilang)

- Enum kondisi visual obat: `GOOD, DAMAGED, LEAKING, EXPIRED, BROKEN_SEAL, PRECIPITATE`
- Enum animasi NPC: `IDLE, TALK_LIPSYNC`
- Timer 3 fase: `READ 60s → WORK 540s → MOVE 60s`
- Tipe station: `CLINICAL_INTERVIEW, TECHNICAL_LAB, ADMINISTRATIVE, BREAK`
- Ambang lulus rekap: 60% (SANGAT BAIK ≥80, BAIK ≥70, CUKUP ≥60)

## Catatan versi

Prisma **6.19.3** dipakai sengaja: Prisma 7 menghapus `url = env("DATABASE_URL")` dari schema dan mewajibkan `prisma.config.ts`. Jangan upgrade tanpa migrasi konfigurasi.

Seed pakai `node prisma/seed.js` (bukan ts-node) karena TypeScript 7 bikin ts-node crash `Cannot read properties of undefined (reading 'fileExists')`.
