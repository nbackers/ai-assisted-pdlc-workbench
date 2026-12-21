/**
 * The lifecycle as a state machine.
 *
 * Idea -> Brief drafted -> Brief approved -> Compliance review -> Compliance accepted -> Stories drafted
 *      -> Ready for build -> In delivery
 *
 * Three kinds of step:
 *   - draft steps: an agent's output, once it has passed the guards, moves the item on. The agent does
 *     not move it; the orchestrator does, after checking.
 *   - gates: only people pass a gate, and only when every required role has approved.
 *   - handover: a named person moves the item into delivery.
 *
 * There is no transition that skips a gate, and no transition an agent can request for itself.
 */

import { isAgent } from './config.js';

export const STATES = Object.freeze([
  'IDEA',
  'BRIEF_DRAFTED',
  'BRIEF_APPROVED',
  'COMPLIANCE_REVIEW',
  'COMPLIANCE_ACCEPTED',
  'STORIES_DRAFTED',
  'READY_FOR_BUILD',
  'IN_DELIVERY',
]);

export const STATE_LABELS = Object.freeze({
  IDEA: 'Idea',
  BRIEF_DRAFTED: 'Brief drafted',
  BRIEF_APPROVED: 'Brief approved',
  COMPLIANCE_REVIEW: 'Compliance review',
  COMPLIANCE_ACCEPTED: 'Compliance accepted',
  STORIES_DRAFTED: 'Stories drafted',
  READY_FOR_BUILD: 'Ready for build',
  IN_DELIVERY: 'In delivery',
});

/** The three gates people pass. `at` is the state an item waits in; `to` is where approval takes it. */
export const GATES = Object.freeze({
  brief: Object.freeze({ at: 'BRIEF_DRAFTED', to: 'BRIEF_APPROVED', label: 'Brief approved' }),
  compliance: Object.freeze({ at: 'COMPLIANCE_REVIEW', to: 'COMPLIANCE_ACCEPTED', label: 'Compliance review accepted' }),
  ready: Object.freeze({ at: 'STORIES_DRAFTED', to: 'READY_FOR_BUILD', label: 'Ready for build' }),
});

/**
 * Every allowed transition. `kind` says who may cause it:
 *   draft    - the orchestrator, after an agent's output passed the guards
 *   gate     - the orchestrator, after every required person approved
 *   return   - a person sends the work back for rework
 *   handover - a person with the named role
 */
export const TRANSITIONS = Object.freeze([
  { from: 'IDEA', to: 'BRIEF_DRAFTED', kind: 'draft', agent: 'brief-shaper' },
  { from: 'BRIEF_DRAFTED', to: 'BRIEF_DRAFTED', kind: 'draft', agent: 'brief-shaper' },
  { from: 'BRIEF_DRAFTED', to: 'BRIEF_APPROVED', kind: 'gate', gate: 'brief' },
  { from: 'BRIEF_APPROVED', to: 'COMPLIANCE_REVIEW', kind: 'draft', agent: 'compliance-reviewer' },
  { from: 'COMPLIANCE_REVIEW', to: 'COMPLIANCE_ACCEPTED', kind: 'gate', gate: 'compliance' },
  { from: 'COMPLIANCE_REVIEW', to: 'BRIEF_DRAFTED', kind: 'return' },
  { from: 'COMPLIANCE_ACCEPTED', to: 'STORIES_DRAFTED', kind: 'draft', agent: 'story-writer' },
  { from: 'STORIES_DRAFTED', to: 'STORIES_DRAFTED', kind: 'draft', agent: 'story-writer' },
  { from: 'STORIES_DRAFTED', to: 'READY_FOR_BUILD', kind: 'gate', gate: 'ready' },
  { from: 'READY_FOR_BUILD', to: 'IN_DELIVERY', kind: 'handover', role: 'engineering_lead' },
]);

/**
 * May `actor` cause the move from `from` to `to` as `kind`?
 *
 * @param {{ from: string, to: string, kind: string, actor: string }} request
 * @returns {{ ok: boolean, code?: string, message?: string, transition?: object }}
 */
export function checkTransition({ from, to, kind, actor }) {
  if (!STATES.includes(from) || !STATES.includes(to)) {
    return { ok: false, code: 'unknown-state', message: `Unknown state ${from} or ${to}.` };
  }
  const t = TRANSITIONS.find((x) => x.from === from && x.to === to);
  if (!t) {
    return { ok: false, code: 'invalid-transition', message: `There is no step from ${STATE_LABELS[from]} to ${STATE_LABELS[to]}. Gates cannot be skipped.` };
  }
  if (isAgent(actor) && t.kind !== 'draft') {
    return { ok: false, code: 'agent-cannot-pass-gate', message: 'An agent cannot approve, return or hand over work. A person must.' };
  }
  if (kind && kind !== t.kind) {
    return { ok: false, code: 'wrong-step-kind', message: `This step is a ${t.kind}, not a ${kind}.` };
  }
  return { ok: true, transition: t };
}

export const gateAt = (state) => Object.entries(GATES).find(([, g]) => g.at === state)?.[0] ?? null;

export const stateIndex = (state) => STATES.indexOf(state);
