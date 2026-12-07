import { syncStaleOffers } from './sync';

async function main() {
  const limit = Number(process.env.SYNC_LIMIT ?? '25') || 25;
  const report = await syncStaleOffers({ limit });
  console.log(
    `[crawler-service] Sync finished: checked=${report.checked}, ingested=${report.ingested}, failed=${report.failed}`,
  );
}

main().catch((error) => {
  console.error('[crawler-service] Sync failed:', error);
  process.exit(1);
});
