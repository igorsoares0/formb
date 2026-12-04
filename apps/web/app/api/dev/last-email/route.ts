import { NextResponse, type NextRequest } from "next/server";
import { readOutbox } from "@formline/email";
import { env } from "@/lib/env";

/** Development outbox: the last email sent to ?to= (from the app or the worker). Used by E2E tests. */
export async function GET(request: NextRequest) {
  if (!env.devTools) return new NextResponse(null, { status: 404 });
  const to = request.nextUrl.searchParams.get("to");
  if (!to) return NextResponse.json({ error: "Missing ?to=" }, { status: 400 });
  const messages = await readOutbox(to);
  const subject = request.nextUrl.searchParams.get("subject");
  const message = subject ? messages.find((m) => m.subject.includes(subject)) : messages[0];
  if (!message) return NextResponse.json({ error: "No email yet" }, { status: 404 });
  const link = /https?:\/\/[^\s\])>]+/.exec(message.text)?.[0] ?? null;
  return NextResponse.json({ subject: message.subject, text: message.text, replyTo: message.replyTo ?? null, link, count: messages.length });
}
