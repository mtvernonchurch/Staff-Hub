"use client";

import { useState } from "react";
import type { ActionItem, AgendaItem, CareNote, Meeting, MinistryUpdate } from "@/lib/data/types";
import { formatFriendly } from "@/lib/domain/dates";
import { buildMeetingPrint } from "@/lib/domain/meeting-print";

/**
 * Print button and the paper layout for a finished meeting.
 * Care notes are left out until someone checks the box. They are visible to
 * staff in the hub, but a printed copy is easy to leave behind.
 */
export function MeetingPrint({
  meeting,
  tasks,
  careNotes,
  updates,
  agenda = [],
}: {
  meeting: Meeting;
  tasks: ActionItem[];
  careNotes: CareNote[];
  updates: MinistryUpdate[];
  agenda?: AgendaItem[];
}) {
  const [includeCare, setIncludeCare] = useState(false);
  const printed = buildMeetingPrint({ meeting, tasks, careNotes, updates, agenda, includeCare });

  return (
    <>
      <div className="no-print print-toolbar" id="print">
        <button type="button" className="btn" onClick={() => window.print()}>
          Print
        </button>
        <label className="checks">
          <input
            type="checkbox"
            checked={includeCare}
            onChange={(event) => setIncludeCare(event.target.checked)}
          />
          Include care notes
        </label>
        <p className="hint">
          {includeCare
            ? "Care notes will be on the printed page."
            : "Care notes stay off the printed page. A paper copy can be left behind, and these notes name people."}
        </p>
      </div>
      <article className="print-only print-sheet">
        <p className="print-kicker">MV Staff Hub · Staff meeting</p>
        <h1>{printed.title}</h1>
        <p className="print-when">{printed.when}</p>
        {printed.recordedBy ? <p className="print-meta">Recorded by {printed.recordedBy}</p> : null}
        {printed.attendees ? (
          <section>
            <h2>Attendees</h2>
            <p>{printed.attendees}</p>
          </section>
        ) : null}
        <PrintText title="Prayer" body={printed.prayer} />
        <PrintText title="Celebrations" body={printed.wins} />
        <PrintText title="Speaker" body={printed.speaker} />
        <PrintText title="Host" body={printed.host} />
        <PrintText title="Calendar look-ahead" body={printed.lookahead} />
        {printed.updates.length ? (
          <section>
            <h2>Ministry updates</h2>
            {printed.updates.map((row, index) => (
              <div key={`${row.ministry}-${index}`} className="print-item">
                <h3>{row.ministry}</h3>
                {row.body ? <p>{row.body}</p> : null}
              </div>
            ))}
          </section>
        ) : null}
        <PrintText title="Notes" body={printed.notes} />
        {printed.agenda.length ? (
          <section>
            <h2>Agenda</h2>
            {printed.agenda.map((item, index) => (
              <div key={`${item.title}-${index}`} className="print-item">
                <h3>{item.title}</h3>
                <p className="print-meta">{item.owner}</p>
                {item.details ? <p>{item.details}</p> : null}
                {item.notes ? <p>{item.notes}</p> : null}
              </div>
            ))}
          </section>
        ) : null}
        <section>
          <h2>Action items</h2>
          {printed.tasks.length ? (
            <ul className="print-tasks">
              {printed.tasks.map((task) => (
                <li key={`${task.action}-${task.owner}-${task.due}`}>
                  <strong>{task.action}</strong>
                  <span>
                    {[task.owner, task.due ? `due ${formatFriendly(task.due)}` : "", task.status === "Done" ? "Done" : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No action items.</p>
          )}
        </section>
        {printed.careUpdate || printed.careNotes.length ? (
          <section>
            <h2>Care notes</h2>
            {printed.careUpdate ? <p>{printed.careUpdate}</p> : null}
            {printed.careNotes.length ? (
              <ul className="print-tasks">
                {printed.careNotes.map((note) => (
                  <li key={note.label}>
                    <strong>
                      {note.label}
                      {note.done ? " · done" : ""}
                    </strong>
                    <span>{[note.assignee ? `${note.assignee} is on it` : "", note.details].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </article>
    </>
  );
}

function PrintText({ title, body }: { title: string; body: string }) {
  if (!body) return null;
  return (
    <section>
      <h2>{title}</h2>
      <p>{body}</p>
    </section>
  );
}
