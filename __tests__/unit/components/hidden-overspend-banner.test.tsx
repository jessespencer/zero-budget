import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__tests__/setup/render";
import { makeCategory, makeCategoryGroup } from "@/__tests__/setup/fixtures";
import { HiddenOverspendBanner } from "@/components/budget/hidden-overspend-banner";
import { useUndoRedo, __resetUndoRedo } from "@/lib/use-undo-redo";
import type { CategoryGroupWithCategories, CategoryWithBudget } from "@/lib/types";

vi.mock("@/app/(app)/budget/actions", () => ({
  unarchiveCategoryWithSnapshot: vi.fn(),
  restoreUnarchiveCategorySnapshot: vi.fn(() => Promise.resolve()),
  unarchiveGroupWithSnapshot: vi.fn(),
  restoreUnarchiveGroupSnapshot: vi.fn(() => Promise.resolve()),
}));
import {
  unarchiveCategoryWithSnapshot,
  restoreUnarchiveCategorySnapshot,
  unarchiveGroupWithSnapshot,
} from "@/app/(app)/budget/actions";

const MONTH = "2026-07-01";

function cat(name: string, activity: number, available = activity): CategoryWithBudget {
  return {
    ...makeCategory("g1", { id: name, name }),
    assigned: 0,
    activity,
    available,
    cumulative_assigned: 0,
    target: null,
    autoAssign: { assignedLastMonth: 0, spentLastMonth: 0, averageAssigned: 0, averageSpent: 0 },
  };
}

function Harness({
  categories = [],
  groups = [],
  month = MONTH,
}: {
  categories?: CategoryWithBudget[];
  groups?: CategoryGroupWithCategories[];
  month?: string;
}) {
  const { push } = useUndoRedo();
  return (
    <HiddenOverspendBanner
      budget={{ month, hiddenCategories: categories, hiddenGroups: groups }}
      onMutate={push}
    />
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 6, 15) });
  vi.clearAllMocks();
  __resetUndoRedo();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("HiddenOverspendBanner", () => {
  it("names the category, this month's overspend, and the month it hits", () => {
    renderWithProviders(<Harness categories={[cat("Gym", -60, -100)]} />);
    const banner = screen.getByText(/is hidden/).closest("[role=status]");
    expect(banner).toHaveTextContent("Gym is hidden and overspent by $60.00 this month.");
    expect(banner).toHaveTextContent("comes out of Ready to assign in August");
  });

  it("stays quiet when nothing hidden was overspent this month", () => {
    renderWithProviders(<Harness categories={[cat("Gym", 0, -40), cat("Club", -5, 20)]} />);
    expect(screen.queryByText(/is hidden and overspent/)).not.toBeInTheDocument();
  });

  it("stays quiet on a past month", () => {
    renderWithProviders(<Harness month="2026-06-01" categories={[cat("Gym", -60)]} />);
    expect(screen.queryByText(/is hidden and overspent/)).not.toBeInTheDocument();
  });

  it("masks the amount in privacy mode", () => {
    renderWithProviders(<Harness categories={[cat("Gym", -60)]} />, { amountsHidden: true });
    expect(screen.queryByText(/\$60\.00/)).not.toBeInTheDocument();
  });

  it("unhides the category and the toast undoes that unhide", async () => {
    vi.mocked(unarchiveCategoryWithSnapshot).mockResolvedValue({ id: "snap" } as never);
    renderWithProviders(<Harness categories={[cat("Gym", -60)]} />);
    await userEvent.click(screen.getByRole("button", { name: "Unhide Gym" }));
    expect(unarchiveCategoryWithSnapshot).toHaveBeenCalledWith("Gym");
    expect(await screen.findByText('Unhid "Gym"')).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(restoreUnarchiveCategorySnapshot).toHaveBeenCalledWith({ id: "snap" });
  });

  it("reports a failed unhide", async () => {
    vi.mocked(unarchiveCategoryWithSnapshot).mockRejectedValue(new Error("no"));
    renderWithProviders(<Harness categories={[cat("Gym", -60)]} />);
    await userEvent.click(screen.getByRole("button", { name: "Unhide Gym" }));
    expect(await screen.findByText(/Couldn't unhide "Gym"/)).toBeInTheDocument();
  });

  it("rolls a hidden group up to one row and unhides the group", async () => {
    vi.mocked(unarchiveGroupWithSnapshot).mockResolvedValue({ id: "snap" } as never);
    const group: CategoryGroupWithCategories = {
      ...makeCategoryGroup({ id: "g1", name: "Pets" }),
      categories: [cat("Vet", -30), cat("Food", -20), cat("Toys", 0, 15)],
      groupAssigned: 0,
      groupActivity: -50,
      groupAvailable: -35,
    };
    renderWithProviders(<Harness groups={[group]} />);
    expect(screen.getByText(/Pets is hidden/)).toHaveTextContent("$50.00");
    await userEvent.click(screen.getByRole("button", { name: "Unhide Pets" }));
    expect(unarchiveGroupWithSnapshot).toHaveBeenCalledWith("g1");
  });
});
