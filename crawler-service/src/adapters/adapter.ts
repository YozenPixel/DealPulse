import type { StaleOffer } from '@dealpulse/contracts';

export interface OfferCheckOutput {
  price: number;
  inStock: boolean;
  name?: string;
  imageUrl?: string;
}

export interface OfferAdapter {
  readonly name: string;
  supports(offer: StaleOffer): boolean;
  fetchOffer(offer: StaleOffer): Promise<OfferCheckOutput>;
}
