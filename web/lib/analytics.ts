/**
 * Privacy-friendly visit counting (GoatCounter: no cookies, no personal data) is off unless
 * NEXT_PUBLIC_GOATCOUNTER is set at build time, e.g. https://<code>.goatcounter.com/count.
 * Plain module on purpose: server pages read it too (the home page says whether visits are counted).
 */
export const ANALYTICS_URL = process.env.NEXT_PUBLIC_GOATCOUNTER ?? "";
