/**
 * Development seed: one user, one workspace and the three sample forms, published.
 * Safe to run repeatedly. Sign in as dev@formline.local with the password below.
 */
import { hashPassword } from "better-auth/crypto";
import { SAMPLE_FORMS } from "@formline/form-core/samples";
import { db } from "./client";

const DEV_EMAIL = "dev@formline.local";
const DEV_PASSWORD = process.env["DEV_PASSWORD"] || "formline-dev";
const SLUGS: Record<string, string> = {
  workshop: "pottery-weekend",
  quote: "website-quote",
  feedback: "customer-feedback",
};

async function main() {
  const user = await db.user.upsert({
    where: { email: DEV_EMAIL },
    update: {},
    create: { id: "dev-user", email: DEV_EMAIL, name: "Dev", emailVerified: true },
  });

  // Email/password sign-in: Better Auth keeps the hash on a "credential" account.
  const password = await hashPassword(DEV_PASSWORD);
  const credential = await db.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (credential) await db.account.update({ where: { id: credential.id }, data: { password } });
  else await db.account.create({ data: { id: "dev-credential", userId: user.id, accountId: user.id, providerId: "credential", password } });

  let member = await db.member.findFirst({ where: { userId: user.id, role: "OWNER" } });
  if (!member) {
    const workspace = await db.workspace.create({ data: { name: "Dev workspace" } });
    member = await db.member.create({ data: { workspaceId: workspace.id, userId: user.id, role: "OWNER" } });
  }
  const workspaceId = member.workspaceId;
  // Until billing exists (round 5), the dev workspace is Pro so Pro features can be exercised.
  await db.workspace.update({ where: { id: workspaceId }, data: { plan: "PRO" } });

  for (const sample of SAMPLE_FORMS) {
    const slug = SLUGS[sample.key] ?? sample.key;
    const existing = await db.form.findUnique({ where: { slug } });
    if (existing) continue;
    const doc = sample.form as object;
    const form = await db.form.create({
      data: { workspaceId, slug, title: sample.form.title, draft: doc, status: "PUBLISHED" },
    });
    const version = await db.formVersion.create({
      data: { formId: form.id, number: 1, schema: doc, draftRevision: 0 },
    });
    await db.form.update({ where: { id: form.id }, data: { publishedVersionId: version.id } });
    console.log(`Seeded form "${sample.form.title}" at /${slug}`);
  }

  console.log(`Seed done. Sign in as ${DEV_EMAIL} / ${DEV_PASSWORD}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
