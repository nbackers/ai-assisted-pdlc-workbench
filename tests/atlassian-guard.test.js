import { test } from 'node:test';
import assert from 'node:assert/strict';

import { guardAtlassianWrite } from '../src/atlassian-guard.js';

const AGENT = 'agent:lifecycle-coordinator';
const item = (state = 'STORIES_DRAFTED', approvals = []) => ({ id: 'WG-T1', state, gates: { ready: { approvals } } });

test('an agent may create a draft in the sandbox; labels are forced', () => {
  const r = guardAtlassianWrite({ system: 'jira', action: 'create', actor: AGENT, project: 'WGDRAFT', fields: { summary: 'S1' } }, { item: item() });
  assert.equal(r.allowed, true);
  assert.ok(r.op.labels.includes('agent-draft'));
  assert.ok(r.op.labels.includes('WG-T1'));
});

test('an agent cannot create in a delivery project', () => {
  const r = guardAtlassianWrite({ system: 'jira', action: 'create', actor: AGENT, project: 'WRP', fields: {} }, { item: item() });
  assert.equal(r.code, 'agent-write-outside-sandbox');
});

test('an agent cannot transition any ticket', () => {
  for (const project of ['WRP', 'WGDRAFT']) {
    const r = guardAtlassianWrite({ system: 'jira', action: 'transition', actor: AGENT, issue: { key: `${project}-1`, project } });
    assert.equal(r.code, 'agent-cannot-transition');
  }
});

test('an agent cannot delete or move tickets', () => {
  assert.equal(guardAtlassianWrite({ system: 'jira', action: 'delete', actor: AGENT, issue: { project: 'WGDRAFT' } }).code, 'agent-cannot-delete');
  assert.equal(guardAtlassianWrite({ system: 'jira', action: 'move', actor: AGENT, toProject: 'WRP' }).code, 'agent-cannot-promote');
});

test('an agent cannot set status, assignee or sprint, even on its own draft', () => {
  for (const field of ['status', 'assignee', 'sprint']) {
    const r = guardAtlassianWrite({ system: 'jira', action: 'update', actor: AGENT, issue: { project: 'WGDRAFT', labels: ['agent-draft'] }, fields: { [field]: 'x' } });
    assert.equal(r.code, 'agent-forbidden-field', field);
  }
});

test('an agent cannot update a sandbox issue it did not draft', () => {
  const r = guardAtlassianWrite({ system: 'jira', action: 'update', actor: AGENT, issue: { project: 'WGDRAFT', labels: [] }, fields: { summary: 'x' } });
  assert.equal(r.code, 'agent-write-not-a-draft');
});

test('agent drafts are redacted before they are written', () => {
  const r = guardAtlassianWrite({ system: 'jira', action: 'create', actor: AGENT, project: 'WGDRAFT', fields: { notes: 'member number 40981277' } }, { item: item() });
  assert.doesNotMatch(r.op.fields.notes, /40981277/);
  assert.deepEqual(r.redactions, ['member-number']);
});

test('a person cannot move drafts into delivery before the ready gate', () => {
  const r = guardAtlassianWrite({ system: 'jira', action: 'move', actor: 'engineering.lead@woodgrovebank.com', toProject: 'WRP' }, { item: item('STORIES_DRAFTED') });
  assert.equal(r.code, 'promotion-before-ready');
});

test('a person can move drafts after the ready gate; the draft label is removed', () => {
  const r = guardAtlassianWrite(
    { system: 'jira', action: 'move', actor: 'engineering.lead@woodgrovebank.com', toProject: 'WRP', labels: ['agent-draft', 'WG-T1'] },
    { item: item('READY_FOR_BUILD', [{ by: 'engineering.lead@woodgrovebank.com' }]) },
  );
  assert.equal(r.allowed, true);
  assert.deepEqual(r.op.labels, ['WG-T1']);
});

test('moves only go to known delivery projects', () => {
  const r = guardAtlassianWrite({ system: 'jira', action: 'move', actor: 'engineering.lead@woodgrovebank.com', toProject: 'HR' }, { item: item('READY_FOR_BUILD', [{ by: 'x' }]) });
  assert.equal(r.code, 'unknown-delivery-project');
});

test('Confluence: an agent writes drafts under the drafts parent only, and never publishes', () => {
  const ok = { system: 'confluence', action: 'create_page', actor: AGENT, space: 'WPROD', parent: 'Product briefs/Agent drafts', status: 'draft', fields: { title: 't' } };
  assert.equal(guardAtlassianWrite(ok).allowed, true);
  assert.equal(guardAtlassianWrite({ ...ok, parent: 'Product briefs' }).code, 'agent-write-outside-drafts');
  assert.equal(guardAtlassianWrite({ ...ok, status: 'current' }).code, 'agent-cannot-publish');
  assert.equal(guardAtlassianWrite({ ...ok, action: 'publish' }).code, 'agent-cannot-publish');
});

test('unknown systems and missing actors are refused', () => {
  assert.equal(guardAtlassianWrite({ system: 'servicenow', action: 'create', actor: AGENT }).code, 'unknown-system');
  assert.equal(guardAtlassianWrite({ system: 'jira', action: 'create' }).code, 'missing-actor');
});
