"use client";

import { AlertCircle, Handshake, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  DealForm,
  type DealContactChoice,
  type DealCustomerChoice,
  type DealFormValues,
} from "@/components/molecules/deal-form";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import { KanbanColumn } from "@/components/organisms/kanban-column";
import type { ApiResult } from "@/lib/api/call";
import { listContacts, listCustomerChoices } from "@/lib/api/contacts";
import {
  archiveDeal,
  BOARD_STAGES,
  canWriteDeals,
  changeDealStage,
  createDeal,
  dealErrorMessage,
  formatMoney,
  getBoard,
  moveInBoard,
  stageLabel,
  UNASSIGNED,
  updateDeal,
  type Deal,
  type DealBoard,
  type DealStage,
} from "@/lib/api/deals";
import { listMembers } from "@/lib/api/members";
import { TextLink } from "@/components/atoms/text-link";
import { canWriteOrders } from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; board: DealBoard };

type Mode =
  | { kind: "idle" }
  | { kind: "create"; stage: DealStage }
  | { kind: "edit"; deal: Deal };

const HINT_ID = "deal-keyboard-hint";

/**
 * Organism: the deal pipeline of a workspace, full width. Cards move between columns by drag and
 * drop or the arrow keys; every other change happens in a dialog. Write controls are a convenience
 * for roles that may write; the backend enforces every action, so a refused one just reports the
 * error and the board is read again.
 */
export function WorkspaceDeals({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [owner, setOwner] = useState("");
  const [owners, setOwners] = useState<OwnerChoice[] | null>(null);
  const [customers, setCustomers] = useState<DealCustomerChoice[]>([]);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const [dragging, setDragging] = useState<Deal>();
  const [overStage, setOverStage] = useState<DealStage>();
  const latest = useRef(0);
  const writable = canWriteDeals(workspace.role);

  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (!silent) setState({ kind: "loading" });
      const result = await getBoard(workspace.id, owner);
      if (request !== latest.current) return;
      if (result.ok) setState({ kind: "ready", board: result.data });
      else if (result.status === 401) router.replace("/login");
      else if (silent) setNotice(dealErrorMessage(result));
      else setState({ kind: "error", message: dealErrorMessage(result) });
    },
    [workspace.id, owner, router],
  );

  const loaded = useRef(false);
  useEffect(() => {
    void load(loaded.current);
    loaded.current = true;
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void listMembers(workspace.id).then((result) => {
      if (cancelled) return;
      setOwners(
        result.ok
          ? result.data.map((m) => ({ id: m.userId, email: m.email }))
          : null,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [workspace.id]);

  const loadCustomers = useCallback(async () => {
    const result = await listCustomerChoices(workspace.id);
    if (result.ok) {
      setCustomers(
        result.data
          .filter((c) => !c.archived)
          .map((c) => ({ id: c.id, name: c.name })),
      );
    }
  }, [workspace.id]);

  const loadContacts = useCallback(
    async (customerId: string): Promise<DealContactChoice[] | null> => {
      const result = await listContacts(workspace.id, "ACTIVE", customerId, 0);
      return result.ok
        ? result.data.items.map((c) => ({ id: c.id, name: c.name }))
        : null;
    },
    [workspace.id],
  );

  /** Customers offered in the form; the deal's own customer stays selectable even if it was archived. */
  const customerChoices = useMemo(() => {
    if (mode.kind !== "edit") return customers;
    const own = mode.deal;
    return customers.some((c) => c.id === own.customerId)
      ? customers
      : [
          { id: own.customerId, name: own.customerName ?? "Customer" },
          ...customers,
        ];
  }, [customers, mode]);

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
    return dealErrorMessage(result);
  }

  /** Moves a card at once and puts it back (by reading the board again) when the server refuses. */
  async function move(deal: Deal, to: DealStage) {
    if (deal.stage === to) return;
    setNotice(undefined);
    setState((s) =>
      s.kind === "ready"
        ? { kind: "ready", board: moveInBoard(s.board, deal.id, to) }
        : s,
    );
    const result = await changeDealStage(workspace.id, deal.id, to);
    if (result.ok) {
      setAnnouncement(`Moved ${deal.title} to ${stageLabel(to)}`);
      await load(true);
    } else {
      if (result.status === 401) router.replace("/login");
      else setNotice(dealErrorMessage(result));
      await load(true);
    }
  }

  async function nudge(deal: Deal, direction: -1 | 1) {
    const next = BOARD_STAGES[BOARD_STAGES.indexOf(deal.stage) + direction];
    if (!next) return;
    await move(deal, next);
    // The card was re-rendered in its new column; keep the keyboard where it was.
    document.querySelector<HTMLElement>(`[data-deal-id="${deal.id}"]`)?.focus();
  }

  function endDrag() {
    setDragging(undefined);
    setOverStage(undefined);
  }

  async function save(values: DealFormValues) {
    if (mode.kind === "edit") {
      const result = await updateDeal(workspace.id, mode.deal.id, values.input);
      if (!result.ok) return settle(result);
      if (values.stage !== mode.deal.stage) {
        const moved = await changeDealStage(
          workspace.id,
          mode.deal.id,
          values.stage,
        );
        if (!moved.ok) {
          await load(true);
          return dealErrorMessage(moved);
        }
      }
      const failure = await settle(result);
      if (!failure) setOpen(false);
      return failure;
    }
    const result = await createDeal(workspace.id, values.input);
    if (!result.ok) return settle(result);
    if (values.stage !== "PROSPECTING") {
      // A new deal always starts in Prospecting; "Add deal" in another column moves it there.
      const moved = await changeDealStage(
        workspace.id,
        result.data.id,
        values.stage,
      );
      if (!moved.ok) setNotice(dealErrorMessage(moved));
    }
    const failure = await settle(result);
    if (!failure) setOpen(false);
    return failure;
  }

  async function archive() {
    if (mode.kind !== "edit") return undefined;
    const failure = await settle(await archiveDeal(workspace.id, mode.deal.id));
    if (!failure) setOpen(false);
    return failure;
  }

  function startCreate(stage: DealStage = "PROSPECTING") {
    setMode({ kind: "create", stage });
    setOpen(true);
    void loadCustomers();
  }

  function startEdit(deal: Deal) {
    setMode({ kind: "edit", deal });
    setOpen(true);
    void loadCustomers();
  }

  const board = state.kind === "ready" ? state.board : undefined;
  const dealCount = board?.openCount ?? 0;
  const subtitle = board
    ? `${formatMoney(board.openAmount)} open across ${dealCount} ${
        dealCount === 1 ? "deal" : "deals"
      } · ${formatMoney(board.wonThisMonthAmount)} won this month`
    : "Your sales pipeline, from first conversation to won.";
  const empty =
    board !== undefined &&
    !owner &&
    board.columns.every((column) => column.count === 0);
  const formOpen = open && mode.kind !== "idle";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight">Deals</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Select
            aria-label="Owner"
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setNotice(undefined);
            }}
            className="h-8 w-auto text-sm"
          >
            <option value="">Owner: Anyone</option>
            <option value={UNASSIGNED}>Owner: Unassigned</option>
            {(owners ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                Owner: {o.email}
              </option>
            ))}
          </Select>
          {writable ? (
            <Button onClick={() => startCreate()}>
              <Plus className="size-4" aria-hidden="true" />
              New deal
            </Button>
          ) : null}
        </div>
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {writable ? (
        <p id={HINT_ID} className="sr-only">
          Press Enter to edit this deal. Use the left and right arrow keys to
          move it to another stage.
        </p>
      ) : null}
      {notice ? (
        <p
          role="alert"
          className="flex animate-fade-up items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      ) : null}
      {state.kind === "loading" ? (
        <div
          role="status"
          aria-label="Loading deals"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {BOARD_STAGES.map((stage) => (
            <div
              key={stage}
              className="flex flex-col gap-2.5 rounded-2xl bg-muted/70 p-3"
            >
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : null}
      {state.kind === "error" ? (
        <Card animate className="w-full max-w-md">
          <CardContent className="flex flex-col items-start gap-4">
            <p role="alert" className="flex items-center gap-2 text-sm">
              <AlertCircle
                className="size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              {state.message}
            </p>
            <Button variant="outline" size="lg" onClick={() => void load()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {empty ? (
        <Card animate className="w-full max-w-md">
          <CardContent className="flex flex-col items-start gap-4">
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
            >
              <Handshake className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">
              {writable
                ? "No deals yet. Add the first one to start tracking your pipeline and what it is worth."
                : "No deals yet. Someone who can edit deals needs to add the first one."}
            </p>
            {writable ? (
              <Button size="lg" onClick={() => startCreate()}>
                New deal
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      {board && !empty ? (
        <div className="grid animate-fade-in grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {board.columns.map((column) => (
            <KanbanColumn
              key={column.stage}
              column={column}
              writable={writable}
              draggingId={dragging?.id}
              over={
                overStage === column.stage && dragging?.stage !== column.stage
              }
              hintId={HINT_ID}
              onOpen={startEdit}
              onNudge={(deal, direction) => void nudge(deal, direction)}
              onDragStart={setDragging}
              onDragEnd={endDrag}
              onDragOver={() => setOverStage(column.stage)}
              onDrop={() => {
                const card = dragging;
                endDrag();
                if (card) void move(card, column.stage);
              }}
              onAdd={() => startCreate(column.stage)}
            />
          ))}
        </div>
      ) : null}
      <Dialog
        open={formOpen}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setMode({ kind: "idle" });
        }}
      >
        <DialogContent
          title={
            mode.kind === "edit" ? `Edit ${mode.deal.title}` : "Add a deal"
          }
          description="A deal belongs to a customer. Only the title and customer are required."
        >
          {mode.kind === "create" ? (
            <DealForm
              label="Add a deal"
              submitLabel="Add deal"
              customers={customerChoices}
              owners={owners ?? []}
              loadContacts={loadContacts}
              initialStage={mode.stage}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" ? (
            <DealForm
              key={mode.deal.id}
              label="Edit deal"
              submitLabel="Save deal"
              customers={customerChoices}
              owners={owners ?? []}
              loadContacts={loadContacts}
              initial={{
                stage: mode.deal.stage,
                input: {
                  title: mode.deal.title,
                  customerId: mode.deal.customerId,
                  contactId: mode.deal.contactId,
                  leadId: mode.deal.leadId,
                  ownerId: mode.deal.ownerId,
                  amount: mode.deal.amount,
                  expectedCloseDate: mode.deal.expectedCloseDate,
                },
              }}
              onSubmit={save}
              onArchive={archive}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" &&
          mode.deal.stage === "WON" &&
          canWriteOrders(workspace.role) ? (
            <p className="mt-3 border-t pt-3 text-sm">
              This deal was won.{" "}
              <TextLink
                href={`/workspaces/${workspace.id}/orders?dealId=${mode.deal.id}&customerId=${mode.deal.customerId}`}
              >
                Create an order from it
              </TextLink>
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
