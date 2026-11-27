// app/watchlist.js — Watchlist state management persisted in localStorage
// Enables bookmarking deals, tracking total saved in watchlist, and filtering saved items.

export const WATCHLIST_STORAGE_KEY = 'truelow_watchlist_v1';

/**
 * Loads saved deal IDs from localStorage
 * @returns {Set<string>}
 */
export function loadWatchlist() {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

/**
 * Persists watchlist deal IDs to localStorage
 * @param {Set<string> | Array<string>} watchlistIds
 */
export function saveWatchlist(watchlistIds) {
  try {
    if (typeof localStorage === 'undefined') return;
    const array = Array.from(watchlistIds);
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(array));
  } catch (err) {
    console.warn('Unable to save watchlist to localStorage', err);
  }
}

/**
 * Checks whether a specific deal is saved in the watchlist
 * @param {string} dealId
 * @returns {boolean}
 */
export function isWatchlisted(dealId) {
  const current = loadWatchlist();
  return current.has(dealId);
}

/**
 * Toggles a deal's presence in the watchlist
 * @param {string} dealId
 * @returns {boolean} True if now bookmarked, false if removed
 */
export function toggleWatchlist(dealId) {
  const current = loadWatchlist();
  const willBeSaved = !current.has(dealId);
  if (willBeSaved) {
    current.add(dealId);
  } else {
    current.delete(dealId);
  }
  saveWatchlist(current);
  return willBeSaved;
}

/**
 * Returns the current number of saved items
 * @returns {number}
 */
export function getWatchlistCount() {
  return loadWatchlist().size;
}

/**
 * Returns deal objects that are currently in the user's watchlist
 * @param {Array<Object>} dealsList
 * @returns {Array<Object>}
 */
export function getWatchlistDeals(dealsList) {
  const ids = loadWatchlist();
  return dealsList.filter((deal) => ids.has(deal.id));
}

/**
 * Clears all items from the watchlist
 */
export function clearWatchlist() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(WATCHLIST_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
