import { itemById, shop } from "./menu.ts";

export interface Line {
  itemId: string;
  optionId?: string;
  qty: number;
}

export type Action =
  | { type: "add"; itemId: string; optionId?: string }
  | { type: "remove"; itemId: string; optionId?: string }
  | { type: "clear" };

const same = (l: Line, itemId: string, optionId?: string) => l.itemId === itemId && l.optionId === optionId;

export function cartReducer(lines: Line[], a: Action): Line[] {
  switch (a.type) {
    case "add": {
      const found = lines.find((l) => same(l, a.itemId, a.optionId));
      if (found) return lines.map((l) => (l === found ? { ...l, qty: Math.min(l.qty + 1, 20) } : l));
      return [...lines, { itemId: a.itemId, optionId: a.optionId, qty: 1 }];
    }
    case "remove":
      return lines
        .map((l) => (same(l, a.itemId, a.optionId) ? { ...l, qty: l.qty - 1 } : l))
        .filter((l) => l.qty > 0);
    case "clear":
      return [];
  }
}

export function linePrice(l: Line): number {
  const item = itemById(l.itemId);
  if (!item) return 0;
  const opt = item.options?.find((o) => o.id === l.optionId);
  return (item.price + (opt?.extra ?? 0)) * l.qty;
}

export const total = (lines: Line[]) => lines.reduce((s, l) => s + linePrice(l), 0);
export const count = (lines: Line[]) => lines.reduce((s, l) => s + l.qty, 0);

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Pickup times every 15 minutes from "now + prep time" until closing. */
export function pickupSlots(nowMinutes: number): string[] {
  const first = Math.ceil((Math.max(nowMinutes, toMin(shop.opens)) + shop.prepMinutes) / 15) * 15;
  const out: string[] = [];
  for (let m = first; m <= toMin(shop.closes) - 15; m += 15) out.push(fmt(m));
  return out;
}
