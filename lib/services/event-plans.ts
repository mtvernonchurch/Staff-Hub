import type { EventPlan } from "@/lib/data/types";
import { chicagoToday, formatUsDate } from "@/lib/domain/dates";
import {
  eventPlanDraft,
  isEventStage,
  type EventPlanInput,
} from "@/lib/domain/event-plan";
import { namesMatch } from "@/lib/domain/people";
import { newId } from "@/lib/domain/ids";
import { HubError } from "@/lib/hub-error";
import { announce } from "@/lib/notify";
import { assertActive, type Deps } from "@/lib/services/hub";

async function activeLead(deps: Deps, name: string): Promise<string> {
  const staff = await deps.store.listStaff();
  const match = staff.filter((person) => person.active).find((person) => namesMatch(person.name, name));
  if (!match) throw new HubError("Choose an Event Lead from the staff list.");
  return match.name;
}

/** Saves a new Event Plan on the Event Board, waiting for approval. */
export async function createEventPlan(deps: Deps, input: EventPlanInput): Promise<EventPlan> {
  assertActive(deps.actor);
  const today = deps.today ?? chicagoToday();
  const draft = eventPlanDraft(input, today);
  const lead = await activeLead(deps, draft.lead);
  const row: EventPlan = {
    ...draft,
    lead,
    id: newId("evt"),
    requestedBy: deps.actor.name,
    status: "Submitted / Needs Approval",
    thankTeam: false,
    receiptsIn: false,
    recapSaved: false,
    created: formatUsDate(today),
    updated: formatUsDate(today),
  };
  await deps.store.createEventPlan(row);
  await announce(deps, { type: "event.created", plan: row });
  return row;
}

export type EventPlanUpdate = EventPlanInput & {
  status: string;
  thankTeam: boolean;
  receiptsIn: boolean;
  recapSaved: boolean;
};

/** Updates the plan, its stage, or the wrap-up checklist. Any active staff member can save it. */
export async function updateEventPlan(deps: Deps, id: string, input: EventPlanUpdate): Promise<EventPlan> {
  assertActive(deps.actor);
  const existing = await deps.store.getEventPlan(id);
  if (!existing) throw new HubError("That event plan is no longer on the board.");
  if (!isEventStage(input.status)) throw new HubError("That is not an event stage.");
  const today = deps.today ?? chicagoToday();
  const draft = eventPlanDraft(input, today, { allowPast: true });
  const lead = await activeLead(deps, draft.lead);
  const next: EventPlan = {
    ...existing,
    ...draft,
    lead,
    status: input.status,
    thankTeam: input.thankTeam,
    receiptsIn: input.receiptsIn,
    recapSaved: input.recapSaved,
    updated: formatUsDate(today),
  };
  await deps.store.updateEventPlan(id, next);
  if (next.status !== existing.status) await announce(deps, { type: "event.updated", before: existing, after: next });
  return next;
}
