/**
 * Money rules shared by tips and bookings.
 *
 * Every charge is in the chef's own currency (chefs.currency), never one the
 * client names. Limits are in minor units, set per market at roughly one to a
 * thousand US dollars for a tip, so a naira tip is not judged by pound limits.
 */

export const PLATFORM_FEE = 0.05;

export const TIP_LIMITS: Record<string, { min: number; max: number }> = {
  EUR: { min: 100, max: 100_000 },
  USD: { min: 100, max: 100_000 },
  GBP: { min: 100, max: 100_000 },
  AUD: { min: 100, max: 150_000 },
  CAD: { min: 100, max: 150_000 },
  NGN: { min: 50_000, max: 150_000_000 },
  KES: { min: 10_000, max: 15_000_000 },
  GHS: { min: 1_000, max: 1_500_000 },
  ZAR: { min: 1_000, max: 2_000_000 },
  INR: { min: 5_000, max: 10_000_000 },
};

/**
 * A small fixed fee the diner pays on top of a tip. Card costs have a fixed
 * part (about 25c a payment) that 5% of a small tip can't cover. The chef
 * still gets 95% of the tip itself. Roughly fifty US cents in each market.
 */
export const TIP_SERVICE_FEE: Record<string, number> = {
  EUR: 50,
  USD: 50,
  GBP: 50,
  AUD: 80,
  CAD: 70,
  NGN: 80_000,
  KES: 7_000,
  GHS: 800,
  ZAR: 1_000,
  INR: 5_000,
};

export function tipServiceFee(currency: string): number {
  return TIP_SERVICE_FEE[currency.toUpperCase()] ?? 50;
}

/** A booking can be fifty times the largest tip: a wedding is not a coffee. */
export const BOOKING_MAX_MULTIPLE = 50;

export const DEFAULT_CURRENCY = "EUR";

export function chefCurrency(chef: { currency?: unknown } | null | undefined): string {
  const c = typeof chef?.currency === "string" ? chef.currency.toUpperCase() : "";
  return TIP_LIMITS[c] ? c : DEFAULT_CURRENCY;
}

export function platformFee(amountMinor: number): number {
  return Math.round(amountMinor * PLATFORM_FEE);
}

/** 1250 + "EUR" -> "€12.50". */
export function formatMinor(amountMinor: number, currency: string): string {
  const code = currency.toUpperCase();
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code }).format(amountMinor / 100);
  } catch {
    return `${code} ${(amountMinor / 100).toFixed(2)}`;
  }
}
