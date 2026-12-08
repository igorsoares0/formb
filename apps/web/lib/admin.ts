import "server-only";
import { notFound } from "next/navigation";
import { db } from "@formline/db";
import { requireMember, requireMemberPage, type MemberContext } from "./session";

/** Formline staff who review abuse reports (ADMIN_EMAILS, comma-separated). */
export function isAdmin(email: string): boolean {
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

/** Staff address and confirmed ownership of it (an unconfirmed address proves nothing). */
async function isVerifiedAdmin(member: MemberContext): Promise<boolean> {
  if (!isAdmin(member.user.email)) return false;
  const user = await db.user.findUnique({ where: { id: member.user.id }, select: { emailVerified: true } });
  return user?.emailVerified === true;
}

/** Admin pages 404 for everyone else (their existence is not advertised). */
export async function requireAdminPage(): Promise<MemberContext> {
  const member = await requireMemberPage();
  if (!(await isVerifiedAdmin(member))) notFound();
  return member;
}

export async function requireAdmin(): Promise<MemberContext> {
  const member = await requireMember();
  if (!(await isVerifiedAdmin(member))) throw new Error("Not allowed");
  return member;
}
