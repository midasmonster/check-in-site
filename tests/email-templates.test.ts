import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  adminNewApplicationEmail,
  applicationApprovedEmail,
  applicationReceivedEmail,
  applicationRejectedEmail,
  EMAIL_KIND_LABELS,
  type ApplicationSummary,
} from '@/lib/email/templates';

/**
 * The messages that leave the platform.
 *
 * Two properties matter more than anything about how they look:
 *   1. An internal-only rejection reason must never appear in one.
 *   2. Applicant-supplied text must be escaped, because it is interpolated
 *      into HTML that lands in somebody's inbox.
 */

const APPLICANT: ApplicationSummary = {
  reference: 'V1-47AHHZF4',
  fullName: 'Thabo Mokoena',
  instagramUsername: 'thabo.spots',
  location: 'Johannesburg, South Africa',
};

const ALL = [
  applicationReceivedEmail(APPLICANT),
  applicationApprovedEmail(APPLICANT),
  applicationRejectedEmail(APPLICANT, null),
  adminNewApplicationEmail(APPLICANT, '0243e194-7b41-4817-9fc9-a468b0f33448'),
];

describe('every message', () => {
  test('has a subject within what an inbox will display', () => {
    for (const message of ALL) {
      assert.ok(message.subject.length > 0);
      assert.ok(
        message.subject.length <= 90,
        `subject is too long to display: ${message.subject}`
      );
      assert.ok(!message.subject.includes('\n'), 'a subject cannot span lines');
    }
  });

  test('ships a real plain-text alternative, not a stub', () => {
    for (const message of ALL) {
      assert.ok(
        message.text.length > 150,
        `text part is too thin to be a real alternative: ${message.text}`
      );
      assert.ok(!message.text.includes('<'), 'the text part must not carry markup');
      assert.ok(!/\n{3,}/.test(message.text), 'runaway blank lines in the text part');
    }
  });

  test('is a complete, self-contained HTML document', () => {
    for (const message of ALL) {
      assert.match(message.html, /^<!doctype html>/i);
      assert.match(message.html, /<\/html>$/i);
      // Mail clients strip stylesheets, so everything must be inline.
      assert.ok(
        !message.html.includes('<link'),
        'an external stylesheet will be stripped by mail clients'
      );
      assert.ok(!message.html.includes('<script'), 'no message may carry script');
      assert.ok(!message.html.includes('<img'), 'remote images are blocked by default');
    }
  });

  test('carries no secret and no internal identifier', () => {
    for (const message of ALL) {
      const whole = message.subject + message.html + message.text;
      assert.ok(!/re_[A-Za-z0-9]{8,}/.test(whole), 'an API key shape appeared');
      assert.ok(!/eyJ[A-Za-z0-9_-]{10,}\./.test(whole), 'a JWT shape appeared');
      assert.ok(!/service_role/.test(whole));
    }
  });

  test('every kind has a human label for the console', () => {
    for (const kind of [
      'application_received',
      'application_approved',
      'application_rejected',
      'admin_new_application',
    ] as const) {
      assert.ok(EMAIL_KIND_LABELS[kind], `no label for ${kind}`);
    }
  });
});

describe('applicationReceivedEmail', () => {
  test('carries the reference in the subject, the HTML and the text', () => {
    const message = applicationReceivedEmail(APPLICANT);

    // Without this the message is useless: the reference is half of what the
    // applicant needs to check their status later.
    assert.ok(message.subject.includes(APPLICANT.reference));
    assert.ok(message.html.includes(APPLICANT.reference));
    assert.ok(message.text.includes(APPLICANT.reference));
  });

  test('greets by first name only', () => {
    assert.ok(applicationReceivedEmail(APPLICANT).html.includes('Thabo'));
    assert.ok(
      !applicationReceivedEmail(APPLICANT).html.includes('Thabo Mokoena,'),
      'the greeting should use the first name, not the full name'
    );
  });

  test('survives a single-word name without producing "undefined"', () => {
    const message = applicationReceivedEmail({ ...APPLICANT, fullName: 'Zola' });
    assert.ok(message.html.includes('Zola'));
    assert.ok(!message.html.includes('undefined'));
    assert.ok(!message.text.includes('undefined'));
  });
});

describe('applicationRejectedEmail', () => {
  test('includes a reason the reviewer chose to share', () => {
    const reason = 'Come back once you have a few months of shots at FALE.';
    const message = applicationRejectedEmail(APPLICANT, reason);

    assert.ok(message.html.includes(reason));
    assert.ok(message.text.includes(reason));
  });

  test('includes NO reason section when there is nothing to share', () => {
    const message = applicationRejectedEmail(APPLICANT, null);

    assert.ok(!message.html.includes('Reviewer note'));
    assert.ok(!message.text.includes('REVIEWER NOTE'));
    // The message still has to stand on its own.
    assert.ok(message.html.includes(APPLICANT.reference));
  });

  test('an internal-only reason passed as null cannot leak', () => {
    // The caller decides; this asserts the template has no other path by
    // which a reason could reach the page.
    const internal = 'INTERNAL: portfolio is thin and the airside claim is wrong';
    const message = applicationRejectedEmail(APPLICANT, null);

    assert.ok(!message.html.includes(internal));
    assert.ok(!message.html.includes('INTERNAL'));
  });
});

describe('HTML escaping', () => {
  test('a name containing markup cannot inject into the message', () => {
    const hostile: ApplicationSummary = {
      reference: 'V1-AAAAAAAA',
      fullName: '<script>alert(1)</script>',
      instagramUsername: '"><img src=x onerror=alert(1)>',
      location: "Jo'burg & <b>surrounds</b>",
    };

    for (const message of [
      applicationReceivedEmail(hostile),
      applicationApprovedEmail(hostile),
      applicationRejectedEmail(hostile, null),
      adminNewApplicationEmail(hostile, 'id'),
    ]) {
      // The payload may appear as visible text — that is the point of
      // escaping. What must never appear is a live tag or attribute, so the
      // assertion is about the raw '<' of the payload, not its text.
      assert.ok(
        !message.html.includes('<script'),
        'a script tag reached the message body'
      );
      assert.ok(
        !message.html.includes('<img'),
        'an img tag reached the message body'
      );
      // And the payload IS present, escaped — proving it was rendered rather
      // than silently dropped, which would hide a future regression.
      assert.ok(
        message.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'),
        'the hostile name should be rendered as escaped text'
      );
    }
  });

  test('a rejection reason is escaped too', () => {
    const message = applicationRejectedEmail(
      APPLICANT,
      'See <b>our</b> rules & the "portfolio" note'
    );

    assert.ok(!message.html.includes('<b>our</b>'));
    assert.ok(message.html.includes('&lt;b&gt;our&lt;/b&gt;'));
    assert.ok(message.html.includes('&amp;'));
  });

  test('the escaper does not double-escape an ampersand into nonsense', () => {
    const message = applicationReceivedEmail({ ...APPLICANT, fullName: 'A & B' });
    assert.ok(!message.html.includes('&amp;amp;'));
  });
});

describe('adminNewApplicationEmail', () => {
  test('names the applicant and links to the console, carrying nothing more', () => {
    const id = '0243e194-7b41-4817-9fc9-a468b0f33448';
    const message = adminNewApplicationEmail(APPLICANT, id);

    assert.ok(message.subject.includes(APPLICANT.fullName));
    assert.ok(message.subject.includes(APPLICANT.reference));
    assert.ok(message.html.includes(`/admin/applications/${id}`));

    // The alert deliberately does not reproduce the application's free text —
    // that stays behind authentication in the console.
    assert.ok(!message.html.includes('aboutYou'));
    assert.ok(message.html.length < 8000, 'the alert should stay small');
  });
});
