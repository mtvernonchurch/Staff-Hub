import { GraphicInput } from "@/components/graphic-input";
import type { Ministry } from "@/lib/data/types";
import { ANNOUNCE_CHANNELS, CHANNEL_PLAIN, CHURCH_WIDE, parseChannels, type AnnounceChannel } from "@/lib/domain/channels";
import { toInputDate } from "@/lib/domain/dates";

export type AnnouncementDefaults = { event?: string; date?: string; ministry?: string; details?: string; channels?: string; link?: string };

/**
 * The announcement form: a title, a date (or none), the area it's for, a
 * description, a graphic, and the channels last. A channel with no spots left
 * this week can't be picked.
 */
export function AnnouncementFields({
  ministries,
  defaults = {},
  spotsLeft,
  graphicNote,
}: {
  ministries: Ministry[];
  defaults?: AnnouncementDefaults;
  /** Spots still open this week, per channel, not counting this announcement. */
  spotsLeft: Record<AnnounceChannel, number>;
  graphicNote?: string;
}) {
  const picked = parseChannels(defaults.channels ?? "");
  const area = defaults.ministry || CHURCH_WIDE;
  return (
    <>
      <label className="field">Title<input name="event" required maxLength={200} defaultValue={defaults.event} placeholder="Christmas Eve services" /></label>
      <label className="field">Date <span>optional</span>
        <input type="date" name="date" defaultValue={defaults.date ? toInputDate(defaults.date) : ""} />
      </label>
      <label className="field">For
        <select name="ministry" defaultValue={ministries.some((row) => row.ministry === area) || area === CHURCH_WIDE ? area : CHURCH_WIDE}>
          <option value={CHURCH_WIDE}>{CHURCH_WIDE}</option>
          {ministries.map((row) => <option key={row.ministry} value={row.ministry}>{row.ministry}</option>)}
        </select>
      </label>
      <label className="field">Description<textarea name="details" maxLength={2000} defaultValue={defaults.details} placeholder="What people need to know, in a sentence or two." /></label>
      <GraphicInput label={defaults.link ? "Replace the graphic" : "Graphic"} />
      {graphicNote ? <p className="hint">{graphicNote}</p> : null}
      <fieldset className="field channel-picks">
        <legend>Channels</legend>
        <div className="channel-row">
          {ANNOUNCE_CHANNELS.map((channel) => {
            const already = picked.includes(channel);
            const left = spotsLeft[channel];
            const full = left <= 0 && !already;
            return (
              <label key={channel} className={full ? "chip-check is-full" : "chip-check"}>
                <input type="checkbox" name="channels" value={channel} defaultChecked={already} disabled={full} />
                <span>{channel}</span>
                <small>{full ? "full" : `${CHANNEL_PLAIN[channel]} · ${left} left`}</small>
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
