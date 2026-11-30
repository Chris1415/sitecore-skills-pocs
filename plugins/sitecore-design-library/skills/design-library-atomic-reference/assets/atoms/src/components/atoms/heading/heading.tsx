import { createElement } from "react";

import { cn } from "@/lib/atoms-utils";

import type { HeadingProps } from "./heading.schema";

const sizeClasses = {
  sm: "text-[length:var(--ds-font-size-sm)] leading-snug font-semibold",
  md: "text-[length:var(--ds-font-size-md)] leading-snug font-semibold",
  lg: "text-[length:var(--ds-font-size-lg)] leading-tight font-semibold tracking-tight",
  xl: "text-[length:var(--ds-font-size-xl)] leading-tight font-bold tracking-tight",
  "2xl": "text-[length:var(--ds-font-size-2xl)] leading-none font-bold tracking-tight",
};

const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
  inverse: "text-[color:var(--ds-color-text-inverse)]",
  brand: "text-[color:var(--ds-color-brand)]",
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

// Older documents store the tag inside the value ("<h2>Title</h2>"). Read the level from it and
// keep only the text: a single-line field is never rendered as HTML (principle B3).
export function parseHeading(value: string): { level?: number; text: string } {
  const tagged = /^\s*<h([1-6])(?:\s[^>]*)?>([\s\S]*)<\/h\1>\s*$/i.exec(value);
  const inner = tagged ? tagged[2] : value;
  const text = inner
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? match;
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    })
    .trim();
  return { level: tagged ? Number(tagged[1]) : undefined, text };
}

function Heading({ className, level, size, text, tone }: HeadingProps) {
  const value = text?.value;

  if (typeof value !== "string" || value === "") {
    return null;
  }

  const parsed = parseHeading(value);
  if (!parsed.text) {
    return null;
  }

  const tag = level ?? (parsed.level ? (`h${parsed.level}` as const) : "h2");

  return createElement(
    tag,
    {
      "data-slot": "heading",
      className:
        cn(size && sizeClasses[size], tone && toneClasses[tone], className) ||
        undefined,
    },
    parsed.text,
  );
}

export { Heading };
