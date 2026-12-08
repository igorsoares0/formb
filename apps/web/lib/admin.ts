import "server-only";
import { notFound } from "next/navigation";
import { requireMember, requireMemberPage, type MemberContext } from "./session";

/** Formline staff who review abuse reports (ADMIN_EMAILS, comma-separated). */
export function isAdmin(email: string): boolean {
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

/** Admin pages 404 for everyone else (their existence is not advertised). */
export async function requireAdminPage(): Promise<MemberContext> {
  const member = await requireMemberPage();
  if (!isAdmin(member.user.email)) notFound();
  return member;
}

export async function requireAdmin(): Promise<MemberContext> {
  const member = await requireMember();
  if (!isAdmin(member.user.email)) throw new Error("Not allowed");
  return member;
}
