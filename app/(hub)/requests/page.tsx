import Link from "next/link";
import { CalendarOff, CalendarPlus, Inbox, Megaphone, Package, Palette, Settings, Wrench } from "lucide-react";
import { createRequestAction } from "@/app/(hub)/actions";
import {
  createCalendarRequestAction,
  createGraphicsRequestAction,
  createMaintenanceRequestAction,
  createTimeAwayAction,
  setCalendarOwnerAction,
  setGraphicsOwnerAction,
  setMaintenanceOwnerAction,
  setSupplyOwnerAction,
} from "@/app/(hub)/extra-actions";
import { Heading } from "@/components/heading";
import { CalendarRequestChecks } from "@/components/calendar-request-checks";
import { NeededByField } from "@/components/needed-by-field";
import { StaffOptions } from "@/components/records";
import { StatusChip } from "@/components/status-chip";
import { Flash, PageHeader } from "@/components/ui";
import type { Ministry, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { chicagoToday, formatFriendly, formatUsDate, toInputDate } from "@/lib/domain/dates";
import { AWAY_KINDS, GRAPHICS_NEEDS, GRAPHICS_PLATFORMS } from "@/lib/domain/desk";
import { namesMatch } from "@/lib/domain/people";
import { GENERAL_REQUEST_CHANNELS, KIND_LABEL, deskRows, type DeskRow } from "@/lib/domain/request-desk";
import { requireStaff } from "@/lib/session";
import { calendarOwner, graphicsOwner, maintenanceOwner, supplyOwner } from "@/lib/services/desk";
import { MAINTENANCE_URGENCY } from "@/lib/domain/maintenance-request";
import { CALENDAR_REPEATS, CALENDAR_REQUEST_TYPES, PUBLIC_CALENDAR_CHOICES } from "@/lib/domain/calendar-request";
import { loadRooms, type LoadResult } from "@/lib/pco/load";

export const metadata = { title: "Requests" };

type FormKind = "graphics" | "general" | "calendar" | "maintenance" | "supplies" | "away";

const CHOICES: { kind: FormKind; label: string; hint: string; icon: typeof Palette }[] = [
  { kind: "graphics", label: "Graphics or social post", hint: "Graphic, slide, video, print, Facebook or Instagram", icon: Palette },
  { kind: "general", label: "Email, text, website, or Sunday", hint: "The Weekly, a text blast, a web update, an announcement", icon: Megaphone },
  { kind: "calendar", label: "Calendar or room", hint: "A new event, a room reservation, or a change to one", icon: CalendarPlus },
  { kind: "maintenance", label: "Maintenance", hint: "Something broken, worn out, or unsafe", icon: Wrench },
  { kind: "supplies", label: "Office supplies", hint: "Paper, ink, cleaning, kitchen, anything the office orders", icon: Package },
  { kind: "away", label: "Time away", hint: "PTO, sick, personal, conference", icon: CalendarOff },
];

function formKind(value: string | undefined): FormKind | null {
  return CHOICES.find((choice) => choice.kind === value)?.kind ?? null;
}

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string; new?: string }>;
}) {
  const query = await searchParams;
  // After a successful send, close the form; after an error, keep it open.
  const chosen = query.notice ? null : formKind(query.new);
  const { staff, store } = await requireStaff();
  const today = chicagoToday();
  const [requests, graphics, away, people, ministries, owner, suppliesOwner, calendarHandler, maintenanceHandler, rooms] = await Promise.all([
    store.listRequests(),
    store.listGraphicsRequests(),
    store.listTimeAway(),
    store.listStaff(),
    store.listMinistries(),
    graphicsOwner({ store }),
    supplyOwner({ store }),
    calendarOwner({ store }),
    maintenanceOwner({ store }),
    chosen === "calendar" || chosen === "maintenance" ? loadRooms() : Promise.resolve(null),
  ]);
  const rows = deskRows(requests, graphics, away, today);
  const waiting = rows.filter((row) => row.waitingOn(staff));
  const mine = rows.filter((row) => !row.finished && namesMatch(row.requestedBy, staff.name) && !waiting.includes(row));
  const others = rows.filter((row) => !row.finished && !namesMatch(row.requestedBy, staff.name) && !waiting.includes(row));
  const finished = rows.filter((row) => row.finished).slice(0, 10);

  return (
    <>
      <PageHeader
        kicker="Requests"
        icon={Inbox}
        title="Ask for help"
        lede="Graphics, the calendar, maintenance, office supplies, time away, the weekly email, a text, the website, or a Sunday announcement. One place, instead of a crowded inbox."
      />
      <Flash error={query.error} notice={query.notice} />

      <section className="card" aria-labelledby="make-request">
        <h2 id="make-request" className="with-icon">
          <Inbox aria-hidden size={18} strokeWidth={2} />
          <span>Make a request</span>
        </h2>
        <p className="hint">Pick what you need. You&apos;ll get an alert when it moves.</p>
        <div className="choice-grid">
          {CHOICES.map((choice) => (
            <Link
              key={choice.kind}
              href={`/requests?new=${choice.kind}#new-request`}
              className={chosen === choice.kind ? "choice is-chosen" : "choice"}
              aria-current={chosen === choice.kind ? "true" : undefined}
            >
              <choice.icon aria-hidden size={22} />
              <strong>{choice.label}</strong>
              <span>{choice.hint}</span>
            </Link>
          ))}
        </div>
      </section>

      {chosen ? (
        <section className="card" id="new-request" style={{ marginTop: 16 }}>
          <div className="card-head">
            <h2>{CHOICES.find((choice) => choice.kind === chosen)?.label}</h2>
            <Link href="/requests">Cancel</Link>
          </div>
          {chosen === "general" ? <GeneralForm /> : null}
          {chosen === "graphics" ? <GraphicsForm ministries={ministries} owner={owner} today={today} /> : null}
          {chosen === "calendar" ? <CalendarForm owner={calendarHandler} rooms={rooms} today={today} /> : null}
          {chosen === "maintenance" ? <MaintenanceForm owner={maintenanceHandler} rooms={rooms} /> : null}
          {chosen === "supplies" ? <SupplyForm owner={suppliesOwner} /> : null}
          {chosen === "away" ? <AwayForm people={people} /> : null}
        </section>
      ) : null}

      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Needs you</Heading>
        <DeskList rows={waiting} viewer={staff} empty="Nothing is waiting on you." />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Your requests</Heading>
        <DeskList rows={mine} viewer={staff} empty="You have no open requests." />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Everyone else&apos;s open requests</Heading>
        <DeskList rows={others} viewer={staff} empty="No other open requests." />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Recently finished</Heading>
        <DeskList rows={finished} viewer={staff} empty="None yet." />
      </section>

      {isAdmin(staff) ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={Settings}>Who gets graphics requests</Heading>
          <p className="hint">
            {owner ? `New graphics requests go to ${owner}.` : "No one is set to receive these yet, so they go to every admin."} The name
            lives in Hub Settings, not in the app.
          </p>
          <form action={setGraphicsOwnerAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/requests" />
            <label className="field">Graphics owner
              <select name="owner" defaultValue={owner}>
                <StaffOptions staff={people} />
              </select>
            </label>
            <button className="btn" type="submit">Save owner</button>
          </form>
        </section>
      ) : null}

      {isAdmin(staff) ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={Package}>Who gets office supply orders</Heading>
          <p className="hint">
            {suppliesOwner
              ? `New office supply orders go to ${suppliesOwner}, and they get an alert.`
              : "No one is set yet, so supply orders go to every admin. Pick the office assistant here."}
          </p>
          <form action={setSupplyOwnerAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/requests" />
            <label className="field">Office supplies owner
              <select name="owner" defaultValue={suppliesOwner}>
                <StaffOptions staff={people} />
              </select>
            </label>
            <button className="btn" type="submit">Save owner</button>
          </form>
        </section>
      ) : null}

      {isAdmin(staff) ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={Wrench}>Who gets maintenance requests</Heading>
          <p className="hint">
            {maintenanceHandler
              ? `New maintenance requests go to ${maintenanceHandler}, who can assign each one to someone else from the request.`
              : "No one is set yet, so maintenance requests go to every admin."}
          </p>
          <form action={setMaintenanceOwnerAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/requests" />
            <label className="field">Maintenance owner
              <select name="owner" defaultValue={maintenanceHandler}>
                <StaffOptions staff={people} />
              </select>
            </label>
            <button className="btn" type="submit">Save owner</button>
          </form>
        </section>
      ) : null}

      {isAdmin(staff) ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={CalendarPlus}>Who gets calendar requests</Heading>
          <p className="hint">
            {calendarHandler
              ? `New calendar requests go to ${calendarHandler}, and they get an alert.`
              : "No one is set yet, so calendar requests go to every admin. Pick the person who keeps the Planning Center calendar."}
          </p>
          <form action={setCalendarOwnerAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/requests" />
            <label className="field">Calendar owner
              <select name="owner" defaultValue={calendarHandler}>
                <StaffOptions staff={people} />
              </select>
            </label>
            <button className="btn" type="submit">Save owner</button>
          </form>
        </section>
      ) : null}
    </>
  );
}

function DeskList({ rows, viewer, empty }: { rows: DeskRow[]; viewer: StaffMember; empty: string }) {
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

function GeneralForm() {
  return (
    <form action={createRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=general" />
      <p className="hint">
        Need a graphic or a social post? <Link href="/requests?new=graphics#new-request">Use Graphics or social post</Link> instead.
      </p>
      <label className="field">What is this about<input name="title" required maxLength={200} /></label>
      <label className="field">The details
        <textarea name="details" required maxLength={2000} placeholder="Date, time, place, audience, and the exact wording." />
      </label>
      <label className="field">Needed by<input type="date" name="neededBy" required /></label>
      <label className="field">Link <span>optional, https</span><input name="link" placeholder="https://" /></label>
      <fieldset className="field">
        <legend>What do you need</legend>
        <div className="checks">
          {GENERAL_REQUEST_CHANNELS.map((channel) => (
            <label key={channel}><input type="checkbox" name="channels" value={channel} />{channel}</label>
          ))}
        </div>
      </fieldset>
      <button className="btn btn-primary" type="submit">Send request</button>
    </form>
  );
}

function GraphicsForm({ ministries, owner, today }: { ministries: Ministry[]; owner: string; today: Date }) {
  return (
    <form action={createGraphicsRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=graphics" />
      <p className="hint">{owner ? `This goes to ${owner}.` : "This goes to the admins."}</p>
      <label className="field">Ministry
        <select name="ministry" required defaultValue="">
          <option value="" disabled>Choose</option>
          {ministries.map((row) => <option key={row.ministry}>{row.ministry}</option>)}
        </select>
      </label>
      <fieldset className="field">
        <legend>What&apos;s needed</legend>
        <div className="checks">
          {GRAPHICS_NEEDS.map((item) => <label key={item}><input type="checkbox" name="needed" value={item} />{item}</label>)}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>Platforms</legend>
        <div className="checks">
          {GRAPHICS_PLATFORMS.map((item) => <label key={item}><input type="checkbox" name="platforms" value={item} />{item}</label>)}
        </div>
      </fieldset>
      <label className="field">Event name<input name="event" required maxLength={160} /></label>
      <label className="field">Event date<input type="date" name="eventDate" required /></label>
      <NeededByField today={toInputDate(formatUsDate(today))} />
      <label className="field">Description and copy<textarea name="description" required maxLength={2000} /></label>
      <label className="field">Links <span>optional, one https link per line</span><textarea name="links" placeholder="https://" /></label>
      <button className="btn btn-primary" type="submit">Send graphics request</button>
    </form>
  );
}

function CalendarForm({ owner, rooms, today }: { owner: string; rooms: LoadResult<string[]> | null; today: Date }) {
  const roomNames = rooms && rooms.ok ? rooms.data : [];
  return (
    <form action={createCalendarRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=calendar" />
      <CalendarRequestChecks />
      <p className="hint">
        {owner ? `This goes to ${owner}, who keeps the Planning Center calendar.` : "This goes to the admins."} Sending it does not
        book the room yet. You&apos;ll get an alert when it&apos;s on the calendar.
      </p>
      <fieldset className="field">
        <legend>What is this</legend>
        <div className="checks">
          {CALENDAR_REQUEST_TYPES.map((type, index) => (
            <label key={type}><input type="radio" name="type" value={type} required defaultChecked={index === 0} />{type}</label>
          ))}
        </div>
      </fieldset>
      <label className="field">Event name<input name="title" required maxLength={200} placeholder="Student lock-in" /></label>
      <label className="field">Date<input type="date" name="date" required min={toInputDate(formatUsDate(today))} /></label>
      <label className="field">Start time<input type="time" name="start" step={300} /></label>
      <label className="field">End time<input type="time" name="end" step={300} /></label>
      <label className="checks"><input type="checkbox" name="allDay" value="yes" /> All day</label>
      {roomNames.length > 0 ? (
        <fieldset className="field">
          <legend>Rooms <span>pick any that you need</span></legend>
          <div className="checks">
            {roomNames.map((room) => <label key={room}><input type="checkbox" name="rooms" value={room} />{room}</label>)}
          </div>
        </fieldset>
      ) : null}
      <label className="field">
        {roomNames.length > 0 ? "Another room or place" : "Rooms or place"}
        <span>{roomNames.length > 0 ? "optional" : rooms && !rooms.ok ? "the room list didn't load, so type it" : "optional"}</span>
        <input name="otherRoom" maxLength={200} placeholder={roomNames.length > 0 ? "Off-site, or a room not listed" : "Fellowship Hall"} />
      </label>
      <label className="field">Repeats
        <select name="repeats" defaultValue="Just once">
          {CALENDAR_REPEATS.map((repeat) => <option key={repeat}>{repeat}</option>)}
        </select>
      </label>
      <label className="field">Show it on the public church calendar? <span>for new events</span>
        <select name="publicCalendar" defaultValue="Not sure">
          {PUBLIC_CALENDAR_CHOICES.map((choice) => <option key={choice}>{choice}</option>)}
        </select>
      </label>
      <label className="field">Setup <span>optional</span>
        <textarea name="setup" maxLength={500} placeholder="Tables, chairs, screen, sound, kitchen" />
      </label>
      <label className="field">Notes <span>optional, but say what&apos;s changing for a change or cancel</span>
        <textarea name="notes" maxLength={1000} />
      </label>
      <button className="btn btn-primary" type="submit">Send calendar request</button>
    </form>
  );
}

function MaintenanceForm({ owner, rooms }: { owner: string; rooms: LoadResult<string[]> | null }) {
  const roomNames = rooms && rooms.ok ? rooms.data : [];
  return (
    <form action={createMaintenanceRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=maintenance" />
      <p className="hint">
        {owner ? `This goes to ${owner}, who will fix it or pass it to the right person.` : "This goes to the admins."} For an
        emergency, like water pouring or someone hurt, call someone now, then send this so it&apos;s tracked.
      </p>
      <label className="field">What needs fixing<input name="title" required maxLength={200} placeholder="Kitchen sink is leaking" /></label>
      <label className="field">Where is it
        <input name="where" required maxLength={120} list="maintenance-rooms" placeholder="Fellowship Hall kitchen" />
        {roomNames.length > 0 ? (
          <datalist id="maintenance-rooms">
            {roomNames.map((room) => <option key={room} value={room} />)}
          </datalist>
        ) : null}
      </label>
      <fieldset className="field">
        <legend>How soon</legend>
        <div className="checks">
          {MAINTENANCE_URGENCY.map((item, index) => (
            <label key={item.value}><input type="radio" name="urgency" value={item.value} required defaultChecked={index === 1} />{item.label}</label>
          ))}
        </div>
      </fieldset>
      <label className="field">What&apos;s wrong
        <textarea name="details" required maxLength={1500} placeholder="What you saw, and anything you already tried." />
      </label>
      <label className="field">Photo link <span>optional, a Google Drive link to a picture</span>
        <input name="link" type="url" placeholder="https://" />
      </label>
      <button className="btn btn-primary" type="submit">Send maintenance request</button>
    </form>
  );
}

function SupplyForm({ owner }: { owner: string }) {
  return (
    <form action={createRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=supplies" />
      <input type="hidden" name="channels" value="Office supplies" />
      <p className="hint">{owner ? `This goes to ${owner}, who places office orders.` : "This goes to the admins."}</p>
      <label className="field">What do you need<input name="title" required maxLength={200} placeholder="Copy paper and printer ink" /></label>
      <label className="field">Items and how many
        <textarea name="details" required maxLength={2000} placeholder="2 boxes copy paper. 1 black ink cartridge for the office printer." />
      </label>
      <label className="field">Needed by<input type="date" name="neededBy" required /></label>
      <label className="field">Where to buy it <span>optional, https link</span><input name="link" placeholder="https://" /></label>
      <button className="btn btn-primary" type="submit">Send order</button>
    </form>
  );
}

function AwayForm({ people }: { people: StaffMember[] }) {
  return (
    <form action={createTimeAwayAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=away" />
      <label className="field">Type
        <select name="kind" required defaultValue="PTO/vacation">
          {AWAY_KINDS.map((kind) => <option key={kind}>{kind}</option>)}
        </select>
      </label>
      <label className="field">Start<input type="date" name="start" required /></label>
      <label className="field">End<input type="date" name="end" required /></label>
      <label className="checks"><input type="checkbox" name="halfDay" value="yes" /> Half day (uses the start date)</label>
      <label className="field">Who&apos;s covering <span>optional</span>
        <select name="coverage" defaultValue="">
          <option value="">No one named</option>
          <StaffOptions staff={people} />
        </select>
      </label>
      <label className="field">Notes <span>optional</span><textarea name="notes" maxLength={1000} /></label>
      <button className="btn btn-primary" type="submit">Send for approval</button>
    </form>
  );
}
