import type { PrismaClient } from "./generated/client";

/** Models that carry a workspaceId column. */
const DIRECT_MODELS = new Set(["Form", "File", "Member", "Invite", "AiUsage", "Subscription", "RespondentCopy"]);
/** Models that belong to a workspace through their form. */
const FORM_MODELS = new Set(["FormVersion", "Response", "Webhook", "AbuseReport", "FormVisit"]);
/** Auth internals that member code never touches. */
const FORBIDDEN_MODELS = new Set(["Session", "Account", "Verification"]);

const READ_WRITE_WHERE = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "delete",
  "deleteMany",
  "upsert",
]);
const CREATES = new Set(["create", "createMany", "createManyAndReturn"]);

export class WorkspaceIsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceIsolationError";
  }
}

type Where = Record<string, unknown> & { AND?: unknown };

function scopeFor(model: string, workspaceId: string): Where | null {
  if (model === "Workspace") return { id: workspaceId };
  if (DIRECT_MODELS.has(model)) return { workspaceId };
  if (FORM_MODELS.has(model)) return { form: { workspaceId } };
  if (model === "WebhookDelivery") return { webhook: { form: { workspaceId } } };
  return null;
}

/** Adds the scope with AND, which keeps the original unique keys valid for findUnique/update. */
function withScope(where: Where | undefined, scope: Where): Where {
  const existing = where?.AND;
  const and = existing === undefined ? [] : Array.isArray(existing) ? existing : [existing];
  return { ...(where ?? {}), AND: [...and, scope] };
}

/**
 * Returns a client whose every query is confined to one workspace.
 * Reads and writes get the workspace filter injected; creates get the
 * workspaceId stamped (or the parent form checked) so data cannot leak or
 * be planted across workspaces.
 */
export function forWorkspace(client: PrismaClient, workspaceId: string) {
  if (!workspaceId) throw new WorkspaceIsolationError("workspaceId is required");

  const assertFormInWorkspace = async (formId: unknown) => {
    if (typeof formId !== "string") throw new WorkspaceIsolationError("A formId is required for this model");
    const form = await client.form.findFirst({ where: { id: formId, workspaceId }, select: { id: true } });
    if (!form) throw new WorkspaceIsolationError("Form does not belong to this workspace");
  };

  const formIdOf = (data: Record<string, unknown>): unknown => {
    if (data["formId"] !== undefined) return data["formId"];
    const relation = data["form"] as { connect?: { id?: string } } | undefined;
    return relation?.connect?.id;
  };

  return client.$extends({
    name: "workspace-isolation",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (FORBIDDEN_MODELS.has(model)) {
            throw new WorkspaceIsolationError(`${model} is not available on a workspace-scoped client`);
          }
          const scope = scopeFor(model, workspaceId);
          if (!scope) return query(args); // e.g. User: shared across workspaces, read via membership.

          const a = (args ?? {}) as Record<string, unknown>;

          if (READ_WRITE_WHERE.has(operation)) {
            a["where"] = withScope(a["where"] as Where | undefined, scope);
          }

          if (CREATES.has(operation) || operation === "upsert") {
            const key = operation === "upsert" ? "create" : "data";
            const rows = ([] as Record<string, unknown>[]).concat((a[key] as Record<string, unknown>) ?? []);
            for (const row of rows) {
              if (DIRECT_MODELS.has(model)) {
                if (row["workspaceId"] !== undefined && row["workspaceId"] !== workspaceId) {
                  throw new WorkspaceIsolationError("Cannot create a record in another workspace");
                }
                if (row["workspace"] === undefined) row["workspaceId"] = workspaceId;
                else throw new WorkspaceIsolationError("Use workspaceId instead of a nested workspace relation");
              } else if (FORM_MODELS.has(model)) {
                await assertFormInWorkspace(formIdOf(row));
              } else if (model === "Workspace") {
                throw new WorkspaceIsolationError("Workspaces cannot be created from a scoped client");
              } else if (model === "WebhookDelivery") {
                const webhook = await client.webhook.findFirst({
                  where: { id: String(row["webhookId"]), form: { workspaceId } },
                  select: { id: true },
                });
                if (!webhook) throw new WorkspaceIsolationError("Webhook does not belong to this workspace");
              }
            }
          }

          return query(a as typeof args);
        },
      },
    },
  });
}

export type WorkspaceClient = ReturnType<typeof forWorkspace>;
