/**
 * Browser event fired after a workspace changes (for example a rename), so components that hold their
 * own copy of the workspace list, such as the switcher, can refresh it.
 */
export const WORKSPACES_CHANGED = "crm:workspaces-changed";

export const notifyWorkspacesChanged = () => {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(WORKSPACES_CHANGED));
};
