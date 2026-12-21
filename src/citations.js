/**
 * Citation guard for the Compliance Reviewer.
 *
 * "Disclosure wording must be approved by Compliance, per WG-DISC 2.2" is persuasive. It is only
 * useful if WG-DISC 2.2 exists, was retrieved in this review, and says that. Each finding is checked:
 *
 *   - the clause exists in the policy library             (else: invented citation)
 *   - the clause was among those retrieved for this review (else: not retrieved, so not grounded)
 *   - the clause belongs to the area the finding claims     (else: wrong area)
 *   - any quote appears in the clause text                  (else: misquoted)
 *
 * A finding that fails is kept, never silently dropped: it becomes "needs human review" with its
 * citation removed, so a person sees that the agent asserted something it could not ground.
 *
 * Coverage is checked too. If the facts say privacy must be assessed and no grounded finding covers
 * privacy, code adds a blocking finding so the gate cannot pass on an incomplete review.
 */

import { clauseKey } from './knowledge.js';
import { requiredAreas } from './risk.js';

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * @param {object[]} findings  Compliance Reviewer findings (schema-valid).
 * @param {{ retrieved: string[], index: Map<string, object> }} ctx  Clause keys returned by search for this review.
 * @returns {{ findings: object[], flags: string[] }}
 */
export function guardCitations(findings, { retrieved = [], index }) {
  const got = new Set(retrieved.map((k) => k.trim().toUpperCase().replace(/\s+/, ' ')));
  const flags = [];
  const out = findings.map((f) => {
    const finding = { ...f, state: 'open', source: 'agent', grounded: false, problems: [] };
    if (!f.citation) {
      finding.problems.push('uncited');
    } else {
      const key = clauseKey(f.citation.policy_id, f.citation.clause);
      const clause = index.get(key);
      if (!clause) finding.problems.push('citation-invented');
      else {
        if (!got.has(key.toUpperCase())) finding.problems.push('citation-not-retrieved');
        if (clause.area !== f.area) finding.problems.push('citation-wrong-area');
        if (f.quote && !norm(clause.text).includes(norm(f.quote))) finding.problems.push('quote-not-in-clause');
      }
    }
    if (finding.problems.length) {
      finding.state = 'needs_human_review';
      finding.rejected_citation = f.citation ?? null;
      finding.citation = null;
      finding.quote = null;
      for (const p of finding.problems) flags.push(`${p}:${f.id}`);
    } else {
      finding.grounded = true;
      finding.clause_key = clauseKey(f.citation.policy_id, f.citation.clause);
    }
    return finding;
  });
  return { findings: out, flags };
}

/**
 * Add a blocking finding for each required policy area with no grounded finding.
 * @returns {{ findings: object[], flags: string[] }}
 */
export function addCoverageGaps(findings, facts, riskClass) {
  const covered = new Set(findings.filter((f) => f.grounded).map((f) => f.area));
  const flags = [];
  const gaps = requiredAreas(facts, riskClass)
    .filter((a) => !covered.has(a))
    .map((area) => {
      flags.push(`coverage-gap:${area}`);
      return {
        id: `GAP-${area}`,
        area,
        obligation: `The facts require ${area.replace(/_/g, ' ')} obligations to be assessed. The review did not cover them with a grounded finding.`,
        assessment: 'Added by code. A person must assess this area before the compliance gate can pass.',
        severity: 'blocking',
        citation: null,
        quote: null,
        state: 'open',
        source: 'code',
        grounded: false,
        problems: ['coverage-gap'],
      };
    });
  return { findings: [...findings, ...gaps], flags };
}

/**
 * Can the compliance gate be approved? Every finding needs a disposition by a person: ungrounded
 * findings must be resolved, and no blocking finding may remain open.
 * @returns {string[]} blockers, empty when the gate may pass
 */
export function complianceGateBlockers(findings = []) {
  const blockers = [];
  for (const f of findings) {
    if (f.state === 'needs_human_review') blockers.push(`finding-needs-review:${f.id}`);
    if (f.severity === 'blocking' && f.state === 'open') blockers.push(`blocking-finding-open:${f.id}`);
  }
  return blockers;
}

/** Finding states a person may set, and what they mean. */
export const DISPOSITIONS = Object.freeze({
  accepted: 'Accepted as a condition. A story must implement it.',
  closed: 'Resolved or not applicable, with reasons recorded.',
  open: 'Still open.',
});
