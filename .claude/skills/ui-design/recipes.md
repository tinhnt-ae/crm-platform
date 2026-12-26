# Recipes

Copy the named file and change it; do not write from memory. Paths are under `frontend/src/`; `organisms/`, `molecules/` and `atoms/` are in `components/`.

## Files to copy

| Need                                       | Copy                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------ |
| Simple list with add, edit, archive        | `organisms/customers/` (five files, the smallest complete module)              |
| List with totals, filters and a side panel | `organisms/orders/`                                                            |
| Conversation in a panel                    | `organisms/tickets/ticket-detail.tsx`, `ticket-thread.tsx`, `ticket-reply.tsx` |
| Rows grouped under bands                   | `organisms/activities/activity-groups.tsx`                                     |
| Board                                      | `organisms/deals/deal-board.tsx`, `kanban-column.tsx`                          |
| Settings section                           | `organisms/workspace/workspace-settings.tsx`, `workspace-api-keys.tsx`         |
| Record form                                | `molecules/deal-form.tsx` (`useFormRequest`, customer and date fields)         |
| Menu that opens from a button              | `organisms/workspace/workspace-menu.tsx`                                       |
| Search in a field                          | `molecules/customer-combobox.tsx`                                              |
| Signed-out form                            | `organisms/auth/login-form.tsx` with `molecules/auth-form.tsx`                 |
| Page with one card                         | `organisms/account/account-panel.tsx`                                          |
| API module                                 | `lib/api/customers.ts` with `call.ts`                                          |
| Test of a page                             | `test/workspace-customers.test.tsx`                                            |

## New section

1. The endpoints are in `lib/api/schema.d.ts`. If not, the backend comes first (`implement-feature`).
2. `lib/api/<module>.ts`: types from `components["schemas"]`, one function per endpoint through `call`, `<MODULE>_PAGE_SIZE`, `canWrite<Module>(role)` (a hint, not a permission), `<module>ErrorMessage(result)` in plain words.
3. `organisms/<module>/`:
   - `use-<module>-list.ts`: state, filters, page, notice, `load(silent)`. Keep the `latest` counter, so an old answer never replaces a new one, and send a 401 to `/login`.
   - `use-<module>-actions.ts` (or `-dialog.ts`): `mode`, `open`, `save`, `archive`. `open` closes the dialog at once; `mode` is cleared in `onOpenChangeComplete`, so the form does not vanish while the dialog leaves.
   - `workspace-<module>.tsx`: only puts the parts together, in the order below.
   - `<module>-table.tsx`, `<module>-dialog.tsx`, `<module>-tones.ts`, and a toolbar file if there are several filters.
4. Connect it: a page at `app/workspaces/[workspaceId]/<slug>/page.tsx`, the `WorkspaceSection` type and its case in `workspace-detail.tsx`, and the entry with its icon in `workspace-nav.tsx` (the group order is fixed in `DESIGN.md`).
5. A test for each state and for a role that cannot write, plus fixtures in `review-ui/scripts/fixtures.mjs`.

## List page

Always in this order; each part is in `molecules/record-list`:

```
loading  -> RecordListSkeleton (title, label, totals if the page has them)
error    -> RecordListError (title, message, onRetry)
ready    -> RecordListHeader      title, one Button with an icon, only if the role may write
            RecordListTotals      when there are key figures
            RecordListToolbar     SegmentedControl variant="underline", then search and filters
            RecordListNotice      a refused action
            the dialog
            RecordListEmpty  or  RecordTable
            RecordListPages       when there are rows
```

- The first load shows the skeleton. Later loads keep the page and its tabs in place (`load(true)`), so nothing jumps.
- Changing a tab or filter goes to the first page, closes what was open and clears the notice (`narrow`).
- Empty has two texts: nothing yet (with the create button) and nothing matching (without it).

## Table row on a phone

Below `md` a row is a grid, not a squeezed table. Decide the phone layout first:

```tsx
<RecordRow className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
  <RecordCell className="md:max-w-0 md:min-w-40">
    <PersonCell person={item.name} detail={item.email}>
      {item.name}
    </PersonCell>
  </RecordCell>
  <RecordCell className="max-md:hidden md:max-w-0 md:min-w-32">
    <span className="block truncate">{item.company || "-"}</span>
  </RecordCell>
  <RecordCell className="text-right font-medium tabular-nums max-md:col-start-2 max-md:row-start-1">
    {formatMoney(item.total)}
  </RecordCell>
</RecordRow>
```

- Two or three lines, no sideways scroll. The name is top left, the most important value top right.
- Hide the least useful columns first: `max-xl:hidden`, then `max-lg:hidden`. What a phone hides must be in the panel or the edit form.
- A row that opens something has `cursor-pointer` and `onClick`, **and** a real `<button>` in its first cell for the keyboard. Its open state is `selected`.
- Icon buttons in a row: `variant="ghost" size="icon"` with `aria-label={`Edit ${item.name}`}`, never only on hover.

## Side panel

`DialogContent placement="side"`, content in a `flex flex-1 flex-col gap-5 text-sm` column: main figure and status, contents, then a `dl` with `grid-cols-[8.5rem_minmax(0,1fr)]`. The actions stay in reach at the bottom:

```tsx
<div className="sticky -bottom-5 -mx-5 mt-auto -mb-5 flex flex-wrap gap-2 border-t bg-card px-5 py-3">
  <Button size="md" className="flex-1" loading={saving} onClick={onSave}>
    Mark as paid
  </Button>
  <Button variant="outline" size="md" onClick={onEdit}>
    Edit order
  </Button>
</div>
```

## Form

- A `<form noValidate aria-label=...>` in a `flex flex-col gap-3` column; pairs of short fields in `grid gap-3 sm:grid-cols-2`.
- Fields: `FormField`, `SelectField`, `TextAreaField`, `DateField`, `CustomerField`. They reserve room for their message, so an error moves nothing; the last field may be `flush`.
- `useFormRequest` runs the request; `FormFooter` shows the refusal, the submit button with `loading`, Cancel, and Archive with its second question.
- Check on blur and on submit; once an error shows, check again on every change. On submit, focus the first field with `aria-invalid="true"`.
- A refused save keeps what was typed. Close the dialog only on success.

## States

- **Loading**: skeletons with the size of the content, `role="status"` with an `aria-label`, `animate-appear-late`. Never the word "Loading...".
- **Empty**: `RecordListEmpty` with the icon of the section.
- **Error**: what happened and Retry (`variant="outline"`), with the page title still there.
- **Busy**: `loading` on the pressed button only. Everything else stays usable, unless it would conflict.
- **No permission**: the control is absent. The backend decides anyway, so a refused action shows its message.
