"use client";

import { useState } from "react";

const DAY = 86_400_000;

/**
 * A date box with a "No specific date" choice. Ticking it clears the date
 * and sends none, so a request without a deadline is a choice, not a mistake.
 */
export function NeededByField({
  today,
  label = "Needed by",
  name = "neededBy",
  warnShort = true,
}: {
  today: string;
  label?: string;
  name?: string;
  /** Warn when the date is less than 7 days away. */
  warnShort?: boolean;
}) {
  const [value, setValue] = useState("");
  const [none, setNone] = useState(false);
  const warn = warnShort && !none && value !== "" && new Date(`${value}T00:00:00Z`).getTime() < new Date(`${today}T00:00:00Z`).getTime() + 7 * DAY;
  return (
    <div className="date-or-none">
      <label className="field">{label}
        <input
          type="date"
          name={name}
          min={today}
          required={!none}
          disabled={none}
          value={none ? "" : value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      <label className="checks">
        <input type="checkbox" checked={none} onChange={(event) => setNone(event.target.checked)} /> No specific date
      </label>
      {warn ? <p className="hint warn">This is less than 7 days away. Say so in the description if it really cannot wait.</p> : null}
    </div>
  );
}
