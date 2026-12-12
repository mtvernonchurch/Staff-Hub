import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarRange } from "lucide-react";
import { updateEventPlanAction } from "@/app/(hub)/extra-actions";
import { EventPlanFields, EventStageField } from "@/components/event-plan-fields";
import { SubmitButton } from "@/components/submit-button";
import { Flash, PageHeader } from "@/components/ui";
import {
  EVENT_STAGE_NOTES,
  REGISTRANT_NOTE,
  WRAP_UP_ITEMS,
  eventNeedDetails,
  eventWhen,
  toEventPlanForm,
} from "@/lib/domain/event-plan";
import { chicagoToday, formatFriendly, formatUsDate, toInputDate } from "@/lib/domain/dates";
import { statusTone } from "@/lib/domain/request-desk";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Event Plan" };

export default async function EventPlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { store } = await requireStaff();
  const [plan, people] = await Promise.all([store.getEventPlan(id), store.listStaff()]);
  if (!plan) notFound();
  const staff = people.filter((person) => person.active).map((person) => ({ name: person.name, title: person.title }));
  if (plan.lead && !staff.some((person) => person.name === plan.lead)) {
    staff.unshift({ name: plan.lead, title: "not on the active list" });
  }
  const needs = eventNeedDetails(plan);
  const returnTo = `/requests/events/${plan.id}`;

  return (
    <>
      <PageHeader kicker="Event Board" icon={CalendarRange} title={plan.name} lede={eventWhen(plan)} />
      <Flash error={query.error} notice={query.notice} />
      <p className="button-row">
        <Link href="/requests/events">Back to the Event Board</Link>
      </p>

      <section className="card">
        <div className="desk-row-top">
          <h2>Details</h2>
          <span className={`chip status-${statusTone(plan.status)}`}>{plan.status}</span>
        </div>
        <dl className="detail-list">
          <div>
            <dt>Event Lead</dt>
            <dd>{plan.lead}</dd>
          </div>
          <div>
            <dt>Submitted by</dt>
            <dd>{plan.requestedBy}</dd>
          </div>
          <div>
            <dt>Scope</dt>
            <dd>{plan.scope}</dd>
          </div>
          <div>
            <dt>Expected attendance</dt>
            <dd>{plan.attendance || "—"}</dd>
          </div>
          <div>
            <dt>Minors attending</dt>
            <dd>{plan.minors || "—"}</dd>
          </div>
          <div>
            <dt>Purpose</dt>
            <dd>{plan.purpose}</dd>
          </div>
          <div>
            <dt>Governance</dt>
            <dd>
              {plan.seniorPastor || plan.pastoralLeadership ? (
                <span className="need-row">
                  {plan.seniorPastor ? <span className="chip chip-gov">Senior Pastor</span> : null}
                  {plan.pastoralLeadership ? <span className="chip chip-gov">Pastoral Leadership</span> : null}
                </span>
              ) : (
                "None flagged"
              )}
            </dd>
          </div>
          <div>
            <dt>Needs</dt>
            <dd>
              {needs.length === 0 ? (
                "None flagged"
              ) : (
                <ul className="need-details">
                  {needs.map((need) => (
                    <li key={need.label}>
                      <strong>{need.label}</strong>
                      {need.detail ? <span>{need.detail}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
          <div>
            <dt>Wrap-up</dt>
            <dd>
              <ul className="need-details">
                {WRAP_UP_ITEMS.map((item) => (
                  <li key={item.key}>
                    <strong>{plan[item.key] ? "Done" : "Open"}</strong>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Updated</dt>
            <dd>{plan.updated ? formatFriendly(plan.updated) : formatFriendly(plan.created)}</dd>
          </div>
        </dl>
        {plan.status === "Canceled" ? <p className="hint">{EVENT_STAGE_NOTES.Canceled}</p> : null}
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <h2>Update this plan</h2>
        <p className="hint">{REGISTRANT_NOTE}</p>
        <form action={updateEventPlanAction} className="stack-form">
          <input type="hidden" name="id" value={plan.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <EventPlanFields staff={staff} today={toInputDate(formatUsDate(chicagoToday()))} initial={toEventPlanForm(plan)} />
          <EventStageField status={plan.status} />
          <fieldset className="field">
            <legend>Wrap-up checklist</legend>
            <div className="checks">
              {WRAP_UP_ITEMS.map((item) => (
                <label key={item.key}>
                  <input type="checkbox" name={item.key} value="yes" defaultChecked={plan[item.key]} /> {item.label}
                </label>
              ))}
            </div>
          </fieldset>
          <SubmitButton className="btn btn-primary">Save event plan</SubmitButton>
        </form>
      </section>
    </>
  );
}
