import { withPropMeta } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

// Layout is a closed set of tokens, not free classes: a composer picks from the
// design system's spacing scale instead of typing arbitrary Tailwind.
export const stackCatalogDefinition = {
  props: z.object({
    direction: withPropMeta(
      z.enum(["column", "row"]).default("column").describe("Main axis."),
      { control: "select" },
    ),
    gap: withPropMeta(
      z.enum(["none", "sm", "md", "lg", "xl"]).default("md").describe("Space between children."),
      { control: "select" },
    ),
    align: withPropMeta(
      z.enum(["start", "center", "end", "stretch"]).default("stretch").describe("Cross-axis alignment."),
      { control: "select" },
    ),
    justify: withPropMeta(
      z.enum(["start", "center", "end", "between"]).default("start").describe("Main-axis distribution."),
      { control: "select" },
    ),
    padding: withPropMeta(
      z.enum(["none", "sm", "md", "lg", "xl"]).default("none").describe("Inner padding."),
      { control: "select" },
    ),
    wrap: withPropMeta(z.boolean().default(false).describe("Wrap children onto new lines (row only)."), {
      control: "checkbox",
    }),
    className: z.string().optional().describe("Optional extra classes (escape hatch)."),
  }),
  description:
    "Category: Layout. Container that arranges child atoms in a column or row on the design system's spacing scale. Use it for flow; use Container for grids and responsive columns.",
  example: { direction: "column", gap: "md" },
  slots: ["default"],
  version: "1.1.1",
};

export type StackProps = z.infer<typeof stackCatalogDefinition.props>;
