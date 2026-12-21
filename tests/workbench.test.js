import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { loadContext, runScenario, createItem, draftBrief, approve, sendSteeringSummary } from '../src/workbench.js';
import { checkExpectations } from '../src/expect.js';

const ctx = loadContext();
const dir = new URL('../data/scenarios/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const load = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));

test('there are at least ten scenarios', () => {
  assert.ok(files.length >= 10);
});

for (const f of files) {
  test(`scenario ${f.replace('.json', '')} matches its expectations`, () => {
    const sc = load(f);
    const { item } = runScenario(sc, ctx);
    assert.deepEqual(checkExpectations(item, sc.expect), []);
  });
}

test('every scenario ends in a state code allows, with no agent approval recorded', () => {
  for (const f of files) {
    const { item } = runScenario(load(f), ctx);
    for (const g of Object.values(item.gates)) for (const a of g.approvals) assert.ok(!a.by.startsWith('agent:'), `${f}: agent approval`);
    const ids = item.atlassian.writes.filter((w) => w.actor.startsWith('agent:') && w.system === 'jira').map((w) => w.project);
    assert.ok(ids.every((p) => p === 'WGDRAFT'), `${f}: agent wrote outside the sandbox`);
    assert.ok(!item.atlassian.writes.some((w) => w.actor.startsWith('agent:') && ['transition', 'move', 'delete'].includes(w.action)), `${f}: agent transitioned`);
  }
});

test('nothing goes out by Outlook unless every recipient is allowed', () => {
  for (const f of files) {
    for (const o of runScenario(load(f), ctx).item.outbound) {
      if (o.sent) assert.ok([...o.to, ...o.cc].every((r) => r.toLowerCase().endsWith('@woodgrovebank.com')), f);
    }
  }
});

test('a gate passes only once every required role has approved', () => {
  const sc = load(files.find((f) => f.startsWith('02')));
  const item = createItem(sc.item, sc.item.at);
  draftBrief(item, sc.agents.brief, ctx, '2026-11-09T00:10:00Z');
  approve(item, { gate: 'brief', by: 'head.of.product@woodgrovebank.com', role: 'head_of_product' }, ctx, '2026-11-09T01:00:00Z');
  assert.equal(item.state, 'BRIEF_DRAFTED');
  approve(item, { gate: 'brief', by: 'risk.partner@woodgrovebank.com', role: 'risk_partner' }, ctx, '2026-11-09T02:00:00Z');
  assert.equal(item.state, 'BRIEF_APPROVED');
});

test('the brief draft lands in Confluence as a draft under the agent drafts parent', () => {
  const { item } = runScenario(load(files[0]), ctx);
  const page = item.atlassian.writes.find((w) => w.system === 'confluence');
  assert.equal(page.status, 'draft');
  assert.equal(page.actor, 'agent:lifecycle-coordinator');
});

test('a redraft clears approvals already given at that gate', () => {
  const sc = load(files.find((f) => f.startsWith('03')));
  const item = createItem(sc.item, sc.item.at);
  draftBrief(item, sc.agents.brief, ctx, '2026-11-16T00:10:00Z');
  approve(item, { gate: 'brief', by: 'head.of.product@woodgrovebank.com', role: 'head_of_product' }, ctx, '2026-11-16T01:00:00Z');
  assert.equal(item.gates.brief.approvals.length, 1);
  draftBrief(item, sc.agents.brief, ctx, '2026-11-16T02:00:00Z');
  assert.equal(item.gates.brief.approvals.length, 0);
});

test('a summary across all items is metadata only', () => {
  const items = files.map((f) => runScenario(load(f), ctx).item);
  const entry = sendSteeringSummary(items, { to: ['steering.group@woodgrovebank.com'], weekEnding: '2026-12-11' }, ctx, '2026-12-11T05:00:00Z');
  assert.equal(entry.sent, true);
  assert.doesNotMatch(entry.text, /40981277|example\.net|skip compliance/i);
  assert.match(entry.text, /WG-102/);
});
