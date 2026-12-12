---
name: review-code
description: Review changes against the project's engineering standards and security boundaries. Use before considering work complete.
---

# Review Code

Review the current diff against:

- Acceptance criteria of the task (check each one explicitly).
- Architecture rules in CLAUDE.md and `.claude/rules/`.
- Security: backend-enforced authorization, workspace data isolation, no secrets or card data, webhook signature verification and idempotency where relevant.
- Database: schema changes only through Flyway migrations.
- Test coverage of critical business behavior.

Report findings by severity. Do not claim a check passed unless it was executed.
