import type { Metadata } from "next";
import { NewForm } from "./new-form";

export const metadata: Metadata = { title: "New form" };

export default function NewFormPage() {
  return (
    <main className="mx-auto w-full max-w-forms px-8 pt-14 pb-20">
      <h1 className="font-serif text-page">Start a new form</h1>
      <p className="mt-2 text-body text-ink-2">Four ways in, all landing in the same editor. You can change everything after.</p>
      <NewForm />
    </main>
  );
}
