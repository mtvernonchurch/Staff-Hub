import Link from "next/link";
import { Megaphone } from "lucide-react";
import { createAnnouncementAction, deleteAnnouncementAction, editAnnouncementAction } from "@/app/(hub)/actions";
import { AnnouncementFields } from "@/components/announcement-fields";
import { AnnouncementCard, AnnouncementSpots, spotsLeft } from "@/components/announcement-spots";
import { Heading } from "@/components/heading";
import { SubmitButton } from "@/components/submit-button";
import { Flash, PageHeader } from "@/components/ui";
import type { Announcement, Meeting, Ministry } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { chicagoToday, formatFriendly, parseSheetDate } from "@/lib/domain/dates";
import { announcementsForMeeting, thisWeekMeeting } from "@/lib/domain/view";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Announcements" };

const RETURN = "/announcements";

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const [all, meetings, ministries] = await Promise.all([store.listAnnouncements(), store.listMeetings(), store.listMinistries()]);
  const today = chicagoToday();
  const meeting = thisWeekMeeting(meetings, today);
  const week = meeting ? announcementsForMeeting(all, meeting) : [];
  const admin = isAdmin(staff);
  const earlier = earlierWeeks(all, meetings, meeting);

  return (
    <>
      <PageHeader
        kicker="What the church needs to hear"
        icon={Megaphone}
        title="Announcements"
        lede="Each week has 2 stage spots, 3 newsletter spots, and 4 social spots."
      />
      <Flash error={query.error} notice={query.notice} />
      <section className="card">
        <div className="card-head">
          <Heading icon={Megaphone}>{meeting ? `Week of ${formatFriendly(meeting.date)}` : "This week"}</Heading>
          {meeting ? <Link href={`/meetings/${meeting.id}`}>Meeting notes</Link> : null}
        </div>
        {meeting ? (
          <AnnouncementSpots
            rows={week}
            actions={admin ? (row) => <EditAnnouncement row={row} week={week} ministries={ministries} /> : undefined}
          />
        ) : (
          <p className="empty">This week&apos;s staff meeting isn&apos;t open yet. Open it from <Link href="/meetings">Meetings</Link>, then add announcements here.</p>
        )}
        {admin && meeting ? (
          <details className="add-announcement">
            <summary>Add an announcement</summary>
            <form action={createAnnouncementAction} className="stack-form">
              <input type="hidden" name="returnTo" value={RETURN} />
              <input type="hidden" name="meetingId" value={meeting.id} />
              <AnnouncementFields ministries={ministries} spotsLeft={spotsLeft(week)} />
              <SubmitButton className="btn btn-primary">Add announcement</SubmitButton>
            </form>
          </details>
        ) : null}
      </section>

      {earlier.length > 0 ? (
        <section className="card" style={{ marginTop: 16 }}>
          <Heading icon={Megaphone}>Other weeks</Heading>
          {earlier.map((group) => (
            <details key={group.key}>
              <summary>{group.label} · {group.rows.length}</summary>
              <ul className="plain-list">
                {group.rows.map((row) => <li key={row.id}><AnnouncementCard row={row} /></li>)}
              </ul>
            </details>
          ))}
        </section>
      ) : null}
    </>
  );
}

function EditAnnouncement({ row, week, ministries }: { row: Announcement; week: Announcement[]; ministries: Ministry[] }) {
  return (
    <details className="spot-edit">
      <summary>Edit</summary>
      <form action={editAnnouncementAction} className="stack-form">
        <input type="hidden" name="returnTo" value={RETURN} />
        <input type="hidden" name="id" value={row.id} />
        <AnnouncementFields ministries={ministries} defaults={row} spotsLeft={spotsLeft(week, row.id)} />
        {row.link ? (
          <label className="checks"><input type="checkbox" name="removeGraphic" value="yes" /> Remove the graphic</label>
        ) : null}
        <SubmitButton className="btn btn-primary">Save</SubmitButton>
      </form>
      <form action={deleteAnnouncementAction}>
        <input type="hidden" name="returnTo" value={RETURN} />
        <input type="hidden" name="id" value={row.id} />
        <SubmitButton className="btn btn-small" pendingLabel="Removing…">Remove this announcement</SubmitButton>
      </form>
    </details>
  );
}

/** Announcements from every other week, newest week first. Rows with no meeting are grouped by their date. */
function earlierWeeks(all: Announcement[], meetings: Meeting[], current: Meeting | null) {
  const shown = new Set(current ? announcementsForMeeting(all, current).map((row) => row.id) : []);
  const groups = new Map<string, { key: string; label: string; time: number; rows: Announcement[] }>();
  for (const row of all) {
    if (shown.has(row.id)) continue;
    const meeting = meetings.find((item) => item.id === row.meetingId);
    const key = meeting ? meeting.id : `date-${row.date}`;
    const date = meeting?.date ?? row.date;
    const label = date ? `Week of ${formatFriendly(date)}` : "No week";
    const group = groups.get(key) ?? { key, label, time: parseSheetDate(date)?.getTime() ?? 0, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.time - a.time);
}
