import {
  linkFieldSchema,
  textFieldSchema,
  withPropMeta,
} from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const buttonCatalogDefinition = {
  props: z.object({
    link: linkFieldSchema().describe(
      "Sitecore General Link field for the button label and optional destination.",
    ),
    variant: z
      .enum(["primary", "secondary", "ghost", "inverse", "outline-inverse"])
      .optional()
      .describe("Visual weight from the design tokens: primary is filled, secondary is outlined, ghost has no border, inverse is filled for dark backgrounds, outline-inverse is outlined for dark backgrounds (pair it with inverse). Defaults to primary."),
    accessibleName: textFieldSchema()
      .optional()
      .describe("Sitecore Single-Line Text field that overrides the accessible name when the visible label is not descriptive, such as \"Read more\". Authors can translate it."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer variant."),
    placeHolderText: withPropMeta(
      z
        .string()
        .optional()
        .describe("Composer hint shown while the link has no text. Not content: authors never see it on a live page."),
      { control: "text" },
    ),
    ariaLabel: withPropMeta(
      z
        .string()
        .optional()
        .describe("Deprecated: use accessibleName, which authors can edit and translate. Still read when accessibleName is empty."),
      { control: "text" },
    ),
  }),
  description:
    "Action: a button or link for a call to action or navigation. Choose the look with variant; colours come from the design tokens.",
  example: {
    link: { value: { href: "/", text: "Get started" } },
    variant: "primary",
  },
  slots: [],
  version: "1.2.0",
};

export type ButtonProps = z.infer<typeof buttonCatalogDefinition.props>;
