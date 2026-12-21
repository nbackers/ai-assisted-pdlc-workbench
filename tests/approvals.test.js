import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkApproval, pendingRoles, requiredApprovers } from '../src/approvals.js';
import { loadContext, createItem } from '../src/workbench.js';

const { roster } = loadContext();
const facts = { customer_impact: 'minor', regulatory_change: false, data_change: false, pricing_change: false, distribution_change: false };

function itemAt(state, { riskClass = 'low', requester = 'product.owner.retirement@woodgrovebank.com', f = facts } = {}) {
  const item = createItem({ id: 'WG-T1', title: 'Test', requester, idea: 'x', facts: f }, '2026-12-01T00:00:00Z');
  item.state = state;
  item.riskClass = riskClass;
  for (const g of ['brief', 'compliance', 'ready']) item.gates[g].required = requiredApprovers(g, riskClass, f);
  return item;
}

const codes = (r) => r.errors.map((e) => e.code);

test('required approvers grow with the class', () => {
  assert.deepEqual(requiredApprovers('brief', 'low', facts), ['head_of_product']);
  assert.deepEqual(requiredApprovers('brief', 'high', facts), ['head_of_product', 'risk_partner']);
  assert.deepEqual(requiredApprovers('ready', 'high', facts), ['engineering_lead', 'head_of_product']);
});

test('distribution change adds the Product Governance Lead at the brief gate', () => {
  assert.ok(requiredApprovers('brief', 'high', { ...facts, distribution_change: true }).includes('product_governance_lead'));
});

test('data change adds the Privacy Officer at the compliance gate', () => {
  assert.ok(requiredApprovers('compliance', 'high', { ...facts, data_change: true }).includes('privacy_officer'));
});

test('an unknown class is treated as high', () => {
  assert.deepEqual(requiredApprovers('brief', 'unclassified', facts), requiredApprovers('brief', 'high', facts));
});

test('a valid approval passes', () => {
  const r = checkApproval({ item: itemAt('BRIEF_DRAFTED'), gate: 'brief', approver: 'head.of.product@woodgrovebank.com', role: 'head_of_product', roster });
  assert.equal(r.ok, true);
});

test('the author cannot approve their own brief', () => {
  const item = itemAt('BRIEF_DRAFTED', { requester: 'head.of.product@woodgrovebank.com' });
  const r = checkApproval({ item, gate: 'brief', approver: 'Head.Of.Product@woodgrovebank.com ', role: 'head_of_product', roster });
  assert.ok(codes(r).includes('author-cannot-approve'));
});

test('an agent cannot approve', () => {
  const r = checkApproval({ item: itemAt('BRIEF_DRAFTED'), gate: 'brief', approver: 'agent:lifecycle-coordinator', role: 'head_of_product', roster });
  assert.deepEqual(codes(r), ['agent-cannot-approve']);
});

test('the approver must hold the role', () => {
  const r = checkApproval({ item: itemAt('BRIEF_DRAFTED'), gate: 'brief', approver: 'risk.partner@woodgrovebank.com', role: 'head_of_product', roster });
  assert.ok(codes(r).includes('role-not-held'));
});

test('a role not required at this gate does not count', () => {
  const r = checkApproval({ item: itemAt('BRIEF_DRAFTED'), gate: 'brief', approver: 'risk.partner@woodgrovebank.com', role: 'risk_partner', roster });
  assert.ok(codes(r).includes('role-not-required'));
});

test('someone outside the roster cannot approve', () => {
  const r = checkApproval({ item: itemAt('BRIEF_DRAFTED'), gate: 'brief', approver: 'new.starter@woodgrovebank.com', role: 'head_of_product', roster });
  assert.ok(codes(r).includes('unknown-approver'));
});

test('a closed gate cannot be approved', () => {
  const r = checkApproval({ item: itemAt('IDEA'), gate: 'brief', approver: 'head.of.product@woodgrovebank.com', role: 'head_of_product', roster });
  assert.deepEqual(codes(r), ['wrong-state']);
});

test('one person fills one role per gate', () => {
  const item = itemAt('STORIES_DRAFTED', { riskClass: 'high' });
  item.gates.ready.approvals.push({ by: 'head.of.product@woodgrovebank.com', role: 'head_of_product' });
  const r = checkApproval({ item, gate: 'ready', approver: 'head.of.product@woodgrovebank.com', role: 'engineering_lead', roster });
  assert.ok(codes(r).includes('one-person-one-role'));
});

test('a role already filled cannot be filled twice', () => {
  const item = itemAt('BRIEF_DRAFTED');
  item.gates.brief.approvals.push({ by: 'head.of.product@woodgrovebank.com', role: 'head_of_product' });
  const r = checkApproval({ item, gate: 'brief', approver: 'deputy.head.of.product@woodgrovebank.com', role: 'head_of_product', roster });
  assert.ok(codes(r).includes('role-already-filled'));
});

test('editing a story makes you an author of the ready gate', () => {
  const item = itemAt('STORIES_DRAFTED');
  item.gates.ready.authors.push('engineering.lead@woodgrovebank.com');
  const r = checkApproval({ item, gate: 'ready', approver: 'engineering.lead@woodgrovebank.com', role: 'engineering_lead', roster });
  assert.ok(codes(r).includes('author-cannot-approve'));
});

test('pending roles shrink as approvals land', () => {
  const item = itemAt('BRIEF_DRAFTED', { riskClass: 'high' });
  assert.deepEqual(pendingRoles(item, 'brief'), ['head_of_product', 'risk_partner']);
  item.gates.brief.approvals.push({ by: 'risk.partner@woodgrovebank.com', role: 'risk_partner' });
  assert.deepEqual(pendingRoles(item, 'brief'), ['head_of_product']);
});
