import { describe, expect, it } from "vitest";
import { parseHex, washFloor, washMultiplier, washedContrast, worstCaseSamples, type Sample } from "./photo-contrast";

const CREAM = parseHex("#FBF5EA")!;
const WASH = parseHex("#121815")!;

function uniform(rgb: [number, number, number]): Sample[] {
  return Array.from({ length: 50 }, (_, i) => ({ rgb, x: i / 49 }));
}

describe("photo contrast", () => {
  it("follows the renderer's wash gradient", () => {
    expect(washMultiplier("text-side", 0)).toBeCloseTo(1.17);
    expect(washMultiplier("text-side", 0.42)).toBeCloseTo(1);
    expect(washMultiplier("text-side", 1)).toBe(0);
    expect(washMultiplier("even", 0.9)).toBeCloseTo(1.03);
  });

  it("gets stronger as the wash gets stronger", () => {
    const sky = uniform([217, 196, 176]);
    const weak = washedContrast(sky, { text: CREAM, wash: WASH, strength: 0.2, direction: "text-side" });
    const strong = washedContrast(sky, { text: CREAM, wash: WASH, strength: 0.8, direction: "text-side" });
    expect(strong).toBeGreaterThan(weak);
    expect(strong).toBeGreaterThan(4.5);
  });

  it("finds the weakest wash that keeps AA, and none is needed on a dark photo", () => {
    const sky = uniform([217, 196, 176]);
    const floor = washFloor(sky, { text: CREAM, wash: WASH, direction: "text-side", minRatio: 4.5 });
    expect(floor).toBeGreaterThan(30);
    expect(floor).toBeLessThan(90);
    expect(washedContrast(sky, { text: CREAM, wash: WASH, strength: floor / 100, direction: "text-side" })).toBeGreaterThanOrEqual(4.5);
    expect(washedContrast(sky, { text: CREAM, wash: WASH, strength: (floor - 1) / 100, direction: "text-side" })).toBeLessThan(4.5);
    expect(washFloor(uniform([20, 24, 22]), { text: CREAM, wash: WASH, direction: "even", minRatio: 4.5 })).toBe(0);
  });

  it("ignores a few bright specks but not a bright patch", () => {
    const dark: Sample[] = uniform([30, 34, 32]);
    const specks = [...dark, { rgb: [255, 255, 255] as [number, number, number], x: 0.1 }];
    expect(washFloor(specks, { text: CREAM, wash: WASH, direction: "even", minRatio: 4.5 })).toBe(0);
    const patch = [...dark, ...uniform([255, 255, 255])];
    expect(washFloor(patch, { text: CREAM, wash: WASH, direction: "even", minRatio: 4.5 })).toBeGreaterThan(40);
  });

  it("assumes the worst pixel when the photo can't be read", () => {
    expect(worstCaseSamples(CREAM)[0]!.rgb).toEqual([255, 255, 255]);
    expect(worstCaseSamples(parseHex("#1C1B19")!)[0]!.rgb).toEqual([0, 0, 0]);
  });
});
