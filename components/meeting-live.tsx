"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, Heart, List, Megaphone, Mic, NotebookPen, SquareCheck } from "lucide-react";
import { Heading } from "@/components/heading";
import { formatFriendly } from "@/lib/domain/dates";
import { LIVE_POLL_MS, liveFollowStatus, type LiveMeeting } from "@/lib/domain/meeting-live-view";
import { meetingWhen } from "@/lib/domain/meeting-time";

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
export function MeetingLive({ initial, meetingId }: { initial: LiveMeeting; meetingId?: string }) {
  const router = useRouter();
  const [live, setLive] = useState(initial);
  const [trouble, setTrouble] = useState("");
  const status = liveFollowStatus(live.meeting);
  const done = Boolean(live.meeting) && !status.live;
  const wasOpen = useRef(Boolean(initial.meeting) && liveFollowStatus(initial.meeting).live);

  useEffect(() => {
    if (wasOpen.current && done) {
      wasOpen.current = false;
      router.refresh();
    }
  }, [done, router]);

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
        if (meetingId && body.meeting?.id !== meetingId) return;
        setLive(body);
        setTrouble("");
      } catch {
        if (!stopped) setTrouble("Lost touch with the hub. It will keep trying.");
      }
    }
    const timer = setInterval(check, LIVE_POLL_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [done, meetingId]);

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
        {meeting.attendees.trim() ? <p className="meta">{meeting.attendees}</p> : null}
        <p className={`live-badge${status.live ? "" : " is-done"}`}>{status.badge}</p>
        {status.recorder ? <p className="live-recorder">{status.recorder}</p> : null}
        <p className="hint">
          {status.live ? `Updates on its own · last checked ${clock(live.checkedAt)}` : "These are the final notes."}
        </p>
        {trouble ? <p className="hint" role="status">{trouble}</p> : null}
        {done ? (
          <p className="button-row no-print">
            <Link className="btn" href={`/meetings/${meeting.id}#print`}>Print this meeting</Link>
          </p>
        ) : null}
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
        <Heading icon={List}>Agenda</Heading>
        {live.agenda.length ? (
          <ul className="live-list">
            {live.agenda.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>{item.owner}</span>
                {item.details ? <p className="live-text">{item.details}</p> : null}
                {item.notes ? <p className="live-text">{item.notes}</p> : null}
              </li>
            ))}
          </ul>
        ) : <p className="hint">None yet.</p>}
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
        {meeting.care.trim() ? <p className="live-text">{meeting.care}</p> : null}
      </section>

      <section className="card">
        <Heading icon={Heart}>Prayer</Heading>
        <Text value={meeting.prayer} empty="Nothing yet." />
      </section>
      <section className="card">
        <Heading icon={Heart}>Celebrations</Heading>
        <Text value={meeting.wins} empty="Nothing yet." />
      </section>
      {meeting.lookahead.trim() ? (
        <section className="card">
          <Heading icon={NotebookPen}>Calendar look-ahead</Heading>
          <Text value={meeting.lookahead} empty="" />
        </section>
      ) : null}
      <section className="card">
        <Heading icon={NotebookPen}>Notes</Heading>
        <Text value={meeting.notes} empty="Nothing yet." />
      </section>
    </div>
  );
}
