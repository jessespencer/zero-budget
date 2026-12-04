"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  addDays,
  addMonths,
  addYears,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  isValid,
  parseISO,
  setMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolbarIconButton } from "./toolbar-icon-button";
import { cn } from "@/lib/utils";

const ISO = "yyyy-MM-dd";
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseDay(value: string | undefined): Date | null {
  if (!value) return null;
  const d = parseISO(value);
  return isValid(d) ? d : null;
}

export type CalendarProps = {
  /** Selected day as `yyyy-MM-dd`, or "" for none. */
  value: string;
  onSelect: (value: string) => void;
  /** Inclusive bounds, `yyyy-MM-dd` — same format as the native input's min/max. */
  min?: string;
  max?: string;
  /** Shows a Clear button when provided. */
  onClear?: () => void;
  /** Focus the selected (or today's) day on mount. */
  autoFocus?: boolean;
  className?: string;
};

/**
 * Month grid in Zero's tokens.
 *
 * Keyboard (on a day): arrows move a day/week, Home/End go to the week's
 * edges, PageUp/PageDown move a month (Shift: a year), Enter/Space pick.
 */
export function Calendar({ value, onSelect, min, max, onClear, autoFocus, className }: CalendarProps) {
  const selected = parseDay(value);
  const minDate = parseDay(min);
  const maxDate = parseDay(max);
  const today = new Date();

  const [focused, setFocused] = useState<Date>(() => selected ?? today);
  const [month, setMonthState] = useState<Date>(() => startOfMonth(selected ?? today));
  const [view, setView] = useState<"days" | "months">("days");
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocusRef = useRef(autoFocus ?? false);

  const isDisabled = (d: Date) =>
    (minDate !== null && isBefore(d, minDate)) || (maxDate !== null && isAfter(d, maxDate));

  // After a keyboard move, put DOM focus on the newly focused day.
  useEffect(() => {
    if (!moveFocusRef.current) return;
    moveFocusRef.current = false;
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${format(focused, ISO)}"]`)
      ?.focus();
  }, [focused, month]);

  function moveTo(next: Date) {
    moveFocusRef.current = true;
    setFocused(next);
    if (!isSameMonth(next, month)) setMonthState(startOfMonth(next));
  }

  function showMonth(next: Date) {
    setMonthState(startOfMonth(next));
    // Keep the roving tab stop inside the visible month.
    setFocused((f) => {
      const day = Math.min(f.getDate(), 28);
      return new Date(next.getFullYear(), next.getMonth(), day);
    });
  }

  function handleGridKey(e: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      Home: () => startOfWeek(focused),
      End: () => endOfWeek(focused),
      PageUp: () => (e.shiftKey ? addYears(focused, -1) : addMonths(focused, -1)),
      PageDown: () => (e.shiftKey ? addYears(focused, 1) : addMonths(focused, 1)),
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    moveTo(move());
  }

  // Always six weeks so the popover never changes height between months.
  const gridStart = startOfWeek(month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7));
  const todayDisabled = isDisabled(today);

  return (
    <div className={cn("flex w-[280px] flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setView(view === "days" ? "months" : "days")}
          aria-expanded={view === "months"}
          aria-label={view === "days" ? "Choose month and year" : "Back to days"}
          className="-ml-2 inline-flex h-9 cursor-pointer items-center gap-1 rounded-pill px-2 font-heading text-lg leading-none font-extrabold outline-none transition-colors hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <span aria-live="polite">
            {view === "days" ? format(month, "MMMM yyyy") : format(month, "yyyy")}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 text-muted-foreground transition-transform motion-reduce:transition-none",
              view === "months" && "rotate-180"
            )}
          />
        </button>
        <div className="flex items-center">
          <ToolbarIconButton
            label={view === "days" ? "Previous month" : "Previous year"}
            onClick={() => showMonth(view === "days" ? addMonths(month, -1) : addYears(month, -1))}
          >
            <ChevronLeft />
          </ToolbarIconButton>
          <ToolbarIconButton
            label={view === "days" ? "Next month" : "Next year"}
            onClick={() => showMonth(view === "days" ? addMonths(month, 1) : addYears(month, 1))}
          >
            <ChevronRight />
          </ToolbarIconButton>
        </div>
      </div>

      {view === "months" ? (
        <div className="grid h-[264px] grid-cols-3 content-start gap-2">
          {Array.from({ length: 12 }, (_, m) => {
            const d = setMonth(month, m);
            const active = m === month.getMonth();
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  showMonth(d);
                  setView("days");
                }}
                aria-pressed={active}
                className={cn(
                  "h-10 cursor-pointer rounded-pill text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60",
                  active
                    ? "bg-primary font-bold text-primary-foreground"
                    : "hover:bg-foreground/[0.06]"
                )}
              >
                {format(d, "MMM")}
              </button>
            );
          })}
        </div>
      ) : (
        <div ref={gridRef} role="grid" aria-label={format(month, "MMMM yyyy")} onKeyDown={handleGridKey}>
          <div role="row" className="grid grid-cols-7">
            {WEEKDAYS.map((d, i) => (
              <div
                key={i}
                role="columnheader"
                aria-label={WEEKDAY_NAMES[i]}
                className="flex h-8 items-center justify-center text-xs font-medium text-muted-foreground"
              >
                {d}
              </div>
            ))}
          </div>
          {weeks.map((week, w) => (
            <div key={w} role="row" className="grid grid-cols-7">
              {week.map((d) => {
                const iso = format(d, ISO);
                const isSelected = selected !== null && isSameDay(d, selected);
                const isToday = isSameDay(d, today);
                const outside = !isSameMonth(d, month);
                const disabled = isDisabled(d);
                const isFocusStop = isSameDay(d, focused);
                return (
                  <div key={iso} role="gridcell" aria-selected={isSelected} className="flex justify-center py-0.5">
                    <button
                      type="button"
                      data-day={iso}
                      tabIndex={isFocusStop ? 0 : -1}
                      aria-label={format(d, "EEEE, MMMM d, yyyy")}
                      aria-current={isToday ? "date" : undefined}
                      aria-disabled={disabled || undefined}
                      onClick={() => {
                        if (disabled) return;
                        onSelect(iso);
                      }}
                      onFocus={() => {
                        if (!isSameDay(d, focused)) setFocused(d);
                      }}
                      className={cn(
                        "size-9 rounded-full text-sm tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60",
                        disabled
                          ? "cursor-not-allowed text-muted-foreground/50 line-through decoration-muted-foreground/40"
                          : "cursor-pointer",
                        !disabled && !isSelected && "hover:bg-foreground/[0.06]",
                        !disabled && outside && !isSelected && "text-muted-foreground",
                        isToday && !isSelected && "font-bold ring-1 ring-inset ring-foreground/30",
                        isSelected && "bg-primary font-bold text-primary-foreground"
                      )}
                    >
                      {d.getDate()}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-border pt-3">
        {onClear ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        ) : (
          <span />
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={todayDisabled}
          onClick={() => onSelect(format(today, ISO))}
        >
          Today
        </Button>
      </div>
    </div>
  );
}
