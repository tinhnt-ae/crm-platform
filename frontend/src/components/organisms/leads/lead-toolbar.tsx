import { cn } from "cn";

import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import { FILTER, RecordListToolbar } from "@/components/molecules/record-list";
import type { LeadList } from "@/components/organisms/leads/use-lead-list";
import {
  LEAD_SOURCES,
  sourceLabel,
  UNASSIGNED,
  type LeadPage,
  type LeadSource,
} from "@/lib/api/leads";

/** Organism: the status tabs, search box and filters of the leads page. */
export function LeadToolbar({
  list,
  counts,
  narrow,
}: {
  list: LeadList;
  counts: LeadPage["counts"];
  /** Runs a change of filter and goes back to the first page. */
  narrow: (change: () => void) => void;
}) {
  const {
    tab,
    setTab,
    source,
    setSource,
    owner,
    setOwner,
    searchText,
    setSearchText,
  } = list;
  const ownerOptions = list.owners ?? [];
  return (
    <RecordListToolbar
      tabs={
        <SegmentedControl
          variant="underline"
          label="Lead status"
          value={tab}
          options={[
            { value: "ALL", label: "All", count: counts.all },
            { value: "NEW", label: "New", count: counts.new },
            {
              value: "CONTACTED",
              label: "Contacted",
              count: counts.contacted,
            },
            {
              value: "QUALIFIED",
              label: "Qualified",
              count: counts.qualified,
            },
            { value: "LOST", label: "Lost", count: counts.lost },
            {
              value: "CONVERTED",
              label: "Converted",
              count: counts.converted,
            },
          ]}
          onChange={(next) => narrow(() => setTab(next))}
        />
      }
    >
      <Input
        type="search"
        aria-label="Search leads"
        placeholder="Search leads"
        className={cn(FILTER, "max-md:col-span-full md:w-48")}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
      />
      <Select
        aria-label="Filter by source"
        className={cn(FILTER, "md:w-40")}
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
        className={cn(FILTER, "md:w-44")}
        value={owner}
        onChange={(e) => narrow(() => setOwner(e.target.value))}
      >
        <option value="">All owners</option>
        <option value={UNASSIGNED}>Unassigned</option>
        {ownerOptions.map((o) => (
          <option key={o.id} value={o.id}>
            {o.email}
          </option>
        ))}
      </Select>
    </RecordListToolbar>
  );
}
