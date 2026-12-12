import Link from "next/link";
import type { EventPlan } from "@/lib/data/types";
import {
  EVENT_STAGES,
  EVENT_STAGE_NOTES,
  eventWhen,
  flaggedNeeds,
  sortEventPlans,
  wrapUpDoneCount,
  type EventStage,
} from "@/lib/domain/event-plan";
import { statusTone } from "@/lib/domain/request-desk";

const ACTIVE = EVENT_STAGES.filter((stage) => stage !== "Canceled");

export function EventBoard({ plans }: { plans: EventPlan[] }) {
  const canceled = sortEventPlans(plans.filter((plan) => plan.status === "Canceled"));
  return (
    <div className="event-board">
      {ACTIVE.map((stage) => (
        <Stage key={stage} stage={stage} plans={sortEventPlans(plans.filter((plan) => plan.status === stage))} />
      ))}
      <section className="card">
        <h2>
          Canceled <span className="hint">{canceled.length}</span>
        </h2>
        <p className="hint">{EVENT_STAGE_NOTES.Canceled}</p>
        {canceled.length === 0 ? <p className="empty">No canceled events.</p> : <CardList plans={canceled} />}
      </section>
    </div>
  );
}

function Stage({ stage, plans }: { stage: EventStage; plans: EventPlan[] }) {
  return (
    <section className="card">
      <h2>
        {stage} <span className="hint">{plans.length}</span>
      </h2>
      <p className="hint">{EVENT_STAGE_NOTES[stage]}</p>
      {plans.length === 0 ? <p className="empty">Nothing in this stage.</p> : <CardList plans={plans} />}
    </section>
  );
}

function CardList({ plans }: { plans: EventPlan[] }) {
  return (
    <ul className="event-list">
      {plans.map((plan) => {
        const needs = flaggedNeeds(plan);
        const wrap = plan.status === "Wrap-Up / Done" ? `${wrapUpDoneCount(plan)} of 3 wrap-up items` : "";
        return (
          <li key={plan.id}>
            <Link href={`/requests/events/${plan.id}`} className="event-card">
              <div className="desk-row-top">
                <h3>{plan.name}</h3>
                <span className={`chip status-${statusTone(plan.status)}`}>{plan.status}</span>
              </div>
              <p className="event-when">{eventWhen(plan)}</p>
              <p className="meta">
                <span>{plan.lead}</span>
                <span>{plan.scope}</span>
                {wrap ? <span>{wrap}</span> : null}
              </p>
              {needs.length > 0 || plan.seniorPastor || plan.pastoralLeadership ? (
                <p className="need-row">
                  {needs.map((need) => (
                    <span key={need} className="chip chip-need">
                      {need}
                    </span>
                  ))}
                  {plan.seniorPastor ? <span className="chip chip-gov">Senior Pastor</span> : null}
                  {plan.pastoralLeadership ? <span className="chip chip-gov">Pastoral Leadership</span> : null}
                </p>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
