import { describe, it, expect, vi, afterEach, onTestFinished } from "vitest";
import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateInput } from "@/components/shared/date-input";

function Controlled({ initial = "2026-06-09", ...rest }: { initial?: string; min?: string; max?: string; required?: boolean; onValue?: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <DateInput
      aria-label="Date"
      value={value}
      min={rest.min}
      max={rest.max}
      required={rest.required}
      onChange={(e) => {
        setValue(e.target.value);
        rest.onValue?.(e.target.value);
      }}
    />
  );
}

async function openPicker(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Choose date" }));
  return screen.findByRole("grid");
}

afterEach(() => vi.restoreAllMocks());

describe("DateInput calendar", () => {
  it("opens on the selected month with the selected day focused", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const grid = await openPicker(user);
    expect(grid).toHaveAccessibleName("June 2026");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Tuesday, June 9, 2026" })).toHaveFocus()
    );
  });

  it("picking a day fires the caller's onChange with the ISO date and closes", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Controlled onValue={onValue} />);
    await openPicker(user);
    await user.click(screen.getByRole("button", { name: "Saturday, June 20, 2026" }));
    expect(onValue).toHaveBeenLastCalledWith("2026-06-20");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-06-20");
    await waitFor(() => expect(screen.queryByRole("grid")).not.toBeInTheDocument());
  });

  it("moves with arrow keys across a month boundary and selects with Enter", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Controlled initial="2026-06-29" onValue={onValue} />);
    const grid = await openPicker(user);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Monday, June 29, 2026" })).toHaveFocus()
    );
    await user.keyboard("{ArrowDown}");
    expect(grid).toHaveAccessibleName("July 2026");
    expect(screen.getByRole("button", { name: "Monday, July 6, 2026" })).toHaveFocus();
    await user.keyboard("{PageUp}{Enter}");
    expect(onValue).toHaveBeenLastCalledWith("2026-06-06");
  });

  it("does not select days outside min/max", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Controlled min="2026-06-05" max="2026-06-25" onValue={onValue} />);
    await openPicker(user);
    const early = screen.getByRole("button", { name: "Thursday, June 4, 2026" });
    expect(early).toHaveAttribute("aria-disabled", "true");
    await user.click(early);
    expect(onValue).not.toHaveBeenCalled();
  });

  it("jumps to another year through the month view", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    await openPicker(user);
    await user.click(screen.getByRole("button", { name: "Choose month and year" }));
    await user.click(screen.getByRole("button", { name: "Previous year" }));
    await user.click(screen.getByRole("button", { name: "Mar" }));
    expect(await screen.findByRole("grid")).toHaveAccessibleName("March 2025");
  });

  it("offers Clear only when the field is optional", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    const { unmount } = render(<Controlled onValue={onValue} />);
    await openPicker(user);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onValue).toHaveBeenLastCalledWith("");
    unmount();

    render(<Controlled required />);
    await openPicker(user);
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
  });

  it("Alt+ArrowDown in the field opens the calendar", async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    await user.click(screen.getByLabelText("Date"));
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(await screen.findByRole("grid")).toBeInTheDocument();
  });

  it("hands touch devices the OS picker instead", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) => ({ matches: query === "(pointer: coarse)", media: query }) as MediaQueryList
    );
    const showPicker = vi.fn();
    const original = HTMLInputElement.prototype.showPicker;
    HTMLInputElement.prototype.showPicker = showPicker;
    onTestFinished(() => {
      HTMLInputElement.prototype.showPicker = original;
    });
    render(<Controlled />);
    await user.click(screen.getByRole("button", { name: "Choose date" }));
    expect(showPicker).toHaveBeenCalled();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("lines a wide field's calendar up under the icon and a narrow one under the field's left edge", async () => {
    const user = userEvent.setup();
    const width = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
    const { unmount } = render(<Controlled />);
    await openPicker(user);
    expect(document.querySelector("[data-slot=popover-content]")).toHaveAttribute("data-align", "end");
    unmount();

    width.mockReturnValue(200);
    render(<Controlled />);
    await openPicker(user);
    expect(document.querySelector("[data-slot=popover-content]")).toHaveAttribute("data-align", "start");
  });

  it("stays closed when the field is disabled", () => {
    render(<DateInput aria-label="Date" defaultValue="2026-06-09" disabled />);
    expect(screen.getByRole("button", { name: "Choose date" })).toBeDisabled();
  });
});
