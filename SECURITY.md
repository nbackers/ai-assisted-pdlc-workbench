# Security policy

Last reviewed: December 2026.

This repository is a reference implementation on synthetic data. It contains no credentials, tenant identifiers or customer data, and it must never contain any.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private vulnerability reporting for this repository ("Report a vulnerability" on the Security tab). Include what you found, how to reproduce it with the synthetic data, and the impact you expect.

You should get an acknowledgement within five working days.

## Scope

In scope:

- A way for an agent output, pasted document or card payload to pass a gate, lower a risk class, bypass separation of duties, write outside the Jira sandbox, transition a ticket, or send outside the allow-list.
- A citation that passes the guard without being a retrieved clause.
- Customer identifiers surviving redaction in a common format.
- Secrets or real identifiers committed to the repo.

Out of scope: the behaviour of Microsoft or Atlassian services themselves. Report those to the vendor.

## Hygiene

- `tests/hygiene.test.js` fails the build on GUIDs, key material, non-fictional email domains, byte order marks and em dashes.
- CI runs gitleaks on every push and pull request.
- Every tenant-specific value is a `${{NAME}}` placeholder or an environment variable.

The threat model is in [docs/security.md](docs/security.md).
