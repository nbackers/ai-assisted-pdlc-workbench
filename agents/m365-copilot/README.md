# Microsoft 365 Copilot: Product Brief Assistant

A declarative agent in Microsoft 365 Copilot. A product owner asks "shape this idea into a product brief", and the assistant drafts with them, grounded in their own work context, then submits the idea to the workbench.

Last reviewed: December 2026. Schema versions and capability names as at that date. Verify in your tenant.

## Why a declarative agent

The product owner is already in Microsoft 365 Copilot and Teams. They should not need a new tool to start a product change. A declarative agent runs on Microsoft 365 Copilot's orchestrator and grounding, so it sees what the user can see, through Work IQ (the work context layer behind Microsoft 365 Copilot: email, meetings, chats, files and connected content), and nothing else.

## What it grounds on

| Capability | Used for |
| --- | --- |
| `GraphConnectors` (Confluence connection `${{CONFLUENCE_CONNECTION_ID}}`) | Prior briefs, decision logs and policy explainers in Confluence. Needs a Microsoft 365 Copilot connector for Confluence configured by an admin; verify the connector and its permission sync in your tenant |
| `OneDriveAndSharePoint` | Requirements documents, analyses |
| `Meetings`, `Email`, `TeamsMessages` | Prior decisions and discussions ("what did the product council say about projections?") |
| `People` | Who owns what (for example who the Privacy Officer is) |

All grounding respects the user's existing permissions. The assistant is told to cite every source and never to invent one.

## Actions

`ai-plugin.json` and `openapi.yaml` describe three functions against the workbench API: `createIdea` (with a confirmation card), `listMyItems`, `getItem`. The API is illustrative: the deterministic core in `src/` is what it would call. OAuth through the plugin vault (`${{WORKBENCH_OAUTH_REGISTRATION_ID}}`); the requester is taken from the token, never from the request body.

None of the functions approve anything. Approvals happen on the Teams cards, by named people.

## Package

`appPackage/` holds the manifest, the declarative agent, instructions and the action. Icons (`color.png`, `outline.png`) are not included; add your own before sideloading. Package with the Microsoft 365 Agents Toolkit or zip the folder. Not deployed from this repo.

## Limits

- Grounding quality depends on what is in Confluence and how well the connector indexes it. Measure it: the `related_sources` field in the brief records what was found.
- The assistant drafts in conversation; the Brief Shaper in Foundry produces the strict JSON brief the gates run on. The two are separate on purpose: conversation in Microsoft 365 Copilot, schema-bound output in Foundry.
