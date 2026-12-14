---
paths:
  - "backend/**/billing/**"
  - "backend/**/subscription/**"
---

# Billing rules

- Stripe test mode only; never store card numbers or CVC.
- Verify webhook signatures and process events idempotently (guard against duplicate events).
- Subscription state is synchronized from webhooks and enforced by backend entitlements. Never grant access based on a frontend redirect.
- Keep Stripe-specific code behind a boundary, outside core domain logic.
