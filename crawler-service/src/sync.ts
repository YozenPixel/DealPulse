import type { StaleOffer, StaleOffersResponse } from "@dealpulse/contracts";
import { assertSafeApiUrl } from "./url-guard";
import type { OfferAdapter } from "./adapters/adapter";
import { AliExpressAdapter } from "./adapters/aliexpress-adapter";
import { PlaywrightAdapter } from "./adapters/playwright-adapter";

export interface SyncOptions {
  apiUrl?: string;
  apiKey?: string;
  limit?: number;
  adapters?: OfferAdapter[];
  fetchImpl?: typeof fetch;
}

export interface SyncReport {
  checked: number;
  ingested: number;
  failed: number;
}

function pickAdapter(
  offer: StaleOffer,
  adapters: OfferAdapter[],
): OfferAdapter | undefined {
  return adapters.find((adapter) => adapter.supports(offer));
}

export async function syncStaleOffers(
  options: SyncOptions = {},
): Promise<SyncReport> {
  const apiUrl =
    options.apiUrl ?? process.env.API_URL ?? "http://localhost:4000";
  const apiKey =
    options.apiKey ?? process.env.CRAWLER_API_KEY ?? process.env.ADMIN_API_KEY;
  const limit = options.limit ?? 25;
  const fetchImpl = options.fetchImpl ?? fetch;
  const adapters = options.adapters ?? [
    new AliExpressAdapter({ fetchImpl }),
    new PlaywrightAdapter(),
  ];

  assertSafeApiUrl(apiUrl, Boolean(apiKey));
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(apiKey ? { "x-api-key": apiKey } : {}),
  };

  const staleRes = await fetchImpl(`${apiUrl}/offers/stale?limit=${limit}`, {
    headers,
  });
  if (!staleRes.ok) {
    throw new Error(`Failed to fetch stale offers (${staleRes.status})`);
  }

  const { offers } = (await staleRes.json()) as StaleOffersResponse;
  if (!Array.isArray(offers) || offers.length === 0) {
    return { checked: 0, ingested: 0, failed: 0 };
  }

  const batch: Array<Record<string, unknown>> = [];
  let failed = 0;

  for (const offer of offers) {
    const adapter = pickAdapter(offer, adapters);
    if (!adapter) {
      failed++;
      continue;
    }

    try {
      const result = await adapter.fetchOffer(offer);
      if (result.price <= 0) {
        await fetchImpl(`${apiUrl}/offers/${offer.id}/check-failed`, {
          method: "POST",
          headers,
          body: JSON.stringify({ error: "Out of stock or price unavailable" }),
        });
        failed++;
        continue;
      }

      batch.push({
        sku: offer.sku,
        name: result.name || offer.name,
        category: offer.category,
        ...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
        price: result.price,
        merchant: offer.merchant,
        url: offer.url,
        ...(offer.priceSelector ? { priceSelector: offer.priceSelector } : {}),
        currency: offer.currency,
        inStock: result.inStock,
      });
    } catch (error) {
      failed++;
      const message =
        error instanceof Error ? error.message : "Offer sync failed";
      await fetchImpl(`${apiUrl}/offers/${offer.id}/check-failed`, {
        method: "POST",
        headers,
        body: JSON.stringify({ error: message.slice(0, 300) }),
      });
    }
  }

  if (batch.length > 0) {
    const ingestRes = await fetchImpl(`${apiUrl}/products/ingest`, {
      method: "POST",
      headers,
      body: JSON.stringify(batch),
    });
    if (!ingestRes.ok) {
      throw new Error(`Failed to ingest synced offers (${ingestRes.status})`);
    }
  }

  return {
    checked: offers.length,
    ingested: batch.length,
    failed,
  };
}
