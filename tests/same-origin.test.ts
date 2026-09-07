import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { assertSameOrigin, ApiError } from '@/lib/api';

/**
 * Regression tests for the CSRF control.
 *
 * A real bypass was shipped here: the check consulted `x-forwarded-host`, so
 * `Origin: https://evil.test` paired with `X-Forwarded-Host: evil.test` passed.
 * `x-forwarded-host` is an ordinary request header — anything that forwards a
 * client-supplied value hands the attacker the answer key. `host` cannot be set
 * by a browser (it is a forbidden header name), which is the property the check
 * actually needs. That case is pinned below.
 */

const SITE = 'https://v1spotting.example';

before(() => {
  process.env.NEXT_PUBLIC_SITE_URL = SITE;
});

function request(headers: Record<string, string>): Request {
  return new Request(`${SITE}/api/applications`, { method: 'POST', headers });
}

function refuses(headers: Record<string, string>, because: string) {
  assert.throws(
    () => assertSameOrigin(request(headers)),
    (error: unknown) => {
      assert.ok(error instanceof ApiError, `${because}: expected an ApiError`);
      assert.equal(error.code, 'forbidden', because);
      // The refusal must never explain which signal caught it.
      assert.equal(error.message, 'This request could not be verified.');
      return true;
    },
    because
  );
}

describe('assertSameOrigin', () => {
  test('accepts the configured site origin', () => {
    assert.doesNotThrow(() =>
      assertSameOrigin(request({ origin: SITE, host: 'v1spotting.example' }))
    );
  });

  test('accepts an origin matching the Host it arrived on', () => {
    // Preview deployments and custom domains, without enumerating hostnames.
    assert.doesNotThrow(() =>
      assertSameOrigin(
        request({ origin: 'https://preview-abc.vercel.app', host: 'preview-abc.vercel.app' })
      )
    );
  });

  test('refuses a cross-origin request', () => {
    refuses(
      { origin: 'https://evil.test', host: 'v1spotting.example' },
      'a foreign Origin must be refused'
    );
  });

  test('refuses a request with NO Origin header', () => {
    // Browsers always send Origin on a cross-site mutation. Its absence on a
    // POST is treated as hostile rather than as "probably fine".
    refuses({ host: 'v1spotting.example' }, 'a missing Origin must be refused');
  });

  test('refuses a malformed Origin', () => {
    for (const origin of ['not-a-url', 'null', '://', 'javascript:alert(1)']) {
      refuses({ origin, host: 'v1spotting.example' }, `Origin: ${origin}`);
    }
  });

  test('x-forwarded-host CANNOT be used to assert an origin', () => {
    // The shipped bypass, exactly as it was proven.
    refuses(
      {
        origin: 'https://evil.test',
        host: 'v1spotting.example',
        'x-forwarded-host': 'evil.test',
      },
      'x-forwarded-host must not authorise a foreign origin'
    );
  });

  test('a disagreeing x-forwarded-host is refused outright', () => {
    // Even when the Origin matches `host`, a proxy header claiming a different
    // host means the request cannot be reasoned about. Refuse rather than pick
    // whichever value is more convenient.
    refuses(
      {
        origin: 'https://preview-abc.vercel.app',
        host: 'preview-abc.vercel.app',
        'x-forwarded-host': 'evil.test',
      },
      'a mismatched x-forwarded-host must be refused'
    );
  });

  test('an agreeing x-forwarded-host is harmless', () => {
    assert.doesNotThrow(() =>
      assertSameOrigin(
        request({
          origin: 'https://preview-abc.vercel.app',
          host: 'preview-abc.vercel.app',
          'x-forwarded-host': 'preview-abc.vercel.app',
        })
      )
    );
  });

  test('only the first entry of a comma-joined x-forwarded-host is considered', () => {
    refuses(
      {
        origin: 'https://evil.test',
        host: 'v1spotting.example',
        'x-forwarded-host': 'evil.test, v1spotting.example',
      },
      'appending the real host must not launder a forged one'
    );
  });

  test('a port mismatch is a different origin', () => {
    refuses(
      { origin: 'https://v1spotting.example:8443', host: 'v1spotting.example' },
      'a different port is a different origin'
    );
  });

  test('a subdomain is not the site origin', () => {
    refuses(
      { origin: 'https://evil.v1spotting.example', host: 'v1spotting.example' },
      'a subdomain must not inherit trust'
    );
  });

  test('refuses when Host is absent and Origin is foreign', () => {
    refuses({ origin: 'https://evil.test' }, 'no Host to fall back on');
  });
});
