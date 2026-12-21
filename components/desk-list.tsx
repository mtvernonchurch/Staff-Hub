import Link from "next/link";
import { Check } from "lucide-react";
import { quickRequestAction } from "@/app/(hub)/extra-actions";
import { StatusChip } from "@/components/status-chip";
import { SubmitButton } from "@/components/submit-button";
import type { StaffMember } from "@/lib/data/types";
import { formatFriendly } from "@/lib/domain/dates";
import { namesMatch } from "@/lib/domain/people";
import { KIND_LABEL, type DeskRow } from "@/lib/domain/request-desk";

/**
 * Requests of any kind, one row each, linking to the request. With `returnTo`,
 * each row the viewer can finish or approve gets a one-tap check beside it.
 */
export function DeskList({
  rows,
  viewer,
  empty,
  returnTo,
}: {
  rows: DeskRow[];
  viewer: StaffMember;
  empty: string;
  /** Where a check sends you back to. Leave it out for a list without checks. */
  returnTo?: string;
}) {
  if (rows.length === 0) return <p className="empty">{empty}</p>;
  return (
    <div>
      {rows.map((row) => {
        const quick = returnTo ? row.quick(viewer) : null;
        return (
          <div key={`${row.kind}-${row.id}`} className={`desk-item${quick ? " has-check" : ""}`}>
            <Link href={row.href} className="meeting-link desk-row">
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
            {quick && returnTo ? (
              <form action={quickRequestAction} className="desk-check">
                <input type="hidden" name="returnTo" value={returnTo} />
                <input type="hidden" name="kind" value={row.kind} />
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="action" value={quick} />
                <SubmitButton
                  className={`check-pill${quick === "approve" ? " is-approve" : ""}`}
                  pendingLabel="…"
                  aria-label={`${quick === "approve" ? "Approve" : "Mark done"}: ${row.title}`}
                >
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                  <span>{quick === "approve" ? "Approve" : "Done"}</span>
                </SubmitButton>
              </form>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
