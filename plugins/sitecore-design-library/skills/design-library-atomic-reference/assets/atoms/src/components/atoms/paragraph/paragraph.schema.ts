import { richTextFieldSchema } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const paragraphCatalogDefinition = {
  props: z.object({
    richText: richTextFieldSchema().describe(
      "Sitecore Rich Text field for the paragraph HTML.",
    ),
    size: z
      .enum(["sm", "md", "lg"])
      .optional()
      .describe("Body text size from the type scale. Defaults to md."),
    tone: z
      .enum(["default", "muted", "inverse"])
      .optional()
      .describe("Text colour from the design tokens. Use inverse on dark backgrounds. Defaults to default."),
    className: z.string().optional().describe("Optional extra classes."),
  }),
  description:
    "Typography: displays body copy from a rich-text field (emphasis, links, lists).",
  example: {
    richText: {
      value:
        "<p>Content Kit gives teams governed, accessible building blocks so they can ship polished pages <strong>faster</strong>.</p>",
    },
  },
  slots: [],
  version: "1.0.0",
};

export type ParagraphProps = z.infer<typeof paragraphCatalogDefinition.props>;
