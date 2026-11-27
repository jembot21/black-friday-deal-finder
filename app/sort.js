// app/sort.js — Sorting modes and comparator algorithms for TrueLow
// Supports sorting by deal score, biggest dollar saving, biggest % off, ending soon, and lowest price.

export const SORT_MODES = {
  SCORE: 'score',
  SAVED: 'saved',
  PCT: 'pct',
  ENDING: 'ending',
  PRICE: 'price',
};

/**
 * Sorts deals by largest absolute dollar savings
 * @param {Object} a
 * @param {Object} b
 * @returns {number}
 */
export function sortByBiggestSaving(a, b) {
  const saveA = Number(a.dollars_saved || (a.usual_price - a.sale_price)) || 0;
  const saveB = Number(b.dollars_saved || (b.usual_price - b.sale_price)) || 0;
  return saveB - saveA;
}

/**
 * Sorts deals by deepest percentage discount
 * @param {Object} a
 * @param {Object} b
 * @returns {number}
 */
export function sortByBiggestDiscountPct(a, b) {
  return (Number(b.discount_pct) || 0) - (Number(a.discount_pct) || 0);
}

/**
 * Sorts deals by urgency / doorbuster ending soonest
 * Doorbusters and high-discount limited inventory items expire first
 * @param {Object} a
 * @param {Object} b
 * @returns {number}
 */
export function sortByEndingSoon(a, b) {
  const noteA = (a.signal_note || '').toLowerCase();
  const noteB = (b.signal_note || '').toLowerCase();

  const isDoorbusterA = noteA.includes('doorbuster') || noteA.includes('headline');
  const isDoorbusterB = noteB.includes('doorbuster') || noteB.includes('headline');

  if (isDoorbusterA && !isDoorbusterB) return -1;
  if (!isDoorbusterA && isDoorbusterB) return 1;

  // Secondary tie-breaker: higher discount ends faster
  return (Number(b.discount_pct) || 0) - (Number(a.discount_pct) || 0);
}

/**
 * Sorts deals by TrueLow composite deal score (0–100)
 * @param {Object} a
 * @param {Object} b
 * @returns {number}
 */
export function sortByDealScore(a, b) {
  return (Number(b.score) || 0) - (Number(a.score) || 0);
}

/**
 * Sorts deals by lowest sale price
 * @param {Object} a
 * @param {Object} b
 * @returns {number}
 */
export function sortByLowestPrice(a, b) {
  return (Number(a.sale_price) || 0) - (Number(b.sale_price) || 0);
}

/**
 * Applies selected sort mode to deals list
 * @param {Array<Object>} dealsList
 * @param {string} sortMode
 * @returns {Array<Object>}
 */
export function sortDeals(dealsList, sortMode = SORT_MODES.SCORE) {
  const list = [...dealsList];
  switch (sortMode) {
    case SORT_MODES.SAVED:
      return list.sort(sortByBiggestSaving);
    case SORT_MODES.PCT:
      return list.sort(sortByBiggestDiscountPct);
    case SORT_MODES.ENDING:
      return list.sort(sortByEndingSoon);
    case SORT_MODES.PRICE:
      return list.sort(sortByLowestPrice);
    case SORT_MODES.SCORE:
    default:
      return list.sort(sortByDealScore);
  }
}
