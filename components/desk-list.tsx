import Link from "next/link";
import { StatusChip } from "@/components/status-chip";
import type { StaffMember } from "@/lib/data/types";
import { formatFriendly } from "@/lib/domain/dates";
import { namesMatch } from "@/lib/domain/people";
import { KIND_LABEL, type DeskRow } from "@/lib/domain/request-desk";

/** Requests of any kind, one row each, linking to the request. */
export function DeskList({ rows, viewer, empty }: { rows: DeskRow[]; viewer: StaffMember; empty: string }) {
  if (rows.length === 0) return <p className="empty">{empty}</p>;
  return (
    <div>
      {rows.map((row) => (
        <Link key={`${row.kind}-${row.id}`} href={row.href} className="meeting-link desk-row">
          <span className="desk-row-top">
            <strong>{row.title}</strong>
            <StatusChip status={row.status} />
          </span>
          <span>
            {KIND_LABEL[row.kind]} · {namesMatch(viewer.name, row.requestedBy) ? "You asked" : row.requestedBy}
            {row.when ? ` · ${row.when}` : ""}
            {row.shortNotice ? " · short notice" : ""}
            {row.hasFile ? " · file attached" : ""}
          </span>
          <span className="desk-row-sub">
            {row.handler ? `${row.handler} · ` : ""}
            {row.updated ? `Updated ${formatFriendly(row.updated)}` : ""}
          </span>
        </Link>
      ))}
    </div>
  );
}
