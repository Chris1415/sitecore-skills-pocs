import { cn } from "@/lib/atoms-utils";
import { type CSSProperties, useId } from "react";
import type {
  ContainerBackground,
  ContainerBorder,
  ContainerBreakpoint,
  ContainerProps,
} from "./container.props";

// Gap keywords can't take part in calc(), so column sizing skips the gap deduction for them.
const GAP_KEYWORDS = new Set([
  "normal",
  "initial",
  "unset",
  "inherit",
  "revert",
  "revert-layer",
]);

// Strips characters that could break out of a generated CSS rule body.
const sanitizeCssValue = (value: string) => value.replace(/[{};]/g, "");

// Allowlist for document values written into a stylesheet: lengths, colours, keywords, calc() and var(). Stripping characters is not enough, since comments, quotes and backslashes also change how CSS parses.
const isSafeCssValue = (value: string) => {
  if (!/^[a-zA-Z0-9#%.,\s()+\-_*/]+$/.test(value) || /\/\*|\*\//.test(value)) {
    return false;
  }
  let depth = 0;
  for (const char of value) {
    depth += char === "(" ? 1 : char === ")" ? -1 : 0;
    if (depth < 0) return false;
  }
  return depth === 0;
};

// Only http(s) or root-relative URLs, with nothing that needs escaping inside the quotes.
const isSafeCssUrl = (value: string) =>
  /^url\("(https?:\/\/|\/)[^\s"'\\<>(){}]*"\)$/.test(value);

// Escapes characters that could break out of a quoted CSS url().
const toCssUrl = (url: string) =>
  `url("${url.replace(/["\\\n\r]/g, (char) => `\\${char.charCodeAt(0).toString(16)} `)}")`;

// Returns the horizontal part of a `gap` value, or undefined when it can't be used in calc().
const getColumnGap = (gap = ""): string | undefined => {
  const value = sanitizeCssValue(gap).trim();
  let columnGap = value;
  let depth = 0;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if (depth === 0 && /\s/.test(char)) {
      columnGap = value.slice(index).trim();
      break;
    }
  }

  const isUnusableInCalc =
    !isSafeCssValue(columnGap) ||
    GAP_KEYWORDS.has(columnGap.toLowerCase()) ||
    Number(columnGap) === 0;
  return isUnusableInCalc ? undefined : columnGap;
};

// `of :not(code.scpm, style)` skips editing-chrome markers and a nested Container's <style>, so indexes match the real children.
const buildColumnRules = (
  scopeClass: string,
  columns: number | string[],
  columnGap?: string,
): string[] => {
  const flexItemDeclarations = (basis: string) =>
    `flex: 0 0 ${basis} !important; max-width: ${basis} !important; height: 100% !important;`;

  if (typeof columns === "number") {
    const basis = columnGap
      ? `calc((100% - ${columns - 1} * ${columnGap}) / ${columns})`
      : `calc(100% / ${columns})`;
    return [`.${scopeClass} > * { ${flexItemDeclarations(basis)} }`];
  }

  const columnCount = columns.length;
  return columns.map((columnWidth, index) => {
    const cleaned = sanitizeCssValue(columnWidth).trim();
    const width = isSafeCssValue(cleaned) ? cleaned : "auto";
    // Each percentage column absorbs an equal share of the total gap so the row still sums to 100%.
    const basis =
      columnGap && columnCount > 1 && width.endsWith("%")
        ? `calc(${width} - ${columnCount - 1} * ${columnGap} / ${columnCount})`
        : width;
    return `.${scopeClass} > *:nth-child(${index + 1} of :not(code.scpm, style)) { ${flexItemDeclarations(basis)} }`;
  });
};

const buildBackgroundStyle = (
  background?: ContainerBackground,
): CSSProperties => ({
  backgroundColor: background?.color,
  backgroundImage: background?.image ? toCssUrl(background.image) : undefined,
  backgroundPosition: background?.position,
  backgroundSize: background?.size,
  backgroundRepeat: background?.repeat as CSSProperties["backgroundRepeat"],
  backgroundAttachment:
    background?.attachment as CSSProperties["backgroundAttachment"],
});

const buildBorderStyle = (border?: ContainerBorder): CSSProperties => ({
  borderWidth: border?.width,
  borderStyle: border?.style,
  borderColor: border?.color,
  borderRadius: border?.radius,
});

const buildContainerStyle = ({
  direction = "row",
  // A wrapping column lets wide children spill sideways on large screens (principle D2).
  wrap = direction === "column" ? "nowrap" : "wrap",
  justify,
  align,
  gap,
  padding,
  margin,
  width,
  height,
  opacity,
  background,
  border,
}: ContainerBreakpoint): CSSProperties => ({
  display: "flex",
  flexDirection: direction,
  flexWrap: wrap,
  justifyContent: justify,
  alignItems: align,
  gap,
  padding,
  margin,
  width,
  height,
  opacity,
  ...buildBackgroundStyle(background),
  ...buildBorderStyle(border),
});

const BREAKPOINT_WIDTHS = { sm: 640, md: 768, lg: 1024, xl: 1280 };

// Each entry inherits from those before it, and columns imply row unless direction is set too.
const resolveLayouts = (breakpoints: ContainerBreakpoint[]) => {
  const [first, ...rest] = breakpoints;
  const steps = rest
    .filter((entry) => entry.from)
    .sort((a, b) => BREAKPOINT_WIDTHS[a.from!] - BREAKPOINT_WIDTHS[b.from!]);
  let layout = first;
  return [
    { min: 0, layout: first },
    ...steps.map((entry) => {
      layout = {
        ...layout,
        ...(entry.columns && !entry.direction
          ? { direction: "row" as const }
          : {}),
        ...entry,
      };
      return { min: BREAKPOINT_WIDTHS[entry.from!], layout };
    }),
  ];
};

const serializeStyle = (style: CSSProperties) =>
  Object.entries(style)
    .filter(([name, value]) =>
      value === undefined
        ? false
        : name === "backgroundImage"
          ? isSafeCssUrl(String(value))
          : isSafeCssValue(String(value)),
    )
    .map(
      ([name, value]) =>
        `${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value};`,
    )
    .join(" ");

// A style attribute would beat a media query, so a responsive Container puts its layout in CSS. Ranges never overlap, so !important column rules don't fight.
const buildResponsiveCss = (
  scopeClass: string,
  breakpoints: ContainerBreakpoint[],
) => {
  const layouts = resolveLayouts(breakpoints);
  return layouts
    .map(({ min, layout }, index) => {
      const next = layouts[index + 1]?.min;
      const query = [
        min ? `(min-width: ${min}px)` : "",
        next ? `(max-width: ${next - 0.02}px)` : "",
      ]
        .filter(Boolean)
        .join(" and ");
      const rules = [
        `.${scopeClass} { ${serializeStyle(buildContainerStyle(layout))} }`,
      ];
      if ((layout.direction ?? "row") === "row" && layout.columns) {
        rules.push(
          ...buildColumnRules(
            scopeClass,
            layout.columns,
            getColumnGap(layout.gap),
          ),
        );
      }
      return query
        ? `@media ${query} { ${rules.join(" ")} }`
        : rules.join(" ");
    })
    .join("\n");
};

export function Container({
  breakpoints,
  className,
  style,
  children,
  ...rest
}: ContainerProps) {
  const scopeClass = `sc-container-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const layout = breakpoints?.[0] ?? {};
  const responsive = (breakpoints?.length ?? 0) > 1;
  const { columns, direction = "row", gap } = layout;

  const columnsCss = responsive
    ? buildResponsiveCss(scopeClass, breakpoints!)
    : direction === "row" && columns
      ? buildColumnRules(scopeClass, columns, getColumnGap(gap)).join("\n")
      : "";

  return (
    <>
      {columnsCss ? <style>{columnsCss}</style> : null}
      <div
        {...rest}
        data-slot="container"
        className={cn("sc-container", scopeClass, layout.className, className)}
        style={responsive ? style : { ...buildContainerStyle(layout), ...style }}
      >
        {children}
      </div>
    </>
  );
}
