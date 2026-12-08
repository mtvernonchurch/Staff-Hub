"use client";

import { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";

/** A picture preview of a request's file. Anything that isn't a picture (a PDF) shows a file icon. */
export function FilePreview({ src }: { src: string }) {
  const image = useRef<HTMLImageElement>(null);
  const [picture, setPicture] = useState(true);
  // A PDF can fail to load as a picture before the page is ready to notice, so check once it is.
  useEffect(() => {
    const element = image.current;
    if (element?.complete && element.naturalWidth === 0) setPicture(false);
  }, []);
  if (!picture) {
    return (
      <span className="request-file-icon" aria-hidden="true">
        <FileText size={28} />
      </span>
    );
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" className="request-file-thumb" aria-label="Open the picture full size">
      {/* eslint-disable-next-line @next/next/no-img-element -- served privately by the hub from Drive */}
      <img ref={image} src={src} alt="" onError={() => setPicture(false)} />
    </a>
  );
}
