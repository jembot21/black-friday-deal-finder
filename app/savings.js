// app/savings.js — Savings summary calculation and financial analytics
// Computes verified aggregate savings, retailer breakdowns, and inflation alert metrics.

/**
 * Formats a numerical amount as a currency string ($X,XXX or $X,XXX.XX)
 * @param {number} amount
 * @param {boolean} includeCents
 * @returns {string}
 */
export function formatCurrency(amount, includeCents = false) {
  const num = Number(amount) || 0;
  if (includeCents) {
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return '$' + Math.round(num).toLocaleString('en-US');
}

/**
 * Calculates total verified dollar savings across a list of deals
 * @param {Array<Object>} dealsList
 * @returns {number}
 */
export function calculateTotalVerifiedSavings(dealsList) {
  return dealsList.reduce((sum, deal) => {
    const saved = Number(deal.dollars_saved || (deal.usual_price - deal.sale_price)) || 0;
    return sum + saved;
  }, 0);
}

/**
 * Calculates mean discount percentage across deals
 * @param {Array<Object>} dealsList
 * @returns {number}
 */
export function calculateAverageDiscount(dealsList) {
  if (!dealsList || dealsList.length === 0) return 0;
  const total = dealsList.reduce((sum, d) => sum + (Number(d.discount_pct) || 0), 0);
  return Math.round(total / dealsList.length);
}

/**
 * Counts deals where reference was-prices were flagged as inflated
 * @param {Array<Object>} dealsList
 * @returns {number}
 */
export function getInflatedWasPriceCount(dealsList) {
  return dealsList.filter((d) => Boolean(d.isInflated)).length;
}

/**
 * Groups verified dollar savings by retailer
 * @param {Array<Object>} dealsList
 * @returns {Array<{ store: string, totalSaved: number, dealCount: number }>}
 */
export function getSavingsByRetailer(dealsList) {
  const map = new Map();
  for (const deal of dealsList) {
    const store = deal.store;
    const saved = Number(deal.dollars_saved || (deal.usual_price - deal.sale_price)) || 0;
    if (!map.has(store)) {
      map.set(store, { store, totalSaved: 0, dealCount: 0 });
    }
    const entry = map.get(store);
    entry.totalSaved += saved;
    entry.dealCount += 1;
  }
  return Array.from(map.values()).sort((a, b) => b.totalSaved - a.totalSaved);
}

/**
 * Calculates the comprehensive savings summary object
 * @param {Array<Object>} dealsList
 * @returns {{
 *   totalSavings: number,
 *   totalSavingsFormatted: string,
 *   dealCount: number,
 *   avgDiscount: number,
 *   storeCount: number,
 *   inflatedCount: number,
 *   retailerBreakdown: Array<{ store: string, totalSaved: number, dealCount: number }>
 * }}
 */
export function calculateSavingsSummary(dealsList) {
  const totalSavings = calculateTotalVerifiedSavings(dealsList);
  const avgDiscount = calculateAverageDiscount(dealsList);
  const inflatedCount = getInflatedWasPriceCount(dealsList);
  const retailerBreakdown = getSavingsByRetailer(dealsList);

  return {
    totalSavings,
    totalSavingsFormatted: formatCurrency(totalSavings),
    dealCount: dealsList.length,
    avgDiscount,
    storeCount: retailerBreakdown.length,
    inflatedCount,
    retailerBreakdown,
  };
}
