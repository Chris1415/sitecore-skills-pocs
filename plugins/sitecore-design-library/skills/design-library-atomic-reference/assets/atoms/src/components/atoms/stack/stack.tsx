import type { ReactNode } from "react";

import { cn } from "@/lib/atoms-utils";

import type { StackProps } from "./stack.schema";

// Literal class strings so the build-time Tailwind scan emits them; atom-internal
// classes are never compiled at runtime (only Document classNames are).
const GAP = { none: "gap-0", sm: "gap-[var(--ds-space-sm)]", md: "gap-[var(--ds-space-md)]", lg: "gap-[var(--ds-space-lg)]", xl: "gap-[var(--ds-space-xl)]" } as const;
const PADDING = { none: "p-0", sm: "p-[var(--ds-space-md)]", md: "p-[var(--ds-space-lg)]", lg: "p-[var(--ds-space-xl)]", xl: "p-[var(--ds-space-2xl)]" } as const;
const ALIGN = { start: "items-start", center: "items-center", end: "items-end", stretch: "items-stretch" } as const;
const JUSTIFY = { start: "justify-start", center: "justify-center", end: "justify-end", between: "justify-between" } as const;

function Stack({
  direction = "column",
  gap = "md",
  align = "stretch",
  justify = "start",
  padding = "none",
  wrap = false,
  className,
  children,
}: Partial<StackProps> & { children?: ReactNode }) {
  return (
    <div
      data-slot="stack"
      className={cn(
        "flex",
        direction === "row" ? "flex-row" : "flex-col",
        wrap && direction === "row" && "flex-wrap",
        GAP[gap],
        ALIGN[align],
        JUSTIFY[justify],
        PADDING[padding],
        className,
      )}
    >
      {children}
    </div>
  );
}

export { Stack };
