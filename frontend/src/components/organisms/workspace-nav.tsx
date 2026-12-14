"use client";

import {
  Contact,
  ListChecks,
  Handshake,
  LifeBuoy,
  Settings,
  ShoppingBag,
  Target,
  Users,
  UserSquare2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cn } from "cn";

type Section = { slug: string; label: string; icon: LucideIcon };

/**
 * Groups in the order fixed by docs/design/DESIGN.md. Groups and items of modules that are not built
 * yet (Overview, Billing, Audit log) are left out until they exist.
 */
const GROUPS: { label: string; sections: Section[] }[] = [
  {
    label: "Sales",
    sections: [
      { slug: "leads", label: "Leads", icon: Target },
      { slug: "customers", label: "Customers", icon: UserSquare2 },
      { slug: "contacts", label: "Contacts", icon: Contact },
      { slug: "deals", label: "Deals", icon: Handshake },
      { slug: "orders", label: "Orders", icon: ShoppingBag },
    ],
  },
  {
    label: "Service",
    sections: [
      { slug: "activities", label: "Activities", icon: ListChecks },
      { slug: "tickets", label: "Tickets", icon: LifeBuoy },
    ],
  },
  {
    label: "Workspace",
    sections: [
      { slug: "members", label: "Members", icon: Users },
      { slug: "settings", label: "Settings", icon: Settings },
    ],
  },
];

/**
 * Organism: section links of the workspace named in the URL. A vertical list in the sidebar on
 * desktop and a horizontal strip on narrow screens. Renders nothing outside a workspace.
 */
export function WorkspaceNav() {
  const workspaceId = useParams<{ workspaceId?: string }>().workspaceId;
  const pathname = usePathname();
  if (!workspaceId) return null;

  return (
    <nav aria-label="Workspace">
      <ul className="flex gap-1 overflow-x-auto py-1 md:flex-col md:gap-4 md:overflow-visible md:py-0">
        {GROUPS.map((group) => (
          <li key={group.label} className="max-md:contents">
            <p className="mb-1 hidden px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase md:block">
              {group.label}
            </p>
            <ul className="flex gap-1 md:flex-col max-md:contents">
              {group.sections.map(({ slug, label, icon: Icon }) => {
                const href = `/workspaces/${workspaceId}/${slug}`;
                const active = pathname === href;
                return (
                  <li key={slug}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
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
