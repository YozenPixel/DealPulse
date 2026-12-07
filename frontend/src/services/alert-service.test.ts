import { describe, it, expect, vi, afterEach } from 'vitest';
import { createPriceAlert } from './alert-service';

const payload = { email: 'a@example.com', productId: '1', productName: 'X' };

describe('createPriceAlert', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects when the API refuses the alert', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    await expect(createPriceAlert(payload)).rejects.toThrow('429');
  });

  it('rejects when the API is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(createPriceAlert(payload)).rejects.toThrow('fetch failed');
  });
});
