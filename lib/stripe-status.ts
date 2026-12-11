import { stripe } from "./stripe";

export type ConnectStatus = {
  connected: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  defaultCurrency: string | null;
};

const NONE: ConnectStatus = {
  connected: false, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false, defaultCurrency: null,
};

/**
 * What Stripe says about a chef's connected account. A saved account id only
 * means onboarding started; money can move only once charges are enabled.
 */
export async function connectStatus(accountId: string | null | undefined): Promise<ConnectStatus> {
  if (!accountId) return NONE;
  try {
    const a = await stripe.accounts.retrieve(accountId);
    return {
      connected: true,
      chargesEnabled: Boolean(a.charges_enabled),
      payoutsEnabled: Boolean(a.payouts_enabled),
      detailsSubmitted: Boolean(a.details_submitted),
      defaultCurrency: a.default_currency ? a.default_currency.toUpperCase() : null,
    };
  } catch {
    // An id Stripe does not know (deleted, or from another platform) can't be paid.
    return { ...NONE, connected: true };
  }
}

/** True when a diner can pay this chef right now. */
export async function canTakePayments(accountId: string | null | undefined): Promise<boolean> {
  return (await connectStatus(accountId)).chargesEnabled;
}
