// The star field on Kart, before the quests are ready

// The part of the drawing above the text
export const DRAWN_MAP = { width: 390, height: 557 };
export const NORTH_STAR = { x: 195, y: 298 };
export const RINGS = [62, 118, 174, 230]; // How far from the North Star

/** Where each star is, and how many seconds until it lights up the first time. */
export const mapStars = [
  { x: 46, y: 256, wakesAfter: 3.3 },
  { x: 34, y: 172, wakesAfter: 7.6 },
  { x: 92, y: 122, wakesAfter: 5.2 },
  { x: 120, y: 192, wakesAfter: 8.5 },
  { x: 158, y: 242, wakesAfter: 8.8 },
  { x: 346, y: 244, wakesAfter: 0.9 },
  { x: 336, y: 162, wakesAfter: 0.2 },
  { x: 272, y: 120, wakesAfter: 11.7 },
  { x: 240, y: 210, wakesAfter: 3.6 },
  { x: 42, y: 360, wakesAfter: 3.3 },
  { x: 62, y: 448, wakesAfter: 13.9 },
  { x: 132, y: 472, wakesAfter: 6.6 },
  { x: 142, y: 378, wakesAfter: 11.7 },
  { x: 350, y: 350, wakesAfter: 6.7 },
  { x: 318, y: 410, wakesAfter: 8.9 },
  { x: 344, y: 480, wakesAfter: 2.1 },
  { x: 262, y: 484, wakesAfter: 8.9 },
  { x: 242, y: 382, wakesAfter: 12.2 },
];

type Area = { width: number; height: number };

/** Fits the drawing in the space above the text, so no star ends up behind the text on a short phone. */
export function fitMap(area: Area) {
  const scale = Math.min(area.width / DRAWN_MAP.width, area.height / DRAWN_MAP.height);
  const left = (area.width - DRAWN_MAP.width * scale) / 2;
  const top = (area.height - DRAWN_MAP.height * scale) / 2;
  return { scale, place: ({ x, y }: { x: number; y: number }) => ({ x: left + x * scale, y: top + y * scale }) };
}
