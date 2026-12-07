import { PrismaService } from './prisma.service';

describe('PrismaService privileges', () => {
  const initial = process.env.NODE_ENV;
  const withResult = (query: jest.Mock) => {
    const service = new PrismaService();
    Object.defineProperty(service, '$queryRaw', {
      value: query,
    });
    return service;
  };

  afterEach(() => {
    if (initial === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = initial;
  });

  it.each([
    { elevated: true, ddl: false },
    { elevated: false, ddl: true },
  ])('refuses excessive privileges in production (%j)', async (role) => {
    process.env.NODE_ENV = 'production';
    await expect(
      withResult(jest.fn().mockResolvedValue([role])).assertLimitedRole(),
    ).rejects.toThrow('too privileged');
  });

  it('accepts a verified limited role in production', async () => {
    process.env.NODE_ENV = 'production';
    await expect(
      withResult(
        jest.fn().mockResolvedValue([{ elevated: false, ddl: false }]),
      ).assertLimitedRole(),
    ).resolves.toBeUndefined();
  });

  it('fails closed with a generic error if verification fails or returns no role', async () => {
    process.env.NODE_ENV = 'production';
    for (const query of [
      jest.fn().mockRejectedValue(new Error('synthetic confidential value')),
      jest.fn().mockResolvedValue([]),
    ]) {
      await expect(withResult(query).assertLimitedRole()).rejects.toThrow(
        /^PostgreSQL runtime role privileges could not be verified$/,
      );
    }
  });

  it('does not prevent local development with a privileged role', async () => {
    process.env.NODE_ENV = 'development';
    await expect(
      withResult(
        jest.fn().mockResolvedValue([{ elevated: true, ddl: false }]),
      ).assertLimitedRole(),
    ).resolves.toBeUndefined();
  });
});
