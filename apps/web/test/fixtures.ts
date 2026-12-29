import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db, forWorkspace, type Prisma } from "@formline/db";
import { createBlock, formSchema, type BlockType, type FormDocument } from "@formline/form-core";
import { createBlankForm } from "@formline/form-core/samples";
import { createResponseToken } from "@/lib/respondent-security";
import type { MemberContext } from "@/lib/session";

/** Rows for one test file; `cleanup()` removes them all, with everything they own. */
export function fixtures(label: string) {
  const workspaceIds: string[] = [];
  const userIds: string[] = [];

  return {
    async user(over: Partial<Prisma.UserCreateInput> = {}) {
      const id = `${label}-${randomUUID()}`;
      userIds.push(id);
      return db.user.create({ data: { id, name: label, email: `${id}@example.com`, emailVerified: true, ...over } });
    },
    /** Lets a user sign in with a password, as sign-up does. */
    async password(userId: string, password: string) {
      await db.account.create({ data: { id: randomUUID(), accountId: userId, providerId: "credential", userId, password: await hashPassword(password) } });
    },
    async workspace(over: Partial<Prisma.WorkspaceUncheckedCreateInput> = {}) {
      const workspace = await db.workspace.create({ data: { name: label, ...over } });
      workspaceIds.push(workspace.id);
      return workspace;
    },
    /** An owner in a new workspace, as `getMember()` returns it (tests stand in for the session). */
    async owner(over: Partial<Prisma.WorkspaceUncheckedCreateInput> = {}): Promise<MemberContext> {
      const [user, workspace] = [await this.user(), await this.workspace(over)];
      await db.member.create({ data: { workspaceId: workspace.id, userId: user.id, role: "OWNER" } });
      return { user, workspace, role: "OWNER", db: forWorkspace(db, workspace.id) };
    },
    async publishedForm(workspaceId: string, document: FormDocument, over: Partial<Prisma.FormUncheckedCreateInput> = {}) {
      const form = await db.form.create({
        data: { workspaceId, slug: `${label}-${randomUUID()}`, title: label, draft: document, status: "PUBLISHED", notifyOwner: false, ...over },
      });
      const version = await db.formVersion.create({ data: { formId: form.id, number: 1, schema: document, draftRevision: 0 } });
      return db.form.update({ where: { id: form.id }, data: { publishedVersionId: version.id } });
    },
    /** A response the respondent has started, with the token that lets them continue it. */
    async partialResponse(form: { id: string; publishedVersionId: string | null }, over: Partial<Prisma.ResponseUncheckedCreateInput> = {}) {
      const response = await db.response.create({ data: { formId: form.id, versionId: form.publishedVersionId!, ...over } });
      return { ...response, token: createResponseToken(response.id) };
    },
    async file(workspaceId: string, over: Partial<Prisma.FileUncheckedCreateInput> = {}) {
      return db.file.create({ data: { workspaceId, key: `${label}/${randomUUID()}`, name: "a.txt", size: 10, mime: "text/plain", ...over } });
    },
    async cleanup() {
      await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
      await db.user.deleteMany({ where: { id: { in: userIds } } });
      await db.$disconnect();
    },
  };
}

/** A form with one question of the given type. */
export function formWith(type: BlockType, title: string, settings: Record<string, unknown> = {}): FormDocument {
  const form = createBlankForm(title);
  form.blocks = [Object.assign(createBlock(type, title), settings)];
  return formSchema.parse(form);
}
