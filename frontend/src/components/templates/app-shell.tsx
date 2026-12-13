import Link from "next/link";

type AppShellProps = {
  title: string;
  /** Where the brand link goes. Signed-in screens pass the workspaces home; the default is the public page. */
  homeHref?: string;
  /** Optional header slot for signed-in navigation, such as the workspace switcher. */
  nav?: React.ReactNode;
  children: React.ReactNode;
};

/** Template: page layout with a sticky header and a content area. No data fetching here. */
export function AppShell({
  title,
  homeHref = "/",
  nav,
  children,
}: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-6 py-3">
          <Link
            href={homeHref}
            className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm"
            >
              C
            </span>
            <h1 className="text-lg font-semibold tracking-tight max-sm:sr-only">
              {title}
            </h1>
          </Link>
          {nav ? <div className="ml-auto">{nav}</div> : null}
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {children}
      </main>
    </div>
  );
}
