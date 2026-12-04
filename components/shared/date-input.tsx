"use client";

import { useRef, useState, type ComponentProps, type KeyboardEvent, type Ref } from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar } from "./calendar";
import { cn } from "@/lib/utils";

type DateInputProps = Omit<ComponentProps<"input">, "type"> & {
  className?: string;
};

function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === "function") ref(node);
  else if (ref) ref.current = node;
}

/**
 * Set the input's value the way a user would, so React fires the caller's
 * onChange with a real event — `e.target.value` keeps working at every call
 * site, controlled or not.
 */
function setNativeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Calendar (280px) plus the popover's p-4. */
const POPOVER_WIDTH = 312;

/**
 * Typing stays native (segmented mm/dd/yyyy entry is hard to beat); only the
 * picker is ours. On touch devices the button opens the OS picker instead —
 * the iOS/Android wheels are better than anything we'd draw at that size.
 */
export function DateInput({
  className,
  ref,
  onKeyDown,
  disabled,
  readOnly,
  min,
  max,
  required,
  ...props
}: DateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pickedRef = useRef(false);
  const [open, setOpen] = useState(false);
  // A field wider than the calendar lines it up under the icon (right edge);
  // a narrower one keeps the left edges together so it doesn't hang off-side.
  const [align, setAlign] = useState<"start" | "end">("start");
  const [pickerValue, setPickerValue] = useState("");

  const minStr = typeof min === "string" ? min : undefined;
  const maxStr = typeof max === "string" ? max : undefined;

  function handleOpenChange(next: boolean) {
    const input = inputRef.current;
    if (next && input) {
      if (window.matchMedia?.("(pointer: coarse)").matches && typeof input.showPicker === "function") {
        try {
          input.showPicker();
          return;
        } catch {
          // Fall through to our picker.
        }
      }
      setPickerValue(input.value);
      setAlign((wrapperRef.current?.offsetWidth ?? 0) > POPOVER_WIDTH ? "end" : "start");
      pickedRef.current = false;
    }
    setOpen(next);
  }

  function commit(value: string) {
    const input = inputRef.current;
    if (input) setNativeValue(input, value);
    pickedRef.current = true;
    setOpen(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    // Alt+↓ is the platform shortcut for "open the picker" — make it open ours.
    if (e.altKey && e.key === "ArrowDown" && !disabled && !readOnly) {
      e.preventDefault();
      handleOpenChange(true);
    }
  }

  const locked = disabled || readOnly;

  return (
    <div ref={wrapperRef} className="relative">
      <input
        ref={(node) => {
          inputRef.current = node;
          assignRef(ref, node);
        }}
        type="date"
        disabled={disabled}
        readOnly={readOnly}
        min={min}
        max={max}
        required={required}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-10 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 pr-10 text-base outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 placeholder:text-muted-foreground dark:bg-input",
          // The native picker button is replaced by ours below.
          "[&::-webkit-calendar-picker-indicator]:hidden",
          className
        )}
        {...props}
      />
      <Popover open={open} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                disabled={locked}
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Choose date"
                    className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground hover:text-foreground disabled:text-muted-foreground/40 [&_svg:not([class*='size-'])]:size-4"
                  />
                }
              />
            }
          >
            <CalendarIcon aria-hidden />
          </TooltipTrigger>
          <TooltipContent side="bottom">Choose date</TooltipContent>
        </Tooltip>
        <PopoverContent
          anchor={wrapperRef}
          align={align}
          className="w-auto p-4"
          // The calendar focuses its own day once mounted.
          initialFocus={false}
          finalFocus={() => (pickedRef.current ? inputRef.current : true)}
        >
          <Calendar
            value={pickerValue}
            min={minStr}
            max={maxStr}
            onSelect={commit}
            onClear={required ? undefined : () => commit("")}
            autoFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
