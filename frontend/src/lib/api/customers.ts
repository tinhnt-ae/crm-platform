import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Customer = components["schemas"]["CustomerResponse"];
export type CustomerPage = components["schemas"]["CustomerPageResponse"];
export type CustomerInput = components["schemas"]["CustomerRequest"];
export type CustomerStatus = Customer["status"];

export const CUSTOMERS_PAGE_SIZE = 20;

export const listCustomers = (
  workspaceId: string,
  status: CustomerStatus,
  page: number,
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/customers", {
        params: {
          path: { workspaceId },
          query: { status, page, size: CUSTOMERS_PAGE_SIZE },
        },
      }),
    "Could not load the customers",
  );

export const createCustomer = (workspaceId: string, body: CustomerInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/customers", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not add the customer",
  );

export const updateCustomer = (
  workspaceId: string,
  customerId: string,
  body: CustomerInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/customers/{customerId}", {
        params: { path: { workspaceId, customerId } },
        body,
      }),
    "Could not save the customer",
  );

export const archiveCustomer = (workspaceId: string, customerId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/customers/{customerId}", {
        params: { path: { workspaceId, customerId } },
      }),
    "Could not archive the customer",
  );

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors
 * `CustomerService` (every role but Viewer may write); the backend answers 403 otherwise.
 */
export const canWriteCustomers = (role: Role) => role !== "VIEWER";

/** Plain-language message for a failed customers call, by backend error code. */
export function customerErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "customer_limit_reached")
    return "This workspace has reached its customer limit. Archive a customer to free a slot.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404)
    return "That customer or workspace no longer exists.";
  return result.message;
}
