"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { buyerBabyAgeMonthsOptions } from "@/lib/cart-buyer-age";
import { formatBabyAgeLabel } from "@/lib/baby-age";

export type BabyAgePickerHandle = {
  focus: () => void;
  open: () => void;
};

type Props = {
  value: number | null;
  onChange: (months: number) => void;
  invalid?: boolean;
  className?: string;
};

function optionLabel(months: number): string {
  if (months === 0) return "Newborn";
  if (months === 1) return "1 mo";
  return `${months} mo`;
}

function selectedSummary(months: number): string {
  return `Baby’s age: ${formatBabyAgeLabel(months)}`;
}

export const BabyAgePicker = forwardRef<BabyAgePickerHandle, Props>(
  function BabyAgePicker({ value, onChange, invalid = false, className }, ref) {
    const months = useMemo(() => buyerBabyAgeMonthsOptions(), []);
    const listId = useId();
    const labelId = useId();
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);

    const close = useCallback(() => {
      setOpen(false);
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }, []);

    const openPicker = useCallback(() => {
      const start =
        value != null
          ? Math.max(0, months.indexOf(value))
          : 0;
      setActiveIndex(start >= 0 ? start : 0);
      setOpen(true);
    }, [months, value]);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => triggerRef.current?.focus(),
        open: () => openPicker(),
      }),
      [openPicker],
    );

    useEffect(() => {
      if (!open) return;

      function onPointerDown(e: MouseEvent | PointerEvent) {
        const root = rootRef.current;
        if (!root) return;
        if (e.target instanceof Node && !root.contains(e.target)) {
          setOpen(false);
        }
      }

      function onKey(e: KeyboardEvent) {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }

      document.addEventListener("pointerdown", onPointerDown);
      document.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("pointerdown", onPointerDown);
        document.removeEventListener("keydown", onKey);
      };
    }, [open, close]);

    useLayoutEffect(() => {
      if (!open) return;
      const pop = popoverRef.current;
      const trigger = triggerRef.current;
      if (!pop || !trigger) return;

      const margin = 12;
      const tr = trigger.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      pop.style.width = "";
      const popWidth = Math.min(Math.max(pop.offsetWidth, 240), vw - margin * 2);
      pop.style.width = `${popWidth}px`;

      let left = 0;
      const overflowRight = tr.left + popWidth + margin - vw;
      if (overflowRight > 0) {
        left = -overflowRight;
      }
      if (tr.left + left < margin) {
        left = margin - tr.left;
      }
      pop.style.left = `${left}px`;

      const spaceBelow = vh - tr.bottom - margin;
      const spaceAbove = tr.top - margin;
      const desired = Math.min(280, pop.scrollHeight || 280);

      if (spaceBelow >= Math.min(desired, 160) || spaceBelow >= spaceAbove) {
        pop.style.top = "calc(100% + 6px)";
        pop.style.bottom = "auto";
        pop.style.maxHeight = `${Math.max(140, Math.min(280, spaceBelow))}px`;
      } else {
        pop.style.top = "auto";
        pop.style.bottom = "calc(100% + 6px)";
        pop.style.maxHeight = `${Math.max(140, Math.min(280, spaceAbove))}px`;
      }

      const active = optionRefs.current[activeIndex];
      active?.focus({ preventScroll: true });
      active?.scrollIntoView({ block: "nearest" });
    }, [open, activeIndex]);

    function selectMonths(m: number) {
      onChange(m);
      setOpen(false);
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }

    function onTriggerKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!open) openPicker();
      }
    }

    function onOptionKeyDown(
      e: ReactKeyboardEvent<HTMLButtonElement>,
      index: number,
    ) {
      const cols = 4;
      let next = index;

      if (e.key === "ArrowRight") next = Math.min(months.length - 1, index + 1);
      else if (e.key === "ArrowLeft") next = Math.max(0, index - 1);
      else if (e.key === "ArrowDown")
        next = Math.min(months.length - 1, index + cols);
      else if (e.key === "ArrowUp") next = Math.max(0, index - cols);
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = months.length - 1;
      else if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      } else if (e.key === "Tab") {
        setOpen(false);
        return;
      } else {
        return;
      }

      e.preventDefault();
      setActiveIndex(next);
      optionRefs.current[next]?.focus();
    }

    const rootClass = ["pb-baby-age-picker", className].filter(Boolean).join(" ");

    return (
      <div ref={rootRef} className={rootClass}>
        <span id={labelId} className="sr-only">
          Your baby’s age
        </span>
        <button
          ref={triggerRef}
          type="button"
          className={`pb-baby-age-picker__trigger${
            value == null ? " is-placeholder" : ""
          }${invalid ? " is-invalid" : ""}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={labelId}
          aria-required="true"
          aria-invalid={invalid}
          onClick={() => (open ? setOpen(false) : openPicker())}
          onKeyDown={onTriggerKeyDown}
        >
          {value == null ? (
            <span className="pb-baby-age-picker__trigger-text">
              Select your baby’s age
            </span>
          ) : (
            <>
              <span className="pb-baby-age-picker__trigger-text">
                {selectedSummary(value)}
              </span>
              <span className="pb-baby-age-picker__change">Change</span>
            </>
          )}
        </button>

        {open ? (
          <div
            ref={popoverRef}
            id={listId}
            className="pb-baby-age-picker__popover"
            role="listbox"
            aria-labelledby={labelId}
            aria-activedescendant={
              months[activeIndex] != null
                ? `${listId}-opt-${months[activeIndex]}`
                : undefined
            }
          >
            <div className="pb-baby-age-picker__grid">
              {months.map((m, index) => {
                const selected = value === m;
                return (
                  <button
                    key={m}
                    ref={(el) => {
                      optionRefs.current[index] = el;
                    }}
                    id={`${listId}-opt-${m}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`pb-baby-age-picker__option${
                      selected ? " is-selected" : ""
                    }${activeIndex === index ? " is-active" : ""}`}
                    tabIndex={activeIndex === index ? 0 : -1}
                    aria-label={formatBabyAgeLabel(m)}
                    onClick={() => selectMonths(m)}
                    onKeyDown={(e) => onOptionKeyDown(e, index)}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    {optionLabel(m)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    );
  },
);
