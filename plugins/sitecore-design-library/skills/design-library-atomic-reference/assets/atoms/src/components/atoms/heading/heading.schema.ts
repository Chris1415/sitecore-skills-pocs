import { textFieldSchema } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const headingCatalogDefinition = {
  props: z.object({
    text: textFieldSchema().describe(
      "Sitecore Single-Line Text field with the heading text. Plain text is preferred; an older value that wraps the text in one heading tag, such as <h2>Title</h2>, still works and sets the level. Any other markup is removed.",
    ),
    level: z
      .enum(["h1", "h2", "h3", "h4", "h5", "h6"])
      .optional()
      .describe("Heading level for the document outline, independent of the visual size. Use one h1 per page. Left out, the level comes from a tag in the text, otherwise h2."),
    size: z
      .enum(["sm", "md", "lg", "xl", "2xl"])
      .optional()
      .describe("Visual size from the type scale, independent of the heading tag. Left out, the heading inherits the surrounding text size."),
    tone: z
      .enum(["default", "muted", "inverse", "brand"])
      .optional()
      .describe("Text colour from the design tokens. Use inverse on dark backgrounds. Left out, the heading inherits its colour."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer size and tone."),
  }),
  description:
    "Typography: a heading from a text field. Use it for titles; choose the level for the outline and the size for the look.",
  example: {
    text: { value: "Build faster with Content Kit" },
    level: "h2",
    size: "lg",
  },
  slots: [],
  version: "1.1.0",
};

export type HeadingProps = z.infer<typeof headingCatalogDefinition.props>;
