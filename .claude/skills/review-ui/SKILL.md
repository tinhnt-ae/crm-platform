---
name: review-ui
description: Check finished UI work in this CRM - a style check, pictures of every state with normal and worst-case data at desktop and phone width, contrast and overflow measurements, keyboard and motion checks. Use it after building or changing any screen in frontend/ and before saying it is done, or when asked to review, stress-test or find UI problems in a screen.
---

# Review UI

Looking right with nice data on a wide screen proves little. This skill finds what breaks with real people's data, on a phone, in the states nobody opens. It covers the look and the behaviour; `review-code` covers the code.

Fix what your own change caused. Problems that were there before go in the report; do not fix them unasked.

Both scripts need Node 22: run `source ~/.nvm/nvm.sh && nvm use 22` first.

## 1. Style check

From the repository root, on the files you touched (without arguments: all):

```bash
node .claude/skills/review-ui/scripts/check-style.mjs frontend/src/components/organisms/orders
```

It finds raw colours, gradients, wrong curves, scales that jump instead of animating, layout animation, `100vh`, "Loading..." text, emoji, imports that point upward and files that grew too long. A line that is right anyway gets `style-ok: <reason>` in a comment; do not weaken a rule to pass.

## 2. Pictures and measurements

Needs Chrome and the frontend. Use the dev server if one answers on port 3000. If not, start one, and stop only what you started.

```bash
node .claude/skills/review-ui/scripts/shoot.mjs --out <scratch folder> --section orders --dark
node .claude/skills/review-ui/scripts/shoot.mjs --out <scratch folder> --section orders --states ready,worst --click "New order"
node .claude/skills/review-ui/scripts/shoot.mjs --out <scratch folder> --section orders --states ready --role VIEWER
node .claude/skills/review-ui/scripts/shoot.mjs --out <scratch folder> --path /login
```

- No backend is needed and no data is touched: `scripts/fixtures.mjs` answers every request, and writes are refused.
- States: `ready`, `worst` (long and one-letter names, long email, missing fields, Vietnamese, Arabic, emoji, large sums), `empty`, `error`, `loading`. Widths: 1440, 800 (a narrow window, where tables get tight) and 390.
- Below each file it prints what it measured: sideways scroll, contrast under 4.5:1, controls without a name or off screen, squeezed avatars, `undefined` in the text, errors in the page. It sees only the visible page; a closed menu is not measured, so open it with `--click`.
- A new endpoint needs a fixture, with the shape in `schema.d.ts` and a worst case.

**Open every picture and look at it.** "Nothing wrong" only means nothing measurable. Look for:

| You see                                                 | Usually                                 | Fix                                                        |
| ------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------- |
| A name cut to a few letters beside an empty wide column | Another column has no limit             | `md:max-w-0 md:min-w-*` on that cell and `truncate` inside |
| Text out of its box                                     | A flex or grid child that cannot shrink | `min-w-0`; `wrap-anywhere` for emails, links and ids       |
| A button pushed out of the row                          | The middle takes everything             | `min-w-0` in the middle, `shrink-0` on the button          |
| An oval avatar                                          | It shrinks                              | `shrink-0`                                                 |
| A badge on two lines                                    | It may wrap                             | `whitespace-nowrap`, and decide what gives way             |
| "1 items", an orphaned "·" or an empty line             | The one-item or missing-value case      | Two strings; leave the part out                            |
| A value nobody entered shown as `$0`                    | Missing treated as zero                 | `-`                                                        |
| Digits that jump                                        | Proportional figures                    | `tabular-nums`                                             |
| Skeleton and content of different heights               | The skeleton was guessed                | Give it the size of the rows                               |
| Two filled buttons, or teal that says nothing           | Decoration                              | `outline` or neutral                                       |

Compare with the Orders screen at the same width and state: same header height, same gutters, same density. Any difference is a decision you can explain or a mistake.

## 3. Use it

Pictures do not show these. Try them in the browser with the running app; use test data only, never the user's own workspace.

- **Keyboard only**: Tab reaches everything in reading order, the focus ring is visible, Enter opens a row, Escape closes the top layer only, and focus returns to what opened it.
- **Form**: submit it empty; the first wrong field gets focus and nothing moves. Make the save fail; what was typed is still there. Press submit twice; one request.
- **Slow network**: throttle to Slow 4G. Nothing jumps when data arrives, and an old answer never replaces a newer one.
- **Phone**: controls are at least 40 px, text in fields is 16 px, the panel fills the screen.
- **Motion**: section 7 of `ui-motion`.
- **Vietnamese typing** (Telex) in anything that reacts while typing: use `onInput`, because letters are composed.

An emulated phone hides sticky hover, the on-screen keyboard and the moving address bar. Without a real one, write "not tried on a real phone".

## 4. The checks of the project

In `frontend/`: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, `pnpm build`. Run the ones that do not depend on each other together. `pnpm build` writes to the same `.next` as the dev server; check that the dev server still answers afterwards.

## 5. Report

Worst first, one line per problem: where (`file:line`), with what data or width, what happens, the fix. Three levels: **Broken** (unreadable, unreachable or wrong), **Ugly** (readable but visibly off), **Fragile** (one realistic step from breaking).

Then say what you checked and how (measured, looked at, tried, or only read in the code), and what you did not check. Never report a check you did not run.
