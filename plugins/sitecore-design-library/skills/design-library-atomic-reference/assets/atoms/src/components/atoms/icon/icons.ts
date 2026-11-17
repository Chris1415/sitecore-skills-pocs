// The design system's icon set: 24px grid, 2px stroke, round caps. A closed list on purpose:
// composers pick a name, they never paste SVG (principle C1). Add an icon here and to ICON_NAMES.
export const ICON_NAMES = [
  "arrow-right",
  "arrow-left",
  "check",
  "plus",
  "external",
  "download",
  "info",
  "star",
  "mail",
  "calendar",
  "clock",
  "map-pin",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

type Shape =
  | { d: string }
  | { circle: [number, number, number] }
  | { rect: [number, number, number, number, number] }
  | { points: string };

export const ICONS: Record<IconName, Shape[]> = {
  "arrow-right": [{ d: "M5 12h14" }, { d: "m12 5 7 7-7 7" }],
  "arrow-left": [{ d: "M19 12H5" }, { d: "m12 19-7-7 7-7" }],
  check: [{ d: "M20 6 9 17l-5-5" }],
  plus: [{ d: "M12 5v14" }, { d: "M5 12h14" }],
  external: [{ d: "M15 3h6v6" }, { d: "M10 14 21 3" }, { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }],
  download: [{ d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }, { d: "m7 10 5 5 5-5" }, { d: "M12 15V3" }],
  info: [{ circle: [12, 12, 10] }, { d: "M12 16v-4" }, { d: "M12 8h.01" }],
  star: [{ points: "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26" }],
  mail: [{ rect: [2, 4, 20, 16, 2] }, { d: "m22 7-10 6L2 7" }],
  calendar: [{ rect: [3, 4, 18, 18, 2] }, { d: "M16 2v4" }, { d: "M8 2v4" }, { d: "M3 10h18" }],
  clock: [{ circle: [12, 12, 10] }, { d: "M12 6v6l4 2" }],
  "map-pin": [{ d: "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" }, { circle: [12, 10, 3] }],
};
