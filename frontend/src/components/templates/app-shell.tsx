import Link from "next/link";

import { cn } from "cn";

type AppShellProps = {
  title: string;
  /** Where the brand link goes. Signed-in screens pass the workspaces home; the default is the public page. */
  homeHref?: string;
  /** Optional top-bar slot for signed-in navigation, such as the workspace switcher. */
  nav?: React.ReactNode;
  /**
   * Optional section navigation. On desktop it is a fixed left sidebar under the brand; on narrow
   * screens it becomes a scrollable strip under the top bar.
   */
  sidebar?: React.ReactNode;
  /** Use the full width for the content (the Deals pipeline) instead of `max-w-6xl`. */
  wide?: boolean;
  children: React.ReactNode;
};

function Brand({ title, homeHref }: Pick<AppShellProps, "title" | "homeHref">) {
  return (
    <Link
      href={homeHref ?? "/"}
      className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm"
      >
        C
      </span>
      <span className="text-base font-semibold tracking-tight whitespace-nowrap max-sm:sr-only">
        {title}
      </span>
    </Link>
  );
}

/**
 * Template: page layout. Without `sidebar` it is a sticky header over a centred content area; with
 * it, a left sidebar plus a top bar and a wide content area. No data fetching here.
 */
export function AppShell({
  title,
  homeHref = "/",
  nav,
  sidebar,
  wide = false,
  children,
}: AppShellProps) {
  const skipLink = (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
    >
      Skip to content
    </a>
  );

  if (!sidebar) {
    return (
      <div className="flex min-h-dvh flex-1 flex-col">
        {skipLink}
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-6 py-3">
            <h1 className="flex">
              <Brand title={title} homeHref={homeHref} />
            </h1>
            {nav ? <div className="ml-auto">{nav}</div> : null}
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-1 md:grid md:grid-cols-[15rem_1fr]">
      {skipLink}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-sidebar px-3 py-4 md:flex">
        <div className="px-2">
          <h1 className="flex">
            <Brand title={title} homeHref={homeHref} />
          </h1>
        </div>
        {sidebar}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
          <div className="flex items-center gap-2 px-4 py-2 md:min-h-14 md:justify-end md:px-8">
            <div className="md:hidden">
              <Brand title={title} homeHref={homeHref} />
            </div>
            {nav ? <div className="ml-auto md:ml-0">{nav}</div> : null}
          </div>
          <div className="border-t px-2 md:hidden">{sidebar}</div>
        </header>
        <main
          id="main"
          className={cn(
            "w-full flex-1 px-4 py-6 md:px-8 md:py-8",
            wide ? "max-w-none" : "mx-auto max-w-6xl",
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
