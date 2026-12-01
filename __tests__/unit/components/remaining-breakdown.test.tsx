import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/__tests__/setup/render";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { RemainingBreakdown } from "@/components/transfer-plan/remaining-breakdown";

const OVERSPENT = [
  { id: "a", name: "Gym", hidden: true, amount: 60 },
  { id: "b", name: "Coffee", hidden: false, amount: 5 },
];

function setup(remaining: number) {
  return renderWithProviders(
    <Popover open>
      <PopoverContent>
        <RemainingBreakdown
          primaryAccountName="Checking"
          overspent={OVERSPENT}
          result={{
            savingsTransfers: [],
            creditCardPayments: [],
            buffers: [],
            summary: {
              checkingActual: remaining,
              totalOutflows: 0,
              requiredInChecking: 0,
              remaining,
            },
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

describe("RemainingBreakdown overspending", () => {
  it("lists overspent categories when short, marking hidden ones", async () => {
    setup(-65);
    expect(await screen.findByText("Overspent this month")).toBeInTheDocument();
    expect(screen.getByText("(hidden)").closest("li")).toHaveTextContent("Gym (hidden)$60.00");
    expect(screen.getByText("Coffee").closest("li")).toHaveTextContent("$5.00");
  });

  it("leaves the list out when nothing is short", async () => {
    setup(65);
    expect(await screen.findByText("Remaining breakdown")).toBeInTheDocument();
    expect(screen.queryByText("Overspent this month")).not.toBeInTheDocument();
  });
});
