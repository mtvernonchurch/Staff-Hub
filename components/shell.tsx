import Link from "next/link";
import { Bell, Plus } from "lucide-react";
import { AccountMenu } from "@/components/account-menu";
import { Dock } from "@/components/tab-bar";
import { LOGO_URL } from "@/lib/brand";
import { dataMode } from "@/lib/config";
import type { StaffMember } from "@/lib/data/types";
import { greeting } from "@/lib/domain/dates";
import { firstName } from "@/lib/domain/people";

export function Shell({
  staff,
  people,
  preview,
  badges,
  children,
}: {
  staff: StaffMember;
  people: StaffMember[];
  preview: boolean;
  badges: { tasks: number; requests: number };
  children: React.ReactNode;
}) {
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="org-pill" aria-label="Staff Hub home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="org-logo" src={LOGO_URL} alt="" width={26} height={26} />
          <span className="org-name">Staff Hub</span>
        </Link>
        <div className="top-actions">
          <Link className="icon-btn icon-btn-primary" href="/requests" aria-label="Make a request" title="Make a request">
            <Plus aria-hidden size={20} strokeWidth={2.4} />
          </Link>
          <Link className="icon-btn" href="/notifications" aria-label="Alerts" title="Alerts">
            <Bell aria-hidden size={19} />
          </Link>
          <AccountMenu staff={staff} greeting={`${greeting()}, ${firstName(staff.name)}`} preview={preview} people={people} />
        </div>
      </header>
      <main className="main" id="main">
        {dataMode() === "mock" ? (
          <p className="preview-banner">Preview mode. These are sample people and sample records, not the church sheet.</p>
        ) : null}
        {children}
      </main>
      <Dock tasks={badges.tasks} requests={badges.requests} />
    </div>
  );
}
