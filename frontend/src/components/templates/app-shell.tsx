type AppShellProps = {
  title: string;
  children: React.ReactNode;
};

/** Template: page layout with a header and a content area. No data fetching here. */
export function AppShell({ title, children }: AppShellProps) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b px-6 py-4">
        <h1 className="text-lg font-semibold">{title}</h1>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-6">{children}</main>
    </div>
  );
}
