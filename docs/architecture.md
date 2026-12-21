# Architecture

Last reviewed: December 2026.

The workbench puts agents around the upstream part of the product lifecycle: idea shaping, risk and compliance review, and definition of ready. Agents prepare the work. Named people approve it in Teams. A deterministic core decides what is allowed, and records the evidence that would justify more autonomy later.

Everything in this repo runs locally on synthetic data. The cloud parts are described and defined (agent definitions, schemas, app package, card template), not deployed. Product behaviour should be verified in your tenant.

## Three rules that shape the design

1. **Agents draft, people decide, code checks.** No agent can pass a gate, approve, transition a Jira ticket, promote a draft or send outside the allow-list. These are not prompt instructions; they are checks in `src/` with tests.
2. **No new tools for people.** Jira and Confluence stay the system of record. Teams is where approvals happen. Microsoft 365 Copilot is where a product owner starts. The workbench view is where you see what the agents are doing.
3. **Right tool for each job.** Copilot Studio for workflow and people. Foundry for specialist reasoning with strict outputs. Microsoft 365 Copilot for the person's own context. Engineers keep GitHub Copilot or their existing coding assistant.

## Components

```mermaid
flowchart LR
  subgraph People["Where people work"]
    PO["Product owner<br/>Microsoft 365 Copilot"]
    TE["Approvers<br/>Teams channel and Adaptive Cards"]
    SG["Steering group<br/>Outlook"]
    ENG["Engineers<br/>GitHub Copilot or existing assistant"]
  end
  subgraph Agents["Agents (draft only)"]
    PBA["Product Brief Assistant<br/>M365 Copilot declarative agent"]
    LC["Lifecycle Coordinator<br/>Copilot Studio"]
    BS["Brief Shaper<br/>Foundry"]
    CR["Compliance Reviewer<br/>Foundry + Azure AI Search"]
    SW["Story Writer<br/>Foundry"]
  end
  subgraph Core["Deterministic core (src/)"]
    SM["Gate state machine"]
    RK["Risk class from facts"]
    AP["Approvers and separation of duties"]
    GU["Citation guard, fencing,<br/>schema, redaction"]
    DOR["Definition of ready"]
    WG["Jira and outbound guards"]
    MX["Metrics per gate"]
  end
  subgraph Record["Systems of record"]
    JI["Jira"]
    CF["Confluence"]
    PL["Policy library<br/>Azure AI Search index"]
  end
  PO --> PBA --> LC
  LC --> BS & CR & SW
  CR --> PL
  BS & CR & SW --> GU
  LC --> SM
  SM --> RK & AP & DOR
  LC --> TE
  TE --> AP
  WG --> JI & CF & SG
  JI --> ENG
  SM --> MX
```

| Component | What it does | Where it lives |
| --- | --- | --- |
| Product Brief Assistant | Shapes an idea with the product owner, finds related documents, decisions and meetings the user can already see, and submits it after the user confirms | `agents/m365-copilot/appPackage/` |
| Lifecycle Coordinator | Orchestrates gates, calls the Foundry agents, posts approval cards, writes drafts to Confluence and to the Jira sandbox project, sends the steering summary | `agents/copilot-studio/` |
| Brief Shaper | Idea to product brief, strict JSON, including the five risk facts and a suggested risk class | `agents/foundry/brief-shaper.md`, `schemas/brief.json` |
| Compliance Reviewer | Approved brief to findings, each citing one retrieved clause from the policy index | `agents/foundry/compliance-reviewer.md`, `schemas/compliance.json` |
| Story Writer | Accepted brief and conditions to epics and stories with given/when/then acceptance criteria and a definition of ready self-check | `agents/foundry/story-writer.md`, `schemas/stories.json` |
| Deterministic core | Every decision listed below | `src/` |
| Policy library | Six synthetic Woodgrove policies, 27 clauses | `knowledge/` |
| Workbench view | Pipeline board, item detail, metrics | `demo/` (static, generated from the scenario runs) |

## Gates

```mermaid
stateDiagram-v2
  [*] --> IDEA
  IDEA --> BRIEF_DRAFTED: Brief Shaper drafts
  BRIEF_DRAFTED --> BRIEF_APPROVED: brief gate passes
  BRIEF_DRAFTED --> BRIEF_DRAFTED: returned or redrafted
  BRIEF_APPROVED --> COMPLIANCE_REVIEW: Compliance Reviewer drafts
  COMPLIANCE_REVIEW --> COMPLIANCE_ACCEPTED: compliance gate passes
  COMPLIANCE_REVIEW --> BRIEF_DRAFTED: returned
  COMPLIANCE_ACCEPTED --> STORIES_DRAFTED: Story Writer drafts
  STORIES_DRAFTED --> READY_FOR_BUILD: ready gate passes
  STORIES_DRAFTED --> STORIES_DRAFTED: stories fixed
  READY_FOR_BUILD --> IN_DELIVERY: Engineering Lead hands over
```

A gate passes only when every required role has approved, no approver is an author, nobody fills two roles at one gate, and the gate's own checks pass (all findings dispositioned and no blocking finding open at compliance; definition of ready at ready for build). There is no path from any state that skips a gate, whatever a pasted document or a model says.

### Required approvers

The risk class is computed in `src/risk.js` from five facts the product owner confirms: customer impact, regulatory change, data change, pricing or fees change, distribution change. A model may suggest a higher class and the code will take it. A lower suggestion is ignored and flagged.

| Gate | Low | Medium | High | Added when |
| --- | --- | --- | --- | --- |
| Brief approved | Head of Product | Head of Product | Head of Product, Risk Partner | Product Governance Lead if distribution changes |
| Compliance review accepted | Compliance Officer | Compliance Officer, Risk Partner | Compliance Officer, Risk Partner | Privacy Officer if data changes |
| Ready for build | Engineering Lead | Engineering Lead | Engineering Lead, Head of Product | |

Unknown facts are treated as the worse case. The roles come from Microsoft Entra ID groups in a deployment; here they come from `data/roster.json`.

## A low class change, end to end

```mermaid
sequenceDiagram
  autonumber
  participant PO as Product owner
  participant PBA as Product Brief Assistant
  participant LC as Lifecycle Coordinator
  participant BS as Brief Shaper
  participant CORE as Workbench core
  participant T as Teams channel
  participant CR as Compliance Reviewer
  participant SW as Story Writer
  participant J as Jira and Confluence
  PO->>PBA: "Shape this idea into a product brief"
  PBA->>PO: "Draft brief, related sources, five facts to confirm"
  PO->>PBA: Confirms and submits
  PBA->>LC: createIdea
  LC->>BS: Fenced idea text
  BS-->>CORE: Brief JSON
  CORE->>CORE: "Schema, injection scan, risk class from facts"
  CORE->>J: Confluence draft page
  LC->>T: Brief approval card
  T->>CORE: Head of Product approves as drafted
  CORE->>CORE: "Role held, not author, gate passes"
  LC->>CR: Approved brief and retrieved clauses
  CR-->>CORE: Findings with citations
  CORE->>CORE: Citation guard and coverage check
  T->>CORE: Compliance Officer dispositions and approves
  LC->>SW: Accepted brief and conditions
  SW-->>CORE: Epics and stories JSON
  CORE->>CORE: Definition of ready check
  CORE->>J: "Drafts in sandbox project, label agent-draft"
  T->>CORE: Engineering Lead approves ready for build
  CORE->>J: Engineering Lead hands over to delivery project
```

## The deterministic core

| Concern | Rule | Module | Tests |
| --- | --- | --- | --- |
| Gates | Fixed state machine; no skipping; returns go back one step | `gates.js` | `gates.test.js` |
| Risk class | Computed from facts; model may raise, never lower; unknown is worse case | `risk.js` | `risk.test.js` |
| Approvers | Per gate and risk class; author cannot approve; one role per person per gate; agents cannot approve | `approvals.js` | `approvals.test.js` |
| Injection fencing | Pasted and retrieved text is wrapped as untrusted and scanned for instructions; agent output is scanned too | `fence.js` | `fence.test.js` |
| Strict output | Single JSON object, schema-checked, one retry, then a person takes over | `schema.js` | `schema.test.js` |
| Citations | Every finding cites a clause that exists and was retrieved for this review; otherwise the citation is removed and the finding needs a person | `citations.js` | `citations.test.js` |
| Coverage | Areas the facts make relevant (for example disclosure when fees change) must have a finding; a gap becomes a blocking finding | `citations.js` | `citations.test.js` |
| Definition of ready | Acceptance criteria present and testable, conditions linked to stories, linked findings closed, no TBD | `ready.js` | `ready.test.js` |
| Jira and Confluence writes | Agents create drafts in the sandbox project with the agent-draft label; never transition, assign, prioritise, schedule or promote | `atlassian-guard.js` | `atlassian-guard.test.js` |
| Redaction | Member, account and card numbers, emails, phone numbers, tax file numbers and dates of birth are removed from drafts before any write | `redact.js` | `redact.test.js` |
| Outbound | Steering summary only to allow-listed domains; lookalikes blocked; metadata only | `outbound.js` | `outbound.test.js` |
| Cards | Approval card built from item state; not posted while the gate cannot pass | `cards.js` | `cards.test.js` |
| Metrics | Time in gate, returns, redrafts, acceptance of agent drafts, guard interventions, autonomy evidence | `metrics.js` | `metrics.test.js` |

## Integration options that need verification

| Integration | Option | Status |
| --- | --- | --- |
| Jira and Confluence from Copilot Studio | Power Platform connectors for Jira and Confluence | Generally available connectors; check the actions you need exist and that DLP allows them |
| Jira and Confluence from Copilot Studio or Foundry | Atlassian remote MCP server | Needs verification in your tenant: availability, authentication, tool names and whether tools can be restricted |
| Confluence content in Microsoft 365 Copilot | Microsoft 365 Copilot connector for Confluence | Verify the connector and its permission trimming in your tenant |
| Work IQ in Foundry | Work IQ tool for Foundry agents | Preview at the time of writing |
| Agent identity | Microsoft Entra Agent ID, Agent 365 | Verify availability and licensing in your tenant |

Whichever option you choose, the write guard in `src/atlassian-guard.js` stays in front of it. In a deployment it would run as a small API (an Azure Function or Container App) that the Lifecycle Coordinator calls instead of calling Jira directly, so the guard cannot be bypassed by changing a topic.

## What a deployment adds

- The core behind an authenticated API, with the item store in a database and an append-only audit log.
- Microsoft Entra ID groups for the approver roles, and Microsoft Entra Agent ID identities for each agent.
- Foundry agents provisioned with `agents/foundry/provision.py`, and the policy library indexed in Azure AI Search.
- The declarative agent package uploaded through the Microsoft 365 admin centre or the Agents Toolkit.
- Evaluations in Foundry using the scenarios here as the starting set.
