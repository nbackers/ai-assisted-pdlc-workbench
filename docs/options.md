# Options

Last reviewed: December 2026.

Three ways to apply AI to Woodgrove's product lifecycle. Cost drivers are described, not priced: licensing and consumption depend on agreements and usage, so check current pricing for your organisation.

## Summary

| | A. Engineering-first, tool-native AI | B. Agents draft, people decide (recommended) | C. Pro-code bespoke workbench |
| --- | --- | --- | --- |
| Where AI helps | Build and test | Shaping, compliance review, definition of ready, plus build as today | Anywhere the team chooses to build |
| Who decides | People, unchanged | Named people at every gate; code enforces the rules | Depends on what is built |
| Tools people use | Unchanged | Unchanged: Jira, Confluence, Teams, Outlook, Microsoft 365 Copilot | Often a new application |
| Time to first value | Weeks | One team in about a quarter | Several quarters |
| Effect on idea-to-customer time | Small once build is no longer the constraint | Targets the waits that dominate | Potentially large, after a long build |
| Delivery risk | Low | Moderate | High |
| Evidence for more autonomy | None collected | Collected at every gate from day one | Possible if designed in |

## A. Engineering-first, tool-native AI only

Use the AI built into the tools teams already have: GitHub Copilot for engineers, Copilot in Jira and Confluence-adjacent tools where licensed, Microsoft 365 Copilot for general writing. No workflow, no agents across gates.

**When it is right.** Engineering really is the constraint. Change volume is low. The organisation is not ready to put any AI near compliance review.

**Cost drivers.** Per-user licences for the assistants. Enablement and training time.

**Risks.** Faster build feeds a queue that is already waiting on compliance and readiness, so cycle time barely moves. Individual use of general assistants for compliance questions happens anyway, without citations, controls or records.

**What it does not give you.** Any data on whether agents could safely take on more of the upstream work.

## B. Interim upstream workbench: agents draft, people decide (recommended)

This repo. A Microsoft 365 Copilot declarative agent for the product owner, a Copilot Studio coordinator for gates and approvals, Foundry agents for the brief, compliance review and stories, and a deterministic core that decides. Jira and Confluence remain the record; Teams carries approvals.

**When it is right.** Coding assistants are in place and the wait has moved upstream. Accountability sits with named roles in a functional, project-funded structure. Compliance, privacy and risk teams are willing to review drafts instead of starting from a blank page.

**Cost drivers.**

- Microsoft 365 Copilot licences for product owners who use the assistant.
- Copilot Studio capacity or messages for the coordinator, driven by items and gates per month.
- Foundry model consumption, driven by drafts, retries and document size.
- Azure AI Search for the policy index, driven by index size and query volume.
- Hosting for the core API and its store.
- People time: policy library curation, approver time (which should fall), and quarterly evidence reviews.

**Risks.**

- Approvers trusting drafts too much. Mitigated by the acceptance record and sampled quality checks.
- A weak policy library produces weak findings. Mitigated by the citation guard and coverage checks, but only curation fixes it.
- Integrations that are preview at the time of writing or need verification in your tenant.
- The workbench growing into a second tracker. Keep Jira and Confluence as the record.

**What moves you from B toward more autonomy.** Evidence per agent and per gate, reviewed by the accountable executive with risk and compliance:

| Measure | Bar used in this repo | Why it matters |
| --- | --- | --- |
| Reviewed drafts | At least 40 | Enough volume to trust the rates |
| Approved as drafted | At least 85% | People are not materially changing the drafts |
| Rework (drafts returned to the agent) | At most 5% | Drafts are not creating extra work |
| Guard interventions | At most 2% of drafts | The agent rarely trips the safety checks |
| Cycle time in the gate | Falling and stable | The gate is no longer the wait |
| Stories failing definition of ready | Falling | Downstream quality is improving |

Meeting the bar allows a person to choose sampled review for low class changes at that gate. High class changes keep full review. Each step is reversible: if the rates fall back, the gate returns to full review.

## C. Pro-code bespoke workbench

Build a custom application: own front end, own workflow engine, direct model calls, possibly a new tracker.

**When it is right.** Requirements cannot be met by Copilot Studio, Foundry and Microsoft 365 Copilot together. A product engineering team is funded to own it long term. There is a reason to differentiate on the tool itself.

**Cost drivers.** A standing engineering team. Hosting and operations. Security review and penetration testing of a new application. Model consumption. Change management to move people onto a new tool.

**Risks.** Long time to value. A new tool that people route around. Rebuilding identity, approvals, connectors and governance the platforms already provide. Key-person risk.

**Middle ground.** The deterministic core in this repo is already pro-code. Option B keeps that part bespoke, because the rules are the firm's own, and uses platforms for everything people touch.

## Recommendation

Start with B for one product team and a small set of change types. Keep A running for engineers. Revisit C only if B hits a limit that the platforms cannot address, and make that decision on the evidence B has collected.
