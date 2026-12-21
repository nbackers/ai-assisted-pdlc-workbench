# Decisions

Last reviewed: December 2026.

Short records of the choices that shape this repo. Each says what was decided, why, and what would change the decision.

## D1. Start upstream, not in engineering

**Decision.** Put agents on idea shaping, risk and compliance review and definition of ready. Leave engineering with the coding assistant it already has.

**Why.** Coding assistants already make engineering faster, so a product change now waits mainly for shaping, review and readiness. Making build faster again does not shorten the time from idea to customer if compliance input still takes weeks.

**Would change if** measurement showed build time, not upstream waiting, dominates idea-to-customer time.

## D2. Agents draft, people decide

**Decision.** Every gate is approved by named people. Agents prepare briefs, findings and stories, and nothing else.

**Why.** For a functional, project-funded organisation in a regulated firm, accountability sits with named roles. Drafting removes the blank page and the wait for first input without moving accountability. Every approval also records how much the person changed the draft, which is the evidence needed before anyone considers more autonomy.

**Would change if** an agent meets the evidence bar for a gate (D9) and the accountable executive chooses sampled review for low class changes at that gate.

## D3. Code decides, models suggest

**Decision.** Gates, risk class, required approvers, citation validity, definition of ready and write permissions are deterministic code with tests. Models produce structured suggestions.

**Why.** These rules must behave the same every time and be explainable to an auditor. A model that is talked into a lower risk class, or invents a clause, must not change the outcome.

**Would change if** never, for the rules themselves. The thresholds and role mappings are configuration and should be reviewed.

## D4. Risk class from facts, never lowered by a model

**Decision.** The product owner confirms five facts. Code computes the class. A model may raise the class; a lower suggestion is ignored and flagged. Unknown facts count as the worse case.

**Why.** The class decides who approves. Lowering it is the cheapest way to avoid review, so it must not depend on model judgement.

## D5. Jira and Confluence stay the system of record

**Decision.** The workbench writes drafts to Confluence pages and to a Jira sandbox project with an `agent-draft` label. Only a person hands drafts over to the delivery project. Agents never transition, assign, prioritise or schedule tickets.

**Why.** Teams already plan and deliver in Jira. A parallel tracker would split the record and ask people to change tools.

## D6. Teams for approvals, Outlook for the steering group

**Decision.** Approvals are Adaptive Cards in the product team's Teams channel. The steering group gets a weekly Outlook summary of metadata only, to allow-listed recipients.

**Why.** Approvers already work there. A card with the facts, the findings count and three acceptance choices takes a minute and produces the data the metrics need.

## D7. Copilot Studio for workflow, Foundry for reasoning, Microsoft 365 Copilot for personal context

**Decision.** The Lifecycle Coordinator is a Copilot Studio agent. The Brief Shaper, Compliance Reviewer and Story Writer are Foundry agents. The Product Brief Assistant is a Microsoft 365 Copilot declarative agent.

**Why.** Copilot Studio has the Teams, Outlook and Atlassian connectors, card handling and Power Platform governance that orchestration needs. Foundry gives strict schemas, grounded retrieval, versioned agents and evaluations for the outputs that must be checked. Microsoft 365 Copilot already sees what the product owner can see, so related documents, decisions and meetings come with permissions intact.

**Would change if** one platform covered both well enough in your tenant. Copilot Studio can call Foundry agents, so the split is an implementation detail for users.

## D8. Atlassian connectors or the Atlassian MCP server, behind the same guard

**Decision.** Document both. Prefer the Power Platform connectors for writes today; treat the Atlassian remote MCP server as an option that needs verification. Either way the write guard sits in front.

**Why.** The connectors are established and governed by DLP. MCP may give richer read access for the Story Writer, but availability, authentication and tool restriction need checking in each tenant.

## D9. Evidence bar for more autonomy

**Decision.** An agent at a gate meets the bar with at least 40 reviewed drafts, at least 85% approved as drafted, rework at most 5% and guard interventions at most 2% of drafts. Meeting the bar changes nothing by itself: the accountable person decides whether to move that gate to sampled review for low class changes.

**Why.** Autonomy should be earned per agent and per gate, on data the organisation already collected while people approved everything.

**Would change if** risk and compliance set different thresholds. They are in `src/metrics.js` and should be theirs to own.

## D10. Zero-dependency Node core and a static demo

**Decision.** The core is Node 20+ ESM with no runtime dependencies. The demo is a static page generated from the scenario runs.

**Why.** Anyone can run the tests and open the demo without installing anything or connecting to a tenant. The demo cannot drift from the code because a test checks the generated data.
