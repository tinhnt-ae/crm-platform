import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { Customer } from "./customers";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Contact = components["schemas"]["ContactResponse"];
export type ContactPage = components["schemas"]["ContactPageResponse"];
export type ContactInput = components["schemas"]["ContactRequest"];
export type ContactStatus = Contact["status"];

export const CONTACTS_PAGE_SIZE = 20;
/** Largest page the backend allows; used to look up customer names. */
export const CUSTOMER_CHOICES_MAX = 100;
/** How many customers of each status a search shows. */
const CUSTOMER_MATCHES = 20;
/** Longest search the backend accepts. */
const CUSTOMER_SEARCH_MAX = 100;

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

export type CustomerChoice = {
  id: string;
  name: string;
  archived: boolean;
  /** Tells customers with the same name apart. */
  detail?: string;
};

/** The first customers that match a search, and whether there are more than these. */
export type CustomerMatches = { choices: CustomerChoice[]; more: boolean };

const loadCustomers = (
  workspaceId: string,
  query: { status: "ACTIVE" | "ARCHIVED"; size: number; q?: string },
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/customers", {
        params: { path: { workspaceId }, query: { page: 0, ...query } },
      }),
    "Could not load the customers",
  );

/**
 * One page of active and one of archived customers, to name the contacts on screen. A workspace may
 * have more: look the missing ones up with `getCustomerChoice`, and pick one with `searchCustomerChoices`.
 */
export async function listCustomerChoices(
  workspaceId: string,
): Promise<ApiResult<CustomerChoice[]>> {
  const size = CUSTOMER_CHOICES_MAX;
  const [active, archived] = await Promise.all([
    loadCustomers(workspaceId, { status: "ACTIVE", size }),
    loadCustomers(workspaceId, { status: "ARCHIVED", size }),
  ]);
  if (!active.ok) return active;
  if (!archived.ok) return archived;
  return {
    ok: true,
    data: [...active.data.items, ...archived.data.items].map(toChoice),
  };
}

/** Customers whose name, email, phone or company contains `text`; active ones first. */
export async function searchCustomerChoices(
  workspaceId: string,
  text: string,
  includeArchived = false,
): Promise<ApiResult<CustomerMatches>> {
  const q = text.trim().slice(0, CUSTOMER_SEARCH_MAX) || undefined;
  const statuses = includeArchived
    ? (["ACTIVE", "ARCHIVED"] as const)
    : (["ACTIVE"] as const);
  const results = await Promise.all(
    statuses.map((status) =>
      loadCustomers(workspaceId, { status, size: CUSTOMER_MATCHES, q }),
    ),
  );
  const matches: CustomerMatches = { choices: [], more: false };
  for (const result of results) {
    if (!result.ok) return result;
    matches.choices.push(...result.data.items.map(toChoice));
    matches.more ||= result.data.total > result.data.items.length;
  }
  return { ok: true, data: matches };
}

/** One customer by id, archived or not. */
export async function getCustomerChoice(
  workspaceId: string,
  customerId: string,
): Promise<ApiResult<CustomerChoice>> {
  const result = await call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/customers/{customerId}", {
        params: { path: { workspaceId, customerId } },
      }),
    "Could not load the customer",
  );
  return result.ok ? { ok: true, data: toChoice(result.data) } : result;
}

const toChoice = (c: Customer): CustomerChoice => ({
  id: c.id,
  name: c.name,
  archived: c.status === "ARCHIVED",
  detail: c.email || c.phone || c.company || undefined,
});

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
