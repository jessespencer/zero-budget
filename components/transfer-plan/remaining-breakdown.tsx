"use client";

import { PopoverTitle } from "@/components/ui/popover";
import {
  BreakdownNote,
  BreakdownRow,
  BreakdownTotal,
} from "@/components/shared/breakdown-list";
import { useMaskedCurrency } from "@/components/shared/use-masked-currency";
import type { OverspentItem } from "@/lib/overspending";
import type { TransferPlanResult } from "@/lib/transfer-engine";

type RemainingBreakdownProps = {
  result: TransferPlanResult;
  primaryAccountName: string;
  // Categories overspent this month, hidden ones included.
  overspent: OverspentItem[];
};

/**
 * Line-item decomposition of the transfer plan's Remaining figure, mirroring
 * the engine (lib/transfer-engine.ts):
 *
 *   checkingActual
 *   − Σ savings transferAmount
 *   − Σ card paymentDue
 *   − Σ buffer available
 *   === remaining
 *
 * Zero-amount transfers and payments are left out. The total row shows
 * `summary.remaining` itself, so it always matches the header.
 */
export function RemainingBreakdown({
  result,
  primaryAccountName,
  overspent,
}: RemainingBreakdownProps) {
  const fmt = useMaskedCurrency();
  const { summary, savingsTransfers, creditCardPayments, buffers } = result;
  const transfers = savingsTransfers.filter((t) => Math.round(t.transferAmount * 100) > 0);
  const payments = creditCardPayments.filter((p) => Math.round(p.paymentDue * 100) > 0);
  const bufferTotal = buffers.reduce((s, b) => s + b.available, 0);

  return (
    <>
      <PopoverTitle>Remaining breakdown</PopoverTitle>

      <ul className="flex flex-col">
        <BreakdownRow
          label={`${primaryAccountName} balance`}
          amount={summary.checkingActual}
          sign="positive"
        />
        {transfers.map((t) => (
          <BreakdownRow
            key={t.accountId}
            label={`Transfer to ${t.accountName}`}
            amount={-t.transferAmount}
            sign="negative"
          />
        ))}
        {payments.map((p) => (
          <BreakdownRow
            key={p.accountId}
            label={`Pay ${p.accountName}`}
            amount={-p.paymentDue}
            sign="negative"
          />
        ))}
        {Math.round(bufferTotal * 100) !== 0 && (
          <BreakdownRow
            label={`Buffers kept in ${primaryAccountName}`}
            amount={-bufferTotal}
            sign="negative"
          />
        )}
      </ul>

      <BreakdownTotal label="Remaining" amount={summary.remaining} />

      {/* Context, not line items: this spending has already left the account
          balances above, so it isn't part of the sum. Only shown when short —
          that's when Ready to assign can read zero while this page is red. */}
      {summary.remaining < 0 && overspent.length > 0 && (
        <div className="mt-2 text-sm">
          <p className="font-semibold">Overspent this month</p>
          <ul className="mt-1 flex flex-col gap-1">
            {overspent.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">
                  {item.name}
                  {item.hidden && (
                    <span className="text-muted-foreground"> (hidden)</span>
                  )}
                </span>
                <span className="tabular-nums text-negative zero-amount">
                  {fmt(item.amount)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted-foreground">
            Already spent, but not covered by your budget. Ready to assign
            won&apos;t drop for it until next month.
          </p>
        </div>
      )}

      <BreakdownNote>
        Remaining is what&apos;s left in {primaryAccountName} after this
        month&apos;s transfers, card payments, and buffers.{" "}
        {summary.remaining < 0
          ? "It's short by this much — move money in or trim a transfer."
          : "It's free to keep as a cushion or move somewhere useful."}{" "}
        Update the actual balances below if they&apos;ve changed.
      </BreakdownNote>
    </>
  );
}
