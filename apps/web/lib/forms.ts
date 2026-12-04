import "server-only";
import { Prisma } from "@formline/db";
import type { MemberContext } from "./session";
import { randomSlug } from "./slug";

/** Creates a draft form with a fresh random slug in the member's workspace. */
export async function createFormRecord(member: MemberContext, document: object, title: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const form = await member.db.form.create({
        data: { workspaceId: member.workspace.id, slug: randomSlug(), title: title.trim().slice(0, 200) || "Untitled form", draft: document },
      });
      return form.id;
    } catch (error) {
      // Retry only on a (very unlikely) slug collision.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
  }
  throw new Error("Could not allocate a unique slug");
}
