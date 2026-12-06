import { createHmac } from 'node:crypto';
import type { StaleOffer } from '@dealpulse/contracts';
import type { OfferAdapter, OfferCheckOutput } from './adapter';

export interface AliExpressConfig {
  appKey?: string;
  appSecret?: string;
  trackingId?: string;
  gatewayUrl?: string;
  fetchImpl?: typeof fetch;
}

const ALIEXPRESS_HOST = /(^|\.)aliexpress\.[a-z.]+$/i;
const PRODUCT_ID_RE = /\/item\/(\d+)\.html/i;

export function extractAliExpressProductId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!ALIEXPRESS_HOST.test(parsed.hostname)) return null;
    const match = PRODUCT_ID_RE.exec(parsed.pathname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function signTopRequest(
  params: Record<string, string>,
  secret: string,
): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}${params[key]}`)
    .join('');
  return createHmac('sha256', secret)
    .update(sorted)
    .digest('hex')
    .toUpperCase();
}

/**
 * Adapter for AliExpress Affiliate / Open Platform API.
 * Avoids fragile scraping and anti-bot blocks on AliExpress URLs when
 * ALIEXPRESS_APP_KEY and ALIEXPRESS_APP_SECRET are configured.
 */
export class AliExpressAdapter implements OfferAdapter {
  readonly name = 'aliexpress-api';
  private readonly fetchImpl: typeof fetch;
  private readonly gatewayUrl: string;

  constructor(private readonly config: AliExpressConfig = {}) {
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.gatewayUrl =
      config.gatewayUrl ?? 'https://api-sg.aliexpress.com/sync';
  }

  supports(offer: StaleOffer): boolean {
    try {
      const host = new URL(offer.url).hostname;
      return ALIEXPRESS_HOST.test(host);
    } catch {
      return false;
    }
  }

  async fetchOffer(offer: StaleOffer): Promise<OfferCheckOutput> {
    const appKey = this.config.appKey ?? process.env.ALIEXPRESS_APP_KEY;
    const appSecret = this.config.appSecret ?? process.env.ALIEXPRESS_APP_SECRET;
    if (!appKey || !appSecret) {
      throw new Error(
        'ALIEXPRESS_APP_KEY and ALIEXPRESS_APP_SECRET are required for AliExpress API sync',
      );
    }

    const productId = extractAliExpressProductId(offer.url);
    if (!productId) {
      throw new Error(`Could not extract AliExpress product id from offer #${offer.id}`);
    }

    const params: Record<string, string> = {
      method: 'aliexpress.affiliate.productdetail.get',
      app_key: appKey,
      sign_method: 'sha256',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      format: 'json',
      v: '2.0',
      product_ids: productId,
      target_currency: 'EUR',
      target_language: 'FR',
      ...(this.config.trackingId || process.env.ALIEXPRESS_TRACKING_ID
        ? {
            tracking_id:
              this.config.trackingId ?? process.env.ALIEXPRESS_TRACKING_ID!,
          }
        : {}),
    };
    params.sign = signTopRequest(params, appSecret);

    const url = new URL(this.gatewayUrl);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    const response = await this.fetchImpl(url.toString());
    if (!response.ok) {
      throw new Error(`AliExpress API responded ${response.status}`);
    }

    const payload = (await response.json()) as {
      aliexpress_affiliate_productdetail_get_response?: {
        resp_result?: {
          result?: {
            products?: {
              product?: Array<{
                product_title?: string;
                product_main_image_url?: string;
                target_sale_price?: string;
                target_original_price?: string;
                evaluate_rate?: string;
              }>;
            };
          };
        };
      };
    };

    const item =
      payload.aliexpress_affiliate_productdetail_get_response?.resp_result
        ?.result?.products?.product?.[0];

    if (!item) {
      return { price: 0, inStock: false };
    }

    const rawPrice = Number(
      item.target_sale_price ?? item.target_original_price,
    );
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      return { price: 0, inStock: false };
    }

    return {
      price: rawPrice,
      inStock: true,
      name: item.product_title?.slice(0, 200),
      imageUrl: item.product_main_image_url,
    };
  }
}
