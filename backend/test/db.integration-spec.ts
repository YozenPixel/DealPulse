import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { createApp, type AppContext } from './../src/app';
import { validateEnvironment } from './../src/common/config/env.validation';
import { PrismaService } from './../src/prisma/prisma.service';
import { MailDispatchBudget } from './../src/alerts/mail-dispatch-budget';
import { OutboxService } from './../src/alerts/outbox.service';
import { MailerService } from './../src/alerts/mailer.service';

const KEY = 'db-test-key-0123456789';

/** Every table is emptied: only a database dedicated to tests is accepted. */
function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith('_test')) {
    throw new Error(
      'TEST_DATABASE_URL must name a database ending in "_test" (it is emptied)',
    );
  }
  return url;
}

const tokenOf = (link: string) => new URL(link).searchParams.get('token');

describe('API on a real PostgreSQL', () => {
  let ctx: AppContext;
  const confirmationLinks: string[] = [];

  const get = (path: string, headers: Record<string, string> = {}) =>
    ctx.app.request(path, { headers: { Host: 'localhost', ...headers } });

  const post = (
    path: string,
    body: unknown,
    headers: Record<string, string> = {},
  ) =>
    ctx.app.request(path, {
      method: 'POST',
      headers: {
        Host: 'localhost',
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    });

  const adminPost = (path: string, body: unknown) =>
    post(path, body, { 'x-api-key': KEY });

  beforeAll(async () => {
    const url = testDatabaseUrl();
    process.env.DATABASE_URL = url;
    process.env.ADMIN_API_KEY = KEY;
    execSync('npx prisma migrate deploy', {
      cwd: join(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });

    ctx = createApp(validateEnvironment({}));
    await ctx.prisma.connect();

    jest
      .spyOn(ctx.mailer, 'sendConfirmationEmail')
      .mockImplementation(({ confirmUrl }) => {
        confirmationLinks.push(confirmUrl);
        return Promise.resolve();
      });

    await ctx.prisma.$executeRawUnsafe(`
      DO $$ DECLARE t text; BEGIN
        FOR t IN SELECT tablename FROM pg_tables
          WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
        LOOP EXECUTE format('TRUNCATE TABLE %I RESTART IDENTITY CASCADE', t);
        END LOOP;
      END $$`);
  }, 60_000);

  afterAll(async () => {
    await ctx?.outbox.stop();
    await ctx?.prisma.disconnect();
  });

  const daysAgo = (days: number) =>
    new Date(Date.now() - days * 86_400_000).toISOString();

  it('limits sends across two workers and defers the remaining retry', async () => {
    const send = jest.fn().mockResolvedValue({ providerMessageId: 'fake' });
    const mailer = new MailerService({ send });
    const worker = () =>
      new OutboxService(
        ctx.prisma,
        mailer,
        ctx.tokens,
        new MailDispatchBudget(ctx.prisma, 2),
      );
    const secondConnection = new PrismaService(testDatabaseUrl());
    const other = new OutboxService(
      secondConnection,
      mailer,
      ctx.tokens,
      new MailDispatchBudget(secondConnection, 2),
    );
    const email = 'dispatch-budget@example.com';
    try {
      const alert = await ctx.prisma.priceAlert.create({
        data: { email, emailKey: email, productName: 'Test' },
      });
      await ctx.prisma.outboxEmail.createMany({
        data: [0, 1, 2].map((i) => ({
          alertId: alert.id,
          kind: i === 0 ? 'CONFIRMATION' : 'PRICE_ALERT',
          payload: {
            productName: 'Test',
            currentPrice: 90,
            targetPrice: 100,
            previousNotifiedAt: null,
          },
          attempts: 1,
        })),
      });
      // Avoid starting the concurrency check at the end of a fixed UTC window.
      const untilBoundary = 60_000 - (Date.now() % 60_000);
      if (untilBoundary < 2_000)
        await new Promise((resolve) => setTimeout(resolve, untilBoundary + 50));
      await Promise.all([worker().deliverDue(), other.deliverDue()]);
      expect(send).toHaveBeenCalledTimes(2);
      const pending = await ctx.prisma.outboxEmail.findMany({
        where: { alertId: alert.id },
      });
      expect(pending).toHaveLength(1);
      expect(pending[0].attempts).toBe(1);
      expect(pending[0].nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
      expect(
        await ctx.prisma.mailDispatchBudget.findUnique({ where: { id: 1 } }),
      ).toMatchObject({ count: 2 });

      // Expire the deferred job while the current budget is still saturated.
      await ctx.prisma.outboxEmail.update({
        where: { id: pending[0].id },
        data: {
          createdAt: new Date(Date.now() - 86_400_000),
          nextAttemptAt: new Date(0),
        },
      });
      await other.deliverDue();
      expect(send).toHaveBeenCalledTimes(2);
      expect(
        await ctx.prisma.outboxEmail.findUnique({
          where: { id: pending[0].id },
        }),
      ).toBeNull();
      expect(
        await ctx.prisma.mailDispatchBudget.findUnique({ where: { id: 1 } }),
      ).toMatchObject({ count: 2 });

      await ctx.prisma.mailDispatchBudget.update({
        where: { id: 1 },
        data: { windowStart: new Date(0) },
      });
      await expect(
        new MailDispatchBudget(secondConnection, 2).reserve(),
      ).resolves.toBeNull();
      expect(
        await ctx.prisma.mailDispatchBudget.findUnique({ where: { id: 1 } }),
      ).toMatchObject({ count: 1 });
    } finally {
      await secondConnection.disconnect();
      await ctx.prisma.notificationLog.deleteMany({ where: { email } });
      await ctx.prisma.priceAlert.deleteMany({ where: { email } });
      await ctx.prisma.mailDispatchBudget.deleteMany();
    }
  });

  it('admits a non-owner runtime role and refuses excessive privileges in PostgreSQL', async () => {
    const initial = process.env.NODE_ENV;
    const url = new URL(testDatabaseUrl());
    url.username = 'dealpulse_runtime_check';
    url.password = '';
    await ctx.prisma.$executeRaw`CREATE ROLE dealpulse_runtime_check LOGIN`;
    const runtime = new PrismaService(url.toString());
    try {
      process.env.NODE_ENV = 'production';
      await expect(runtime.connect()).resolves.toBeUndefined();
      await expect(ctx.prisma.assertLimitedRole()).rejects.toThrow(
        'too privileged',
      );
      await ctx.prisma
        .$executeRaw`GRANT CREATE ON SCHEMA public TO dealpulse_runtime_check`;
      await expect(runtime.assertLimitedRole()).rejects.toThrow(
        'too privileged',
      );
      await ctx.prisma
        .$executeRaw`REVOKE CREATE ON SCHEMA public FROM dealpulse_runtime_check`;
      await ctx.prisma
        .$executeRaw`GRANT pg_read_all_data TO dealpulse_runtime_check`;
      await expect(runtime.assertLimitedRole()).rejects.toThrow(
        'too privileged',
      );
      await ctx.prisma
        .$executeRaw`REVOKE pg_read_all_data FROM dealpulse_runtime_check`;
      await ctx.prisma
        .$executeRaw`CREATE TABLE public.runtime_ownership_check (id integer)`;
      await ctx.prisma
        .$executeRaw`ALTER TABLE public.runtime_ownership_check OWNER TO dealpulse_runtime_check`;
      await expect(runtime.assertLimitedRole()).rejects.toThrow(
        'too privileged',
      );
      await ctx.prisma.$executeRaw`DROP TABLE public.runtime_ownership_check`;
      await expect(runtime.assertLimitedRole()).resolves.toBeUndefined();
    } finally {
      if (initial === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = initial;
      await runtime.disconnect();
      await ctx.prisma
        .$executeRaw`DROP TABLE IF EXISTS public.runtime_ownership_check`;
      await ctx.prisma
        .$executeRaw`REVOKE CREATE ON SCHEMA public FROM dealpulse_runtime_check`;
      await ctx.prisma.$executeRaw`DROP ROLE dealpulse_runtime_check`;
    }
  });

  it('shares the signup quota between app instances and rolls back rejected reservations', async () => {
    const env = validateEnvironment({
      ALERT_SIGNUP_QUOTA_SECRET: 'q'.repeat(32),
    });
    const first = createApp(env, ctx.prisma);
    const second = createApp(env, ctx.prisma);
    const emails = Array.from(
      { length: 12 },
      (_, i) => `quota-${i}@example.com`,
    );
    const results = await Promise.all(
      emails.map((email, i) =>
        (i % 2 ? first : second).subscriptions.create(
          { email, productId: 'general' },
          '192.0.2.1',
        ),
      ),
    );
    expect(results.every((result) => result.ok)).toBe(true);
    expect(
      await ctx.prisma.outboxEmail.count({
        where: { kind: 'CONFIRMATION', alert: { email: { in: emails } } },
      }),
    ).toBe(10);
    expect(
      await ctx.prisma.priceAlert.count({ where: { email: { in: emails } } }),
    ).toBe(10);
    expect(
      await ctx.prisma.alertSignupQuota.findFirst({
        where: { bucket: 'global' },
        select: { count: true },
      }),
    ).toEqual({ count: 10 });
    await ctx.prisma.priceAlert.deleteMany({
      where: { email: { in: emails } },
    });
    await ctx.prisma.alertSignupQuota.deleteMany();
  });

  it('ingests prices and serves the product', async () => {
    const res = await adminPost('/products/ingest', [
      { sku: 'laptops-A', name: 'Laptop A', price: 120, date: daysAgo(3) },
      { sku: 'laptops-A', name: 'Laptop A', price: 100, date: daysAgo(2) },
    ]);
    expect(res.status).toBe(201);

    const response = await get('/products?search=laptop');
    expect(response.status).toBe(200);
    const body = (await response.json()) as { products: unknown[] };
    expect(body.products).toHaveLength(1);
    expect(body.products[0]).toMatchObject({
      name: 'Laptop A',
      category: 'Laptops',
      price: 100,
      trend: -17,
    });
  });

  it('shows the lowest in-stock price among the merchants of a product', async () => {
    const reading = { sku: 'phones-B', name: 'Phone B', category: 'Mobiles' };
    const res = await adminPost('/products/ingest', [
      { ...reading, merchant: 'first', price: 500, date: daysAgo(3) },
      {
        ...reading,
        merchant: 'second',
        url: 'https://shop.example/phone-b',
        price: 450,
        date: daysAgo(2),
      },
      { ...reading, merchant: 'first', price: 480, date: daysAgo(1) },
    ]);
    expect(res.status).toBe(201);

    const response = await get('/products?category=mobiles');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      products: [{ name: 'Phone B', category: 'Mobiles', price: 450 }],
    });

    const staleRes = await get('/offers/stale?limit=10', { 'x-api-key': KEY });
    expect(staleRes.status).toBe(200);
    expect(await staleRes.json()).toMatchObject({
      offers: [{ merchant: 'second', url: 'https://shop.example/phone-b' }],
    });

    const offers = await ctx.prisma.offer.findMany({
      where: { product: { sku: 'phones-B' } },
      orderBy: { merchant: 'asc' },
    });
    expect(offers.map(({ merchant, url }) => [merchant, url])).toEqual([
      ['first', null],
      ['second', 'https://shop.example/phone-b'],
    ]);
  });

  it('preserves the history without listing unavailable or stale offers as buyable', async () => {
    const reading = { sku: 'misc-stock', name: 'Stock test' };
    const available = {
      ...reading,
      price: 80,
      date: daysAgo(2),
      inStock: true,
    };
    const unavailable = {
      ...reading,
      price: 70,
      date: daysAgo(1),
      inStock: false,
    };
    expect(
      (await adminPost('/products/ingest', [available, unavailable])).status,
    ).toBe(201);
    expect((await adminPost('/products/ingest', [available])).status).toBe(201);
    const product = await ctx.prisma.product.findUniqueOrThrow({
      where: { sku: reading.sku },
    });
    const detail = () => get(`/products/${product.id}`);
    expect(await (await detail()).json()).toMatchObject({
      price: null,
      bestOfferId: null,
      priceHistory: [{ price: 80 }, { price: 70 }],
      offers: [{ inStock: false, lastCheckedAt: unavailable.date }],
    });

    expect(
      (
        await adminPost('/products/ingest', [
          {
            ...reading,
            merchant: 'confirmed',
            price: 90,
            inStock: true,
          },
          {
            ...reading,
            merchant: 'stale',
            price: 10,
            date: daysAgo(32),
            inStock: true,
          },
        ])
      ).status,
    ).toBe(201);
    expect(await (await detail()).json()).toMatchObject({
      price: 90,
      offers: [
        { merchant: 'confirmed', priceIsFresh: true },
        { merchant: 'stale', priceIsFresh: false },
      ],
    });
  });

  it('adds nothing when a batch is replayed, even concurrently', async () => {
    const reading = { sku: 'misc-C', name: 'Item C', date: '2026-04-01' };
    const send = async (price: number) => {
      const res = await adminPost('/products/ingest', [{ ...reading, price }]);
      expect(res.status).toBe(201);
    };

    await Promise.all([send(10), send(10), send(10)]);
    await send(11);

    const prices = await ctx.prisma.priceHistory.findMany({
      where: { offer: { product: { sku: 'misc-C' } } },
    });
    expect(prices.map(({ price }) => Number(price))).toEqual([11]);
  });

  it('accepts concurrent batches listing products in opposite orders', async () => {
    const batch = Array.from({ length: 40 }, (_, i) => ({
      sku: `lock-${i}`,
      name: `Lock ${i}`,
      price: 10,
      date: '2026-06-01',
    }));
    const send = async (items: typeof batch) => {
      const res = await adminPost('/products/ingest', items);
      expect(res.status).toBe(201);
    };
    await send(batch);

    for (let round = 0; round < 3; round++) {
      await Promise.all([send(batch), send([...batch].reverse())]);
    }
  }, 30_000);

  it('gives the unnamed history to the first named merchant', async () => {
    const reading = { sku: 'misc-F', name: 'Item F' };
    expect(
      (
        await adminPost('/products/ingest', [
          { ...reading, price: 80, date: daysAgo(3) },
        ])
      ).status,
    ).toBe(201);
    expect(
      (
        await adminPost('/products/ingest', [
          { ...reading, merchant: 'shop', price: 100, date: daysAgo(2) },
          { ...reading, merchant: 'other', price: 120, date: daysAgo(1) },
        ])
      ).status,
    ).toBe(201);

    const product = await ctx.prisma.product.findUniqueOrThrow({
      where: { sku: 'misc-F' },
      include: { offers: { orderBy: { merchant: 'asc' } } },
    });
    expect(product.offers.map(({ merchant }) => merchant)).toEqual([
      'other',
      'shop',
    ]);
    const response = await get(`/products/${product.id}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ price: 100 });
  });

  it('searches by name or category, page by page', async () => {
    const response = await get('/products?search=mobil&limit=1&page=1');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      products: [{ name: 'Phone B' }],
      pagination: { total: 1, totalPages: 1 },
    });
  });

  it('returns the newest points only', async () => {
    const start = Date.UTC(2025, 0, 1);
    const ingestRes = await adminPost(
      '/products/ingest',
      Array.from({ length: 70 }, (_, day) => ({
        sku: 'misc-D',
        name: 'Item D',
        price: day + 1,
        date: new Date(start + day * 86_400_000).toISOString(),
      })),
    );
    expect(ingestRes.status).toBe(201);

    const { id } = await ctx.prisma.product.findUniqueOrThrow({
      where: { sku: 'misc-D' },
    });
    const history = async (path: string) => {
      const response = await get(path);
      expect(response.status).toBe(200);
      return (await response.json()) as {
        priceHistory?: unknown[];
        products?: Array<{ priceHistory: Array<{ price: number }> }>;
      };
    };

    const list = await history('/products?search=Item%20D');
    expect(list.products?.[0].priceHistory).toHaveLength(60);
    expect(list.products?.[0].priceHistory[0].price).toBe(11);
    expect((await history(`/products/${id}`)).priceHistory).toHaveLength(70);
  });

  it('tells general subscribers about the newest drop', async () => {
    expect(
      (
        await post('/alerts', {
          email: 'watcher@example.com',
          productId: 'general',
        })
      ).status,
    ).toBe(201);
    await ctx.outbox.deliverDue();
    const token = tokenOf(confirmationLinks.pop()!);
    expect((await post('/alerts/confirm', { token })).status).toBe(200);

    const reading = { sku: 'misc-E', name: 'Item E' };
    expect(
      (
        await adminPost('/products/ingest', [
          { ...reading, price: 20, date: '2026-01-01' },
        ])
      ).status,
    ).toBe(201);
    const ingestion = await adminPost('/products/ingest', [
      { ...reading, price: 15 },
    ]);
    expect(ingestion.status).toBe(201);
    expect(await ingestion.json()).toMatchObject({ alertsTriggered: 1 });

    const queued = await ctx.prisma.outboxEmail.findFirstOrThrow();
    expect(queued.payload).toMatchObject({ productName: 'Item E' });
    await ctx.prisma.priceAlert.deleteMany();
    expect(await ctx.prisma.outboxEmail.count()).toBe(0);
  });

  it('follows an alert from the request to the unsubscription', async () => {
    const product = await ctx.prisma.product.findUniqueOrThrow({
      where: { sku: 'laptops-A' },
    });
    expect(
      (
        await post('/alerts', {
          email: 'buyer@example.com',
          productId: String(product.id),
          targetPrice: 90,
        })
      ).status,
    ).toBe(201);

    // The request only queued the e-mail
    expect(confirmationLinks).toHaveLength(0);
    await ctx.outbox.deliverDue();
    const token = tokenOf(confirmationLinks[0]);
    expect((await post('/alerts/confirm', { token })).status).toBe(200);

    expect(
      (await adminPost(`/products/${product.id}/prices`, { price: 80 })).status,
    ).toBe(201);

    await ctx.outbox.deliverDue();
    expect(await ctx.prisma.outboxEmail.count()).toBe(0);

    const historyRes = await get('/alerts/history', { 'x-api-key': KEY });
    expect(historyRes.status).toBe(200);
    expect(await historyRes.json()).toHaveLength(1);

    const { id } = await ctx.prisma.priceAlert.findFirstOrThrow();
    const unsubscribe = ctx.tokens.sign(id, 'unsubscribe');
    expect(
      (await post('/alerts/unsubscribe', { token: unsubscribe })).status,
    ).toBe(200);
    expect(await ctx.prisma.priceAlert.count()).toBe(0);
    expect(await ctx.prisma.notificationLog.count()).toBe(0);
  });
});
