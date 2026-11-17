import { useSitecore } from "@sitecore-content-sdk/nextjs";

import { cn } from "@/lib/atoms-utils";

import type { DateProps } from "./date.schema";

const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
};

// Sitecore stores dates either as ISO ("2026-11-16T00:00:00Z") or compact ("20261116T000000Z").
// An empty date arrives as "0001-01-01T00:00:00Z".
export function parseSitecoreDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const compact = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(value.trim());
  const iso = compact ? `${compact[1]}-${compact[2]}-${compact[3]}T${compact[4]}:${compact[5]}:${compact[6]}Z` : value.trim();
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() <= 1) return undefined;
  return date;
}

function DateText({ className, date, format = "long", showTime = false, tone }: DateProps) {
  // The page language, so server and browser format identically; UTC for the same reason.
  const locale = useSitecore()?.page?.locale || "en";
  const parsed = parseSitecoreDate(date?.value);
  if (!parsed) {
    return null;
  }

  let text: string;
  try {
    text = new Intl.DateTimeFormat(locale, {
      dateStyle: format,
      timeStyle: showTime ? "short" : undefined,
      timeZone: "UTC",
    }).format(parsed);
  } catch {
    text = parsed.toISOString().slice(0, showTime ? 16 : 10).replace("T", " ");
  }

  return (
    <time
      data-slot="date"
      dateTime={parsed.toISOString()}
      className={cn(tone && toneClasses[tone], className) || undefined}
    >
      {text}
    </time>
  );
}

export { DateText };
