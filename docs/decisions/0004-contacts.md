# 0004: Contacts

Status: accepted. Builds on [0002](0002-workspaces.md); mirrors the customer module (V4).

## Decisions

- **A contact is a person of exactly one customer** in the same workspace (`customer_id` is required). Fields: name, email, phone, job title, notes. Email is optional and not unique.
- **Who may do what**: every member reads; Owner, Admin, Sales and Support write; Viewer does not. Same check order as customers: non-member 404, role 403, input 400, then lookups.
- **Customer rules.** A customer of another workspace, or an unknown one, is `404 customer_not_found` (no hint that it exists elsewhere). An archived customer is `409 customer_archived` on create and on re-assignment. A PUT that keeps the current customer is not re-checked, so a contact of an archived customer stays editable.
- **Archiving a customer does not cascade.** Its contacts keep their status, stay readable and listable, and can still be edited or archived. Silently changing people records as a side effect of archiving an account was judged worse than showing contacts of an archived customer.
- **DELETE archives** (soft delete), is idempotent, and a repeat does not touch `updated_at`. There is no restore or hard delete.
- **No plan limit.** Free and Pro quotas count members and customers only. Contact creation still takes the workspace lock first, like other creates, so it serializes with customer and member changes.
- **List** is paged (size 1-100), sorted by name then id, filtered by `status` (ACTIVE default, ARCHIVED, ALL) and `customerId`. A `customerId` from another workspace returns an empty page, never another workspace's data.
- **Foreign key.** `contacts.customer_id` references `customers` without cascade; customers are never hard-deleted, only archived. `workspace_id` cascades like every tenant table.

## Known limitations

- The frontend customer picker and filter search on the server as you type (`q` of the customers list) and show the first 20 matches of each status. Lead, ticket and activity searches still tell accents apart.
- A customer archived while a contact form is open is only detected on submit (409).
