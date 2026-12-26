import type { Metadata } from "next";
import Link from "next/link";
import { StatusPage } from "@/components/status-page";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      actions={
        <Link href="/" className={buttonClass("primary")}>
          Go to Formline
        </Link>
      }
    >
      <p>The link may be wrong, or the page may have been moved or deleted.</p>
    </StatusPage>
  );
}
