import { cn } from "@/lib/atoms-utils";

import type { IconProps } from "./icon.schema";
import { ICONS } from "./icons";

const SIZES = { sm: 16, md: 20, lg: 24, xl: 32 } as const;

const toneClasses = {
  default: "text-[color:var(--ds-color-text)]",
  muted: "text-[color:var(--ds-color-text-muted)]",
  brand: "text-[color:var(--ds-color-brand)]",
  inverse: "text-[color:var(--ds-color-text-inverse)]",
};

function Icon({ className, label, name, size = "md", tone }: IconProps) {
  const shapes = ICONS[name];
  if (!shapes) {
    return null;
  }

  const px = SIZES[size];
  const accessibleName = label?.value == null ? "" : String(label.value).trim();

  return (
    <svg
      data-slot="icon"
      xmlns="http://www.w3.org/2000/svg"
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("inline-block shrink-0", tone && toneClasses[tone], className)}
      role={accessibleName ? "img" : undefined}
      aria-label={accessibleName || undefined}
      aria-hidden={accessibleName ? undefined : true}
      focusable="false"
    >
      {shapes.map((shape, i) =>
        "d" in shape ? (
          <path key={i} d={shape.d} />
        ) : "circle" in shape ? (
          <circle key={i} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} />
        ) : "rect" in shape ? (
          <rect key={i} x={shape.rect[0]} y={shape.rect[1]} width={shape.rect[2]} height={shape.rect[3]} rx={shape.rect[4]} />
        ) : (
          <polygon key={i} points={shape.points} />
        ),
      )}
    </svg>
  );
}

export { Icon };
