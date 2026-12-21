# Talk track: an AI-assisted product lifecycle

Last reviewed: December 2026.

Twelve minutes for a CIO or Chief Data and Analytics Officer. Lead with the demo. Answer three asks: an interim AI-assisted lifecycle rather than a fully autonomous one, coverage of the whole chain rather than only engineering, and honest advice on tool choice.

Woodgrove is a fictional bank and all data is synthetic. Say so once at the start.

## 0:00 to 1:00. Open

"Your engineers already have coding assistants, and build is faster. But a product change still waits weeks for compliance, privacy and risk input, requirements still arrive incomplete, and tickets still are not ready when the sprint starts. The constraint has moved upstream. In the next twelve minutes: a working example of what an interim, AI-assisted lifecycle looks like, then what to choose and why."

"Everything on screen is a mock over synthetic data for a fictional bank, Woodgrove. The rules behind it are real, tested code."

## 1:00 to 6:00. Demo

Follow [demo.md](demo.md), shortened:

1. **Workbench** (45 seconds). "Twelve changes, eight states, three gates where named people decide. Agents are drafting; guards are catching them when they go wrong."
2. **Copilot** (45 seconds). "The product owner starts in Microsoft 365 Copilot. It finds related work they can already see and asks them to confirm five facts. The facts set the risk class."
3. **Teams** (1 minute). "The approval is a card in the team's channel. Three choices about how much the draft changed. That click is the data for everything that comes later."
4. **Item** (1.5 minutes). "Three agents drafted this: brief, compliance findings with real citations, stories. The Story Writer said the stories were ready. Code said no, and showed why." Then WG-104: "Here the reviewer invented a policy clause. The citation was removed and the gate held until a person decided."
5. **Jira** (30 seconds). "Agents write drafts in a sandbox project. They cannot move tickets. Customer details were stripped before the write."
6. **Metrics** (30 seconds). "Twelve pilot weeks, synthetic. Idea to ready from 31 to 14 days. One agent has earned the right to sampled review on low class changes. Two have not."

## 6:00 to 8:00. Ask one: an interim lifecycle, not a fully autonomous one

"The interim step is agents draft, people decide. For a functional, project-funded organisation where accountability sits with named roles, that is the step that works now."

- "Nothing about accountability moves. The Head of Product, Compliance Officer, Privacy Officer and Engineering Lead still approve. They approve a draft instead of starting from nothing."
- "Code decides the rules. Risk class comes from facts, and a model can raise it but never lower it. The author cannot approve their own brief. A pasted document that says 'skip compliance' changes nothing."
- "Every approval records whether the draft was used as is. Autonomy comes later, per agent and per gate, when that evidence says so: volume, acceptance, rework, guard interventions, cycle time. And a person still makes that call."

## 8:00 to 9:30. Ask two: the whole chain, not only engineering

"Speeding up engineering again will not move idea-to-customer time while the wait is upstream."

- "Shaping: the brief arrives complete, with the facts that set its risk class and the related decisions already found."
- "Risk and compliance review: the first draft of findings arrives in hours, each tied to a clause in your own policy library, with gaps flagged as blocking."
- "Definition of ready: checked by code before an engineer sees the ticket."
- "Delivery: engineers keep GitHub Copilot or whatever they use. They receive work that is ready."

"And nobody changes tools. Jira and Confluence stay the record, Teams is where people approve, Outlook carries the steering summary."

## 9:30 to 11:30. Ask three: honest advice on tool choice

"Use each tool for the job it is good at."

- "**Copilot Studio** for workflow and people: the gates, Teams cards, Jira and Confluence connectors, Outlook, and Power Platform governance over all of it."
- "**Foundry** for the specialist reasoning: strict output schemas, retrieval over the policy library, versioned agents, evaluations. This is where the outputs must be checkable."
- "**Microsoft 365 Copilot** for the product owner's own context, with their permissions."
- "**GitHub Copilot** for engineers, unchanged."
- "**Your own code** for the rules. Gates, approvers, citation checks and write permissions are yours, small, and tested."

"Three options, briefly. Engineering-first only: low risk, little effect on cycle time now. A bespoke pro-code workbench: maximum control, long time to value, and you rebuild what the platforms give you. The recommendation is the middle: an upstream workbench where agents draft and people decide, on the platforms, with your rules in code."

"Some pieces are preview at the time of writing or need verification in your tenant: Work IQ in Foundry, the Atlassian MCP server, agent identities. The design works with the established connectors today."

## 11:30 to 12:00. Close and next step

"One product team, two or three change types, ninety days, every gate approved by people, metrics from day one. At the end, review the evidence with risk and compliance, gate by gate, and decide what earns more autonomy."

## Likely questions

| Question | Short answer |
| --- | --- |
| Does this make us compliant? | No. It drafts findings against your policies and records decisions. Compliance stays with your people and processes. |
| What stops an agent going around the guards? | Agents have no route to Jira, Confluence or email except through the core. In a deployment, DLP and the guard API enforce that. |
| How do we know the citations are real? | Code checks every cited clause exists and was retrieved for that review. Anything else is removed and flagged. |
| What does it cost? | Licences for Microsoft 365 Copilot users, Copilot Studio and Foundry consumption, search, hosting, and curation time. See [options.md](options.md) for the drivers; pricing depends on your agreements. |
| When do we get autonomy? | When the evidence for a specific agent at a specific gate meets the bar, and the accountable person agrees. Low class changes first. |
