"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { previewAsAction, signOutAction } from "@/app/sign-in/actions";
import type { StaffMember } from "@/lib/data/types";
import { SubmitButton } from "@/components/submit-button";

/** "Steven Holland" → "SH". */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]![0] ?? "";
  const last = parts.length > 1 ? parts.at(-1)![0] ?? "" : "";
  return `${first}${last}`.toUpperCase();
}

/**
 * The initials button in the top bar. Opens a small menu with the person's
 * name, Alert settings and Sign out (plus "Preview as" in preview mode).
 * Closes on a tap outside, on Escape, and when the page changes.
 */
export function AccountMenu({
  staff,
  greeting,
  preview,
  people,
}: {
  staff: StaffMember;
  greeting: string;
  preview: boolean;
  people: StaffMember[];
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const path = usePathname();

  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);

  useEffect(() => {
    const close = (event: Event) => {
      const details = menu.current;
      if (!details?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        details.open = false;
        details.querySelector("summary")?.focus();
        return;
      }
      if (event.target instanceof Node && !details.contains(event.target)) details.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details className="account" ref={menu}>
      <summary className="avatar-btn">
        <span aria-hidden>{initialsOf(staff.name)}</span>
        <span className="sr-only">Account menu for {staff.name}</span>
      </summary>
      <div className="account-menu">
        <p className="account-who">
          <strong>{staff.name}</strong>
          <span>{greeting}</span>
        </p>
        {preview ? (
          <form action={previewAsAction} className="account-preview">
            <label className="field">Preview as
              <select name="email" defaultValue={staff.email}>
                {people.map((person) => (
                  <option key={person.email} value={person.email}>{person.name}</option>
                ))}
              </select>
            </label>
            <SubmitButton className="btn btn-small">Switch</SubmitButton>
          </form>
        ) : null}
        <Link className="account-item" href="/notifications">Alert settings</Link>
        <form action={signOutAction}>
          <SubmitButton className="account-item" pendingLabel="Signing out…">Sign out</SubmitButton>
        </form>
      </div>
    </details>
  );
}
