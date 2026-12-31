// The part of a price history everyone gets (lib/history-access.ts): the last 7 days, plus how far back the record goes. The page and
// the quick view's data carry only this; a Premium member's browser asks for the full series itself.
import { FREE_WINDOW, windowPoints } from "./history-access";

export type DayPrice = [day: string, price: number];
export interface WeekOfHistory {
  week: DayPrice[];
  /** Days from the first recorded one to the last. */
  recorded: number;
  since: string;
}

const dayNo = (iso: string) => Math.floor(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000);
const isoOf = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);

/** The last `days` + 1 days of a dated series. A price holds until the next check, so the day before a gap opens the window. */
export function lastDays(points: readonly DayPrice[], days: number): DayPrice[] {
  const last = points[points.length - 1];
  if (!last || days === Infinity) return [...points];
  return windowPoints(points.map(([d, p]) => [dayNo(d), p] as [number, number]), dayNo(last[0]), days + 1).map(([n, p]) => [isoOf(n), p]);
}

export function weekOfHistory(points: readonly DayPrice[]): WeekOfHistory | undefined {
  if (!points.length) return undefined;
  return { week: lastDays(points, FREE_WINDOW - 1), recorded: dayNo(points[points.length - 1][0]) - dayNo(points[0][0]) + 1, since: points[0][0] };
}
