import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ContactList } from "@/components/organisms/contacts/use-contact-list";
import type { ApiResult } from "@/lib/api/call";
import {
  archiveContact,
  canWriteContacts,
  contactErrorMessage,
  createContact,
  updateContact,
  type ContactInput,
} from "@/lib/api/contacts";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  { kind: "idle" } | { kind: "create" } | { kind: "edit"; id: string };

/** What can be done to a contact: add, edit and archive, with the dialog the form is in. */
export function useContactActions(workspace: Workspace, list: ContactList) {
  const router = useRouter();
  const { load, setNotice } = list;
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends so the form stays visible.
  const [open, setOpen] = useState(false);
  const [archivingId, setArchivingId] = useState<string>();
  const [busyId, setBusyId] = useState<string>();

  /** Returns a message for a failure, or refreshes the list after a success. */
  async function settle(result: ApiResult<unknown>) {
    if (result.ok) {
      setNotice(undefined);
      await load(true);
      return undefined;
    }
    if (result.status === 401) {
      router.replace("/login");
      return undefined;
    }
    return contactErrorMessage(result);
  }

  async function save(values: ContactInput) {
    const result =
      mode.kind === "edit"
        ? await updateContact(workspace.id, mode.id, values)
        : await createContact(workspace.id, values);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  async function archive(id: string) {
    setBusyId(id);
    setArchivingId(undefined);
    const failure = await settle(await archiveContact(workspace.id, id));
    if (failure) {
      setNotice(failure);
      await load(true);
    }
    setBusyId(undefined);
  }

  function reset() {
    setOpen(false);
    setMode({ kind: "idle" });
    setArchivingId(undefined);
  }

  function startCreate() {
    setMode({ kind: "create" });
    setOpen(true);
  }

  function startEdit(id: string) {
    setMode({ kind: "edit", id });
    setOpen(true);
  }

  return {
    writable: canWriteContacts(workspace.role),
    mode,
    setMode,
    open,
    setOpen,
    archivingId,
    setArchivingId,
    busyId,
    save,
    archive,
    reset,
    startCreate,
    startEdit,
  };
}

export type ContactActions = ReturnType<typeof useContactActions>;
