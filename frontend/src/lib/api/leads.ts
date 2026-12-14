import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Lead = components["schemas"]["LeadResponse"];
export type LeadPage = components["schemas"]["LeadPageResponse"];
export type LeadInput = components["schemas"]["LeadRequest"];
export type LeadStatus = Lead["status"];
export type LeadSource = Lead["source"];

export const LEADS_PAGE_SIZE = 20;

/** The statuses a person may set; CONVERTED is only reached by converting the lead. */
export const LEAD_STATUSES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "LOST",
];
export const LEAD_SOURCES: LeadSource[] = [
  "WEBSITE",
  "REFERRAL",
  "TRADE_SHOW",
  "EMAIL_CAMPAIGN",
  "OTHER",
];

const SOURCE_LABELS: Record<LeadSource, string> = {
  WEBSITE: "Website",
  REFERRAL: "Referral",
  TRADE_SHOW: "Trade show",
  EMAIL_CAMPAIGN: "Email campaign",
  OTHER: "Other",
};
const STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  LOST: "Lost",
  CONVERTED: "Converted",
};

export const sourceLabel = (source: LeadSource) => SOURCE_LABELS[source];
export const statusLabel = (status: LeadStatus) => STATUS_LABELS[status];

/** What the list is narrowed to. `owner` is a user id, "unassigned" or "" for anyone. */
export type LeadFilters = {
  status?: LeadStatus;
  source?: LeadSource;
  owner: string;
  search: string;
};

export const UNASSIGNED = "unassigned";

export const listLeads = (
  workspaceId: string,
  filters: LeadFilters,
  page: number,
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/leads", {
        params: {
          path: { workspaceId },
          query: {
            status: filters.status,
            source: filters.source,
            ownerId:
              filters.owner && filters.owner !== UNASSIGNED
                ? filters.owner
                : undefined,
            unassigned: filters.owner === UNASSIGNED ? true : undefined,
            search: filters.search.trim() || undefined,
            page,
            size: LEADS_PAGE_SIZE,
          },
        },
      }),
    "Could not load the leads",
  );

export const createLead = (workspaceId: string, body: LeadInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/leads", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not add the lead",
  );

export const updateLead = (
  workspaceId: string,
  leadId: string,
  body: LeadInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/leads/{leadId}", {
        params: { path: { workspaceId, leadId } },
        body,
      }),
    "Could not save the lead",
  );

/** `customerId` undefined creates a new customer from the lead; otherwise the contact joins that customer. */
export const convertLead = (
  workspaceId: string,
  leadId: string,
  customerId?: string,
) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/leads/{leadId}/convert", {
        params: { path: { workspaceId, leadId } },
        body: { customerId },
      }),
    "Could not convert the lead",
  );

/** Open leads (not lost, not converted) can be converted. */
export const canConvertLead = (lead: Lead) =>
  lead.status !== "LOST" && lead.status !== "CONVERTED";

export const archiveLead = (workspaceId: string, leadId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/leads/{leadId}", {
        params: { path: { workspaceId, leadId } },
      }),
    "Could not archive the lead",
  );

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors `LeadService`
 * (every role but Viewer may write); the backend answers 403 otherwise.
 */
export const canWriteLeads = (role: Role) => role !== "VIEWER";

/** Plain-language message for a failed leads call, by backend error code. */
export function leadErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "owner_not_found")
    return "That owner is no longer a member of this workspace.";
  if (result.code === "lead_already_converted")
    return "This lead has already been converted.";
  if (result.code === "lead_converted")
    return "A converted lead can no longer be changed.";
  if (result.code === "lead_lost")
    return "Reopen this lead before converting it.";
  if (result.code === "customer_archived")
    return "That customer is archived. Choose another one.";
  if (result.code === "customer_limit_reached")
    return "This workspace has reached its customer limit, so a new customer can't be created. Add the lead to an existing customer instead.";
  if (result.code === "not_found" && result.status === 404)
    return "That lead, customer or workspace no longer exists.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404) return "That lead or workspace no longer exists.";
  return result.message;
}
