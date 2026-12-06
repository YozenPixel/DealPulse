/**
 * The HTTP contract between the API and the web application. Types only: always
 * import them with `import type`, nothing exists at run time.
 */

export interface PricePoint {
  /** ISO UTC timestamp of the observation. */
  date: string;
  price: number;
}

export interface ProductOffer {
  id: string;
  merchant: string;
  url: string | null;
  currency: string;
  price: number | null;
  inStock: boolean;
  /** ISO timestamp of the latest recorded reading, if any. */
  lastSeenAt: string | null;
  lastCheckedAt: string | null;
  /** Whether the latest price is within the current freshness window. */
  priceIsFresh: boolean;
}

export interface StaleOffer {
  id: string;
  productId: string;
  sku: string;
  name: string;
  category: string;
  merchant: string;
  url: string;
  priceSelector: string | null;
  currency: string;
  lastCheckedAt: string | null;
}

export interface StaleOffersResponse {
  offers: StaleOffer[];
}

export interface Product {
  id: string;
  name: string;
  category: string;
  imageUrl?: string | null;
  /** Best verified current price, or null if no offer qualifies. */
  price: number | null;
  /** Change over the returned history, in percent. */
  trend: number;
  priceHistory: PricePoint[];
}

/** `GET /products/:id` */
export interface ProductDetail extends Product {
  bestOfferId: string | null;
  offers: ProductOffer[];
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** `GET /products` */
export interface ProductListResponse {
  products: Product[];
  pagination: Pagination;
}

/** `POST /alerts` */
export interface CreateAlertPayload {
  email: string;
  /** A product identifier, or "general". */
  productId: string;
  /** Accepted for compatibility; the API uses its own product name. */
  productName?: string;
  targetPrice?: number;
}

/** Answer of the alert routes. */
export interface AlertResponse {
  ok: boolean;
  message: string;
}
