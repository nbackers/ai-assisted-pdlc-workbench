/**
 * Adaptive Card for a gate approval in Teams.
 *
 * The card carries item metadata only: id, title, gate, class and why, facts, who still needs to
 * approve, counts of findings and the guard flags. No pasted document text, no finding wording, no
 * story text: those stay in the workbench, where access is controlled per item. The card is built
 * only when the gate may pass; otherwise the caller gets the blockers instead.
 *
 * Action.Submit is used so the card works with "post a card and wait for a response" in an agent flow
 * or Power Automate. If you host the card in a bot, use Action.Execute with the same verbs.
 */

import { GATES } from './gates.js';
import { ROLE_LABELS, pendingRoles } from './approvals.js';
import { FACT_KEYS, FACT_LABELS } from './risk.js';
import { complianceGateBlockers } from './citations.js';
import { checkDefinitionOfReady } from './ready.js';

const factValue = (k, v) => (k === 'customer_impact' ? String(v) : v === true ? 'Yes' : v === false ? 'No' : 'Unknown');

/** Blockers that stop a gate's card from being sent. */
export function gateBlockers(item, gate) {
  if (!GATES[gate]) return [`unknown-gate:${gate}`];
  if (item.state !== GATES[gate].at) return [`gate-not-open:${gate}`];
  if (gate === 'compliance') return complianceGateBlockers(item.compliance?.findings);
  if (gate === 'ready') return checkDefinitionOfReady({ stories: item.stories ?? [], findings: item.compliance?.findings ?? [] }).problems.map((p) => p.code);
  return [];
}

/**
 * @param {object} item
 * @param {'brief'|'compliance'|'ready'} gate
 * @param {{ workbenchUrl?: string }} [options]
 * @returns {{ ok: true, card: object } | { ok: false, blockers: string[] }}
 */
export function buildGateApprovalCard(item, gate, { workbenchUrl = '${{WORKBENCH_URL}}' } = {}) {
  const blockers = gateBlockers(item, gate);
  if (blockers.length) return { ok: false, blockers };

  const g = item.gates[gate];
  const pending = new Set(pendingRoles(item, gate));
  const approverLines = g.required.map((r) => `${pending.has(r) ? 'Waiting' : 'Approved'}: ${ROLE_LABELS[r] ?? r}`);
  const findings = item.compliance?.findings ?? [];
  const count = (pred) => findings.filter(pred).length;
  const facts = FACT_KEYS.map((k) => ({ title: FACT_LABELS[k], value: factValue(k, item.facts?.[k]) }));

  const body = [
    { type: 'TextBlock', text: `Gate: ${GATES[gate].label}`, weight: 'Bolder', size: 'Medium', wrap: true },
    { type: 'TextBlock', text: `${item.id} ${item.title}`, size: 'Large', wrap: true },
    {
      type: 'FactSet',
      facts: [
        { title: 'Risk class', value: `${item.riskClass} (${(item.riskReasons ?? []).join('; ')})` },
        { title: 'Requested by', value: item.requester },
        ...facts,
      ],
    },
    { type: 'TextBlock', text: 'Approvals', weight: 'Bolder', wrap: true, spacing: 'Medium' },
    { type: 'TextBlock', text: approverLines.join('\n\n'), wrap: true },
  ];

  if (gate === 'compliance' || gate === 'ready') {
    body.push({
      type: 'TextBlock',
      text: `Compliance findings: ${count((f) => f.severity === 'blocking')} blocking, ${count((f) => f.severity === 'condition')} conditions, ${count((f) => f.severity === 'advisory')} advisory. Open: ${count((f) => f.state === 'open')}.`,
      wrap: true,
    });
  }
  if (gate === 'ready') {
    body.push({ type: 'TextBlock', text: `Definition of ready: passed by code for ${(item.stories ?? []).length} stories.`, wrap: true });
  }
  const flags = item.flags ?? [];
  if (flags.length) {
    body.push({
      type: 'TextBlock',
      text: `Guards intervened ${flags.length} time${flags.length === 1 ? '' : 's'} on this item. Review them in the workbench before approving.`,
      color: 'Attention',
      wrap: true,
    });
  }
  body.push(
    { type: 'TextBlock', text: 'Drafted by an agent. You decide. How much did you change the draft?', isSubtle: true, size: 'Small', wrap: true },
    {
      type: 'Input.ChoiceSet',
      id: 'acceptance',
      style: 'expanded',
      isRequired: true,
      errorMessage: 'Choose one',
      choices: [
        { title: 'Accepted as drafted', value: 'as_is' },
        { title: 'Minor edits', value: 'minor_edits' },
        { title: 'Major edits', value: 'major_edits' },
      ],
    },
    { type: 'Input.Text', id: 'reason', label: 'Reason (recorded on the item)', isMultiline: true, maxLength: 500 },
  );

  return {
    ok: true,
    card: {
      type: 'AdaptiveCard',
      $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
      version: '1.5',
      body,
      actions: [
        { type: 'Action.Submit', title: 'Approve', style: 'positive', data: { verb: 'gate.approve', itemId: item.id, gate } },
        { type: 'Action.Submit', title: 'Return for rework', style: 'destructive', data: { verb: 'gate.return', itemId: item.id, gate } },
        { type: 'Action.OpenUrl', title: 'Open in workbench', url: `${workbenchUrl}#item/${item.id}` },
      ],
    },
  };
}
