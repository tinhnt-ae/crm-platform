"use client";

import {
  AlertCircle,
  Archive,
  ArrowRightLeft,
  Pencil,
  Plus,
  Target,
  UserSquare2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Tooltip } from "@/components/atoms/tooltip";
import { Card, CardContent, CardTitle } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import { LeadConvertForm } from "@/components/molecules/lead-convert-form";
import { LeadForm, type OwnerChoice } from "@/components/molecules/lead-form";
import type { ApiResult } from "@/lib/api/call";
import {
  archiveLead,
  canConvertLead,
  canWriteLeads,
  convertLead,
  createLead,
  LEAD_SOURCES,
  LEADS_PAGE_SIZE,
  leadErrorMessage,
  listLeads,
  sourceLabel,
  statusLabel,
  UNASSIGNED,
  updateLead,
  type Lead,
  type LeadInput,
  type LeadPage,
  type LeadSource,
  type LeadStatus,
} from "@/lib/api/leads";
import { listCustomerChoices, type CustomerChoice } from "@/lib/api/contacts";
import { listMembers } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: LeadPage };

type Mode =
  | { kind: "idle" }
  | { kind: "create" }
  | { kind: "edit"; id: string }
  | { kind: "convert"; id: string };

type StatusTab = "ALL" | LeadStatus;

const STATUS_TONE: Record<
  LeadStatus,
  "brand" | "neutral" | "success" | "danger"
> = {
  NEW: "brand",
  CONTACTED: "neutral",
  QUALIFIED: "success",
  LOST: "danger",
  CONVERTED: "success",
};

/**
 * Organism: the leads of a workspace with status tabs, search and source and owner filters. Write
 * controls are a convenience for roles that may write; the backend enforces every action, so a
 * refused one just reports the error. Converting a lead creates a contact (and, if asked, a customer) and makes the lead read-only.
 */
export function WorkspaceLeads({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  // null while loading or when the member list could not be read.
  const [owners, setOwners] = useState<OwnerChoice[] | null>(null);
  // Active customers a lead can be converted into; null until loaded or when they could not be read.
  const [customers, setCustomers] = useState<CustomerChoice[] | null>(null);
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [source, setSource] = useState<LeadSource | "">("");
  const [owner, setOwner] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends so the form stays visible.
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [archivingId, setArchivingId] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const writable = canWriteLeads(workspace.role);
  const ownerEmails = useMemo(
    () => new Map((owners ?? []).map((o) => [o.id, o.email])),
    [owners],
  );

  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (silent) setRefreshing(true);
      else setState({ kind: "loading" });
      const result = await listLeads(
        workspace.id,
        {
          status: tab === "ALL" ? undefined : tab,
          source: source || undefined,
          owner,
          search,
        },
        page,
      );
      if (request !== latest.current) return;
      setRefreshing(false);
      if (result.ok) {
        const { items, total } = result.data;
        if (items.length === 0 && total > 0 && page > 0) {
          // The last page emptied (its leads were archived): step back to the new last page.
          setPage(Math.ceil(total / LEADS_PAGE_SIZE) - 1);
          return;
        }
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else if (silent) {
        setNotice(leadErrorMessage(result));
      } else {
        setState({ kind: "error", message: leadErrorMessage(result) });
      }
    },
    [workspace.id, tab, source, owner, search, page, router],
  );

  // The first load shows skeletons; later ones keep the toolbar (and the search focus) in place.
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
    setCustomers(result.ok ? result.data.filter((c) => !c.archived) : null);
  }, [workspace.id]);

  // Typing in the search box applies after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchText.trim();
      if (next === search) return;
      setSearch(next);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, search]);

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
    return leadErrorMessage(result);
  }

  async function save(values: LeadInput) {
    const result =
      mode.kind === "edit"
        ? await updateLead(workspace.id, mode.id, values)
        : await createLead(workspace.id, values);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  async function convert(customerId: string | undefined) {
    if (mode.kind !== "convert") return undefined;
    const result = await convertLead(workspace.id, mode.id, customerId);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  function startConvert(id: string) {
    setMode({ kind: "convert", id });
    setOpen(true);
    void loadCustomers();
  }

  async function archive(id: string) {
    setBusyId(id);
    setArchivingId(undefined);
    const failure = await settle(await archiveLead(workspace.id, id));
    if (failure) {
      setNotice(failure);
      await load(true);
    }
    setBusyId(undefined);
  }

  function narrow(change: () => void) {
    change();
    setPage(0);
    setOpen(false);
    setMode({ kind: "idle" });
    setArchivingId(undefined);
    setNotice(undefined);
  }

  function startCreate() {
    setMode({ kind: "create" });
    setOpen(true);
  }

  const heading = (subtitle?: string) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <CardTitle className="text-base">
        <h3>All leads</h3>
      </CardTitle>
      {subtitle ? (
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  );

  if (state.kind === "loading") {
    return (
      <Card className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <div
          role="status"
          aria-label="Loading leads"
          className="flex flex-col divide-y"
        >
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 px-4 py-4">
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="hidden h-4 w-32 md:block" />
              <Skeleton className="ml-auto hidden h-4 w-48 lg:block" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <CardContent className="flex flex-col items-start gap-4 p-4">
          <p role="alert" className="flex items-center gap-2 text-sm">
            <AlertCircle
              className="size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            {state.message}
          </p>
          <Button variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { items, total, counts } = state.data;
  const lastPage = Math.max(0, Math.ceil(total / LEADS_PAGE_SIZE) - 1);
  const editing =
    mode.kind === "edit" ? items.find((l) => l.id === mode.id) : undefined;
  const converting =
    mode.kind === "convert" ? items.find((l) => l.id === mode.id) : undefined;
  const formOpen =
    open && (mode.kind === "create" || !!editing || !!converting);
  const filtered = source !== "" || owner !== "" || search !== "";
  const ownerOptions = owners ?? [];

  /** The owner is shown only while they are still a member, so a removed member reads as unassigned. */
  const ownerOf = (lead: Lead) =>
    lead.ownerId && (owners === null || ownerEmails.has(lead.ownerId))
      ? (lead.ownerEmail ?? ownerEmails.get(lead.ownerId))
      : undefined;

  return (
    <Card animate className="w-full gap-0 py-0" aria-busy={refreshing}>
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        {heading(
          `${counts.all} ${counts.all === 1 ? "lead" : "leads"} in ${workspace.name}`,
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {writable ? (
            <Button onClick={startCreate}>
              <Plus aria-hidden="true" />
              Add lead
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        <SegmentedControl
          label="Lead status"
          value={tab}
          options={[
            { value: "ALL", label: "All", count: counts.all },
            { value: "NEW", label: "New", count: counts.new },
            { value: "CONTACTED", label: "Contacted", count: counts.contacted },
            { value: "QUALIFIED", label: "Qualified", count: counts.qualified },
            { value: "LOST", label: "Lost", count: counts.lost },
            {
              value: "CONVERTED",
              label: "Converted",
              count: counts.converted,
            },
          ]}
          onChange={(next) => narrow(() => setTab(next))}
        />
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <Input
            type="search"
            aria-label="Search leads"
            placeholder="Search leads"
            className="h-8 w-48 text-sm"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Select
            aria-label="Filter by source"
            className="h-8 w-40 text-sm"
            value={source}
            onChange={(e) =>
              narrow(() => setSource(e.target.value as LeadSource | ""))
            }
          >
            <option value="">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {sourceLabel(s)}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by owner"
            className="h-8 w-44 text-sm"
            value={owner}
            onChange={(e) => narrow(() => setOwner(e.target.value))}
          >
            <option value="">Anyone</option>
            <option value={UNASSIGNED}>Unassigned</option>
            {ownerOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.email}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {notice ? (
        <p
          role="alert"
          className="animate-fade-up m-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {notice}
        </p>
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
            mode.kind === "convert"
              ? `Convert ${converting?.name ?? ""}`
              : mode.kind === "edit"
                ? `Edit ${editing?.name ?? ""}`
                : "Add a lead"
          }
          description={
            mode.kind === "convert"
              ? "The lead becomes a contact and can no longer be edited."
              : "Track someone who may become a customer. Only the name and source are required."
          }
        >
          {mode.kind === "convert" && converting ? (
            <LeadConvertForm
              key={converting.id}
              leadName={converting.name}
              customerName={converting.company || converting.name}
              customers={customers}
              onSubmit={convert}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "create" ? (
            <LeadForm
              label="Add a lead"
              submitLabel="Add lead"
              owners={ownerOptions}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" && editing ? (
            <LeadForm
              key={editing.id}
              label={`Edit ${editing.name}`}
              submitLabel="Save changes"
              owners={ownerOptions}
              initial={editing}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      {items.length === 0 ? (
        <div
          role="status"
          className="flex flex-col items-center gap-3 px-4 py-14 text-center"
        >
          <span
            aria-hidden="true"
            className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground"
          >
            <Target className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium">
              {filtered || tab !== "ALL" ? "No matching leads" : "No leads yet"}
            </p>
            <p className="max-w-xs text-sm text-muted-foreground">
              {filtered || tab !== "ALL"
                ? "Try a different search, filter or status."
                : "Add the people who might become customers and follow them up."}
            </p>
          </div>
          {!filtered && tab === "ALL" && writable ? (
            <Button onClick={startCreate}>
              <Plus aria-hidden="true" />
              Add lead
            </Button>
          ) : null}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Lead</TableHead>
              <TableHead className="hidden md:table-cell">Company</TableHead>
              <TableHead className="hidden lg:table-cell">Source</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden lg:table-cell">Owner</TableHead>
              <TableHead className="hidden xl:table-cell">Created</TableHead>
              <TableHead className="w-28 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                ownerEmail={ownerOf(lead)}
                writable={writable}
                busy={busyId === lead.id}
                confirming={archivingId === lead.id}
                workspaceId={workspace.id}
                onConvert={() => startConvert(lead.id)}
                onEdit={() => {
                  setMode({ kind: "edit", id: lead.id });
                  setOpen(true);
                }}
                onAskArchive={() => setArchivingId(lead.id)}
                onCancelArchive={() => setArchivingId(undefined)}
                onArchive={() => void archive(lead.id)}
              />
            ))}
          </TableBody>
        </Table>
      )}
      {items.length > 0 ? (
        <nav
          aria-label="Lead pages"
          className="flex items-center justify-between gap-3 border-t px-4 py-3"
        >
          <span className="text-sm text-muted-foreground">
            Showing {page * LEADS_PAGE_SIZE + 1}-
            {page * LEADS_PAGE_SIZE + items.length} of {total}
          </span>
          <span className="flex gap-2">
            <Button
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page >= lastPage}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </span>
        </nav>
      ) : null}
    </Card>
  );
}

type LeadRowProps = {
  lead: Lead;
  workspaceId: string;
  onConvert: () => void;
  ownerEmail?: string;
  writable: boolean;
  busy: boolean;
  confirming: boolean;
  onEdit: () => void;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
};

/** One 32 px cell of the actions column, empty when the row has no such action. */
function ActionSlot({ children }: { children?: React.ReactNode }) {
  return (
    <span className="inline-grid size-8 place-items-center">{children}</span>
  );
}

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function LeadRow({
  lead,
  workspaceId,
  onConvert,
  ownerEmail,
  writable,
  busy,
  confirming,
  onEdit,
  onAskArchive,
  onCancelArchive,
  onArchive,
}: LeadRowProps) {
  const muted = <span className="text-muted-foreground">-</span>;
  return (
    <TableRow>
      <TableCell className="max-w-0 min-w-40">
        <p className="truncate font-medium">{lead.name}</p>
        {lead.email ? (
          <p className="truncate text-muted-foreground">{lead.email}</p>
        ) : null}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {lead.company || muted}
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        {sourceLabel(lead.source)}
      </TableCell>
      <TableCell>
        <Badge tone={STATUS_TONE[lead.status]}>
          {statusLabel(lead.status)}
        </Badge>
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        {ownerEmail ?? (
          <span className="text-muted-foreground">Unassigned</span>
        )}
      </TableCell>
      <TableCell className="hidden text-muted-foreground xl:table-cell">
        {dateFormat.format(new Date(lead.createdAt))}
      </TableCell>
      <TableCell className="text-right">
        {writable && confirming ? (
          <span
            role="group"
            aria-label={`Confirm archiving ${lead.name}`}
            className="inline-flex items-center gap-2"
          >
            <Button variant="destructive" loading={busy} onClick={onArchive}>
              Archive
            </Button>
            <Button variant="outline" onClick={onCancelArchive}>
              Cancel
            </Button>
          </span>
        ) : (
          // Three fixed slots (convert, edit or customers, archive) keep every row's icons in line.
          <span className="inline-flex items-center justify-end">
            <ActionSlot>
              {writable && canConvertLead(lead) ? (
                <Tooltip label="Convert to customer">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Convert ${lead.name}`}
                    onClick={onConvert}
                  >
                    <ArrowRightLeft />
                  </Button>
                </Tooltip>
              ) : null}
            </ActionSlot>
            <ActionSlot>
              {lead.status === "CONVERTED" ? (
                <Tooltip label="View customers">
                  <Link
                    href={`/workspaces/${workspaceId}/customers`}
                    aria-label={`View customers for ${lead.name}`}
                    className={buttonVariants({
                      variant: "ghost",
                      size: "icon",
                    })}
                  >
                    <UserSquare2 />
                  </Link>
                </Tooltip>
              ) : writable ? (
                <Tooltip label="Edit lead">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${lead.name}`}
                    onClick={onEdit}
                  >
                    <Pencil />
                  </Button>
                </Tooltip>
              ) : null}
            </ActionSlot>
            <ActionSlot>
              {writable ? (
                <Tooltip label="Archive lead">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Archive ${lead.name}`}
                    loading={busy}
                    onClick={onAskArchive}
                  >
                    <Archive />
                  </Button>
                </Tooltip>
              ) : null}
            </ActionSlot>
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}
