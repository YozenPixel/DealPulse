import type { StaleOffer } from '@dealpulse/contracts';
import { WebCrawler } from '../crawler';
import type { OfferAdapter, OfferCheckOutput } from './adapter';

/** Generic Playwright adapter for storefronts without a dedicated partner API. */
export class PlaywrightAdapter implements OfferAdapter {
  readonly name = 'playwright';

  constructor(private readonly crawler: WebCrawler = new WebCrawler()) {}

  supports(): boolean {
    return true;
  }

  async fetchOffer(offer: StaleOffer): Promise<OfferCheckOutput> {
    const result = await this.crawler.scrapeProduct(
      offer.url,
      offer.sku,
      offer.priceSelector ?? undefined,
    );
    return {
      price: result.price,
      inStock: true,
      name: result.name,
    };
  }
}
