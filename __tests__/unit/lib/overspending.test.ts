import { describe, it, expect } from "vitest";
import { overspentThisMonth } from "@/lib/overspending";

describe("overspentThisMonth", () => {
  it("counts spending with nothing assigned", () => {
    expect(overspentThisMonth({ assigned: 0, activity: -60, available: -60 })).toBe(60);
  });

  it("leaves out overspending carried in from an earlier month", () => {
    expect(overspentThisMonth({ assigned: 0, activity: -60, available: -100 })).toBe(60);
    expect(overspentThisMonth({ assigned: 0, activity: 0, available: -40 })).toBe(0);
  });

  it("counts only the part a carried-in balance didn't cover", () => {
    expect(overspentThisMonth({ assigned: 10, activity: -60, available: -20 })).toBe(20);
  });

  it("is zero once this month's overspending is covered", () => {
    expect(overspentThisMonth({ assigned: 60, activity: -60, available: -40 })).toBe(0);
  });

  it("ignores float residue", () => {
    expect(
      overspentThisMonth({ assigned: 0.3, activity: -0.30000000000000004, available: -5.5e-17 })
    ).toBe(0);
  });
});
