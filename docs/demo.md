# Demo script

Last reviewed: December 2026.

Seven to ten minutes. Open `demo/index.html` in a browser straight from the file system. No server, no sign-in, no network calls. Every screen is an illustrative mock rendered from synthetic fixtures, not a product screenshot.

Before you start, run `npm test` and `npm run scenarios` once so you can say truthfully that what is on screen is the output of the tested code.

## 1. Workbench (1.5 minutes) `#workbench`

![Workbench](screenshots/workbench.png)

- "Twelve product changes for Woodgrove's wealth and retirement division, across eight states. The three columns marked gate are where named people decide."
- Point at the approver avatar on the WG-102 card: "It is waiting for the Privacy Officer, because the change uses new data. Code worked that out from the facts, not a model."
- Guard activity panel: "Every time a guard stopped an agent, and why."
- Agents table: "Every approval records whether the person took the draft as it was. That is the evidence for more autonomy later."

## 2. Product Brief Assistant (1.5 minutes) `#copilot`

![Copilot](screenshots/copilot.png)

- "The product owner starts in Microsoft 365 Copilot. No new tool."
- "The assistant found a roadmap page, a council recap and a privacy email this person can already see."
- "It asks the owner to confirm five facts. Those facts, not the model, set the risk class and so who approves."

## 3. Teams approval (1.5 minutes) `#teams`

![Teams](screenshots/teams.png)

- "Approvals happen in the channel the team already uses. Two approvers are done; the card goes to the Privacy Officer."
- "Three choices: as drafted, minor edits, major edits. That one click is the data."
- Point at the WG-106 message: "No card was posted here, because the stories fail the definition of ready. Nobody is asked to approve something that cannot pass."

## 4. One change in detail (2 minutes) `#item/WG-106`, then `#item/WG-104`

![Item](screenshots/item.png)

- WG-106: "Brief, findings and stories, each drafted by a different agent. Every finding cites a real clause; hover the clause key to read it in full."
- "The Story Writer said these stories were ready. Code disagreed: no acceptance criteria on S2, 'user-friendly' is not testable on S3, a TBD on S4, and a compliance condition with no story. The gate stays shut."
- Switch to WG-104 with the picker.

![Citations](screenshots/item-citations.png)

- "Here the Compliance Reviewer invented a clause, WG-DISC 5.3, and cited a real clause that was not retrieved. Both citations were removed and the approval was blocked until the Compliance Officer decided each finding."

## 5. Jira draft (1 minute) `#jira`

![Jira draft](screenshots/jira.png)

- "Agents create drafts in a sandbox project with an agent-draft label. Status, assignee and sprint are people-only fields."
- "The Story Writer copied a member number and an email from a complaint. They were removed before the write."
- Guard activity panel: "In scenario 07 the coordinator tried to transition, set status, promote and hand over. All blocked."

## 6. Metrics and the steering summary (1.5 minutes) `#metrics`

![Metrics](screenshots/metrics.png)

- "Twelve synthetic pilot weeks. Idea to ready from 31 to 14 days. Compliance gate from about 15 to 5."
- "The Story Writer meets the bar for sampled review of low class changes. The other two do not yet. Meeting the bar changes nothing by itself; a person decides."
- Steering summary panel: "The weekly summary goes to the steering group. When someone added an external partner and a lookalike domain, the outbound guard blocked it."

## Close (30 seconds)

"Agents draft, people decide, code checks. Nobody changed tools. And every approval is building the case, or not, for the next step."

## If asked

- **Is this live?** No. It is the tested core running synthetic scenarios. The agent definitions, card template and app package are real files; deployment is described in [architecture.md](architecture.md).
- **What about GitHub Copilot?** Engineers keep it. The work they receive is ready.
- **Which parts are preview?** Work IQ in Foundry is preview at the time of writing. The Atlassian MCP server and Microsoft Entra Agent ID need verification in your tenant.

To regenerate the screenshots: `npm run demo:data` then `npm run screenshots` (Windows, Microsoft Edge).
