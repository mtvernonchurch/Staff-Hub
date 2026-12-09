"use client";

import { useEffect, useState } from "react";
import { ClipboardList, Heart, Megaphone, Mic, NotebookPen, SquareCheck } from "lucide-react";
import { Heading } from "@/components/heading";
import { formatFriendly } from "@/lib/domain/dates";
import { meetingWhen } from "@/lib/domain/meeting-time";
import type { LiveMeeting } from "@/lib/meeting/live";

/** How often a follower's page checks for new notes. */
const CHECK_EVERY_MS = 8000;

function clock(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "America/Chicago" });
}

function Text({ value, empty }: { value: string; empty: string }) {
  return value.trim() ? <p className="live-text">{value}</p> : <p className="hint">{empty}</p>;
}

/**
 * The staff meeting for everyone on staff to follow along. It's read-only and
 * checks for new notes every few seconds while the page is open, until the
 * meeting is finished.
 */
export function MeetingLive({ initial }: { initial: LiveMeeting }) {
  const [live, setLive] = useState(initial);
  const [trouble, setTrouble] = useState("");
  const done = live.meeting?.status === "Done";

  useEffect(() => {
    if (done) return;
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/meeting/live", { cache: "no-store" });
        const body = (await response.json()) as LiveMeeting | { error: string };
        if (stopped) return;
        if ("error" in body) return setTrouble(body.error);
        setLive(body);
        setTrouble("");
      } catch {
        if (!stopped) setTrouble("Lost touch with the hub. It will keep trying.");
      }
    }
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [done]);

  const meeting = live.meeting;
  if (!meeting) {
    return (
      <section className="card">
        <p>This week&apos;s meeting isn&apos;t open yet. Once an admin opens Meeting mode, the notes show up here.</p>
      </section>
    );
  }
  const openTasks = live.tasks.filter((task) => task.status !== "Done");

  return (
    <div className="stack">
      <section className="card tone-meeting">
        <div className="card-head">
          <Heading icon={ClipboardList}>{meeting.title}</Heading>
          <span>{meetingWhen(meeting)}</span>
        </div>
        <p className={`live-badge${done ? " is-done" : ""}`}>
          {done ? "Meeting finished. These are the final notes." : `Live · updates on its own · last checked ${clock(live.checkedAt)}`}
        </p>
        {trouble ? <p className="hint" role="status">{trouble}</p> : null}
      </section>

      <section className="card">
        <Heading icon={Megaphone}>Announcements</Heading>
        {live.announcements.length ? (
          <ul className="live-list">
            {live.announcements.map((row) => (
              <li key={row.id}>
                <strong>{row.event}</strong>
                <span>{[row.ministry, row.date ? formatFriendly(row.date) : "", row.channels].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        ) : <p className="hint">None yet.</p>}
      </section>

      <section className="card">
        <Heading icon={Mic}>Speaker and Host</Heading>
        <div className="pair-grid">
          <div><h3 className="live-label">Speaker</h3><Text value={meeting.speaker} empty="Not filled in yet." /></div>
          <div><h3 className="live-label">Host</h3><Text value={meeting.host} empty="Not filled in yet." /></div>
        </div>
      </section>

      <section className="card">
        <Heading icon={SquareCheck}>Tasks from this meeting</Heading>
        {openTasks.length ? (
          <ul className="live-list">
            {openTasks.map((task) => (
              <li key={task.id}>
                <strong>{task.action}</strong>
                <span>{[task.owner, task.due ? `due ${formatFriendly(task.due)}` : ""].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        ) : <p className="hint">None yet.</p>}
      </section>

      <section className="card">
        <Heading icon={Heart}>Care notes</Heading>
        {live.care.length ? (
          <ul className="live-list">
            {live.care.map((note) => (
              <li key={note.id}>
                <strong>{note.action} for {note.person}{note.done ? " · done" : ""}</strong>
                <span>{note.assignee ? `${note.assignee} is on it` : "No one assigned yet"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="hint">None yet.</p>}
      </section>

      <section className="card">
        <Heading icon={Heart}>Prayer</Heading>
        <Text value={meeting.prayer} empty="Nothing yet." />
      </section>
      <section className="card">
        <Heading icon={Heart}>Celebrations</Heading>
        <Text value={meeting.wins} empty="Nothing yet." />
      </section>
      <section className="card">
        <Heading icon={NotebookPen}>Notes</Heading>
        <Text value={meeting.notes} empty="Nothing yet." />
      </section>
    </div>
  );
}
