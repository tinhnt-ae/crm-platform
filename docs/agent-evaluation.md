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

## Open questions after run 1 (answered in the run 2 section)

1. Does the reviewer now read everything, and what does that cost?
2. Does merging verifier and reviewer lose any finding?
3. Would a no-subagent run (main agent only) have missed anything the analyst's first pass caught?

# Run 2: workspace membership and roles

Same day, second feature: add an existing user by email, change roles under an Owner/Admin policy, leave or remove, a last-Owner rule that holds under concurrent requests, and a members UI plus the logo fix. Backend and frontend, two user gates. Two runs are still a small sample.

## What ran

| Stage                | Agent                  | Model  | Result                                                                                              |
| -------------------- | ---------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| Analysis             | `requirements-analyst` | haiku  | one pass, `clarification_required` (1 blocking question: disabled users); 18 criteria, 19 scenarios |
| Pre-review, round 1  | `pre-review-verifier`  | sonnet | `failed`: 2 medium findings; frontend and concurrency tests unread (`not_verified`)                 |
| Pre-review, round 2  | `pre-review-verifier`  | sonnet | all `not_verified` items now read and passed; 1 low note accepted                                   |
| Code review, round 1 | `code-reviewer`        | sonnet | `changes_requested`: "incomplete review" (read about 10 of 40 files)                                |
| Code review, round 2 | `code-reviewer`        | sonnet | `approved`, 2 low findings (1 valid, 1 wrong)                                                       |

Deviation from the skill: after the user answered the blocking question I folded the one-line answer into the Task Definition myself instead of running the analyst a second time (run 1's second pass cost 59,757 tokens for the same kind of edit). I also fixed one analyst scenario by hand (see below).

## Cost (usage tracker, all requests)

| Run                                             | Requests | Output tokens |    All tokens |
| ----------------------------------------------- | -------: | ------------: | ------------: |
| analyst (1 pass)                                |        2 |        14,278 |        43,221 |
| verifier round 1                                |        4 |         4,575 |       111,371 |
| verifier round 2                                |        7 |         5,372 |       254,974 |
| reviewer round 1                                |        4 |         2,822 |       109,382 |
| reviewer round 2                                |       11 |         5,920 |       531,225 |
| **Subagents total**                             |   **28** |    **32,967** | **1,050,173** |
| main agent, same window (when this was updated) |      111 |       150,433 |    27,891,330 |

Subagents are about 3.8% of the main agent's total tokens and about 18% of the output tokens in the window. Run 1 was 330,176 against 19.4M (1.7%). Subagent cost tripled because the verifier and reviewer each needed a second round. The reviewer's second round is the most expensive single run in either feature: 531,225 tokens, 11 requests, 19 tool calls, 4.9x its first round, because it read about 25 files and every request re-reads the growing context. The Agent result showed 69,544 for that run (last request only), a 7.6x understatement. The main window includes planning and the browser run, so its figure is an upper bound.

## Answers to the open questions

1. **Does the reviewer now read everything, and what does it cost?** Not on the first pass. It read about 10 of 40 files in 4 tool calls and, under the new coverage rule, returned `changes_requested` instead of approving, which is the rule doing its job: an unread file is now a visible failure, not a silent approval. A second pass over the unread files (19 tool calls) produced the approval. Cost: one extra pass per large change, and full coverage was the expensive part (531,225 tokens in round 2 against 109,382 in round 1). The verifier did the same on round 1 (4 tool calls, backend only), so under-reading on the first pass looks like a pattern for both Sonnet agents. Applied: both prompts now say to read in parallel batches and not stop after the backend, and the skill says to re-run the reviewer once on `coverage.not_read` only.
2. **Is the verifier redundant with the reviewer?** Not in this run. The verifier found the one real defect either agent found (an unknown role string was rejected before the authorization check, so a Viewer got 400 instead of 403) and a test gap. The reviewer found no defect in code: its two lows were a stale ADR sentence (valid) and "organisms import organisms" (wrong: `components/README.md` allows composing within a layer). Run 1 had the opposite split (reviewer found the transaction-boundary issue, verifier nothing). With one find each across two runs, merging is not justified; keep both.
3. **Would a run without the analyst have missed anything?** Yes, one item: the disabled-user behavior (a public error contract the user then decided). The analyst also tightened several orderings (role check before user lookup, 403 before 404 for non-managers). It got one scenario wrong: it said two Owners demoting each other at once gives 409 for the loser; the loser is already demoted and gets 403. I corrected that before approval and the tests assert the right behavior. Haiku was adequate again, with one logic error on a concurrency edge.

## Where defects were found

| Defect                                                          | Found by                                             |
| --------------------------------------------------------------- | ---------------------------------------------------- |
| Unknown role rejected before authorization (400 instead of 403) | `pre-review-verifier` (round 1)                      |
| Rename-race test passed without the lock                        | main agent mutation check, confirmed by the verifier |
| Duplicate 404 in the OpenAPI document (one description lost)    | main agent reading the live OpenAPI                  |
| My first fix (a Jackson property) broke context startup         | the full backend gate                                |
| detekt: function count and line length                          | detekt                                               |
| Brand title wrapped on a 390 px header                          | screenshot review                                    |
| Stale ADR sentence after a test was replaced                    | `code-reviewer`                                      |
| Test script bug (escaped regex)                                 | my own browser run, not the app                      |

Real defects reached the verifier only through reading code and tests against the criteria. The browser run found one layout issue and no logic defect this time.

## Workflow findings

- **The Skill tool still shows the stale `implement-feature` text** in the session context, so the written workflow was followed from the file again. I did not re-test whether a fresh session loads the right text. Orchestration is prompt-driven; nothing enforces the gates.
- **The new rules turned under-reading into visible failures** (`not_verified`, "incomplete review") but each cost a second round. They did not produce a false approval.
- **Mutation checks are worth their cost.** Three of them changed what the evidence meant (the racy test, a broken restart that made every test fail, and the frontend redirect).
- **Permissions:** the project deny rules held for subagents in run 1. Auto-mode "no verdict" prompts recurred on hook-rewritten Bash calls and were reissued; none changed an outcome.
- **Not verified:** dark mode (the app has no toggle), Firefox/Safari, and the generated client against a deployed backend.

## Verdicts after run 2

| Agent                | Verdict      | Change applied                                                                  |
| -------------------- | ------------ | ------------------------------------------------------------------------------- |
| requirements-analyst | keep (haiku) | none; fold one-line clarification answers in by hand                            |
| pre-review-verifier  | keep         | read all files for each criterion in parallel batches                           |
| code-reviewer        | keep         | parallel reads; one re-run on `coverage.not_read` is expected for large changes |

## Open questions for run 3

1. Does the parallel-read instruction make round 1 complete, so the second round disappears?
2. Is a single combined verifier-and-reviewer pass worth testing on a small feature?
3. Do the model sizes matter: would haiku do the verifier's mapping work?

# Run 3 (dry run): leaner review flow

Not a new feature: the new flow (one bundle per stage, risk-gated reviewer, one re-check round, reviewer not required to read tests) was run once on the finished membership branch and compared with run 2's reviews of the same code. One sample, same code, so the comparison is fair but small.

| Stage    | Run 2, rounds       | Run 2 weighted | Dry run, requests | Dry run weighted | Raw tokens (run 2 → dry run) |
| -------- | ------------------- | -------------: | ----------------: | ---------------: | ---------------------------: |
| Verifier | 2 (4 + 7 requests)  |        179,550 |                 8 |          180,263 |            366,345 → 534,356 |
| Reviewer | 2 (4 + 11 requests) |        215,705 |                 5 |           86,308 |            640,607 → 162,404 |
| **Both** |                     |    **395,255** |            **13** |      **266,571** |      **1,006,952 → 696,760** |

Weighted = input x1 + output x5 + cache read x0.1 + cache creation x1.25, a relative estimate, not a bill.

- **The reviewer got much cheaper (-60% weighted, 5 requests against 15).** It read all 26 production files with one `cat` of the bundle and still approved with the same verdict and no new finding. The saving comes from fewer requests and from not re-reading tests the verifier had already read.
- **The verifier did not get cheaper.** It passed in one round instead of two, but its two bundles (about 32K tokens) are re-read on every request, so the weighted cost matches the old two rounds combined. It also used 12 tool calls against a budget of 8 and did not return the new `files_read` field, which suggests it ran on the old prompt: edited agent files may not reload inside a running session. Not confirmed.
- **Net: about 32% less weighted cost (31% raw)** for the two stages, one round each. Detection is unchanged in this sample, but a sample of one on code that already passed review cannot show that a defect would still be caught.
- **What would cut the verifier further:** fewer requests (it should need 3-4 with the bundles), or giving it only the test bundle and the criteria-to-test map and having it read production source through the diff. Untested.
- **Open:** does a fresh session load the new verifier prompt and honor the 8-call budget; does the risk-based skip ever hide a defect (needs several features, not one run).
