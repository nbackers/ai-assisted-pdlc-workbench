/**
 * Who must approve each gate, and whether a given approval counts.
 *
 * Required roles depend on the gate, the risk class and the facts. Approvals are checked for
 * separation of duties: no agent approves, no author approves their own work, one person fills one
 * role per gate, and the approver must hold the role in the roster.
 */

import { isAgent, normaliseId } from './config.js';
import { GATES } from './gates.js';

export const ROLE_LABELS = Object.freeze({
  product_owner: 'Product Owner',
  head_of_product: 'Head of Product',
  product_governance_lead: 'Product Governance Lead',
  risk_partner: 'Risk Partner',
  compliance_officer: 'Compliance Officer',
  privacy_officer: 'Privacy Officer',
  engineering_lead: 'Engineering Lead',
});

/** Base roles by gate and class. Replace with your own delegation of authority. */
export const APPROVER_RULES = Object.freeze({
  brief: Object.freeze({ low: ['head_of_product'], medium: ['head_of_product'], high: ['head_of_product', 'risk_partner'] }),
  compliance: Object.freeze({ low: ['compliance_officer'], medium: ['compliance_officer', 'risk_partner'], high: ['compliance_officer', 'risk_partner'] }),
  ready: Object.freeze({ low: ['engineering_lead'], medium: ['engineering_lead'], high: ['engineering_lead', 'head_of_product'] }),
});

/**
 * @param {string} gate  brief | compliance | ready
 * @param {string} riskClass  low | medium | high (anything else is treated as high)
 * @param {object} facts
 * @returns {string[]} role keys, in a stable order
 */
export function requiredApprovers(gate, riskClass, facts = {}) {
  const rules = APPROVER_RULES[gate];
  if (!rules) throw new Error(`Unknown gate ${gate}`);
  const roles = [...(rules[riskClass] ?? rules.high)];
  if (gate === 'brief' && facts.distribution_change !== false) roles.push('product_governance_lead');
  if (gate === 'compliance' && facts.data_change !== false) roles.push('privacy_officer');
  return [...new Set(roles)];
}

/**
 * Check one approval before it is recorded.
 *
 * @param {{ item: object, gate: string, approver: string, role: string, roster: Record<string, {roles: string[]}> }} input
 * @returns {{ ok: boolean, errors: Array<{code: string, message: string}> }}
 */
export function checkApproval({ item, gate, approver, role, roster = {} }) {
  const errors = [];
  const add = (code, message) => errors.push({ code, message });
  const who = normaliseId(approver);
  const g = item?.gates?.[gate];

  if (!GATES[gate]) add('unknown-gate', `Unknown gate ${gate}.`);
  if (!who) add('missing-approver', 'An approver is required.');
  if (isAgent(who)) add('agent-cannot-approve', 'Agents draft. People approve.');
  if (item && GATES[gate] && item.state !== GATES[gate].at) {
    add('wrong-state', `The ${gate} gate is not open: the item is at ${item.state}.`);
  }
  if (errors.length) return { ok: false, errors };

  const person = Object.entries(roster).find(([k]) => normaliseId(k) === who)?.[1];
  if (!person) add('unknown-approver', `${approver} is not in the approver roster.`);
  else if (!person.roles?.includes(role)) add('role-not-held', `${approver} does not hold the ${role} role.`);

  const required = g?.required ?? [];
  if (!required.includes(role)) add('role-not-required', `The ${role} role is not required at this gate.`);

  const authors = new Set([item?.requester, ...(g?.authors ?? [])].map(normaliseId));
  if (authors.has(who)) add('author-cannot-approve', 'The author of this work cannot approve it.');

  const current = g?.approvals ?? [];
  if (current.some((a) => normaliseId(a.by) === who)) {
    add('one-person-one-role', 'This person has already approved this gate in another role.');
  }
  if (current.some((a) => a.role === role)) add('role-already-filled', `The ${role} role has already approved.`);

  return { ok: errors.length === 0, errors };
}

/** Roles still needed at a gate. */
export function pendingRoles(item, gate) {
  const g = item?.gates?.[gate];
  if (!g) return [];
  const filled = new Set((g.approvals ?? []).map((a) => a.role));
  return (g.required ?? []).filter((r) => !filled.has(r));
}
