# Agent flows

The Lifecycle Coordinator's actions are agent flows (Copilot Studio) or Power Automate cloud flows. Each flow is thin: it calls the workbench API, which runs the deterministic core in `src/`, and then does only what the API allowed.

Last reviewed: December 2026. Connector action names change; verify in your tenant.

| Flow | Trigger | Steps |
| --- | --- | --- |
| Create item and draft brief | Called from the "Shape an idea" topic | HTTP POST `/items` (idea, facts, pasted text, requester from the authenticated user). The API fences pasted text, calls the Brief Shaper, validates, classifies, and returns the item. If allowed, Confluence: create page as draft under `WPROD / Product briefs/Agent drafts` |
| Build gate card | Called from the "Gate approval" topic | HTTP GET `/items/{id}/cards/{gate}`. If `ok`, Teams: post adaptive card and wait for a response, to the item's allowed channel, using `cards/gate-approval.json` |
| Record decision | Card response | Read the responder from the connector's response, not from the card. HTTP POST `/items/{id}/gates/{gate}/decisions`. Update the card with the result |
| Draft stories | Compliance gate passed | HTTP POST `/items/{id}/stories`. For each allowed write the API returns: Jira, create issue in `WGDRAFT` with the labels returned. Never any other Jira action |
| Hand over | Engineering Lead selects "Move to delivery" in the workbench | HTTP POST `/items/{id}/handover`. The API checks the role and the ready gate; the flow then moves the drafts with the **Engineering Lead's** connection, not the agent's |
| Steering summary | Recurrence, Friday 16:00 | HTTP GET `/summary?weekEnding=...`. HTTP POST `/outbound/check` with the recipients. Office 365 Outlook: send only if `sent` is true |

## Rules for every flow

- The flow never decides. If the API says no, the flow stops and reports the reason.
- The agent's Jira connection can create in `WGDRAFT` and nothing else. Scope it in Jira as well as in code.
- Connection references, not personal connections. One environment for the workbench, under a DLP policy that allows only the connectors listed here and restricts HTTP to the workbench API host.
- No secrets in flow definitions. The API is called with Microsoft Entra ID authentication; the API's app registration is a placeholder (`${{WORKBENCH_API_CLIENT_ID}}`).

## The card

`cards/gate-approval.json` uses Adaptive Card templating. `src/cards.js` builds the same card directly; a test checks that both use the same verbs (`gate.approve`, `gate.return`) and inputs (`acceptance`, `reason`). The card carries metadata only: no pasted text, no finding wording, no story text.
