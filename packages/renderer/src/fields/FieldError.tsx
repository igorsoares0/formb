import { AlertIcon } from "../icons";

export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <div id={id} className="fl-err" role="alert">
      <AlertIcon />
      {message}
    </div>
  );
}
