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
export function FileDrop({
  label = "File",
  hint = "optional, an image or PDF up to 4 MB",
  name = "file",
  multiple = false,
}: {
  label?: string;
  hint?: string;
  name?: string;
  multiple?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [picked, setPicked] = useState<{ name: string; bytes: number; preview: string; count: number } | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => () => { if (picked?.preview) URL.revokeObjectURL(picked.preview); }, [picked]);

  function clear(message = "") {
    if (input.current) input.current.value = "";
    setPicked(null);
    setNote(message);
  }

  async function take(list: FileList | File[] | undefined) {
    const element = input.current;
    if (!element) return;
    const incoming = [...(list ?? [])].filter((file) => file.size > 0);
    if (incoming.length === 0) return clear();
    const chosen: File[] = [];
    let shrunk = false;
    for (const file of incoming.slice(0, multiple ? 8 : 1)) {
      if (!ACCEPT.split(",").includes(file.type)) return clear("That file type won't work. Use a PNG, JPG, WebP, GIF or PDF.");
      let next = file;
      if (IMAGE_TYPES.includes(file.type) && file.size > SEND_LIMIT) {
        setNote("Shrinking a large photo…");
        next = await shrink(file);
        shrunk = next !== file;
      }
      chosen.push(next);
    }
    const total = chosen.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_BYTES) return clear("Those files together are over 4 MB. Upload fewer files, or a smaller copy.");
    const swap = new DataTransfer();
    for (const file of chosen) swap.items.add(file);
    element.files = swap.files;
    const first = chosen[0];
    setPicked({
      name: chosen.length === 1 ? first.name : chosen.map((file) => file.name).join(", "),
      bytes: total,
      count: chosen.length,
      preview: IMAGE_TYPES.includes(first.type) ? URL.createObjectURL(first) : "",
    });
    setNote(shrunk ? "Shrunk to fit." : "");
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setOver(false);
    void take(multiple ? event.dataTransfer.files : event.dataTransfer.files?.[0] ? [event.dataTransfer.files[0]] : []);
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
          name={name}
          accept={ACCEPT}
          multiple={multiple || undefined}
          onChange={(event) => void take(event.currentTarget.files ?? undefined)}
        />
        {picked ? (
          <span className="file-drop-picked">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file */}
            {picked.preview ? <img src={picked.preview} alt="" /> : <span className="file-drop-icon" aria-hidden="true">PDF</span>}
            <span>
              <strong>{picked.name}</strong>
              <span>{picked.count > 1 ? `${picked.count} files · ` : ""}{size(picked.bytes)} · tap to choose a different file</span>
            </span>
          </span>
        ) : (
          <span className="file-drop-empty">
            <strong>{multiple ? "Drop files here" : "Drop a file here"}</strong>
            <span>{multiple ? "or tap to choose images or a PDF" : "or tap to choose one"}</span>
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
