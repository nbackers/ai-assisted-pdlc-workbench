# Topic: Shape an idea

Trigger phrases (generative orchestration uses the description; phrases are a hint):
- "I have a product idea"
- "Shape this idea"
- "Start a product change"

Description: Starts a new product change from an idea. Collects the idea and five facts, then asks the Brief Shaper for a draft brief.

## Steps

1. **Question** "Describe the change in a few sentences. What is wrong today and for whom?" -> `Topic.Idea` (multi-line text).
2. **Question** "Do you have a document to attach (requirements, complaint, vendor proposal)?" -> optional file -> `Topic.Attachment`. The flow extracts text; the workbench fences it before any agent sees it.
3. **Questions** (multiple choice, one at a time):
   - Customer impact: None / Minor / Material / Not sure -> `Topic.Impact`
   - Does it change regulatory obligations or respond to a regulatory change? Yes / No / Not sure
   - Does it collect, use or share personal information in a new way? Yes / No / Not sure
   - Does it change prices, fees or charges? Yes / No / Not sure
   - Does it change who the product is for, or how it is sold or distributed? Yes / No / Not sure
   "Not sure" is sent as unknown (impact) or yes (others). Code treats unknown as the worst case.
4. **Action** agent flow `Create item and draft brief` (inputs: idea, attachment text, facts, `System.User.Email` as requester). The flow calls the workbench API, which calls the Brief Shaper and runs the guards.
5. **Condition** on `ok`:
   - true: "Draft brief ready for {itemId}: risk class {riskClass} ({riskReasons}). I've posted it for approval in {channel}. You can't approve your own brief." Show guard flags if any: "Note: {flagCount} checks flagged something. See the workbench."
   - false, `needsHuman`: "The Brief Shaper's answer didn't pass validation twice. A person needs to draft this one. I've saved your idea as {itemId}."
6. **End** topic.

## Notes

- The requester's identity comes from the authenticated user, never from the conversation text.
- If the attachment's text was flagged by the fence, say so: "The document contained text addressed to the assistant. It was removed and not followed."
