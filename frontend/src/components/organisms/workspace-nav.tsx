"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cn } from "cn";

type Section = { slug: string; label: string };

/**
 * Groups in the order fixed by docs/design/DESIGN.md. Groups and items of modules that are not built
 * yet (Overview, Billing, Audit log) are left out until they exist.
 */
const GROUPS: { label: string; sections: Section[] }[] = [
  {
    label: "Sales",
    sections: [
      { slug: "leads", label: "Leads" },
      { slug: "customers", label: "Customers" },
      { slug: "contacts", label: "Contacts" },
      { slug: "deals", label: "Deals" },
      { slug: "orders", label: "Orders" },
    ],
  },
  {
    label: "Service",
    sections: [
      { slug: "activities", label: "Activities" },
      { slug: "tickets", label: "Tickets" },
    ],
  },
  {
    label: "Workspace",
    sections: [
      { slug: "members", label: "Members" },
      { slug: "settings", label: "Settings" },
    ],
  },
];

/**
 * Organism: section links of the workspace named in the URL, for the rail and the narrow-screen menu.
 * Renders nothing outside a workspace.
 */
export function WorkspaceNav() {
  const workspaceId = useParams<{ workspaceId?: string }>().workspaceId;
  const pathname = usePathname();
  if (!workspaceId) return null;

  return (
    <nav aria-label="Workspace">
      <ul className="flex flex-col gap-4">
        {GROUPS.map((group) => (
          <li key={group.label}>
            <p className="px-2 pb-1 text-[13px] text-muted-foreground">
              {group.label}
            </p>
            <ul className="flex flex-col gap-px">
              {group.sections.map(({ slug, label }) => {
                const href = `/workspaces/${workspaceId}/${slug}`;
                const active = pathname === href;
                return (
                  <li key={slug}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-11 items-center rounded-lg px-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset md:h-8",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-sidebar-border ring-inset max-md:bg-accent max-md:ring-0"
                          : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                      )}
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}
