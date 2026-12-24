import Link from "next/link";

type AuthLayoutProps = {
  children: React.ReactNode;
};

/** Template: one narrow centred column for sign-in style pages, with the brand mark above the form. */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <Link
          href="/"
          className="flex animate-fade-up items-center gap-2 self-start rounded-md text-lg font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
          >
            C
          </span>
          CRM Platform
        </Link>
        <main id="main" className="animate-fade-up [animation-delay:60ms]">
          {children}
        </main>
      </div>
    </div>
  );
}
