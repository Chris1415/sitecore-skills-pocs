import type { KeyboardEvent } from "react";

import { cn } from "@/lib/atoms-utils";

import type { NumberProps } from "./number.schema";

const inputClassName = cn(
  "flex h-10 w-full min-w-0 rounded-md border px-3 py-1",
  "border-[color:var(--ds-color-border)] bg-[var(--ds-color-surface-raised)] text-[color:var(--ds-color-text)]",
  "text-sm outline-none transition-[color]",
  "placeholder:text-[color:var(--ds-color-text-muted)]",
  "selection:bg-[var(--ds-color-brand)] selection:text-[color:var(--ds-color-on-brand)]",
  "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
  "focus:border-[color:var(--ds-color-brand)] focus:ring-1 focus:ring-[color:var(--ds-color-brand)]",
  "aria-invalid:border-[color:var(--ds-color-danger)] aria-invalid:ring-[color:var(--ds-color-danger)]",
  "tabular-nums",
);

function labelText(value: string | number | undefined): string {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return "";
}

function NumericInput({
  className,
  label,
  value,
  min,
  max,
  decimalsAllowed = true,
}: NumberProps) {
  const resolvedLabel = labelText(label?.value);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!decimalsAllowed && (event.key === "." || event.key === ",")) {
      event.preventDefault();
    }
  };

  return (
    <label
      data-slot="number"
      className="flex w-full max-w-full flex-col gap-1.5"
    >
      {resolvedLabel ? (
        <span className="text-sm font-medium text-[color:var(--ds-color-text)] leading-none">
          {resolvedLabel}
        </span>
      ) : null}
      <input
        type="number"
        data-slot="input"
        inputMode={decimalsAllowed ? "decimal" : "numeric"}
        min={min}
        max={max}
        step={decimalsAllowed ? "any" : 1}
        defaultValue={value}
        onKeyDown={handleKeyDown}
        className={cn(inputClassName, className)}
      />
    </label>
  );
}

export { NumericInput };
