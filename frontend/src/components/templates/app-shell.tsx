import Link from "next/link";

import { cn } from "cn";

import { NavMenu } from "@/components/molecules/nav-menu";

type AppShellProps = {
  title: string;
  /** Where the brand link goes. Signed-in screens pass the workspaces home; the default is the public page. */
  homeHref?: string;
  /** Top-bar slot of a page without a sidebar, such as the workspace switcher. */
  nav?: React.ReactNode;
  /** Section navigation: a left rail on desktop, behind a Menu button on narrow screens. */
  sidebar?: React.ReactNode;
  /** With a sidebar: the workspace switcher, next to the brand mark. */
  switcher?: React.ReactNode;
  /** With a sidebar: the account link, at the foot of the rail and of the menu. */
  account?: React.ReactNode;
  /** Use the full width for the content instead of `max-w-6xl`. */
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
        className="grid size-7 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
      >
        C
      </span>
      <span className="text-base font-semibold tracking-tight whitespace-nowrap max-sm:sr-only">
        {title}
      </span>
    </Link>
  );
}

/** The brand link without its text, for the rail where the workspace name takes that place. */
function BrandMark({
  title,
  homeHref,
}: Pick<AppShellProps, "title" | "homeHref">) {
  return (
    <Link
      href={homeHref ?? "/"}
      className="grid size-7 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span aria-hidden="true">C</span>
      <span className="sr-only">{title}</span>
    </Link>
  );
}

/**
 * Template: page layout. Without `sidebar` it is a sticky header over a centred content area; with
 * it, a tinted rail beside one white sheet that holds the page. No data fetching here.
 */
export function AppShell({
  title,
  homeHref = "/",
  nav,
  sidebar,
  switcher,
  account,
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

  // One set of controls for every width: a bar on top on narrow screens, a rail on the left from `md`.
  return (
    <div className="flex min-h-dvh flex-1 flex-col md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      {skipLink}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-sidebar px-4 md:h-dvh md:flex-col md:items-stretch md:gap-4 md:border-b-0 md:px-2 md:py-3">
        <div className="flex min-w-0 items-center gap-2 md:px-2">
          <h1 className="flex shrink-0">
            <BrandMark title={title} homeHref={homeHref} />
          </h1>
          {switcher}
        </div>
        <div className="hidden min-h-0 flex-1 overflow-y-auto md:block">
          {sidebar}
        </div>
        {account ? <div className="hidden md:block">{account}</div> : null}
        <div className="ml-auto md:hidden">
          <NavMenu>
            {sidebar}
            {account}
          </NavMenu>
        </div>
      </header>
      <div className="flex min-w-0 flex-1 flex-col bg-card md:my-2 md:mr-2 md:rounded-xl md:border">
        <main
          id="main"
          className={cn(
            "flex w-full flex-1 flex-col px-(--gutter) py-4 [--gutter:--spacing(4)] md:py-5 md:[--gutter:--spacing(6)]",
            wide ? "max-w-none" : "max-w-6xl",
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
