/**
 * Default policy configuration for the workbench.
 *
 * Everything that decides an outcome lives in code with tests, and the values it uses live here.
 * Replace them with your own organisation's values. Woodgrove Bank is fictional.
 */

export const DEFAULT_CONFIG = Object.freeze({
  // Outbound allow-list: email and Teams chat recipients must be at one of these domains, exactly.
  allowedDomains: Object.freeze(['woodgrovebank.com']),
  // Teams channels the Lifecycle Coordinator may post to, by a stable key you map to a channel id.
  allowedChannels: Object.freeze(['wealth-product-changes', 'retirement-product-changes']),
  jira: Object.freeze({
    // Agents may only create drafts here, always carrying the draft label.
    sandboxProject: 'WGDRAFT',
    draftLabel: 'agent-draft',
    // Real delivery projects. Only a person moves work into them, after the ready gate.
    deliveryProjects: Object.freeze(['WRP', 'WIN']),
    // Fields an agent may never set, even on a sandbox draft.
    agentForbiddenFields: Object.freeze(['status', 'resolution', 'assignee', 'sprint', 'fixVersions', 'priority']),
  }),
  confluence: Object.freeze({
    draftSpace: 'WPROD',
    draftParent: 'Product briefs/Agent drafts',
  }),
  // At most one retry when an agent returns output that fails the schema. Then a person.
  maxAgentAttempts: 2,
});

/** People are identified by a stable id (UPN). Agents use the "agent:" prefix and can never approve. */
export const AGENT_PREFIX = 'agent:';

export const isAgent = (actor) => String(actor ?? '').trim().toLowerCase().startsWith(AGENT_PREFIX);

export const normaliseId = (v) => String(v ?? '').trim().toLowerCase();
