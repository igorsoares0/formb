import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../env";

/**
 * Checkout runs in the browser, so anyone can put any workspace id in Paddle's custom data. The
 * owner's settings page hands out this signature with the id, and only a signed id is trusted.
 */
export interface WorkspaceRef {
  workspaceId: string;
  workspaceSignature: string;
}

function sign(workspaceId: string): string {
  return createHmac("sha256", env.authSecret).update(`paddle-workspace:${workspaceId}`).digest("base64url");
}

export function createWorkspaceRef(workspaceId: string): WorkspaceRef {
  return { workspaceId, workspaceSignature: sign(workspaceId) };
}

export function verifyWorkspaceRef(ref: WorkspaceRef): boolean {
  const expected = Buffer.from(sign(ref.workspaceId));
  const given = Buffer.from(ref.workspaceSignature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
