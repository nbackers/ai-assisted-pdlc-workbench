# Contributing

Last reviewed: December 2026.

Thanks for helping. This repo is small on purpose: a deterministic core, scripted scenarios, agent definitions and a static demo.

## Ground rules

- **Synthetic data only.** Woodgrove is fictional. Use `woodgrovebank.com` for internal addresses, `fabrikam.com` for external ones and `example.net` for customers. Never add real names, customer details, tenant ids or keys.
- **No runtime dependencies** in `src/`. Node 20+ built-ins only.
- **Rules live in code, with tests.** If you change who can approve, what blocks a gate or what an agent may write, add or update a test and, where it helps, a scenario.
- **Agents draft, people decide.** Changes that let an agent approve, transition, promote or send will not be accepted.
- **Writing style.** British or Australian spelling, plain language, no em dashes, no emojis in headings. Every doc in `docs/` carries a "Last reviewed" line.
- **Product claims.** Name products as currently documented, mark previews as "preview at the time of writing", give no prices, and say "verify in your tenant" where behaviour depends on configuration. Never claim that anything makes a product compliant.

## Workflow

```powershell
npm test               # all tests must pass
npm run scenarios      # all scenarios must pass
npm run demo:data      # if you changed src/ or data/, regenerate the demo data
npm run demo:check     # CI runs this; fails if demo/data.js is stale
```

To add a scenario, copy one in `data/scenarios/`, plant the agent behaviour you want to test in the `steps`, and state the outcome in `expect`. Supported expectation keys are documented in `src/expect.js`.

## Reporting problems

Use the issue templates: a bug report, or a verification result when you have checked a platform capability (for example the Atlassian MCP server or Work IQ in Foundry) in a real tenant. For security issues see [SECURITY.md](SECURITY.md).
