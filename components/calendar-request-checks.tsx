"use client";

import { useEffect, useRef } from "react";

/**
 * Catches the calendar form's mistakes before it is sent, so nothing typed
 * is lost: missing or backwards times, a room reservation with no room, and
 * a change with no notes. The server checks the same rules again.
 * Checking All day clears and turns off the time boxes.
 */
export function CalendarRequestChecks() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    const input = (name: string) => form.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);
    const start = input("start") as HTMLInputElement | null;
    const end = input("end") as HTMLInputElement | null;
    const allDay = input("allDay") as HTMLInputElement | null;
    const otherRoom = input("otherRoom");
    const notes = input("notes");

    const syncAllDay = () => {
      const off = Boolean(allDay?.checked);
      for (const box of [start, end]) {
        if (!box) continue;
        box.disabled = off;
        box.required = !off;
        if (off) box.value = "";
      }
    };

    const check = (): HTMLInputElement | HTMLTextAreaElement | null => {
      for (const field of [end, otherRoom, notes]) field?.setCustomValidity("");
      const type = form.querySelector<HTMLInputElement>('[name="type"]:checked')?.value ?? "";
      if (!allDay?.checked && start?.value && end?.value && end.value <= start.value) {
        end.setCustomValidity("The end time needs to be after the start time.");
        return end;
      }
      const roomPicked = form.querySelectorAll('[name="rooms"]:checked').length > 0 || Boolean(otherRoom?.value.trim());
      if (type === "Room reservation" && !roomPicked && otherRoom) {
        otherRoom.setCustomValidity("Pick a room, or type one in.");
        return otherRoom;
      }
      if (type === "Change or cancel" && notes && !notes.value.trim()) {
        notes.setCustomValidity("Say what is changing.");
        return notes;
      }
      return null;
    };

    const onSubmit = (event: SubmitEvent) => {
      const bad = check();
      if (bad) {
        event.preventDefault();
        bad.reportValidity();
      }
    };
    const onInput = () => void check();

    syncAllDay();
    allDay?.addEventListener("change", syncAllDay);
    form.addEventListener("submit", onSubmit);
    form.addEventListener("input", onInput);
    form.addEventListener("change", onInput);
    return () => {
      allDay?.removeEventListener("change", syncAllDay);
      form.removeEventListener("submit", onSubmit);
      form.removeEventListener("input", onInput);
      form.removeEventListener("change", onInput);
    };
  }, []);

  return <span ref={marker} hidden />;
}
