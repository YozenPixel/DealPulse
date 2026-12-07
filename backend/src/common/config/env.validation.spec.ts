import { validateEnvironment } from './env.validation';

const production = {
  NODE_ENV: 'production',
  ADMIN_API_KEY: 'k'.repeat(32),
  CORS_ORIGIN: 'https://app.example.com',
  ALERT_TOKEN_SECRET: 's'.repeat(32),
  FRONTEND_URL: 'https://app.example.com',
  MAIL_TRANSPORT: 'resend',
  MAIL_FROM: 'alerts@example.com',
  RESEND_API_KEY: 'test-key',
};

describe('validateEnvironment', () => {
  it('accepts a complete production configuration', () => {
    expect(() => validateEnvironment(production)).not.toThrow();
  });

  it.each([
    ['ADMIN_API_KEY', undefined],
    ['CORS_ORIGIN', undefined],
    ['CORS_ORIGIN', '*'],
    ['ALLOW_OPEN_ADMIN', 'true'],
    ['ALERT_TOKEN_SECRET', undefined],
    ['FRONTEND_URL', undefined],
    ['FRONTEND_URL', 'http://app.example.com'],
    ['MAIL_TRANSPORT', 'simulation'],
    ['RESEND_API_KEY', undefined],
    ['MAIL_FROM', undefined],
  ])('refuses production with %s = %s', (key, value) => {
    expect(() => validateEnvironment({ ...production, [key]: value })).toThrow(
      key,
    );
  });

  it('keeps the key optional in development', () => {
    expect(validateEnvironment({}).MAIL_TRANSPORT).toBe('simulation');
  });
});
