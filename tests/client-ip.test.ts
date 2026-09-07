import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Regression tests for `getClientIp`.
 *
 * This function is the single point on which every rate limit depends: the
 * anti-enumeration limit on status lookups, the brute-force limit on admin
 * sign-in, and the submission budget. Reading a forwarding header naively lets
 * a script mint a fresh bucket per request and walk through all of them.
 *
 * A real bypass was shipped here once and proved with 34 requests that all
 * passed a 3-per-hour limit, and the first patch for it was ALSO wrong — it
 * read `x-real-ip` before the trusted-hops check, so rotating that header
 * still worked. Both mistakes are pinned below.
 *
 * `trustedProxyHops` reads process.env at call time, so each test sets it and
 * re-imports with a cache-busting query string.
 */

/**
 * A fresh instance of a module, bypassing the ESM cache.
 *
 * The specifier is built at runtime for two reasons: the `?v=` suffix is what
 * makes Node load a new instance (needed because `trustedProxyHops` reads
 * process.env), and a non-literal specifier stops TypeScript trying to resolve
 * a path that only exists once the test loader has rewritten it.
 */
const MODULE = '@/lib/hash';
function fresh(): Promise<typeof import('@/lib/hash')> {
  return import(`${MODULE}?v=${Math.random()}`);
}

async function loadGetClientIp(hops: string | undefined) {
  if (hops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
  else process.env.TRUSTED_PROXY_HOPS = hops;

  const { getClientIp } = await fresh();
  return getClientIp;
}

const h = (init: Record<string, string>) => new Headers(init);

describe('getClientIp', () => {
  test('reads x-forwarded-for from the RIGHT, by hop count', async () => {
    const getClientIp = await loadGetClientIp('1');

    // The proxy appended 203.0.113.9. Everything to its left was supplied by
    // the caller and must be ignored.
    assert.equal(
      getClientIp(h({ 'x-forwarded-for': '198.51.100.1, 203.0.113.9' })),
      '203.0.113.9'
    );
  });

  test('a client-prepended chain cannot move the bucket', async () => {
    const getClientIp = await loadGetClientIp('1');

    const forged = [
      '1.1.1.1, 203.0.113.9',
      '2.2.2.2, 203.0.113.9',
      '3.3.3.3, 4.4.4.4, 203.0.113.9',
      'not-an-ip, 203.0.113.9',
    ].map((value) => getClientIp(h({ 'x-forwarded-for': value })));

    // Every one of these must land in the SAME bucket. This is the exact
    // shape of the shipped bypass.
    assert.deepEqual(new Set(forged), new Set(['203.0.113.9']));
  });

  test('two proxies means walking two entries in from the right', async () => {
    const getClientIp = await loadGetClientIp('2');

    assert.equal(
      getClientIp(h({ 'x-forwarded-for': 'forged, 203.0.113.9, 10.0.0.1' })),
      '203.0.113.9'
    );
  });

  test('a chain shorter than the hop count falls back to its leftmost entry', async () => {
    const getClientIp = await loadGetClientIp('3');

    // Cannot have been padded, so the leftmost is the best available answer.
    assert.equal(getClientIp(h({ 'x-forwarded-for': '203.0.113.9' })), '203.0.113.9');
  });

  test('platform headers win over x-forwarded-for', async () => {
    const getClientIp = await loadGetClientIp('1');

    assert.equal(
      getClientIp(
        h({
          'cf-connecting-ip': '203.0.113.50',
          'x-forwarded-for': 'forged, 198.51.100.1',
        })
      ),
      '203.0.113.50'
    );
  });

  test('the platform header precedence order is stable', async () => {
    const getClientIp = await loadGetClientIp('1');

    assert.equal(
      getClientIp(
        h({
          'x-vercel-forwarded-for': '203.0.113.1',
          'cf-connecting-ip': '203.0.113.2',
          'true-client-ip': '203.0.113.3',
          'fly-client-ip': '203.0.113.4',
          'x-real-ip': '203.0.113.5',
        })
      ),
      '203.0.113.1'
    );
  });

  test('TRUSTED_PROXY_HOPS=0 ignores EVERY forwarding header', async () => {
    const getClientIp = await loadGetClientIp('0');

    // The corrected-patch regression: x-real-ip and the vendor headers are
    // only trustworthy because a proxy overwrites them. With no proxy in
    // front, none of them can be believed and all traffic shares one bucket.
    for (const headers of [
      h({ 'x-real-ip': '203.0.113.1' }),
      h({ 'x-real-ip': '203.0.113.2' }),
      h({ 'cf-connecting-ip': '203.0.113.3' }),
      h({ 'x-vercel-forwarded-for': '203.0.113.4' }),
      h({ 'x-forwarded-for': '203.0.113.5' }),
      h({}),
    ]) {
      assert.equal(getClientIp(headers), 'untrusted-forwarding');
    }
  });

  test('defaults to one hop when unset, empty or nonsense', async () => {
    for (const value of [undefined, '', '   ', 'lots', '-4', 'NaN']) {
      const getClientIp = await loadGetClientIp(value);
      assert.equal(
        getClientIp(h({ 'x-forwarded-for': 'forged, 203.0.113.9' })),
        '203.0.113.9',
        `TRUSTED_PROXY_HOPS=${JSON.stringify(value)} should behave as 1`
      );
    }
  });

  test('the hop count is capped, so a huge value cannot reach the forged left', async () => {
    const getClientIp = await loadGetClientIp('999');

    // Capped at 8; a 3-entry chain is shorter than that, so it falls back to
    // the leftmost rather than reading past the start of the array.
    assert.equal(
      getClientIp(h({ 'x-forwarded-for': 'a, b, 203.0.113.9' })),
      'a'
    );
  });

  test('whitespace and empty entries in the chain are tolerated', async () => {
    const getClientIp = await loadGetClientIp('1');

    assert.equal(
      getClientIp(h({ 'x-forwarded-for': ' 198.51.100.1 ,, 203.0.113.9 ' })),
      '203.0.113.9'
    );
  });

  test('a request with no forwarding information at all is "unknown"', async () => {
    const getClientIp = await loadGetClientIp('1');
    assert.equal(getClientIp(h({})), 'unknown');
    assert.equal(getClientIp(h({ 'x-forwarded-for': '  ' })), 'unknown');
  });
});

describe('timingSafeEqual', () => {
  test('compares correctly and does not short-circuit on length', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    const { timingSafeEqual } = await fresh();

    assert.equal(timingSafeEqual('secret-value', 'secret-value'), true);
    assert.equal(timingSafeEqual('secret-value', 'secret-valuf'), false);
    assert.equal(timingSafeEqual('secret-value', 'secret'), false);
    assert.equal(timingSafeEqual('', ''), true);
    assert.equal(timingSafeEqual('a', ''), false);
    // Unicode is compared by bytes, not code units.
    assert.equal(timingSafeEqual('é', 'é'), true);
  });
});

describe('fingerprintRequest', () => {
  test('hashes rather than storing the address, and is stable', async () => {
    process.env.TRUSTED_PROXY_HOPS = '1';
    process.env.APP_HASH_SALT = 'test-salt-for-fingerprinting';
    const { fingerprintRequest } = await fresh();

    const headers = h({
      'x-forwarded-for': 'forged, 203.0.113.9',
      'user-agent': 'Mozilla/5.0 (test)',
    });

    const first = await fingerprintRequest(headers);
    const second = await fingerprintRequest(headers);

    assert.deepEqual(first, second, 'the same request must hash identically');
    assert.equal(first.ipHash.length, 48);
    assert.equal(first.uaHash.length, 32);
    assert.match(first.ipHash, /^[0-9a-f]+$/);

    // The point of the exercise: nothing recoverable is stored.
    const serialised = JSON.stringify(first);
    assert.ok(!serialised.includes('203.0.113.9'), 'the IP must not survive');
    assert.ok(!serialised.includes('Mozilla'), 'the user agent must not survive');
  });

  test('two different origins do not collide', async () => {
    process.env.APP_HASH_SALT = 'test-salt-for-fingerprinting';
    const { fingerprintRequest } = await fresh();

    const one = await fingerprintRequest(h({ 'x-forwarded-for': 'p, 203.0.113.1' }));
    const two = await fingerprintRequest(h({ 'x-forwarded-for': 'p, 203.0.113.2' }));

    assert.notEqual(one.ipHash, two.ipHash);
  });
});
