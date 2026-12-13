/** Re-mounts on every navigation, giving each route a light opacity fade. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 animate-fade-in flex-col">{children}</div>;
}
