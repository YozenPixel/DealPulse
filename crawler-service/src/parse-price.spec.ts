import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertEuro, parsePrice } from './parse-price';

test('parses localised prices', () => {
  assert.equal(parsePrice('1 299,99 €'), 1299.99);
  assert.equal(parsePrice('1.299,99'), 1299.99);
});

test('refuses prices shown in another currency', () => {
  for (const text of ['$1,299.99', '£20', '20 CHF', 'USD 12']) {
    assert.throws(() => assertEuro(text), /euros/);
  }
  assert.doesNotThrow(() => assertEuro('19,90 €'));
  assert.doesNotThrow(() => assertEuro('19.90'));
});
