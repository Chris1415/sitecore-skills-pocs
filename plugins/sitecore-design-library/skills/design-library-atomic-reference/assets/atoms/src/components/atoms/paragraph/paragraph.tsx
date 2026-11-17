import { cn } from "@/lib/atoms-utils";

import type { ParagraphProps } from "./paragraph.schema";

const sizeClasses = {
  sm: "text-[length:var(--ds-font-size-body-sm)]",
  md: "text-[length:var(--ds-font-size-body)]",
  lg: "text-[length:var(--ds-font-size-body-lg)]",
};

const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
  inverse: "text-[color:var(--ds-color-text-inverse)]",
};

function Paragraph({
  className,
  richText,
  size = "md",
  tone = "default",
}: ParagraphProps) {
  const html = richText?.value?.trim() ?? "";

  if (html === "") {
    return null;
  }

  return (
    <div
      data-slot="paragraph"
      className={cn(
        "leading-relaxed",
        sizeClasses[size],
        toneClasses[tone],
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export { Paragraph };
