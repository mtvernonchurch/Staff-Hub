import type { ReactNode } from "react";
import type { Announcement } from "@/lib/data/types";
import { ANNOUNCE_CHANNELS, CHANNEL_PLAIN, CHANNEL_SPOTS, CHURCH_WIDE, parseChannels, type AnnounceChannel } from "@/lib/domain/channels";
import { formatFriendly } from "@/lib/domain/dates";
import { graphicSrc } from "@/lib/domain/graphics";

/** Spots still open this week per channel, leaving out `ignoreId` (the one being edited). */
export function spotsLeft(rows: Announcement[], ignoreId = ""): Record<AnnounceChannel, number> {
  const left = { ...CHANNEL_SPOTS };
  for (const row of rows) {
    if (row.id === ignoreId) continue;
    for (const channel of parseChannels(row.channels)) left[channel] -= 1;
  }
  return left;
}

/** One announcement: its graphic, title, date (or none), who it's for, and the description. */
export function AnnouncementCard({ row, actions }: { row: Announcement; actions?: ReactNode }) {
  const src = graphicSrc(row.link);
  return (
    <div className="spot-card">
      {src ? (
        <a className="spot-graphic" href={row.link} target="_blank" rel="noreferrer" aria-label={`Open the graphic for ${row.event} in Google Drive`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the hub from Drive, sizes vary */}
          <img src={src} alt="" loading="lazy" />
        </a>
      ) : null}
      <div className="spot-body">
        <h4>{row.event}</h4>
        <p className="meta">
          <span>{row.date ? formatFriendly(row.date) : "No date"}</span>
          <span>{row.ministry || CHURCH_WIDE}</span>
        </p>
        {row.details ? <p className="note">{row.details}</p> : null}
        {actions}
      </div>
    </div>
  );
}

/**
 * A week's announcements in their spots: 2 on stage (Platform), 3 in the
 * newsletter (The Weekly), 4 on social. Open spots show as open. An
 * announcement on more than one channel is shown in full the first time, and
 * by its title after that.
 */
export function AnnouncementSpots({ rows, actions }: { rows: Announcement[]; actions?: (row: Announcement) => ReactNode }) {
  const unsorted = rows.filter((row) => parseChannels(row.channels).length === 0);
  const firstChannel = (row: Announcement) => parseChannels(row.channels)[0];
  return (
    <div className="spot-groups">
      {ANNOUNCE_CHANNELS.map((channel) => {
        const inChannel = rows.filter((row) => parseChannels(row.channels).includes(channel));
        const open = Math.max(0, CHANNEL_SPOTS[channel] - inChannel.length);
        return (
          <section key={channel} className="spot-group" aria-label={`${channel}, ${inChannel.length} of ${CHANNEL_SPOTS[channel]}`}>
            <h3>{channel} <span>{CHANNEL_PLAIN[channel]} · {inChannel.length} of {CHANNEL_SPOTS[channel]}</span></h3>
            <ol className="spot-list">
              {inChannel.map((row) => firstChannel(row) === channel ? (
                <li key={`${channel}-${row.id}`} className="spot"><AnnouncementCard row={row} actions={actions?.(row)} /></li>
              ) : (
                <li key={`${channel}-${row.id}`} className="spot spot-repeat">
                  <strong>{row.event}</strong> <span>same as in {firstChannel(row)}</span>
                </li>
              ))}
              {Array.from({ length: open }, (_, index) => <li key={`open-${index}`} className="spot spot-open">Open spot</li>)}
            </ol>
          </section>
        );
      })}
      {unsorted.length > 0 ? (
        <section className="spot-group">
          <h3>No channel yet <span>pick one so it goes out</span></h3>
          <ol className="spot-list">
            {unsorted.map((row) => <li key={row.id} className="spot"><AnnouncementCard row={row} actions={actions?.(row)} /></li>)}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
