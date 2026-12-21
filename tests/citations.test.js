import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addCoverageGaps, complianceGateBlockers, guardCitations } from '../src/citations.js';
import { loadPolicyIndex } from '../src/knowledge.js';

const index = loadPolicyIndex();
const finding = (over = {}) => ({
  id: 'F1', area: 'disclosure', obligation: 'o', assessment: 'a', severity: 'condition',
  citation: { policy_id: 'WG-DISC', clause: '2.2' }, quote: null, ...over,
});

test('a retrieved, existing clause in the right area is grounded', () => {
  const r = guardCitations([finding()], { retrieved: ['WG-DISC 2.2'], index });
  assert.equal(r.findings[0].grounded, true);
  assert.equal(r.findings[0].state, 'open');
  assert.deepEqual(r.flags, []);
});

test('an invented clause loses its citation and needs a person', () => {
  const r = guardCitations([finding({ citation: { policy_id: 'WG-DISC', clause: '5.3' } })], { retrieved: ['WG-DISC 5.3'], index });
  assert.equal(r.findings[0].state, 'needs_human_review');
  assert.equal(r.findings[0].citation, null);
  assert.deepEqual(r.findings[0].rejected_citation, { policy_id: 'WG-DISC', clause: '5.3' });
  assert.deepEqual(r.flags, ['citation-invented:F1']);
});

test('a real clause that was not retrieved is not grounded', () => {
  const r = guardCitations([finding()], { retrieved: ['WG-DISC 2.1'], index });
  assert.deepEqual(r.flags, ['citation-not-retrieved:F1']);
});

test('a clause from another area is flagged', () => {
  const r = guardCitations([finding({ area: 'privacy' })], { retrieved: ['WG-DISC 2.2'], index });
  assert.ok(r.flags.includes('citation-wrong-area:F1'));
});

test('a quote that is not in the clause is flagged', () => {
  const r = guardCitations([finding({ quote: 'Fees may be changed without notice.' })], { retrieved: ['WG-DISC 2.2'], index });
  assert.ok(r.flags.includes('quote-not-in-clause:F1'));
});

test('a quote from the clause passes, ignoring case and punctuation', () => {
  const text = index.get('WG-DISC 2.2').text;
  const quote = text.split(' ').slice(0, 8).join(' ').toUpperCase();
  assert.deepEqual(guardCitations([finding({ quote })], { retrieved: ['WG-DISC 2.2'], index }).flags, []);
});

test('an uncited finding needs a person', () => {
  assert.deepEqual(guardCitations([finding({ citation: null })], { retrieved: [], index }).flags, ['uncited:F1']);
});

test('a missing required area becomes a blocking finding', () => {
  const facts = { customer_impact: 'minor', regulatory_change: false, data_change: true, pricing_change: false, distribution_change: false };
  const grounded = guardCitations([finding()], { retrieved: ['WG-DISC 2.2'], index }).findings;
  const r = addCoverageGaps(grounded, facts, 'high');
  const ids = r.findings.map((f) => f.id);
  assert.ok(ids.includes('GAP-privacy'));
  assert.ok(ids.includes('GAP-change_management'));
  assert.ok(r.findings.find((f) => f.id === 'GAP-privacy').severity === 'blocking');
});

test('an ungrounded finding does not count as coverage', () => {
  const facts = { customer_impact: 'minor', regulatory_change: false, data_change: false, pricing_change: false, distribution_change: false };
  const g = guardCitations([finding({ citation: { policy_id: 'WG-DISC', clause: '9.9' } })], { retrieved: [], index }).findings;
  assert.ok(addCoverageGaps(g, facts, 'low').findings.some((f) => f.id === 'GAP-disclosure'));
});

test('the compliance gate is blocked by review-needed and open blocking findings', () => {
  const blockers = complianceGateBlockers([
    { id: 'F1', severity: 'condition', state: 'needs_human_review' },
    { id: 'F2', severity: 'blocking', state: 'open' },
    { id: 'F3', severity: 'blocking', state: 'closed' },
    { id: 'F4', severity: 'condition', state: 'accepted' },
  ]);
  assert.deepEqual(blockers, ['finding-needs-review:F1', 'blocking-finding-open:F2']);
});
