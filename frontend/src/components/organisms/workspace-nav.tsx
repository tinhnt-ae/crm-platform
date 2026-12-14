"use client";

import {
  Contact,
  Settings,
  Target,
  Users,
  UserSquare2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cn } from "cn";

const SECTIONS: { slug: string; label: string; icon: LucideIcon }[] = [
  { slug: "customers", label: "Customers", icon: UserSquare2 },
  { slug: "leads", label: "Leads", icon: Target },
  { slug: "contacts", label: "Contacts", icon: Contact },
  { slug: "members", label: "Members", icon: Users },
  { slug: "settings", label: "Settings", icon: Settings },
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
      <ul className="flex gap-1 overflow-x-auto py-1 md:flex-col md:overflow-visible md:py-0">
        {SECTIONS.map(({ slug, label, icon: Icon }) => {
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
    </nav>
  );
}
