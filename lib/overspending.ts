import { availableCents } from "./db-utils";
import type {
  BudgetMonth,
  CategoryGroupWithCategories,
  CategoryWithBudget,
} from "./types";

type CategoryAmounts = Pick<
  CategoryWithBudget,
  "assigned" | "activity" | "available"
>;

/**
 * How much a category was overspent *this month*, as a positive amount.
 *
 * `available` is cumulative, so an overspend from an earlier month stays in it
 * forever — but Ready to assign already absorbed that part at rollover (the
 * engine's `overspentLastMonth`). Only what was added this month is still
 * unaccounted for, and it's all that should be flagged: covering the older part
 * too would pay for it twice.
 */
export function overspentThisMonth(category: CategoryAmounts): number {
  const carried = availableCents(
    category.available - category.assigned - category.activity
  );
  const now = availableCents(category.available);
  return availableCents(
    Math.max(0, Math.max(0, -now) - Math.max(0, -carried))
  );
}

export type HiddenOverspend =
  | { kind: "category"; category: CategoryWithBudget; amount: number }
  | { kind: "group"; group: CategoryGroupWithCategories; amount: number };

/** Hidden rows carrying new overspending, at the level they get unhidden. */
export function hiddenOverspending(
  budget: Pick<BudgetMonth, "hiddenCategories" | "hiddenGroups">
): HiddenOverspend[] {
  const groups = budget.hiddenGroups.map((group) => ({
    kind: "group" as const,
    group,
    amount: availableCents(
      group.categories.reduce((sum, c) => sum + overspentThisMonth(c), 0)
    ),
  }));
  const categories = budget.hiddenCategories.map((category) => ({
    kind: "category" as const,
    category,
    amount: overspentThisMonth(category),
  }));
  return [...groups, ...categories].filter((item) => item.amount > 0);
}

export type OverspentItem = {
  id: string;
  name: string;
  hidden: boolean;
  amount: number;
};

/** Every category overspent this month, visible or hidden, largest first. */
export function overspentItems(
  budget: Pick<BudgetMonth, "groups" | "hiddenCategories" | "hiddenGroups">
): OverspentItem[] {
  const visible = budget.groups.flatMap((g) => g.categories);
  const hidden = [
    ...budget.hiddenGroups.flatMap((g) => g.categories),
    ...budget.hiddenCategories,
  ];
  const toItem = (isHidden: boolean) => (c: CategoryWithBudget) => ({
    id: c.id,
    name: c.name,
    hidden: isHidden,
    amount: overspentThisMonth(c),
  });
  return [...visible.map(toItem(false)), ...hidden.map(toItem(true))]
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}
