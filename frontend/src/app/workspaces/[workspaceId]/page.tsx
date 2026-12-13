import { redirect } from "next/navigation";
import { Suspense } from "react";

async function OpenCustomers({
  params,
}: Pick<PageProps<"/workspaces/[workspaceId]">, "params">): Promise<null> {
  const { workspaceId } = await params;
  redirect(`/workspaces/${workspaceId}/customers`);
}

/** A workspace opens on its customers. The params read sits under Suspense so the route can prerender. */
export default function WorkspacePage({
  params,
}: PageProps<"/workspaces/[workspaceId]">) {
  return (
    <Suspense fallback={null}>
      <OpenCustomers params={params} />
    </Suspense>
  );
}
