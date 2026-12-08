import Link from "next/link";
import { CalendarOff, CalendarPlus, Inbox, Megaphone, Package, Palette, Settings, Share2, Wrench } from "lucide-react";
import { createRequestAction } from "@/app/(hub)/actions";
import {
  createCalendarRequestAction,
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
import { AWAY_KINDS, GRAPHICS_FORM_NEEDS, GRAPHICS_PLATFORMS } from "@/lib/domain/desk";
import { namesMatch } from "@/lib/domain/people";
import { GENERAL_REQUEST_CHANNELS, deskRows } from "@/lib/domain/request-desk";
import { requireStaff } from "@/lib/session";
import { awayApprover, calendarOwner, graphicsOwner, maintenanceOwner, socialOwner, supplyOwner } from "@/lib/services/desk";
import { MAINTENANCE_URGENCY } from "@/lib/domain/maintenance-request";
import { SOCIAL_PLATFORMS } from "@/lib/domain/social-request";
import { loadRooms, type LoadResult } from "@/lib/pco/load";
import { SubmitButton } from "@/components/submit-button";
import { FileDrop } from "@/components/file-drop";

export const metadata = { title: "Requests" };

type FormKind = "graphics" | "social" | "general" | "calendar" | "maintenance" | "supplies" | "away";

const CHOICES: { kind: FormKind; label: string; hint: string; icon: typeof Palette }[] = [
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
  const [requests, graphics, away, people, ministries, owner, suppliesOwner, calendarHandler, maintenanceHandler, socialHandler, approver, rooms] = await Promise.all([
    store.listRequests(),
    store.listGraphicsRequests(),
    store.listTimeAway(),
    store.listStaff(),
    store.listMinistries(),
    graphicsOwner({ store }),
    supplyOwner({ store }),
    calendarOwner({ store }),
    maintenanceOwner({ store }),
    socialOwner({ store }),
    awayApprover({ store }),
    chosen === "calendar" || chosen === "maintenance" ? loadRooms() : Promise.resolve(null),
  ]);
  const rows = deskRows(requests, graphics, away, today, { awayApprover: approver });
  const todayInput = toInputDate(formatUsDate(today));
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
        lede="Graphics, a social media post, the calendar, maintenance, office supplies, time away, the weekly email, a text, the website, or a Sunday announcement. One place, instead of a crowded inbox."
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
          {chosen === "general" ? <GeneralForm today={todayInput} /> : null}
          {chosen === "graphics" ? <GraphicsForm ministries={ministries} owner={owner} today={todayInput} /> : null}
          {chosen === "social" ? <SocialForm ministries={ministries} owner={socialHandler} today={todayInput} /> : null}
          {chosen === "calendar" ? <CalendarForm owner={calendarHandler} rooms={rooms} today={todayInput} /> : null}
          {chosen === "maintenance" ? <MaintenanceForm owner={maintenanceHandler} rooms={rooms} /> : null}
          {chosen === "supplies" ? <SupplyForm owner={suppliesOwner} today={todayInput} /> : null}
          {chosen === "away" ? <AwayForm people={people} approver={approver} viewer={staff} /> : null}
        </section>
      ) : null}

      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Needs you</Heading>
        <DeskList rows={waiting} viewer={staff} empty="Nothing is waiting on you." />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Sent by you</Heading>
        <p className="hint">Waiting on someone else. Each one leaves this list when it&apos;s done.</p>
        <DeskList rows={mine} viewer={staff} empty="Nothing you sent is still open." />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Everyone else&apos;s open requests</Heading>
        <DeskList rows={others} viewer={staff} empty="No other open requests." />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={Inbox}>Recently finished</Heading>
        <details>
          <summary>Show the last {finished.length}</summary>
          <p className="hint">Done, declined and withdrawn requests. They&apos;re off everyone&apos;s list and kept here for reference.</p>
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

function GraphicsForm({ ministries, owner, today }: { ministries: Ministry[]; owner: string; today: string }) {
  return (
    <form action={createGraphicsRequestAction} className="stack-form">
      <input type="hidden" name="returnTo" value="/requests?new=graphics" />
      <p className="hint">
        {owner ? `This goes to ${owner}.` : "This goes to the admins."} Only need it posted on Facebook or Instagram?{" "}
        <Link href="/requests?new=social#new-request">Send a Social media post request</Link> too.
      </p>
      <MinistrySelect ministries={ministries} />
      <fieldset className="field">
        <legend>What&apos;s needed</legend>
        <div className="checks">
          {GRAPHICS_FORM_NEEDS.map((item) => <label key={item}><input type="checkbox" name="needed" value={item} />{item}</label>)}
        </div>
      </fieldset>
      <fieldset className="field">
        <legend>Where it will be used</legend>
        <div className="checks">
          {GRAPHICS_PLATFORMS.map((item) => <label key={item}><input type="checkbox" name="platforms" value={item} />{item}</label>)}
        </div>
      </fieldset>
      <label className="field">What it&apos;s for<input name="event" required maxLength={160} placeholder="Jingle Jam" /></label>
      <label className="field">Event date <span>optional, if it&apos;s for an event</span><input type="date" name="eventDate" /></label>
      <NeededByField today={today} />
      <label className="field">Description and copy<textarea name="description" required maxLength={2000} /></label>
      <FileDrop label="File" hint="optional, a logo, photo or example to work from (image or PDF, up to 4 MB)" />
      <label className="field">Links <span>optional, one https link per line</span><textarea name="links" placeholder="https://" /></label>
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
      <p className="hint">This goes to {decider} to approve. Once it&apos;s approved, it shows on the Calendar for the staff.</p>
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
      <FileDrop label="File" hint="optional, such as a conference flyer or schedule (image or PDF, up to 4 MB)" />
      <SubmitButton className="btn btn-primary">Send for approval</SubmitButton>
    </form>
  );
}
