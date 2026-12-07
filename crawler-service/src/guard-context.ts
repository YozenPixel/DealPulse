import type { BrowserContext } from 'playwright';

export type UrlCheck = (url: string) => Promise<void>;

const MAX_REDIRECTS = 5;

/**
 * Checks every request of the page before it leaves: navigations, resources and
 * each redirect hop. WebSockets are closed.
 */
export async function guardContext(context: BrowserContext, check: UrlCheck) {
  await context.routeWebSocket(/.*/, (socket) => void socket.close());

  await context.route('**/*', async (route) => {
    try {
      let url = route.request().url();
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        await check(url);
        // The browser would follow redirects unchecked: follow them here
        const response = await route.fetch({ url, maxRedirects: 0 });
        const location = response.headers()['location'];
        const status = response.status();
        if (status < 300 || status >= 400 || !location) {
          return await route.fulfill({ response });
        }
        url = new URL(location, url).toString();
      }
      await route.abort('blockedbyclient');
    } catch {
      await route.abort('blockedbyclient').catch(() => undefined);
    }
  });
}
