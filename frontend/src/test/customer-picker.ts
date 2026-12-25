import { fireEvent, screen, within } from "@testing-library/react";

import type { CustomerChoice } from "@/lib/api/contacts";

/** Answers `searchCustomerChoices` from a list, as the backend does. */
export const searchIn =
  (choices: CustomerChoice[], more = false) =>
  async (_workspaceId: string, text: string, includeArchived = false) => ({
    ok: true as const,
    data: {
      more,
      choices: choices.filter(
        (c) =>
          (includeArchived || !c.archived) &&
          c.name.toLowerCase().includes(text.toLowerCase()),
      ),
    },
  });

/** Types in a customer field. The list opens only for real typing, which has an `inputType`. */
export const typeCustomer = (input: HTMLElement, value: string) =>
  fireEvent.input(input, { target: { value }, inputType: "insertText" });

/** Types a name in a customer field and clicks the match. */
export async function pickCustomer(
  scope: HTMLElement,
  label: string,
  name: string,
) {
  typeCustomer(within(scope).getByLabelText(label), name);
  fireEvent.click(await screen.findByRole("option", { name }));
}
