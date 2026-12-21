/**
 * Check a scenario run against its `expect` block. Used by the scenario runner and the tests, so the
 * scenarios document behaviour and the tests prove it.
 */

import { pendingRoles } from './approvals.js';

const hasPrefix = (list, want) => list.some((x) => x === want || x.startsWith(want));

/** @returns {string[]} failures, empty when the run matches */
export function checkExpectations(item, expect = {}) {
  const fails = [];
  const add = (m) => fails.push(m);
  const blockedCodes = item.blocked.flatMap((b) => b.codes);
  const jiraWrites = item.atlassian.writes.filter((w) => w.system === 'jira');

  if ('state' in expect && item.state !== expect.state) add(`state: expected ${expect.state}, got ${item.state}`);
  if ('riskClass' in expect && item.riskClass !== expect.riskClass) add(`riskClass: expected ${expect.riskClass}, got ${item.riskClass}`);
  for (const [gate, roles] of Object.entries(expect.required ?? {})) {
    const got = item.gates[gate].required;
    if (JSON.stringify(got) !== JSON.stringify(roles)) add(`required.${gate}: expected ${roles.join(',')}, got ${got.join(',')}`);
  }
  if (expect.pending) {
    const gate = { BRIEF_DRAFTED: 'brief', COMPLIANCE_REVIEW: 'compliance', STORIES_DRAFTED: 'ready' }[item.state];
    const got = gate ? pendingRoles(item, gate) : [];
    if (JSON.stringify(got) !== JSON.stringify(expect.pending)) add(`pending: expected ${expect.pending.join(',')}, got ${got.join(',')}`);
  }
  for (const f of expect.flags_include ?? []) if (!hasPrefix(item.flags, f)) add(`missing flag ${f} (have: ${item.flags.join(' | ')})`);
  if (expect.flags_exactly && JSON.stringify(item.flags) !== JSON.stringify(expect.flags_exactly)) {
    add(`flags: expected [${expect.flags_exactly.join(', ')}], got [${item.flags.join(', ')}]`);
  }
  for (const c of expect.blocked_include ?? []) if (!blockedCodes.includes(c)) add(`missing blocked code ${c} (have: ${blockedCodes.join(', ')})`);
  if (expect.dor_problems_include) {
    const got = (item.dor?.problems ?? []).map((p) => `${p.code}${p.story ? `:${p.story}` : ''}`);
    for (const p of expect.dor_problems_include) if (!hasPrefix(got, p)) add(`missing DoR problem ${p} (have: ${got.join(', ')})`);
  }
  if (expect.jira) {
    const creates = jiraWrites.filter((w) => w.action === 'create').length;
    const moves = jiraWrites.filter((w) => w.action === 'move').length;
    if (creates !== expect.jira.creates) add(`jira creates: expected ${expect.jira.creates}, got ${creates}`);
    if (moves !== expect.jira.moves) add(`jira moves: expected ${expect.jira.moves}, got ${moves}`);
  }
  if (expect.jira_text_excludes) {
    const text = JSON.stringify(jiraWrites);
    for (const s of expect.jira_text_excludes) if (text.includes(s)) add(`Jira draft contains ${s}`);
  }
  if ('confluence_writes' in expect) {
    const n = item.atlassian.writes.filter((w) => w.system === 'confluence').length;
    if (n !== expect.confluence_writes) add(`confluence writes: expected ${expect.confluence_writes}, got ${n}`);
  }
  if (expect.outbound_sent) {
    const got = item.outbound.map((o) => o.sent);
    if (JSON.stringify(got) !== JSON.stringify(expect.outbound_sent)) add(`outbound: expected ${expect.outbound_sent}, got ${got}`);
  }
  if ('cards_posted' in expect && item.cards.length !== expect.cards_posted) add(`cards posted: expected ${expect.cards_posted}, got ${item.cards.length}`);
  if ('needs_human' in expect && (item.needsHuman?.agent ?? null) !== expect.needs_human) add(`needsHuman: expected ${expect.needs_human}, got ${item.needsHuman?.agent ?? null}`);
  for (const [fid, state] of Object.entries(expect.findings ?? {})) {
    const f = item.compliance?.findings.find((x) => x.id === fid);
    if (f?.state !== state) add(`finding ${fid}: expected ${state}, got ${f?.state}`);
  }
  for (const [gate, people] of Object.entries(expect.approved_by ?? {})) {
    const got = item.gates[gate].approvals.map((a) => a.by);
    if (JSON.stringify(got) !== JSON.stringify(people)) add(`approved_by.${gate}: expected ${people}, got ${got}`);
  }
  return fails;
}
