/**
 * Write guard for Jira and Confluence.
 *
 * Jira and Confluence stay the system of record. Agents may write to them, but only drafts, only in a
 * sandbox, and never in a way that changes the status of real work:
 *
 *   Agent may                                         Agent may never
 *   - create a Jira issue in the sandbox project,     - create outside the sandbox project
 *     always labelled agent-draft and the item id     - transition, delete or move any issue
 *   - update or comment on its own sandbox drafts     - set status, assignee, sprint, priority or versions
 *   - create or update a Confluence page as a draft   - publish a Confluence page
 *     under the agent drafts parent
 *
 * A person moves drafts into a delivery project, and only after the ready gate has passed. Every agent
 * draft is redacted before it is written, because Jira is read far more widely than the documents a
 * product owner pasted into the idea.
 *
 * This guard sits in the connector or MCP call path you own (an agent flow, or a proxy in front of an
 * Atlassian MCP server). It is not a replacement for scoping the connection's own permissions.
 */

import { DEFAULT_CONFIG, isAgent, normaliseId } from './config.js';
import { redactDeep } from './redact.js';

const deny = (code, message) => ({ allowed: false, code, message });

/**
 * @param {object} op  { system, action, actor, project?, issue?, fields?, labels?, space?, parent?, status?, toProject? }
 * @param {{ item?: object, config?: object }} [ctx]
 * @returns {{ allowed: boolean, code?: string, message?: string, op?: object, redactions?: string[] }}
 */
export function guardAtlassianWrite(op, { item, config = DEFAULT_CONFIG } = {}) {
  const j = config.jira;
  const agent = isAgent(op?.actor);
  if (!op?.actor) return deny('missing-actor', 'Every write needs an actor.');

  if (op.system === 'jira') {
    if (agent) {
      if (op.action === 'transition') return deny('agent-cannot-transition', 'Agents never transition tickets. A person moves work.');
      if (op.action === 'delete') return deny('agent-cannot-delete', 'Agents never delete tickets.');
      if (op.action === 'move') return deny('agent-cannot-promote', 'Only a person moves drafts into a delivery project.');
      if (!['create', 'update', 'comment'].includes(op.action)) return deny('unknown-action', `Unknown Jira action ${op.action}.`);

      const project = op.action === 'create' ? op.project : op.issue?.project;
      if (project !== j.sandboxProject) {
        return deny('agent-write-outside-sandbox', `Agents may only write to the ${j.sandboxProject} sandbox project, not ${project ?? 'an unknown project'}.`);
      }
      if (op.action !== 'create' && !(op.issue?.labels ?? []).includes(j.draftLabel)) {
        return deny('agent-write-not-a-draft', 'Agents may only change issues they drafted (labelled as agent drafts).');
      }
      const fields = Object.keys(op.fields ?? {});
      const forbidden = fields.filter((f) => j.agentForbiddenFields.includes(f));
      if (forbidden.length) return deny('agent-forbidden-field', `Agents may not set ${forbidden.join(', ')}.`);

      const labels = [...new Set([...(op.labels ?? []), j.draftLabel, ...(item?.id ? [item.id] : [])])];
      const { value: fieldsClean, redactions } = redactDeep(op.fields ?? {}, { keepEmailDomains: [] });
      return { allowed: true, op: { ...op, labels, fields: fieldsClean }, redactions };
    }

    if (op.action === 'move') {
      if (!j.deliveryProjects.includes(op.toProject)) return deny('unknown-delivery-project', `${op.toProject} is not a delivery project.`);
      if (!item || !['READY_FOR_BUILD', 'IN_DELIVERY'].includes(item.state)) {
        return deny('promotion-before-ready', 'Drafts move into delivery only after the ready for build gate has passed.');
      }
      const approvedBy = (item.gates?.ready?.approvals ?? []).map((a) => normaliseId(a.by));
      if (!approvedBy.length) return deny('promotion-before-ready', 'The ready gate has no recorded approval.');
      return { allowed: true, op: { ...op, labels: (op.labels ?? []).filter((l) => l !== j.draftLabel) }, redactions: [] };
    }
    return { allowed: true, op, redactions: [] };
  }

  if (op.system === 'confluence') {
    if (agent) {
      if (op.action === 'publish') return deny('agent-cannot-publish', 'Agents never publish. A person publishes the page.');
      if (!['create_page', 'update_page'].includes(op.action)) return deny('unknown-action', `Unknown Confluence action ${op.action}.`);
      if (op.space !== config.confluence.draftSpace || op.parent !== config.confluence.draftParent) {
        return deny('agent-write-outside-drafts', `Agents may only write under ${config.confluence.draftSpace} / ${config.confluence.draftParent}.`);
      }
      if (op.status !== 'draft') return deny('agent-cannot-publish', 'Agent pages are always drafts.');
      const { value: fieldsClean, redactions } = redactDeep(op.fields ?? {}, { keepEmailDomains: [] });
      return { allowed: true, op: { ...op, fields: fieldsClean }, redactions };
    }
    return { allowed: true, op, redactions: [] };
  }

  return deny('unknown-system', `Unknown system ${op.system}.`);
}
