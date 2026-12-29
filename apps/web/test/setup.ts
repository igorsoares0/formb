import { vi } from "vitest";

// Unit tests call route handlers and actions directly, outside Next.js and its cache.
vi.mock("next/cache", () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
  io: async () => undefined,
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
