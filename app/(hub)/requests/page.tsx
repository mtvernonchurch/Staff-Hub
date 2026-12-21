import Link from "next/link";
import { CalendarOff, CalendarPlus, CalendarRange, Inbox, Megaphone, Mic, Package, Palette, Settings, Share2, Wrench } from "lucide-react";
import { createRequestAction } from "@/app/(hub)/actions";
import {
  createCalendarRequestAction,
  createEventPlanAction,
  createGraphicsRequestAction,
  createMaintenanceRequestAction,
  createSocialRequestAction,
  createTimeAwayAction,
  setAwayApproverAction,
  setCalendarOwnerAction,
  setGraphicsOwnerAction,
  setMaintenanceOwnerAction,
  setSocialOwnerAction,
  setSupplyOwnerAction,
} from "@/app/(hub)/extra-actions";
import { DeskList } from "@/components/desk-list";
import { Heading } from "@/components/heading";
import { CalendarRequestChecks } from "@/components/calendar-request-checks";
import { CalendarRequestFields } from "@/components/calendar-request-fields";
import { NeededByField } from "@/components/needed-by-field";
import { StaffOptions } from "@/components/records";
import { Flash, PageHeader } from "@/components/ui";
import type { Ministry, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { chicagoToday, formatUsDate, toInputDate } from "@/lib/domain/dates";
import { GRAPHICS_PLACEMENTS } from "@/lib/domain/graphics-request";
import { namesMatch } from "@/lib/domain/people";
import { GENERAL_REQUEST_CHANNELS, deskRows } from "@/lib/domain/request-desk";
import { requireStaff } from "@/lib/session";
import { awayApprover, calendarOwner, graphicsOwner, maintenanceOwner, socialOwner, supplyOwner } from "@/lib/services/desk";
import { MAINTENANCE_URGENCY } from "@/lib/domain/maintenance-request";
import { SOCIAL_PLATFORMS } from "@/lib/domain/social-request";
import { loadRooms, type LoadResult } from "@/lib/pco/load";
import { SubmitButton } from "@/components/submit-button";
import { FileDrop } from "@/components/file-drop";
import { AwayFields } from "@/components/away-fields";
import { CopyLink } from "@/components/copy-link";
import { EventPlanFields } from "@/components/event-plan-fields";
import { eventPlanWaiting } from "@/lib/domain/event-plan";
import { PRESENT_PATH, canReviewPresentations } from "@/lib/domain/presentation-request";
import { siteUrl } from "@/lib/notify/config";
import { presentationReviewers } from "@/lib/services/presentation-requests";

export const metadata = { title: "Requests" };

type FormKind = "event" | "graphics" | "social" | "general" | "calendar" | "maintenance" | "supplies" | "away";

const CHOICES: { kind: FormKind; label: string; hint: string; icon: typeof Palette }[] = [
  { kind: "event", label: "Event Plan", hint: "A ministry, church-wide, or off-campus event for the Event Board", icon: CalendarRange },
  { kind: "graphics", label: "Graphics", hint: "A graphic, slide, video, or print piece made", icon: Palette },
  { kind: "social", label: "Social media post", hint: "A post on the church Facebook or Instagram", icon: Share2 },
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
  const [requests, graphics, away, plans, people, ministries, owner, suppliesOwner, calendarHandler, maintenanceHandler, socialHandler, approver, reviewers, rooms] = await Promise.all([
    store.listRequests(),
    store.listGraphicsRequests(),
    store.listTimeAway(),
    store.listEventPlans(),
    store.listStaff(),
    store.listMinistries(),
    graphicsOwner({ store }),
    supplyOwner({ store }),
    calendarOwner({ store }),
    maintenanceOwner({ store }),
    socialOwner({ store }),
    awayApprover({ store }),
    presentationReviewers(store),
    chosen === "calendar" || chosen === "maintenance" ? loadRooms() : Promise.resolve(null),
  ]);
  const rows = deskRows(requests, graphics, away, today, { awayApprover: approver, graphicsOwner: owner });
  const todayInput = toInputDate(formatUsDate(today));
  const waiting = rows.filter((row) => row.waitingOn(staff));
  const mine = rows.filter((row) => !row.finished && namesMatch(row.requestedBy, staff.name) && !waiting.includes(row));
  const others = rows.filter((row) => !row.finished && !namesMatch(row.requestedBy, staff.name) && !waiting.includes(row));
  const finished = rows.filter((row) => row.finished).slice(0, 10);
  const waitingPlans = plans.filter((plan) => eventPlanWaiting(plan, staff));
  const formUrl = `${siteUrl()}${PRESENT_PATH}`;
  const seesPresentations = canReviewPresentations(staff, reviewers);

  return (
    <>
      <PageHeader
        kicker="Requests"
        icon={Inbox}
        title="Ask for help"
        lede="An event plan, graphics, a social media post, the calendar, maintenance, office supplies, time away, the weekly email, a text, the website, or a Sunday announcement. One place, instead of a crowded inbox."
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
          {chosen === "event" ? <EventForm people={people} viewer={staff} today={todayInput} /> : null}
          {chosen === "general" ? <GeneralForm today={todayInput} /> : null}
          {chosen === "graphics" ? <GraphicsForm ministries={ministries} owner={owner} today={todayInput} requester={staff} /> : null}
          {chosen === "social" ? <SocialForm ministries={ministries} owner={socialHandler} today={todayInput} /> : null}
          {chosen === "calendar" ? <CalendarForm owner={calendarHandler} rooms={rooms} today={todayInput} /> : null}
          {chosen === "maintenance" ? <MaintenanceForm owner={maintenanceHandler} rooms={rooms} /> : null}
          {chosen === "supplies" ? <SupplyForm owner={suppliesOwner} today={todayInput} /> : null}
          {chosen === "away" ? <AwayForm people={people} approver={approver} viewer={staff} /> : null}
        </section>
      ) : null}

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <Heading icon={CalendarRange}>Event Board</Heading>
          <Link href="/requests/events">Open</Link>
        </div>
        <p className="hint">
          Event plans go here, from approval through wrap-up.{" "}
          {waitingPlans.length > 0
            ? `${waitingPlans.length} ${waitingPlans.length === 1 ? "needs" : "need"} you.`
            : "Nothing on the board needs you right now."}
        </p>
        {waitingPlans.length > 0 ? (
          <ul className="event-wait">
            {waitingPlans.map((plan) => (
              <li key={plan.id}>
                <Link href={`/requests/events/${plan.id}`}>{plan.name}</Link>
                <span>{plan.status}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <Heading icon={Mic}>Sunday Service Presentation</Heading>
          <Link href="/requests/presentations">Open</Link>
        </div>
        <p className="hint">
          {seesPresentations
            ? "Outside groups ask to present on a Sunday. Pastoral Leadership decides, including stage time."
            : "Share the public form with an outside group. Pastoral Leadership reviews what they send."}
        </p>
        <CopyLink url={formUrl} />
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Needs you</Heading>
        <DeskList rows={waiting} viewer={staff} empty="Nothing is waiting on you." returnTo="/requests" />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Sent by you</Heading>
        <p className="hint">Waiting on someone else. Each one leaves this list when it&apos;s done.</p>
        <DeskList rows={mine} viewer={staff} empty="Nothing you sent is still open." returnTo="/requests" />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Everyone else&apos;s open requests</Heading>
        <DeskList rows={others} viewer={staff} empty="No other open requests." returnTo="/requests" />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Recently finished</Heading>
        <details>
          <summary>Show the last {finished.length}</summary>
          <p className="hint">Done, approved, declined and withdrawn requests. They&apos;re off everyone&apos;s list and kept here for reference.</p>
          <DeskList rows={finished} viewer={staff} empty="None yet." />
        </details>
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
            <SubmitButton className="btn">Save owner</SubmitButton>
          </form>
        </section>
      ) : null}

      {isAdmin(staff) ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={Share2}>Who gets social media requests</Heading>
          <p className="hint">
            {socialHandler
              ? `New social media requests go to ${socialHandler}, and they get an alert.`
              : "No one is set yet, so social media requests go to every admin. Pick the person who posts for the church."}
          </p>
          <form action={setSocialOwnerAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/requests" />
            <label className="field">Social media owner
              <select name="owner" defaultValue={socialHandler}>
                <StaffOptions staff={people} />
              </select>
            </label>
            <SubmitButton className="btn">Save owner</SubmitButton>
          </form>
        </section>
      ) : null}

      {isAdmin(staff) ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={CalendarOff}>Who approves time away</Heading>
          <p className="hint">
            {approver
              ? `Time away requests go to ${approver} to approve. When ${approver} asks for time off, any other admin approves it. Approved time shows on the Calendar.`
              : "No one is set yet, so any admin can approve time away. Approved time shows on the Calendar."}
          </p>
          <form action={setAwayApproverAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/requests" />
            <label className="field">Time away approver
              <select name="owner" defaultValue={approver}>
                <StaffOptions staff={people} />
              </select>
            </label>
            <SubmitButton className="btn">Save approver</SubmitButton>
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
            <SubmitButton className="btn">Save owner</SubmitButton>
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
            <SubmitButton className="btn">Save owner</SubmitButton>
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
            <SubmitButton className="btn">Save owner</SubmitButton>
          </form>
        </section>
      ) : null}
    </>
  );
}

function EventForm({ people, viewer, today }: { people: StaffMember[]; viewer: StaffMember; today: string }) {
  const staff = people.filter((person) => person.active).map((person) => ({ name: person.name, title: person.title }));
  return (
    <form action={createEventPlanAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=event" />
      <p className="hint">
        This goes straight onto the <Link href="/requests/events">Event Board</Link>. A room or calendar change on its own still uses{" "}
        <Link href="/requests?new=calendar#new-request">Calendar or room</Link>. Do not promote the event or pay a deposit until it is on the calendar.
      </p>
      <EventPlanFields staff={staff} today={today} leadDefault={viewer.name} minDate={today} />
      <SubmitButton className="btn btn-primary">Submit event plan</SubmitButton>
    </form>
  );
}

function GeneralForm({ today }: { today: string }) {
  return (
    <form action={createRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=general" />
      <p className="hint">
        Need a graphic? <Link href="/requests?new=graphics#new-request">Use Graphics</Link>. A Facebook or Instagram post?{" "}
        <Link href="/requests?new=social#new-request">Use Social media post</Link>.
      </p>
      <label className="field">What is this about<input name="title" required maxLength={200} /></label>
      <label className="field">The details
        <textarea name="details" required maxLength={2000} placeholder="Date, time, place, audience, and the exact wording." />
      </label>
      <NeededByField today={today} />
      <FileDrop label="File" hint="optional, a graphic, slide or PDF to use (image or PDF, up to 4 MB)" />
      <label className="field">Link <span>optional, https</span><input name="link" placeholder="https://" /></label>
      <fieldset className="field">
        <legend>What do you need</legend>
        <div className="checks">
          {GENERAL_REQUEST_CHANNELS.map((channel) => (
            <label key={channel}><input type="checkbox" name="channels" value={channel} />{channel}</label>
          ))}
        </div>
      </fieldset>
      <SubmitButton className="btn btn-primary">Send request</SubmitButton>
    </form>
  );
}

function MinistrySelect({ ministries, required = true }: { ministries: Ministry[]; required?: boolean }) {
  if (ministries.length === 0) return <label className="field">Ministry <span>optional</span><input name="ministry" maxLength={120} /></label>;
  return (
    <label className="field">Ministry
      <select name="ministry" required={required} defaultValue="">
        <option value="" disabled={required}>{required ? "Choose" : "None"}</option>
        {ministries.map((row) => <option key={row.ministry}>{row.ministry}</option>)}
      </select>
    </label>
  );
}

function GraphicsForm({ ministries, owner, today, requester }: { ministries: Ministry[]; owner: string; today: string; requester: StaffMember }) {
  return (
    <form action={createGraphicsRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=graphics" />
      <p className="hint">
        {owner ? `${owner} is assigned this in the Hub.` : "An admin is assigned this in the Hub."} A file has to be an image or PDF under 4 MB,
        because that is as large as the site can accept. Put anything bigger in Google Drive and paste the link.
      </p>
      <label className="field">Your name <span>or a coworker&apos;s, if you&apos;re asking for them</span><input name="name" required maxLength={120} defaultValue={requester.name} /></label>
      <label className="field">Your email<input name="email" type="email" required maxLength={200} defaultValue={requester.email} /></label>
      <MinistrySelect ministries={ministries} required={false} />
      <label className="field">Event<input name="event" required maxLength={160} placeholder="Jingle Jam" /></label>
      <label className="field">What it&apos;s for<input name="purpose" required maxLength={200} placeholder="A square post and a Sunday slide" /></label>
      <label className="field">Event date <span>optional</span><input type="date" name="eventDate" /></label>
      <label className="field">Event time <span>optional</span><input name="eventTime" maxLength={40} placeholder="4:00 PM" /></label>
      <label className="field">Location <span>optional</span><input name="location" maxLength={160} placeholder="Worship room" /></label>
      <fieldset className="field">
        <legend>Where it will be used</legend>
        <div className="checks">
          {GRAPHICS_PLACEMENTS.map((item) => <label key={item}><input type="checkbox" name="placements" value={item} />{item}</label>)}
        </div>
      </fieldset>
      <NeededByField today={today} />
      <label className="field">Exact wording<textarea name="wording" maxLength={4000} placeholder="The words that should appear on the graphic." /></label>
      <FileDrop label="File" hint="optional, an image or PDF under 4 MB. Larger files need a Drive link below." />
      <label className="field">Reference links <span>optional, one https link per line</span><textarea name="links" placeholder="https://" /></label>
      <label className="field">Notes <span>optional</span><textarea name="notes" maxLength={2000} /></label>
      <SubmitButton className="btn btn-primary">Send graphics request</SubmitButton>
    </form>
  );
}

function SocialForm({ ministries, owner, today }: { ministries: Ministry[]; owner: string; today: string }) {
  return (
    <form action={createSocialRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=social" />
      <p className="hint">
        {owner ? `This goes to ${owner}, who posts for the church.` : "This goes to the admins."} Need a graphic made for it?{" "}
        <Link href="/requests?new=graphics#new-request">Send a Graphics request</Link> too.
      </p>
      <label className="field">What is the post about<input name="title" required maxLength={200} placeholder="Jingle Jam this Sunday" /></label>
      <MinistrySelect ministries={ministries} required={false} />
      <fieldset className="field">
        <legend>Where to post it</legend>
        <div className="checks">
          {SOCIAL_PLATFORMS.map((item, index) => <label key={item}><input type="checkbox" name="platforms" value={item} defaultChecked={index < 2} />{item}</label>)}
        </div>
      </fieldset>
      <NeededByField today={today} label="Post on" warnShort={false} />
      <label className="field">What it should say
        <textarea name="copy" required maxLength={2000} placeholder="The wording you'd like, or the facts: what, when, where, and how to sign up." />
      </label>
      <FileDrop label="Graphic or photo" hint="optional, drop in what to post (image or PDF, up to 4 MB)" />
      <label className="field">Or a link to it <span>optional, a Google Drive or https link</span>
        <input name="link" type="url" placeholder="https://" />
      </label>
      <SubmitButton className="btn btn-primary">Send social media request</SubmitButton>
    </form>
  );
}

function CalendarForm({ owner, rooms, today }: { owner: string; rooms: LoadResult<string[]> | null; today: string }) {
  return (
    <form action={createCalendarRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=calendar" />
      <CalendarRequestChecks />
      <p className="hint">
        {owner ? `This goes to ${owner}, who keeps the Planning Center calendar.` : "This goes to the admins."} Sending it does not
        book the room yet. You&apos;ll get an alert when it&apos;s on the calendar.
      </p>
      <CalendarRequestFields rooms={rooms && rooms.ok ? rooms.data : []} roomsFailed={Boolean(rooms && !rooms.ok)} today={today} />
      <FileDrop label="File" hint="optional, such as a flyer or room layout (image or PDF, up to 4 MB)" />
      <SubmitButton className="btn btn-primary">Send calendar request</SubmitButton>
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
      <FileDrop label="Photo" hint="optional, a picture of the problem (up to 4 MB)" />
      <label className="field">Or a photo link <span>optional, a Google Drive link to a picture</span>
        <input name="link" type="url" placeholder="https://" />
      </label>
      <SubmitButton className="btn btn-primary">Send maintenance request</SubmitButton>
    </form>
  );
}

function SupplyForm({ owner, today }: { owner: string; today: string }) {
  return (
    <form action={createRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=supplies" />
      <input type="hidden" name="channels" value="Office supplies" />
      <p className="hint">{owner ? `This goes to ${owner}, who places office orders.` : "This goes to the admins."}</p>
      <label className="field">What do you need<input name="title" required maxLength={200} placeholder="Copy paper and printer ink" /></label>
      <label className="field">Items and how many
        <textarea name="details" required maxLength={2000} placeholder="2 boxes copy paper. 1 black ink cartridge for the office printer." />
      </label>
      <NeededByField today={today} warnShort={false} />
      <label className="field">Where to buy it <span>optional, https link</span><input name="link" placeholder="https://" /></label>
      <FileDrop label="Picture or list" hint="optional, a photo of the item or a list (image or PDF, up to 4 MB)" />
      <SubmitButton className="btn btn-primary">Send order</SubmitButton>
    </form>
  );
}

function AwayForm({ people, approver, viewer }: { people: StaffMember[]; approver: string; viewer: StaffMember }) {
  const decider = approver && !namesMatch(approver, viewer.name) ? approver : "an admin";
  return (
    <form action={createTimeAwayAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=away" />
      <p className="hint">This goes to {decider} to approve. They can approve it or send it back with a note. Once it&apos;s approved, it shows on the hub&apos;s Calendar and the Staff Time Off Google calendar.</p>
      <AwayFields people={people} />
      <FileDrop label="File" hint="optional, such as a conference flyer or schedule (image or PDF, up to 4 MB)" />
      <SubmitButton className="btn btn-primary">Send for approval</SubmitButton>
    </form>
  );
}
