---
paths:
  - "backend/**/billing/**"
  - "backend/**/subscription/**"
---

# Billing rules

- Stripe test mode only; never store card numbers or CVC.
- Verify webhook signatures and process events idempotently.
- Subscription state is synchronized from webhooks and enforced by backend entitlements.
