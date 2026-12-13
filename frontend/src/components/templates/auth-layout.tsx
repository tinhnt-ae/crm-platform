import Link from "next/link";

type AuthLayoutProps = {
  children: React.ReactNode;
};

/** Template: centered layout for sign-in style pages, with the brand mark and a soft glow. */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-dvh flex-1 flex-col items-center justify-center gap-8 overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[48rem] max-w-full -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: "var(--page-glow)" }}
      />
      <Link
        href="/"
        className="relative flex animate-fade-in items-center gap-2 rounded-md text-lg font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm"
        >
          C
        </span>
        CRM Platform
      </Link>
      <main id="main" className="relative w-full">
        {children}
      </main>
    </div>
  );
}
