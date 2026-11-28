import test from 'node:test';
import assert from 'node:assert/strict';

test('retries use memory only and confirmed submissions start a fresh attempt', async () => {
  const keys = ['window', 'document', 'fetch', 'localStorage', 'sessionStorage'];
  const original = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const requests = [];
  const results = [false, true, true];
  let storageAccesses = 0;
  const host = {};
  try {
    for (const key of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(globalThis, key, { configurable: true, get() {
        storageAccesses++;
        throw new Error('Browser persistence must not be used.');
      } });
    }
    Object.defineProperty(globalThis, 'window', { configurable: true, value: host });
    Object.defineProperty(globalThis, 'fetch', { configurable: true, value: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return { type: 'opaque' };
    } });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: {
      createElement: () => ({ remove() {} }),
      head: { appendChild(script) {
        const url = new URL(script.src);
        const callback = url.searchParams.get('callback');
        const ok = results.shift();
        queueMicrotask(() => host[callback]({ ok, submissionId: url.searchParams.get('id'), error: ok ? undefined : 'Please try again.' }));
      } },
    } });
    const { submitJersey } = await import('../../lib/submit-jersey.ts?memory-only-test');
    const details = { name: 'TEST', number: '07', size: 'M', phone: '01700000000', sleeve: 'full', paymentStatus: 'paid' };
    await assert.rejects(submitJersey(details, ''), /Please try again/);
    await submitJersey(details, '');
    await submitJersey(details, '');
    assert.equal(storageAccesses, 0);
    assert.equal(requests[0].submissionId, requests[1].submissionId);
    assert.notEqual(requests[1].submissionId, requests[2].submissionId);
    assert.equal(requests[0].number, '07');
    assert.equal(requests[0].phone, '01700000000');
    assert.equal(requests[0].sleeve, 'full');
    assert.equal(requests[0].paymentStatus, 'paid');
    assert.equal(requests[0].schemaVersion, 2);
    assert.equal(Object.keys(host).length, 0);
  } finally {
    for (const key of keys) {
      const descriptor = original.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
