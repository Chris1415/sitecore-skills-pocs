import { textFieldSchema } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const textCatalogDefinition = {
  props: z.object({
    text: textFieldSchema().describe("Sitecore Single-Line Text field with short plain text, such as an eyebrow, a location or a label. Rendered as text, never as HTML."),
    as: z
      .enum(["span", "p", "strong"])
      .optional()
      .describe("Element: span for text inside a line, p for a line of its own, strong for emphasis. Defaults to span."),
    size: z
      .enum(["sm", "md", "lg"])
      .optional()
      .describe("Body text size from the type scale. Left out, the text inherits the surrounding size."),
    tone: z
      .enum(["default", "muted", "brand", "inverse"])
      .optional()
      .describe("Text colour from the design tokens. Use inverse on dark backgrounds. Left out, the text inherits its colour."),
    transform: z
      .enum(["none", "uppercase"])
      .optional()
      .describe("Letter case: uppercase for an eyebrow or a label. Defaults to none."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer size, tone and transform."),
  }),
  description:
    "Typography: short plain text from a single-line field, such as an eyebrow above a heading, a location or a price line. Use Heading for titles and Paragraph for formatted copy.",
  example: { text: { value: "Limited edition" }, as: "span", size: "sm", tone: "brand", transform: "uppercase" },
  slots: [],
  version: "1.0.0",
};

export type TextProps = z.infer<typeof textCatalogDefinition.props>;
