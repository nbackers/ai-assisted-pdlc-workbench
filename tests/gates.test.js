import { test } from 'node:test';
import assert from 'node:assert/strict';

import { STATES, TRANSITIONS, checkTransition, gateAt } from '../src/gates.js';

test('states run in lifecycle order', () => {
  assert.deepEqual(STATES, ['IDEA', 'BRIEF_DRAFTED', 'BRIEF_APPROVED', 'COMPLIANCE_REVIEW', 'COMPLIANCE_ACCEPTED', 'STORIES_DRAFTED', 'READY_FOR_BUILD', 'IN_DELIVERY']);
});

test('no transition skips a gate', () => {
  for (const t of TRANSITIONS) {
    const jump = STATES.indexOf(t.to) - STATES.indexOf(t.from);
    assert.ok(jump <= 1, `${t.from} -> ${t.to} skips a state`);
  }
});

test('idea cannot jump to ready for build', () => {
  const r = checkTransition({ from: 'IDEA', to: 'READY_FOR_BUILD', actor: 'agent:lifecycle-coordinator' });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'invalid-transition');
});

test('an agent cannot pass a gate even where the transition exists', () => {
  const r = checkTransition({ from: 'BRIEF_DRAFTED', to: 'BRIEF_APPROVED', actor: 'agent:lifecycle-coordinator' });
  assert.equal(r.code, 'agent-cannot-pass-gate');
});

test('an agent cannot hand over to delivery', () => {
  const r = checkTransition({ from: 'READY_FOR_BUILD', to: 'IN_DELIVERY', actor: 'agent:lifecycle-coordinator' });
  assert.equal(r.code, 'agent-cannot-pass-gate');
});

test('draft steps are allowed for the orchestrator after agent output', () => {
  assert.equal(checkTransition({ from: 'IDEA', to: 'BRIEF_DRAFTED', kind: 'draft', actor: 'agent:brief-shaper' }).ok, true);
});

test('step kind must match the transition', () => {
  const r = checkTransition({ from: 'BRIEF_DRAFTED', to: 'BRIEF_APPROVED', kind: 'draft', actor: 'system' });
  assert.equal(r.code, 'wrong-step-kind');
});

test('unknown states are rejected', () => {
  assert.equal(checkTransition({ from: 'IDEA', to: 'SHIPPED', actor: 'x' }).code, 'unknown-state');
});

test('gateAt maps waiting states to gates', () => {
  assert.equal(gateAt('BRIEF_DRAFTED'), 'brief');
  assert.equal(gateAt('COMPLIANCE_REVIEW'), 'compliance');
  assert.equal(gateAt('STORIES_DRAFTED'), 'ready');
  assert.equal(gateAt('IN_DELIVERY'), null);
});
