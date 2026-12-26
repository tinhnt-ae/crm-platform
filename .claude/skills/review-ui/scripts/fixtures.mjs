// Made-up API answers for shoot.mjs. `worst` holds values real users produce and the backend accepts:
// long and one-letter names, long emails, missing fields, Vietnamese, emoji, a big amount.
const DAY = 86_400_000;
const at = (days) => new Date(Date.now() + days * DAY).toISOString();
const date = (days) => at(days).slice(0, 10);

const NAMES = {
  ready: [
    "Ana Pereira",
    "Ben Adeyemi",
    "Clara Jensen",
    "Daniel Osei",
    "Mai Tran",
    "Hugo Martin",
  ],
  worst: [
    "Aleksandra Wiśniewska-Kowalczyk van den Berg-Hashimoto",
    "Jo",
    "Nguyễn Thị Ánh Tuyết",
    "🎨 Studio Büro für Gestaltung und Kommunikation GmbH & Co. KG",
    "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
    "محمد عبد الرحمن",
  ],
};
const LONG_EMAIL =
  "bartholomew.fitzgerald@northwind-industries-holdings.example.com";
const TITLES = {
  ready: [
    "Website redesign",
    "Care plan",
    "Print run",
    "Yearly support",
    "Logo refresh",
    "Photo shoot",
  ],
  worst: [
    "Replace every printed catalogue, price list and exhibition banner before the spring trade show in Düsseldorf",
    "Hi",
    "https://files.example.com/shared/2026/q4/proposal-final-v12-approved-by-legal.pdf",
    "Gia hạn hợp đồng bảo trì và nâng cấp hệ thống cho năm 2027",
    "Logo refresh",
    "Photo shoot",
  ],
};
const MEMBERS = {
  ready: ["owner@example.com", "sam.lee@example.com"],
  worst: [LONG_EMAIL, "jo@example.com"],
};

const pick = (list, index) => list[index % list.length];
const base = (id, index) => ({
  id,
  workspaceId: "w1",
  createdAt: at(-index - 1),
  updatedAt: at(-index),
});

/** Six records of each kind. In `worst` every second one lacks its optional fields. */
function records(kind) {
  const worst = kind === "worst";
  const rows = (make) => [0, 1, 2, 3, 4, 5].map(make);
  const name = (i) => pick(NAMES[kind], i);
  const title = (i) => pick(TITLES[kind], i);
  const optional = (i, value) => (worst && i % 2 ? null : value);
  const email = (i) =>
    optional(
      i,
      worst ? LONG_EMAIL : `${name(i).split(" ")[0].toLowerCase()}@example.com`,
    );
  const member = (i) => optional(i, pick(MEMBERS[kind], i));
  const money = (i) => (worst ? 999_999_999.99 : 1250.5 * (i + 1));
  const phone = (i) => optional(i, "+84 90 123 4567");
  const customer = (i) => ({ customerId: `c${i}`, customerName: name(i) });
  return {
    customers: rows((i) => ({
      ...base(`c${i}`, i),
      name: name(i),
      email: email(i),
      phone: phone(i),
      company: optional(i, worst ? NAMES.worst[3] : "Harbor Studio"),
      status: "ACTIVE",
    })),
    contacts: rows((i) => ({
      ...base(`p${i}`, i),
      customerId: `c${i}`,
      name: name(i),
      email: email(i),
      phone: phone(i),
      jobTitle: optional(i, "Head of purchasing"),
      status: "ACTIVE",
    })),
    leads: rows((i) => ({
      ...base(`l${i}`, i),
      name: name(i),
      email: email(i),
      company: optional(i, name(i + 3)),
      source: pick(["WEBSITE", "REFERRAL", "TRADE_SHOW", "EMAIL_CAMPAIGN"], i),
      status: pick(["NEW", "CONTACTED", "QUALIFIED", "LOST"], i),
      ownerId: member(i) && "u0",
      ownerEmail: member(i),
    })),
    deals: rows((i) => ({
      ...base(`d${i}`, i),
      ...customer(i),
      title: title(i),
      ownerId: member(i) && "u0",
      ownerEmail: member(i),
      // The second one is the longest sum that is not shortened.
      amount: worst && i === 2 ? 999_999.99 : optional(i, money(i)),
      expectedCloseDate: optional(i, date(i * 5)),
      stage: pick(
        ["PROSPECTING", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON"],
        i,
      ),
      closingSoon: i === 0,
    })),
    orders: rows((i) => ({
      ...base(`o${i}`, i),
      ...customer(i),
      number: worst ? 1_000_000 + i : 1001 + i,
      status: pick(["DRAFT", "PAID", "FULFILLED", "CANCELLED"], i),
      notes: optional(i, title(i)),
      itemCount: 1,
      total: money(i),
      items: [
        {
          id: `i${i}`,
          productName: title(i),
          quantity: 1,
          unitPrice: money(i),
          lineTotal: money(i),
        },
      ],
    })),
    activities: rows((i) => ({
      ...base(`a${i}`, i),
      type: "TASK",
      title: title(i),
      dueAt: i === 5 ? null : at(i * 2 - 2),
      customerId: `c${i}`,
      relatedName: name(i),
      assigneeId: member(i) && "u0",
      assigneeEmail: member(i),
      completed: false,
      overdue: i === 0,
    })),
    tickets: rows((i) => ({
      ...base(`t${i}`, i),
      ...customer(i),
      subject: title(i),
      description: optional(i, title(i + 1)),
      assigneeId: member(i) && "u0",
      assigneeEmail: member(i),
      status: pick(["OPEN", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"], i),
      priority: pick(["URGENT", "HIGH", "MEDIUM", "LOW"], i),
    })),
    messages: rows((i) => ({
      id: `m${i}`,
      ticketId: "t0",
      authorId: "u0",
      authorEmail: pick(MEMBERS[kind], i),
      body: title(i),
      createdAt: at(-6 + i),
    })).slice(0, 3),
    "api-keys": rows((i) => ({
      id: `k${i}`,
      name: title(i),
      role: "SALES",
      prefix: `crm_ab${i}`,
      createdAt: at(-i),
      lastUsedAt: optional(i, at(0)),
    })).slice(0, 3),
  };
}

const COUNT_KEYS = {
  leads: ["new", "contacted", "qualified", "lost", "converted"],
  orders: ["draft", "paid", "fulfilled", "cancelled"],
  tickets: ["open", "inProgress", "waiting", "resolved", "closed"],
  activities: ["task", "call", "meeting", "note"],
};

function pageOf(items, resource, worst) {
  const each = items.length === 0 ? 0 : worst ? 12_480 : 2;
  const counts = Object.fromEntries(
    (COUNT_KEYS[resource] ?? []).map((key) => [key, each]),
  );
  // More than one page, so the page buttons show too.
  const total = items.length === 0 ? 0 : worst ? 12_480 : 38;
  return { items, page: 0, size: 20, total, counts: { ...counts, all: total } };
}

/** The answer to GET `pathname`, or undefined when there is no fixture for it. */
export function answer(pathname, state, role = "OWNER", query = undefined) {
  const worst = state === "worst";
  const kind = worst ? "worst" : "ready";
  const workspace = {
    id: "w1",
    name: worst
      ? "Aleksandra & Bartholomew International Trading Company"
      : "Northwind Studio",
    role,
    createdAt: at(-90),
  };
  if (pathname === "/api/me") return { id: "u0", email: MEMBERS[kind][0] };
  if (pathname === "/api/workspaces") return [workspace];
  const [, , , workspaceId, resource, id, sub] = pathname.split("/");
  if (!workspaceId) return undefined;
  if (!resource) return workspace;

  const data = records(kind);
  if (resource === "members")
    return MEMBERS[kind].map((email, i) => ({
      userId: `u${i}`,
      email,
      role: i ? "SALES" : role,
      joinedAt: at(-30 + i),
      permissions: {
        canChangeRole: i > 0,
        canRemove: i > 0,
        assignableRoles: ["ADMIN", "SALES", "SUPPORT", "VIEWER"],
      },
    }));
  const items = state === "empty" ? [] : data[resource];
  if (resource === "orders" && id === "summary")
    return items.length
      ? {
          awaitingPayment: data.orders[1].total,
          revenueThisMonth: data.orders[2].total,
          fulfilledThisMonth: 2,
        }
      : { awaitingPayment: 0, revenueThisMonth: 0, fulfilledThisMonth: 0 };
  if (resource === "deals" && id === "board") {
    const columns = [
      "PROSPECTING",
      "QUALIFIED",
      "PROPOSAL",
      "NEGOTIATION",
      "WON",
    ].map((stage) => {
      const deals = items.filter((deal) => deal.stage === stage);
      return {
        stage,
        count: deals.length,
        total: deals.reduce((sum, deal) => sum + (deal.amount ?? 0), 0),
        deals,
      };
    });
    const open = columns.slice(0, 4);
    return {
      columns,
      openCount: open.reduce((sum, column) => sum + column.count, 0),
      openAmount: open.reduce((sum, column) => sum + column.total, 0),
      wonThisMonthAmount: columns[4].total,
    };
  }
  if (sub === "messages") return data.messages;
  if (resource === "api-keys") return items;
  if (id) return data[resource]?.find((row) => row.id === id);
  // Done tasks come from a second request to the same address.
  if (resource === "activities" && query?.get("status") === "COMPLETED")
    return pageOf(
      items.map((row) => ({ ...row, completed: true, overdue: false })),
      resource,
      worst,
    );
  return items && pageOf(items, resource, worst);
}
