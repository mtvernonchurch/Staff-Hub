"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { graphicSrc } from "@/lib/domain/graphics";

/**
 * The file someone dropped into a request. Pictures show a preview; any signed-in
 * staff member can download it (Julie can grab it for posting) without needing
 * access to the Drive folder.
 */
export function RequestFile({ link }: { link: string }) {
  const src = graphicSrc(link);
  const [picture, setPicture] = useState(true);
  if (!src) return null;
  return (
    <div className="request-file">
      {picture ? (
        <a href={src} target="_blank" rel="noreferrer" aria-label="Open the attached picture full size">
          {/* eslint-disable-next-line @next/next/no-img-element -- served privately by the hub from Drive */}
          <img src={src} alt="The attached file" onError={() => setPicture(false)} />
        </a>
      ) : null}
      <div className="request-file-text">
        <strong>Attached file</strong>
        <a className="btn btn-small btn-icon" href={`${src}?download=1`}>
          <Download size={16} aria-hidden="true" /> Download
        </a>
      </div>
    </div>
  );
}
