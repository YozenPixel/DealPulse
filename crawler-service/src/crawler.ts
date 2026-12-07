import { chromium } from "playwright";
import { assertEuro, parsePrice } from "./parse-price";
import { assertPublicUrl, assertSafeApiUrl } from "./url-guard";
import { guardContext, type UrlCheck } from "./guard-context";

export interface ScrapeResult {
  sku: string;
  price: number;
  currency: "EUR";
  name: string;
  /** Host name of the page: one offer per merchant. */
  merchant: string;
  url: string;
}

const DEFAULT_SELECTOR = ".product-price, [data-price], .price";

export class WebCrawler {
  constructor(private readonly checkUrl: UrlCheck = assertPublicUrl) {}

  /** The SKU is required: guessing it from the URL could hit another product. */
  async scrapeProduct(
    url: string,
    sku: string,
    selector: string = DEFAULT_SELECTOR,
  ): Promise<ScrapeResult> {
    if (!sku.trim()) throw new Error("A SKU is required");
    await this.checkUrl(url);
    const browser = await chromium.launch({ headless: true });

    try {
      const context = await browser.newContext({ serviceWorkers: "block" });
      await guardContext(context, this.checkUrl);
      const page = await context.newPage();
      await page.goto(url, { waitUntil: "domcontentloaded" });

      const priceElement = await page.waitForSelector(selector, {
        timeout: 5000,
      });
      const priceText = await priceElement.innerText();
      assertEuro(priceText);
      const name = (await page.title()).slice(0, 200) || "Unknown Product";

      return {
        sku,
        price: parsePrice(priceText),
        currency: "EUR",
        name,
        merchant: new URL(url).hostname.replace(/^www\./, ""),
        url,
      };
    } catch (error) {
      console.error(`Error scraping ${url}:`, error);
      throw error;
    } finally {
      await browser.close();
    }
  }

  async scrapeAndIngest(
    url: string,
    sku: string,
    apiUrl: string = process.env.API_URL ?? "http://localhost:4000",
    selector?: string,
  ) {
    const apiKey = process.env.CRAWLER_API_KEY ?? process.env.ADMIN_API_KEY;
    assertSafeApiUrl(apiUrl, Boolean(apiKey));
    const result = await this.scrapeProduct(url, sku, selector);
    const response = await fetch(`${apiUrl}/products/ingest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { "x-api-key": apiKey } : {}),
      },
      body: JSON.stringify([{ ...result, priceSelector: selector }]),
    });

    if (!response.ok) {
      throw new Error(`Failed to ingest product price (${response.status})`);
    }

    return response.json();
  }
}
