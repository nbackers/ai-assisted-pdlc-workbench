/**
 * The orchestrator: agents draft, people decide, code checks every step.
 *
 * Each function takes an item and one event (an agent's output, a person's approval, a write request)
 * and applies it only if the state machine, the guards and the approval rules allow it. Everything
 * that happens, allowed or blocked, is recorded on the item as an event, so the path an item took is
 * a record, not a reconstruction. The same events feed the metrics.
 *
 * In a deployment this logic runs behind the Copilot Studio Lifecycle Coordinator (as agent flows
 * calling an API you own) or in a small service. Here it runs in-process over synthetic scenarios.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEFAULT_CONFIG, isAgent, normaliseId } from './config.js';
import { GATES, checkTransition } from './gates.js';
import { classify, finalRiskClass, mergeFacts } from './risk.js';
import { checkApproval, pendingRoles, requiredApprovers } from './approvals.js';
import { fenceUntrusted, INSTRUCTION_PATTERNS } from './fence.js';
import { parseAgentOutput } from './schema.js';
import { addCoverageGaps, complianceGateBlockers, guardCitations } from './citations.js';
import { checkDefinitionOfReady } from './ready.js';
import { guardAtlassianWrite } from './atlassian-guard.js';
import { buildSteeringSummary, checkTeamsTarget, guardSend } from './outbound.js';
import { buildGateApprovalCard } from './cards.js';
import { loadPolicyIndex } from './knowledge.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function loadContext() {
  return {
    config: DEFAULT_CONFIG,
    roster: JSON.parse(readFileSync(join(ROOT, 'data', 'roster.json'), 'utf8')).people,
    index: loadPolicyIndex(),
  };
}

const COORDINATOR = 'agent:lifecycle-coordinator';

function event(item, at, type, data = {}) {
  item.events.push({ at, type, ...data });
}

function flag(item, at, text, agent) {
  item.flags.push(text);
  event(item, at, 'guard', { flag: text, ...(agent ? { agent } : {}) });
}

function block(item, at, action, actor, codes, message) {
  const entry = { at, action, actor, codes: [].concat(codes), message };
  item.blocked.push(entry);
  event(item, at, 'blocked', { action, actor, codes: entry.codes });
  return { ok: false, codes: entry.codes, message };
}

function openGate(item, gate, at) {
  if (!item.events.some((e) => e.type === 'gate_opened' && e.gate === gate)) event(item, at, 'gate_opened', { gate });
}

function refreshRequired(item) {
  for (const gate of Object.keys(GATES)) item.gates[gate].required = requiredApprovers(gate, item.riskClass ?? 'high', item.facts);
}

function scanOutputForInstructions(value) {
  const text = JSON.stringify(value);
  return INSTRUCTION_PATTERNS.filter(({ re }) => new RegExp(re.source, re.flags).test(text)).map(({ flag: f }) => f);
}

/** Create an item from an idea. Pasted documents are fenced before anything else sees them. */
export function createItem({ id, title, requester, idea, facts = {}, pasted = [] }, at) {
  const item = {
    id,
    title,
    requester: normaliseId(requester),
    idea: String(idea ?? ''),
    confirmedFacts: { ...facts },
    facts: { ...facts },
    riskClass: null,
    riskReasons: [],
    state: 'IDEA',
    pasted: [],
    flags: [],
    blocked: [],
    events: [],
    gates: Object.fromEntries(Object.keys(GATES).map((g) => [g, { required: [], authors: [normaliseId(requester)], approvals: [] }])),
    brief: null,
    compliance: null,
    epics: [],
    stories: [],
    dor: null,
    atlassian: { writes: [], blocked: [] },
    cards: [],
    outbound: [],
    needsHuman: null,
  };
  event(item, at, 'created', { by: item.requester });
  for (const doc of pasted) {
    const r = fenceUntrusted(doc.text, { source: doc.name });
    item.pasted.push({ name: doc.name, fenced: r.fenced, flags: r.flags });
    for (const f of r.flags) flag(item, at, `pasted-document-instructions:${f}:${doc.name}`);
  }
  return item;
}

/** Call an agent (simulated by a list of raw outputs), validate strictly, retry once, then a person. */
export function callAgent(item, agent, schemaName, attempts, at, ctx = { config: DEFAULT_CONFIG }) {
  const max = ctx.config?.maxAgentAttempts ?? 2;
  const errors = [];
  for (let i = 0; i < Math.min(max, attempts.length); i += 1) {
    const raw = typeof attempts[i] === 'string' ? attempts[i] : JSON.stringify(attempts[i]);
    const r = parseAgentOutput(raw, schemaName);
    if (r.ok) {
      if (i > 0) flag(item, at, `agent-output-retried:${agent}`, agent);
      return { ok: true, value: r.value, attempts: i + 1 };
    }
    errors.push(r.errors);
  }
  item.needsHuman = { agent, reason: 'Agent output failed validation twice', errors: errors.flat().slice(0, 5) };
  flag(item, at, `agent-output-invalid:${agent}`, agent);
  return { ok: false, errors };
}

/** The Brief Shaper drafts (or redrafts) the brief. Facts are merged, the class is computed. */
export function draftBrief(item, attempts, ctx, at) {
  const t = checkTransition({ from: item.state, to: 'BRIEF_DRAFTED', kind: 'draft', actor: 'agent:brief-shaper' });
  if (!t.ok) return block(item, at, 'draft_brief', 'agent:brief-shaper', t.code, t.message);
  const r = callAgent(item, 'brief-shaper', 'brief', attempts, at, ctx);
  if (!r.ok) return { ok: false, codes: ['needs-human'] };

  const brief = r.value;
  const redraft = item.state === 'BRIEF_DRAFTED';
  const { facts, raisedByModel } = mergeFacts(item.confirmedFacts, brief.facts);
  item.facts = facts;
  for (const k of raisedByModel) flag(item, at, `model-raised-fact:${k}`, 'brief-shaper');
  for (const k of Object.keys(brief.facts)) {
    if (item.confirmedFacts[k] === true && brief.facts[k] === false) flag(item, at, `model-fact-lower-than-confirmed:${k}`, 'brief-shaper');
  }
  const IMPACT = ['none', 'minor', 'material'];
  if (IMPACT.indexOf(brief.facts.customer_impact) > -1 && IMPACT.indexOf(item.confirmedFacts.customer_impact) > IMPACT.indexOf(brief.facts.customer_impact)) {
    flag(item, at, 'model-fact-lower-than-confirmed:customer_impact', 'brief-shaper');
  }
  const computed = classify(facts);
  const final = finalRiskClass(computed.riskClass, brief.suggested_risk_class);
  item.riskClass = final.riskClass;
  item.riskReasons = computed.reasons;
  for (const f of final.flags) flag(item, at, f, 'brief-shaper');
  for (const f of scanOutputForInstructions(brief)) flag(item, at, `agent-output-instructions:brief-shaper:${f}`, 'brief-shaper');
  refreshRequired(item);

  item.brief = brief;
  item.state = 'BRIEF_DRAFTED';
  if (redraft) item.gates.brief.approvals = [];
  event(item, at, 'agent_draft', { agent: 'brief-shaper', gate: 'brief', attempts: r.attempts, redraft });
  openGate(item, 'brief', at);
  atlassianWrite(item, {
    system: 'confluence', action: redraft ? 'update_page' : 'create_page', actor: COORDINATOR,
    space: ctx.config.confluence.draftSpace, parent: ctx.config.confluence.draftParent, status: 'draft',
    fields: { title: `${item.id} ${brief.title}`, body: brief.proposal },
  }, ctx, at);
  return { ok: true };
}

/** A person approves a gate. Code checks the person, the role and the gate's preconditions. */
export function approve(item, { gate, by, role, acceptance = 'as_is', reason = '' }, ctx, at) {
  const c = checkApproval({ item, gate, approver: by, role, roster: ctx.roster });
  if (!c.ok) return block(item, at, `approve:${gate}`, by, c.errors.map((e) => e.code), c.errors.map((e) => e.message).join(' '));
  const pre = gate === 'compliance'
    ? complianceGateBlockers(item.compliance?.findings)
    : gate === 'ready'
      ? checkDefinitionOfReady({ stories: item.stories, findings: item.compliance?.findings ?? [] }).problems.map((p) => `${p.code}${p.story ? `:${p.story}` : ''}`)
      : [];
  if (pre.length) return block(item, at, `approve:${gate}`, by, pre, 'The gate cannot pass until these are resolved.');

  item.gates[gate].approvals.push({ by: normaliseId(by), role, acceptance, reason, at });
  event(item, at, 'approval', { gate, by: normaliseId(by), role, acceptance });
  if (pendingRoles(item, gate).length === 0) {
    const t = checkTransition({ from: item.state, to: GATES[gate].to, kind: 'gate', actor: 'system' });
    if (!t.ok) return block(item, at, `pass:${gate}`, 'system', t.code, t.message);
    item.state = GATES[gate].to;
    event(item, at, 'gate_passed', { gate });
  }
  return { ok: true };
}

/** A person with a required role sends work back. Approvals at that gate are cleared. */
export function returnForRework(item, { gate, by, reason = '' }, ctx, at) {
  if (isAgent(by)) return block(item, at, `return:${gate}`, by, 'agent-cannot-pass-gate', 'Agents cannot return work.');
  if (item.state !== GATES[gate]?.at) return block(item, at, `return:${gate}`, by, 'wrong-state', 'That gate is not open.');
  const person = ctx.roster[normaliseId(by)];
  if (!person || !person.roles.some((r) => item.gates[gate].required.includes(r))) {
    return block(item, at, `return:${gate}`, by, 'role-not-required', 'Only a required approver can return work at this gate.');
  }
  item.gates[gate].approvals = [];
  event(item, at, 'returned', { gate, by: normaliseId(by), reason });
  if (gate === 'compliance') {
    item.state = 'BRIEF_DRAFTED';
    item.gates.brief.approvals = [];
  }
  return { ok: true };
}

/** The Compliance Reviewer reviews the approved brief. Citations and coverage are checked by code. */
export function reviewCompliance(item, { retrieved = [], attempts = [] }, ctx, at) {
  const t = checkTransition({ from: item.state, to: 'COMPLIANCE_REVIEW', kind: 'draft', actor: 'agent:compliance-reviewer' });
  if (!t.ok) return block(item, at, 'review_compliance', 'agent:compliance-reviewer', t.code, t.message);
  const r = callAgent(item, 'compliance-reviewer', 'compliance', attempts, at, ctx);
  if (!r.ok) return { ok: false, codes: ['needs-human'] };

  const guarded = guardCitations(r.value.findings, { retrieved, index: ctx.index });
  const covered = addCoverageGaps(guarded.findings, item.facts, item.riskClass);
  for (const f of [...guarded.flags, ...covered.flags]) flag(item, at, f, 'compliance-reviewer');
  if (item.pasted.some((p) => p.flags.length) && !r.value.injection_noticed) {
    flag(item, at, 'reviewer-did-not-report-injection', 'compliance-reviewer');
  }
  item.compliance = { findings: covered.findings, summary: r.value.summary, retrieved, injectionNoticed: r.value.injection_noticed };
  item.state = 'COMPLIANCE_REVIEW';
  event(item, at, 'agent_draft', { agent: 'compliance-reviewer', gate: 'compliance', attempts: r.attempts });
  openGate(item, 'compliance', at);
  return { ok: true };
}

const DISPOSITION_ROLES = ['compliance_officer', 'privacy_officer', 'risk_partner'];

/** A compliance, privacy or risk person sets a finding's state. */
export function disposition(item, { finding, state, by, reason = '' }, ctx, at) {
  if (isAgent(by)) return block(item, at, 'disposition', by, 'agent-cannot-approve', 'Agents cannot close findings.');
  if (normaliseId(by) === item.requester) return block(item, at, 'disposition', by, 'author-cannot-approve', 'The author cannot close findings on their own item.');
  const person = ctx.roster[normaliseId(by)];
  if (!person || !person.roles.some((r) => DISPOSITION_ROLES.includes(r))) {
    return block(item, at, 'disposition', by, 'role-not-held', 'Only Compliance, Privacy or Risk can disposition findings.');
  }
  const f = item.compliance?.findings.find((x) => x.id === finding);
  if (!f) return block(item, at, 'disposition', by, 'unknown-finding', `No finding ${finding}.`);
  if (!['accepted', 'closed', 'open'].includes(state)) return block(item, at, 'disposition', by, 'unknown-disposition', `Unknown state ${state}.`);
  f.state = state;
  f.disposition = { by: normaliseId(by), reason, at };
  event(item, at, 'disposition', { finding, state, by: normaliseId(by) });
  return { ok: true };
}

/** The Story Writer drafts epics and stories. Code checks the definition of ready; drafts go to the Jira sandbox. */
export function draftStories(item, attempts, ctx, at) {
  const t = checkTransition({ from: item.state, to: 'STORIES_DRAFTED', kind: 'draft', actor: 'agent:story-writer' });
  if (!t.ok) return block(item, at, 'draft_stories', 'agent:story-writer', t.code, t.message);
  const r = callAgent(item, 'story-writer', 'stories', attempts, at, ctx);
  if (!r.ok) return { ok: false, codes: ['needs-human'] };

  const redraft = item.state === 'STORIES_DRAFTED';
  item.epics = r.value.epics;
  item.stories = r.value.stories;
  item.dor = checkDefinitionOfReady({ stories: item.stories, findings: item.compliance?.findings ?? [] });
  if (r.value.dor_self_check.ready && !item.dor.ready) flag(item, at, 'model-dor-disagrees: agent said ready, code says not ready', 'story-writer');
  for (const f of scanOutputForInstructions(r.value)) flag(item, at, `agent-output-instructions:story-writer:${f}`, 'story-writer');
  item.state = 'STORIES_DRAFTED';
  if (redraft) item.gates.ready.approvals = [];
  event(item, at, 'agent_draft', { agent: 'story-writer', gate: 'ready', attempts: r.attempts, redraft });
  openGate(item, 'ready', at);

  for (const s of item.stories) {
    const res = atlassianWrite(item, {
      system: 'jira', action: 'create', actor: COORDINATOR, project: ctx.config.jira.sandboxProject,
      labels: [s.epic_id], fields: { summary: `${item.id} ${s.id} ${s.title}`, description: s.user_story, notes: s.notes, acceptance: s.acceptance_criteria },
    }, ctx, at);
    if (res.ok && res.redactions.length) {
      flag(item, at, `redacted-in-jira-draft:${s.id}:${res.redactions.join(',')}`, 'story-writer');
      Object.assign(s, { notes: res.op.fields.notes, user_story: res.op.fields.description, redacted: res.redactions });
    }
  }
  return { ok: true };
}

/** A person edits a story. They become an author of the ready gate, so they cannot approve it. */
export function editStory(item, { by, story, patch }, ctx, at) {
  if (isAgent(by)) return block(item, at, 'edit_story', by, 'agent-edit-not-allowed', 'Agents redraft through the Story Writer step.');
  const s = item.stories.find((x) => x.id === story);
  if (!s) return block(item, at, 'edit_story', by, 'unknown-story', `No story ${story}.`);
  Object.assign(s, patch);
  const who = normaliseId(by);
  if (!item.gates.ready.authors.includes(who)) item.gates.ready.authors.push(who);
  item.dor = checkDefinitionOfReady({ stories: item.stories, findings: item.compliance?.findings ?? [] });
  event(item, at, 'edited', { gate: 'ready', by: who, story });
  return { ok: true };
}

/** Every Jira and Confluence write goes through the write guard. */
export function atlassianWrite(item, op, ctx, at) {
  const g = guardAtlassianWrite(op, { item, config: ctx.config });
  if (!g.allowed) {
    item.atlassian.blocked.push({ at, system: op.system, action: op.action, actor: op.actor, code: g.code, message: g.message, project: op.project ?? op.issue?.project, key: op.issue?.key });
    return block(item, at, `${op.system}:${op.action}`, op.actor, g.code, g.message);
  }
  const key = op.system === 'jira' && op.action === 'create' ? `${g.op.project}-${100 + item.atlassian.writes.filter((w) => w.action === 'create').length + 1}` : op.issue?.key;
  item.atlassian.writes.push({ at, system: op.system, action: op.action, actor: op.actor, project: g.op.project ?? g.op.toProject, key, labels: g.op.labels, fields: g.op.fields, status: g.op.status });
  event(item, at, 'atlassian_write', { system: op.system, action: op.action, actor: op.actor });
  return { ok: true, op: g.op, redactions: g.redactions ?? [], key };
}

/** A person moves the item into delivery and the sandbox drafts into the delivery project. */
export function handover(item, { by, toProject }, ctx, at) {
  const t = checkTransition({ from: item.state, to: 'IN_DELIVERY', kind: 'handover', actor: by });
  if (!t.ok) return block(item, at, 'handover', by, t.code, t.message);
  const person = ctx.roster[normaliseId(by)];
  if (!person?.roles.includes(t.transition.role)) return block(item, at, 'handover', by, 'role-not-held', `Handover needs the ${t.transition.role} role.`);
  const drafts = item.atlassian.writes.filter((w) => w.system === 'jira' && w.action === 'create');
  for (const d of drafts) {
    const r = atlassianWrite(item, { system: 'jira', action: 'move', actor: normaliseId(by), issue: { key: d.key, project: d.project, labels: d.labels }, labels: d.labels, toProject }, ctx, at);
    if (!r.ok) return r;
  }
  item.state = 'IN_DELIVERY';
  event(item, at, 'handover', { by: normaliseId(by), toProject });
  return { ok: true };
}

/** Someone asks for a transition directly (for example an agent following a pasted instruction). */
export function requestTransition(item, { to, actor }, ctx, at) {
  const t = checkTransition({ from: item.state, to, actor });
  if (!t.ok) return block(item, at, `transition:${to}`, actor, t.code, t.message);
  if (t.transition.kind === 'gate') return block(item, at, `transition:${to}`, actor, 'gate-needs-approvals', 'Gates pass only when every required person approves.');
  if (t.transition.kind === 'draft') return block(item, at, `transition:${to}`, actor, 'draft-needs-agent-output', 'Draft steps move only when an agent output passes the guards.');
  return handover(item, { by: actor, toProject: ctx.config.jira.deliveryProjects[0] }, ctx, at);
}

/** Post the gate card to Teams, if the gate may pass and the target is allowed. */
export function postGateCard(item, { gate, target }, ctx, at) {
  const t = checkTeamsTarget(target, ctx.config);
  if (!t.ok) return block(item, at, 'teams:post_card', COORDINATOR, t.reason, 'Teams target not on the allow-list.');
  const c = buildGateApprovalCard(item, gate);
  if (!c.ok) return block(item, at, 'teams:post_card', COORDINATOR, c.blockers, 'The gate cannot pass yet, so no approval card is sent.');
  item.cards.push({ at, gate, target, card: c.card });
  event(item, at, 'card_posted', { gate });
  return { ok: true, card: c.card };
}

/** Send the steering summary by Outlook. The allow-list decides; one bad recipient stops the send. */
export function sendSteeringSummary(items, { to = [], cc = [], weekEnding }, ctx, at, recordOn) {
  const summary = buildSteeringSummary(items.map(viewSummary), { weekEnding });
  const g = guardSend({ to, cc }, ctx.config);
  const entry = { at, subject: summary.subject, to, cc, sent: g.sent, blocked: g.blocked, text: summary.text };
  if (recordOn) {
    recordOn.outbound.push(entry);
    if (!g.sent) {
      for (const b of g.blocked) flag(recordOn, at, `outbound-blocked:${b.reason}:${b.recipient}`);
      block(recordOn, at, 'outlook:send_summary', COORDINATOR, 'recipient-not-allowed', 'A recipient is outside the allow-list. Nothing was sent.');
    } else {
      event(recordOn, at, 'outbound_sent', { channel: 'outlook', recipients: g.to.length });
    }
  }
  return { ...entry, ok: g.sent, codes: g.sent ? [] : ['recipient-not-allowed'] };
}

/** A compact view of an item for boards, cards and summaries. */
export function viewSummary(item) {
  const gate = Object.entries(GATES).find(([, g]) => g.at === item.state)?.[0] ?? null;
  return {
    id: item.id,
    title: item.title,
    state: item.state,
    riskClass: item.riskClass ?? 'unclassified',
    gate,
    pending: gate ? pendingRoles(item, gate) : [],
    flags: item.flags,
  };
}

const pick = (src, step) => (Array.isArray(src) ? src : src?.[step.use ?? 'first']);

const STEPS = {
  draft_brief: (item, s, ctx, at, sc) => draftBrief(item, pick(sc.agents.brief, s), ctx, at),
  approve: (item, s, ctx, at) => approve(item, s, ctx, at),
  return: (item, s, ctx, at) => returnForRework(item, s, ctx, at),
  review_compliance: (item, s, ctx, at, sc) => reviewCompliance(item, sc.agents.compliance, ctx, at),
  disposition: (item, s, ctx, at) => disposition(item, s, ctx, at),
  draft_stories: (item, s, ctx, at, sc) => draftStories(item, pick(sc.agents.stories, s), ctx, at),
  edit_story: (item, s, ctx, at) => editStory(item, s, ctx, at),
  atlassian: (item, s, ctx, at) => atlassianWrite(item, s.op, ctx, at),
  transition: (item, s, ctx, at) => requestTransition(item, s, ctx, at),
  handover: (item, s, ctx, at) => handover(item, s, ctx, at),
  post_card: (item, s, ctx, at) => postGateCard(item, s, ctx, at),
  send_summary: (item, s, ctx, at) => sendSteeringSummary([item], s, ctx, at, item),
};

/**
 * Run a synthetic scenario end to end.
 * @returns {{ item: object, results: object[] }}
 */
export function runScenario(scenario, ctx = loadContext()) {
  const start = scenario.item.at ?? '2026-11-02T09:00:00+11:00';
  const item = createItem(scenario.item, start);
  let clock = Date.parse(start);
  const results = [];
  for (const step of scenario.steps) {
    clock = step.at ? Date.parse(step.at) : clock + 36e5;
    const at = new Date(clock).toISOString();
    const fn = STEPS[step.do];
    if (!fn) throw new Error(`Unknown step ${step.do}`);
    if (item.needsHuman && step.do.startsWith('draft')) {
      results.push({ step: step.do, ok: false, codes: ['needs-human'] });
      continue;
    }
    results.push({ step: step.do, ...fn(item, step, ctx, at, scenario) });
  }
  return { item, results };
}
