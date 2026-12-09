"use client";

import { useRef, useState } from "react";

type SaveResult = { ok: true } | { ok: false; error: string };
type State = "idle" | "waiting" | "saving" | "saved" | "error";

/** A pause in typing this long saves the text. Leaving the box saves it right away. */
const PAUSE_MS = 1200;

const WORDS: Record<State, string> = {
  idle: "",
  waiting: "Saving soon…",
  saving: "Saving…",
  saved: "Saved. The staff can see it.",
  error: "Not saved. It will try again when you type or leave the box.",
};

/**
 * A Meeting mode text box that saves itself while you type, so the staff
 * following along see the notes as they're taken. No Save button needed.
 */
export function AutoSaveText({
  label,
  initial,
  rows = 4,
  save,
  onError,
}: {
  label: string;
  initial: string;
  rows?: number;
  save: (value: string) => Promise<SaveResult>;
  onError: (message: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<State>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saved = useRef(initial);
  const waiting = useRef<string | null>(null);
  const busy = useRef(false);

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = waiting.current;
    if (next === null || busy.current) return;
    waiting.current = null;
    if (next === saved.current) return setState("saved");
    busy.current = true;
    setState("saving");
    const result = await save(next);
    busy.current = false;
    if (!result.ok) {
      waiting.current = waiting.current ?? next;
      setState("error");
      onError(result.error);
      return;
    }
    saved.current = next;
    // More typing came in while that saved: save it too.
    if (waiting.current !== null) {
      setState("waiting");
      timer.current = setTimeout(() => void flush(), PAUSE_MS);
    } else {
      setState("saved");
    }
  }

  return (
    <div className="auto-save">
      <label className="field">{label}
        <textarea
          rows={rows}
          value={value}
          onChange={(event) => {
            const next = event.target.value;
            setValue(next);
            waiting.current = next;
            setState("waiting");
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => void flush(), PAUSE_MS);
          }}
          onBlur={() => void flush()}
        />
      </label>
      <p className={`autosave-status${state === "error" ? " is-error" : ""}`} role={state === "error" ? "alert" : undefined}>
        {WORDS[state]}
      </p>
    </div>
  );
}
