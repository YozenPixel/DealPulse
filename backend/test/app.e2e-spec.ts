import { createApp } from './../src/app';
import { validateEnvironment } from './../src/common/config/env.validation';
import { PrismaService } from './../src/prisma/prisma.service';
import { MAX_BODY_BYTES } from './../src/common/http/validation';

const KEY = 'e2e-test-key-0123456789';
const ORIGIN = 'http://localhost:3000';

const prisma = {
  $executeRaw: jest.fn(),
  $transaction: jest.fn((run: (tx: unknown) => unknown): unknown =>
    run(prisma),
  ),
  product: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  offer: { findMany: jest.fn(), updateMany: jest.fn() },
  outboxEmail: { create: jest.fn(), findMany: jest.fn() },
  priceAlert: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    deleteMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

describe('Production API exposure', () => {
  const production = {
    NODE_ENV: 'production',
    ALLOWED_HOSTS: 'api.example.com',
    CORS_ORIGIN: 'https://app.example.com',
    FRONTEND_URL: 'https://app.example.com',
    ALERT_TOKEN_SECRET: 's'.repeat(32),
    MAIL_TRANSPORT: 'resend',
    RESEND_API_KEY: 'test-key',
    MAIL_FROM: 'alerts@example.com',
  };
  const admin = 'a'.repeat(32);
  const crawler = 'c'.repeat(32);
  const build = (config: Record<string, string>) =>
    createApp(
      validateEnvironment({ ...production, ...config }),
      prisma as unknown as PrismaService,
    ).app;
  const headers = (key: string) => ({
    Host: 'api.example.com',
    'x-api-key': key,
    'Content-Type': 'application/json',
  });

  it.each([
    ['GET', '/alerts/history'],
    ['GET', '/alerts'],
    ['GET', '/offers/stale'],
    ['POST', '/products/ingest'],
    ['POST', '/alerts'],
  ])('does not expose %s %s on the public deployment', async (method, path) => {
    const response = await build({}).request(path, {
      method,
      headers: headers(admin),
    });
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('isolates the crawler and operator credentials', async () => {
    const app = build({
      API_EXPOSURE: 'internal',
      HOST: '127.0.0.1',
      ADMIN_API_KEY: admin,
      CRAWLER_API_KEY: crawler,
    });
    expect(
      (await app.request('/alerts/history', { headers: headers(crawler) }))
        .status,
    ).toBe(401);
    expect(
      (await app.request('/offers/stale', { headers: headers(admin) })).status,
    ).toBe(401);
    prisma.offer.findMany.mockResolvedValueOnce([]);
    expect(
      (await app.request('/offers/stale', { headers: headers(crawler) }))
        .status,
    ).toBe(200);
  });
});

describe('API security (e2e)', () => {
  const { app } = createApp(
    validateEnvironment({ CORS_ORIGIN: ORIGIN }),
    prisma as unknown as PrismaService,
  );

  const req = (
    path: string,
    init: RequestInit & { headers?: Record<string, string> } = {},
  ) =>
    app.request(path, {
      ...init,
      headers: { Host: 'localhost', ...init.headers },
    });

  const jsonPost = (
    path: string,
    body: unknown,
    headers: Record<string, string> = {},
  ) =>
    req(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  const alert = {
    email: 'Victim@Example.com',
    productId: '1',
    productName: 'Click http://evil.test',
  };

  beforeAll(() => {
    process.env.ADMIN_API_KEY = KEY;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.product.findUnique.mockResolvedValue({ name: 'Real name' });
    prisma.priceAlert.findFirst.mockResolvedValue(null);
    prisma.priceAlert.count.mockResolvedValue(0);
    prisma.priceAlert.create.mockResolvedValue({
      id: 1,
      email: 'victim@example.com',
    });
  });

  it('answers the health check', async () => {
    const res = await req('/ping');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('pong');
  });

  it('rejects a body larger than the limit even without Content-Length', async () => {
    const isolated = createApp(
      validateEnvironment({}),
      prisma as unknown as PrismaService,
    ).app;
    const response = await isolated.request('/alerts', {
      method: 'POST',
      headers: { Host: 'localhost', 'Content-Type': 'application/json' },
      body: 'x'.repeat(MAX_BODY_BYTES + 1),
    });
    expect(response.status).toBe(413);
  });

  it('does not echo untrusted paths in a 404', async () => {
    const response = await req('/unknown/synthetic-confidential-value');
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('synthetic-confidential-value');
  });

  it('sends hardening headers', async () => {
    const res = await req('/ping');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain(
      "default-src 'none'",
    );
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('x-powered-by')).toBeNull();
  });

  it('grants CORS to the listed origin only', async () => {
    const ok = await req('/ping', { headers: { Origin: ORIGIN } });
    const ko = await req('/ping', { headers: { Origin: 'http://evil.test' } });
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(ko.headers.get('access-control-allow-origin')).toBeNull();
  });

  it.each([
    '/products?search=a&search=b',
    `/products?search=${'a'.repeat(101)}`,
    '/products?page=99999999999',
    '/products?unknown=1',
    '/products/99999999999',
    '/products/abc',
  ])('answers 400 to %s', async (url) => {
    const res = await req(url);
    expect(res.status).toBe(400);
  });

  it('protects admin routes and hides the e-mail in errors', async () => {
    const res = await req('/alerts?email=a@b.com');
    expect(res.status).toBe(401);
    expect(await res.text()).not.toContain('a@b.com');

    const dup = await req('/alerts?email=a&email=b', {
      headers: { 'x-api-key': KEY },
    });
    expect(dup.status).toBe(400);

    const staleUnauthorized = await req('/offers/stale');
    expect(staleUnauthorized.status).toBe(401);
  });

  it('limits the size of an ingestion batch', async () => {
    const items = Array.from({ length: 501 }, () => ({}));
    const res = await jsonPost('/products/ingest', items, {
      'x-api-key': KEY,
    });
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('At most 500');
  });

  it('rejects HTML form posts', async () => {
    const formRes = await req('/alerts', {
      method: 'POST',
      headers: {
        Origin: 'http://evil.test',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'email=a%40b.com&productId=1',
    });
    expect(formRes.status).toBe(415);

    const checkRes = await req('/alerts/check', {
      method: 'POST',
      headers: { 'x-api-key': KEY },
    });
    expect(checkRes.status).toBe(415);
    expect(prisma.priceAlert.create).not.toHaveBeenCalled();
  });

  it.each(['/products?search=%00', '/products?category=%00'])(
    'does not pass a null byte to the database: %s',
    async (url) => {
      prisma.product.count.mockResolvedValue(0);
      prisma.product.findMany.mockResolvedValue([]);
      const res = await req(url);
      expect(res.status).toBe(200);
      expect(JSON.stringify(prisma.product.count.mock.calls)).not.toContain(
        'u0000',
      );
    },
  );

  it.each([
    { price: 1e-320 },
    { date: '2026-W01' },
    { date: '20260101' },
    { date: '2026-02-30' },
    { date: '9999-12-31' },
    { currency: 'USD' },
    { url: 'javascript:alert(1)' },
    { url: 'file:///etc/passwd' },
    { imageUrl: 'javascript:alert(1)' },
    { merchant: '' },
  ])('rejects the ingested value %o', async (bad) => {
    const item = { sku: 'a', name: 'a', price: 1, ...bad };
    const res = await jsonPost('/products/ingest', [item], {
      'x-api-key': KEY,
    });
    expect(res.status).toBe(400);
  });

  it('refuses an unknown Host header (DNS rebinding)', async () => {
    const bad = await req('/ping', { headers: { Host: 'rebind.evil.test' } });
    expect(bad.status).toBe(421);

    const good = await req('/ping', { headers: { Host: 'localhost:4000' } });
    expect(good.status).toBe(200);
  });

  it('does not echo addresses or request bodies', async () => {
    const missing = await req('/nothing/leak@example.com');
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain('leak');

    const broken = await req('/alerts/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': KEY },
      body: '{"email": leak@example.com}',
    });
    expect(broken.status).toBe(400);
    expect(await broken.text()).not.toContain('leak');
  });

  it('refuses forged confirmation and unsubscribe links', async () => {
    for (const action of ['confirm', 'unsubscribe']) {
      const forged = await jsonPost(`/alerts/${action}`, {
        token: `${action}.1.0.forged-signature`,
      });
      expect(forged.status).toBe(400);

      const empty = await jsonPost(`/alerts/${action}`, {});
      expect(empty.status).toBe(400);
    }
    expect(prisma.priceAlert.deleteMany).not.toHaveBeenCalled();
    expect(prisma.priceAlert.update).not.toHaveBeenCalled();
  });

  it('refuses quoted e-mail addresses', async () => {
    const unknown = await jsonPost(
      '/alerts/check',
      { unknown: 1 },
      { 'x-api-key': KEY },
    );
    expect(unknown.status).toBe(400);

    const quoted = await req(
      '/alerts?email=%22%3Cimg%3E%22%40example.com&page=0',
      { headers: { 'x-api-key': KEY } },
    );
    expect(quoted.status).toBe(400);
  });

  // Alert creation is limited to 5 requests per minute: keep this test last
  it('hardens public alert creation', async () => {
    const created = await jsonPost('/alerts', alert);
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as {
      ok: boolean;
      message: string;
    };
    expect(createdBody).toEqual({
      ok: true,
      message: 'Check your inbox to confirm your alert.',
    });
    expect(prisma.priceAlert.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'victim@example.com',
        productName: 'Real name',
      }) as unknown,
    });

    prisma.priceAlert.create.mockClear();
    prisma.priceAlert.findFirst.mockResolvedValueOnce({
      id: 1,
      confirmedAt: new Date(),
    });
    const duplicate = await jsonPost('/alerts', alert);
    expect(duplicate.status).toBe(201);

    prisma.priceAlert.count.mockResolvedValueOnce(20);
    const overQuota = await jsonPost('/alerts', alert);
    expect(overQuota.status).toBe(201);

    expect(await duplicate.json()).toEqual(createdBody);
    expect(await overQuota.json()).toEqual(createdBody);
    expect(prisma.priceAlert.create).not.toHaveBeenCalled();

    prisma.product.findUnique.mockResolvedValueOnce(null);
    expect((await jsonPost('/alerts', alert)).status).toBe(404);
    expect((await jsonPost('/alerts', { ...alert, email: 'x' })).status).toBe(
      400,
    );
    expect((await jsonPost('/alerts', alert)).status).toBe(429);
  });
});
