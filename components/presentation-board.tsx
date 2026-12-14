import Link from "next/link";
import type { PresentationRequest } from "@/lib/data/types";
import {
  PRESENTATION_BOARD_STAGES,
  PRESENTATION_STAGE_NOTES,
  presentationWhen,
  sortPresentations,
  type PresentationStage,
} from "@/lib/domain/presentation-request";
import { statusTone } from "@/lib/domain/request-desk";

export function PresentationBoard({ rows }: { rows: PresentationRequest[] }) {
  return (
    <div className="event-board">
      {PRESENTATION_BOARD_STAGES.map((stage) => (
        <Stage key={stage} stage={stage} rows={sortPresentations(rows.filter((row) => row.status === stage))} />
      ))}
    </div>
  );
}

function Stage({ stage, rows }: { stage: PresentationStage; rows: PresentationRequest[] }) {
  return (
    <section className="card">
      <h2>
        {stage} <span className="hint">{rows.length}</span>
      </h2>
      <p className="hint">{PRESENTATION_STAGE_NOTES[stage]}</p>
      {rows.length === 0 ? <p className="empty">Nothing in this stage.</p> : <CardList rows={rows} />}
    </section>
  );
}

function CardList({ rows }: { rows: PresentationRequest[] }) {
  return (
    <ul className="event-list">
      {rows.map((row) => {
        const asks = row.asks
          .split(",")
          .map((ask) => ask.trim())
          .filter(Boolean);
        return (
          <li key={row.id}>
            <Link href={`/requests/presentations/${row.id}`} className="event-card">
              <div className="desk-row-top">
                <h3>{row.organization}</h3>
                <span className={`chip status-${statusTone(row.status)}`}>{row.status}</span>
              </div>
              <p className="event-when">{presentationWhen(row)}</p>
              <p className="meta">
                <span>{row.contactName}</span>
                {row.stageMinutes ? <span>{row.stageMinutes} min presentation</span> : null}
                {row.status === "Approved" || row.status === "Scheduled" ? (
                  <span>{row.approvedMinutes ? `${row.approvedMinutes} min approved` : "Minutes not set"}</span>
                ) : null}
              </p>
              {asks.length > 0 || row.shortNotice ? (
                <p className="need-row">
                  {asks.map((ask) => (
                    <span key={ask} className="chip chip-need">
                      {ask}
                    </span>
                  ))}
                  {row.shortNotice ? <span className="chip chip-gov">Under 4 weeks</span> : null}
                </p>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
