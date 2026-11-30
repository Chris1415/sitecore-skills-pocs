import Link from "next/link";

import { cn } from "@/lib/atoms-utils";

import type { ButtonProps } from "./button.schema";

const buttonClassName = cn(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0",
  "h-10 min-w-10 px-4 rounded-full text-sm font-semibold",
  "[&_svg]:pointer-events-none [&_svg]:w-[1.375rem] [&_svg]:h-[1.375rem] [&_svg]:shrink-0",
  "transition-all cursor-pointer",
  "disabled:pointer-events-none disabled:opacity-50",
  "outline-none focus-visible:ring-[color:var(--ds-color-focus)] focus-visible:ring-[3px]",
  "aria-invalid:ring-[color:var(--ds-color-danger)] aria-invalid:border-[color:var(--ds-color-danger)]",
);

const variantClasses = {
  primary:
    "bg-[var(--ds-color-brand)] text-[color:var(--ds-color-on-brand)] hover:bg-[var(--ds-color-brand-hover)]",
  secondary:
    "border border-[var(--ds-color-border)] text-[color:var(--ds-color-text)] hover:bg-[var(--ds-color-hover-tint)]",
  ghost:
    "text-[color:var(--ds-color-text)] hover:bg-[var(--ds-color-hover-tint)]",
  inverse:
    "bg-[var(--ds-color-text-inverse)] text-[color:var(--ds-color-text)] hover:bg-[var(--ds-color-inverse-hover)]",
  "outline-inverse":
    "border border-[var(--ds-color-border-inverse)] text-[color:var(--ds-color-text-inverse)] hover:bg-[var(--ds-color-hover-tint-inverse)]",
};

function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

function Button({
  className,
  link,
  placeHolderText,
  ariaLabel,
  accessibleName,
  variant = "primary",
}: ButtonProps) {
  const linkValue = link?.value;
  const href = linkValue?.href?.trim() ?? "";
  const querystring = linkValue?.querystring ? `?${linkValue.querystring}` : "";
  const anchor =
    linkValue?.linktype !== "anchor" && linkValue?.anchor
      ? `#${linkValue.anchor}`
      : "";
  const destination = href ? `${href}${querystring}${anchor}` : "";
  const linkText = linkValue?.text?.trim() ?? "";
  const placeholder = placeHolderText?.trim() ?? "";
  const content = linkText ? (
    linkText
  ) : placeholder ? (
    <span className="text-[color:var(--ds-color-text-muted)]" data-button-placeholder>
      {placeholder}
    </span>
  ) : null;

  if (!destination && content == null) {
    return null;
  }

  const authoredName =
    accessibleName?.value == null ? "" : String(accessibleName.value).trim();
  const resolvedAriaLabel =
    authoredName || ariaLabel || linkText || placeholder || undefined;
  const classes = cn(
    buttonClassName,
    variantClasses[variant],
    linkValue?.class,
    linkValue?.className,
    className,
  );

  if (destination) {
    const external = isExternalHref(href);
    const target = linkValue?.target ?? (external ? "_blank" : undefined);
    const rel = target === "_blank" ? "noopener noreferrer" : undefined;

    if (external) {
      return (
        <a
          data-slot="button-atom"
          className={classes}
          href={destination}
          target={target}
          rel={rel}
          title={linkValue?.title}
          aria-label={resolvedAriaLabel}
        >
          {content}
        </a>
      );
    }

    return (
      <Link
        data-slot="button-atom"
        className={classes}
        href={destination}
        target={target}
        rel={rel}
        title={linkValue?.title}
        aria-label={resolvedAriaLabel}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      data-slot="button-atom"
      className={classes}
      type="button"
      aria-label={resolvedAriaLabel}
    >
      {content}
    </button>
  );
}

export { Button };
