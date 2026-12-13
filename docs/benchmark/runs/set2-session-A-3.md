- CustomerRepository.kt:30 [high] The `search` JPQL has no parentheses around the OR. It reads `(workspace AND status AND name LIKE) OR email LIKE`, so any customer in any workspace or status whose email matches `q` is returned. This leaks data across workspaces, and the total count is inflated. Fix: `and (lower(c.name) like :pattern or lower(c.email) like :pattern)`.
- CustomerService.kt:84 [high] `archive` now requires `Role.ADMIN` instead of `Role.SALES`. This is unrelated to search, and Sales and Support users now get 403. The OpenAPI text still says "Owner, Admin, Sales or Support". Revert it.
- JpaCustomerStore.kt:95 [medium] `Sort.by("name", "id")` became `Sort.by("name")`, so the id tiebreak is gone. The `CustomerStore` doc still says "then id", and customers with equal names can repeat or vanish across pages, in the plain list as well as in search.
- CustomerController.kt:117 [medium] The raw `q` (a customer's name or email, so PII) is logged at INFO along with the actor and workspace ids. Control characters in `q` also allow log forging. The log line was not requested, so remove it.
- CustomerApiTests.kt:112 [medium] The search test only covers positive matches in one workspace with active customers, so it passes despite the OR bug. There are no tests for workspace isolation, status scoping, blank `q`, a non-matching term or wildcard characters.
- JpaCustomerStore.kt:100 [low] `%`, `_` and `\` in `q` are not escaped, and the query has no ESCAPE clause, so `q=%` matches everything. `lowercase()` also uses the default locale; use `Locale.ROOT`.
- CustomerController.kt:114 [low] The new `q` parameter is not documented in the `@Operation` or with `@Parameter`. This breaks the OpenAPI rule: substring match on name or email, blank means no filter.

Notes:
- **Not run:** I read the code and did not run tests, as instructed.
- **Skill step skipped:** The pre-review verifier returned `failed`. Step 5 says to fix blocking findings and re-run it before code review. I could not fix them (no edits allowed), so I ran code review anyway to merge both sets of findings.
- **Merged findings:** The code reviewer confirmed all six verifier findings and added the locale and OpenAPI points.
