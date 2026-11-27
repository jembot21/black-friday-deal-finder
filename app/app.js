// app/app.js — Core application controller and state orchestrator for TrueLow
// Coordinates search, filtering, sorting, watchlist persistence, and DOM rendering.

import { deals as rawDeals } from './deals.js';
import { enhanceDeal } from './verdict.js';
import { createPriceHistorySparkline } from './sparkline.js';
import {
  applyFilters,
  filterByCategory,
  filterByMinDiscount,
  filterByRetailer,
  filterBySearch,
} from './filters.js';
import { sortDeals, SORT_MODES } from './sort.js';
import {
  clearWatchlist,
  getWatchlistCount,
  getWatchlistDeals,
  isWatchlisted,
  toggleWatchlist,
} from './watchlist.js';
import { calculateSavingsSummary, formatCurrency } from './savings.js';
import { closeDealDetail, openDealDetail } from './detail.js';

// Enhance all 44 verified deals with verdicts, scores, and formatted fields
export const allDeals = rawDeals.map(enhanceDeal);

// Derive head-to-head comparison pairs
export const comparePairs = getComparePairs(allDeals);

// Application State
export const state = {
  q: '',
  category: 'all',
  store: 'all',
  minDiscount: 0,
  sort: SORT_MODES.SCORE,
  isWatchlistView: false,
};

// DOM References
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const sortSelect = document.getElementById('sort-select');
const storeSelect = document.getElementById('store-select');
const categoryPillsContainer = document.getElementById('category-pills');
const discountPillsContainer = document.getElementById('discount-pills');
const filterWatchlistBtn = document.getElementById('filter-watchlist-btn');
const filterWatchlistCount = document.getElementById('filter-watchlist-count');
const resetFiltersBtn = document.getElementById('reset-filters-btn');
const resultsCountText = document.getElementById('results-count-text');
const activeFilterSummary = document.getElementById('active-filter-summary');
const dealsGrid = document.getElementById('deals-grid');
const noDealsMessage = document.getElementById('no-deals-message');
const emptyResetBtn = document.getElementById('empty-reset-btn');
const compareGrid = document.getElementById('compare-grid');
const watchlistViewBanner = document.getElementById('watchlist-view-banner');
const watchlistBannerSummary = document.getElementById('watchlist-banner-summary');
const watchlistShowAllBtn = document.getElementById('watchlist-show-all-btn');
const watchlistClearAllBtn = document.getElementById('watchlist-clear-all-btn');
const dealsSectionHeader = document.getElementById('deals-section-header');

const navDealsLink = document.getElementById('nav-deals-link');
const navWatchlistLink = document.getElementById('nav-watchlist-link');
const navWatchlistBadge = document.getElementById('nav-watchlist-badge');
const navCompareLink = document.getElementById('nav-compare-link');
const navMethodologyLink = document.getElementById('nav-methodology-link');

/**
 * Escapes HTML characters for safe template rendering
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return String(str ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Derives head-to-head comparison pairs from deals data
 * @param {Array<Object>} dealsList
 * @returns {Array<Object>}
 */
export function getComparePairs(dealsList) {
  const groups = new Map();
  for (const deal of dealsList) {
    const key = deal.product.trim();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(deal);
  }

  const pairs = [];
  for (const [product, items] of groups.entries()) {
    if (items.length >= 2) {
      const sorted = [...items].sort((a, b) => a.sale_price - b.sale_price);
      if (sorted[0].sale_price !== sorted[1].sale_price) {
        const cheaper = sorted[0];
        const pricier = sorted[1];
        const diff = Number((pricier.sale_price - cheaper.sale_price).toFixed(2));
        pairs.push({
          product,
          cheaper,
          pricier,
          diff,
          diffFormatted: diff.toFixed(2),
        });
      }
    }
  }

  pairs.sort((a, b) => b.diff - a.diff);
  return pairs;
}

/**
 * Resolves friendly verification source display text and link text
 * @param {Object} deal
 * @returns {{ sourceName: string, prefix: string }}
 */
export function getVerificationInfo(deal) {
  let sourceName = deal.verify_source_name || '';
  if (sourceName === 'Price via WishDeck' || (deal.verify_source && deal.verify_source.includes('wishdeck.com'))) {
    sourceName = 'WishDeck';
  } else if (sourceName.startsWith('Price via ')) {
    sourceName = sourceName.replace(/^Price via\s+/, '');
  }

  let label = deal.verify_label || '';
  label = label.replace(/Price via Price via/g, 'Price via');
  if (sourceName === 'WishDeck') {
    label = 'Price checked via WishDeck';
  }

  const prefix = label.replace(sourceName, '');
  return { sourceName, prefix };
}

/**
 * Renders the hero savings summary strip in the header
 * @param {Object} summary
 */
export function renderHeroStrip(summary) {
  const heroTotal = document.getElementById('hero-total-savings');
  const heroDeals = document.getElementById('hero-deal-count');
  const heroAvg = document.getElementById('hero-avg-discount');
  const heroRetailers = document.getElementById('hero-retailer-count');
  const heroInflated = document.getElementById('hero-inflated-count');

  if (heroTotal) heroTotal.textContent = summary.totalSavingsFormatted;
  if (heroDeals) heroDeals.textContent = String(summary.dealCount);
  if (heroAvg) heroAvg.textContent = `${summary.avgDiscount}%`;
  if (heroRetailers) heroRetailers.textContent = String(summary.storeCount);
  if (heroInflated) heroInflated.textContent = `${summary.inflatedCount} Flagged`;
}

/**
 * Renders a single deal card HTML
 * @param {Object} deal
 * @returns {string}
 */
export function renderDealCard(deal) {
  const storeLink = escapeHtml(deal.store_link);
  const verifyUrl = escapeHtml(deal.verify_source);
  const storeName = escapeHtml(deal.store);
  const categoryName = escapeHtml(deal.category);
  const productName = escapeHtml(deal.product);
  const signalNote = escapeHtml(deal.signal_note);
  const checkedDisplay = escapeHtml(deal.checked_display);
  const verifyInfo = getVerificationInfo(deal);
  const bookmarked = isWatchlisted(deal.id);
  const sparklineHtml = createPriceHistorySparkline(deal);

  const starIcon = bookmarked ? '★' : '☆';
  const starTitle = bookmarked ? 'Remove from Watchlist' : 'Add to Watchlist';
  const starActive = bookmarked ? 'is-active' : '';

  return `
    <article class="deal-card ${deal.isInflated ? 'is-inflated' : ''}" data-deal-id="${escapeHtml(deal.id)}">
      <header class="card-header-row">
        <div class="card-badges">
          <span class="badge-store">${storeName}</span>
          <span class="badge-category">${categoryName}</span>
        </div>
        <div class="card-header-actions">
          <button type="button" class="btn-card-star ${starActive}" data-deal-id="${escapeHtml(deal.id)}" title="${starTitle}" aria-label="${starTitle}">
            <span class="star-glyph">${starIcon}</span>
          </button>
          <span class="badge-score" title="TrueLow Composite Score: ${deal.score}/100">Score ${deal.score}</span>
        </div>
      </header>

      <h3 class="deal-title">
        <a href="#/deal/${escapeHtml(deal.id)}" class="deal-title-link" data-deal-id="${escapeHtml(deal.id)}">${productName}</a>
      </h3>

      <div class="verdict-box tier-${deal.tierCode}">
        <div class="verdict-top">
          <span class="verdict-badge">${deal.verdict}</span>
          <span class="verdict-tier-label">${escapeHtml(deal.verdictRationale)}</span>
        </div>
        <p class="verdict-reason">${signalNote}</p>
      </div>

      <div class="price-block">
        <div class="price-main-row">
          <span class="price-sale">$${deal.saleFormatted}</span>
          <span class="price-usual"><del>Was $${deal.usualFormatted}</del></span>
        </div>
        <div class="price-badges-row">
          <span class="badge-discount">−${deal.discount_pct}%</span>
          <span class="badge-saved">Save $${deal.savedFormatted}</span>
        </div>
      </div>

      <div class="sparkline-wrapper">
        ${sparklineHtml}
      </div>

      <div class="card-verification-block">
        <div class="verification-line">
          <span>${verifyInfo.prefix}</span>
          <a href="${verifyUrl}" class="verification-source-link" target="_blank" rel="noopener noreferrer">${escapeHtml(verifyInfo.sourceName)}</a>
        </div>
        <span class="verification-time">${checkedDisplay}</span>
      </div>

      <footer class="card-footer">
        <a href="${storeLink}" class="card-action-btn" target="_blank" rel="noopener noreferrer" aria-label="View ${productName} at ${storeName}">
          <span>View at ${storeName}</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="7" y1="17" x2="17" y2="7"></line>
            <polyline points="7 7 17 7 17 17"></polyline>
          </svg>
        </a>
        <button type="button" class="btn-card-detail" data-deal-id="${escapeHtml(deal.id)}">
          <span>Audit ℹ</span>
        </button>
      </footer>
    </article>
  `;
}

/**
 * Renders the deals grid
 * @param {Array<Object>} dealsList
 */
export function renderDealsGrid(dealsList) {
  if (!dealsGrid) return;

  if (dealsList.length === 0) {
    dealsGrid.innerHTML = '';
    if (noDealsMessage) {
      noDealsMessage.hidden = false;
      const title = document.getElementById('no-deals-title');
      const desc = document.getElementById('no-deals-desc');
      if (state.isWatchlistView) {
        if (title) title.textContent = 'Your Watchlist is Empty';
        if (desc) desc.textContent = 'Star any deal to save it to your local watchlist for instant price tracking.';
      } else {
        if (title) title.textContent = 'No matching deals found';
        if (desc) desc.textContent = 'No Black Friday deals match your current search and filter combination.';
      }
    }
    return;
  }

  if (noDealsMessage) noDealsMessage.hidden = true;
  dealsGrid.innerHTML = dealsList.map(renderDealCard).join('');

  // Attach card event listeners
  dealsGrid.querySelectorAll('.btn-card-star').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-deal-id');
      const isSaved = toggleWatchlist(id);
      updateWatchlistBadges();
      if (state.isWatchlistView) {
        renderAppView();
      } else {
        btn.classList.toggle('is-active', isSaved);
        btn.querySelector('.star-glyph').textContent = isSaved ? '★' : '☆';
        btn.title = isSaved ? 'Remove from Watchlist' : 'Add to Watchlist';
      }
    };
  });

  dealsGrid.querySelectorAll('.btn-card-detail, .deal-title-link').forEach((elem) => {
    elem.onclick = (e) => {
      e.preventDefault();
      const id = elem.getAttribute('data-deal-id');
      window.location.hash = `#/deal/${id}`;
    };
  });
}

/**
 * Renders cross-store comparison panels
 */
export function renderCompareStrip() {
  if (!compareGrid) return;
  compareGrid.innerHTML = comparePairs.map((pair) => {
    return `
      <article class="compare-card">
        <h3 class="compare-product-title">${escapeHtml(pair.product)}</h3>
        <div class="compare-verdict-banner">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>Cheaper at ${escapeHtml(pair.cheaper.store)} — save $${pair.diffFormatted}</span>
        </div>
        <div class="compare-stores-row">
          <div class="compare-store-box is-cheaper">
            <span class="compare-box-label">Lowest Price</span>
            <span class="compare-store-name">${escapeHtml(pair.cheaper.store)}</span>
            <span class="compare-store-price">$${pair.cheaper.saleFormatted}</span>
          </div>
          <div class="compare-store-box is-pricier">
            <span class="compare-box-label">Higher Price</span>
            <span class="compare-store-name">${escapeHtml(pair.pricier.store)}</span>
            <span class="compare-store-price">$${pair.pricier.saleFormatted}</span>
          </div>
        </div>
        <div class="compare-actions">
          <a href="${escapeHtml(pair.cheaper.store_link)}" class="compare-link-btn btn-cheaper" target="_blank" rel="noopener noreferrer">
            View at ${escapeHtml(pair.cheaper.store)}
          </a>
          <a href="${escapeHtml(pair.pricier.store_link)}" class="compare-link-btn btn-pricier" target="_blank" rel="noopener noreferrer">
            View at ${escapeHtml(pair.pricier.store)}
          </a>
        </div>
      </article>
    `;
  }).join('');
}

/**
 * Updates results bar and filter chips summary
 * @param {Array<Object>} filteredDeals
 * @param {number} totalCount
 */
export function updateActiveFiltersDisplay(filteredDeals, totalCount) {
  if (resultsCountText) {
    if (state.isWatchlistView) {
      resultsCountText.textContent = `Showing ${filteredDeals.length} of ${totalCount} saved deals`;
    } else {
      resultsCountText.textContent = `Showing ${filteredDeals.length} of ${totalCount} deals`;
    }
  }

  const chips = [];
  if (state.isWatchlistView) {
    chips.push('★ Watchlist View');
  }
  if (state.q.trim()) {
    chips.push(`Search: "${state.q.trim()}"`);
  }
  if (state.category !== 'all') {
    chips.push(`Category: ${state.category}`);
  }
  if (state.store !== 'all') {
    chips.push(`Retailer: ${state.store}`);
  }
  if (state.minDiscount > 0) {
    chips.push(`${state.minDiscount}%+ Off`);
  }

  if (activeFilterSummary) {
    if (chips.length > 0) {
      activeFilterSummary.innerHTML = chips
        .map((c) => `<span class="active-chip">${escapeHtml(c)}</span>`)
        .join(' ');
    } else {
      activeFilterSummary.innerHTML = '';
    }
  }

  if (resetFiltersBtn) {
    resetFiltersBtn.hidden = chips.length === 0 && !state.isWatchlistView;
  }
}

/**
 * Updates watchlist badge counters in navigation and controls
 */
export function updateWatchlistBadges() {
  const count = getWatchlistCount();
  if (navWatchlistBadge) {
    navWatchlistBadge.textContent = String(count);
    navWatchlistBadge.hidden = count === 0;
  }
  if (filterWatchlistCount) {
    filterWatchlistCount.textContent = String(count);
  }
  if (filterWatchlistBtn) {
    filterWatchlistBtn.classList.toggle('active', state.isWatchlistView);
  }
}

/**
 * Computes filtered and sorted deals for current state
 * @returns {Array<Object>}
 */
export function getCurrentViewDeals() {
  const baseList = state.isWatchlistView ? getWatchlistDeals(allDeals) : allDeals;
  const filtered = applyFilters(baseList, {
    q: state.q,
    category: state.category,
    store: state.store,
    minDiscount: state.minDiscount,
  });
  return sortDeals(filtered, state.sort);
}

/**
 * Renders the application view
 */
export function renderAppView() {
  const currentDeals = getCurrentViewDeals();
  const baseCount = state.isWatchlistView ? getWatchlistCount() : allDeals.length;

  if (watchlistViewBanner) {
    if (state.isWatchlistView) {
      watchlistViewBanner.hidden = false;
      if (dealsSectionHeader) dealsSectionHeader.hidden = true;
      const watchSummary = calculateSavingsSummary(currentDeals);
      if (watchlistBannerSummary) {
        watchlistBannerSummary.textContent = `${currentDeals.length} deals saved · ${watchSummary.totalSavingsFormatted} total savings persisted in localStorage.`;
      }
    } else {
      watchlistViewBanner.hidden = true;
      if (dealsSectionHeader) dealsSectionHeader.hidden = false;
    }
  }

  renderDealsGrid(currentDeals);
  updateActiveFiltersDisplay(currentDeals, baseCount);
  updateWatchlistBadges();
}

/**
 * Synchronizes filter and sort UI elements with state
 */
export function syncControlsFromState() {
  if (searchInput) {
    searchInput.value = state.q;
    if (searchClearBtn) searchClearBtn.hidden = !state.q;
  }

  if (sortSelect) {
    sortSelect.value = state.sort;
  }

  if (storeSelect) {
    storeSelect.value = state.store;
  }

  if (categoryPillsContainer) {
    categoryPillsContainer.querySelectorAll('.pill').forEach((btn) => {
      const cat = btn.getAttribute('data-cat');
      const isActive = cat.toLowerCase() === state.category.toLowerCase();
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
  }

  if (discountPillsContainer) {
    discountPillsContainer.querySelectorAll('.pill').forEach((btn) => {
      const min = Number(btn.getAttribute('data-min')) || 0;
      const isActive = min === state.minDiscount;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
  }
}

/**
 * Sets category filter and updates view
 * @param {string} category
 */
export function setCategoryFilter(category) {
  state.category = category || 'all';
  syncControlsFromState();
  syncStateToUrl();
  renderAppView();
}

/**
 * Sets retailer filter and updates view
 * @param {string} store
 */
export function setStoreFilter(store) {
  state.store = store || 'all';
  syncControlsFromState();
  syncStateToUrl();
  renderAppView();
}

/**
 * Sets minimum discount filter and updates view
 * @param {number} minDiscount
 */
export function setMinDiscountFilter(minDiscount) {
  state.minDiscount = Number(minDiscount) || 0;
  syncControlsFromState();
  syncStateToUrl();
  renderAppView();
}

/**
 * Sets sort mode and updates view
 * @param {string} sortMode
 */
export function setSortMode(sortMode) {
  state.sort = sortMode || SORT_MODES.SCORE;
  syncControlsFromState();
  syncStateToUrl();
  renderAppView();
}

/**
 * Sets search query and updates view
 * @param {string} query
 */
export function setSearchQuery(query) {
  state.q = query || '';
  syncControlsFromState();
  syncStateToUrl();
  renderAppView();
}

/**
 * Toggles watchlist view mode
 * @param {boolean} enabled
 */
export function setWatchlistView(enabled) {
  state.isWatchlistView = Boolean(enabled);
  syncStateToUrl();
  renderAppView();
}

/**
 * Serializes state to URL hash
 */
export function syncStateToUrl() {
  if (state.isWatchlistView) {
    history.replaceState(null, '', '#/watchlist');
    return;
  }

  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.category !== 'all') params.set('cat', state.category);
  if (state.store !== 'all') params.set('store', state.store);
  if (state.minDiscount > 0) params.set('min', String(state.minDiscount));
  if (state.sort !== SORT_MODES.SCORE) params.set('sort', state.sort);

  const queryStr = params.toString();
  const newHash = queryStr ? `#/deals?${queryStr}` : '#/';
  history.replaceState(null, '', newHash);
}

/**
 * Handles browser hash change routing
 */
export function handleHashChange() {
  const hash = window.location.hash || '#/';

  if (hash.startsWith('#/deal/')) {
    state.q = '';
    state.category = 'all';
    state.store = 'all';
    state.minDiscount = 0;
    state.sort = SORT_MODES.SCORE;
    state.isWatchlistView = false;
    syncControlsFromState();
    updateNavHighlight('deals');
    renderAppView();
    const dealId = hash.replace('#/deal/', '');
    openDealDetail(dealId, allDeals, comparePairs);
    return;
  }

  closeDealDetail();

  if (hash === '#/watchlist') {
    state.isWatchlistView = true;
    updateNavHighlight('watchlist');
    renderAppView();
    return;
  }

  state.isWatchlistView = false;

  if (hash.startsWith('#/compare')) {
    updateNavHighlight('compare');
    const compSection = document.getElementById('compare-section');
    if (compSection) compSection.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  if (hash.startsWith('#/methodology')) {
    updateNavHighlight('methodology');
    const methSection = document.getElementById('methodology-section');
    if (methSection) methSection.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  updateNavHighlight('deals');

  // Parse query parameters
  const qIndex = hash.indexOf('?');
  if (qIndex !== -1) {
    const params = new URLSearchParams(hash.slice(qIndex + 1));
    state.q = params.get('q') || '';
    state.category = params.get('cat') || 'all';
    state.store = params.get('store') || 'all';
    state.minDiscount = Number(params.get('min')) || 0;
    state.sort = params.get('sort') || SORT_MODES.SCORE;
  } else {
    state.q = '';
    state.category = 'all';
    state.store = 'all';
    state.minDiscount = 0;
    state.sort = SORT_MODES.SCORE;
  }

  syncControlsFromState();
  renderAppView();
}

/**
 * Updates active class on navigation links
 * @param {string} section
 */
export function updateNavHighlight(section) {
  if (navDealsLink) navDealsLink.classList.toggle('active', section === 'deals');
  if (navWatchlistLink) navWatchlistLink.classList.toggle('active', section === 'watchlist');
  if (navCompareLink) navCompareLink.classList.toggle('active', section === 'compare');
  if (navMethodologyLink) navMethodologyLink.classList.toggle('active', section === 'methodology');
}

/**
 * Resets all active filters to default
 */
export function resetAllFilters() {
  state.q = '';
  state.category = 'all';
  state.store = 'all';
  state.minDiscount = 0;
  state.sort = SORT_MODES.SCORE;
  state.isWatchlistView = false;
  syncControlsFromState();
  syncStateToUrl();
  renderAppView();
}

/**
 * Initializes the TrueLow application
 */
export function initApp() {
  // Compute dataset savings summary and render hero
  const summary = calculateSavingsSummary(allDeals);
  renderHeroStrip(summary);

  // Render cross-store compare strip
  renderCompareStrip();

  // Bind search input
  if (searchInput) {
    searchInput.oninput = () => {
      setSearchQuery(searchInput.value);
    };
  }

  if (searchClearBtn) {
    searchClearBtn.onclick = () => {
      setSearchQuery('');
      if (searchInput) searchInput.focus();
    };
  }

  // Bind sort select
  if (sortSelect) {
    sortSelect.onchange = () => {
      setSortMode(sortSelect.value);
    };
  }

  // Bind store select
  if (storeSelect) {
    storeSelect.onchange = () => {
      setStoreFilter(storeSelect.value);
    };
  }

  // Bind category pills
  if (categoryPillsContainer) {
    categoryPillsContainer.onclick = (e) => {
      const btn = e.target.closest('.pill');
      if (!btn) return;
      const cat = btn.getAttribute('data-cat');
      if (cat) setCategoryFilter(cat);
    };
  }

  // Bind discount pills
  if (discountPillsContainer) {
    discountPillsContainer.onclick = (e) => {
      const btn = e.target.closest('.pill');
      if (!btn) return;
      const min = Number(btn.getAttribute('data-min')) || 0;
      setMinDiscountFilter(min);
    };
  }

  // Bind watchlist controls
  if (filterWatchlistBtn) {
    filterWatchlistBtn.onclick = () => {
      setWatchlistView(!state.isWatchlistView);
    };
  }

  if (watchlistShowAllBtn) {
    watchlistShowAllBtn.onclick = () => {
      setWatchlistView(false);
    };
  }

  if (watchlistClearAllBtn) {
    watchlistClearAllBtn.onclick = () => {
      clearWatchlist();
      updateWatchlistBadges();
      renderAppView();
    };
  }

  // Bind reset buttons
  if (resetFiltersBtn) resetFiltersBtn.onclick = resetAllFilters;
  if (emptyResetBtn) emptyResetBtn.onclick = resetAllFilters;

  // Watchlist cross-component sync event
  window.addEventListener('truelow:watchlist-changed', () => {
    updateWatchlistBadges();
    if (state.isWatchlistView) renderAppView();
  });

  // Handle URL hash changes
  window.addEventListener('hashchange', handleHashChange);
  handleHashChange();
}

// Auto-boot on load
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
}
