import { linkFieldSchema } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const linkCatalogDefinition = {
  props: z.object({
    link: linkFieldSchema().describe("Sitecore General Link field for the link text and destination."),
    tone: z
      .enum(["default", "muted", "brand", "inverse"])
      .optional()
      .describe("Text colour from the design tokens. Use inverse on dark backgrounds. Defaults to brand."),
    underline: z
      .enum(["always", "hover", "none"])
      .optional()
      .describe("When the link is underlined. Use none only where the context makes it obvious that it is a link, such as a footer list. Defaults to hover."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer tone and underline."),
  }),
  description:
    "Action: an inline text link, for example \"Read the full story\" or a link in a list. Use Button for the main call to action.",
  example: { link: { value: { href: "/", text: "Read the full story" } }, tone: "brand" },
  slots: [],
  version: "1.0.0",
};

export type LinkProps = z.infer<typeof linkCatalogDefinition.props>;
