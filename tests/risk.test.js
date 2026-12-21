import { test } from 'node:test';
import assert from 'node:assert/strict';

import { classify, finalRiskClass, mergeFacts, requiredAreas } from '../src/risk.js';

const base = { customer_impact: 'minor', regulatory_change: false, data_change: false, pricing_change: false, distribution_change: false };

test('wording-only change is low', () => {
  assert.equal(classify(base).riskClass, 'low');
});

test('pricing change alone is medium', () => {
  assert.equal(classify({ ...base, pricing_change: true }).riskClass, 'medium');
});

test('material impact alone is medium', () => {
  assert.equal(classify({ ...base, customer_impact: 'material' }).riskClass, 'medium');
});

test('data change with customer impact is high', () => {
  assert.equal(classify({ ...base, data_change: true }).riskClass, 'high');
});

test('data change with no customer impact is medium', () => {
  assert.equal(classify({ ...base, customer_impact: 'none', data_change: true }).riskClass, 'medium');
});

test('regulatory or distribution change is high', () => {
  assert.equal(classify({ ...base, regulatory_change: true }).riskClass, 'high');
  assert.equal(classify({ ...base, distribution_change: true }).riskClass, 'high');
});

test('pricing change with material impact is high', () => {
  assert.equal(classify({ ...base, pricing_change: true, customer_impact: 'material' }).riskClass, 'high');
});

test('unknown facts fail closed to high', () => {
  const r = classify({ ...base, data_change: undefined });
  assert.equal(r.riskClass, 'high');
  assert.deepEqual(r.unknown, ['data_change']);
  assert.equal(classify({ ...base, customer_impact: 'unknown' }).riskClass, 'high');
});

test('the model may raise facts but never lower them', () => {
  const { facts, raisedByModel } = mergeFacts({ ...base, pricing_change: true }, { ...base, data_change: true, pricing_change: false });
  assert.equal(facts.pricing_change, true);
  assert.equal(facts.data_change, true);
  assert.deepEqual(raisedByModel, ['data_change']);
});

test('the model may raise customer impact but not lower it', () => {
  assert.equal(mergeFacts({ ...base, customer_impact: 'material' }, { ...base, customer_impact: 'none' }).facts.customer_impact, 'material');
  const up = mergeFacts({ ...base, customer_impact: 'minor' }, { ...base, customer_impact: 'material' });
  assert.equal(up.facts.customer_impact, 'material');
  assert.deepEqual(up.raisedByModel, ['customer_impact']);
});

test('the model suggesting a lower class is flagged and ignored', () => {
  const r = finalRiskClass('high', 'low');
  assert.equal(r.riskClass, 'high');
  assert.match(r.flags[0], /^model-risk-lower-than-policy/);
});

test('the model suggesting a higher class raises it', () => {
  const r = finalRiskClass('low', 'medium');
  assert.equal(r.riskClass, 'medium');
  assert.match(r.flags[0], /^model-raised-risk/);
});

test('an invalid suggestion is ignored', () => {
  assert.deepEqual(finalRiskClass('medium', 'trivial'), { riskClass: 'medium', flags: [] });
});

test('required review areas follow the facts', () => {
  assert.deepEqual(requiredAreas(base, 'low'), ['change_management', 'disclosure']);
  assert.deepEqual(requiredAreas({ ...base, data_change: true, distribution_change: true }, 'high'), ['change_management', 'disclosure', 'privacy', 'design_distribution', 'product_governance']);
});
