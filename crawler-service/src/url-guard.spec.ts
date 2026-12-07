import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assertPublicUrl,
  assertSafeApiUrl,
  isPublicAddress,
} from './url-guard';

test('refuses non-public addresses', () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '169.254.169.254',
    '198.18.0.1',
    '192.0.0.192',
    '224.0.0.1',
    '255.255.255.255',
    '::1',
    '::127.0.0.1',
    '::ffff:127.0.0.1',
    '64:ff9b::a9fe:a9fe',
    '2002:7f00:1::',
    'fec0::1',
    'fd00::1',
  ]) {
    assert.equal(isPublicAddress(address), false, address);
  }
});

test('accepts public addresses', () => {
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
});

test('refuses other protocols', async () => {
  await assert.rejects(assertPublicUrl('file:///etc/passwd'));
});

test('requires HTTPS to send the key to a remote API', () => {
  assert.throws(() => assertSafeApiUrl('http://api.example.com', true));
  assert.doesNotThrow(() => assertSafeApiUrl('http://localhost:4000', true));
  assert.doesNotThrow(() => assertSafeApiUrl('https://api.example.com', true));
});
