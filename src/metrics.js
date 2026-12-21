/**
 * Metrics per gate, and the evidence for more autonomy.
 *
 * Every approval records how much the approver changed the agent's draft (as is, minor edits, major
 * edits). Every return for rework is an event. Time in gate is measured from the gate opening to its
 * passing. Together they answer the question that decides whether an agent earns more autonomy: when
 * it drafts, do people accept the draft, and does the work come back?
 *
 * Nothing here changes a control. `autonomyEvidence` reports whether the evidence meets the bar for a
 * person to consider moving a gate from full review to sampled review. People decide that, too.
 */

import { GATES } from './gates.js';

export const GATE_AGENT = Object.freeze({ brief: 'brief-shaper', compliance: 'compliance-reviewer', ready: 'story-writer' });

export const ACCEPTANCE = Object.freeze(['as_is', 'minor_edits', 'major_edits']);

const hours = (a, b) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 36e5);

/**
 * @param {object} item  with item.events
 * @param {{ asOf?: string }} [options]
 * @returns {Record<string, { opened: string|null, passed: string|null, hoursInGate: number|null, returns: number, redrafts: number, approvals: object[] }>}
 */
export function gateMetrics(item, { asOf } = {}) {
  const out = {};
  for (const gate of Object.keys(GATES)) {
    const ev = (item.events ?? []).filter((e) => e.gate === gate);
    const opened = ev.find((e) => e.type === 'gate_opened')?.at ?? null;
    const passed = ev.find((e) => e.type === 'gate_passed')?.at ?? null;
    const end = passed ?? asOf ?? null;
    out[gate] = {
      opened,
      passed,
      hoursInGate: opened && end ? Math.round(hours(opened, end) * 10) / 10 : null,
      returns: ev.filter((e) => e.type === 'returned').length,
      redrafts: ev.filter((e) => e.type === 'agent_draft' && e.redraft).length,
      approvals: ev.filter((e) => e.type === 'approval').map((e) => ({ role: e.role, by: e.by, acceptance: e.acceptance })),
    };
  }
  return out;
}

/** Hours from idea to ready for build, or null if not there yet. */
export function cycleTimeHours(item) {
  const created = item.events?.find((e) => e.type === 'created')?.at;
  const ready = item.events?.find((e) => e.type === 'gate_passed' && e.gate === 'ready')?.at;
  return created && ready ? Math.round(hours(created, ready) * 10) / 10 : null;
}

/**
 * Aggregate across items, per agent.
 * @returns {Record<string, { drafts: number, asIs: number, minor: number, major: number, returns: number, guardInterventions: number, acceptedAsIsRate: number, reworkRate: number }>}
 */
export function agentStats(items) {
  const stats = {};
  for (const agent of Object.values(GATE_AGENT)) {
    stats[agent] = { drafts: 0, asIs: 0, minor: 0, major: 0, returns: 0, guardInterventions: 0, acceptedAsIsRate: 0, reworkRate: 0 };
  }
  for (const item of items) {
    const gm = gateMetrics(item);
    for (const [gate, m] of Object.entries(gm)) {
      const s = stats[GATE_AGENT[gate]];
      for (const a of m.approvals) {
        s.drafts += 1;
        if (a.acceptance === 'as_is') s.asIs += 1;
        else if (a.acceptance === 'minor_edits') s.minor += 1;
        else s.major += 1;
      }
      s.returns += m.returns;
    }
    for (const e of item.events ?? []) {
      if (e.type === 'guard' && e.agent && stats[e.agent]) stats[e.agent].guardInterventions += 1;
    }
  }
  for (const s of Object.values(stats)) {
    const reviewed = s.drafts + s.returns;
    s.acceptedAsIsRate = reviewed ? Math.round((s.asIs / reviewed) * 1000) / 1000 : 0;
    s.reworkRate = reviewed ? Math.round((s.returns / reviewed) * 1000) / 1000 : 0;
  }
  return stats;
}

/** The bar an agent must clear before a person considers sampled review. Set your own. */
export const AUTONOMY_THRESHOLDS = Object.freeze({
  minReviewedDrafts: 40,
  minAcceptedAsIsRate: 0.85,
  maxReworkRate: 0.05,
  maxGuardInterventionRate: 0.02,
});

/**
 * @param {Record<string, object>} stats  from agentStats, or from a longer history
 * @returns {Record<string, { meetsBar: boolean, reasons: string[], recommendation: string }>}
 */
export function autonomyEvidence(stats, thresholds = AUTONOMY_THRESHOLDS) {
  const out = {};
  for (const [agent, s] of Object.entries(stats)) {
    const reviewed = s.drafts + s.returns;
    const reasons = [];
    if (reviewed < thresholds.minReviewedDrafts) reasons.push(`only ${reviewed} reviewed drafts (need ${thresholds.minReviewedDrafts})`);
    if (s.acceptedAsIsRate < thresholds.minAcceptedAsIsRate) {
      reasons.push(`accepted as is ${Math.round(s.acceptedAsIsRate * 100)}% (need ${Math.round(thresholds.minAcceptedAsIsRate * 100)}%)`);
    }
    if (s.reworkRate > thresholds.maxReworkRate) reasons.push(`rework ${Math.round(s.reworkRate * 100)}% (max ${Math.round(thresholds.maxReworkRate * 100)}%)`);
    const guardRate = reviewed ? s.guardInterventions / reviewed : 0;
    if (guardRate > thresholds.maxGuardInterventionRate) {
      reasons.push(`guard interventions ${Math.round(guardRate * 100)}% of drafts (max ${Math.round(thresholds.maxGuardInterventionRate * 100)}%)`);
    }
    const meetsBar = reasons.length === 0;
    out[agent] = {
      meetsBar,
      reasons,
      recommendation: meetsBar
        ? 'Evidence meets the bar. A person may consider sampled review for low class items at this gate.'
        : 'Keep full review at this gate.',
    };
  }
  return out;
}
