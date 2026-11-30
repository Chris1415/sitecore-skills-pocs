import { dateFieldSchema } from "@sitecore-content-sdk/nextjs/atoms";
import { z } from "zod";

export const dateCatalogDefinition = {
  props: z.object({
    date: dateFieldSchema().describe("Sitecore Date or Datetime field."),
    format: z
      .enum(["short", "medium", "long", "full"])
      .optional()
      .describe("How the date is written, in the page language: short 16/11/2026, medium 16 Nov 2026, long 16 November 2026, full with the weekday. Defaults to long."),
    showTime: z
      .boolean()
      .optional()
      .describe("Also show the time of day, for a Datetime field. Shown in UTC. Defaults to false."),
    tone: z
      .enum(["default", "muted"])
      .optional()
      .describe("Text colour from the design tokens. Left out, the date takes the surrounding text colour."),
    className: z.string().optional().describe("Optional extra classes, an escape hatch: prefer format and tone."),
  }),
  description:
    "Typography: a date from a Sitecore date field, written in the page language, for example a publish date or an event date.",
  example: { date: { value: "2026-11-16T00:00:00Z" }, format: "long" },
  slots: [],
  version: "1.0.0",
};

export type DateProps = z.infer<typeof dateCatalogDefinition.props>;
