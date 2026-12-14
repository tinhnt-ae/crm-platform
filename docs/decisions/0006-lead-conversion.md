# 0006: Lead conversion

Status: accepted. Builds on [0005](0005-leads.md), [0004](0004-contacts.md) and the customer module.

## Decisions

- **Endpoint**: `POST /api/workspaces/{id}/leads/{leadId}/convert` with an optional `{ "customerId" }`. Owner, Admin, Sales and Support may convert; Viewer 403, non-member 404.
- **Result**: without `customerId`, a new customer is created from the lead (named after its company, else the lead's name; email, phone and notes copied). In both cases a contact for the person is created on the customer. The lead becomes `CONVERTED` and records `convertedAt`, `convertedCustomerId` and `convertedContactId`.
- **Reuse**: conversion calls `CustomerService.create` and `ContactService.create`, so the active-customer plan limit (`409 customer_limit_reached`), validation and the target rules (other workspace `404`, archived `409 customer_archived`) apply unchanged. It is one transaction: any failure leaves the lead and both tables untouched. Converting into an existing customer is not limited by the plan.
- **State**: only NEW, CONTACTED and QUALIFIED leads convert. LOST is `409 lead_lost` (reopen first); CONVERTED is `409 lead_already_converted`.
- **Converted leads are read-only**: PUT is `409 lead_converted`. Archive still works. `CONVERTED` cannot be set through create or update (400). There is no un-convert.
- **Schema**: V7 widens the status check and adds the three columns, with foreign keys (no cascade) and a check that the status and the conversion fields agree. The list counts gain `converted` (and `all` includes it).

## Known limitations

- The new customer's name is not editable at conversion time; edit the customer afterwards.
- No duplicate detection against existing customers or contacts by email.
