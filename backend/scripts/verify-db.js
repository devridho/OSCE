// Cek isi DB per folder (schema): daftar tabel + jumlah baris.
// Pakai: npm run db:verify
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const FOLDERS = ["auth", "master", "exam", "attempt", "gamification", "public"];

async function main() {
  for (const schema of FOLDERS) {
    const tables = await prisma.$queryRawUnsafe(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = $1 AND table_type = 'BASE TABLE'
       ORDER BY table_name`,
      schema
    );
    console.log(`\n[${schema}] ${tables.length} tabel`);
    for (const t of tables) {
      const name = t.table_name;
      const rows = await prisma.$queryRawUnsafe(
        `SELECT count(*)::int AS n FROM "${schema}"."${name}"`
      );
      console.log(`  - ${name.padEnd(24)} ${String(rows[0].n).padStart(6)} baris`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
