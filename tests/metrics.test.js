import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { loadContext, runScenario } from '../src/workbench.js';
import { agentStats, autonomyEvidence, cycleTimeHours, gateMetrics } from '../src/metrics.js';

const ctx = loadContext();
const dir = new URL('../data/scenarios/', import.meta.url);
const items = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
  .map((f) => runScenario(JSON.parse(readFileSync(new URL(f, dir), 'utf8')), ctx).item);
const byId = Object.fromEntries(items.map((i) => [i.id, i]));

test('time in gate is measured from opening to passing', () => {
  const m = gateMetrics(byId['WG-101']);
  assert.equal(m.brief.hoursInGate, 6.4);
  assert.ok(m.compliance.passed);
  assert.deepEqual(m.brief.approvals.map((a) => a.acceptance), ['as_is']);
});

test('an open gate has no time unless asked as of a date', () => {
  const item = byId['WG-103'];
  assert.equal(gateMetrics(item).brief.hoursInGate, null);
  assert.ok(gateMetrics(item, { asOf: '2026-11-18T09:10:00+11:00' }).brief.hoursInGate > 0);
});

test('returns and redrafts are counted', () => {
  const m = gateMetrics(byId['WG-105']);
  assert.equal(m.brief.returns, 1);
  assert.equal(m.brief.redrafts, 1);
});

test('cycle time runs from idea to ready for build', () => {
  assert.ok(cycleTimeHours(byId['WG-101']) > 0);
  assert.equal(cycleTimeHours(byId['WG-103']), null);
});

test('agent stats count acceptance, rework and guard interventions', () => {
  const s = agentStats(items);
  assert.ok(s['brief-shaper'].drafts > 0);
  assert.ok(s['brief-shaper'].guardInterventions > 0);
  assert.ok(s['compliance-reviewer'].guardInterventions >= 3);
  assert.ok(s['brief-shaper'].reworkRate > 0);
});

test('twelve scenarios are not enough evidence for more autonomy', () => {
  const e = autonomyEvidence(agentStats(items));
  for (const a of Object.values(e)) {
    assert.equal(a.meetsBar, false);
    assert.match(a.reasons[0], /reviewed drafts/);
  }
});

test('a long clean history meets the bar, and the recommendation is still for a person to decide', () => {
  const e = autonomyEvidence({ 'story-writer': { drafts: 60, asIs: 56, minor: 4, major: 0, returns: 1, guardInterventions: 0, acceptedAsIsRate: 56 / 61, reworkRate: 1 / 61 } });
  assert.equal(e['story-writer'].meetsBar, true);
  assert.match(e['story-writer'].recommendation, /A person may consider sampled review/);
});

test('the synthetic history file computes as the README describes', () => {
  const h = JSON.parse(readFileSync(new URL('../data/metrics-history.json', import.meta.url), 'utf8'));
  const e = autonomyEvidence(h.agents);
  assert.equal(e['story-writer'].meetsBar, true);
  assert.equal(e['brief-shaper'].meetsBar, false);
  assert.equal(e['compliance-reviewer'].meetsBar, false);
});
