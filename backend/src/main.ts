import { serve } from '@hono/node-server';
import dotenv from 'dotenv';
import { createApp } from './app';
import {
  Environment,
  validateEnvironment,
} from './common/config/env.validation';

// Load and strictly validate environment variables before booting
dotenv.config();
const env = validateEnvironment(process.env);

async function bootstrap() {
  const ctx = createApp(env);
  await ctx.prisma.connect();
  ctx.outbox.start();

  // Development is reachable from this machine only
  const hostname =
    env.HOST ??
    (env.NODE_ENV === Environment.Production ? '0.0.0.0' : '127.0.0.1');

  const server = serve({
    fetch: ctx.app.fetch,
    port: env.PORT,
    hostname,
    serverOptions: {
      headersTimeout: 10_000,
      requestTimeout: 30_000,
      connectionsCheckingInterval: 1_000,
      maxHeaderSize: 16 * 1024,
    },
  });

  console.log(`DealPulse API listening on http://${hostname}:${env.PORT}`);

  const shutdown = async () => {
    await ctx.outbox.stop();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await ctx.prisma.disconnect();
    process.exit(0);
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

void bootstrap().catch(() => {
  console.error(
    'DealPulse could not start; check the database and server configuration.',
  );
  process.exit(1);
});
