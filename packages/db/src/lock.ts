import type { Prisma } from "./generated/client";

/**
 * Holds the workspace's row until the transaction ends, so that a limit checked inside it still
 * holds when the rows are written. Returns false when there is no such workspace.
 */
export async function lockWorkspace(tx: Prisma.TransactionClient, workspaceId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<unknown[]>`SELECT 1 FROM workspace WHERE id = ${workspaceId} FOR NO KEY UPDATE`;
  return rows.length > 0;
}
