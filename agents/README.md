# Agents

Five agents, each on the platform that fits its job. Agents draft. People decide. Code checks.

Last reviewed: December 2026.

| Agent | Platform | Job | Decides anything? | Definition |
| --- | --- | --- | --- | --- |
| Product Brief Assistant | Microsoft 365 Copilot declarative agent | Shape an idea with the product owner, grounded in their own documents, decisions and meetings; submit it | No | [m365-copilot/](m365-copilot/) |
| Lifecycle Coordinator | Copilot Studio | Move work between gates, post approval cards in Teams, write drafts to Jira and Confluence, send the steering summary | No | [copilot-studio/](copilot-studio/) |
| Brief Shaper | Microsoft Foundry | Idea to structured product brief, strict JSON | No | [foundry/brief-shaper.md](foundry/brief-shaper.md) |
| Compliance Reviewer | Microsoft Foundry + Azure AI Search | Brief to cited findings against the Woodgrove policy library | No | [foundry/compliance-reviewer.md](foundry/compliance-reviewer.md) |
| Story Writer | Microsoft Foundry | Accepted brief to epics and stories with acceptance criteria and a definition of ready self-check | No | [foundry/story-writer.md](foundry/story-writer.md) |

Downstream, engineers keep GitHub Copilot or the coding assistant they already use. No agent is built for that here: the point of this workbench is that the work they receive is ready.

## Why this split

- **Copilot Studio for workflow and people.** Teams channels, Adaptive Card approvals, connectors to Jira, Confluence and Outlook, Microsoft Entra identities, Power Platform DLP. Low-code where the work is orchestration.
- **Foundry for specialist reasoning.** Strict JSON schemas, grounded retrieval over a policy index, versioned agent definitions, evaluations. Pro-code where the output must be checked.
- **Microsoft 365 Copilot for the person's own context.** The product owner starts where they already work, and the assistant sees only what they can see.
- **Code for every decision.** `src/` holds the state machine, approval rules, citation guard, definition of ready and write guards. No agent can pass a gate, transition a ticket or send outside the allow-list, whatever it was told.

## Shared contracts

- Schemas: [foundry/schemas/](foundry/schemas/) (`brief`, `compliance`, `stories`). Foundry enforces them with strict structured output; `src/schema.js` enforces them again, including length limits strict mode does not accept.
- Common rules for the Foundry agents: [foundry/_common.md](foundry/_common.md).
- Provisioning: [foundry/provision.py](foundry/provision.py) (dry run by default; not executed against a live project here).
