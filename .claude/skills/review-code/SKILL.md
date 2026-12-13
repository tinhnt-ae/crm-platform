---
name: review-code
description: Review changes against the project's engineering standards and security boundaries. Use before considering work complete.
---

# Review Code

Delegate to the `code-reviewer` agent; its checklist (acceptance criteria, architecture rules, authorization and workspace isolation, Flyway-only schema changes, test coverage, secrets) is the single source of truth, so do not restate it here.

Pass it the diff command (`git diff <base> -- <files>`) and the acceptance criteria if there are any. Report its findings by severity, and do not claim a check passed unless it was executed.
