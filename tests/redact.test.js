import { test } from 'node:test';
import assert from 'node:assert/strict';

import { redact, redactDeep } from '../src/redact.js';

test('emails, member numbers and phone numbers are removed', () => {
  const r = redact('From j.citizen@example.net, member number 40981277, call 0412 345 678.');
  assert.doesNotMatch(r.text, /example\.net|40981277|0412/);
  assert.deepEqual(r.redactions.sort(), ['email', 'member-number', 'phone']);
});

test('staff addresses at kept domains survive', () => {
  const r = redact('Ask compliance.officer@woodgrovebank.com', { keepEmailDomains: ['woodgrovebank.com'] });
  assert.match(r.text, /compliance\.officer@woodgrovebank\.com/);
  assert.deepEqual(r.redactions, []);
});

test('bank accounts are labelled as bank accounts, not card numbers', () => {
  const r = redact('BSB and account 062-000 12345678');
  assert.deepEqual(r.redactions, ['bank-account']);
});

test('card numbers, tax file numbers and dates of birth are removed', () => {
  const r = redact('Card 4111 1111 1111 1111, TFN 123 456 782, DOB: 03/04/1961');
  assert.deepEqual(r.redactions.sort(), ['card-number', 'date-of-birth', 'tax-file-number']);
});

test('ordinary product text is untouched', () => {
  const text = 'Send the notice 21 days before maturity, with a reminder at 7 days. Fee tiers at 0.85 percent.';
  assert.equal(redact(text).text, text);
});

test('redactDeep walks nested fields', () => {
  const r = redactDeep({ a: ['x@example.net'], b: { c: 'customer id 1234567' }, n: 3 });
  assert.equal(r.value.n, 3);
  assert.doesNotMatch(JSON.stringify(r.value), /example\.net|1234567/);
});
