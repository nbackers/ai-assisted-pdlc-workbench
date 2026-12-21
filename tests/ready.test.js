import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkDefinitionOfReady } from '../src/ready.js';

const good = {
  id: 'S1', epic_id: 'E1', title: 'Show status', user_story: 'As a customer I want to see status.',
  acceptance_criteria: [{ given: 'an open application', when: 'the customer opens the page', then: 'the status is shown within 15 minutes of a change' }],
  linked_findings: ['F1'], notes: '',
};
const accepted = [{ id: 'F1', severity: 'condition', state: 'accepted' }];
const codes = (r) => r.problems.map((p) => p.code);

test('a complete story with closed findings is ready', () => {
  assert.deepEqual(checkDefinitionOfReady({ stories: [good], findings: accepted }), { ready: true, problems: [] });
});

test('no stories is not ready', () => {
  assert.deepEqual(codes(checkDefinitionOfReady({ stories: [] })), ['no-stories']);
});

test('a story without acceptance criteria fails', () => {
  const r = checkDefinitionOfReady({ stories: [{ ...good, acceptance_criteria: [] }], findings: accepted });
  assert.ok(codes(r).includes('no-acceptance-criteria'));
});

test('a criterion missing its when fails', () => {
  const r = checkDefinitionOfReady({ stories: [{ ...good, acceptance_criteria: [{ given: 'x thing', when: '', then: 'shown in 2 seconds' }] }], findings: accepted });
  assert.ok(codes(r).includes('criterion-incomplete'));
});

test('vague words without a measure are not testable', () => {
  const r = checkDefinitionOfReady({ stories: [{ ...good, acceptance_criteria: [{ given: 'a customer', when: 'they open it', then: 'the screen is user-friendly' }] }], findings: accepted });
  assert.ok(codes(r).includes('criterion-not-testable'));
});

test('a vague word with a measurable value is testable', () => {
  const r = checkDefinitionOfReady({ stories: [{ ...good, acceptance_criteria: [{ given: 'a customer', when: 'they open it', then: 'the page loads fast, under 2 seconds at the 95th percentile' }] }], findings: accepted });
  assert.equal(r.ready, true);
});

test('TBD, TBC, TODO and to be confirmed fail anywhere in the story', () => {
  for (const p of ['channel TBD', 'TBC', 'TODO: wording', 'to be confirmed']) {
    const r = checkDefinitionOfReady({ stories: [{ ...good, notes: p }], findings: accepted });
    assert.ok(codes(r).includes('placeholder-text'), p);
  }
});

test('a linked finding that is still open fails', () => {
  const r = checkDefinitionOfReady({ stories: [good], findings: [{ id: 'F1', severity: 'condition', state: 'open' }] });
  assert.ok(codes(r).includes('linked-finding-open'));
});

test('a link to a finding that does not exist fails', () => {
  const r = checkDefinitionOfReady({ stories: [{ ...good, linked_findings: ['F9'] }], findings: accepted });
  assert.ok(codes(r).includes('unknown-finding'));
});

test('an accepted condition with no implementing story fails', () => {
  const r = checkDefinitionOfReady({ stories: [{ ...good, linked_findings: [] }], findings: accepted });
  assert.ok(codes(r).includes('condition-not-implemented'));
});

test('an open blocking finding anywhere fails', () => {
  const r = checkDefinitionOfReady({ stories: [good], findings: [...accepted, { id: 'GAP-privacy', severity: 'blocking', state: 'open' }] });
  assert.ok(codes(r).includes('blocking-finding-open'));
});
