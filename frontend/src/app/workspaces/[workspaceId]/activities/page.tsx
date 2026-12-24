import { Suspense } from "react";

import { WorkspaceDetail } from "@/components/organisms/workspace/workspace-detail";

export default function WorkspaceSectionPage() {
  return (
    <Suspense fallback={null}>
      <WorkspaceDetail section="activities" />
    </Suspense>
  );
}
