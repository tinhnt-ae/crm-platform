"use client";

import {
  Building2,
  Contact,
  Handshake,
  LifeBuoy,
  ListChecks,
  Settings,
  ShoppingBag,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cn } from "cn";

import { useActiveIndicator } from "@/hooks/use-active-indicator";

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
      { slug: "customers", label: "Customers", icon: Building2 },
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
 * Organism: section links of the workspace named in the URL, for the rail and the narrow-screen menu.
 * Renders nothing outside a workspace.
 */
export function WorkspaceNav() {
  const workspaceId = useParams<{ workspaceId?: string }>().workspaceId;
  const pathname = usePathname();
  const { containerRef, indicatorRef } = useActiveIndicator<
    HTMLElement,
    HTMLSpanElement
  >("y");
  if (!workspaceId) return null;

  return (
    <nav ref={containerRef} aria-label="Workspace" className="relative">
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="absolute inset-x-0 top-0 rounded-lg bg-sidebar-accent opacity-0 ring-1 ring-sidebar-border transition-transform duration-(--dur-base) ease-(--motion-move) ring-inset max-md:bg-accent max-md:ring-0"
      />
      <ul className="flex flex-col gap-4">
        {GROUPS.map((group) => (
          <li key={group.label}>
            <p className="px-2 pb-1 text-[13px] text-muted-foreground">
              {group.label}
            </p>
            <ul className="flex flex-col gap-px">
              {group.sections.map(({ slug, label, icon: Icon }) => {
                const href = `/workspaces/${workspaceId}/${slug}`;
                const active = pathname === href;
                return (
                  <li key={slug}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      data-active={active ? true : undefined}
                      className={cn(
                        "group relative flex h-11 items-center gap-2.5 rounded-lg px-2 text-sm font-medium outline-none transition-colors duration-(--dur-fast) focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset md:h-8",
                        active
                          ? "text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
                      )}
                    >
                      <Icon
                        className="size-4 shrink-0 transition-colors duration-(--dur-fast) group-aria-[current=page]:text-primary"
                        aria-hidden="true"
                      />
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
