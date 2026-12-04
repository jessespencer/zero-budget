import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__tests__/setup/render";
import { ScheduleDialog } from "@/components/schedules/schedule-dialog";

vi.mock("@/app/(app)/schedules/actions", () => ({
  createSchedule: vi.fn(() => Promise.resolve()),
  updateSchedule: vi.fn(() => Promise.resolve()),
}));
import { createSchedule, updateSchedule } from "@/app/(app)/schedules/actions";
import type { ScheduledTransactionWithDetails } from "@/lib/types";

function setup(
  accounts: { id: string; name: string; type: string; is_budget_account: boolean }[] = [
    { id: "acct-checking", name: "Checking", type: "checking", is_budget_account: true },
  ]
) {
  return renderWithProviders(
    <ScheduleDialog
      open
      onOpenChange={() => {}}
      accounts={accounts}
      categories={[{ id: "cat-housing", name: "Housing", category_group_id: "grp-bills" }]}
      categoryGroups={[{ id: "grp-bills", name: "Bills", is_income: false }]}
    />
  );
}

const submit = () => screen.getByRole("button", { name: /^add schedule$/i });

beforeEach(() => {
  vi.clearAllMocks();
});

// The amount field guards two different empties. `parseMoneyInput` returns 0
// for "0" and null for ".", and `!numAmount` catches both — so the guard is
// reachable and load-bearing. What it did *not* cover was a genuinely empty
// field, because `required` let the browser block submission first, and the
// user got a native bubble instead of the error every other field renders.
describe("ScheduleDialog amount validation", () => {
  it("rejects an empty amount with the app's own error, not a native bubble", async () => {
    const user = userEvent.setup();
    setup();

    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent(/enter a valid amount/i);
    expect(createSchedule).not.toHaveBeenCalled();
  });

  it("rejects a zero amount the same way", async () => {
    const user = userEvent.setup();
    setup();

    await user.type(screen.getByLabelText(/amount/i), "0");
    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent(/enter a valid amount/i);
    expect(createSchedule).not.toHaveBeenCalled();
  });

  it("rejects an unparseable amount the same way", async () => {
    const user = userEvent.setup();
    setup();

    await user.type(screen.getByLabelText(/amount/i), ".");
    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent(/enter a valid amount/i);
    expect(createSchedule).not.toHaveBeenCalled();
  });

  // Proves the amount guard runs before the account guard, so removing
  // `required` didn't just swap one silent failure for another. Rendered with
  // no accounts on purpose: the combobox auto-selects when exactly one exists,
  // so a single-account fixture would sail straight past this guard — which is
  // also why the empty database is where it showed up.
  it("asks for an account once the amount is valid", async () => {
    const user = userEvent.setup();
    setup([]);

    await user.type(screen.getByLabelText(/amount/i), "50");
    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent(/select an account/i);
    expect(createSchedule).not.toHaveBeenCalled();
  });

  it("saves once the amount and account are both valid", async () => {
    const user = userEvent.setup();
    setup();

    await user.type(screen.getByLabelText(/amount/i), "50");
    await user.click(submit());

    expect(createSchedule).toHaveBeenCalledTimes(1);
  });
});

function makeSource(
  overrides: Partial<ScheduledTransactionWithDetails> = {}
): ScheduledTransactionWithDetails {
  return {
    id: "sched-rent",
    user_id: "user-1",
    name: "Rent",
    account_id: "acct-checking",
    payee: "Landlord",
    category_id: "cat-housing",
    amount: -1800,
    memo: "Unit 4",
    frequency: "monthly",
    interval: 1,
    start_date: "2026-01-01",
    end_date: null,
    day_of_month: 1,
    day_of_week: null,
    skip_weekend: null,
    next_date: "2099-02-01",
    posts_transaction: true,
    completed: false,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    account_name: "Checking",
    category_name: "Housing",
    has_paid_transaction: false,
    ...overrides,
  };
}

function setupDuplicate(source: ScheduledTransactionWithDetails) {
  return renderWithProviders(
    <ScheduleDialog
      open
      onOpenChange={() => {}}
      accounts={[
        { id: "acct-checking", name: "Checking", type: "checking", is_budget_account: true },
      ]}
      categories={[{ id: "cat-housing", name: "Housing", category_group_id: "grp-bills" }]}
      categoryGroups={[{ id: "grp-bills", name: "Bills", is_income: false }]}
      duplicateFrom={source}
    />
  );
}

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

describe("ScheduleDialog duplicating a schedule", () => {
  it("creates a new schedule with the source's details instead of editing the source", async () => {
    const user = userEvent.setup();
    setupDuplicate(makeSource());

    expect(screen.getByRole("heading", { name: /duplicate schedule/i })).toBeInTheDocument();
    await user.click(submit());

    expect(updateSchedule).not.toHaveBeenCalled();
    expect(createSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Rent (copy)",
        account_id: "acct-checking",
        payee: "Landlord",
        category_id: "cat-housing",
        amount: -1800,
        memo: "Unit 4",
        frequency: "monthly",
        day_of_month: 1,
        posts_transaction: true,
      })
    );
  });

  it("starts the copy at the source's next occurrence when that is in the future", async () => {
    const user = userEvent.setup();
    setupDuplicate(makeSource({ next_date: "2099-02-01" }));

    await user.click(submit());

    expect(createSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ start_date: "2099-02-01" })
    );
  });

  // A backdated copy would let the auto-post catch-up re-post every occurrence
  // the source already paid.
  it("never starts the copy in the past", async () => {
    const user = userEvent.setup();
    setupDuplicate(makeSource({ next_date: "2026-01-01" }));

    await user.click(submit());

    expect(createSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ start_date: localToday() })
    );
  });

  it("drops an end date the copy would already be past", async () => {
    const user = userEvent.setup();
    setupDuplicate(
      makeSource({ completed: true, end_date: "2026-03-01", next_date: "2026-03-01" })
    );

    await user.click(submit());

    expect(createSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ start_date: localToday(), end_date: undefined })
    );
  });

  it("leaves an unnamed source unnamed so the row still shows the payee", async () => {
    const user = userEvent.setup();
    setupDuplicate(makeSource({ name: null }));

    await user.click(submit());

    expect(createSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ name: undefined, payee: "Landlord" })
    );
  });
});
