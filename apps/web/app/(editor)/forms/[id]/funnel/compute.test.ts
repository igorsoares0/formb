import { describe, expect, it } from "vitest";
import { getSampleForm } from "@formline/form-core/samples";
import { computeFunnel, type FunnelInput } from "./compute";

const at = (s: number) => new Date(Date.UTC(2026, 0, 1, 12, 0, s));

describe("funnel", () => {
  const form = getSampleForm("workshop")!;
  const done = (friend: boolean, seconds: number): FunnelInput => ({
    status: "COMPLETED",
    answers: { name: "A", email: "a@b.co", experience: ["some"], friend, ...(friend ? { friend_name: "B" } : {}) },
    hidden: {},
    lastBlockId: "notes",
    startedAt: at(0),
    completedAt: at(seconds),
  });

  it("counts reached blocks along the logic path and the drop-offs", () => {
    const responses: FunnelInput[] = [
      done(true, 30),
      done(false, 50),
      done(false, 40),
      { status: "PARTIAL", answers: { name: "C" }, hidden: {}, lastBlockId: "email", startedAt: at(0), completedAt: null },
    ];
    const funnel = computeFunnel(form, 10, responses);
    const people = Object.fromEntries(funnel.steps.map((s) => [s.key, s.people]));
    expect(people).toMatchObject({ opened: 10, started: 4, name: 4, email: 4, experience: 3, friend: 3, friend_name: 1, excitement: 3, submitted: 3 });
    const friendName = funnel.steps.find((s) => s.key === "friend_name")!;
    expect(friendName.conditional).toBe(true);
    expect(funnel.steps.find((s) => s.key === "experience")!.left).toBe(1);
    expect(funnel.steps.find((s) => s.key === "started")!.left).toBe(6);
    expect(funnel.medianSeconds).toBe(40);
  });
});
