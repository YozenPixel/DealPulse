import { assertApiKey } from './api-key.guard';
import { UnauthorizedError } from '../errors';

describe('ApiKeyGuard', () => {
  const initial = { ...process.env };

  beforeEach(() => {
    delete process.env.ADMIN_API_KEY;
    delete process.env.ALLOW_OPEN_ADMIN;
    delete process.env.NODE_ENV;
  });

  afterAll(() => {
    process.env = initial;
  });

  it('refuses access when no key is configured', () => {
    expect(() => assertApiKey(undefined)).toThrow(UnauthorizedError);
  });

  it('opens only on explicit opt-in outside production', () => {
    process.env.ALLOW_OPEN_ADMIN = 'true';
    expect(() => assertApiKey(undefined)).not.toThrow();
    process.env.NODE_ENV = 'production';
    expect(() => assertApiKey(undefined)).toThrow(UnauthorizedError);
  });

  it('accepts the configured key only', () => {
    process.env.ADMIN_API_KEY = 'k'.repeat(32);
    expect(() => assertApiKey('k'.repeat(32))).not.toThrow();
    expect(() => assertApiKey('x'.repeat(32))).toThrow(UnauthorizedError);
  });
});
