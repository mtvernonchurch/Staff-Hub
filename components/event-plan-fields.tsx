"use client";

import { useState } from "react";
import {
  EVENT_SCOPES,
  EVENT_STAGES,
  EVENT_STAGE_NOTES,
  OFF_CAMPUS_SCOPE,
  PRIVACY_NOTE,
  QUARTERLY_PLAN_NOTE,
  SECURITY_HINT,
  TRIP_REMINDER,
  eventDateNotices,
  isEventStage,
} from "@/lib/domain/event-plan";

export type EventPlanFormState = {
  name: string;
  lead: string;
  scope: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  attendance: string;
  minors: string;
  purpose: string;
  seniorPastor: boolean;
  pastoralLeadership: boolean;
  room: boolean;
  roomNotes: string;
  production: boolean;
  productionNotes: string;
  childcare: boolean;
  childcareAges: string;
  security: boolean;
  securityNotes: string;
  food: boolean;
  foodNotes: string;
  budget: boolean;
  estimatedCost: string;
  budgetNotes: string;
  volunteers: boolean;
  volunteerNotes: string;
  registration: boolean;
  registrationFee: string;
  registrationCap: string;
  registrationNotes: string;
};

/** The stage select, with the note for the stage that is currently chosen. */
export function EventStageField({ status }: { status: string }) {
  const [stage, setStage] = useState(status);
  const note = isEventStage(stage) ? EVENT_STAGE_NOTES[stage] : "Choose the stage this event is in.";
  return (
    <>
      <label className="field">
        Stage
        <select name="status" value={stage} onChange={(event) => setStage(event.target.value)}>
          {!isEventStage(status) ? <option value={status}>{status}</option> : null}
          {EVENT_STAGES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">{note}</p>
    </>
  );
}

export function EventPlanFields({
  staff,
  today,
  initial,
  leadDefault = "",
  minDate,
}: {
  staff: { name: string; title: string }[];
  today: string;
  initial?: EventPlanFormState;
  /** Used when there is no saved plan yet. Falls back to the first active person. */
  leadDefault?: string;
  /** Set on a new plan so the date picker starts today. An existing plan can move earlier. */
  minDate?: string;
}) {
  const [scope, setScope] = useState(initial?.scope || "Ministry event");
  const [start, setStart] = useState(initial?.startDate ?? "");
  const [room, setRoom] = useState(initial?.room ?? false);
  const [production, setProduction] = useState(initial?.production ?? false);
  const [childcare, setChildcare] = useState(initial?.childcare ?? false);
  const [security, setSecurity] = useState(initial?.security ?? false);
  const [food, setFood] = useState(initial?.food ?? false);
  const [budget, setBudget] = useState(initial?.budget ?? false);
  const [volunteers, setVolunteers] = useState(initial?.volunteers ?? false);
  const [registration, setRegistration] = useState(initial?.registration ?? false);
  const notices = eventDateNotices(scope, start, today);
  const preferred = initial?.lead || leadDefault;
  const lead = staff.some((person) => person.name === preferred) ? preferred : staff[0]?.name ?? "";

  return (
    <>
      <p className="privacy-note">{PRIVACY_NOTE}</p>
      <label className="field">
        Event name
        <input name="name" required maxLength={160} defaultValue={initial?.name} placeholder="Student Night" />
      </label>
      <label className="field">
        Event Lead <span>one staff owner</span>
        <select name="lead" required defaultValue={lead}>
          {staff.map((person) => (
            <option key={person.name} value={person.name}>
              {person.title ? `${person.name} · ${person.title}` : person.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Event scope
        <select name="scope" required value={scope} onChange={(event) => setScope(event.target.value)}>
          {EVENT_SCOPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.value} ({item.weeks} weeks ahead)
            </option>
          ))}
        </select>
      </label>
      {scope === OFF_CAMPUS_SCOPE ? (
        <p className="lead-note" role="note">
          {TRIP_REMINDER}
        </p>
      ) : null}

      <p className="policy-note">{QUARTERLY_PLAN_NOTE}</p>
      <div className="pair-grid">
        <label className="field">
          Start date
          <input type="date" name="startDate" required min={minDate} value={start} onChange={(event) => setStart(event.target.value)} />
        </label>
        <label className="field">
          End date <span>blank if it is one day</span>
          <input type="date" name="endDate" defaultValue={initial?.endDate} />
        </label>
        <label className="field">
          Start time
          <input type="time" name="startTime" required step={300} defaultValue={initial?.startTime} />
        </label>
        <label className="field">
          End time
          <input type="time" name="endTime" required step={300} defaultValue={initial?.endTime} />
        </label>
      </div>
      {notices.length > 0 ? (
        <div className="lead-note" role="status">
          {notices.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      ) : null}

      <div className="pair-grid">
        <label className="field">
          Expected attendance
          <input name="attendance" type="number" required min={0} max={20000} step={1} defaultValue={initial?.attendance} />
        </label>
        <fieldset className="field">
          <legend>Minors attending</legend>
          <div className="checks">
            <label>
              <input type="radio" name="minors" value="Yes" required defaultChecked={initial?.minors === "Yes"} /> Yes
            </label>
            <label>
              <input type="radio" name="minors" value="No" required defaultChecked={initial?.minors === "No"} /> No
            </label>
          </div>
        </fieldset>
      </div>

      <label className="field">
        Purpose <span>who is it for, and what next step do we want them to take?</span>
        <textarea name="purpose" required maxLength={800} defaultValue={initial?.purpose} placeholder="Students in grades 6–12. The next step is to sign up for the retreat." />
      </label>

      <fieldset className="field">
        <legend>Governance</legend>
        <p className="hint">Check these when they apply. Do that check before you submit: a new church-wide event needs the Senior Pastor, and a Sunday change needs Pastoral Leadership.</p>
        <div className="checks">
          <label>
            <input type="checkbox" name="seniorPastor" value="yes" defaultChecked={initial?.seniorPastor} /> New church-wide event (Senior Pastor fit check)
          </label>
          <label>
            <input type="checkbox" name="pastoralLeadership" value="yes" defaultChecked={initial?.pastoralLeadership} /> Changes a Sunday service (Pastoral Leadership check)
          </label>
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>What this event needs</legend>
        <div className="checks">
          <label>
            <input type="checkbox" name="room" value="yes" checked={room} onChange={(event) => setRoom(event.target.checked)} /> Room / location and setup
          </label>
          <label>
            <input type="checkbox" name="production" value="yes" checked={production} onChange={(event) => setProduction(event.target.checked)} /> Production / A/V
          </label>
          <label>
            <input type="checkbox" name="childcare" value="yes" checked={childcare} onChange={(event) => setChildcare(event.target.checked)} /> Childcare
          </label>
          <label>
            <input type="checkbox" name="security" value="yes" checked={security} onChange={(event) => setSecurity(event.target.checked)} /> Security and Medical
          </label>
          <label>
            <input type="checkbox" name="food" value="yes" checked={food} onChange={(event) => setFood(event.target.checked)} /> Food / hospitality
          </label>
          <label>
            <input type="checkbox" name="budget" value="yes" checked={budget} onChange={(event) => setBudget(event.target.checked)} /> Estimated budget / cost
          </label>
          <label>
            <input type="checkbox" name="volunteers" value="yes" checked={volunteers} onChange={(event) => setVolunteers(event.target.checked)} /> Volunteer roles, shifts, and head count
          </label>
          <label>
            <input type="checkbox" name="registration" value="yes" checked={registration} onChange={(event) => setRegistration(event.target.checked)} /> Registration / Church Center
          </label>
        </div>
      </fieldset>

      {room ? (
        <label className="field">
          Location and setup
          <textarea name="roomNotes" required maxLength={1000} defaultValue={initial?.roomNotes} placeholder="Fellowship hall. 8 tables and 60 chairs." />
        </label>
      ) : null}
      {production ? (
        <label className="field">
          Production / A/V notes
          <textarea name="productionNotes" maxLength={1000} defaultValue={initial?.productionNotes} placeholder="Slides, a playlist, or a lyric video." />
        </label>
      ) : null}
      {childcare ? (
        <label className="field">
          Age groups <span>no child names</span>
          <input name="childcareAges" required maxLength={200} defaultValue={initial?.childcareAges} placeholder="Ages 0–5 and grades 1–5" />
        </label>
      ) : null}
      {security ? (
        <>
          <p className="hint">{SECURITY_HINT}</p>
          <label className="field">
            Security and Medical notes <span>optional</span>
            <textarea name="securityNotes" maxLength={1000} defaultValue={initial?.securityNotes} placeholder="About 120 people, open to the public, minors attending." />
          </label>
        </>
      ) : null}
      {food ? (
        <label className="field">
          Food / hospitality notes <span>optional</span>
          <textarea name="foodNotes" maxLength={1000} defaultValue={initial?.foodNotes} placeholder="Coffee and cookies for the lobby." />
        </label>
      ) : null}
      {budget ? (
        <>
          <label className="field">
            Estimated cost
            <input name="estimatedCost" required maxLength={40} defaultValue={initial?.estimatedCost} placeholder="400 or Not sure yet" />
          </label>
          <label className="field">
            Budget notes <span>optional</span>
            <textarea name="budgetNotes" maxLength={1000} defaultValue={initial?.budgetNotes} placeholder="What the cost covers." />
          </label>
        </>
      ) : null}
      {volunteers ? (
        <label className="field">
          Roles, shifts, and head count
          <textarea name="volunteerNotes" required maxLength={1000} defaultValue={initial?.volunteerNotes} placeholder="4 small-group leaders, 2 at check-in, 1 host." />
        </label>
      ) : null}
      {registration ? (
        <>
          <p className="hint">Fees go through Planning Center Registrations, never to a person. {PRIVACY_NOTE}</p>
          <div className="pair-grid">
            <label className="field">
              Fee <span>optional</span>
              <input name="registrationFee" maxLength={40} defaultValue={initial?.registrationFee} placeholder="75 or free" />
            </label>
            <label className="field">
              Cap <span>optional</span>
              <input name="registrationCap" type="number" min={1} max={20000} step={1} defaultValue={initial?.registrationCap} />
            </label>
          </div>
          <label className="field">
            Form notes <span>optional</span>
            <textarea name="registrationNotes" maxLength={1000} defaultValue={initial?.registrationNotes} placeholder="What the Church Center form should ask. No children's names." />
          </label>
        </>
      ) : null}
    </>
  );
}
