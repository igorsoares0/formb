import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBlankForm } from "@formline/form-core";
import { db } from "./client";
import { forWorkspace, WorkspaceIsolationError } from "./isolation";

const draft = createBlankForm() as object;
let wsA: string;
let wsB: string;
let formB: string;
let responseB: string;

beforeAll(async () => {
  await db.workspace.deleteMany({ where: { name: { startsWith: "isolation-test" } } });
  wsA = (await db.workspace.create({ data: { name: "isolation-test A" } })).id;
  wsB = (await db.workspace.create({ data: { name: "isolation-test B" } })).id;
  await db.form.create({ data: { workspaceId: wsA, slug: `iso-a-${wsA}`, title: "A form", draft } });
  const form = await db.form.create({ data: { workspaceId: wsB, slug: `iso-b-${wsB}`, title: "B form", draft } });
  formB = form.id;
  const version = await db.formVersion.create({ data: { formId: formB, number: 1, schema: draft, draftRevision: 0 } });
  responseB = (await db.response.create({ data: { formId: formB, versionId: version.id } })).id;
});

afterAll(async () => {
  await db.workspace.deleteMany({ where: { id: { in: [wsA, wsB] } } });
  await db.$disconnect();
});

describe("workspace isolation", () => {
  it("lists only the workspace's own forms", async () => {
    const a = forWorkspace(db, wsA);
    const forms = await a.form.findMany();
    expect(forms.map((f) => f.title)).toEqual(["A form"]);
    expect(await a.form.count()).toBe(1);
  });

  it("cannot read another workspace's records by id", async () => {
    const a = forWorkspace(db, wsA);
    expect(await a.form.findUnique({ where: { id: formB } })).toBeNull();
    expect(await a.form.findFirst({ where: { slug: `iso-b-${wsB}` } })).toBeNull();
    expect(await a.response.findUnique({ where: { id: responseB } })).toBeNull();
    expect(await a.formVersion.findMany({ where: { formId: formB } })).toEqual([]);
    expect(await a.workspace.findUnique({ where: { id: wsB } })).toBeNull();
  });

  it("cannot update or delete another workspace's records", async () => {
    const a = forWorkspace(db, wsA);
    await expect(a.form.update({ where: { id: formB }, data: { title: "hacked" } })).rejects.toThrow();
    expect((await a.form.updateMany({ where: { id: formB }, data: { title: "hacked" } })).count).toBe(0);
    expect((await a.response.deleteMany({ where: { id: responseB } })).count).toBe(0);
    const untouched = await db.form.findUniqueOrThrow({ where: { id: formB } });
    expect(untouched.title).toBe("B form");
  });

  it("stamps the workspace on create and refuses foreign workspaces", async () => {
    const a = forWorkspace(db, wsA);
    const created = await a.form.create({ data: { slug: `iso-a2-${wsA}`, title: "Created", draft } as never });
    expect(created.workspaceId).toBe(wsA);
    await expect(
      a.form.create({ data: { workspaceId: wsB, slug: `iso-x-${wsA}`, title: "Planted", draft } }),
    ).rejects.toBeInstanceOf(WorkspaceIsolationError);
  });

  it("refuses children of another workspace's form", async () => {
    const a = forWorkspace(db, wsA);
    await expect(
      a.formVersion.create({ data: { formId: formB, number: 2, schema: draft, draftRevision: 0 } }),
    ).rejects.toBeInstanceOf(WorkspaceIsolationError);
  });

  it("blocks auth tables", async () => {
    const a = forWorkspace(db, wsA);
    await expect(a.session.findMany()).rejects.toBeInstanceOf(WorkspaceIsolationError);
  });
});
