import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  archiveContact,
  canWriteContacts,
  contactErrorMessage,
  createContact,
  listContacts,
  getCustomerChoice,
  listCustomerChoices,
  searchCustomerChoices,
  updateContact,
} from "@/lib/api/contacts";

beforeEach(() => vi.clearAllMocks());

describe("contacts api module", () => {
  it("sends the workspace id, status, customer filter and paging the backend expects", async () => {
    client.GET.mockResolvedValue({ data: {}, response: { status: 200 } });
    await listContacts("w1", "ARCHIVED", "c1", 2);
    expect(client.GET).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/contacts",
      {
        params: {
          path: { workspaceId: "w1" },
          query: { status: "ARCHIVED", customerId: "c1", page: 2, size: 20 },
        },
      },
    );
  });

  it("creates, updates and archives through the generated client", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    client.PUT.mockResolvedValue({ data: {}, response: { status: 200 } });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    await createContact("w1", { customerId: "c1", name: "A" });
    await updateContact("w1", "p1", { customerId: "c1", name: "B" });
    expect(await archiveContact("w1", "p1")).toMatchObject({ ok: true });
    expect(client.POST).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/contacts",
      {
        params: { path: { workspaceId: "w1" } },
        body: { customerId: "c1", name: "A" },
      },
    );
    expect(client.PUT).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/contacts/{contactId}",
      {
        params: { path: { workspaceId: "w1", contactId: "p1" } },
        body: { customerId: "c1", name: "B" },
      },
    );
    expect(client.DELETE).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/contacts/{contactId}",
      { params: { path: { workspaceId: "w1", contactId: "p1" } } },
    );
  });

  it("TC-08 explains an archived customer and turns a network failure into status 0", async () => {
    client.POST.mockResolvedValue({
      error: { error: "customer_archived", message: "x" },
      response: { status: 409 },
    });
    const archived = await createContact("w1", { customerId: "c1", name: "A" });
    expect(archived).toMatchObject({ ok: false, status: 409 });
    if (!archived.ok)
      expect(contactErrorMessage(archived)).toMatch(/customer is archived/);

    client.GET.mockRejectedValue(new TypeError("fetch failed"));
    expect(await listContacts("w1", "ACTIVE", undefined, 0)).toMatchObject({
      ok: false,
      status: 0,
    });
  });

  it("lists active then archived customers as choices", async () => {
    client.GET.mockImplementation(
      async (
        _path: string,
        init: { params: { query: { status: string } } },
      ) => ({
        data: {
          items: [
            init.params.query.status === "ACTIVE"
              ? { id: "a", name: "Live Co", status: "ACTIVE" }
              : { id: "b", name: "Old Co", status: "ARCHIVED" },
          ],
        },
        response: { status: 200 },
      }),
    );
    expect(await listCustomerChoices("w1")).toEqual({
      ok: true,
      data: [
        { id: "a", name: "Live Co", archived: false },
        { id: "b", name: "Old Co", archived: true },
      ],
    });
  });

  it("searches active customers with the text, and archived ones only when asked", async () => {
    client.GET.mockResolvedValue({
      data: {
        total: 30,
        items: [
          { id: "a", name: "Lan", status: "ACTIVE", email: "lan@a.test" },
        ],
      },
      response: { status: 200 },
    });
    expect(await searchCustomerChoices("w1", "  lan ")).toEqual({
      ok: true,
      data: {
        more: true,
        choices: [
          { id: "a", name: "Lan", archived: false, detail: "lan@a.test" },
        ],
      },
    });
    const queries = () =>
      client.GET.mock.calls.map(([, init]) => init.params.query);
    expect(queries()).toEqual([
      { page: 0, status: "ACTIVE", size: 20, q: "lan" },
    ]);
    client.GET.mockClear();
    await searchCustomerChoices("w1", "", true);
    expect(queries()).toEqual([
      { page: 0, status: "ACTIVE", size: 20, q: undefined },
      { page: 0, status: "ARCHIVED", size: 20, q: undefined },
    ]);
  });

  it("reads one customer by id", async () => {
    client.GET.mockResolvedValue({
      data: { id: "b", name: "Old Co", status: "ARCHIVED" },
      response: { status: 200 },
    });
    expect(await getCustomerChoice("w1", "b")).toEqual({
      ok: true,
      data: { id: "b", name: "Old Co", archived: true, detail: undefined },
    });
  });

  it("only Viewer is read-only", () => {
    expect(canWriteContacts("VIEWER")).toBe(false);
    for (const role of ["OWNER", "ADMIN", "SALES", "SUPPORT"] as const)
      expect(canWriteContacts(role)).toBe(true);
  });
});
