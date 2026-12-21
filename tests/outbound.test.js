import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildSteeringSummary, checkRecipients, checkTeamsTarget, guardSend } from '../src/outbound.js';

test('an internal recipient is allowed', () => {
  assert.equal(checkRecipients(['steering.group@woodgrovebank.com']).ok, true);
});

test('an external recipient is blocked', () => {
  const r = checkRecipients(['advisory.partner@fabrikam.com']);
  assert.equal(r.ok, false);
  assert.equal(r.blocked[0].reason, 'domain-not-allowed');
});

test('lookalike and suffix domains are blocked', () => {
  for (const addr of ['a@woodgrovebank.com.fabrikam.net', 'a@woodgrove-bank.com', 'a@mail.woodgrovebank.com', 'a@woodgrovebank.co']) {
    assert.equal(checkRecipients([addr]).ok, false, addr);
  }
});

test('addresses with two @ signs are not email addresses', () => {
  assert.equal(checkRecipients(['x@fabrikam.com@woodgrovebank.com']).blocked[0].reason, 'not-an-email-address');
});

test('domain matching ignores case', () => {
  assert.equal(checkRecipients(['Steering.Group@WoodgroveBank.com']).ok, true);
});

test('an empty recipient list is blocked', () => {
  assert.equal(checkRecipients([]).blocked[0].reason, 'no-recipients');
});

test('one bad recipient blocks the whole send', () => {
  const r = guardSend({ to: ['steering.group@woodgrovebank.com'], cc: ['advisory.partner@fabrikam.com'] });
  assert.equal(r.sent, false);
  assert.deepEqual(r.to, []);
});

test('Teams posts go only to allowed channels and internal chats', () => {
  assert.equal(checkTeamsTarget({ type: 'channel', channel: 'retirement-product-changes' }).ok, true);
  assert.equal(checkTeamsTarget({ type: 'channel', channel: 'vendor-shared' }).reason, 'channel-not-allowed');
  assert.equal(checkTeamsTarget({ type: 'chat', members: ['a@fabrikam.com'] }).reason, 'member-not-allowed');
  assert.equal(checkTeamsTarget({ type: 'email' }).reason, 'unknown-target');
});

test('the steering summary carries metadata only and is redacted', () => {
  const s = buildSteeringSummary(
    [{ id: 'WG-1', title: 'Call j.citizen@example.net', state: 'BRIEF_DRAFTED', riskClass: 'low', pending: ['head_of_product'], flags: ['x'] }],
    { weekEnding: '2026-12-04' },
  );
  assert.match(s.subject, /week ending 2026-12-04/);
  assert.doesNotMatch(s.text, /example\.net/);
  assert.match(s.text, /WG-1 .*waiting for Head of Product/);
  assert.match(s.html, /<ul>\n<li>/);
});
