# Copilot Studio: Lifecycle Coordinator

The Lifecycle Coordinator is the agent people meet in Teams. It does not write briefs, review policy or write stories: the Foundry agents do that. It moves work between them, posts the gate approval cards, records decisions and writes drafts to Jira and Confluence. Every one of those actions goes through the deterministic core first.

Copilot Studio is the right tool for this job because the job is workflow and people: channels, cards, approvals, connectors, Microsoft Entra identities, DLP. The specialist reasoning sits in Foundry, where strict JSON, grounded search and versioned agents are first-class.

Last reviewed: December 2026. Product names and capabilities as at that date. Verify in your tenant.

## What it does

| Trigger | Action | Through |
| --- | --- | --- |
| A product owner posts an idea in an allowed channel, or uses the "Shape an idea" topic | Collect the five fact answers, fence any pasted document, call the Brief Shaper | Agent flow -> workbench API -> Foundry |
| Brief Shaper output passes the guards | Create a Confluence draft page under `Product briefs/Agent drafts`; post the brief gate card | Confluence (see options below), Teams card |
| An approver submits the card | Record the approval (code checks separation of duties and roles); when all roles have approved, call the Compliance Reviewer | Agent flow -> workbench API |
| Compliance, Privacy or Risk set finding dispositions in the workbench | When the gate may pass, post the compliance gate card | Teams card |
| Compliance gate passes | Call the Story Writer; create sandbox drafts in Jira (`WGDRAFT`, label `agent-draft`); post the ready gate card only if the definition of ready passes | Jira (see options below), Teams card |
| Ready gate passes | Notify the Engineering Lead. A person moves the drafts into the delivery project | Teams |
| Friday 16:00 | Build the steering summary from metadata; send by Outlook only if every recipient is on the allow-list | Office 365 Outlook connector |

## Files

- [agent-instructions.md](agent-instructions.md): instructions for the agent.
- [topics/shape-idea.md](topics/shape-idea.md): the idea intake topic.
- [topics/gate-approval.md](topics/gate-approval.md): posting a gate card and handling the response.
- [../../flows/README.md](../../flows/README.md): the agent flows and the card template.

## Writing to Jira and Confluence: two options

Jira and Confluence stay the system of record. People do not change tools. The coordinator writes drafts there; people promote them.

| | Option 1: Power Platform connectors | Option 2: Atlassian remote MCP server |
| --- | --- | --- |
| What | The Jira and Confluence connectors in agent flows | Atlassian's remote MCP server added as a tool to the agent |
| Control point | The agent flow. Every write is an explicit flow step you build, calling the workbench write guard first | The MCP tool call. Put the guard in front: either a proxy you own that calls `guardAtlassianWrite`, or restrict the tools exposed to read-only and keep writes in flows |
| DLP | Connector-level DLP in Power Platform; classify both connectors as Business | Verify how MCP tools are governed by DLP in your tenant |
| Identity | Connection identity per flow (service account or connection reference) | OAuth to Atlassian; verify per-user versus shared identity |
| Status | Generally available connectors at the time of writing. Action names and the Jira connector's cloud authentication options: **verify in your tenant** | **Needs verification**: tool names, write scopes and Copilot Studio MCP support at the time you build |
| Recommended for | Writes (create draft, update draft, comment) | Read-only lookups (find related epics, prior pages) |

The recommendation: writes through connectors in flows, behind the guard; reads through MCP if you have it. Either way, the Jira connection is scoped so that the agent's identity can create issues only in `WGDRAFT` and cannot transition anything. The code guard is the second line, not the first.

## Platform controls to configure (verify in your tenant)

- **Microsoft Entra Agent ID**: give the coordinator its own agent identity so its actions are attributable and can be governed like any other identity. Preview or generally available status varies by capability at the time of writing.
- **Agent 365**: inventory, ownership and lifecycle for the coordinator and the Foundry agents alongside other agents in the organisation. Check availability and licensing in your tenant.
- **Managed Environments and DLP**: a dedicated environment for the workbench, with Jira, Confluence, Teams and Outlook connectors classified as Business, and HTTP restricted to the workbench API host.
- **Authentication**: "Authenticate with Microsoft"; channel restricted to Teams and Microsoft 365 Copilot.
- **Generative orchestration**: on, with the topics below. Turn off "Allow the AI to use its own general knowledge"; the coordinator answers about items, not about policy.

## What is not built here

No Copilot Studio solution export is included: solution files are tenant-specific and change often. The instructions, topics, flows and card are here as text so they can be rebuilt and reviewed.
