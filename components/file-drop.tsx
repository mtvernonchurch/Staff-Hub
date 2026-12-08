"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";

/** Phones save big photos. Anything over this is shrunk in the browser before it is sent. */
const SEND_LIMIT = 3.5 * 1024 * 1024;
const MAX_BYTES = 4 * 1024 * 1024;
const LONG_EDGE = 2400;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const ACCEPT = [...IMAGE_TYPES, "application/pdf"].join(",");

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

function size(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * An optional file for a request: drop it on the box or tap to choose one.
 * Images get a preview, and very large photos are shrunk so they fit. The file
 * is saved to the Staff Hub Graphics folder in Google Drive when the request is sent.
 */
export function FileDrop({ label = "File", hint = "optional, an image or PDF up to 4 MB" }: { label?: string; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [picked, setPicked] = useState<{ name: string; bytes: number; preview: string } | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => () => { if (picked?.preview) URL.revokeObjectURL(picked.preview); }, [picked]);

  function clear(message = "") {
    if (input.current) input.current.value = "";
    setPicked(null);
    setNote(message);
  }

  async function take(file: File | undefined) {
    const element = input.current;
    if (!element) return;
    if (!file) return clear();
    if (!ACCEPT.split(",").includes(file.type)) return clear("That file type won't work. Use a PNG, JPG, WebP, GIF or PDF.");
    let chosen = file;
    setNote("");
    if (IMAGE_TYPES.includes(file.type) && file.size > SEND_LIMIT) {
      setNote("Shrinking a large photo…");
      chosen = await shrink(file);
    }
    if (chosen.size > MAX_BYTES) return clear("That file is over 4 MB. Save a smaller copy and try again.");
    // Put the file in the form's own file box, so it is sent with the request.
    const swap = new DataTransfer();
    swap.items.add(chosen);
    element.files = swap.files;
    setPicked({ name: chosen.name, bytes: chosen.size, preview: IMAGE_TYPES.includes(chosen.type) ? URL.createObjectURL(chosen) : "" });
    setNote(chosen === file ? "" : "Shrunk to fit.");
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setOver(false);
    void take(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="file-drop-field">
      <span className="field-label">{label} <span>{hint}</span></span>
      <label
        className={`file-drop${over ? " is-over" : ""}${picked ? " has-file" : ""}`}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <input
          ref={input}
          className="sr-only"
          type="file"
          name="file"
          accept={ACCEPT}
          onChange={(event) => void take(event.currentTarget.files?.[0])}
        />
        {picked ? (
          <span className="file-drop-picked">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file */}
            {picked.preview ? <img src={picked.preview} alt="" /> : <span className="file-drop-icon" aria-hidden="true">PDF</span>}
            <span>
              <strong>{picked.name}</strong>
              <span>{size(picked.bytes)} · tap to choose a different file</span>
            </span>
          </span>
        ) : (
          <span className="file-drop-empty">
            <strong>Drop a file here</strong>
            <span>or tap to choose one</span>
          </span>
        )}
      </label>
      {picked ? (
        <button type="button" className="btn btn-small file-drop-remove" onClick={() => clear()}>
          Remove file
        </button>
      ) : null}
      {note ? <p className="hint" role="status">{note}</p> : null}
    </div>
  );
}
