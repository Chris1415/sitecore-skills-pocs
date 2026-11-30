import NextLink from "next/link";

import { cn } from "@/lib/atoms-utils";

import type { LinkProps } from "./link.schema";

const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
  brand: "text-[color:var(--ds-color-brand)]",
  inverse: "text-[color:var(--ds-color-text-inverse)]",
};

const underlineClasses = {
  always: "underline underline-offset-4",
  hover: "no-underline hover:underline underline-offset-4",
  none: "no-underline",
};

function TextLink({ className, link, tone = "brand", underline = "hover" }: LinkProps) {
  const value = link?.value;
  const href = value?.href?.trim() ?? "";
  const text = value?.text?.trim() ?? "";
  if (!href || !text) {
    return null;
  }

  const querystring = value?.querystring ? `?${value.querystring}` : "";
  const anchor = value?.linktype !== "anchor" && value?.anchor ? `#${value.anchor}` : "";
  const destination = `${href}${querystring}${anchor}`;
  const external = /^https?:\/\//i.test(href);
  const target = value?.target || (external ? "_blank" : undefined);
  const classes = cn(
    "font-medium outline-none rounded-sm focus-visible:ring-[3px] focus-visible:ring-[color:var(--ds-color-focus)]",
    toneClasses[tone],
    underlineClasses[underline],
    className,
  );
  const shared = {
    "data-slot": "link",
    className: classes,
    target,
    rel: target === "_blank" ? "noopener noreferrer" : undefined,
    title: value?.title,
  };

  return external ? (
    <a {...shared} href={destination}>
      {text}
    </a>
  ) : (
    <NextLink {...shared} href={destination}>
      {text}
    </NextLink>
  );
}

export { TextLink };
