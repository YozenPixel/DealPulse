import { validateEnvironment } from './env.validation';

const production = {
  NODE_ENV: 'production',
  ALLOWED_HOSTS: 'api.example.com',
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
    ['ALLOWED_HOSTS', undefined],
    ['ALLOWED_HOSTS', '*'],
    ['API_EXPOSURE', 'unsupported'],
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

  it('requires a distinct shared quota secret to open production signups', () => {
    const open = { ...production, ALERT_SIGNUPS_ENABLED: 'true' };
    expect(() => validateEnvironment(open)).toThrow(
      'ALERT_SIGNUP_QUOTA_SECRET',
    );
    expect(() =>
      validateEnvironment({
        ...open,
        ALERT_SIGNUP_QUOTA_SECRET: production.ALERT_TOKEN_SECRET,
      }),
    ).toThrow('ALERT_SIGNUP_QUOTA_SECRET');
    expect(() =>
      validateEnvironment({
        ...open,
        ALERT_SIGNUP_QUOTA_SECRET: 'q'.repeat(32),
      }),
    ).not.toThrow();
  });

  it('rejects privileged keys on the public deployment', () => {
    expect(() =>
      validateEnvironment({ ...production, ADMIN_API_KEY: 'k'.repeat(32) }),
    ).toThrow('API_EXPOSURE');
  });

  it('requires distinct private credentials and a non-wildcard host', () => {
    const internal = {
      ...production,
      API_EXPOSURE: 'internal',
      HOST: '127.0.0.1',
      ADMIN_API_KEY: 'k'.repeat(32),
      CRAWLER_API_KEY: 'c'.repeat(32),
    };
    expect(() => validateEnvironment(internal)).not.toThrow();
    expect(() =>
      validateEnvironment({
        ...internal,
        CRAWLER_API_KEY: internal.ADMIN_API_KEY,
      }),
    ).toThrow('CRAWLER_API_KEY');
    expect(() => validateEnvironment({ ...internal, HOST: '0.0.0.0' })).toThrow(
      'HOST',
    );
  });
});
