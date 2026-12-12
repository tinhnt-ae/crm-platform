---
name: generate-tests
description: Identify missing tests for a change and implement them. Use when adding or reviewing test coverage.
---

# Generate Tests

1. Identify the critical business behavior and edge cases touched by the change.
2. Inspect existing tests and follow their conventions (JUnit 5, Testcontainers for backend).
3. Cover workspace isolation and role-based authorization where the change touches workspace data.
4. Implement the tests, run them, and report actual results.
