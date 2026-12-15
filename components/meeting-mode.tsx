"use client";

import { useEffect, useState } from "react";
import { ClipboardList, Heart, List, Megaphone, Mic, SquareCheck } from "lucide-react";
import { Heading } from "@/components/heading";
import {
  addLiveAction,
  addLiveAnnouncement,
  addLiveCareNote,
  editLiveAction,
  editLiveAnnouncement,
  editLiveCareNote,
  finishLiveMeeting,
  saveAgendaNote,
  removeLiveAction,
  removeLiveAnnouncement,
  removeLiveCareNote,
  saveMeetingText,
} from "@/app/(hub)/meeting/live-actions";
import { CalendarCheckBoard } from "@/components/calendar-check";
import { AutoSaveText } from "@/components/auto-save-text";
import type { ActionItem, AgendaItem, Announcement, CalendarCheck, CalendarEvent, CareNote, Meeting, Ministry, StaffMember } from "@/lib/data/types";
import { LIVE_POLL_MS, type LiveMeeting } from "@/lib/domain/meeting-live-view";
import { AnnouncementFields } from "@/components/announcement-fields";
import { AnnouncementSpots, spotsLeft } from "@/components/announcement-spots";
import { ANNOUNCE_CHANNELS, parseChannels } from "@/lib/domain/channels";
import { formatFriendly, meetingLabel, parseSheetDate, toInputDate } from "@/lib/domain/dates";
import { CARE_ACTIONS, careActionLabel } from "@/lib/domain/care";
import { meetingWhen } from "@/lib/domain/meeting-time";
import { oneAtATime } from "@/lib/one-at-a-time";

export function MeetingMode({
  meeting,
  initialItems,
  initialAnnouncements,
  initialCareNotes,
  initialAgenda,
  staff,
  ministries,
  calendarEvents,
  calendarChecks,
  todayLabel,
}: {
  meeting: Meeting;
  initialItems: ActionItem[];
  initialAnnouncements: Announcement[];
  initialCareNotes: CareNote[];
  initialAgenda: AgendaItem[];
  staff: StaffMember[];
  ministries: Ministry[];
  calendarEvents: CalendarEvent[];
  calendarChecks: CalendarCheck[];
  todayLabel: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [careNotes, setCareNotes] = useState(initialCareNotes);
  const [agenda, setAgenda] = useState(initialAgenda);
  const [careAction, setCareAction] = useState<string>("Call");
  const [formKey, setFormKey] = useState(0);
  const [status, setStatus] = useState(meeting.status);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const people = staff.filter((person) => person.active);

  useEffect(() => {
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/meeting/live", { cache: "no-store" });
        const body = (await response.json()) as LiveMeeting | { error: string };
        if (stopped || "error" in body || body.meeting?.id !== meeting.id) return;
        const incoming = body.agenda ?? [];
        setAgenda((current) => {
          const known = new Set(current.map((item) => item.id));
          const added = incoming.filter((item) => !known.has(item.id));
          return added.length ? [...current, ...added.map((item) => ({ ...item, meetingId: meeting.id, created: "" }))] : current;
        });
      } catch {
        // The next check will try again. Notes already on screen stay put.
      }
    }
    const timer = setInterval(check, LIVE_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [meeting.id]);

  async function remember(label: string, ok: boolean, error?: string) {
    if (!ok) {
      setMessage(error || "Could not save.");
      setSaved("");
      return;
    }
    setMessage("");
    setSaved(label);
  }

  return (
    <div className="stack">
      {message ? <p className="banner banner-error" role="alert">{message}</p> : null}
      {saved ? <p className="banner banner-ok" role="status">{saved}</p> : null}
      <section className="card tone-meeting">
        <div className="card-head">
          <Heading icon={ClipboardList}>{meeting.title}</Heading>
          <span>{meetingWhen(meeting)} · {meetingLabel({ date: meeting.date, status }, parseSheetDate(todayLabel) ?? new Date())}</span>
        </div>
        <p className="hint">Text boxes save as you type. Rows save when you press Enter. The staff can follow along under Meetings, Follow along live.</p>
      </section>

      <section className="card">
        <Heading icon={List}>Agenda</Heading>
        <p className="hint">Items staff sent in. Take notes under each one as you talk through it. New items show up on their own.</p>
        {agenda.length === 0 ? <p className="empty">None yet.</p> : agenda.map((item) => (
          <article key={item.id} className="item">
            <div>
              <h3>{item.title}</h3>
              <p className="meta"><span>{item.owner}</span></p>
              {item.details ? <p className="note">{item.details}</p> : null}
              <AutoSaveText
                label={`Notes for ${item.title}`}
                initial={item.notes}
                rows={3}
                save={(notes) => saveAgendaNote(item.id, notes)}
                onError={(error) => remember("", false, error)}
              />
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <Heading icon={Megaphone}>Announcements</Heading>
        <p className="hint">Each week has 2 stage spots, 3 newsletter spots, and 4 social spots.</p>
        <AnnouncementSpots
          rows={announcements}
          actions={(row) => (
            <div className="channel-row">
              {ANNOUNCE_CHANNELS.map((channel) => {
                const selected = parseChannels(row.channels);
                const on = selected.includes(channel);
                return (
                  <button
                    key={channel}
                    type="button"
                    className={on ? "chip chip-on" : "chip"}
                    aria-pressed={on}
                    aria-label={`${channel} for ${row.event}`}
                    onClick={async () => {
                      const next = on ? selected.filter((item) => item !== channel) : [...selected, channel];
                      const result = await editLiveAnnouncement(row.id, { channels: next.join(", ") });
                      if (!result.ok) return remember("", false, result.error);
                      setAnnouncements((current) => current.map((item) => item.id === row.id ? { ...item, channels: next.join(", ") } : item));
                      remember("Channels saved.", true);
                    }}
                  >
                    {channel}
                  </button>
                );
              })}
              <button
                className="btn btn-small"
                type="button"
                onClick={async () => {
                  const result = await removeLiveAnnouncement(row.id);
                  if (!result.ok) return remember("", false, result.error);
                  setAnnouncements((current) => current.filter((item) => item.id !== row.id));
                  remember("Announcement removed.", true);
                }}
              >
                Remove
              </button>
            </div>
          )}
        />
        <h3 className="add-heading">Add an announcement</h3>
        <form
          key={formKey}
          className="stack-form"
          onSubmit={oneAtATime(async (element) => {
            const form = new FormData(element);
            form.set("meetingId", meeting.id);
            const result = await addLiveAnnouncement(form);
            if (!result.ok) return remember("", false, result.error);
            setAnnouncements((current) => [...current, result.data]);
            setFormKey((value) => value + 1);
            remember("Announcement added.", true);
          })}
        >
          <AnnouncementFields ministries={ministries} spotsLeft={spotsLeft(announcements)} />
          <button className="btn btn-primary" type="submit">Add announcement</button>
        </form>
      </section>

      <section className="card">
        <Heading icon={Mic}>Speaker and Host</Heading>
        <div className="pair-grid">
          <AutoSaveText label="Speaker" rows={3} initial={meeting.speaker} save={(speaker) => saveMeetingText(meeting.id, { speaker })} onError={(error) => remember("", false, error)} />
          <AutoSaveText label="Host" rows={3} initial={meeting.host} save={(host) => saveMeetingText(meeting.id, { host })} onError={(error) => remember("", false, error)} />
        </div>
      </section>

      <section className="card">
        <Heading icon={Megaphone}>Communications Calendar</Heading>
        <CalendarCheckBoard
          events={calendarEvents}
          checks={calendarChecks}
          todayLabel={todayLabel}
          editable
          staff={staff}
          ministries={ministries}
          onMessage={(label, error) => remember(label, !error, error)}
        />
      </section>

      <section className="card tone-action">
        <Heading icon={SquareCheck}>Tasks</Heading>
        <form
          className="live-grid tasks"
          onSubmit={oneAtATime(async (element) => {
            const form = new FormData(element);
            const result = await addLiveAction({
              meetingId: meeting.id,
              action: String(form.get("action") ?? ""),
              owner: String(form.get("owner") ?? ""),
              due: String(form.get("due") ?? ""),
              ministry: String(form.get("ministry") ?? ""),
            });
            if (!result.ok) return remember("", false, result.error);
            setItems((current) => [result.data, ...current]);
            element.reset();
            element.querySelector<HTMLInputElement>('[name="action"]')?.focus();
            remember("Task added.", true);
          })}
        >
          <input name="action" required placeholder="What needs doing" aria-label="Task" />
          <select name="owner" aria-label="Assignee" defaultValue={people[0]?.name ?? ""}>
            {people.map((person) => (
              <option key={person.email} value={person.name}>{person.name}</option>
            ))}
          </select>
          <input name="due" type="date" aria-label="Due date" />
          <MinistryField ministries={ministries} />
          <button className="btn btn-primary" type="submit">Add</button>
        </form>
        {items.map((item) => (
          <LiveItem
            key={item.id}
            item={item}
            people={people}
            ministries={ministries}
            onChange={(next) => setItems((current) => current.map((row) => (row.id === next.id ? next : row)))}
            onRemove={() => setItems((current) => current.filter((row) => row.id !== item.id))}
            onError={(error) => remember("", false, error)}
            onSaved={(label) => remember(label, true)}
          />
        ))}
      </section>

      <section className="card">
        <Heading icon={Heart}>Care notes</Heading>
        <p className="hint">Everyone on staff can see these. Keep them to a name and the practical help.</p>
        <form
          className="live-grid care"
          onSubmit={oneAtATime(async (element) => {
            const form = new FormData(element);
            const result = await addLiveCareNote({
              meetingId: meeting.id,
              person: String(form.get("person") ?? ""),
              action: String(form.get("action") ?? ""),
              custom: String(form.get("custom") ?? ""),
              details: String(form.get("details") ?? ""),
              assignee: String(form.get("assignee") ?? ""),
            });
            if (!result.ok) return remember("", false, result.error);
            setCareNotes((current) => [result.data, ...current]);
            element.reset();
            setCareAction("Call");
            remember("Care note added.", true);
          })}
        >
          <input name="person" required placeholder="Name" aria-label="Person needing care" />
          <select name="action" aria-label="Care action" value={careAction} onChange={(event) => setCareAction(event.target.value)}>
            {CARE_ACTIONS.map((action) => (
              <option key={action} value={action}>{action}</option>
            ))}
          </select>
          {careAction === "Other" ? <input name="custom" required placeholder="What kind of help" aria-label="Other care action" /> : <input name="custom" type="hidden" value="" />}
          <input name="details" placeholder="Details" aria-label="Care details" />
          <select name="assignee" aria-label="Assigned staff" defaultValue="">
            <option value="">Unassigned</option>
            {people.map((person) => (
              <option key={person.email} value={person.name}>{person.name}</option>
            ))}
          </select>
          <button className="btn btn-primary" type="submit">Add</button>
        </form>
        {careNotes.map((note) => (
          <article key={note.id} className="item">
            <div>
              <h3>{note.person}</h3>
              <p className="meta">
                <span>{careActionLabel(note)}</span>
                {note.assignee ? <span>{note.assignee}</span> : <span>Unassigned</span>}
                <span className={note.done ? "chip chip-done" : "chip"}>{note.done ? "Done" : "Open"}</span>
              </p>
              {note.details ? <p className="note">{note.details}</p> : null}
            </div>
            <div className="button-row">
              <label className="checks">
                <input
                  type="checkbox"
                  checked={note.done}
                  onChange={async (event) => {
                    const done = event.target.checked;
                    const result = await editLiveCareNote(note.id, {
                      person: note.person,
                      action: note.action,
                      custom: note.custom,
                      details: note.details,
                      assignee: note.assignee,
                      done,
                    });
                    if (!result.ok) return remember("", false, result.error);
                    setCareNotes((current) => current.map((row) => (row.id === note.id ? result.data : row)));
                  }}
                  aria-label={`Done for ${note.person}`}
                />
                Done
              </label>
              <button
                className="btn btn-small"
                type="button"
                onClick={async () => {
                  const result = await removeLiveCareNote(note.id);
                  if (!result.ok) return remember("", false, result.error);
                  setCareNotes((current) => current.filter((row) => row.id !== note.id));
                  remember("Care note removed.", true);
                }}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </section>

      {([
        ["Prayer", "prayer", meeting.prayer],
        ["Celebrations", "wins", meeting.wins],
        ["Notes", "notes", meeting.notes],
      ] as const).map(([title, field, initial]) => (
        <section className="card" key={field}>
          <h2>{title}</h2>
          <AutoSaveText
            label={`${title}, saves as you type`}
            initial={initial}
            save={(value) => saveMeetingText(meeting.id, { [field]: value })}
            onError={(error) => remember("", false, error)}
          />
        </section>
      ))}

      <form
        onSubmit={oneAtATime(async () => {
          const result = await finishLiveMeeting(meeting.id);
          if (!result.ok) return remember("", false, result.error);
          setStatus(result.data.status);
          remember("Meeting complete. The recap is ready for staff chat when that is connected.", true);
        })}
      >
        <button className="btn btn-primary" type="submit" disabled={status === "Done"}>
          {status === "Done" ? "Meeting complete" : "Mark meeting complete"}
        </button>
      </form>
    </div>
  );
}

function MinistryField({ ministries }: { ministries: Ministry[] }) {
  if (ministries.length === 0) return <input name="ministry" placeholder="Ministry" aria-label="Ministry" />;
  return (
    <select name="ministry" aria-label="Ministry" defaultValue="">
      <option value="">Ministry</option>
      {ministries.map((row) => (
        <option key={row.ministry} value={row.ministry}>{row.ministry}</option>
      ))}
    </select>
  );
}

function LiveItem({
  item,
  people,
  ministries,
  onChange,
  onRemove,
  onError,
  onSaved,
}: {
  item: ActionItem;
  people: StaffMember[];
  ministries: Ministry[];
  onChange: (item: ActionItem) => void;
  onRemove: () => void;
  onError: (error: string) => void;
  onSaved: (label: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState(item.action);
  const [owner, setOwner] = useState(item.owner);
  const [due, setDue] = useState(toInputDate(item.due));
  const [ministry, setMinistry] = useState(item.ministry);

  if (!editing) {
    return (
      <article className="item">
        <div>
          <h3>{item.action}</h3>
          <p className="meta">
            <span>{item.owner}</span>
            {item.due ? <span>Due {formatFriendly(item.due)}</span> : null}
            {item.ministry ? <span>{item.ministry}</span> : null}
            <span>{item.status}</span>
          </p>
        </div>
        <div className="button-row">
          <button className="btn btn-small" type="button" onClick={() => setEditing(true)}>Edit</button>
          <button
            className="btn btn-small"
            type="button"
            onClick={async () => {
              const result = await removeLiveAction(item.id);
              if (!result.ok) return onError(result.error);
              onRemove();
              onSaved("Task removed.");
            }}
          >
            Remove
          </button>
        </div>
      </article>
    );
  }

  return (
    <form
      className="live-grid tasks"
      onSubmit={oneAtATime(async () => {
        const result = await editLiveAction(item.id, { action, owner, due, ministry });
        if (!result.ok) return onError(result.error);
        onChange({ ...item, action, owner, due, ministry });
        setEditing(false);
        onSaved("Task updated.");
      })}
    >
      <input aria-label="Task" value={action} onChange={(event) => setAction(event.target.value)} required />
      <select aria-label="Assignee" value={owner} onChange={(event) => setOwner(event.target.value)}>
        {people.map((person) => (
          <option key={person.email} value={person.name}>{person.name}</option>
        ))}
      </select>
      <input aria-label="Due date" type="date" value={due} onChange={(event) => setDue(event.target.value)} />
      {ministries.length === 0 ? (
        <input aria-label="Ministry" value={ministry} onChange={(event) => setMinistry(event.target.value)} />
      ) : (
        <select aria-label="Ministry" value={ministry} onChange={(event) => setMinistry(event.target.value)}>
          <option value="">Ministry</option>
          {ministries.map((row) => (
            <option key={row.ministry} value={row.ministry}>{row.ministry}</option>
          ))}
        </select>
      )}
      <button className="btn btn-primary" type="submit">Save</button>
    </form>
  );
}
