import { useCallback } from "react";

import type { CustomerSearch } from "@/components/molecules/customer-combobox";
import { searchCustomerChoices } from "@/lib/api/contacts";

/** The search behind a `CustomerCombobox`: active customers, and archived ones too for a filter. */
export function useCustomerSearch(
  workspaceId: string,
  includeArchived = false,
): CustomerSearch {
  return useCallback(
    async (text) => {
      const result = await searchCustomerChoices(
        workspaceId,
        text,
        includeArchived,
      );
      return result.ok ? result.data : null;
    },
    [workspaceId, includeArchived],
  );
}
