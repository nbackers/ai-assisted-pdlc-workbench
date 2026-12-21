# Executive brief: an AI-assisted product lifecycle for Woodgrove wealth and retirement

Last reviewed: December 2026.

Woodgrove is a fictional bank. The scenario, numbers and policies are synthetic. Nothing here is a claim about any real firm's results, and nothing here makes a product or process compliant with any regulation.

## The situation

Woodgrove's wealth and retirement division has given its engineers coding assistants, and build is faster. Product changes are not reaching customers much sooner. A fee wording change or a new retirement feature still waits weeks for compliance, privacy and risk input. Requirements arrive incomplete. Jira tickets are not ready when a sprint starts. Decisions sit in email threads and are made again.

The constraint has moved upstream.

## Four points of view

### 1. Don't just speed up engineering

When engineering gets faster, the wait moves to shaping, risk and compliance review, and definition of ready. A second round of engineering productivity work will not change the time from idea to customer while a change waits two weeks for first compliance input. Put the next effort where the work waits.

### 2. Interim step: agents draft, people decide

A functional, project-funded organisation in a regulated business assigns accountability to named roles. Start with agents that prepare the work and named people who approve it:

- an agent shapes the idea into a structured product brief, with the facts that set its risk class;
- an agent drafts compliance findings, each citing a clause from the firm's own policy library;
- an agent writes epics and stories with testable acceptance criteria and checks them against the definition of ready.

People approve every gate. Each approval records whether the draft was accepted as drafted, with minor edits or with major edits. That record builds trust and produces the data that would justify more autonomy later. Autonomy comes on evidence, per agent and per gate, not on a roadmap date.

### 3. Don't ask people to change tools

Jira and Confluence stay the system of record. Teams is where approvals happen, as a card in the channel the product team already uses. A product owner starts in Microsoft 365 Copilot by asking it to shape an idea. The steering group gets an Outlook summary. The workbench is only where you see what the agents are doing and how the gates are performing.

### 4. Right tool for each job

- **Copilot Studio** for workflow and people: gates, Teams cards, Jira and Confluence connectors, Outlook, Power Platform governance.
- **Microsoft Foundry** for specialist, high-complexity reasoning: strict output schemas, retrieval over the policy library, versioned agents and evaluations.
- **Microsoft 365 Copilot** for the person's own context: related documents, prior decisions and meetings the user can already see.
- **Engineers keep GitHub Copilot** or the coding assistant they already use. No change downstream.

## What the workbench does

| Gate | Agent drafts | People decide | Code checks |
| --- | --- | --- | --- |
| Brief approved | Product brief and five risk facts | Head of Product, plus Risk Partner or Product Governance Lead by class | Risk class from facts; model cannot lower it; author cannot approve |
| Compliance review accepted | Findings with citations | Compliance Officer, plus Risk Partner and Privacy Officer by class and facts | Every citation must be a real clause retrieved for this review; missing areas become blocking findings |
| Ready for build | Epics and stories | Engineering Lead, plus Head of Product for high class | Acceptance criteria present and testable, conditions linked, findings closed, no TBD |
| In delivery | Nothing | Engineering Lead hands over to the delivery project | Agents can create drafts only in a sandbox project and never move tickets |

Twelve scenarios in the repo show what happens when the agents get it wrong: a model talking the risk class down, an invented policy clause, a pasted document saying "skip compliance", a story with no acceptance criteria, an agent trying to transition a ticket, an author approving their own brief, a summary addressed outside the bank, and an agent replying in prose instead of JSON. In each case the code holds and a person sees why.

## What to measure

- Time in each gate, and idea to ready for build.
- Rework: returns and redrafts per gate.
- Acceptance of agent drafts: as drafted, minor edits, major edits.
- Guard interventions per agent.
- Stories failing definition of ready at first check.

In the synthetic twelve-week pilot shown in the demo, idea to ready falls from 31 to 14 days and the compliance gate from about 15 to 5 days. The Story Writer meets the evidence bar for sampled review of low class changes; the Brief Shaper and Compliance Reviewer do not yet. That is the shape of the evidence to look for, not a forecast.

## Recommendation

Adopt option B in [options.md](options.md): an interim "agents draft, people decide" workbench across the upstream lifecycle, built on Copilot Studio, Foundry and Microsoft 365 Copilot, with Jira, Confluence, Teams and Outlook unchanged for the people using them.

First ninety days:

1. Pick one product team and two or three real change types, one of them low class.
2. Load the actual policy library into the index and agree the area mapping with compliance.
3. Run every gate with full human approval and capture the metrics from day one.
4. Review the evidence with risk and compliance at the end, gate by gate.

## Risks to manage

- **Over-trust.** Approvers rubber-stamping drafts. The acceptance data shows this; sample approvals for quality.
- **Policy library quality.** The reviewer is only as good as the clauses it can cite. Owners must keep it current.
- **Platform maturity.** Some integrations are preview at the time of writing or need verification in your tenant (Work IQ in Foundry, the Atlassian MCP server, Microsoft Entra Agent ID).
- **Scope creep into engineering tools.** Keep the workbench upstream; engineers keep their tools.
