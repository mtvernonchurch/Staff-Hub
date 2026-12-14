"use client";

import { useState } from "react";
import { Flash } from "@/components/ui";
import {
  PRESENTATION_ASKS,
  PRESENTATION_FILE_HELP,
  PRESENTATION_NEEDS,
  PRESENTATION_PRIVACY_NOTE,
  PRESENTATION_RELATIONSHIPS,
  PRESENTATION_SERVICES,
  PRESENT_SUBMIT_PATH,
  presentationLeadTimeNotice,
  sundayHint,
} from "@/lib/domain/presentation-request";

export function PresentationForm({ today, openedAt, error }: { today: string; openedAt: string; error?: string }) {
  const [firstChoice, setFirstChoice] = useState("");
  const [alternateChoice, setAlternateChoice] = useState("");
  const [pending, setPending] = useState(false);
  const notice = presentationLeadTimeNotice([firstChoice, alternateChoice], today);

  return (
    <form
      action={PRESENT_SUBMIT_PATH}
      method="post"
      encType="multipart/form-data"
      className="stack-form"
      onSubmit={() => setPending(true)}
    >
      <Flash error={error} />
      <input type="hidden" name="openedAt" value={openedAt} />
      <div className="hp-field" aria-hidden="true">
        <label>
          Fax
          <input type="text" name="fax_number" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      <label className="field">
        Organization
        <input name="organization" required maxLength={120} autoComplete="organization" />
      </label>
      <label className="field">
        Contact name
        <input name="contactName" required maxLength={120} autoComplete="name" />
      </label>
      <label className="field">
        Email
        <input name="contactEmail" type="email" required maxLength={120} autoComplete="email" />
      </label>
      <label className="field">
        Phone
        <input name="contactPhone" type="tel" required maxLength={40} autoComplete="tel" />
      </label>

      <fieldset className="field">
        <legend>Relationship to Mt Vernon</legend>
        <div className="checks">
          {PRESENTATION_RELATIONSHIPS.map((value) => (
            <label key={value}>
              <input type="radio" name="relationship" value={value} required /> {value}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        If Other, how are you connected?
        <input name="relationshipOther" maxLength={160} />
      </label>

      <fieldset className="field">
        <legend>Sunday</legend>
        <label className="field">
          First choice
          <input name="firstChoice" type="date" required value={firstChoice} onChange={(event) => setFirstChoice(event.target.value)} />
          {sundayHint(firstChoice, today) ? <span className="warn">{sundayHint(firstChoice, today)}</span> : null}
        </label>
        <label className="field">
          Alternate choice
          <input name="alternateChoice" type="date" value={alternateChoice} onChange={(event) => setAlternateChoice(event.target.value)} />
          {sundayHint(alternateChoice, today) ? <span className="warn">{sundayHint(alternateChoice, today)}</span> : null}
        </label>
      </fieldset>
      {notice ? (
        <p className="banner banner-warn" role="status">
          {notice}
        </p>
      ) : null}

      <fieldset className="field">
        <legend>Service</legend>
        <div className="checks">
          {PRESENTATION_SERVICES.map((value) => (
            <label key={value}>
              <input type="radio" name="service" value={value} required /> {value}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>What are you asking for?</legend>
        <div className="checks">
          {PRESENTATION_ASKS.map((value) => (
            <label key={value}>
              <input type="checkbox" name="ask" value={value} /> {value}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        Presentation length
        <span>Presentations are generally under 5 minutes.</span>
        <input name="stageMinutes" inputMode="numeric" maxLength={2} />
      </label>
      <label className="field">
        Who would speak?
        <span>Required if you ask for stage time.</span>
        <input name="speaker" maxLength={120} />
      </label>
      <label className="field">
        Short summary
        <textarea name="summary" required maxLength={800} rows={4} />
      </label>
      <label className="field">
        The one next step you would ask of the congregation
        <textarea name="nextStep" required maxLength={280} rows={3} />
      </label>

      <fieldset className="field">
        <legend>What do you need that morning?</legend>
        <div className="checks">
          {PRESENTATION_NEEDS.map((value) => (
            <label key={value}>
              <input type="checkbox" name="need" value={value} /> {value}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        If Other, what do you need?
        <input name="needsOther" maxLength={160} />
      </label>

      <fieldset className="field">
        <legend>Files</legend>
        <p className="hint">{PRESENTATION_FILE_HELP}</p>
        <label className="field">
          Logo
          <input name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif" />
        </label>
        <label className="field">
          Graphic
          <input name="graphic" type="file" accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif" />
        </label>
        <label className="field">
          Slides
          <input name="slides" type="file" accept="image/png,image/jpeg,image/webp,application/pdf,.pdf,.ppt,.pptx,.png,.jpg,.jpeg,.webp" />
        </label>
        <label className="field">
          Video, if it is under 4 MB
          <input name="video" type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" />
        </label>
      </fieldset>
      <label className="field">
        Link for a large video
        <span>Use this when the video is over 4 MB. It needs to start with https://.</span>
        <input name="videoLink" type="url" maxLength={500} placeholder="https://" />
      </label>

      <p className="hint">{PRESENTATION_PRIVACY_NOTE}</p>
      <label className="checks">
        <input type="checkbox" name="privacy" value="yes" required /> I understand. This request has no children&apos;s names, no photos of kids without a release, and no sensitive personal details.
      </label>

      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
