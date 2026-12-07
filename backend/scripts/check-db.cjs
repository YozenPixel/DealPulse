// Read-only diagnosis of the database targeted by DATABASE_URL.
// Run before `prisma migrate` to choose between deploy, baseline or reset.
const path = require('node:path');
const fs = require('node:fs');
const { execSync } = require('node:child_process');
const root = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(root, '.env'), quiet: true });
const { Client } = require('pg');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const target = new URL(process.env.DATABASE_URL);
  const schema = target.searchParams.get('schema') || 'public';
  console.log(`Base : ${target.host}${target.pathname} (schéma ${schema})`);

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  let tables;
  let applied = [];
  try {
    await client.query('BEGIN READ ONLY');
    const result = await client.query(
      'select table_name from information_schema.tables where table_schema = $1 order by 1',
      [schema],
    );
    tables = result.rows.map((row) => row.table_name);

    for (const table of tables.filter((t) => t !== '_prisma_migrations')) {
      const count = await client.query(
        `select count(*)::int as n from "${schema}"."${table}"`,
      );
      console.log(`  ${table} : ${count.rows[0].n} ligne(s)`);
    }
    if (tables.includes('_prisma_migrations')) {
      const rows = await client.query(
        `select migration_name from "${schema}"."_prisma_migrations"
         where finished_at is not null and rolled_back_at is null`,
      );
      applied = rows.rows.map((row) => row.migration_name);
    }
    await client.query('ROLLBACK');
  } finally {
    await client.end();
  }

  const local = fs
    .readdirSync(path.join(root, 'prisma', 'migrations'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const pending = local.filter((name) => !applied.includes(name));
  const userTables = tables.filter((t) => t !== '_prisma_migrations');

  if (userTables.length === 0) {
    console.log('\nBase vide. Exécutez : npm run db:deploy');
    return;
  }

  const diff = execSync(
    'npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script',
    { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] },
  ).toString();
  const upToDate = diff.includes('This is an empty migration');
  console.log(`\nMigrations appliquées : ${applied.length}/${local.length}`);
  console.log(`Écart avec schema.prisma : ${upToDate ? 'aucun' : 'oui'}`);
  if (!upToDate) console.log(diff);

  if (pending.length === 0 && upToDate) {
    console.log('Base à jour, rien à faire.');
  } else if (applied.length > 0) {
    console.log('Historique présent. Exécutez : npm run db:deploy');
  } else if (upToDate) {
    console.log('Schéma à jour sans historique (créé par db push).');
    console.log('Déclarez la référence, sans toucher aux données :');
    for (const name of local) {
      console.log(`  npx prisma migrate resolve --applied ${name}`);
    }
  } else {
    console.log('Schéma différent et sans historique.');
    console.log('Sauvegardez la base (pg_dump) avant toute action, puis comparez');
    console.log('le SQL ci-dessus : ne déclarez appliquées que les migrations déjà présentes.');
  }
}

main().catch((error) => {
  console.error(`Diagnostic impossible : ${error.message}`);
  process.exit(1);
});
