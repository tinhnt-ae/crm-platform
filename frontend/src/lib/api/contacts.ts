import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Contact = components["schemas"]["ContactResponse"];
export type ContactPage = components["schemas"]["ContactPageResponse"];
export type ContactInput = components["schemas"]["ContactRequest"];
export type ContactStatus = Contact["status"];

export const CONTACTS_PAGE_SIZE = 20;
/** Largest page the backend allows; used to fill the customer picker and name lookup. */
export const CUSTOMER_CHOICES_MAX = 100;

/** `customerId` undefined lists the contacts of every customer. */
export const listContacts = (
  workspaceId: string,
  status: ContactStatus,
  customerId: string | undefined,
  page: number,
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/contacts", {
        params: {
          path: { workspaceId },
          query: { status, customerId, page, size: CONTACTS_PAGE_SIZE },
        },
      }),
    "Could not load the contacts",
  );

export const createContact = (workspaceId: string, body: ContactInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/contacts", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not add the contact",
  );

export const updateContact = (
  workspaceId: string,
  contactId: string,
  body: ContactInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/contacts/{contactId}", {
        params: { path: { workspaceId, contactId } },
        body,
      }),
    "Could not save the contact",
  );

export const archiveContact = (workspaceId: string, contactId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/contacts/{contactId}", {
        params: { path: { workspaceId, contactId } },
      }),
    "Could not archive the contact",
  );

export type CustomerChoice = { id: string; name: string; archived: boolean };

/**
 * The customers a contact can belong to or be filtered by: active ones first, then archived ones
 * (needed to name contacts that stay on an archived customer). Capped at one page of each.
 */
export async function listCustomerChoices(
  workspaceId: string,
): Promise<ApiResult<CustomerChoice[]>> {
  const load = (status: "ACTIVE" | "ARCHIVED") =>
    call(
      () =>
        api.GET("/api/workspaces/{workspaceId}/customers", {
          params: {
            path: { workspaceId },
            query: { status, page: 0, size: CUSTOMER_CHOICES_MAX },
          },
        }),
      "Could not load the customers",
    );
  const [active, archived] = await Promise.all([
    load("ACTIVE"),
    load("ARCHIVED"),
  ]);
  if (!active.ok) return active;
  if (!archived.ok) return archived;
  return {
    ok: true,
    data: [
      ...active.data.items.map((c) => ({
        id: c.id,
        name: c.name,
        archived: false,
      })),
      ...archived.data.items.map((c) => ({
        id: c.id,
        name: c.name,
        archived: true,
      })),
    ],
  };
}

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors
 * `ContactService` (every role but Viewer may write); the backend answers 403 otherwise.
 */
export const canWriteContacts = (role: Role) => role !== "VIEWER";

/** Plain-language message for a failed contacts call, by backend error code. */
export function contactErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "customer_archived")
    return "That customer is archived. Pick an active customer.";
  if (result.code === "customer_not_found")
    return "That customer no longer exists.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404)
    return "That contact or workspace no longer exists.";
  return result.message;
}
