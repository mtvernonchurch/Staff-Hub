import type { FormEvent } from "react";

const busy = new WeakSet<HTMLFormElement>();

/**
 * Wraps a form's submit handler so a second Enter or tap while the first save
 * is still running does nothing. One submit makes one row.
 */
export function oneAtATime(handler: (form: HTMLFormElement) => Promise<unknown>) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy.has(form)) return;
    busy.add(form);
    form.setAttribute("aria-busy", "true");
    try {
      await handler(form);
    } finally {
      busy.delete(form);
      form.removeAttribute("aria-busy");
    }
  };
}
