"use client";

import { useParams, usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { notifyWorkspacesChanged } from "@/lib/api/workspace-events";
import { getWorkspace, type Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; workspace: Workspace };

type WorkspaceValue = {
  state: State;
  /** Loads it again from the start, with a loading state. */
  reload: () => void;
  /** Reads it again without a loading state, e.g. after the caller's own role changed. */
  refresh: () => Promise<void>;
  setWorkspace: (workspace: Workspace) => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

/**
 * Organism: holds the workspace named in the URL for every page below it, so moving between sections
 * does not start from an empty screen. It lives in the workspace layout and reads the workspace again,
 * quietly, on each page change: a changed role or a lost membership still shows at the next click.
 */
export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const shown = useRef<Workspace>(undefined);
  const latest = useRef(0);

  const setWorkspace = useCallback((workspace: Workspace) => {
    shown.current = workspace;
    setState({ kind: "ready", workspace });
  }, []);

  const load = useCallback(
    async (silent: boolean) => {
      const request = ++latest.current;
      if (!silent) setState({ kind: "loading" });
      const result = await getWorkspace(workspaceId);
      if (request !== latest.current) return;
      if (result.ok) {
        const before = shown.current;
        setWorkspace(result.data);
        // The rail names the workspace and the role too.
        if (
          before?.id === result.data.id &&
          (before.role !== result.data.role || before.name !== result.data.name)
        )
          notifyWorkspacesChanged();
      } else if (result.status === 401) {
        router.replace("/login");
      } else if (result.status === 404 || result.status === 400) {
        shown.current = undefined;
        setState({ kind: "missing" });
      } else if (!silent) {
        setState({ kind: "error", message: result.message });
      }
    },
    [workspaceId, router, setWorkspace],
  );

  useEffect(() => {
    void load(shown.current?.id === workspaceId);
  }, [load, workspaceId, pathname]);

  return (
    <WorkspaceContext.Provider
      value={{
        state,
        reload: () => void load(false),
        refresh: () => load(true),
        setWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value)
    throw new Error("useWorkspace needs a WorkspaceProvider above it");
  return value;
}
