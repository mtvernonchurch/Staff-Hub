import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import {
  HomeAnnouncementsSection,
  HomeBudgets,
  HomeCalendarSection,
  HomeCheckIns,
  HomeNeedsYou,
  HomePins,
  HomeTasks,
  HomeTiles,
  HomeWorkflows,
  Pending,
} from "@/app/(hub)/home-sections";
import { Flash } from "@/components/ui";
import { chicagoParts, chicagoToday, greetingFor } from "@/lib/domain/dates";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Home" };

const LONG_DATE = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "long", month: "long", day: "numeric" });

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const now = new Date();
  const today = chicagoToday(now);
  const firstName = staff.name.trim().split(/\s+/)[0] || staff.name;

  return (
    <>
      <header className="home-hello">
        <div>
          <p className="kicker">{LONG_DATE.format(now)}</p>
          <h1>{greetingFor(chicagoParts(now).hour)}, {firstName}.</h1>
          <p className="lede">Here&apos;s what&apos;s happening at Mt Vernon.</p>
        </div>
        <Link className="btn btn-primary" href="/requests">
          <Plus aria-hidden size={18} strokeWidth={2.2} />
          <span>Make a request</span>
        </Link>
      </header>
      <Flash error={query.error} notice={query.notice} />
      {/* Phone order is the reading order: the numbers, what needs you, the pinned note, your tasks, what's coming up, then the rest. */}
      <div className="home-columns">
        <div className="home-span">
          <Suspense fallback={<Pending title="today's numbers" />}>
            <HomeTiles store={store} actor={staff} today={today} />
          </Suspense>
        </div>
        <div className="home-span home-empty-ok">
          <Suspense fallback={null}>
            <HomeNeedsYou store={store} actor={staff} today={today} />
          </Suspense>
        </div>
        <div className="home-span home-empty-ok">
          <Suspense fallback={<Pending title="pinned notes" />}>
            <HomePins store={store} actor={staff} today={today} />
          </Suspense>
        </div>
        <div className="home-main">
          <Suspense fallback={<Pending title="your tasks" />}>
            <HomeTasks store={store} actor={staff} today={today} />
          </Suspense>
        </div>
        <div className="home-side">
          <Suspense fallback={<Pending title="what's coming up" />}>
            <HomeCalendarSection today={today} />
          </Suspense>
        </div>
        <div className="home-side">
          <Suspense fallback={<Pending title="announcements" />}>
            <HomeAnnouncementsSection store={store} today={today} />
          </Suspense>
        </div>
      </div>
      {/* Its own grid, so these never fill gaps above the "More for you" line. */}
      <h2 className="home-more">More for you</h2>
      <div className="home-columns">
        <div className="home-main">
          <Suspense fallback={<Pending title="recent attendance" />}>
            <HomeCheckIns today={today} />
          </Suspense>
        </div>
        <div className="home-side">
          <Suspense fallback={<Pending title="workflows" />}>
            <HomeWorkflows email={staff.email} />
          </Suspense>
        </div>
        <div className="home-side">
          <Suspense fallback={<Pending title="budgets" />}>
            <HomeBudgets store={store} actor={staff} today={today} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
