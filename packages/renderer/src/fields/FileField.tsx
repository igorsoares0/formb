import { useRef, useState } from "react";
import { UploadIcon } from "../icons";
import type { FieldProps } from "./types";

interface Uploaded {
  id: string;
  name: string;
}

export function FileField(props: FieldProps<"file_upload">) {
  const { block, value, onChange, error, messages, ids, onUpload } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<Uploaded[]>(() => (Array.isArray(value) ? value.map((id) => ({ id, name: id })) : []));
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const disabled = !onUpload || busy;
  const canAddMore = files.length < block.maxFiles;

  const handleFiles = async (list: FileList | null) => {
    if (!list || !onUpload) return;
    setUploadError(null);
    setBusy(true);
    let next = files;
    try {
      for (const file of Array.from(list).slice(0, block.maxFiles - files.length)) {
        const uploaded = await onUpload(block, file);
        next = [...next, uploaded];
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : messages.submitFailed);
    } finally {
      setBusy(false);
      setFiles(next);
      onChange(next.map((f) => f.id));
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = (id: string) => {
    const next = files.filter((f) => f.id !== id);
    setFiles(next);
    onChange(next.map((f) => f.id));
  };

  return (
    <div className="fl-field fl-files">
      {files.map((file) => (
        <div key={file.id} className="fl-file">
          <span>{file.name}</span>
          <button type="button" onClick={() => remove(file.id)}>
            {messages.removeFile}
          </button>
        </div>
      ))}
      {canAddMore ? (
        <label
          className="fl-drop"
          aria-disabled={disabled}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!disabled) void handleFiles(e.dataTransfer.files);
          }}
        >
          <UploadIcon />
          <span id={ids.input + "-label"}>
            {busy ? messages.uploading : files.length > 0 ? messages.addAnotherFile : messages.uploadFile}
          </span>
          <input
            ref={inputRef}
            id={ids.input}
            type="file"
            className="fl-honeypot"
            disabled={disabled}
            multiple={block.maxFiles - files.length > 1}
            accept={block.accept.join(",") || undefined}
            aria-labelledby={`${ids.label} ${ids.input}-label`}
            aria-describedby={error || uploadError ? ids.error : undefined}
            onChange={(e) => void handleFiles(e.target.files)}
          />
        </label>
      ) : null}
      {uploadError ? (
        <div className="fl-err" role="alert">
          {uploadError}
        </div>
      ) : null}
    </div>
  );
}
