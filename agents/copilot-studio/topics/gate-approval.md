# Topic: Gate approval

Not user-triggered. Called by the coordinator's flows when an item reaches a gate (Brief approved, Compliance review accepted, Ready for build).

## Steps

1. **Action** agent flow `Build gate card` (inputs: itemId, gate). The flow calls the workbench API, which returns either `{ ok: true, card }` or `{ ok: false, blockers }`. The card is built by code (`src/cards.js`), never by the model.
2. **Condition** `ok = false`: post a short message to the item's channel: "{itemId} can't go to {gate} approval yet: {blockers}." Stop.
3. **Post card and wait for a response** (Teams connector, in the agent flow) to the allowed channel for the item. Template: `flows/cards/gate-approval.json`, filled from the card JSON.
4. On response, the flow reads `verb` (`gate.approve` or `gate.return`), `acceptance` (`as_is`, `minor_edits`, `major_edits`), `reason`, and the **responder's identity from the connector's response metadata**, never from a card field.
5. **Action** `Record decision` (inputs: itemId, gate, verb, responder UPN, role, acceptance, reason). Code checks:
   - the responder is in the approver roster and holds a role required at this gate
   - the responder is not an author of the gate's work (separation of duties)
   - the responder has not already approved this gate in another role
   - the gate's preconditions still hold (findings dispositioned; definition of ready passes)
6. **Condition** on result:
   - recorded and gate still pending: update the card: "Approved by {role}. Waiting for {pending}."
   - gate passed: "{gate} passed for {itemId}." Start the next agent step.
   - refused: reply to the responder only: "Your approval wasn't recorded: {reason}."

## Notes

- One card per gate per item. If a redraft happens, the old card is updated to say it has been replaced, and a new card is posted.
- A person whose role is required may return the work at any time with a reason. Approvals at that gate are cleared.
- The `acceptance` choice is what the autonomy evidence is built from. It is required.
