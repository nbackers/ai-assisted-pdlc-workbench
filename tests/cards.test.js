import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { loadContext, runScenario } from '../src/workbench.js';
import { buildGateApprovalCard } from '../src/cards.js';

const ctx = loadContext();
const scenario = (name) => {
  const file = readdirSync(new URL('../data/scenarios/', import.meta.url)).find((f) => f.startsWith(name));
  return JSON.parse(readFileSync(new URL(`../data/scenarios/${file}`, import.meta.url), 'utf8'));
};

const planner = runScenario(scenario('02'), ctx).item;

test('the compliance card for the planner is built and carries metadata only', () => {
  const r = buildGateApprovalCard(planner, 'compliance');
  assert.equal(r.ok, true);
  const json = JSON.stringify(r.card);
  assert.equal(r.card.version, '1.5');
  assert.match(json, /WG-102/);
  assert.match(json, /Waiting: Privacy Officer/);
  assert.doesNotMatch(json, /privacy impact assessment approved by the Privacy Officer/i, 'no finding text on the card');
});

test('the card offers approve, return and open, with stable verbs', () => {
  const { card } = buildGateApprovalCard(planner, 'compliance');
  assert.deepEqual(card.actions.map((a) => a.data?.verb ?? a.type), ['gate.approve', 'gate.return', 'Action.OpenUrl']);
  assert.equal(card.actions[2].url, '${{WORKBENCH_URL}}#item/WG-102');
});

test('the card asks how much the approver changed the draft', () => {
  const { card } = buildGateApprovalCard(planner, 'compliance');
  const choice = card.body.find((b) => b.id === 'acceptance');
  assert.deepEqual(choice.choices.map((c) => c.value), ['as_is', 'minor_edits', 'major_edits']);
});

test('no card is sent for a gate that is not open', () => {
  assert.deepEqual(buildGateApprovalCard(planner, 'ready'), { ok: false, blockers: ['gate-not-open:ready'] });
});

test('no ready card is sent when the definition of ready fails', () => {
  const item = runScenario(scenario('06'), ctx).item;
  const r = buildGateApprovalCard(item, 'ready');
  assert.equal(r.ok, false);
  assert.ok(r.blockers.includes('no-acceptance-criteria'));
});

test('the flow card template uses the same verbs and inputs as the builder', () => {
  const tpl = readFileSync(new URL('../flows/cards/gate-approval.json', import.meta.url), 'utf8');
  for (const s of ['gate.approve', 'gate.return', '"acceptance"', '"reason"', '"version": "1.5"']) assert.ok(tpl.includes(s), s);
});
