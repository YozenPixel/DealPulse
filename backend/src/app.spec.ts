import { createApp } from './app';
import { validateEnvironment } from './common/config/env.validation';
import type { PrismaService } from './prisma/prisma.service';

describe('App', () => {
  it('answers "pong" to the health check', async () => {
    const { app } = createApp(
      validateEnvironment({}),
      {} as unknown as PrismaService,
    );
    const res = await app.request('/ping', {
      headers: { Host: 'localhost' },
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('pong');
  });
});
