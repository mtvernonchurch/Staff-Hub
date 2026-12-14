"use client";

import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="stack-form">
      <label className="field">
        Public form link
        <input className="copy-url" readOnly value={url} aria-label="Public presentation form link" onFocus={(event) => event.currentTarget.select()} />
      </label>
      <button
        type="button"
        className="btn"
        onClick={() => {
          void navigator.clipboard.writeText(url).then(
            () => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            },
            () => setCopied(false),
          );
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
