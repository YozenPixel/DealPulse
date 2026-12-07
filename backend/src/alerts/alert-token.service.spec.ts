import { AlertTokenService } from './alert-token.service';

describe('AlertTokenService', () => {
  const tokens = new AlertTokenService();

  it('accepts its own token for the intended action only', () => {
    const token = tokens.sign(7, 'confirm');
    expect(tokens.verify(token, 'confirm')).toBe(7);
    expect(tokens.verify(token, 'unsubscribe')).toBeNull();
  });

  it('rejects a token moved to another alert or action', () => {
    const token = tokens.sign(7, 'confirm');
    expect(tokens.verify(token.replace('.7.', '.8.'), 'confirm')).toBeNull();
    expect(
      tokens.verify(token.replace('confirm', 'unsubscribe'), 'unsubscribe'),
    ).toBeNull();
    expect(tokens.verify('garbage', 'confirm')).toBeNull();
  });

  it('expires confirmation links but not unsubscribe links', () => {
    const old = Date.now() - 72 * 60 * 60 * 1000;
    expect(tokens.verify(tokens.sign(7, 'confirm', old), 'confirm')).toBeNull();
    expect(
      tokens.verify(tokens.sign(7, 'unsubscribe', old), 'unsubscribe'),
    ).toBe(7);
  });
});
