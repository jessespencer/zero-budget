"use client";

import { TriangleAlert } from "lucide-react";
import { addMonths, format } from "date-fns";
import { Button } from "@/components/ui/button";
import { useMaskedCurrency } from "@/components/shared/use-masked-currency";
import { getMonthKey, parseMonthKey } from "@/lib/format";
import { hiddenOverspending } from "@/lib/overspending";
import type { BudgetMonth } from "@/lib/types";
import type { MutationEntry, MutationId } from "@/lib/use-undo-redo";
import { useUnhide } from "./use-unhide";

type HiddenOverspendBannerProps = {
  budget: Pick<BudgetMonth, "month" | "hiddenCategories" | "hiddenGroups">;
  onMutate: (entry: MutationEntry) => MutationId;
};

/**
 * Hidden categories can still take spending, and Ready to assign doesn't drop
 * for it until the month rolls over — so the header can celebrate zero while a
 * hidden row is in the red. Unhiding puts the row back in the grid, where the
 * Overspent filter and Move money take over; that works in every budget view.
 */
export function HiddenOverspendBanner({ budget, onMutate }: HiddenOverspendBannerProps) {
  const fmt = useMaskedCurrency();
  const { unhideGroup, unhideCategory, isPending } = useUnhide(onMutate);
  const items = hiddenOverspending(budget);

  // A past month's overspending has already come out of Ready to assign.
  if (items.length === 0 || budget.month < getMonthKey()) return null;

  const nextMonth = format(addMonths(parseMonthKey(budget.month), 1), "MMMM");

  return (
    <div
      role="status"
      className="flex gap-2.5 px-6 py-2.5 bg-negative/10 text-negative text-[13px] border-b border-negative/20"
    >
      <TriangleAlert className="h-4 w-4 shrink-0 mt-1" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const target = item.kind === "group" ? item.group : item.category;
            return (
              <li key={target.id} className="flex items-center justify-between gap-3">
                <span className="font-semibold min-w-0">
                  {target.name} is hidden and overspent by{" "}
                  <span className="tabular-nums zero-amount">{fmt(item.amount)}</span>{" "}
                  this month.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="shrink-0"
                  disabled={isPending}
                  aria-label={`Unhide ${target.name}`}
                  onClick={() =>
                    item.kind === "group"
                      ? unhideGroup(item.group)
                      : unhideCategory(item.category)
                  }
                >
                  Unhide
                </Button>
              </li>
            );
          })}
        </ul>
        <p className="mt-0.5">
          Anything left uncovered comes out of Ready to assign in {nextMonth}.
        </p>
      </div>
    </div>
  );
}
