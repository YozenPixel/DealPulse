import { emailKey } from './email-key';

describe('emailKey', () => {
  it.each([
    ['Victim+1@Example.com', 'victim@example.com'],
    ['v.ic.tim+x@googlemail.com', 'victim@gmail.com'],
    ['a.b@example.com', 'a.b@example.com'],
  ])('maps %s to %s', (email, key) => {
    expect(emailKey(email)).toBe(key);
  });
});
