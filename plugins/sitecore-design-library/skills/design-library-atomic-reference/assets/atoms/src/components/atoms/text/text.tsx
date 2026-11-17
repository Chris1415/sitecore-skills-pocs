import { createElement } from "react";

import { cn } from "@/lib/atoms-utils";

import type { TextProps } from "./text.schema";

const sizeClasses = {
  sm: "text-[length:var(--ds-font-size-body-sm)]",
  md: "text-[length:var(--ds-font-size-body)]",
  lg: "text-[length:var(--ds-font-size-body-lg)]",
};

const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
  brand: "text-[color:var(--ds-color-brand)]",
  inverse: "text-[color:var(--ds-color-text-inverse)]",
};

function PlainText({ as = "span", className, size, text, tone, transform }: TextProps) {
  const value = text?.value == null ? "" : String(text.value).trim();
  if (!value) {
    return null;
  }

  // React escapes the string: a single-line field is never rendered as HTML (principle B3).
  return createElement(
    as,
    {
      "data-slot": "text",
      className:
        cn(
          size && sizeClasses[size],
          tone && toneClasses[tone],
          transform === "uppercase" && "uppercase tracking-wide",
          className,
        ) || undefined,
    },
    value,
  );
}

export { PlainText };
