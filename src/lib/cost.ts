/** Equal split: total accommodation cost ÷ number of travelers, rounded to cents. */
export function costPerTraveler(totalCost: number, travelers: number): number {
  if (!Number.isFinite(totalCost) || totalCost <= 0 || travelers <= 0) return 0;
  return Math.round((totalCost / travelers) * 100) / 100;
}

/** Nights between two ISO dates (0 when missing or reversed). */
export function nightsBetween(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  const n = Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000);
  return n > 0 ? n : 0;
}

export type VoteTally = { accommodationId: string; votes: number };

/** Leading option: most votes; ties go to the earliest-listed option. Null when no votes. */
export function leadingOption(tallies: VoteTally[]): string | null {
  let best: VoteTally | null = null;
  for (const t of tallies) if (t.votes > 0 && (!best || t.votes > best.votes)) best = t;
  return best ? best.accommodationId : null;
}

export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
