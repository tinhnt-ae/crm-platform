# Agent evaluation: first full `implement-feature` run

Evidence: one real feature, workspace management (backend + frontend), run on 2026-12-13 with the three project subagents. One run is a sample of one: it shows how the agents behave, not how often they catch defects. A second run with a different feature is needed before treating the verdicts as settled.

## What ran

| Stage                        | Agent                  | Model  | Result                                                       |
| ---------------------------- | ---------------------- | ------ | ------------------------------------------------------------ |
| Requirement analysis, pass 1 | `requirements-analyst` | haiku  | `clarification_required` (one blocking question, 5 in total) |
| Requirement analysis, pass 2 | `requirements-analyst` | haiku  | `ready`: 18 criteria, 16 scenarios, no open questions        |
| Pre-review verification      | `pre-review-verifier`  | sonnet | `passed`, 0 findings                                         |
| Code review (workflow mode)  | `code-reviewer`        | sonnet | `approved`, 1 low finding                                    |

The user answered the blocking question and approved the Task Definition and the backend gate. The main agent implemented everything.

## Cost (from `./scripts/usage-report.sh` data, all requests)

| Run                      | Requests | Output tokens |  All tokens | Seconds | Shown by the Agent result |
| ------------------------ | -------: | ------------: | ----------: | ------: | ------------------------: |
| analyst pass 1           |        2 |         9,877 |      37,724 |      41 |                    27,602 |
| analyst pass 2           |        3 |         9,642 |      59,757 |      38 |                    30,011 |
| pre-review-verifier      |        6 |         4,728 |     169,383 |      30 |                    44,697 |
| code-reviewer            |        3 |         1,402 |      63,312 |      10 |                    26,884 |
| **Subagents total**      |       14 |    **25,649** | **330,176** |         |                           |
| main agent (same window) |       83 |        97,066 |  19,424,086 |         |                           |

"All tokens" adds input, output, cache read and cache creation, so it is dominated by re-read context. Subagents were about 1.7% of the main agent's total and about 21% of the output tokens in the window. The number the Agent result shows is the size of the last request only; it understated the real work by 1.4x to 3.8x. The report template and skill now say to use the tracker. The main agent's window also includes the permission work after the review, so its figure is an upper bound for the feature itself.

## What each agent contributed

**requirements-analyst (haiku): keep.**

- Pass 1 correctly refused `ready` while "which roles may rename" was open, which is the contract working as designed. That question, plus name rules, concurrency and the empty state, went to the user in one round instead of being guessed.
- It caught requirements the main agent would have had to rediscover: a malformed UUID needs its own 400 handler in the project error shape (Spring's default body would have differed), how to induce the mid-create failure without shipping fault code, no role in the token so a role change applies on the next request, and user-switch leakage in the frontend.
- It marked unverified file paths as unverified and invented none.
- Weaker: it over-produced (18 criteria and 16 scenarios, for a four-endpoint feature). One scenario (TC-10, a membership removed mid-request) could not happen given a single-query check and was dropped by the main agent. It did not foresee the OpenAPI typing problem or the stale switcher label.
- Haiku was adequate here: structured output, no hallucinated paths. The second pass needed the first pass's content restated in the prompt, so the two passes together cost about 2.6x a single pass (97,481 against 37,724 all tokens).

**pre-review-verifier (sonnet): keep, with a tightened rule.**

- It was the only stage that mapped every criterion and scenario to a named test and read what the tests assert. It was honest about weak evidence: TC-11 does not force the two requests to overlap, TC-16 uses a mock that returns different data per call, no in-flight pending assertion exists.
- It found no defect, so in this run its value was assurance and test-quality notes, not bug-finding.
- Contract slip: it marked criteria `passed` while its own evidence said part was unread (AC-09 relied on `RoleTests` it had not read, AC-13 on springdoc output it did not inspect). The prompt now requires `not_verified` for any part it did not check itself.
- It cost the most of the three (169K all tokens, 6 requests, 14 tool calls) and still took 30 s.

**code-reviewer (sonnet, workflow mode): change.**

- First real run of workflow mode. Output matched the schema and the one finding (rename check and update are separate transactions) is accurate and correctly judged low and currently unreachable.
- It finished in 10 s with 2 tool calls and said it had not read the frontend components, the tests or the ADR, yet returned `approved`. For a final gate that is too shallow. The prompt now requires reading every changed non-generated file, a `coverage` field, and `changes_requested` with an "incomplete review" finding when logic files are unread.
- Overlap with the verifier on backend reading is large. Merging the two into one stage is worth testing on the next feature; one run is not enough to justify it.

## Where defects were actually found

| Defect                                                                             | Found by                                               |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------ |
| OpenAPI responses wrong (no `200` on get/rename, errors typed as the success body) | regenerating the client and inspecting it (main agent) |
| Next 16 build fails on an awaited `params`                                         | `pnpm build`                                           |
| Switcher label stale after a rename                                                | headless-browser run against the real backend          |
| Read-only hook let subagents `cat .env`                                            | permission test of the hook                            |
| Test that exercised only a mock                                                    | `pnpm typecheck`                                       |
| detekt line length (10 places)                                                     | detekt                                                 |
| Future transaction boundary in rename                                              | code-reviewer (low, not reachable yet)                 |

Zero real defects were found by the verifier or reviewer in this run. Deterministic tools and the end-to-end run found everything that mattered, which is why the skill runs them first. That is a reason to keep the subagents cheap and bounded, not to drop them on one sample.

## Workflow findings

- **The Skill tool served a stale `implement-feature`.** The loaded text was the old seven-step skeleton although `.claude/skills/implement-feature/SKILL.md` on disk had the staged workflow. The staged file was followed by hand, so this run tested the written workflow, not harness enforcement. Orchestration is prompt-driven; nothing forces the gates. After editing a skill, check the loaded text, not only the file. Cause not determined.
- **Two read-only-hook gaps found and one fixed:** the hook allowed `cat`/`grep` on `.env`, keys and `secrets/`, which sidestepped the `Read` deny. It now blocks those paths (best effort; a glob such as `.e*` is not caught).
- **Auto-mode friction:** two Bash calls returned "no verdict" and needed a reissue; one call was blocked because it grepped an `.env.*` file. None changed an outcome.

## Verdicts

| Agent                | Verdict                 | Change applied                                                                     |
| -------------------- | ----------------------- | ---------------------------------------------------------------------------------- |
| requirements-analyst | keep (haiku, read-only) | none                                                                               |
| pre-review-verifier  | keep                    | `not_verified` required for any unchecked part                                     |
| code-reviewer        | change                  | coverage rule and `coverage` field; consider merging with the verifier after run 2 |

## Open questions for run 2

1. Does the reviewer now read everything, and what does that cost?
2. Does merging verifier and reviewer lose any finding?
3. Would a no-subagent run (main agent only) have missed anything the analyst's first pass caught?
