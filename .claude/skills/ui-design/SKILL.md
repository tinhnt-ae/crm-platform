---
name: ui-design
description: How this CRM looks and reads - which surface a thing goes on, colour, size, density, avatars, status, wording. Load it before building or restyling any page, table, form, dialog, panel, empty state or label in frontend/, together with implement-ui. For movement use ui-motion; to check finished work use review-ui.
---

# UI design

The product is a dense, quiet work tool: data first, one tinted rail, one white sheet, teal only where it means something. A new screen should look like it was always there. **Match the existing screens; do not design a new direction.**

The rules are in `frontend/src/components/README.md` ("Theming and motion", "App pages and data views"). Read them first. This skill helps you choose, and `recipes.md` has the building steps and the files to copy.

## Which advice wins

1. What the user asks for now
2. The README and `docs/design/DESIGN.md`
3. The code of `organisms/orders/` (the visual reference)
4. This skill
5. General design skills (`ui-ux-pro-max`, `design-taste-frontend`, `taste-copywriting`, `emil:*`), if installed

The general skills shaped this design; what fits is already written here. Use them for a question this skill does not answer, and never let them restart the design:

| Do not take from them                                               | Because                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------- |
| A generated palette, font pair or design system (`--design-system`) | Tokens and Geist are fixed in `globals.css`             |
| Eight sections, hero layouts, a new "direction", illustrations      | Those are for marketing sites                           |
| Card grids, glass, gradients, glow, big rounded tiles, KPI cards    | A list sits on the sheet; totals are one line of text   |
| 44 px for every control                                             | Desktop tables use 32 px; forms and phones get 40-44 px |
| Animation libraries                                                 | See `ui-motion`                                         |

## Choose the surface

| You are adding                         | Put it                                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------------------------- |
| A kind of record                       | Its own section: a list page (`recipes.md`, "New section")                                |
| The detail of a record                 | `DialogContent placement="side"` over the list; editing stays in that panel               |
| A form that creates                    | Centred `Dialog`. Never a form above a list                                               |
| Editing a record without a detail view | The same centred dialog as creating (Customers, Leads, Contacts)                          |
| A setting or a rare action             | A section in Settings, not a button above the data                                        |
| Confirming an archive or a removal     | In place: the button is replaced by Archive / Cancel, or asks once more in the footer     |
| A result or an error                   | Next to its cause: field message, form footer, or `RecordListNotice`. There are no toasts |
| A key figure                           | `RecordListTotals`: one line under the title                                              |
| A page outside a workspace             | Tinted page with one `Card`                                                               |

If none of these fits, say so and ask before inventing a surface.

## Colour

Ask what the colour says. If the answer is "it looks nicer", use neutral.

| Meaning                                   | Use                                            |
| ----------------------------------------- | ---------------------------------------------- |
| The one main action, the selection, focus | `primary`, `accent` (selected row), `ring`     |
| Done, won, good                           | `success`                                      |
| Waits for someone, high priority          | `warning`                                      |
| Error, overdue, urgent, destructive       | `destructive` (`tone="danger"` on `Badge`)     |
| Secondary text, icons, headers            | `muted-foreground`                             |
| A band, a hover, a quiet block            | `muted` (`bg-muted/60` for a group heading)    |
| A person                                  | `Avatar` picks it from the name. Never by hand |

- One filled (`default`) button per screen or dialog. The rest are `outline`, or `ghost` for icons in a row.
- Status is `Badge` with `appearance="dot"`, or `"ring"` for "not started". Keep the mapping in `<module>-tones.ts` as `Record<Status, ...>`, so a new status fails the type check until it has a colour. `soft` pills are for roles and priorities.
- Borders separate; only floating things have a shadow.
- Every token has a dark value. The app has no theme switch yet, but both must work: a new token needs both values and 4.5:1 text contrast in both.

## Size and type

| Element                            | Class                                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| Page title (`h2`)                  | `text-xl font-semibold tracking-tight` (`RecordListHeader`)    |
| Section in Settings (`h3`)         | `text-base font-semibold`                                      |
| Main figure of a panel             | `text-3xl leading-9 font-semibold tracking-tight tabular-nums` |
| Table, panel and body text         | `text-sm`; column headings and second lines `text-[13px]`      |
| Text in a form control             | `text-base` (16 px; a phone zooms into anything smaller)       |
| Toolbar, row and table button      | default size: 32 px, 40 px on phones                           |
| Panel footer button                | `size="md"`: 36 px, 44 px on phones                            |
| Form and auth button, form control | `size="lg"`, `h-11`: 44 px                                     |
| Search box and filter              | `FILTER` from `record-list`, plus a width from `md`            |

- Two weights do the work: `font-medium` for a row's title and money, `font-semibold` for headings and figures. Headings are sentence case. No uppercase labels, no monospace labels.
- Money, counts and dates that line up: `tabular-nums`, money right-aligned and last.
- Gutters come from `--gutter`: 16 px on phones, 24 px from `md`. A full-width row is `-mx-(--gutter) px-(--gutter)`.

## People first, fewer words

- A row starts with who it is about: `PersonCell`, or `PersonName` when the avatar is secondary. An assignee is `Assignee`, an avatar only.
- One icon per section, the one in the rail (`workspace-nav.tsx`), reused in its empty state. Lucide only, 16 px in controls.
- Before writing a sentence, check whether the title, the button or the avatar already says it. If so, leave it out.

| Text            | Write                                                                                                              | Not                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Create button   | "Add customer", "New order" (verb or New + object)                                                                 | "Submit", "Create new customer record"       |
| Dialog title    | "Add a customer", "Edit Ana Pereira"                                                                               | A title plus a sentence that repeats it      |
| Save            | "Save changes"                                                                                                     | "OK", "Update"                               |
| Required field  | `required` on the field                                                                                            | "(optional)" on the others                   |
| Empty list      | "No orders yet" / "Create one when a customer buys."                                                               | "It looks like you don't have any orders..." |
| Nothing matches | "No matching orders" / "Try a different filter."                                                                   | The empty state of a new list                |
| Refusal         | What happened and the way out: "This workspace has reached its customer limit. Archive a customer to free a slot." | "Error 409", "Something went wrong"          |
| Missing value   | `-` in a table, the row left out in a panel                                                                        | "N/A", "null", "Not provided"                |

- Always keep a sentence someone needs before acting: a key shown once, access lost, what cannot be undone.
- English, plain words, no exclamation marks. "1 item" and "2 items" are different strings.
- Never invent numbers, names of features or promises. Unknown is `-`.

## Decide what gives way

For each value in a row ask: can it be long, missing, or one letter?

- A name truncates only if the full one is a click away; in a panel it wraps with `wrap-anywhere`.
- Money, dates, counts and status never truncate: they get their width first. In a tight place (a card, a column heading) use `Amount`: from a million up it shows `$1.25M`, with the full sum on hover and for screen readers. Tables, totals and details show the full sum.
- **Every** free-text column needs a limit, not only the first: `md:max-w-0 md:min-w-*` on the cell and `truncate` inside. An unlimited company name squeezes the name beside it.
- Fixed things (`Avatar`, icons, buttons, badges) are `shrink-0`; the text beside them is `min-w-0`.

## Before you move on

Say these in one or two lines each, then build:

1. Which surface, and which existing screen it copies.
2. The one main action.
3. Where colour appears, and what each colour means.
4. What each column does on a phone and with the longest value.
