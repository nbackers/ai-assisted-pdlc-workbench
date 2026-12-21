import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDemoData, OUT } from '../scripts/build-demo-data.mjs';

test('demo/data.js is generated from the scenarios and is up to date', () => {
  assert.equal(readFileSync(OUT, 'utf8'), buildDemoData(), 'run: npm run demo:data');
});

test('demo data contains every view the demo needs', () => {
  const window = {};
  new Function('window', readFileSync(OUT, 'utf8'))(window);
  const d = window.WORKBENCH_DATA;
  assert.ok(d.items.length >= 10);
  assert.equal(d.teamsCard.card.type, 'AdaptiveCard');
  assert.ok(d.items.find((i) => i.id === d.jiraDraft.itemId).atlassian.writes.some((w) => w.system === 'jira' && w.action === 'create'));
  assert.ok(d.copilot.turns.length >= 2);
  assert.equal(d.steering.sent.sent, true);
  assert.equal(d.steering.blocked.sent, false);
  assert.ok(d.history.weeks.length >= 8);
});
