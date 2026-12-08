import { Download, Paperclip } from "lucide-react";
import { addRequestFileAction, removeRequestFileAction } from "@/app/(hub)/extra-actions";
import { FileDrop } from "@/components/file-drop";
import { FilePreview } from "@/components/file-preview";
import { SubmitButton } from "@/components/submit-button";
import { graphicSrc } from "@/lib/domain/graphics";
import { fileList, MAX_REQUEST_FILES, type FileKind } from "@/lib/domain/request-files";

/**
 * The files on a request. Everyone on staff can preview and download them (so
 * whoever posts can grab the graphic). The person who asked, whoever has it,
 * and admins can add more at any time, or remove one.
 */
export function RequestFiles({
  cell,
  kind,
  id,
  returnTo,
  canChange,
}: {
  cell: string | undefined;
  kind: FileKind;
  id: string;
  returnTo: string;
  canChange: boolean;
}) {
  const files = fileList(cell);
  if (files.length === 0 && !canChange) return null;
  return (
    <section className="request-files" aria-labelledby={`files-${id}`}>
      <h2 id={`files-${id}`} className="request-files-title">
        <Paperclip size={18} aria-hidden="true" /> Files {files.length > 0 ? <span>({files.length})</span> : null}
      </h2>
      {files.length > 0 ? (
        <ul className="request-file-list">
          {files.map((link, index) => {
            const src = graphicSrc(link);
            return (
              <li key={link} className="request-file">
                <FilePreview src={src} />
                <div className="request-file-text">
                  <strong>File {index + 1}</strong>
                  <div className="button-row">
                    <a className="btn btn-small btn-icon" href={`${src}?download=1`}>
                      <Download size={16} aria-hidden="true" /> Download
                    </a>
                    {canChange ? (
                      <form action={removeRequestFileAction}>
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <input type="hidden" name="kind" value={kind} />
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="link" value={link} />
                        <SubmitButton className="btn btn-small btn-ghost" pendingLabel="Removing…" aria-label={`Remove file ${index + 1}`}>
                          Remove
                        </SubmitButton>
                      </form>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hint">No files yet.</p>
      )}
      {canChange && files.length < MAX_REQUEST_FILES ? (
        <form action={addRequestFileAction} className="stack-form request-file-add">
          <input type="hidden" name="returnTo" value={returnTo} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          <FileDrop label="Add a file" hint="a graphic, photo or PDF, up to 4 MB" />
          <SubmitButton className="btn" pendingLabel="Uploading…">Add file</SubmitButton>
        </form>
      ) : null}
    </section>
  );
}
