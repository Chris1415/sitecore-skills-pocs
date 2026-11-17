import { textFieldSchema, withPropMeta } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

import { ICON_NAMES } from "./icons";

export const iconCatalogDefinition = {
  props: z.object({
    name: withPropMeta(
      z.enum(ICON_NAMES).describe("Which icon from the design system's set."),
      { control: "select" },
    ),
    size: z
      .enum(["sm", "md", "lg", "xl"])
      .optional()
      .describe("Size: sm 16px, md 20px, lg 24px, xl 32px. Defaults to md."),
    tone: z
      .enum(["default", "muted", "brand", "inverse"])
      .optional()
      .describe("Colour from the design tokens. Left out, the icon takes the surrounding text colour."),
    label: textFieldSchema()
      .optional()
      .describe("Sitecore Single-Line Text field with an accessible name. Fill it only when the icon carries meaning on its own; leave it empty for a decorative icon next to text."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer size and tone."),
  }),
  description:
    "Media: a small icon from a fixed set, for example an arrow next to a link or a check in a list. Never for illustrations or logos.",
  example: { name: "arrow-right", size: "md" },
  slots: [],
  version: "1.0.0",
};

export type IconProps = z.infer<typeof iconCatalogDefinition.props>;
