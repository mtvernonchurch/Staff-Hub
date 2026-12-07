"use client";

import { useEffect, useState } from "react";

/** Phones save big photos. Anything over this is shrunk in the browser before it is sent. */
const SEND_LIMIT = 3.5 * 1024 * 1024;
const LONG_EDGE = 2400;

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LONG_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.9, 0.8, 0.7]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= SEND_LIMIT) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  }
  return file;
}

/**
 * Pick a graphic to go with an announcement. Shows a preview, and shrinks a
 * very large photo so it fits. It is saved to the Staff Hub Graphics folder in Drive.
 */
export function GraphicInput({ label = "Graphic" }: { label?: string }) {
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <div className="graphic-input">
      <label className="field">{label} <span>optional, PNG or JPG</span>
        <input
          type="file"
          name="graphic"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={async (event) => {
            const input = event.currentTarget;
            const picked = input.files?.[0];
            setNote("");
            setPreview((old) => { if (old) URL.revokeObjectURL(old); return ""; });
            if (!picked) return;
            let file = picked;
            if (picked.size > SEND_LIMIT) {
              setNote("Shrinking a large photo…");
              file = await shrink(picked);
              const swap = new DataTransfer();
              swap.items.add(file);
              input.files = swap.files;
              setNote(file.size > SEND_LIMIT ? "This graphic is still over 4 MB. Save a smaller copy and try again." : "Shrunk to fit.");
            }
            setPreview(URL.createObjectURL(file));
          }}
        />
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file */}
      {preview ? <img className="graphic-preview" src={preview} alt="The graphic you picked" /> : null}
      {note ? <p className="hint">{note}</p> : null}
    </div>
  );
}
