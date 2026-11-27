// app/filters.js — Search, category, retailer, and minimum-discount filters
// Provides pure filtering routines and catalog metadata extraction.

/**
 * Filters deals matching search query across product name, category, store, and signal note
 * @param {Array<Object>} dealsList
 * @param {string} query
 * @returns {Array<Object>}
 */
export function filterBySearch(dealsList, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return dealsList;

  return dealsList.filter((deal) => {
    return (
      deal.product.toLowerCase().includes(q) ||
      deal.category.toLowerCase().includes(q) ||
      deal.store.toLowerCase().includes(q) ||
      (deal.signal_note && deal.signal_note.toLowerCase().includes(q))
    );
  });
}

/**
 * Filters deals by category (or all)
 * @param {Array<Object>} dealsList
 * @param {string} category
 * @returns {Array<Object>}
 */
export function filterByCategory(dealsList, category) {
  if (!category || category === 'all') return dealsList;
  const target = category.toLowerCase();
  return dealsList.filter((deal) => deal.category.toLowerCase() === target);
}

/**
 * Filters deals by retailer (or all)
 * @param {Array<Object>} dealsList
 * @param {string} retailer
 * @returns {Array<Object>}
 */
export function filterByRetailer(dealsList, retailer) {
  if (!retailer || retailer === 'all') return dealsList;
  const target = retailer.toLowerCase();
  return dealsList.filter((deal) => deal.store.toLowerCase() === target);
}

/**
 * Filters deals by minimum discount percentage threshold
 * @param {Array<Object>} dealsList
 * @param {number} minDiscount
 * @returns {Array<Object>}
 */
export function filterByMinDiscount(dealsList, minDiscount) {
  const threshold = Number(minDiscount) || 0;
  if (threshold <= 0) return dealsList;
  return dealsList.filter((deal) => (Number(deal.discount_pct) || 0) >= threshold);
}

/**
 * Applies all active filters to the deals list
 * @param {Array<Object>} dealsList
 * @param {Object} filterState
 * @returns {Array<Object>}
 */
export function applyFilters(dealsList, filterState = {}) {
  let result = dealsList;

  if (filterState.q) {
    result = filterBySearch(result, filterState.q);
  }
  if (filterState.category && filterState.category !== 'all') {
    result = filterByCategory(result, filterState.category);
  }
  if (filterState.store && filterState.store !== 'all') {
    result = filterByRetailer(result, filterState.store);
  }
  if (filterState.minDiscount > 0) {
    result = filterByMinDiscount(result, filterState.minDiscount);
  }

  return result;
}

/**
 * Extracts unique categories and their deal counts
 * @param {Array<Object>} dealsList
 * @returns {Array<{ name: string, count: number }>}
 */
export function getAvailableCategories(dealsList) {
  const counts = new Map();
  for (const deal of dealsList) {
    counts.set(deal.category, (counts.get(deal.category) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Extracts unique retailers and their deal counts
 * @param {Array<Object>} dealsList
 * @returns {Array<{ name: string, count: number }>}
 */
export function getAvailableRetailers(dealsList) {
  const counts = new Map();
  for (const deal of dealsList) {
    counts.set(deal.store, (counts.get(deal.store) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}
