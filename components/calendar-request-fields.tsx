"use client";

import { useState } from "react";
import { CALENDAR_REPEATS, CALENDAR_REQUEST_TYPES, PUBLIC_CALENDAR_CHOICES, isNewEvent, type CalendarRequestType } from "@/lib/domain/calendar-request";

const TITLE_LABEL: Record<CalendarRequestType, { label: string; placeholder: string }> = {
  "Churchwide event": { label: "Event name", placeholder: "Christmas Eve services" },
  "Ministry event": { label: "Event name", placeholder: "Student lock-in" },
  "Room reservation": { label: "What is the room for", placeholder: "Women's Bible study" },
  "Change or cancel": { label: "Which event is changing", placeholder: "Men's breakfast" },
};

/**
 * The calendar request fields. The kind of request comes first, and the rest
 * follows it: a room reservation shows a room list to pick from, a new event
 * asks about the public calendar, and a change asks what is changing.
 */
export function CalendarRequestFields({ rooms, roomsFailed, today }: { rooms: string[]; roomsFailed: boolean; today: string }) {
  const [type, setType] = useState<CalendarRequestType>("Churchwide event");
  const [room, setRoom] = useState("");
  const typedRoom = room === "other" || rooms.length === 0;
  const title = TITLE_LABEL[type];

  return (
    <>
      <label className="field">What is this
        <select name="type" required value={type} onChange={(event) => setType(event.target.value as CalendarRequestType)}>
          {CALENDAR_REQUEST_TYPES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <label className="field">{title.label}<input name="title" required maxLength={200} placeholder={title.placeholder} /></label>
      <label className="field">Date<input type="date" name="date" required min={today} /></label>
      <label className="field">Start time<input type="time" name="start" step={300} /></label>
      <label className="field">End time<input type="time" name="end" step={300} /></label>
      <label className="checks"><input type="checkbox" name="allDay" value="yes" /> All day</label>

      {type === "Room reservation" ? (
        <>
          {rooms.length > 0 ? (
            <label className="field">Room
              {/* "Another room" is not a room name, so the list is left out of the form and the typed room is sent instead. */}
              <select name={room === "other" ? undefined : "rooms"} required value={room} onChange={(event) => setRoom(event.target.value)}>
                <option value="" disabled>Choose a room</option>
                {rooms.map((name) => <option key={name} value={name}>{name}</option>)}
                <option value="other">Another room or place</option>
              </select>
            </label>
          ) : null}
          {typedRoom ? (
            <label className="field">{rooms.length > 0 ? "Which room or place" : "Room"}
              {roomsFailed ? <span>the room list didn&apos;t load, so type it</span> : null}
              <input name="otherRoom" required maxLength={200} placeholder="Fellowship Hall" />
            </label>
          ) : (
            <label className="field">Another room too <span>optional</span>
              <input name="otherRoom" maxLength={200} placeholder="Kitchen" />
            </label>
          )}
        </>
      ) : type === "Change or cancel" ? null : (
        <label className="field">Where <span>optional, a room or a place off-site</span>
          <input name="otherRoom" maxLength={200} placeholder="Fellowship Hall" />
        </label>
      )}

      {type === "Change or cancel" ? null : (
        <label className="field">Repeats
          <select name="repeats" defaultValue="Just once">
            {CALENDAR_REPEATS.map((repeat) => <option key={repeat}>{repeat}</option>)}
          </select>
        </label>
      )}
      {isNewEvent(type) ? (
        <label className="field">Show it on the public church calendar?
          <select name="publicCalendar" defaultValue="Not sure">
            {PUBLIC_CALENDAR_CHOICES.map((choice) => <option key={choice}>{choice}</option>)}
          </select>
        </label>
      ) : null}
      {type === "Change or cancel" ? null : (
        <label className="field">Setup <span>optional</span>
          <textarea name="setup" maxLength={500} placeholder="Tables, chairs, screen, sound, kitchen" />
        </label>
      )}
      <label className="field">
        {type === "Change or cancel" ? "What is changing" : "Notes"}
        <span>{type === "Change or cancel" ? "the new date, time or room, or that it's canceled" : "optional"}</span>
        <textarea name="notes" maxLength={1000} required={type === "Change or cancel"} />
      </label>
    </>
  );
}
