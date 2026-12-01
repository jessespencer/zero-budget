import { describe, it, expect } from "vitest";
import { computeBudgetMonth } from "@/lib/budget-engine";
import {
  makeCategory,
  makeCategoryGroup,
  makeMonthlyBudget,
  makeTransaction,
} from "../../setup/fixtures";

// $1,000 in, $400 to groceries, then $100 spent from an unfunded category in
// March. Covered (or not) in April.
function budget(month: string, resetMonth: string | null, coverInApril = 0) {
  return computeBudgetMonth({
    month,
    overspendResetMonth: resetMonth,
    categoryGroups: [
      makeCategoryGroup({ id: "g-inc", is_income: true }),
      makeCategoryGroup({ id: "g" }),
    ],
    categories: [
      makeCategory("g-inc", { id: "pay" }),
      makeCategory("g", { id: "food" }),
      makeCategory("g", { id: "gym" }),
    ],
    transactions: [
      makeTransaction({ category_id: "pay", date: "2026-03-01", amount: 1000 }),
      makeTransaction({ category_id: "gym", date: "2026-03-20", amount: -100 }),
    ],
    monthlyBudgets: [
      makeMonthlyBudget({ category_id: "food", month: "2026-03-01", assigned: 400 }),
      makeMonthlyBudget({ category_id: "gym", month: "2026-04-01", assigned: coverInApril }),
    ],
    splits: [],
    targets: [],
  });
}

function available(result: ReturnType<typeof budget>, id: string): number {
  return result.groups.flatMap((g) => g.categories).find((c) => c.id === id)!.available;
}

describe("overspend reset at rollover", () => {
  it("restarts the category at zero and takes the overspend from Ready to assign once", () => {
    const april = budget("2026-04-01", "2026-04-01");
    expect(available(april, "gym")).toBe(0);
    expect(april.overspentLastMonth).toBe(100);
    expect(april.readyToAssign).toBe(500);
  });

  it("keeps the deduction in later months", () => {
    const june = budget("2026-06-01", "2026-04-01");
    expect(available(june, "gym")).toBe(0);
    expect(june.overspentLastMonth).toBe(0);
    expect(june.overspentEarlier).toBe(100);
    expect(june.readyToAssign).toBe(500);
  });

  it("treats money assigned after the reset as new money in the category", () => {
    const may = budget("2026-05-01", "2026-04-01", 60);
    expect(available(may, "gym")).toBe(60);
    expect(may.readyToAssign).toBe(440);
  });

  it("leaves the month the overspend happened in alone", () => {
    const march = budget("2026-03-01", "2026-04-01");
    expect(available(march, "gym")).toBe(-100);
    expect(march.readyToAssign).toBe(600);
  });

  it.each(["2026-03-01", "2026-04-01"])("changes nothing in %s when the reset starts in May", (month) => {
    const before = budget(month, null, 60);
    const after = budget(month, "2026-05-01", 60);
    expect(after).toEqual(before);
  });

  it("resets only what's still negative when it starts", () => {
    // Old rule through April: $60 of the $100 covered, so $40 rolls into May.
    const may = budget("2026-05-01", "2026-05-01", 60);
    expect(available(may, "gym")).toBe(0);
    expect(may.overspentLastMonth).toBe(40);
    expect(may.readyToAssign).toBe(500);
  });

  it("leaves a fully covered category alone when it starts", () => {
    const may = budget("2026-05-01", "2026-05-01", 100);
    expect(available(may, "gym")).toBe(0);
    expect(may.overspentLastMonth).toBe(0);
    expect(may.readyToAssign).toBe(500);
  });
});
